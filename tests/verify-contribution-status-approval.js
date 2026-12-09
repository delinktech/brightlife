/**
 * Brightlife SHG - Verification Test for Transaction Approval Status Updates
 * Covers duplicate Transaction IDs, rowNumber preference, missing Status column,
 * and cross-sheet Loan Repayment sync with "Transaction Type" header.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const rootDir = path.resolve(__dirname, "..");
const contribCode = fs.readFileSync(path.join(rootDir, "src", "server", "contributions.service.js"), "utf8");
const loansCode = fs.readFileSync(path.join(rootDir, "src", "server", "loans.service.js"), "utf8");

function makeSheet(rows) {
  const data = rows.map((r) => r.slice());
  return {
    getDataRange: () => ({ getValues: () => data.map((r) => r.slice()) }),
    getLastRow: () => data.length,
    getLastColumn: () => (data[0] ? data[0].length : 0),
    getRange: (row, col, numRows = 1, numCols = 1) => ({
      getValues: () => {
        const out = [];
        for (let r = 0; r < numRows; r++) {
          out.push(data[row - 1 + r].slice(col - 1, col - 1 + numCols));
        }
        return out;
      },
      setValue: (val) => {
        data[row - 1][col - 1] = val;
      },
      getFormula: () => "",
    }),
    _data: data,
  };
}

function createSandbox(sheetsMap) {
  let flushed = 0;
  const ss = {
    getSheetByName: (name) => sheetsMap[name] || null,
  };
  const sandbox = {
    console,
    Date,
    Math,
    Number,
    String,
    JSON,
    SHEETS: {
      CONTRIBUTIONS: "Contributions",
      LOAN_REPAYMENTS: "Loan Repayments",
      LOANS: "Loans",
    },
    ROLE_KEY: { ADMIN: "admin", TREASURER: "treasurer" },
    LOAN_STATUS: { ACTIVE: "Active", SETTLED: "Settled" },
    SpreadsheetApp: {
      flush: () => {
        flushed += 1;
      },
    },
    getSpreadsheet_: () => ss,
    getRequiredSheet_: (name) => {
      if (!sheetsMap[name]) throw new Error("Missing sheet: " + name);
      return sheetsMap[name];
    },
    getHeaderMap_: (headers) => {
      const map = {};
      headers.forEach((h, idx) => {
        map[String(h).trim()] = idx;
      });
      return map;
    },
    requirePermission_: () => ({ roleKey: "treasurer", permissions: { contributionsWrite: true } }),
    requireAccess_: () => ({ email: "treasurer@example.com", roleKey: "treasurer" }),
    appendAuditLog_: () => {},
    clearDashboardCache_: () => {},
    triggerTransactionReceipt: () => ({ sent: true }),
    getMemberActiveLoans: () => ({ success: true, loans: [] }),
    _getFlushedCount: () => flushed,
  };
  vm.createContext(sandbox);
  vm.runInContext(contribCode, sandbox);
  vm.runInContext(loansCode, sandbox);
  return sandbox;
}

let passed = 0;
let total = 0;
function check(name, fn) {
  total++;
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

console.log("=== VERIFYING TRANSACTION APPROVAL STATUS FIXES ===");

check("1. Duplicate Transaction ID uses matching rowNumber instead of earlier Approved row", () => {
  const contribSheet = makeSheet([
    ["Transaction ID", "Member ID", "Member Name", "Transaction Type", "Amount", "Status", "Verified By"],
    ["N/A", "M001", "Alice", "Monthly Contribution", 1000, "Approved", "old@example.com"],
    ["N/A", "M002", "Bob", "Monthly Contribution", 2000, "Pending", ""],
  ]);
  const sb = createSandbox({ Contributions: contribSheet });
  const res = sb.updateContributionStatus({ tid: "N/A", rowNumber: 3, status: "Approved" });
  assert.strictEqual(res.success, true);
  assert.strictEqual(contribSheet._data[1][5], "Approved");
  assert.strictEqual(contribSheet._data[1][6], "old@example.com");
  assert.strictEqual(contribSheet._data[2][5], "Approved");
  assert.strictEqual(contribSheet._data[2][6], "treasurer@example.com");
  assert.ok(sb._getFlushedCount() >= 1, "SpreadsheetApp.flush() should be called");
});

check("2. Duplicate Transaction ID without rowNumber prefers Pending row", () => {
  const contribSheet = makeSheet([
    ["Transaction ID", "Member ID", "Member Name", "Transaction Type", "Amount", "Status", "Verified By"],
    ["N/A", "M001", "Alice", "Monthly Contribution", 1000, "Approved", "old@example.com"],
    ["N/A", "M002", "Bob", "Monthly Contribution", 2000, "Pending", ""],
  ]);
  const sb = createSandbox({ Contributions: contribSheet });
  const res = sb.updateContributionStatus({ tid: "N/A", status: "Approved" });
  assert.strictEqual(res.success, true);
  assert.strictEqual(contribSheet._data[2][5], "Approved");
  assert.strictEqual(contribSheet._data[2][6], "treasurer@example.com");
});

check("3. Missing Status column returns failure instead of silent success", () => {
  const contribSheet = makeSheet([
    ["Transaction ID", "Member ID", "Amount"],
    ["TX-100", "M001", 1000],
  ]);
  const sb = createSandbox({ Contributions: contribSheet });
  const res = sb.updateContributionStatus({ tid: "TX-100", rowNumber: 2, status: "Approved" });
  assert.strictEqual(res.success, false);
  assert.match(res.error, /Status/i);
});

check("4. updateLoanRepaymentStatus syncs Contributions using 'Transaction Type' header and prefers Pending", () => {
  const repSheet = makeSheet([
    ["Payment ID", "Loan ID", "Member ID", "Transaction ID", "Total Paid", "Status", "Verified By"],
    ["PAY-1", "LN-1", "M002", "", 500, "Pending", ""],
  ]);
  const loansSheet = makeSheet([
    ["Loan ID", "Total Paid", "Repayment Amount", "Requested Amount", "Interest", "Transaction Fee", "Balance", "Status", "Principal Paid", "Interest Paid", "Fee Paid"],
    ["LN-1", 0, 1000, 900, 80, 20, 1000, "Active", 0, 0, 0],
  ]);
  const contribSheet = makeSheet([
    ["Transaction ID", "Member ID", "Transaction Type", "Amount", "Status", "Verified By"],
    ["N/A", "M002", "Loan Repayment", 500, "Approved", "old@example.com"],
    ["", "M002", "Loan Repayment", 500, "Pending", ""],
  ]);
  const sb = createSandbox({
    "Loan Repayments": repSheet,
    Loans: loansSheet,
    Contributions: contribSheet,
  });
  const res = sb.updateLoanRepaymentStatus({ paymentId: "PAY-1", status: "Approved", skipReceipt: true });
  assert.strictEqual(res.success, true);
  assert.strictEqual(repSheet._data[1][5], "Approved");
  assert.strictEqual(contribSheet._data[2][4], "Approved");
  assert.strictEqual(contribSheet._data[1][5], "old@example.com");
});

check("5. updateLoanRepaymentStatus updates Balance Remaining on Loan Repayments row to post-approval balance", () => {
  const repSheet = makeSheet([
    ["Payment ID", "Loan ID", "Member ID", "Transaction ID", "Total Paid", "Balance Remaining", "Status", "Verified By"],
    ["PAY-1", "LN-1", "M002", "TX-1", 200, 1000, "Approved", "old@example.com"],
    ["PAY-2", "LN-1", "M002", "TX-2", 300, 800, "Pending", ""],
  ]);
  const loansSheet = makeSheet([
    ["Loan ID", "Total Paid", "Repayment Amount", "Requested Amount", "Interest", "Transaction Fee", "Balance", "Status", "Principal Paid", "Interest Paid", "Fee Paid"],
    ["LN-1", 200, 1000, 900, 80, 20, 800, "Active", 100, 80, 20],
  ]);
  const contribSheet = makeSheet([
    ["Transaction ID", "Member ID", "Transaction Type", "Amount", "Status", "Verified By"],
    ["TX-2", "M002", "Loan Repayment", 300, "Pending", ""],
  ]);
  const sb = createSandbox({
    "Loan Repayments": repSheet,
    Loans: loansSheet,
    Contributions: contribSheet,
  });
  const res = sb.updateLoanRepaymentStatus({ paymentId: "PAY-2", status: "Approved", skipReceipt: true });
  assert.strictEqual(res.success, true);
  // repAmount (1000) - (curPaid (200) + paymentAmount (300)) = 500
  assert.strictEqual(repSheet._data[2][5], 500);
  assert.strictEqual(repSheet._data[2][6], "Approved");
  assert.strictEqual(loansSheet._data[1][1], 500);
  assert.strictEqual(loansSheet._data[1][6], 500);
});

console.log(`\nSummary: ${passed}/${total} checks passed.`);
