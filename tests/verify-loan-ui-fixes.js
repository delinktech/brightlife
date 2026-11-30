/**
 * Unit verification for Loan Authorization UI and Print Statement Layout fixes.
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");

console.log("\n======================================================================");
console.log("=== BRIGHTLIFE SHG: LOAN UI & PRINT STATEMENT VERIFICATION SUITE ===");
console.log("======================================================================\n");

let passed = 0;
let total = 0;

function it(name, fn) {
  total++;
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
  }
}

const loansHtml = fs.readFileSync(path.join(__dirname, "../src/client/views/Loans.html"), "utf8");
const loansUiHtml = fs.readFileSync(path.join(__dirname, "../src/client/scripts/loans.ui.js.html"), "utf8");
const printUiHtml = fs.readFileSync(path.join(__dirname, "../src/client/scripts/print.ui.js.html"), "utf8");
const loansServiceJs = fs.readFileSync(path.join(__dirname, "../src/server/loans.service.js"), "utf8");
const constantsJs = fs.readFileSync(path.join(__dirname, "../src/server/config.constants.js"), "utf8");

it("Verifies Loan Authorization modal uses modern shadcn-select for payment channels", () => {
  assert.ok(loansHtml.includes('id="select-gov-auth-channel-wrapper" data-shadcn-select'), "Missing shadcn-select wrapper for auth channel");
  assert.ok(loansHtml.includes('input type="hidden" id="gov-auth-channel"'), "Missing hidden input for auth channel");
  assert.ok(loansHtml.includes('id="gov-auth-channel-menu"'), "Missing dropdown menu container");
  assert.strictEqual(loansHtml.includes('<select id="gov-auth-channel"'), false, "Old native select element still present");
});

it("Verifies loans.ui.js.html dynamically renders payment channels with icons and tags", () => {
  assert.ok(loansUiHtml.includes("function renderGovAuthChannels("), "Missing renderGovAuthChannels function");
  assert.ok(loansUiHtml.includes("loadedPaymentChannels"), "Missing loadedPaymentChannels state");
  assert.ok(loansUiHtml.includes("getChannelIconAndTag"), "Missing icon and tag mapper");
});

it("Verifies borrower name is resolved from member directory if loan.borrower is blank", () => {
  assert.ok(loansUiHtml.includes("function resolveGovBorrowerName("), "Missing resolveGovBorrowerName function in loans.ui.js.html");
  assert.ok(loansUiHtml.includes("currentMembers.find"), "Missing member lookup in resolveGovBorrowerName");
  assert.ok(loansServiceJs.includes("memberNameMap[borrowerMemberId.toLowerCase()]"), "Missing server-side member name fallback in getLoansData");
  assert.ok(loansServiceJs.includes('loanCol["Borrower Name"]'), "Missing borrower name assignment in submitLoanApplication");
});

it("Verifies Loan Account Statement print modal prevents 3-column grid distortion", () => {
  assert.ok(printUiHtml.includes('kpiGridClass: "block mb-6"'), "Missing kpiGridClass override in openPrintLoanStatement");
  assert.ok(printUiHtml.includes('kpiContainer.className = "block mb-6 blg-avoid-break"'), "Missing block layout enforcement on kpiContainer");
  assert.ok(printUiHtml.includes('class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 w-full"'), "Missing 4-card summary row");
  assert.ok(printUiHtml.includes('class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-200 text-xs w-full overflow-hidden"'), "Missing responsive 6-card parameter row");
});

it("Verifies config.constants.js defines getRegisteredPaymentChannels_ helper", () => {
  assert.ok(constantsJs.includes("function getRegisteredPaymentChannels_("), "Missing getRegisteredPaymentChannels_ in config.constants.js");
  assert.ok(constantsJs.includes("SHEETS.ACCOUNTS"), "Does not query Accounts sheet for channels");
});

console.log("\n======================================================================");
console.log(`=== VERIFICATION SUMMARY: ${passed}/${total} CHECKS PASSED ===`);
console.log("======================================================================\n");

if (passed !== total) process.exit(1);
