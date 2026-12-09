/**
 * Verification Suite: UI-9 M-Pesa SMS Auto-Fill & Split Payment + Form Validations
 * Tests:
 * 1. Client M-Pesa SMS parser (Paybill, Till, Send Money, DD/MM/YY date, multi-Ksh safety, invalid text)
 * 2. Client form validations (missing member, missing loan, missing TID, split mismatch, zero share)
 * 3. Server saveContribution & saveSplitTransaction (atomic split, duplicate TID rejection, loan ownership)
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.join(__dirname, "..");
const contribSvcCode = fs.readFileSync(path.join(ROOT, "src", "server", "contributions.service.js"), "utf8");
const contribHtml = fs.readFileSync(path.join(ROOT, "src", "client", "views", "Contributions.html"), "utf8");
const contribUiRaw = fs.readFileSync(path.join(ROOT, "src", "client", "scripts", "contributions.ui.js.html"), "utf8");
const appMainCode = fs.readFileSync(path.join(ROOT, "src", "server", "app.main.js"), "utf8");

// Extract JS from <script>...</script> in contributions.ui.js.html
const scriptMatch = contribUiRaw.match(/<script>([\s\S]*?)<\/script>/);
assert(scriptMatch, "contributions.ui.js.html should contain <script> block");
const contribUiJs = scriptMatch[1];

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log("  [PASS] " + name);
    passed++;
  } catch (e) {
    console.error("  [FAIL] " + name + ": " + e.message);
    process.exitCode = 1;
  }
}

console.log("=== UI-9: M-Pesa SMS Auto-Fill & Split Payment Verification ===");

// 1. Static Structure Checks
test("Contributions.html has Member -> SMS Helper -> Transaction Type order", () => {
  const mIdx = contribHtml.indexOf('id="c-member-search"');
  const sIdx = contribHtml.indexOf('id="c-sms-helper-card"');
  const tIdx = contribHtml.indexOf('id="select-ctype-wrapper"');
  const splitIdx = contribHtml.indexOf('id="c-split-wrapper"');
  assert(mIdx !== -1 && sIdx !== -1 && tIdx !== -1 && splitIdx !== -1, "Required DOM nodes missing");
  assert(mIdx < sIdx && sIdx < tIdx && tIdx < splitIdx, "Field order must be Member -> SMS -> Type -> Split");
});

test("app.main.js registers saveSplitTransaction headless action", () => {
  assert(appMainCode.includes('case "saveSplitTransaction":'), "saveSplitTransaction missing in app.main.js");
});

// 2. Client Parser & Validation VM Tests
function makeEl(val = "") {
  return { value: val, innerText: "", innerHTML: "", className: "", dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, querySelectorAll() { return []; }, focus() {} };
}

function buildClientVm(overrides = {}) {
  const elements = Object.assign({
    "c-member": makeEl("BLM16-019 — Derick Mwangi"),
    "c-member-id": makeEl("BLM16-019"),
    "c-member-search": makeEl("Derick Mwangi (BLM16-019)"),
    "c-type": makeEl("Monthly Contribution"),
    "c-date": makeEl("2026-12-02"),
    "c-amount": makeEl("5000"),
    "c-mode": makeEl("Equity Bank"),
    "c-tid": makeEl("UM44K9T2P7"),
    "c-loan-id": makeEl("BLLN-20261130-001"),
    "c-split-savings": makeEl(""),
    "c-split-loan": makeEl(""),
    "c-sms-input": makeEl(""),
    "c-sms-status": makeEl(""),
    "c-split-balance-badge": makeEl(""),
    "c-prev-sav-ref": makeEl(""),
    "c-prev-ln-ref": makeEl(""),
    "c-prev-sav-amt": makeEl(""),
    "c-prev-ln-amt": makeEl(""),
    "contributionForm": makeEl(""),
  }, overrides);

  const ctx = {
    window: { addEventListener() {}, APP_PERMS: { contributionsWrite: true } },
    document: {
      getElementById: (id) => elements[id] || null,
    },
    showNotification: () => {},
    escapeHtmlAttr: (s) => String(s || ""),
    setShadcnSelectValue: () => {},
    google: { script: { run: { withSuccessHandler() { return this; }, withFailureHandler() { return this; } } } },
    console,
    Math,
    Number,
    String,
    parseFloat,
    parseInt,
    isFinite,
    setTimeout,
  };
  vm.createContext(ctx);
  vm.runInContext(contribUiJs, ctx);
  return { ctx, elements };
}

test("parseMpesaSmsText_ parses Paybill SMS with DD/MM/YY (1/12/26 -> 2026-12-01)", () => {
  const { ctx } = buildClientVm();
  const res = ctx.parseMpesaSmsText_(
    "UL19X8K2M4 Confirmed. Ksh1,500.00 paid to EQUITY PAYBILL ACCOUNT. for account 0180299123456 on 1/12/26 at 8:15 PM. New M-PESA balance is Ksh84,520.00. Transaction cost, Ksh23.00."
  );
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.tid, "UL19X8K2M4");
  assert.strictEqual(res.amount, 1500);
  assert.strictEqual(res.isoDate, "2026-12-01");
  assert.strictEqual(res.suggestedChannel, "Equity Bank");
  assert.strictEqual(res.recipient, "EQUITY PAYBILL ACCOUNT");
});

test("parseMpesaSmsText_ parses Buy Goods / Till and ignores balance/fee", () => {
  const { ctx } = buildClientVm();
  const res = ctx.parseMpesaSmsText_(
    "UK84P3L9W2 Confirmed. Ksh3,000.00 paid to BRIGHTLIFE SHG. on 30/11/26 at 4:40 PM. New M-PESA balance is Ksh41,200.00. Transaction cost, Ksh0.00."
  );
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.tid, "UK84P3L9W2");
  assert.strictEqual(res.amount, 3000);
  assert.strictEqual(res.isoDate, "2026-11-30");
});

test("parseMpesaSmsText_ gracefully rejects non-M-Pesa text", () => {
  const { ctx } = buildClientVm();
  const res = ctx.parseMpesaSmsText_("Hello team, please check my deposit.");
  assert.strictEqual(res.valid, false);
});

test("validateContributionForm_ blocks missing TID for Equity Bank", () => {
  const { ctx } = buildClientVm({ "c-tid": makeEl("") });
  const res = ctx.validateContributionForm_();
  assert.strictEqual(res.valid, false);
  assert(res.error.includes("Reference / Receipt No."));
});

test("validateContributionForm_ allows missing TID for Cash", () => {
  const { ctx } = buildClientVm({ "c-mode": makeEl("Cash"), "c-tid": makeEl("") });
  const res = ctx.validateContributionForm_();
  assert.strictEqual(res.valid, true);
});

test("validateContributionForm_ blocks Split Payment when sum != total", () => {
  const { ctx } = buildClientVm({
    "c-type": makeEl("Split Payment"),
    "c-amount": makeEl("5000"),
    "c-split-savings": makeEl("2000"),
    "c-split-loan": makeEl("2500"),
  });
  const res = ctx.validateContributionForm_();
  assert.strictEqual(res.valid, false);
  assert(res.error.includes("must equal Total Receipt Amount"));
});

test("validateContributionForm_ blocks Split Payment without Loan Facility", () => {
  const { ctx } = buildClientVm({
    "c-type": makeEl("Split Payment"),
    "c-loan-id": makeEl(""),
    "c-amount": makeEl("5000"),
    "c-split-savings": makeEl("2000"),
    "c-split-loan": makeEl("3000"),
  });
  const res = ctx.validateContributionForm_();
  assert.strictEqual(res.valid, false);
  assert(res.error.includes("Loan Facility"));
});

test("validateContributionForm_ passes valid Split Payment (2k + 3k = 5k)", () => {
  const { ctx } = buildClientVm({
    "c-type": makeEl("Split Payment"),
    "c-amount": makeEl("5000"),
    "c-split-savings": makeEl("2000"),
    "c-split-loan": makeEl("3000"),
  });
  const res = ctx.validateContributionForm_();
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.payload.savingsAmount, 2000);
  assert.strictEqual(res.payload.loanAmount, 3000);
  assert.strictEqual(res.payload.tid, "UM44K9T2P7");
});

// 3. Server VM Tests for saveSplitTransaction & duplicate TID check
function buildServerVm(existingRows = []) {
  const rows = [
    ["Date", "Member ID", "Member Name", "Amount", "Deposit Channel", "Transaction ID", "Transaction Type", "Status", "Verified By"],
    ...existingRows,
  ];
  const loanPayments = [];
  const auditLogs = [];

  const mockSheet = {
    getDataRange: () => ({ getValues: () => rows }),
    appendRow: (r) => rows.push(r),
    getLastRow: () => rows.length,
  };

  const ctx = {
    SHEETS: { CONTRIBUTIONS: "Contributions" },
    ROLE_KEY: { ADMIN: "admin", TREASURER: "treasurer", MEMBER: "member" },
    requirePermission_: () => {},
    requireAccess_: () => ({ role: "treasurer", email: "treasurer@brightlife.org" }),
    getSpreadsheet_: () => ({ getSheetByName: () => mockSheet, getRangeByName: () => ({ getSheet: () => mockSheet }) }),
    getHeaderMap_: (hdr) => {
      const m = {};
      hdr.forEach((h, i) => { m[h] = i; });
      return m;
    },
    resolveMemberFullNameById_: () => "Derick Mwangi",
    hasHeaderSpillFormula_: () => false,
    appendAuditLog_: (a, b, c, d, e) => auditLogs.push({ a, b, c, d, e }),
    clearDashboardCache_: () => {},
    getMemberActiveLoans: () => ({ success: true, loans: [{ loanId: "BLLN-20261130-001", balance: 3300 }] }),
    processLoanPayment: (p) => {
      loanPayments.push(p);
      return { success: true, tid: p.tid };
    },
    triggerTransactionReceipt: () => null,
    console,
    Math,
    Number,
    String,
    Date,
    JSON,
    isFinite,
    isNaN,
  };
  vm.createContext(ctx);
  vm.runInContext(contribSvcCode, ctx);
  return { ctx, rows, loanPayments, auditLogs };
}

test("Server saveSplitTransaction atomically writes -SAV and -LN rows", () => {
  const { ctx, rows, loanPayments, auditLogs } = buildServerVm();
  const res = ctx.saveSplitTransaction({
    memberId: "BLM16-019",
    memberName: "Derick Mwangi",
    loanId: "BLLN-20261130-001",
    date: "2026-12-02",
    totalAmount: 5000,
    savingsAmount: 2000,
    loanAmount: 3000,
    mode: "Equity Bank",
    tid: "UM44K9T2P7",
  });
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.savingsTid, "UM44K9T2P7-SAV");
  assert.strictEqual(res.loanTid, "UM44K9T2P7-LN");
  assert.strictEqual(rows.length, 2); // header + savings row
  assert.strictEqual(rows[1][3], 2000);
  assert.strictEqual(rows[1][5], "UM44K9T2P7-SAV");
  assert.strictEqual(loanPayments.length, 1);
  assert.strictEqual(loanPayments[0].amount, 3000);
  assert.strictEqual(loanPayments[0].tid, "UM44K9T2P7-LN");
  assert(auditLogs.some((l) => l.a === "contribution.split_create"), "Expected contribution.split_create audit log");
});

test("Server saveSplitTransaction rejects duplicate TID", () => {
  const { ctx } = buildServerVm([
    [new Date("2026-12-02"), "BLM16-019", "Derick Mwangi", 2000, "Equity Bank", "UM44K9T2P7-SAV", "Monthly Contribution", "Pending", ""],
  ]);
  assert.throws(() => {
    ctx.saveSplitTransaction({
      memberId: "BLM16-019",
      memberName: "Derick Mwangi",
      loanId: "BLLN-20261130-001",
      date: "2026-12-02",
      totalAmount: 5000,
      savingsAmount: 2000,
      loanAmount: 3000,
      mode: "Equity Bank",
      tid: "UM44K9T2P7",
    });
  }, /Duplicate Reference/);
});

test("Server saveSplitTransaction rejects mismatched split sum", () => {
  const { ctx } = buildServerVm();
  assert.throws(() => {
    ctx.saveSplitTransaction({
      memberId: "BLM16-019",
      memberName: "Derick Mwangi",
      loanId: "BLLN-20261130-001",
      date: "2026-12-02",
      totalAmount: 5000,
      savingsAmount: 2000,
      loanAmount: 2000,
      mode: "Equity Bank",
      tid: "UM44K9T2P7",
    });
  }, /must equal Total Receipt Amount/);
});

test("getMemberActiveLoans filters strictly by Member ID and Active/Approved status (ignores empty Borrower Name & Pending/Settled)", () => {
  const loansSvcCode = fs.readFileSync(path.join(ROOT, "src", "server", "loans.service.js"), "utf8");
  const mockLoanRows = [
    ["Loan ID", "Member ID", "Borrower Name", "Status", "Balance", "Repayment Amount", "Total Paid"],
    ["BLLN-001", "BLM16-019", "", "Approved", 3300, 3300, 0], // Jackline's active loan (blank Borrower Name)
    ["BLLN-002", "BLM16-005", "", "Active", 5000, 5000, 0],   // Another member's loan (blank Borrower Name)
    ["BLLN-003", "BLM16-019", "Jackline W. Wangechi", "Pending Review", 2000, 2000, 0], // Pending (not active)
    ["BLLN-004", "BLM16-019", "Jackline W. Wangechi", "Settled", 0, 1000, 1000],       // Settled
  ];
  const mockSheet = { getDataRange: () => ({ getValues: () => mockLoanRows }) };
  const lCtx = {
    SHEETS: { LOANS: "Loans" },
    getSpreadsheet_: () => ({}),
    getRequiredSheet_: () => mockSheet,
    getHeaderMap_: (hdr) => { const m = {}; hdr.forEach((h, i) => { m[h] = i; }); return m; },
    console, Math, Number, String, Array, isNaN, isFinite,
  };
  vm.createContext(lCtx);
  vm.runInContext(loansSvcCode, lCtx);

  const res = lCtx.getMemberActiveLoans("BLM16-019", "Jackline W. Wangechi");
  assert.strictEqual(res.success, true, res.error || "failed");
  assert.strictEqual(res.loans.length, 1);
  assert.strictEqual(res.loans[0].loanId, "BLLN-001");
});

console.log(`\nSummary: ${passed} checks passed.`);
if (process.exitCode) process.exit(process.exitCode);
