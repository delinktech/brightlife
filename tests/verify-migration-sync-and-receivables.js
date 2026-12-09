const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const rootDir = path.join(__dirname, "..");

function loadFile(relPath, sandbox) {
  const fullPath = path.join(rootDir, relPath);
  const code = fs.readFileSync(fullPath, "utf8");
  vm.runInContext(code, sandbox, { filename: relPath });
}

function makeSheet(name, rows) {
  const data = rows.map((r) => r.slice());
  return {
    getName: () => name,
    getLastRow: () => data.length,
    getLastColumn: () => (data[0] ? data[0].length : 0),
    getDataRange: () => ({
      getValues: () => data.map((r) => r.slice()),
    }),
    getRange: (row, col, numRows = 1, numCols = 1) => ({
      getValues: () => data.slice(row - 1, row - 1 + numRows).map((r) => r.slice(col - 1, col - 1 + numCols)),
      getValue: () => (data[row - 1] ? data[row - 1][col - 1] : ""),
      setValue: (v) => {
        while (data.length < row) data.push([]);
        data[row - 1][col - 1] = v;
      },
      setFormula: () => {},
      clearContent: () => {},
    }),
    appendRow: (r) => data.push(r.slice()),
    _data: data,
  };
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log("  [PASS]", name);
    passed++;
  } catch (err) {
    console.error("  [FAIL]", name, "-", err.message);
    process.exitCode = 1;
  }
}

console.log("=== Layer 3 Backend Sync & Receivables Verification ===");

// 1. Verify source-level invariants
test("loans.service.js uses Deposit Channel with Payment Mode fallback", () => {
  const src = fs.readFileSync(path.join(rootDir, "src/server/loans.service.js"), "utf8");
  assert(src.includes('col["Deposit Channel"] !== undefined ? col["Deposit Channel"] : col["Payment Mode"]'));
  assert(src.includes('repCol["Deposit Channel"] !== undefined ? repCol["Deposit Channel"] : repCol["Payment Mode"]'));
});

test("audit.service.js filters <>Loan Repayment and registers new Named Ranges", () => {
  const src = fs.readFileSync(path.join(rootDir, "src/server/audit.service.js"), "utf8");
  assert(src.includes('Contributions_Type, "<>Loan Repayment"'));
  assert(src.includes('"Investments_AssetClass"'));
  assert(src.includes('"Cashflows_PaymentStatus"'));
});

test("loan.form.migration.js subtracts trsFee from interest and skips Grand Total", () => {
  const src = fs.readFileSync(path.join(rootDir, "src/migration/loan.form.migration.js"), "utf8");
  assert(src.includes("amountToRepay - amountBorrowed - trsFee"));
  assert(src.includes("/^grand\\s*total$/i.test(rawLoanId)"));
});

// 2. Behavioral tests on projects.service.js
const auditLogs = [];
const cfSheet = makeSheet("Investment Cashflows", [
  ["Transaction ID", "Date", "Entity Type", "Entity ID", "Flow Type", "Category", "Description", "Amount", "Transaction Fee", "Payment Channel", "Payment Status", "Reference", "Recorded By", "Recorded At"],
  ["BLICF-20260101-AAAAAA", new Date("2026-01-01"), "Project", "PRJ-001", "Dividend", "Dividend", "Synthetic dividend", 50000, 0, "Equity Bank", "Pending Payment", "REF-1", "Treasurer", "2026-01-01 10:00:00"],
]);
const invSheet = makeSheet("Investments", [
  ["Investment ID", "Name", "Asset Class", "Money Invested", "Current Value", "Carrying Value"],
  ["INV-001", "CIC Money Market", "Money Market Fund", 300000, 300000, 300000],
  ["INV-002", "Treasury Bond 2026", "Fixed Income", 200000, 200000, 200000],
]);
const accSheet = makeSheet("Accounts", [
  ["Org. Name", "System Balance"],
  ["CIC MMF", 300000],
  ["Equity Bank", 150000],
]);

const sheetsMap = {
  "investment cashflows": cfSheet,
  "investments": invSheet,
  "accounts": accSheet,
};

const sandbox = vm.createContext({
  console,
  Math,
  Date,
  JSON,
  String,
  Number,
  Boolean,
  Array,
  Object,
  isFinite,
  SHEETS: {
    INVESTMENT_CASHFLOWS: "Investment Cashflows",
    INVESTMENTS: "Investments",
    INVESTMENT_PROJECTS: "Investment Projects",
    INVESTMENT_LEDGER: "InvestmentLedger",
    ACCOUNTS: "Accounts",
    MEMBERS: "Members",
    LOANS: "Loans",
    LOAN_REPAYMENTS: "Loan Repayments",
    SUMMARY_KPIS: "Summary_KPIs",
  },
  INVESTMENT_ENGINE: {
    ENTITY_TYPES: ["Investment", "Project"],
    FLOW_TYPES: ["Capital In", "Expense", "Revenue", "Dividend", "Withdrawal"],
  },
  requirePermission_: () => ({ roleSheetName: "Treasurer", memberName: "Synthetic Treasurer" }),
  withInvestmentLock_: (fn) => fn(),
  getRequiredSheet_: (name) => sheetsMap[name.toLowerCase()],
  getSheetByNameInsensitive_: (_ss, name) => sheetsMap[name.toLowerCase()] || null,
  getSpreadsheet_: () => ({ getSpreadsheetTimeZone: () => "Africa/Nairobi" }),
  getHeaderMap_: (headers) => {
    const m = {};
    headers.forEach((h, i) => { m[String(h).trim()] = i; });
    return m;
  },
  appendAuditLog_: (action, entity, id, details, meta) => {
    auditLogs.push({ action, entity, id, details, meta });
  },
  clearDashboardCache_: () => {},
  getCurrentUserEmail_: () => "treasurer@example.test",
  round2_: (n) => Math.round((Number(n) || 0) * 100) / 100,
  valueInvestmentRow_: (row, col) => ({ carryingValue: Number(row[col["Carrying Value"]]) || 0 }),
  getStandaloneProjectCarryingItems_: () => [],
  normalizeLedgerType_: (t) => String(t || "").trim().toLowerCase(),
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
});

loadFile("src/server/projects.service.js", sandbox);

test("aggregateLedgerByEntity_ tracks pendingReceivables and pendingReceivablesCount", () => {
  const unified = [
    ["Date", "Entity ID", "Type", "Category", "Description", "Amount", "Transaction Fee", "Entity Type", "Payment Status"],
    [new Date("2026-01-01"), "PRJ-001", "Revenue", "Dividend", "Synthetic dividend", 50000, 0, "Project", "Pending Payment"],
  ];
  const agg = sandbox.aggregateLedgerByEntity_(unified);
  assert.strictEqual(agg["PRJ-001"].pendingReceivables, 50000);
  assert.strictEqual(agg["PRJ-001"].pendingReceivablesCount, 1);
});

test("markInvestmentCashflowPaid updates status to Paid and logs to Audit Log", () => {
  const res = sandbox.markInvestmentCashflowPaid({ transactionId: "BLICF-20260101-AAAAAA" });
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.paymentStatus, "Paid");
  assert.strictEqual(cfSheet._data[1][10], "Paid");
  assert.strictEqual(auditLogs.length, 1);
  assert.strictEqual(auditLogs[0].action, "investment.cashflow.paid");

  const res2 = sandbox.markInvestmentCashflowPaid({ transactionId: "BLICF-20260101-AAAAAA" });
  assert.strictEqual(res2.success, true);
  assert.strictEqual(res2.alreadyPaid, true);
});

test("computeSummaryKpisBaseline_ de-duplicates MMF when Accounts holds CIC MMF", () => {
  const kpis = sandbox.computeSummaryKpisBaseline_({});
  assert.strictEqual(kpis.totalInvestmentAssets, 200000);
});

console.log(`\n=== SUMMARY: ${passed} CHECKS PASSED ===`);
