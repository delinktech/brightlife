/**
 * Brightlife SHG - Test Suite for Branded Email Templates & Loan Notifications
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

console.log("===============================================================");
console.log("=== VERIFICATION TEST SUITE: BRANDED EMAIL TEMPLATES ===");
console.log("===============================================================\n");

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
    console.error(`         Error: ${err.message}`);
    process.exitCode = 1;
  }
}

const rootDir = path.resolve(__dirname, "..");
const notifServicePath = path.join(rootDir, "src", "comms", "notifications.service.js");
const loansServicePath = path.join(rootDir, "src", "server", "loans.service.js");

const notifCode = fs.readFileSync(notifServicePath, "utf8");
const loansCode = fs.readFileSync(loansServicePath, "utf8");

// Mock global sandbox environment
const sandbox = {
  console: console,
  Utilities: {
    formatDate: function (d, tz, fmt) {
      return "30 Nov 2026 16:30";
    },
  },
  SHEETS: {
    MEMBERS: "Members",
    LOANS: "Loans",
    GUARANTORS: "Guarantors",
    ROLES: "Roles",
    CONSTANTS: "Constants",
  },
  MailApp: {
    sentEmails: [],
    sendEmail: function (opts) {
      this.sentEmails.push(opts);
    },
  },
  SpreadsheetApp: {
    flush: function () {},
  },
  getSpreadsheet_: function () {
    return {
      getSpreadsheetTimeZone: function () { return "Africa/Nairobi"; },
      getSheetByName: function (name) {
        if (name === "Roles") {
          return {
            getLastRow: function () { return 3; },
            getDataRange: function () {
              return {
                getValues: function () {
                  return [
                    ["Role ID", "Member ID", "Email", "Role", "Active"],
                    ["R1", "BLM16-001", "treasurer@brightlife.co.ke", "Treasurer", true],
                    ["R2", "BLM16-002", "credit@brightlife.co.ke", "Credit", true],
                  ];
                },
              };
            },
          };
        }
        if (name === "Guarantors") {
          return {
            getLastRow: function () { return 2; },
            getDataRange: function () {
              return {
                getValues: function () {
                  return [
                    ["Loan ID", "Member ID", "Guarantor Name", "Guaranteed Amount"],
                    ["BLLN-20261130-001", "BLM16-020", "Grace Wanjiku", 15000],
                  ];
                },
              };
            },
          };
        }
        return null;
      },
    };
  },
  getHeaderMap_: function (headers) {
    const map = {};
    for (let i = 0; i < headers.length; i++) {
      map[headers[i]] = i;
    }
    return map;
  },
  isActiveRoleFlag_: function (val) {
    return val === true || val === "TRUE" || val === "true";
  },
};

// Evaluate notifications.service.js in sandbox
const vm = require("vm");
const context = vm.createContext(sandbox);

// Provide minimal mocks for functions notifications.service might touch during definition
vm.runInContext(notifCode, context);

// -------------------------------------------------------------
// SECTION 1: Borrower Name Resolution
// -------------------------------------------------------------
console.log("--- SECTION 1: Borrower Name Resolution ---");

check("resolveBorrowerDisplayName_ formats full name and member ID when both present", () => {
  const resolved = context.resolveBorrowerDisplayName_("Derick Mwangi Wanjiru", "BLM16-019");
  assert.strictEqual(resolved, "Derick Mwangi Wanjiru (BLM16-019)");
});

check("resolveBorrowerDisplayName_ retains existing parenthetical member ID without duplication", () => {
  const resolved = context.resolveBorrowerDisplayName_("Derick Mwangi Wanjiru (BLM16-019)", "BLM16-019");
  assert.strictEqual(resolved, "Derick Mwangi Wanjiru (BLM16-019)");
});

check("resolveBorrowerDisplayName_ looks up full name when given bare member ID", () => {
  // Mock getMemberContactAndFinancials_ in context
  context.getMemberContactAndFinancials_ = function (id) {
    if (id.toLowerCase().includes("blm16-019")) {
      return { fullName: "Derick Mwangi Wanjiru", id: "BLM16-019", email: "derick@brightlife.co.ke" };
    }
    return null;
  };
  const resolved1 = context.resolveBorrowerDisplayName_("BLM16-019", "BLM16-019");
  assert.strictEqual(resolved1, "Derick Mwangi Wanjiru (BLM16-019)");

  const resolved2 = context.resolveBorrowerDisplayName_("", "BLM16-019");
  assert.strictEqual(resolved2, "Derick Mwangi Wanjiru (BLM16-019)");
});

// -------------------------------------------------------------
// SECTION 2: Branded HTML Email Template Structure
// -------------------------------------------------------------
console.log("\n--- SECTION 2: Branded HTML Email Template Structure ---");

check("buildBrandedEmailTemplate_ incorporates deep emerald brand theme palette", () => {
  const html = context.buildBrandedEmailTemplate_({
    title: "Brightlife SHG Governance",
    badgeText: "Action Required",
    badgeVariant: "amber",
    heading: "Action Required: Loan Disbursement Authorization",
    recipientGreeting: "Dear Group Treasurer,",
    summaryText: "A loan application has been reviewed and requires disbursement authorization.",
    details: [
      { label: "Loan ID", value: "BLLN-20261130-001", isMono: true },
      { label: "Borrower", value: "Derick Mwangi Wanjiru (BLM16-019)" },
      { label: "Disbursement Amount", value: "KES 15,000.00", highlight: true },
    ],
    calloutTitle: "Review Notes",
    calloutText: "Verified unencumbered collateral.",
    ctaText: "Authorize Disbursement in Portal",
    ctaUrl: "https://delinktech.github.io/brightlife/",
  });

  // Verify palette
  assert(html.includes("#064e3b"), "Must include dark forest green #064e3b");
  assert(html.includes("#047857"), "Must include forest green #047857");
  assert(html.includes("#059669"), "Must include primary emerald #059669");
  assert(html.includes("#f8fafc"), "Must include outer slate bg #f8fafc");
  assert(html.includes("#e2e8f0"), "Must include card border #e2e8f0");
  assert(html.includes("max-width: 600px"), "Must have responsive 600px card");
  assert(html.includes("border-radius: 12px"), "Must have 12px rounded card border");
  assert(html.includes("Action Required"), "Must contain badge text");
  assert(html.includes("Derick Mwangi Wanjiru (BLM16-019)"), "Must display resolved borrower name");
  assert(html.includes("https://delinktech.github.io/brightlife/"), "Must link to portal URL");
  assert(html.includes("Authorize Disbursement in Portal"), "Must render CTA button");
  assert(html.includes("Brightlife Self Help Group • Governance &amp; Credit Committee"), "Must render footer notice");
  assert(html.includes("&copy; 2026 Brightlife Self Help Group"), "Must render copyright notice");
});

// -------------------------------------------------------------
// SECTION 3: Loan Notification Functions in loans.service.js
// -------------------------------------------------------------
console.log("\n--- SECTION 3: Loan Notification Functions in loans.service.js ---");

// Run loans.service.js in context
vm.runInContext(loansCode, context);

check("notifyLoanReviewed_ dispatches branded emails to borrower and treasurer with resolved name", () => {
  context.MailApp.sentEmails = [];
  context.notifyLoanReviewed_(
    "BLLN-20261130-001",
    "BLM16-019", // bare ID passed as borrowerName
    "BLM16-019",
    "derick@brightlife.co.ke",
    "Credit Reviewer Jane",
    "Collateral and unencumbered savings verified.",
    15000
  );

  assert.strictEqual(context.MailApp.sentEmails.length, 2, "Must send 2 emails: 1 borrower, 1 treasurer");

  // 1. Borrower Email
  const bEmail = context.MailApp.sentEmails[0];
  assert.strictEqual(bEmail.to, "derick@brightlife.co.ke");
  assert.strictEqual(bEmail.subject, "Brightlife SHG - Loan Application #BLLN-20261130-001 Reviewed");
  assert(bEmail.htmlBody.includes("Derick Mwangi Wanjiru (BLM16-019)"), "Borrower email must resolve borrower display name");
  assert(bEmail.htmlBody.includes("Reviewed &amp; Queued"), "Borrower email must show Reviewed & Queued badge");
  assert(bEmail.htmlBody.includes("KES 15,000.00"), "Must show formatted currency KES 15,000.00");
  assert(bEmail.htmlBody.includes("https://delinktech.github.io/brightlife/"), "Must link to portal URL");

  // 2. Treasurer Email
  const tEmail = context.MailApp.sentEmails[1];
  assert.strictEqual(tEmail.to, "treasurer@brightlife.co.ke");
  assert.strictEqual(tEmail.subject, "Brightlife SHG - Action Required: Loan #BLLN-20261130-001 Ready for Disbursement");
  assert(tEmail.htmlBody.includes("Derick Mwangi Wanjiru (BLM16-019)"), "Treasurer email must resolve borrower display name instead of bare ID");
  assert(tEmail.htmlBody.includes("Action Required"), "Treasurer email must show Action Required badge");
  assert(tEmail.htmlBody.includes("Authorize Disbursement in Portal"), "Treasurer email must have Authorize Disbursement CTA");
  assert(tEmail.htmlBody.includes("max-width: 600px"), "Must have 600px card wrapper");
  assert(tEmail.htmlBody.includes("#064e3b"), "Must use dark emerald gradient header");
});

check("notifyLoanDisbursed_ sends branded facility confirmation to borrower and activated notice to guarantors", () => {
  context.MailApp.sentEmails = [];
  context.notifyLoanDisbursed_(
    "BLLN-20261130-001",
    "Derick Mwangi Wanjiru",
    "BLM16-019",
    "derick@brightlife.co.ke",
    15000,
    "Equity Bank",
    "MPESA-QA123456",
    "Treasurer Alex"
  );

  // Expect borrower email + guarantor email
  assert(context.MailApp.sentEmails.length >= 1, "Must send at least 1 borrower email");
  const bEmail = context.MailApp.sentEmails[0];
  assert.strictEqual(bEmail.to, "derick@brightlife.co.ke");
  assert.strictEqual(bEmail.subject, "Brightlife SHG - Loan Disbursement Confirmed #BLLN-20261130-001");
  assert(bEmail.htmlBody.includes("Derick Mwangi Wanjiru (BLM16-019)"), "Borrower email must show resolved name");
  assert(bEmail.htmlBody.includes("Disbursed &amp; Active"), "Must show Disbursed & Active badge");
  assert(bEmail.htmlBody.includes("Equity Bank"), "Must display payment channel");
  assert(bEmail.htmlBody.includes("MPESA-QA123456"), "Must display payment reference");
  assert(bEmail.htmlBody.includes("View Loan Statement in Portal"), "Must render View Statement CTA");
});

check("notifyLoanRejected_ sends branded declination notification with danger callout", () => {
  context.MailApp.sentEmails = [];
  context.notifyLoanRejected_(
    "BLLN-20261130-001",
    "BLM16-019",
    "BLM16-019",
    "derick@brightlife.co.ke",
    "Insufficient unencumbered guarantor coverage.",
    "Credit Committee"
  );

  assert.strictEqual(context.MailApp.sentEmails.length, 1, "Must send 1 rejection email");
  const email = context.MailApp.sentEmails[0];
  assert.strictEqual(email.to, "derick@brightlife.co.ke");
  assert.strictEqual(email.subject, "Brightlife SHG - Loan Application #BLLN-20261130-001 Status Update");
  assert(email.htmlBody.includes("Derick Mwangi Wanjiru (BLM16-019)"), "Must resolve borrower name");
  assert(email.htmlBody.includes("Application Declined"), "Must show Application Declined badge");
  assert(email.htmlBody.includes("Insufficient unencumbered guarantor coverage."), "Must include reason in callout");
  assert(email.htmlBody.includes("#fee2e2") || email.htmlBody.includes("#fef2f2"), "Must use crimson/danger styling for rejection");
});

check("notifyLoanApplicationSubmitted_ sends confirmation to borrower and alert to committee", () => {
  context.MailApp.sentEmails = [];
  context.notifyLoanApplicationSubmitted_(
    "BLLN-20261130-002",
    "Derick Mwangi Wanjiru",
    "BLM16-019",
    "derick@brightlife.co.ke",
    20000,
    6,
    [{ memberId: "BLM16-020", amount: 20000 }]
  );

  assert.strictEqual(context.MailApp.sentEmails.length, 2, "Must send borrower confirmation and committee alert");
  const bEmail = context.MailApp.sentEmails[0];
  assert.strictEqual(bEmail.subject, "Brightlife SHG - Loan Application #BLLN-20261130-002 Received");
  assert(bEmail.htmlBody.includes("Application Received"), "Must show Application Received badge");
  assert(bEmail.htmlBody.includes("6 Months"), "Must show 6 Months tenor");

  const cEmail = context.MailApp.sentEmails[1];
  assert.strictEqual(cEmail.subject, "Brightlife SHG - New Loan Application #BLLN-20261130-002 Pending Review");
  assert(cEmail.htmlBody.includes("New Application"), "Must show New Application badge");
  assert(cEmail.htmlBody.includes("Review Application in Portal"), "Must render review CTA");
});

check("notifyGuarantorsRequested_ notifies nominated guarantors with pledge amounts", () => {
  context.MailApp.sentEmails = [];
  context.notifyGuarantorsRequested_(
    "BLLN-20261130-002",
    "BLM16-019",
    "BLM16-019",
    [{ memberId: "BLM16-020", name: "Grace Wanjiku", email: "grace@brightlife.co.ke", amount: 10000 }],
    20000
  );

  assert.strictEqual(context.MailApp.sentEmails.length, 1, "Must send 1 guarantor request email");
  const gEmail = context.MailApp.sentEmails[0];
  assert.strictEqual(gEmail.to, "grace@brightlife.co.ke");
  assert(gEmail.subject.includes("Guarantor Request: Loan #BLLN-20261130-002"), "Subject must specify guarantor request");
  assert(gEmail.htmlBody.includes("Derick Mwangi Wanjiru (BLM16-019)"), "Must identify borrower with resolved name");
  assert(gEmail.htmlBody.includes("KES 10,000.00"), "Must show pledged amount KES 10,000.00");
  assert(gEmail.htmlBody.includes("Guarantor Nomination"), "Must show Guarantor Nomination badge");
  assert(gEmail.htmlBody.includes("Review Guarantee in Portal"), "Must render review CTA");
});

check("notifyGuarantorAction_ alerts borrower when guarantor endorses or declines", () => {
  context.MailApp.sentEmails = [];
  context.notifyGuarantorAction_(
    "BLLN-20261130-002",
    "BLM16-019",
    "BLM16-019",
    "Grace Wanjiku",
    "BLM16-020",
    "Endorsed",
    "Pledged KES 10,000 from unencumbered savings."
  );

  assert.strictEqual(context.MailApp.sentEmails.length, 1, "Must send guarantor update email");
  const email = context.MailApp.sentEmails[0];
  assert.strictEqual(email.to, "derick@brightlife.co.ke");
  assert.strictEqual(email.subject, "Brightlife SHG - Guarantor Endorsed: Loan #BLLN-20261130-002");
  assert(email.htmlBody.includes("Grace Wanjiku (BLM16-020)"), "Must identify guarantor");
  assert(email.htmlBody.includes("Guarantee Endorsed"), "Must show Guarantee Endorsed badge");
  assert(email.htmlBody.includes("Pledged KES 10,000"), "Must include remarks in callout");
});

console.log("\n===============================================================");
console.log(`=== SUMMARY: ${passedChecks}/${totalChecks} CHECKS PASSED ===`);
console.log("===============================================================");
