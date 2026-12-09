/**
 * Automated Verification for Headless Auth Session Expiry & Silent Renewal
 *
 * Verifies:
 * 1. hasActiveSession(bufferSec) with expired, expiring-soon (< 120s), and fresh (> 3000s) tokens.
 * 2. ApiClient.request() blocks expired tokens before fetch() when silent refresh fails,
 *    clears session/local storage, and invokes window.onApiSessionExpired.
 * 3. ApiClient.request() succeeds with the renewed token when refreshTokenSilently() updates
 *    the token before fetch(), and enforces single-flight locking on concurrent requests.
 * 4. ApiClient.request() clears session and invokes window.onApiSessionExpired when the
 *    backend returns "Authentication failed: Google token verification failed: HTTP 400".
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

let passedTests = 0;
let totalTests = 0;
const testQueue = [];

function it(description, fn) {
  totalTests++;
  testQueue.push({ description, fn });
}

function makeJwt(expOffsetSec) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: "1234567890",
      email: "member@brightlife.org",
      exp: Math.floor(Date.now() / 1000) + expOffsetSec
    })
  ).toString("base64url");
  return `${header}.${payload}.mock-signature`;
}

function createStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
    _store: store
  };
}

function loadApiClientEnv() {
  const htmlPath = path.join(__dirname, "..", "src", "client", "scripts", "api.client.js.html");
  const rawHtml = fs.readFileSync(htmlPath, "utf8");
  const scriptContent = rawHtml
    .replace(/^\s*<script[^>]*>\s*/i, "")
    .replace(/\s*<\/script>\s*$/i, "");

  const sessionStorage = createStorageMock();
  const localStorage = createStorageMock();

  const context = {
    console: {
      log: () => {},
      warn: () => {},
      error: () => {}
    },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
    decodeURIComponent,
    sessionStorage,
    localStorage,
    document: {
      querySelector: () => null
    },
    location: {
      hostname: "brightlife.github.io"
    },
    fetch: async () => {
      throw new Error("Unexpected fetch() call in test");
    }
  };

  context.window = context;
  context.global = context;

  vm.createContext(context);
  vm.runInContext(scriptContent, context, { filename: "api.client.js.html" });

  return {
    window: context,
    ApiClient: context.ApiClient,
    sessionStorage,
    localStorage
  };
}

it("hasActiveSession(bufferSec) handles expired, expiring-soon (<120s), and fresh (>3000s) tokens", () => {
  const { ApiClient, sessionStorage } = loadApiClientEnv();

  // Expired token (-60s)
  ApiClient.setIdToken(makeJwt(-60));
  assert.strictEqual(ApiClient.hasActiveSession(), false, "Expired token should be inactive (default 30s)");
  assert.strictEqual(ApiClient.hasActiveSession(120), false, "Expired token should be inactive (120s)");

  // Expiring-soon token (+60s: valid under 30s buffer, invalid under 120s proactive buffer)
  ApiClient.setIdToken(makeJwt(60));
  assert.strictEqual(ApiClient.hasActiveSession(), true, "Token with 60s left should pass default 30s buffer");
  assert.strictEqual(ApiClient.hasActiveSession(120), false, "Token with 60s left should fail 120s proactive buffer");

  // Fresh token (+3500s)
  ApiClient.setIdToken(makeJwt(3500));
  assert.strictEqual(ApiClient.hasActiveSession(), true, "Fresh token should pass default 30s buffer");
  assert.strictEqual(ApiClient.hasActiveSession(120), true, "Fresh token should pass 120s buffer");

  // Missing token
  sessionStorage.clear();
  assert.strictEqual(ApiClient.hasActiveSession(), false, "Missing token should return false");
});

it("ApiClient.request() blocks expired token before fetch() when silent refresh fails, clears storage, and calls onApiSessionExpired", async () => {
  const { window, ApiClient, sessionStorage, localStorage } = loadApiClientEnv();

  const expiredToken = makeJwt(-30);
  ApiClient.setIdToken(expiredToken, true);
  sessionStorage.setItem("bl_gauth_profile", JSON.stringify({ email: "member@brightlife.org" }));
  localStorage.setItem("bl_gauth_profile", JSON.stringify({ email: "member@brightlife.org" }));

  let fetchCalls = 0;
  window.fetch = async () => {
    fetchCalls++;
    return { ok: true, status: 200, json: async () => ({ success: true }) };
  };

  let promptCalls = 0;
  window.google.accounts = {
    id: {
      prompt: (cb) => {
        promptCalls++;
        cb({
          isNotDisplayed: () => true,
          isSkippedMoment: () => false,
          isDismissedMoment: () => false
        });
      }
    }
  };

  let expiredHookMessage = null;
  window.onApiSessionExpired = (msg) => {
    expiredHookMessage = msg;
  };

  await assert.rejects(
    () => ApiClient.request("getLoansData", { page: 1, limit: 10 }),
    /Your 1-hour Google session expired\. Please sign in again\./
  );

  assert.strictEqual(promptCalls, 1, "Silent refresh should have been attempted once");
  assert.strictEqual(fetchCalls, 0, "fetch() must NOT be called for an expired token");
  assert.strictEqual(ApiClient.getIdToken(), "", "Token must be cleared from storage");
  assert.strictEqual(sessionStorage.getItem("bl_gauth_profile"), null, "sessionStorage profile must be cleared");
  assert.strictEqual(localStorage.getItem("bl_gauth_profile"), null, "localStorage profile must be cleared");
  assert.strictEqual(
    expiredHookMessage,
    "Your 1-hour Google session expired. Please sign in again.",
    "window.onApiSessionExpired should receive expiry message"
  );
});

it("ApiClient.request() succeeds when refreshTokenSilently() renews token before fetch() and uses single-flight lock", async () => {
  const { window, ApiClient } = loadApiClientEnv();

  const expiringToken = makeJwt(60); // < 120s triggers proactive refresh
  const freshToken = makeJwt(3600);
  ApiClient.setIdToken(expiringToken, false);

  let promptCalls = 0;
  window.google.accounts = {
    id: {
      prompt: () => {
        promptCalls++;
        setTimeout(() => {
          ApiClient.setIdToken(freshToken, false);
        }, 15);
      }
    }
  };

  const sentTokens = [];
  window.fetch = async (_url, opts) => {
    const body = JSON.parse(opts.body);
    sentTokens.push(body.idToken);
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, action: body.action })
    };
  };

  let expiredCalled = false;
  window.onApiSessionExpired = () => {
    expiredCalled = true;
  };

  const [res1, res2] = await Promise.all([
    ApiClient.request("getSessionInfo", {}),
    ApiClient.request("getLoansData", { page: 1, limit: 10 })
  ]);

  assert.strictEqual(res1.success, true);
  assert.strictEqual(res2.success, true);
  assert.strictEqual(promptCalls, 1, "Concurrent requests must share a single silent refresh prompt");
  assert.deepStrictEqual(sentTokens, [freshToken, freshToken], "Both fetch() calls must use the renewed token");
  assert.strictEqual(expiredCalled, false, "onApiSessionExpired must not be called on successful renewal");
});

it("ApiClient.request() clears session and calls onApiSessionExpired on backend HTTP 400 token verification failure", async () => {
  const { window, ApiClient, sessionStorage, localStorage } = loadApiClientEnv();

  const freshLookingToken = makeJwt(3500);
  ApiClient.setIdToken(freshLookingToken, true);
  sessionStorage.setItem("bl_gauth_profile", JSON.stringify({ email: "member@brightlife.org" }));

  window.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      success: false,
      error: "Authentication failed: Google token verification failed: HTTP 400"
    })
  });

  let expiredHookMessage = null;
  window.onApiSessionExpired = (msg) => {
    expiredHookMessage = msg;
  };

  await assert.rejects(
    () => ApiClient.request("getLoansData", { page: 1, limit: 10 }),
    /Authentication failed: Google token verification failed: HTTP 400/
  );

  assert.strictEqual(ApiClient.getIdToken(), "", "Token must be cleared after backend auth failure");
  assert.strictEqual(sessionStorage.getItem("bl_gauth_profile"), null, "sessionStorage profile must be cleared");
  assert.strictEqual(localStorage.getItem("bl_gauth_id_token"), null, "localStorage token must be cleared");
  assert.strictEqual(
    expiredHookMessage,
    "Your Google session expired. Please sign in again.",
    "window.onApiSessionExpired should be invoked on backend auth failure"
  );
});

(async function run() {
  console.log("\n======================================================================");
  console.log("=== BRIGHTLIFE SHG: AUTH SESSION EXPIRY & SILENT RENEWAL TESTS ===");
  console.log("======================================================================\n");

  for (const t of testQueue) {
    try {
      await t.fn();
      console.log(`  [PASS] ${t.description}`);
      passedTests++;
    } catch (err) {
      console.error(`  [FAIL] ${t.description}`);
      console.error(`         ${err.stack || err.message}`);
    }
  }

  console.log(`\nResult: ${passedTests}/${totalTests} tests passed.\n`);
  if (passedTests !== totalTests) {
    process.exit(1);
  }
})();
