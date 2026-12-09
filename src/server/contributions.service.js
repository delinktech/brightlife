function validateContributionInput_(data, values, col, opts) {
  const options = opts || {};
  const memberId = String((data && data.memberId) || "").trim();
  const memberName = String((data && data.memberName) || "").trim();
  if (!memberId && !memberName) {
    throw new Error("Member Name or Member ID is required.");
  }

  const amount = Number(data && data.amount);
  if (!isFinite(amount) || amount <= 0) {
    throw new Error("Transaction amount must be greater than zero.");
  }

  const rawDate = data && data.date ? new Date(data.date) : null;
  if (!rawDate || isNaN(rawDate.getTime())) {
    throw new Error("A valid transaction date is required.");
  }

  const mode = String((data && (data.mode || data.channel)) || "").trim();
  if (!mode) {
    throw new Error("Deposit channel is required.");
  }

  const tid = String((data && data.tid) || "").trim();
  const isCashOrOffset = mode.toLowerCase() === "cash" || mode.toLowerCase().indexOf("offset") !== -1;
  if ((options.requireTid || !isCashOrOffset) && !tid) {
    throw new Error("Reference / Transaction ID is required for " + mode + " transactions.");
  }

  if (tid && col["Transaction ID"] !== undefined && Array.isArray(values)) {
    const tidLower = tid.toLowerCase();
    const statusIdx = col["Status"];
    for (let r = 1; r < values.length; r++) {
      const rowTid = String(values[r][col["Transaction ID"]] || "").trim().toLowerCase();
      if (!rowTid || rowTid !== tidLower) continue;
      const rowStatus = statusIdx !== undefined ? String(values[r][statusIdx] || "").trim().toLowerCase() : "";
      if (rowStatus !== "rejected" && rowStatus !== "cancelled") {
        throw new Error("Duplicate Reference / Transaction ID '" + tid + "' already exists in the ledger.");
      }
    }
  }
}

function saveContribution(data) {
  requirePermission_("contributionsWrite");
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(SHEETS.CONTRIBUTIONS);
  const range = ss.getRangeByName("BL_CONTRIBUTIONS");
  if (range) {
    sheet = range.getSheet();
  } else if (!sheet) {
    throw new Error("Contributions sheet or named range 'BL_CONTRIBUTIONS' not found.");
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const col = getHeaderMap_(headers);

  // Extract clean memberId and memberName if passed in compound format e.g. "BL01 — Beatrice Mwangi"
  let memberId = String((data && data.memberId) || "").trim();
  let memberName = String((data && data.memberName) || "").trim();
  if (memberName && memberName.indexOf("—") !== -1) {
    const parts = memberName.split("—");
    if (!memberId) memberId = parts[0].trim();
    memberName = parts.slice(1).join("—").trim();
  }

  validateContributionInput_(
    {
      memberId: memberId,
      memberName: memberName,
      amount: data && data.amount,
      date: data && data.date,
      mode: data && (data.mode || data.channel),
      tid: data && data.tid,
    },
    values,
    col
  );

  const newRow = new Array(headers.length).fill("");
  newRow[col["Date"]] = data.date ? new Date(data.date) : new Date();

  // Primary Foreign Key: Member ID is the single source of truth
  if (col["Member ID"] !== undefined) {
    newRow[col["Member ID"]] = memberId;
  }

  // ARC-3: Per-row XLOOKUP formula injection is deprecated in favour of the Row 1 header spill formula.
  // Resolve memberName in memory for audit logs/receipts; leave the cell blank when Row 1 has a spill formula.
  if (!memberName && memberId && typeof resolveMemberFullNameById_ === "function") {
    memberName = resolveMemberFullNameById_(ss, memberId, "");
  }
  const nameIdx = col["Member Name"];
  if (nameIdx !== undefined) {
    if (typeof hasHeaderSpillFormula_ === "function" && hasHeaderSpillFormula_(sheet, nameIdx)) {
      newRow[nameIdx] = "";
    } else {
      newRow[nameIdx] = memberName;
    }
  }

  const modeCol = col["Deposit Channel"] !== undefined ? col["Deposit Channel"] : col["Payment Mode"];
  const typeCol = col["Transaction Type"] !== undefined ? col["Transaction Type"] : col["Type"];

  newRow[col["Amount"]] = Number(data.amount) || 0;
  if (modeCol !== undefined) newRow[modeCol] = data.mode || data.channel || "";
  newRow[col["Transaction ID"]] = data.tid || "";
  if (typeCol !== undefined) newRow[typeCol] = data.type || "Monthly Contribution";

  // Financial Governance: Tag as Pending unless entered by verified admin/treasurer with explicit approval
  const session = requireAccess_();
  const isAdminOrTreasurer = session.role === ROLE_KEY.ADMIN || session.role === ROLE_KEY.TREASURER;
  const initialStatus = (isAdminOrTreasurer && data.autoApprove) ? "Approved" : "Pending";
  const verifiedBy = (isAdminOrTreasurer && data.autoApprove) ? (session.email || "Treasurer") : "";

  if (col["Status"] !== undefined) {
    newRow[col["Status"]] = initialStatus;
  }
  if (col["Verified By"] !== undefined) {
    newRow[col["Verified By"]] = verifiedBy;
  }

  sheet.appendRow(newRow);
  var typeLabel = String(data.type || "Contribution");
  appendAuditLog_(
    "contribution.create",
    "Contribution",
    memberId || "",
    typeLabel + " (" + initialStatus + ") — " + memberName.slice(0, 80),
    JSON.stringify({
      memberId: memberId,
      memberName: memberName,
      amount: Number(data.amount) || 0,
      mode: data.mode,
      type: data.type,
      tid: data.tid || "",
      status: initialStatus,
      verifiedBy: verifiedBy,
    })
  );
  clearDashboardCache_();

  let receiptResult = null;
  if (initialStatus === "Approved") {
    try {
      let currentBal = null;
      try {
        const lnRes = typeof getMemberActiveLoans === "function" ? getMemberActiveLoans(memberId, memberName) : null;
        if (lnRes && lnRes.success && lnRes.loans && lnRes.loans.length > 0) {
          let bSum = 0;
          lnRes.loans.forEach(function(l) { bSum += Number(l.balance) || 0; });
          currentBal = bSum;
        }
      } catch (e) {}

      receiptResult = triggerTransactionReceipt({
        receiptNo: "BL-RCP-" + (data.tid || ("ROW" + (sheet.getLastRow()))),
        date: new Date(),
        memberId: memberId,
        memberName: memberName,
        amount: Number(data.amount) || 0,
        type: data.type || "Monthly Contribution",
        channel: data.mode || data.channel || "Equity Bank",
        tid: data.tid || "",
        isLoanRepayment: data.type === "Loan Repayment",
        loanBalance: currentBal,
      });
    } catch (rcpErr) {
      console.error("Auto receipt error: " + rcpErr.message);
    }
  }

  return { success: true, receipt: receiptResult };
}

/**
 * Atomically records a single lump-sum deposit split between Monthly Contribution (Savings)
 * and a Loan Payment, appending -SAV and -LN suffixes to the base Transaction ID so both
 * entries remain uniquely identifiable and traceable to the same receipt.
 */
function saveSplitTransaction(data) {
  requirePermission_("contributionsWrite");
  requirePermission_("loanPayment");

  if (!data || typeof data !== "object") {
    throw new Error("Split transaction payload is required.");
  }

  let memberId = String(data.memberId || "").trim();
  let memberName = String(data.memberName || "").trim();
  if (memberName && memberName.indexOf("—") !== -1) {
    const parts = memberName.split("—");
    if (!memberId) memberId = parts[0].trim();
    memberName = parts.slice(1).join("—").trim();
  }
  if (!memberId && !memberName) {
    throw new Error("Member Name or Member ID is required.");
  }

  const loanId = String(data.loanId || "").trim();
  if (!loanId) {
    throw new Error("Please select the Loan Facility for the loan repayment portion.");
  }

  const totalAmount = Number(data.totalAmount !== undefined ? data.totalAmount : data.amount);
  const savingsAmount = Number(data.savingsAmount);
  const loanAmount = Number(data.loanAmount);

  if (!isFinite(totalAmount) || totalAmount <= 0) {
    throw new Error("Total receipt amount must be greater than zero.");
  }
  if (!isFinite(savingsAmount) || savingsAmount <= 0) {
    throw new Error("Monthly Contribution portion must be greater than zero.");
  }
  if (!isFinite(loanAmount) || loanAmount <= 0) {
    throw new Error("Loan Repayment portion must be greater than zero.");
  }
  if (Math.abs((savingsAmount + loanAmount) - totalAmount) >= 0.01) {
    throw new Error(
      "Split amounts (KES " + (savingsAmount + loanAmount).toLocaleString() +
      ") must equal Total Receipt Amount (KES " + totalAmount.toLocaleString() + ")."
    );
  }

  const baseTid = String(data.tid || "").trim().toUpperCase();
  if (!baseTid) {
    throw new Error("Reference / Transaction ID is required for split transactions.");
  }

  const rawDate = data.date ? new Date(data.date) : null;
  if (!rawDate || isNaN(rawDate.getTime())) {
    throw new Error("A valid transaction date is required.");
  }

  const mode = String(data.mode || data.channel || "").trim();
  if (!mode) {
    throw new Error("Deposit channel is required.");
  }

  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(SHEETS.CONTRIBUTIONS);
  const range = ss.getRangeByName("BL_CONTRIBUTIONS");
  if (range) sheet = range.getSheet();
  if (!sheet) throw new Error("Contributions sheet not found.");

  const values = sheet.getDataRange().getValues();
  const col = getHeaderMap_(values[0]);

  const savTid = baseTid + "-SAV";
  const loanTid = baseTid + "-LN";

  // Ensure neither baseTid nor split-suffixed TIDs already exist
  [baseTid, savTid, loanTid].forEach(function (candidateTid) {
    validateContributionInput_(
      {
        memberId: memberId,
        memberName: memberName,
        amount: totalAmount,
        date: data.date,
        mode: mode,
        tid: candidateTid,
      },
      values,
      col,
      { requireTid: true }
    );
  });

  // Pre-verify loan ownership & active status before writing either ledger row
  if (typeof getMemberActiveLoans === "function") {
    const lnRes = getMemberActiveLoans(memberId, memberName);
    const activeLoans = (lnRes && lnRes.success && Array.isArray(lnRes.loans)) ? lnRes.loans : [];
    const matchedLoan = activeLoans.find(function (l) {
      return String(l.loanId || "").trim().toLowerCase() === loanId.toLowerCase();
    });
    if (!matchedLoan) {
      throw new Error("Selected Loan Facility (" + loanId + ") is not an active loan for this member.");
    }
  }

  const savingsResult = saveContribution({
    date: data.date,
    amount: savingsAmount,
    memberName: memberName,
    memberId: memberId,
    mode: mode,
    tid: savTid,
    type: "Monthly Contribution",
    autoApprove: data.autoApprove,
  });

  if (!savingsResult || !savingsResult.success) {
    throw new Error((savingsResult && savingsResult.error) || "Failed to record savings portion.");
  }

  if (typeof processLoanPayment !== "function") {
    throw new Error("processLoanPayment service is unavailable.");
  }

  const loanResult = processLoanPayment({
    borrower: memberName || memberId,
    memberId: memberId,
    loanId: loanId,
    date: data.date,
    amount: loanAmount,
    mode: mode,
    tid: loanTid,
  });

  if (!loanResult || !loanResult.success) {
    throw new Error((loanResult && loanResult.error) || "Failed to record loan repayment portion.");
  }

  if (typeof appendAuditLog_ === "function") {
    appendAuditLog_(
      "contribution.split_create",
      "Contribution",
      memberId || "",
      "Split Payment (" + baseTid + ") — Savings " + savingsAmount + " + Loan " + loanAmount,
      JSON.stringify({
        memberId: memberId,
        memberName: memberName,
        loanId: loanId,
        totalAmount: totalAmount,
        savingsAmount: savingsAmount,
        loanAmount: loanAmount,
        savingsTid: savTid,
        loanTid: loanTid,
        mode: mode,
      })
    );
  }

  return {
    success: true,
    savingsTid: savTid,
    loanTid: loanTid,
    savingsResult: savingsResult,
    loanResult: loanResult,
  };
}

function getContributionsData(page, limit) {
  const currentPage = Number(page) > 0 ? Number(page) : 1;
  const pageLimit = Number(limit) > 0 ? Number(limit) : 100;
  try {
    const session = requireAccess_();
    const isMemberOnly = session.permissions && session.permissions.isMemberOnly;
    const callerMemberId = String(session.memberId || "").trim().toLowerCase();
    const callerMemberName = String(session.memberName || "").trim().toLowerCase();

    const ss = getSpreadsheet_();
    const sheet = getRequiredSheet_(SHEETS.CONTRIBUTIONS);
    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) {
      return { success: true, contributions: [], totalPages: 0, totalRows: 0, currentPage: 1 };
    }

    const headers = values[0];
    const col = getHeaderMap_(headers);
    requireHeaders_(
      col,
      ["Date", "Member Name", "Amount"],
      SHEETS.CONTRIBUTIONS
    );

    const modeCol = col["Deposit Channel"] !== undefined ? col["Deposit Channel"] : col["Payment Mode"];
    const typeCol = col["Transaction Type"] !== undefined ? col["Transaction Type"] : col["Type"];
    const memberIdCol = col["Member ID"] !== undefined ? col["Member ID"] : col["Member id"];

    const allRowsWithIndex = [];
    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      const rowName = String(row[col["Member Name"]] || "").trim();
      const rowMidRaw = memberIdCol !== undefined ? String(row[memberIdCol] || "").trim() : "";
      if (!rowName && !rowMidRaw) continue;

      if (isMemberOnly) {
        const rowMid = rowMidRaw.toLowerCase();
        const rowNameLower = rowName.toLowerCase();
        const matchId = callerMemberId && rowMid === callerMemberId;
        const matchName = callerMemberName && rowNameLower && (rowNameLower === callerMemberName || callerMemberName.indexOf(rowNameLower) !== -1 || rowNameLower.indexOf(callerMemberName) !== -1);
        if (!matchId && !matchName) continue;
      }
      allRowsWithIndex.push({
        rowNumber: r + 1, // exact 1-based sheet row index
        data: row
      });
    }
    allRowsWithIndex.reverse();

    const totalPages = Math.ceil(allRowsWithIndex.length / pageLimit) || 1;
    const start = (currentPage - 1) * pageLimit;
    const pageItems = allRowsWithIndex.slice(start, start + pageLimit);
    const tz = ss.getSpreadsheetTimeZone();

    // Fast memory map of member contact info
    const memSheet = ss.getSheetByName(SHEETS.MEMBERS);
    const memMap = {};
    if (memSheet && memSheet.getLastRow() > 1) {
      const mVals = memSheet.getDataRange().getValues();
      const mCol = getHeaderMap_(mVals[0]);
      for (let m = 1; m < mVals.length; m++) {
        const mid = mCol["Member ID"] !== undefined ? String(mVals[m][mCol["Member ID"]] || "").trim().toLowerCase() : "";
        const mnameRaw = mCol["Full Name"] !== undefined ? String(mVals[m][mCol["Full Name"]] || "").trim() : (mCol["Member Name"] !== undefined ? String(mVals[m][mCol["Member Name"]] || "").trim() : "");
        const mname = mnameRaw.toLowerCase();
        const rawPhone = mCol["Phone Number"] !== undefined ? String(mVals[m][mCol["Phone Number"]] || "").trim() : "";
        const cleanPh = typeof normalizeKenyanPhone_ === "function" ? normalizeKenyanPhone_(rawPhone) : rawPhone;
        const email = mCol["Email"] !== undefined ? String(mVals[m][mCol["Email"]] || "").trim() : "";
        const info = { name: mnameRaw, phone: rawPhone, cleanPhone: cleanPh, email: email };
        if (mid) memMap[mid] = info;
        if (mname) memMap[mname] = info;
      }
    }

    const contributions = pageItems.map(function (item) {
      const row = item.data;
      const mIdVal = memberIdCol !== undefined ? String(row[memberIdCol] || "").trim() : "";
      const rawNameVal = String(row[col["Member Name"]] || "").trim();
      const memInfo = (mIdVal && memMap[mIdVal.toLowerCase()]) || (rawNameVal && memMap[rawNameVal.toLowerCase()]) || {};
      const mNameVal = rawNameVal || memInfo.name || mIdVal;

      return {
        rowNumber: item.rowNumber,
        date: formatDateValue_(row[col["Date"]], tz),
        name: mNameVal,
        memberId: mIdVal,
        phone: memInfo.phone || "",
        cleanPhone: memInfo.cleanPhone || "",
        email: memInfo.email || "",
        amount: formatCurrency_(row[col["Amount"]]),
        amountRaw: Number(row[col["Amount"]]) || 0,
        mode: modeCol !== undefined ? row[modeCol] : "",
        type: typeCol !== undefined ? row[typeCol] : "Monthly Contribution",
        tid: col["Transaction ID"] !== undefined ? String(row[col["Transaction ID"]] || "").trim() : "",
        status: col["Status"] !== undefined ? (String(row[col["Status"]] || "Approved").trim()) : "Approved",
        verifiedBy: col["Verified By"] !== undefined ? String(row[col["Verified By"]] || "").trim() : "",
      };
    });

    return {
      success: true,
      contributions: contributions,
      totalPages: totalPages,
      totalRows: allRowsWithIndex.length,
      currentPage: Math.min(currentPage, totalPages),
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Treasurer Approval / Rejection of a Contribution
 */
function updateContributionStatus(params) {
  const ctx = requirePermission_("contributionsWrite");
  const session = requireAccess_();
  const role = String(ctx.roleKey || session.roleKey || session.role || "").toLowerCase();
  const isPrivileged = role === ROLE_KEY.ADMIN || role === ROLE_KEY.TREASURER || (ctx.permissions && (ctx.permissions.isAdmin || ctx.permissions.contributionsWrite));

  if (!isPrivileged) {
    return { success: false, error: "Only the Treasurer or Admin can verify transactions (Your role: " + (ctx.roleLabel || role) + ")." };
  }

  const tid = String(params.tid || "").trim();
  const rowNumber = Number(params.rowNumber);
  const newStatus = String(params.status || "").trim(); // "Approved" or "Rejected"

  const ss = getSpreadsheet_();
  const sheet = getRequiredSheet_(SHEETS.CONTRIBUTIONS);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const col = getHeaderMap_(headers);

  if (col["Status"] === undefined) {
    return { success: false, error: "Contributions sheet is missing the 'Status' column." };
  }

  let targetRow = -1;
  const hasValidRowNumber = Number.isInteger(rowNumber) && rowNumber > 1 && rowNumber <= values.length;
  if (hasValidRowNumber) {
    const rowTid = col["Transaction ID"] !== undefined ? String(values[rowNumber - 1][col["Transaction ID"]] || "").trim() : "";
    if (!tid || col["Transaction ID"] === undefined || rowTid === tid) {
      targetRow = rowNumber;
    }
  }

  if (targetRow === -1 && tid && col["Transaction ID"] !== undefined) {
    let firstMatch = -1;
    for (let r = 1; r < values.length; r++) {
      if (String(values[r][col["Transaction ID"]] || "").trim() === tid) {
        if (firstMatch === -1) firstMatch = r + 1;
        const rStatus = String(values[r][col["Status"]] || "").trim();
        if (rStatus === "Pending") {
          targetRow = r + 1;
          break;
        }
      }
    }
    if (targetRow === -1) targetRow = firstMatch;
  }

  if (targetRow === -1 && hasValidRowNumber) {
    targetRow = rowNumber;
  }

  if (targetRow === -1) {
    return { success: false, error: "Transaction record not found." };
  }

  sheet.getRange(targetRow, col["Status"] + 1).setValue(newStatus);
  if (col["Verified By"] !== undefined) {
    sheet.getRange(targetRow, col["Verified By"] + 1).setValue(session.email || "Treasurer");
  }
  SpreadsheetApp.flush();

  // If this contribution is a Loan Repayment, also update the Loan Repayments sheet and credit the loan!
  try {
    const typeCol = col["Transaction Type"] !== undefined ? col["Transaction Type"] : col["Type"];
    const isLoanRepayment = typeCol !== undefined && String(values[targetRow - 1][typeCol] || "").trim() === "Loan Repayment";
    const paymentAmount = Number(values[targetRow - 1][col["Amount"]]) || 0;
    const paymentMid = col["Member ID"] !== undefined ? String(values[targetRow - 1][col["Member ID"]] || "").trim() : "";

    if (isLoanRepayment && paymentAmount > 0) {
      const repSheet = ss.getSheetByName(SHEETS.LOAN_REPAYMENTS);
      if (repSheet && repSheet.getLastRow() > 1) {
        const repVals = repSheet.getDataRange().getValues();
        const repCol = getHeaderMap_(repVals[0]);
        const rowTidClean = col["Transaction ID"] !== undefined
          ? String(values[targetRow - 1][col["Transaction ID"]] || tid || "").trim()
          : String(tid || "").trim();
        let matchedRepIdx = -1;

        // 1. Prefer exact Transaction ID match (prioritizing Pending rows)
        if (rowTidClean && repCol["Transaction ID"] !== undefined) {
          let firstTidIdx = -1;
          for (let rr = 1; rr < repVals.length; rr++) {
            const rTid = String(repVals[rr][repCol["Transaction ID"]] || "").trim();
            if (rTid === rowTidClean) {
              if (firstTidIdx === -1) firstTidIdx = rr;
              const rStat = repCol["Status"] !== undefined ? String(repVals[rr][repCol["Status"]] || "").trim() : "";
              if (rStat === "Pending") {
                matchedRepIdx = rr;
                break;
              }
            }
          }
          if (matchedRepIdx === -1) matchedRepIdx = firstTidIdx;
        }

        // 2. Fallback: match by Member ID + Amount (prioritizing Pending rows)
        if (matchedRepIdx === -1) {
          let firstAmtIdx = -1;
          for (let rr = 1; rr < repVals.length; rr++) {
            const rMid = repCol["Member ID"] !== undefined ? String(repVals[rr][repCol["Member ID"]] || "").trim() : "";
            const rAmt = Number(repVals[rr][repCol["Total Paid"]]) || 0;
            if (rMid === paymentMid && rAmt === paymentAmount) {
              if (firstAmtIdx === -1) firstAmtIdx = rr;
              const rStat = repCol["Status"] !== undefined ? String(repVals[rr][repCol["Status"]] || "").trim() : "";
              if (rStat === "Pending") {
                matchedRepIdx = rr;
                break;
              }
            }
          }
          if (matchedRepIdx === -1) matchedRepIdx = firstAmtIdx;
        }

        if (matchedRepIdx !== -1) {
          const pId = repCol["Payment ID"] !== undefined ? String(repVals[matchedRepIdx][repCol["Payment ID"]] || "").trim() : "";
          if (pId && typeof updateLoanRepaymentStatus === "function") {
            // Let updateLoanRepaymentStatus perform the Pending -> Approved transition
            // so it executes the waterfall balance deduction on Loans before marking Approved.
            updateLoanRepaymentStatus({ paymentId: pId, status: newStatus, skipReceipt: true });
          } else {
            if (repCol["Status"] !== undefined) repSheet.getRange(matchedRepIdx + 1, repCol["Status"] + 1).setValue(newStatus);
            if (repCol["Verified By"] !== undefined) repSheet.getRange(matchedRepIdx + 1, repCol["Verified By"] + 1).setValue(session.email || "Treasurer");
          }
          SpreadsheetApp.flush();
        }
      }
    }
  } catch (syncLRErr) {
    console.error("syncLRErr: " + syncLRErr.message);
  }

  appendAuditLog_(
    "contribution.status_update",
    "Contribution",
    tid || ("Row " + targetRow),
    "Updated contribution status to " + newStatus + " by " + (session.email || "Treasurer"),
    JSON.stringify({
      targetRow: targetRow,
      newStatus: newStatus,
      verifiedBy: session.email,
    })
  );

  clearDashboardCache_();

  let receiptResult = null;
  if (newStatus === "Approved") {
    try {
      const rowVals = sheet.getRange(targetRow, 1, 1, sheet.getLastColumn()).getValues()[0];
      const rowMid = col["Member ID"] !== undefined ? String(rowVals[col["Member ID"]] || "").trim() : "";
      const rowMName = col["Member Name"] !== undefined ? String(rowVals[col["Member Name"]] || "").trim() : "";
      const rowAmt = Number(rowVals[col["Amount"]]) || 0;
      const rowTid = col["Transaction ID"] !== undefined ? String(rowVals[col["Transaction ID"]] || "").trim() : tid;
      const rowType = col["Transaction Type"] !== undefined ? String(rowVals[col["Transaction Type"]] || "") : (col["Type"] !== undefined ? String(rowVals[col["Type"]] || "") : "Monthly Contribution");
      const chanA = col["Deposit Channel"] !== undefined ? String(rowVals[col["Deposit Channel"]] || "").trim() : "";
      const chanB = col["Payment Mode"] !== undefined ? String(rowVals[col["Payment Mode"]] || "").trim() : "";
      const rowChannel = chanA || chanB || "Equity Bank";
      const rowDate = col["Date"] !== undefined ? rowVals[col["Date"]] : new Date();

      let currentBal = null;
      try {
        const lnRes = typeof getMemberActiveLoans === "function" ? getMemberActiveLoans(rowMid, rowMName) : null;
        if (lnRes && lnRes.success && lnRes.loans && lnRes.loans.length > 0) {
          let bSum = 0;
          lnRes.loans.forEach(function(l) { bSum += Number(l.balance) || 0; });
          currentBal = bSum;
        }
      } catch (e) {}

      receiptResult = triggerTransactionReceipt({
        receiptNo: "BL-RCP-" + (rowTid || ("ROW" + targetRow)),
        date: rowDate,
        memberId: rowMid,
        memberName: rowMName,
        amount: rowAmt,
        type: rowType,
        channel: rowChannel,
        tid: rowTid,
        isLoanRepayment: rowType === "Loan Repayment",
        loanBalance: currentBal,
      });
    } catch (rErr) {
      console.error("Auto-receipt error in updateContributionStatus: " + rErr.message);
    }
  }

  return { success: true, receipt: receiptResult };
}
