/**
 * Investments master list and per-investment ledger (InvestmentLedger sheet).
 */

function getInvestmentsData(page, limit) {
  const currentPage = Number(page) > 0 ? Number(page) : 1;
  const pageLimit = Number(limit) > 0 ? Number(limit) : 100;
  try {
    requireAccess_();
    const ss = getSpreadsheet_();
    const sheet = getRequiredSheet_(SHEETS.INVESTMENTS);
    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) {
      return { success: true, investments: [], totalPages: 0, currentPage: 1 };
    }

    const headers = values[0];
    const col = getHeaderMap_(headers);
    requireHeaders_(
      col,
      [
        "Investment ID",
        "Name",
        "Start Date",
        "Money Invested",
        "Revenue",
        "ROI Amount",
        "ROI %",
        "Status",
      ],
      SHEETS.INVESTMENTS
    );

    const dataRows = values.slice(1).filter(function (row) {
      return row[col["Investment ID"]] !== "";
    });
    const tz = ss.getSpreadsheetTimeZone();

    const allInvestments = dataRows.map(function (row) {
      const roiPct = row[col["ROI %"]];
      return {
        id: row[col["Investment ID"]],
        name: row[col["Name"]] || "",
        startDate: formatDateValue_(row[col["Start Date"]], tz),
        moneyInvested: Number(row[col["Money Invested"]]) || 0,
        revenue: Number(row[col["Revenue"]]) || 0,
        roiAmount: Number(row[col["ROI Amount"]]) || 0,
        roiPercent: Number(roiPct) || 0,
        status: String(row[col["Status"]] || "").trim() || "Active",
      };
    });

    // Tier 2: Also include Investment Projects (e.g., PRJ-001 Bee Keeping)
    const prjSheet = getSheetByNameInsensitive_(ss, SHEETS.INVESTMENT_PROJECTS);
    if (prjSheet && prjSheet.getLastRow() > 1) {
      const pValues = prjSheet.getDataRange().getValues();
      const pCol = getHeaderMap_(pValues[0]);
      if (pCol["Project ID"] !== undefined) {
        const pNameCol = pCol["Project Name"] !== undefined ? pCol["Project Name"] : pCol["Name"];
        const pCapCol = pCol["Capital Deployed"];
        const pRevCol = pCol["Cumulative Revenue"];
        const pStartCol = pCol["Start Date"];
        const pStatCol = pCol["Status"];
        for (let i = 1; i < pValues.length; i++) {
          const pRow = pValues[i];
          const pid = pRow[pCol["Project ID"]];
          if (pid === "" || pid === null || pid === undefined) continue;
          const invested = pCapCol !== undefined ? (Number(pRow[pCapCol]) || 0) : 0;
          const rev = pRevCol !== undefined ? (Number(pRow[pRevCol]) || 0) : 0;
          const roiAmt = rev - invested;
          const roiPct = invested > 0 ? Math.round(((roiAmt / invested) * 100) * 100) / 100 : 0;
          allInvestments.push({
            id: pid,
            name: pNameCol !== undefined ? (pRow[pNameCol] || "") : "",
            startDate: pStartCol !== undefined ? formatDateValue_(pRow[pStartCol], tz) : "",
            moneyInvested: invested,
            revenue: rev,
            roiAmount: roiAmt,
            roiPercent: roiPct,
            status: pStatCol !== undefined ? (String(pRow[pStatCol] || "").trim() || "Active") : "Active",
          });
        }
      }
    }

    const totalPages = Math.ceil(allInvestments.length / pageLimit) || 1;
    const start = (currentPage - 1) * pageLimit;
    const investments = allInvestments.slice(start, start + pageLimit);

    return {
      success: true,
      investments: investments,
      totalPages: totalPages,
      currentPage: Math.min(currentPage, totalPages),
    };
  } catch (error) {
    return { success: false, error: error.message, investments: [], totalPages: 0, currentPage: 1 };
  }
}

function getInvestmentLedger(investmentId) {
  try {
    requireAccess_();
    if (!investmentId) {
      return { success: false, error: "Investment ID is required.", entries: [], summary: null };
    }

    const ss = getSpreadsheet_();
    // ARC-2: merged view of legacy InvestmentLedger + Investment Cashflows (works for project IDs too).
    const values = readUnifiedInvestmentLedgerValues_(ss);
    if (values.length <= 1) {
      return {
        success: true,
        investmentId: investmentId,
        entries: [],
        summary: emptyLedgerSummary_(),
      };
    }

    const headers = values[0];
    const col = getHeaderMap_(headers);
    requireHeaders_(
      col,
      ["Date", "Investment ID", "Type", "Category", "Description", "Amount", "Transaction Fee"],
      SHEETS.INVESTMENT_LEDGER
    );

    const tz = ss.getSpreadsheetTimeZone();
    const rows = values.slice(1).filter(function (row) {
      return String(row[col["Investment ID"]] || "").trim() === String(investmentId).trim();
    });

    // Fallback to CIC Statement for MMF/CIC instruments (e.g., BLINV-2021-01) when no ledger/cashflow rows exist
    const invIdNorm = String(investmentId).trim().toUpperCase();
    if (rows.length === 0 && (invIdNorm === "BLINV-2021-01" || /MMF|CIC/.test(invIdNorm))) {
      const cicSheet = getSheetByNameInsensitive_(ss, SHEETS.CIC_STATEMENT);
      if (cicSheet && cicSheet.getLastRow() > 1) {
        const cv = cicSheet.getDataRange().getValues();
        const cc = getHeaderMap_(cv[0]);
        const cDateCol = cc["Statement Date"] !== undefined ? cc["Statement Date"] : cc["Date"];
        const cNetCol = cc["Net Yield"];
        const cGrossCol = cc["Gross Interest"];
        const cTaxCol = cc["Withholding Tax"];
        const cPeriodCol = cc["Period"] !== undefined ? cc["Period"] : cc["Month"];
        const cEntries = [];
        let cRevenue = 0;
        const cRevByCat = {};
        if (cDateCol !== undefined) {
          const cRows = cv.slice(1).filter(function (r) {
            return r[cDateCol] !== "" && r[cDateCol] !== null && r[cDateCol] !== undefined;
          });
          cRows.sort(function (a, b) {
            const ta = a[cDateCol] instanceof Date ? a[cDateCol].getTime() : 0;
            const tb = b[cDateCol] instanceof Date ? b[cDateCol].getTime() : 0;
            return tb - ta;
          });
          for (let i = 0; i < cRows.length; i++) {
            const r = cRows[i];
            const gross = cGrossCol !== undefined ? (Number(r[cGrossCol]) || 0) : 0;
            const tax = cTaxCol !== undefined ? (Number(r[cTaxCol]) || 0) : 0;
            const netRaw = cNetCol !== undefined ? r[cNetCol] : undefined;
            const hasNet = netRaw !== "" && netRaw !== undefined && netRaw !== null && Number(netRaw) !== 0;
            const netYield = hasNet ? (Number(netRaw) || 0) : (gross - tax);
            const period = cPeriodCol !== undefined ? String(r[cPeriodCol] || "").trim() : "";
            cRevenue += Math.abs(netYield);
            cRevByCat["CIC MMF Yield"] = (cRevByCat["CIC MMF Yield"] || 0) + Math.abs(netYield);
            cEntries.push({
              date: formatDateValue_(r[cDateCol], tz),
              type: "Revenue",
              typeKey: "revenue",
              category: "CIC MMF Yield",
              description: "CIC Statement" + (period ? " (" + period + ")" : ""),
              amount: netYield,
              transactionFee: 0,
            });
          }
        }
        return {
          success: true,
          investmentId: investmentId,
          entries: cEntries,
          summary: {
            revenue: cRevenue,
            revenueBreakdown: breakdownToArray_(cRevByCat),
            operatingExpenses: 0,
            capitalExpenditures: 0,
            transactionFees: 0,
            totalExpenditures: 0,
            totalWithdrawals: 0,
            withdrawalBreakdown: [],
          },
        };
      }
    }

    rows.sort(function (a, b) {
      const da = a[col["Date"]];
      const db = b[col["Date"]];
      const ta = da instanceof Date ? da.getTime() : 0;
      const tb = db instanceof Date ? db.getTime() : 0;
      return tb - ta;
    });

    let operatingExpenses = 0;
    let capitalExpenditures = 0;
    let transactionFeesOnSpend = 0;
    let revenue = 0;
    let totalWithdrawals = 0;
    const revenueByCategory = {};
    const withdrawalByCategory = {};

    const entries = rows.map(function (row) {
      const amount = Number(row[col["Amount"]]) || 0;
      const fee = Number(row[col["Transaction Fee"]]) || 0;
      const kind = normalizeLedgerType_(row[col["Type"]]);
      const absAmt = Math.abs(amount);
      const catLabel = ledgerCategoryLabel_(row[col["Category"]]);
      if (kind === "capital in") {
        capitalExpenditures += absAmt;
        transactionFeesOnSpend += fee;
      } else if (kind === "revenue") {
        revenue += absAmt;
        revenueByCategory[catLabel] = (revenueByCategory[catLabel] || 0) + absAmt;
      } else if (kind === "expense") {
        operatingExpenses += absAmt;
        transactionFeesOnSpend += fee;
      } else if (kind === "withdrawal") {
        totalWithdrawals += absAmt;
        withdrawalByCategory[catLabel] = (withdrawalByCategory[catLabel] || 0) + absAmt;
      }
      return {
        date: formatDateValue_(row[col["Date"]], tz),
        type: String(row[col["Type"]] || "").trim(),
        typeKey: kind,
        category: String(row[col["Category"]] || "").trim(),
        description: String(row[col["Description"]] || "").trim(),
        amount: amount,
        transactionFee: fee,
      };
    });

    var totalExpenditures =
      operatingExpenses + capitalExpenditures + transactionFeesOnSpend;

    return {
      success: true,
      investmentId: investmentId,
      entries: entries,
      summary: {
        revenue: revenue,
        revenueBreakdown: breakdownToArray_(revenueByCategory),
        operatingExpenses: operatingExpenses,
        capitalExpenditures: capitalExpenditures,
        transactionFees: transactionFeesOnSpend,
        totalExpenditures: totalExpenditures,
        totalWithdrawals: totalWithdrawals,
        withdrawalBreakdown: breakdownToArray_(withdrawalByCategory),
      },
    };
  } catch (error) {
    return { success: false, error: error.message, entries: [], summary: null };
  }
}

function emptyLedgerSummary_() {
  return {
    revenue: 0,
    revenueBreakdown: [],
    operatingExpenses: 0,
    capitalExpenditures: 0,
    transactionFees: 0,
    totalExpenditures: 0,
    totalWithdrawals: 0,
    withdrawalBreakdown: [],
  };
}

function ledgerCategoryLabel_(raw) {
  var s = String(raw || "").trim();
  return s || "Uncategorized";
}

function breakdownToArray_(map) {
  return Object.keys(map)
    .map(function (k) {
      return { category: k, amount: map[k] };
    })
    .sort(function (a, b) {
      return b.amount - a.amount;
    });
}

/**
 * Sheet types: Capital in (CapEx / fixed assets), Expense (OpEx), Revenue, Withdrawal.
 */
function normalizeLedgerType_(raw) {
  var t = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (t === "capital in" || t === "capital-in") return "capital in";
  if (t === "expense") return "expense";
  if (t === "revenue") return "revenue";
  if (t === "withdrawal") return "withdrawal";
  return t;
}
