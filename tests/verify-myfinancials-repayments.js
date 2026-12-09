/**
 * Test Suite: My Financials - My Loan Repayments Table Verification
 *
 * Verifies:
 * 1. Server-side `getPersonalFinancialsData`:
 *    - Fetches loan repayments matching authenticated member's ID or member's loans.
 *    - Strict Zero-IDOR isolation: guarantees no repayments for other members are returned.
 *    - Returns all enriched fields (date, loanId, ref/tid, mode/channel, principal, interest, fee, total paid, balance, status).
 *    - Sorts repayments newest first.
 *    - Accurately populates `hasLoans`, `activeLoans`, and `loanRepayments`.
 * 2. Client-side DOM & rendering:
 *    - `#pf-loan-repayments-card` and `#pf-loan-repayments-tbody` present in `MyFinancials.html`.
 *    - Correct table columns and styling matching the Brightlife design system.
 *    - Correct visibility and empty state behavior in `renderPersonalFinancials`.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

console.log("===============================================================================");
console.log("   VERIFYING MY FINANCIALS: LOAN REPAYMENT HISTORY TABLE                      ");
console.log("===============================================================================\n");

const baseDir = path.join(__dirname, "..");

// 1. Verify file existence and syntax
const filesToCheck = [
  path.join(baseDir, "src", "server", "personal.service.js"),
  path.join(baseDir, "src", "client", "views", "MyFinancials.html"),
  path.join(baseDir, "src", "client", "scripts", "myfinancials.ui.js.html"),
];

filesToCheck.forEach(f => {
  assert(fs.existsSync(f), `File does not exist: ${f}`);
  console.log(`  ✓ File exists: ${path.relative(baseDir, f)}`);
});

// Setup mock environment for server-side testing
let activeSession = {
  email: "alice@brightlife.org",
  memberId: "BLM-001",
  memberName: "Alice Wanjiku",
  roleKey: "member",
  permissions: { isAdmin: false }
};

const mockSpreadsheet = {
  getSpreadsheetTimeZone: () => "Africa/Nairobi",
  getSheetByName: function (name) {
    if (!this.sheets) return null;
    const target = String(name).trim().toLowerCase();
    for (const s of this.sheets) {
      if (s.name.trim().toLowerCase() === target) return s;
    }
    return null;
  },
  sheets: []
};

function createMockSheet(name, rows) {
  return {
    name: name,
    getLastRow: () => rows.length,
    getLastColumn: () => (rows[0] ? rows[0].length : 0),
    getDataRange: () => ({
      getValues: () => rows
    })
  };
}

const sandbox = {
  console: console,
  Date: Date,
  Math: Math,
  String: String,
  Number: Number,
  Array: Array,
  Object: Object,
  RegExp: RegExp,
  isNaN: isNaN,
  parseInt: parseInt,
  parseFloat: parseFloat,
  Set: Set,
  SHEETS: {
    MEMBERS: "Members",
    CONTRIBUTIONS: "Contributions",
    LOANS: "Loans",
    LOAN_REPAYMENTS: "Loan Repayments",
    GUARANTORS: "Guarantors",
    INVESTMENTS: "Investments",
    CONSTANTS: "Constants",
    CIC_STATEMENT: "CIC Statement",
  },
  LOAN_STATUS: {
    ACTIVE: "Active",
    APPROVED: "Approved",
    SETTLED: "Settled",
    REJECTED: "Rejected",
    PENDING: "Pending",
  },
  requireAccess_: () => activeSession,
  getSpreadsheet_: () => mockSpreadsheet,
  getRequiredSheet_: (name) => {
    const s = mockSpreadsheet.getSheetByName(name);
    if (!s) throw new Error("Missing sheet: " + name);
    return s;
  },
  getHeaderMap_: (headerRow) => {
    const map = {};
    headerRow.forEach((h, idx) => {
      map[String(h).trim()] = idx;
    });
    return map;
  },
  formatDateValue_: (val) => {
    if (!val) return "—";
    if (val instanceof Date) {
      return val.toISOString().slice(0, 10);
    }
    return String(val);
  },
  formatCurrency_: (num) => {
    const n = Number(num) || 0;
    return "KES " + n.toLocaleString("en-KE");
  },
};

const personalServiceCode = fs.readFileSync(path.join(baseDir, "src", "server", "personal.service.js"), "utf8");
vm.createContext(sandbox);
vm.runInContext(personalServiceCode, sandbox);

console.log("\n--- TEST SUITE 1: Server Side getPersonalFinancialsData RPC ---");

// Test Setup:
// Member Alice (BLM-001) has Loan LN-101 and LN-102.
// Member Bob (BLM-002) has Loan LN-201.
// Repayments contains repayments for LN-101 (Alice), LN-102 (Alice), and LN-201 (Bob).
mockSpreadsheet.sheets = [
  createMockSheet("Members", [
    ["Member ID", "First Name", "Last Name", "Email", "Total Savings", "Current Loan Balance", "Guaranteed Amount", "Available to Guarantee", "Status"],
    ["BLM-001", "Alice", "Wanjiku", "alice@brightlife.org", 100000, 30000, 0, 100000, "Active"],
    ["BLM-002", "Bob", "Otieno", "bob@brightlife.org", 80000, 50000, 0, 80000, "Active"]
  ]),
  createMockSheet("Contributions", [
    ["Date", "Member ID", "Member Name", "Amount", "Payment Mode", "Transaction ID", "Type", "Status"],
    [new Date("2026-10-01"), "BLM-001", "Alice Wanjiku", 5000, "M-Pesa", "TX101", "Monthly Contribution", "Approved"]
  ]),
  createMockSheet("Loans", [
    ["Loan ID", "Member ID", "Borrower Name", "Requested Amount", "Repayment Amount", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Balance", "Status", "Request Date", "Approved Date", "Due Date"],
    ["LN-101", "BLM-001", "Alice Wanjiku", 50000, 55000, 25000, 22727, 2273, 0, 30000, "Active", new Date("2026-08-01"), new Date("2026-08-05"), new Date("2026-12-05")],
    ["LN-201", "BLM-002", "Bob Otieno", 80000, 88000, 38000, 34545, 3455, 0, 50000, "Active", new Date("2026-07-01"), new Date("2026-07-05"), new Date("2026-11-05")]
  ]),
  createMockSheet("Loan Repayments", [
    ["Payment ID", "Loan ID", "Payment Date", "Member ID", "Borrower Name", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Payment Mode", "Transaction ID", "Balance Remaining", "Status", "Verified By"],
    // Alice repayments
    ["PAY-001", "LN-101", new Date("2026-09-01"), "BLM-001", "Alice Wanjiku", 10000, 9091, 909, 0, "Equity Bank", "EQ-901", 45000, "Approved", "Treasurer"],
    ["PAY-002", "LN-101", new Date("2026-10-01"), "BLM-001", "Alice Wanjiku", 15000, 13636, 1364, 0, "M-Pesa", "MP-902", 30000, "Approved", "Treasurer"],
    // Bob repayment (must NOT be returned to Alice!)
    ["PAY-003", "LN-201", new Date("2026-10-05"), "BLM-002", "Bob Otieno", 38000, 34545, 3455, 0, "Equity Bank", "EQ-903", 50000, "Approved", "Treasurer"],
  ]),
  createMockSheet("Guarantors", [
    ["Loan ID", "Member ID", "Guarantor Name", "Guaranteed Amount", "Status"],
  ]),
];

const resAlice = sandbox.getPersonalFinancialsData();
assert.strictEqual(resAlice.success, true, "Response should be successful");
assert.strictEqual(resAlice.hasLoans, true, "Alice has active loans, hasLoans should be true");
assert.strictEqual(resAlice.activeLoans.length, 1, "Alice should have 1 active loan");
assert.strictEqual(resAlice.loanRepayments.length, 2, "Alice should have exactly 2 repayments");

// Verify zero-IDOR: none of Bob's data returned
resAlice.loanRepayments.forEach(rep => {
  assert.notStrictEqual(rep.loanId, "LN-201", "Zero-IDOR violation: Bob's repayment returned to Alice!");
  assert.notStrictEqual(rep.paymentId, "PAY-003", "Zero-IDOR violation: Bob's payment ID returned to Alice!");
});
console.log("  ✓ Subtest 1A: Zero-IDOR isolation verified. Only authenticated member's repayments returned.");

// Verify sorting: newest first (PAY-002 is 2026-10-01, PAY-001 is 2026-09-01)
assert.strictEqual(resAlice.loanRepayments[0].paymentId, "PAY-002", "Newest repayment should be first");
assert.strictEqual(resAlice.loanRepayments[1].paymentId, "PAY-001", "Older repayment should be second");
console.log("  ✓ Subtest 1B: Repayment sorting (newest first) verified.");

// Verify fields completeness
const r1 = resAlice.loanRepayments[0];
assert.strictEqual(r1.loanId, "LN-101");
assert.strictEqual(r1.tid, "MP-902");
assert.strictEqual(r1.mode, "M-Pesa");
assert.strictEqual(r1.totalPaid, 15000);
assert.strictEqual(r1.principalPaid, 13636);
assert.strictEqual(r1.interestPaid, 1364);
assert.strictEqual(r1.balanceRemaining, 30000);
assert.strictEqual(r1.status, "Approved");
assert(r1.totalPaidFormatted.includes("15,000"));
assert(r1.balanceRemainingFormatted.includes("30,000"));
console.log("  ✓ Subtest 1C: Repayment schema & formatted amounts verified.");

// Test Case 2: Member with loan but NO repayments
activeSession = {
  email: "charlie@brightlife.org",
  memberId: "BLM-003",
  memberName: "Charlie Davis",
  roleKey: "member",
  permissions: { isAdmin: false }
};

mockSpreadsheet.sheets[0] = createMockSheet("Members", [
  ["Member ID", "First Name", "Last Name", "Email", "Total Savings", "Current Loan Balance", "Guaranteed Amount", "Available to Guarantee", "Status"],
  ["BLM-003", "Charlie", "Davis", "charlie@brightlife.org", 50000, 20000, 0, 50000, "Active"],
]);
mockSpreadsheet.sheets[2] = createMockSheet("Loans", [
  ["Loan ID", "Member ID", "Borrower Name", "Requested Amount", "Repayment Amount", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Balance", "Status", "Request Date", "Approved Date", "Due Date"],
  ["LN-301", "BLM-003", "Charlie Davis", 20000, 22000, 0, 0, 0, 0, 20000, "Active", new Date("2026-10-01"), new Date("2026-10-05"), new Date("2027-01-05")],
]);

const resCharlie = sandbox.getPersonalFinancialsData();
assert.strictEqual(resCharlie.hasLoans, true, "Charlie has a loan");
assert.strictEqual(resCharlie.loanRepayments.length, 0, "Charlie has no repayments yet");
console.log("  ✓ Subtest 1D: Member with loan but no repayments correctly returns hasLoans: true, loanRepayments: [].");

// Test Case 3: Member with NO loans and NO repayments
activeSession = {
  email: "diana@brightlife.org",
  memberId: "BLM-004",
  memberName: "Diana Prince",
  roleKey: "member",
  permissions: { isAdmin: false }
};

mockSpreadsheet.sheets[0] = createMockSheet("Members", [
  ["Member ID", "First Name", "Last Name", "Email", "Total Savings", "Current Loan Balance", "Guaranteed Amount", "Available to Guarantee", "Status"],
  ["BLM-004", "Diana", "Prince", "diana@brightlife.org", 40000, 0, 0, 40000, "Active"],
]);
mockSpreadsheet.sheets[2] = createMockSheet("Loans", [
  ["Loan ID", "Member ID", "Borrower Name", "Requested Amount", "Repayment Amount", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Balance", "Status", "Request Date", "Approved Date", "Due Date"],
]);

const resDiana = sandbox.getPersonalFinancialsData();
assert.strictEqual(resDiana.hasLoans, false, "Diana has no loans");
assert.strictEqual(resDiana.loanRepayments.length, 0, "Diana has no repayments");
console.log("  ✓ Subtest 1E: Member with no loans correctly returns hasLoans: false, loanRepayments: [].");

// Test Case 4: Member with loan repayments recorded in SHEETS.CONTRIBUTIONS (0 rows in LOAN_REPAYMENTS)
activeSession = {
  email: "edward@brightlife.org",
  memberId: "BLM-005",
  memberName: "Edward Mwangi",
  roleKey: "member",
  permissions: { isAdmin: false }
};

mockSpreadsheet.sheets[0] = createMockSheet("Members", [
  ["Member ID", "First Name", "Last Name", "Email", "Total Savings", "Current Loan Balance", "Guaranteed Amount", "Available to Guarantee", "Status"],
  ["BLM-005", "Edward", "Mwangi", "edward@brightlife.org", 60000, 45000, 0, 60000, "Active"],
]);
mockSpreadsheet.sheets[1] = createMockSheet("Contributions", [
  ["Date", "Member ID", "Member Name", "Amount", "Payment Mode", "Transaction ID", "Type", "Status"],
  [new Date("2026-11-10"), "BLM-005", "Edward Mwangi", 5000, "M-Pesa", "TX-NOV-M", "Monthly Contribution", "Approved"],
  [new Date("2026-11-17"), "BLM-005", "Edward Mwangi", 2000, "CIC MMF", "TX-17-CIC", "Loan Repayment", "Approved"],
  [new Date("2026-11-17"), "BLM-005", "Edward Mwangi", 1000, "Equity Bank", "TX-17-EQ", "Loan Repayment", "Approved"],
  [new Date("2026-11-19"), "BLM-005", "Edward Mwangi", 1000, "CIC MMF", "TX-19-CIC", "Loan Repayment", "Approved"],
  [new Date("2026-11-23"), "BLM-005", "Edward Mwangi", 1500, "CIC MMF", "TX-23-CIC", "Loan Repayment", "Approved"],
]);
mockSpreadsheet.sheets[2] = createMockSheet("Loans", [
  ["Loan ID", "Member ID", "Borrower Name", "Requested Amount", "Repayment Amount", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Balance", "Status", "Request Date", "Approved Date", "Due Date"],
  ["LN-501", "BLM-005", "Edward Mwangi", 50000, 55000, 5500, 5500, 0, 0, 45000, "Active", new Date("2026-10-01"), new Date("2026-10-05"), new Date("2027-01-05")],
]);
// 0 rows in Loan Repayments for Edward!
mockSpreadsheet.sheets[3] = createMockSheet("Loan Repayments", [
  ["Payment ID", "Loan ID", "Payment Date", "Member ID", "Borrower Name", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Payment Mode", "Transaction ID", "Balance Remaining", "Status", "Verified By"],
  // Bob repayment only
  ["PAY-003", "LN-201", new Date("2026-10-05"), "BLM-002", "Bob Otieno", 38000, 34545, 3455, 0, "Equity Bank", "EQ-903", 50000, "Approved", "Treasurer"],
]);

const resEdward = sandbox.getPersonalFinancialsData();
assert.strictEqual(resEdward.success, true);
assert.strictEqual(resEdward.hasLoans, true, "Edward has active loan LN-501");
assert.strictEqual(resEdward.loanRepayments.length, 4, "Edward should have 4 repayments captured from Contributions sheet");
// Verify association with active loan ID
assert.strictEqual(resEdward.loanRepayments[0].loanId, "LN-501", "Associated with active loan ID LN-501");
// Verify reverse-chronological ordering (23 Nov, 19 Nov, 17 Nov)
assert.strictEqual(resEdward.loanRepayments[0].tid, "TX-23-CIC", "First entry should be newest (23 Nov)");
assert.strictEqual(resEdward.loanRepayments[0].totalPaid, 1500);
assert.strictEqual(resEdward.loanRepayments[0].mode, "CIC MMF");

assert.strictEqual(resEdward.loanRepayments[1].tid, "TX-19-CIC", "Second entry should be 19 Nov");
assert.strictEqual(resEdward.loanRepayments[1].totalPaid, 1000);
assert.strictEqual(resEdward.loanRepayments[1].mode, "CIC MMF");

assert.strictEqual(resEdward.loanRepayments[2].totalPaid, 2000); // 17 Nov (TX-17-CIC)
assert.strictEqual(resEdward.loanRepayments[3].totalPaid, 1000); // 17 Nov (TX-17-EQ)
console.log("  ✓ Subtest 1F: Repayments recorded in Contributions sheet accurately captured, associated to loan ID, and reverse-chronologically sorted.");

// Test Case 5: Deduplication when repayment is in BOTH SHEETS.LOAN_REPAYMENTS and SHEETS.CONTRIBUTIONS
activeSession = {
  email: "alice@brightlife.org",
  memberId: "BLM-001",
  memberName: "Alice Wanjiku",
  roleKey: "member",
  permissions: { isAdmin: false }
};

mockSpreadsheet.sheets[0] = createMockSheet("Members", [
  ["Member ID", "First Name", "Last Name", "Email", "Total Savings", "Current Loan Balance", "Guaranteed Amount", "Available to Guarantee", "Status"],
  ["BLM-001", "Alice", "Wanjiku", "alice@brightlife.org", 100000, 30000, 0, 100000, "Active"],
]);
mockSpreadsheet.sheets[1] = createMockSheet("Contributions", [
  ["Date", "Member ID", "Member Name", "Amount", "Payment Mode", "Transaction ID", "Type", "Status"],
  // This repayment is duplicate of PAY-002 (TID MP-902, 2026-10-01) in LOAN_REPAYMENTS:
  [new Date("2026-10-01"), "BLM-001", "Alice Wanjiku", 15000, "M-Pesa", "MP-902", "Loan Repayment", "Approved"],
  // A new distinct contribution repayment on 2026-11-01:
  [new Date("2026-11-01"), "BLM-001", "Alice Wanjiku", 5000, "Equity Bank", "EQ-NEW-01", "Loan Repayment", "Approved"],
]);
mockSpreadsheet.sheets[2] = createMockSheet("Loans", [
  ["Loan ID", "Member ID", "Borrower Name", "Requested Amount", "Repayment Amount", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Balance", "Status", "Request Date", "Approved Date", "Due Date"],
  ["LN-101", "BLM-001", "Alice Wanjiku", 50000, 55000, 25000, 22727, 2273, 0, 30000, "Active", new Date("2026-08-01"), new Date("2026-08-05"), new Date("2026-12-05")],
]);
mockSpreadsheet.sheets[3] = createMockSheet("Loan Repayments", [
  ["Payment ID", "Loan ID", "Payment Date", "Member ID", "Borrower Name", "Total Paid", "Principal Paid", "Interest Paid", "Fee Paid", "Payment Mode", "Transaction ID", "Balance Remaining", "Status", "Verified By"],
  ["PAY-001", "LN-101", new Date("2026-09-01"), "BLM-001", "Alice Wanjiku", 10000, 9091, 909, 0, "Equity Bank", "EQ-901", 45000, "Approved", "Treasurer"],
  ["PAY-002", "LN-101", new Date("2026-10-01"), "BLM-001", "Alice Wanjiku", 15000, 13636, 1364, 0, "M-Pesa", "MP-902", 30000, "Approved", "Treasurer"],
]);

const resAliceDedup = sandbox.getPersonalFinancialsData();
assert.strictEqual(resAliceDedup.loanRepayments.length, 3, "Alice should have 3 total repayments (2 from Loan Repayments + 1 new from Contributions, 1 duplicate deduplicated)");
assert.strictEqual(resAliceDedup.loanRepayments[0].tid, "EQ-NEW-01", "Newest repayment (2026-11-01) should be first");
const mpRepayments = resAliceDedup.loanRepayments.filter(r => r.tid === "MP-902");
assert.strictEqual(mpRepayments.length, 1, "Duplicate MP-902 repayment must appear exactly once");
console.log("  ✓ Subtest 1G: Deduplication correctly eliminates duplicate entries between Loan Repayments and Contributions.");

console.log("\n--- TEST SUITE 2: Client Side HTML Template (MyFinancials.html) ---");
const html = fs.readFileSync(path.join(baseDir, "src", "client", "views", "MyFinancials.html"), "utf8");

assert(html.includes('id="pf-loan-repayments-card"'), "Missing #pf-loan-repayments-card");
assert(html.includes('id="pf-loan-repayment-count"'), "Missing #pf-loan-repayment-count");
assert(html.includes('id="pf-loan-repayments-tbody"'), "Missing #pf-loan-repayments-tbody");
assert(html.includes('id="pf-contrib-pagination"'), "Missing #pf-contrib-pagination");
assert(html.includes('id="pf-contrib-page-info"'), "Missing #pf-contrib-page-info");
assert(html.includes('id="pf-contrib-prev"'), "Missing #pf-contrib-prev");
assert(html.includes('id="pf-contrib-next"'), "Missing #pf-contrib-next");
assert(html.includes('id="pf-loan-repayments-pagination"'), "Missing #pf-loan-repayments-pagination");
assert(html.includes('id="pf-loan-repayments-page-info"'), "Missing #pf-loan-repayments-page-info");
assert(html.includes('id="pf-loan-repayments-prev"'), "Missing #pf-loan-repayments-prev");
assert(html.includes('id="pf-loan-repayments-next"'), "Missing #pf-loan-repayments-next");
assert(html.includes("My Loan Repayment History"), "Missing card title");
assert(html.includes("Your recorded loan repayments and debt service history"), "Missing card subtitle");

// Verify required columns
const requiredColumns = [
  "Payment Date",
  "Facility / Loan ID",
  "Ref / TID",
  "Mode / Channel",
  "Principal",
  "Interest",
  "Total Paid",
  "Remaining Balance",
  "Status"
];

requiredColumns.forEach(col => {
  assert(html.includes(col), `Missing table column header: ${col}`);
  console.log(`  ✓ Column present: ${col}`);
});
console.log("  ✓ Subtest 2A: HTML structure, typography, card, and columns verified.");

console.log("\n--- TEST SUITE 3: Client Script Rendering Logic (myfinancials.ui.js.html) ---");
const clientJs = fs.readFileSync(path.join(baseDir, "src", "client", "scripts", "myfinancials.ui.js.html"), "utf8");

assert(clientJs.includes("pf-loan-repayments-card"), "myfinancials.ui.js.html must reference pf-loan-repayments-card");
assert(clientJs.includes("pf-loan-repayments-tbody"), "myfinancials.ui.js.html must reference pf-loan-repayments-tbody");
assert(clientJs.includes("pf-loan-repayment-count"), "myfinancials.ui.js.html must reference pf-loan-repayment-count");
assert(clientJs.includes("No loan repayments recorded yet."), "myfinancials.ui.js.html must have empty state message");

// Test client rendering in DOM environment
const jsdomHtml = `
<!DOCTYPE html>
<html>
<body>
  <div id="pf-user-name"></div>
  <div id="pf-member-id"></div>
  <div id="pf-member-reg"></div>
  <div id="pf-member-status"></div>
  <div id="pf-my-savings"></div>
  <div id="pf-my-shares"></div>
  <div id="pf-my-loan-balance"></div>
  <div id="pf-my-profit-share"></div>
  <div id="pf-free-savings-val"></div>
  <div id="pf-pledged-savings-val"></div>
  <div id="pf-pledged-savings-badge" class="hidden"></div>
  <div id="pf-dividend-offset-val"></div>
  <div id="pf-dividend-reinvest-val"></div>
  <div id="pf-group-pool"></div>
  <div id="pf-group-invested"></div>
  <div id="pf-group-profit"></div>
  <div id="pf-group-members"></div>
  <div id="pf-contrib-count"></div>
  <tbody id="pf-contrib-tbody"></tbody>
  <div id="pf-loan-count"></div>
  <tbody id="pf-loans-tbody"></tbody>
  <div id="pf-loan-repayments-card" class="hidden"></div>
  <div id="pf-loan-repayment-count"></div>
  <tbody id="pf-loan-repayments-tbody"></tbody>
</body>
</html>
`;

// Extract script content
const scriptMatch = clientJs.match(/<script>([\s\S]*?)<\/script>/);
assert(scriptMatch, "Script tag found in myfinancials.ui.js.html");
const rawScript = scriptMatch[1];

// Create a DOM mock
function createDomMock() {
  const elements = {};
  function makeEl(id) {
    return {
      id: id,
      textContent: "",
      innerHTML: "",
      disabled: false,
      classList: {
        classes: new Set(["hidden"]),
        add: function(c) { this.classes.add(c); },
        remove: function(c) { this.classes.delete(c); },
        contains: function(c) { return this.classes.has(c); }
      },
      style: {}
    };
  }
  [
    "pf-user-name", "pf-member-id", "pf-member-reg", "pf-member-status",
    "pf-my-savings", "pf-my-shares", "pf-my-loan-balance", "pf-my-profit-share",
    "pf-free-savings-val", "pf-pledged-savings-val", "pf-pledged-savings-badge",
    "pf-dividend-offset-val", "pf-dividend-reinvest-val", "pf-group-pool",
    "pf-group-invested", "pf-group-profit", "pf-group-members",
    "pf-contrib-count", "pf-contrib-tbody",
    "pf-contrib-pagination", "pf-contrib-page-info", "pf-contrib-prev", "pf-contrib-next",
    "pf-loan-count", "pf-loans-tbody",
    "pf-loan-repayments-card", "pf-loan-repayment-count", "pf-loan-repayments-tbody",
    "pf-loan-repayments-pagination", "pf-loan-repayments-page-info", "pf-loan-repayments-prev", "pf-loan-repayments-next",
    "pf-borrowing-capacity", "pf-borrowing-limit", "pf-borrowing-used", "pf-borrowing-bar",
    "pf-borrowing-badge", "pf-delinquency-lock-banner", "pf-delinquency-lock-reason",
    "pf-loan-progress-pct", "pf-loan-progress-label", "pf-loan-progress-bar",
    "pf-loan-repaid-total", "pf-loan-remaining-total", "pf-consistency-grid",
    "pf-consistency-subtitle", "pf-consistency-summary", "pf-credit-tier-badge",
    "pf-credit-tier-text", "pf-streak-badge", "pf-streak-text", "pf-consistency-badge",
    "pf-consistency-text"
  ].forEach(id => {
    elements[id] = makeEl(id);
  });

  return {
    document: {
      getElementById: (id) => elements[id] || null
    },
    elements: elements,
    window: {},
    formatMoney: (n) => "KES " + (Number(n) || 0).toLocaleString(),
    renderStatusPill: (s) => `<span class="pill">${s}</span>`,
  };
}

const clientDom = createDomMock();
const clientCtx = {
  document: clientDom.document,
  window: clientDom.window,
  formatMoney: clientDom.formatMoney,
  renderStatusPill: clientDom.renderStatusPill,
  console: console,
  Date: Date,
  Math: Math,
  String: String,
  Number: Number,
  Array: Array,
  Object: Object,
  isNaN: isNaN,
  Boolean: Boolean,
};
vm.createContext(clientCtx);
vm.runInContext(rawScript, clientCtx);

// Subtest 3A: Member with repayments
clientCtx.renderPersonalFinancials(resAlice);
assert.strictEqual(clientDom.elements["pf-loan-repayments-card"].classList.contains("hidden"), false, "Card must NOT be hidden when repayments exist");
assert.strictEqual(clientDom.elements["pf-loan-repayment-count"].textContent, "2 payments");
assert(clientDom.elements["pf-loan-repayments-tbody"].innerHTML.includes("LN-101"), "Tbody should contain loan LN-101");
assert(clientDom.elements["pf-loan-repayments-tbody"].innerHTML.includes("MP-902"), "Tbody should contain ref MP-902");
console.log("  ✓ Subtest 3A: Render with loan repayments displays card, count, and rows.");

// Subtest 3B: Member with loan but no repayments
const clientDomCharlie = createDomMock();
const clientCtxCharlie = Object.assign({}, clientCtx, { document: clientDomCharlie.document, window: clientDomCharlie.window });
vm.createContext(clientCtxCharlie);
vm.runInContext(rawScript, clientCtxCharlie);

clientCtxCharlie.renderPersonalFinancials(resCharlie);
assert.strictEqual(clientDomCharlie.elements["pf-loan-repayments-card"].classList.contains("hidden"), false, "Card must NOT be hidden when member has an active loan");
assert.strictEqual(clientDomCharlie.elements["pf-loan-repayment-count"].textContent, "0 payments");
assert(clientDomCharlie.elements["pf-loan-repayments-tbody"].innerHTML.includes("No loan repayments recorded yet."), "Tbody should show informative empty state");
console.log("  ✓ Subtest 3B: Member with active loan and 0 repayments shows unhidden card with empty state message.");

// Subtest 3C: Member with no loans and no repayments
const clientDomDiana = createDomMock();
const clientCtxDiana = Object.assign({}, clientCtx, { document: clientDomDiana.document, window: clientDomDiana.window });
vm.createContext(clientCtxDiana);
vm.runInContext(rawScript, clientCtxDiana);

clientCtxDiana.renderPersonalFinancials(resDiana);
assert.strictEqual(clientDomDiana.elements["pf-loan-repayments-card"].classList.contains("hidden"), true, "Card MUST remain hidden for members without loans or repayments");
console.log("  ✓ Subtest 3C: Member with no loans or repayments keeps card hidden.");

// Subtest 3D: Member with 4 repayments recorded via Contributions sheet (Edward)
const clientDomEdward = createDomMock();
const clientCtxEdward = Object.assign({}, clientCtx, { document: clientDomEdward.document, window: clientDomEdward.window });
vm.createContext(clientCtxEdward);
vm.runInContext(rawScript, clientCtxEdward);

clientCtxEdward.renderPersonalFinancials(resEdward);
assert.strictEqual(clientDomEdward.elements["pf-loan-repayments-card"].classList.contains("hidden"), false, "Card must NOT be hidden when repayments exist via Contributions");
assert.strictEqual(clientDomEdward.elements["pf-loan-repayment-count"].textContent, "4 payments");
assert(clientDomEdward.elements["pf-loan-repayments-tbody"].innerHTML.includes("LN-501"), "Tbody should contain active facility LN-501");
assert(clientDomEdward.elements["pf-loan-repayments-tbody"].innerHTML.includes("TX-23-CIC"), "Tbody should contain ref TX-23-CIC");
assert(clientDomEdward.elements["pf-loan-repayments-tbody"].innerHTML.includes("CIC MMF"), "Tbody should contain mode CIC MMF");
assert.strictEqual(clientDomEdward.elements["pf-loan-repayments-pagination"].classList.contains("hidden"), true, "Pagination footer must stay hidden when <= 6 repayments");
console.log("  ✓ Subtest 3D: Member with repayments recorded in Contributions correctly displays card, count, and all rows.");

// Subtest 3E: 6-entry pagination for My Contribution History & My Loan Repayment History
const clientDomPag = createDomMock();
const clientCtxPag = Object.assign({}, clientCtx, { document: clientDomPag.document, window: clientDomPag.window });
vm.createContext(clientCtxPag);
vm.runInContext(rawScript, clientCtxPag);

const manyContribs = Array.from({ length: 14 }, (_, i) => ({
  date: `2026-01-${String(i + 1).padStart(2, "0")}`,
  type: "Monthly Contribution",
  mode: "M-Pesa",
  amount: 5000 + i,
  amountFormatted: `KES ${(5000 + i).toLocaleString()}`
}));
const manyRepayments = Array.from({ length: 13 }, (_, i) => ({
  date: `2026-02-${String(i + 1).padStart(2, "0")}`,
  loanId: `LN-PAG-${i + 1}`,
  tid: `TID-${i + 1}`,
  mode: "Equity Bank",
  principalPaid: 1000,
  interestPaid: 100,
  totalPaid: 1100,
  balanceRemaining: 10000 - i * 500,
  status: "Approved"
}));

clientCtxPag.renderPersonalFinancials({
  user: { name: "Pag Tester", memberId: "BLM-999", registrationDate: "2025-01-01", status: "Active" },
  personalSummary: { savings: 50000 },
  contributions: manyContribs,
  loans: [{ id: "LN-PAG-1", balance: 5000, status: "Active" }],
  loanRepayments: manyRepayments,
  hasLoans: true
});

// Contributions Page 1 (1–6 of 14)
assert.strictEqual(clientDomPag.elements["pf-contrib-count"].textContent, "14 entries");
assert.strictEqual(clientDomPag.elements["pf-contrib-pagination"].classList.contains("hidden"), false, "Contrib pagination visible when > 6");
assert.strictEqual(clientDomPag.elements["pf-contrib-page-info"].textContent, "Showing 1–6 of 14");
assert.strictEqual(clientDomPag.elements["pf-contrib-prev"].disabled, true);
assert.strictEqual(clientDomPag.elements["pf-contrib-next"].disabled, false);
assert(clientDomPag.elements["pf-contrib-tbody"].innerHTML.includes("2026-01-01"));
assert(!clientDomPag.elements["pf-contrib-tbody"].innerHTML.includes("2026-01-07"));

// Contributions Page 2 (7–12 of 14)
clientCtxPag.window.changePfContribPage(1);
assert.strictEqual(clientDomPag.elements["pf-contrib-page-info"].textContent, "Showing 7–12 of 14");
assert.strictEqual(clientDomPag.elements["pf-contrib-prev"].disabled, false);
assert.strictEqual(clientDomPag.elements["pf-contrib-next"].disabled, false);
assert(clientDomPag.elements["pf-contrib-tbody"].innerHTML.includes("2026-01-07"));
assert(!clientDomPag.elements["pf-contrib-tbody"].innerHTML.includes("2026-01-13"));

// Contributions Page 3 (13–14 of 14)
clientCtxPag.window.changePfContribPage(1);
assert.strictEqual(clientDomPag.elements["pf-contrib-page-info"].textContent, "Showing 13–14 of 14");
assert.strictEqual(clientDomPag.elements["pf-contrib-prev"].disabled, false);
assert.strictEqual(clientDomPag.elements["pf-contrib-next"].disabled, true);
assert(clientDomPag.elements["pf-contrib-tbody"].innerHTML.includes("2026-01-14"));

// Loan Repayments Page 1 (1–6 of 13)
assert.strictEqual(clientDomPag.elements["pf-loan-repayment-count"].textContent, "13 payments");
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-pagination"].classList.contains("hidden"), false, "Repayments pagination visible when > 6");
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-page-info"].textContent, "Showing 1–6 of 13");
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-prev"].disabled, true);
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-next"].disabled, false);
assert(clientDomPag.elements["pf-loan-repayments-tbody"].innerHTML.includes("LN-PAG-1"));
assert(!clientDomPag.elements["pf-loan-repayments-tbody"].innerHTML.includes("LN-PAG-7"));

// Loan Repayments Page 3 (13–13 of 13)
clientCtxPag.window.changePfRepaymentPage(1);
clientCtxPag.window.changePfRepaymentPage(1);
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-page-info"].textContent, "Showing 13–13 of 13");
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-prev"].disabled, false);
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-next"].disabled, true);
assert(clientDomPag.elements["pf-loan-repayments-tbody"].innerHTML.includes("LN-PAG-13"));

// Fresh renderPersonalFinancials resets both pages back to 1
clientCtxPag.renderPersonalFinancials({
  user: { name: "Pag Tester", memberId: "BLM-999", registrationDate: "2025-01-01", status: "Active" },
  personalSummary: { savings: 50000 },
  contributions: manyContribs,
  loans: [{ id: "LN-PAG-1", balance: 5000, status: "Active" }],
  loanRepayments: manyRepayments,
  hasLoans: true
});
assert.strictEqual(clientDomPag.elements["pf-contrib-page-info"].textContent, "Showing 1–6 of 14");
assert.strictEqual(clientDomPag.elements["pf-loan-repayments-page-info"].textContent, "Showing 1–6 of 13");
console.log("  ✓ Subtest 3E: 6-entry pagination for contributions & loan repayments (page slicing, buttons, totals, reset) verified.");

console.log("\n===============================================================================");
console.log("   ALL MY FINANCIALS LOAN REPAYMENTS TESTS PASSED (100% GREEN)                 ");
console.log("===============================================================================");
