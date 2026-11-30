/**
 * Verification Test Suite: Self-Secured Loans Feature
 *
 * Verifies that members whose savings >= requested loan amount can borrow
 * without requiring third-party external guarantors.
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

let passedChecks = 0;
let totalChecks = 0;

function check(desc, fn) {
  totalChecks++;
  try {
    fn();
    console.log(`  [PASS] ${desc}`);
    passedChecks++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}`);
    console.error(`         ${err.message}`);
  }
}

console.log("===============================================================");
console.log("=== VERIFICATION TEST SUITE: SELF-SECURED LOANS FEATURE    ===");
console.log("===============================================================\n");

const loansServicePath = path.join(__dirname, "../src/server/loans.service.js");
const loansUiPath = path.join(__dirname, "../src/client/scripts/loans.ui.js.html");
const loansViewPath = path.join(__dirname, "../src/client/views/Loans.html");

const loansServiceCode = fs.readFileSync(loansServicePath, "utf8");
const loansUiCode = fs.readFileSync(loansUiPath, "utf8");
const loansViewHtml = fs.readFileSync(loansViewPath, "utf8");

// SECTION 1: Static Code Inspection
console.log("--- SECTION 1: Static Code Inspection ---");

check("loans.service.js defines isSelfCovered check in submitLoanApplication", () => {
  assert(
    loansServiceCode.includes("const isSelfCovered = (Number(borrower.savings) >= Number(requestedAmount));") ||
    loansServiceCode.includes("isSelfCovered = (Number(borrower.savings) >= Number(requestedAmount))"),
    "Must check isSelfCovered comparing borrower savings against requestedAmount"
  );
  assert(
    loansServiceCode.includes("const requiredGuarantors = isSelfCovered ? 0 :"),
    "Must set requiredGuarantors to 0 when isSelfCovered"
  );
});

check("loans.service.js writes borrower self-guarantee row to SHEETS.GUARANTORS", () => {
  assert(
    loansServiceCode.includes("validGuarantors.length === 0") &&
    loansServiceCode.includes("selfPledged") &&
    loansServiceCode.includes("writeGuarantorRow_"),
    "Must record borrower self-guarantee row when 0 external guarantors are provided"
  );
});

check("loans.service.js avoids calling notifyGuarantorsRequested_ when 0 guarantors", () => {
  assert(
    loansServiceCode.includes("if (validGuarantors && validGuarantors.length > 0) {") &&
    loansServiceCode.includes("notifyGuarantorsRequested_"),
    "Must only notify guarantors when validGuarantors array is non-empty"
  );
});

check("Loans.html contains dynamic al-security-status-banner container", () => {
  assert(
    loansViewHtml.includes('id="al-security-status-banner"'),
    "Loans.html must include al-security-status-banner element"
  );
});

check("loans.ui.js.html handles 100% Self-Secured emerald banner and optional badge", () => {
  assert(
    loansUiCode.includes("100% Self-Secured") &&
    loansUiCode.includes("Optional (0 required)"),
    "Must include 100% Self-Secured banner and Optional (0 required) badge"
  );
});

check("loans.ui.js.html handles deficit warning when loan exceeds savings", () => {
  assert(
    loansUiCode.includes("Guarantors Required:") &&
    loansUiCode.includes("guarantee the deficit"),
    "Must include deficit warning message for non-self-covered applications"
  );
});

check("loans.ui.js.html bypasses minGuarantors requirement when isSelfCovered", () => {
  assert(
    loansUiCode.includes("const isSelfCovered = borrowerSavings >= amount && amount > 0;") &&
    loansUiCode.includes("const requiredGuarantors = isSelfCovered ? 0 :"),
    "submitLoanApplicationForm must calculate requiredGuarantors as 0 when self-covered"
  );
});

// SECTION 2: Server Execution in VM
console.log("\n--- SECTION 2: Server submitLoanApplication Functional Execution in VM ---");

function createServerSandbox() {
  const appendedLoans = [];
  const appendedGuarantors = [];
  let notifiedGuarantors = [];

  const mockSpreadsheet = {
    getSpreadsheetTimeZone: () => "Africa/Nairobi",
    getSheetByName: (name) => {
      if (name === "Loans") return mockLoanSheet;
      if (name === "Guarantors") return mockGuarantorSheet;
      if (name === "Members") return mockMemberSheet;
      return null;
    }
  };

  const mockLoanSheet = {
    getDataRange: () => ({
      getValues: () => [
        ["Loan ID", "Member ID", "Borrower Name", "Requested Amount", "Status"],
        ["BLLN-20261130-001", "BLM-002", "Bob Builder", 30000, "Active"]
      ]
    }),
    getLastRow: () => 2,
    appendRow: (row) => appendedLoans.push(row)
  };

  const mockGuarantorSheet = {
    getDataRange: () => ({
      getValues: () => [
        ["Loan ID", "Member ID", "Guarantor Name", "Guaranteed Amount", "Status"]
      ]
    }),
    getLastRow: () => 1,
    appendRow: (row) => appendedGuarantors.push(row)
  };

  const mockMemberSheet = {
    getDataRange: () => ({
      getValues: () => [
        ["Member ID", "Full Name", "Total Savings", "Email"],
        ["BLM-001", "Alice Wanjiku", 100000, "alice@brightlife.co.ke"],
        ["BLM-002", "Bob Builder", 20000, "bob@brightlife.co.ke"],
        ["BLM-003", "Charlie Chaplin", 50000, "charlie@brightlife.co.ke"]
      ]
    }),
    getLastRow: () => 4
  };

  const sandbox = {
    requireAccess_: () => ({
      memberId: "BLM-001",
      memberName: "Alice Wanjiku",
      permissions: { isMemberOnly: false }
    }),
    getLoanPolicySettings: () => ({
      policy: {
        borrowerMultiplier: 3,
        interestRatePct: 10,
        minGuarantors: 2,
        tenorTiers: [{ maxAmount: 999999999, maxMonths: 12 }]
      }
    }),
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {},
        releaseLock: () => {}
      })
    },
    getSpreadsheet_: () => mockSpreadsheet,
    getRequiredSheet_: (name) => {
      if (name === "Loans") return mockLoanSheet;
      if (name === "Guarantors") return mockGuarantorSheet;
      if (name === "Members") return mockMemberSheet;
      throw new Error("Sheet not found: " + name);
    },
    getHeaderMap_: (headers) => {
      const map = {};
      headers.forEach((h, idx) => { map[h] = idx; });
      return map;
    },
    requireHeaders_: () => true,
    hasHeaderSpillFormula_: () => false,
    SpreadsheetApp: {
      flush: () => {}
    },
    Utilities: {
      formatDate: () => "20261130"
    },
    appendAuditLog_: () => {},
    notifyLoanApplicationSubmitted_: () => {},
    notifyGuarantorsRequested_: (lid, bName, bMid, gList) => {
      notifiedGuarantors = gList;
    },
    invalidateSheetContextCache_: () => {},
    clearDashboardCache_: () => {},
    SHEETS: {
      LOANS: "Loans",
      GUARANTORS: "Guarantors",
      MEMBERS: "Members"
    },
    LOAN_STATUS: { PENDING: "Pending Review" },
    console: console,
    appendedLoans,
    appendedGuarantors,
    getNotifiedGuarantors: () => notifiedGuarantors,
    setNotifiedGuarantors: (gList) => { notifiedGuarantors = gList; }
  };

  return sandbox;
}

check("Server: Self-secured loan (savings 100k >= requested 60k) succeeds with 0 external guarantors", () => {
  const sandbox = createServerSandbox();
  const script = new vm.Script(loansServiceCode + "\n; globalThis.submitLoanApplication = submitLoanApplication;\n; const _origNotifyG = notifyGuarantorsRequested_; notifyGuarantorsRequested_ = function(lid, bName, bMid, gList, reqAmt) { setNotifiedGuarantors(gList); _origNotifyG(lid, bName, bMid, gList, reqAmt); };");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  const payload = {
    memberId: "BLM-001",
    amount: 60000,
    tenorMonths: 6,
    purpose: "Business Expansion",
    guarantors: [] // 0 external guarantors
  };

  const result = ctx.submitLoanApplication(payload);
  assert.strictEqual(result.success, true, "Application must succeed");
  assert.strictEqual(result.ok, true);
  assert(result.loanId.startsWith("BLLN-20261130-"));

  // Check Loans sheet append
  assert.strictEqual(sandbox.appendedLoans.length, 1);

  // Check Guarantors sheet append: 1 self-guarantee row
  assert.strictEqual(sandbox.appendedGuarantors.length, 1, "Must append 1 self-guarantee row");
  const gRow = sandbox.appendedGuarantors[0];
  // ["Loan ID", "Member ID", "Guarantor Name", "Guaranteed Amount", "Status"]
  assert.strictEqual(gRow[1], "BLM-001", "Member ID must be borrower's ID");
  assert.strictEqual(gRow[2], "Alice Wanjiku", "Guarantor name must be borrower's name");
  assert.strictEqual(gRow[3], 60000, "Guaranteed amount must match requestedAmount");
  assert.strictEqual(gRow[4], "Approved", "Status must be Approved");

  // Check notifyGuarantorsRequested_ was NOT called
  assert.strictEqual(sandbox.getNotifiedGuarantors().length, 0, "No external guarantors to notify");
});

check("Server: Non-self-secured loan (savings 20k < requested 50k) throws error with 0 guarantors", () => {
  const sandbox = createServerSandbox();
  sandbox.requireAccess_ = () => ({
    memberId: "BLM-002",
    memberName: "Bob Builder",
    permissions: { isMemberOnly: false }
  });
  const script = new vm.Script(loansServiceCode + "\n; globalThis.submitLoanApplication = submitLoanApplication;\n; const _origNotifyG = notifyGuarantorsRequested_; notifyGuarantorsRequested_ = function(lid, bName, bMid, gList, reqAmt) { setNotifiedGuarantors(gList); _origNotifyG(lid, bName, bMid, gList, reqAmt); };");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  const payload = {
    memberId: "BLM-002", // Savings = 20,000, max eligible = 60,000
    amount: 50000,
    tenorMonths: 3,
    guarantors: [] // 0 guarantors provided
  };

  const result = ctx.submitLoanApplication(payload);
  assert.strictEqual(result.success, false, "Must fail with 0 guarantors");
  assert(result.error.includes("valid guarantor(s) are required"), "Error message must require guarantors");
});

check("Server: Non-self-secured loan succeeds when valid external guarantors cover the facility", () => {
  const sandbox = createServerSandbox();
  sandbox.requireAccess_ = () => ({
    memberId: "BLM-002",
    memberName: "Bob Builder",
    permissions: { isMemberOnly: false }
  });
  const script = new vm.Script(loansServiceCode + "\n; globalThis.submitLoanApplication = submitLoanApplication;\n; const _origNotifyG = notifyGuarantorsRequested_; notifyGuarantorsRequested_ = function(lid, bName, bMid, gList, reqAmt) { setNotifiedGuarantors(gList); _origNotifyG(lid, bName, bMid, gList, reqAmt); };");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  const payload = {
    memberId: "BLM-002", // Savings: 20,000
    amount: 50000,
    tenorMonths: 3,
    guarantors: [
      { memberId: "BLM-001", amount: 20000 },
      { memberId: "BLM-003", amount: 15000 }
    ] // Total coverage = 20k savings + 35k guarantors = 55k >= 50k
  };

  const result = ctx.submitLoanApplication(payload);
  assert.strictEqual(result.success, true, "Must succeed with valid guarantors");
  assert.strictEqual(sandbox.appendedGuarantors.length, 3, "Must append borrower self-pledge + 2 external guarantors");
  assert.strictEqual(sandbox.getNotifiedGuarantors().length, 2, "Must alert the 2 external guarantors");
});

// SECTION 3: Client UI Calculator and Validation in VM
console.log("\n--- SECTION 3: Client UI Calculator & Validation in VM ---");

function createClientSandbox() {
  const elements = {};
  function getOrCreateElement(id) {
    if (!elements[id]) {
      elements[id] = {
        id,
        value: "",
        textContent: "",
        innerHTML: "",
        className: "",
        classList: {
          classes: new Set(),
          add: function (c) { this.classes.add(c); },
          remove: function (c) { this.classes.delete(c); },
          toggle: function (c, force) {
            if (force === undefined) {
              if (this.classes.has(c)) this.classes.delete(c);
              else this.classes.add(c);
            } else if (force) {
              this.classes.add(c);
            } else {
              this.classes.delete(c);
            }
          },
          contains: function (c) { return this.classes.has(c); }
        },
        style: {},
        disabled: false,
        addEventListener: function () {},
        removeEventListener: function () {},
        getAttribute: function () { return null; },
        setAttribute: function () {},
        querySelector: function () { return null; },
        querySelectorAll: function () { return []; },
        contains: function () { return false; }
      };
    }
    return elements[id];
  }

  // Prepopulate modal elements
  getOrCreateElement("al-amount");
  getOrCreateElement("al-tenor");
  getOrCreateElement("al-security-status-banner");
  getOrCreateElement("al-min-guarantors-badge");
  getOrCreateElement("al-guarantors-list");
  getOrCreateElement("al-coverage-amount");
  getOrCreateElement("al-coverage-target");
  getOrCreateElement("al-coverage-status");
  getOrCreateElement("al-coverage-bar");
  getOrCreateElement("al-prev-principal");
  getOrCreateElement("al-prev-interest");
  getOrCreateElement("al-prev-total");
  getOrCreateElement("al-prev-monthly");
  getOrCreateElement("al-submit-btn");

  const notifications = [];

  const sandbox = {
    document: {
      getElementById: (id) => getOrCreateElement(id),
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    window: {
      APP_PERMS: { isMemberOnly: false, loanRequest: true }
    },
    formatMoney: (v) => "KES " + Number(v || 0).toLocaleString(),
    escapeHtmlAttr: (v) => String(v || ""),
    showNotification: (msg, type) => notifications.push({ msg, type }),
    currentMembers: [
      { id: "BLM-001", name: "Alice Wanjiku", savings: 100000, guaranteed: 0 },
      { id: "BLM-002", name: "Bob Builder", savings: 20000, guaranteed: 0 }
    ],
    applyLoanState: {
      borrowerId: "BLM-001",
      guarantors: [],
      policy: {
        borrowerMultiplier: 3,
        interestRatePct: 10,
        minGuarantors: 2,
        tenorTiers: [{ maxAmount: 999999999, maxMonths: 12 }]
      }
    },
    elements,
    notifications,
    console: console
  };

  return sandbox;
}

check("Client UI: updateLoanApplicationCalculator displays 100% Self-Secured emerald banner for BLM-001", () => {
  const sandbox = createClientSandbox();
  sandbox.elements["al-amount"].value = "50000"; // Alice savings 100k >= 50k
  sandbox.elements["al-tenor"].value = "12";

  // Extract relevant UI logic functions
  const scriptContent = loansUiCode.replace(/<script[^>]*>|<\/script>/gi, "");
  const script = new vm.Script(scriptContent + "\n; globalThis.updateCalc = updateLoanApplicationCalculator;\n; globalThis.applyLoanState = applyLoanState;\n; globalThis.submitForm = submitLoanApplicationForm;");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  ctx.applyLoanState.borrowerId = "BLM-001";
  ctx.updateCalc();

  const banner = sandbox.elements["al-security-status-banner"];
  assert(!banner.classList.contains("hidden"), "Banner must NOT be hidden");
  assert(banner.innerHTML.includes("100% Self-Secured"), "Banner must contain '100% Self-Secured'");
  assert(banner.innerHTML.includes("External guarantors are optional"), "Must state external guarantors are optional");

  const badge = sandbox.elements["al-min-guarantors-badge"];
  assert.strictEqual(badge.textContent, "Optional (0 required)", "Badge must show 'Optional (0 required)'");
  assert(badge.className.includes("bg-emerald-50"), "Badge must have emerald theme");

  const status = sandbox.elements["al-coverage-status"];
  assert.strictEqual(status.textContent, "100% Self-Secured", "Coverage status must show '100% Self-Secured'");
});

check("Client UI: updateLoanApplicationCalculator displays deficit warning when loan exceeds savings", () => {
  const sandbox = createClientSandbox();
  sandbox.elements["al-amount"].value = "50000"; // 50k > 20k -> deficit 30k
  sandbox.elements["al-tenor"].value = "12";

  const scriptContent = loansUiCode.replace(/<script[^>]*>|<\/script>/gi, "");
  const script = new vm.Script(scriptContent + "\n; globalThis.updateCalc = updateLoanApplicationCalculator;\n; globalThis.applyLoanState = applyLoanState;\n; globalThis.submitForm = submitLoanApplicationForm;");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  ctx.applyLoanState.borrowerId = "BLM-002";
  ctx.updateCalc();

  const banner = sandbox.elements["al-security-status-banner"];
  assert(!banner.classList.contains("hidden"), "Banner must NOT be hidden");
  assert(banner.innerHTML.includes("Guarantors Required:"), "Banner must contain 'Guarantors Required:'");
  assert(banner.innerHTML.includes("30,000"), "Banner must show deficit of KES 30,000");

  const badge = sandbox.elements["al-min-guarantors-badge"];
  assert.strictEqual(badge.textContent, "Min: 2", "Badge must show 'Min: 2'");
});

check("Client UI: submitLoanApplicationForm allows 0 guarantors when borrower is self-covered", () => {
  const sandbox = createClientSandbox();
  sandbox.applyLoanState.borrowerId = "BLM-001"; // Alice savings = 100k
  sandbox.elements["al-amount"].value = "40000";
  sandbox.elements["al-tenor"].value = "12";
  sandbox.applyLoanState.guarantors = []; // 0 guarantors

  let submittedPayload = null;
  sandbox.google = {
    script: {
      run: {
        withSuccessHandler: function () {
          return {
            withFailureHandler: function () {
              return {
                submitLoanApplication: function (p) {
                  submittedPayload = p;
                }
              };
            }
          };
        }
      }
    }
  };

  const scriptContent = loansUiCode.replace(/<script[^>]*>|<\/script>/gi, "");
  const script = new vm.Script(scriptContent + "\n; globalThis.submitForm = submitLoanApplicationForm;\n; globalThis.applyLoanState = applyLoanState;");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  ctx.applyLoanState.borrowerId = "BLM-001";
  ctx.applyLoanState.guarantors = [];
  ctx.submitForm();

  assert(submittedPayload !== null, "Form should submit to server without throwing guarantor validation error");
  assert.strictEqual(submittedPayload.memberId, "BLM-001");
  assert.strictEqual(submittedPayload.requestedAmount, 40000);
  assert.strictEqual(submittedPayload.guarantors.length, 0);
  assert.strictEqual(sandbox.notifications.length, 0, "No warning notification should be triggered");
});

check("Client UI: submitLoanApplicationForm blocks submission with notification if non-self-covered and missing guarantors", () => {
  const sandbox = createClientSandbox();
  sandbox.applyLoanState.borrowerId = "BLM-002"; // Bob savings = 20k
  sandbox.elements["al-amount"].value = "50000"; // Exceeds savings
  sandbox.elements["al-tenor"].value = "12";
  sandbox.applyLoanState.guarantors = []; // 0 guarantors provided

  let serverCalled = false;
  sandbox.google = {
    script: {
      run: {
        withSuccessHandler: () => ({
          withFailureHandler: () => ({
            submitLoanApplication: () => { serverCalled = true; }
          })
        })
      }
    }
  };

  const scriptContent = loansUiCode.replace(/<script[^>]*>|<\/script>/gi, "");
  const script = new vm.Script(scriptContent + "\n; globalThis.submitForm = submitLoanApplicationForm;\n; globalThis.applyLoanState = applyLoanState;");
  const ctx = vm.createContext(sandbox);
  script.runInContext(ctx);

  ctx.applyLoanState.borrowerId = "BLM-002";
  ctx.applyLoanState.guarantors = [];
  ctx.submitForm();

  assert.strictEqual(serverCalled, false, "Server RPC should NOT be called");
  assert.strictEqual(sandbox.notifications.length, 1, "Must show warning notification");
  assert(sandbox.notifications[0].msg.includes("guarantor(s) with valid pledged amounts are required"));
});

console.log("\n===============================================================");
console.log(`=== SUMMARY: ${passedChecks} / ${totalChecks} CHECKS PASSED ===`);
console.log("===============================================================");

if (passedChecks === totalChecks) {
  console.log("\n🎉 All Self-Secured Loan verification checks PASSED successfully!");
  process.exit(0);
} else {
  console.error(`\n❌ ${totalChecks - passedChecks} checks failed.`);
  process.exit(1);
}
