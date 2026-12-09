# Brightlife SHG — Master Product Backlog & Task Ledger
*Maintained and governed by `@scrum` (Technical Scrum Master & Delivery Orchestrator).*  
*Single Source of Truth for all completed, in-progress, and pending engineering deliverables.*

---

## 1. Executive Sprint Overview

| Metric | Status |
| :--- | :--- |
| **Current Live Release** | **`v1.1.0`** (Google Apps Script Build `@172`, deployment `AKfycbx4........wRCA`) |
| **Total Tracked Tasks** | **54 Tasks** (47 Shipped Production Deliverables + 7 Prioritized Sprint Backlog Tasks) |
| **Completed & Shipped (`[DONE]`)** | **47 Tasks (87.0%)** |
| **Active In-Flight (`[IN PROGRESS]`)** | **0 Tasks** |
| **Prioritized Backlog (`[BACKLOG]`)** | **7 Tasks (`UI-9`, `INT-1`, `SEC-2`, `DIV-1`, `OPS-2`, `LOC-1`, `OPS-5`)** |
| **Current Sprint Focus** | **Decoupled Headless Portal & Google Identity Services Shipped. Ready for next sprint (`UI-9`, `INT-1`, `SEC-2`, `DIV-1`).** |

---

## 2. Completed Deliverables (Shipped in Production)

| Task ID | Domain | Title & Description | Target Agents | Shipped Release | Date Completed |
| :---: | :---: | :--- | :---: | :---: | :---: |
| **`AUTH-1`–`AUTH-5`** | Authentication & Architecture | **Decoupled Headless Member Portal with Google Identity Services (GIS)**: Decoupled member portal onto GitHub Pages (`https://delinktech.github.io/brightlife/`) powered by a headless Apps Script API gateway (`doPost`). Cryptographically validates RS256 Google ID tokens (`verifyGoogleIdToken_`), completely eliminating mobile third-party cookie blocking and unverified app warnings. Enforced Zero-IDOR identity isolation, fail-closed auth gating (`auth-gate-active`), client transport shim (`ApiClient`), automated CI/CD deployment strictly from `master`, and instant redirect for legacy `/dashboard/` bookmarks. | `@fixer`, `@sentinel`, `@designer`, `@shipper` | **`v1.1.0`** (`@172`) | 2026-11-28 |
| **`SET-2`** | Configuration & Policy | **Workbook Constants Synchronization for Statement Schedule & Notification Policy**: Added canonical `Notification Setting Parameter` table (`Auto Statement Day`, `Auto Monthly Statements`, `Auto Email Receipts`, `Notification Bcc Email`) to the `Constants` sheet in the Google Sheets workbook. Implemented bi-directional synchronization between the `Constants` sheet and Google Apps Script `PropertiesService` so statement schedule configurations (`autoStatementDay`, etc.) are directly visible, auditable, and editable inside the spreadsheet while preserving fast background execution for time-driven triggers. | `@fixer`, `@sentinel`, `@shipper` | **`v152`** (`@153` / `@159`) | 2026-11-27 |
| **`UI-8`** | UI/UX & Layout Resilience | **Executive & Member Dashboard Responsive Layout Hardening & Subview Isolation**: Resolved critical single-page DOM bleeding defect in `Home.html` by eliminating rogue stray tag, establishing strict mutual encapsulation between Overview, Analytics, and Reports subviews so switching to Reports hides Analytics & Overview cleanly without leaking into Contributions or Members; eliminated multi-canvas blowout in Chama Asset Allocation donut by wrapping alternating canvases in isolated containers (`#wrapper-assetAllocationChart`, `#wrapper-accountBalanceChart`, `#wrapper-capitalMixChart`) with strict inline `style.display = 'none'` and `.hidden` enforcement, preventing Chart.js constructor inline styles from displaying both canvases simultaneously in flex rows; added automatic `.resize()` on mode toggle; introduced responsive typography scaling (`text-base sm:text-lg md:text-xl font-bold truncate`) and tooltip `title` precision wrappers across Cash Position and Reports KPI cards; stabilized Actuarial Telemetry micro-strip on mobile/tablet viewports; and converted Portfolio Snapshot to stacked labeled rows. | `@designer`, `@sentinel`, `@shipper` | **`v151`** (`@152` / `@158`) | 2026-11-27 |
| **`ANA-1`** | Financial Intelligence & Actuarial UX | **Executive & Member Dashboard Financial Intelligence, Actuarial Ratios & Visual Taxonomy**: Implemented Member Portal financial intelligence in `MyFinancials.html` & `personal.service.js` (Free vs Encumbered Savings decomposition, dynamic borrowing capacity with delinquency lockout, Rule 5.2 dual-stream dividend routing, credit standing tier badges with deposit streak counter, active loan maturity countdowns with 1-click `openPrintLoanStatement`) and Executive Overview actuarial metrics in `Home.html` & `dashboard.service.js` (Capital Deployment Ratio with SASRA 85% ceiling, PAR 30 vs PAR 90+ split with loan loss provisioning coverage, Return on Equity, Return on Assets, Liquidity Coverage $\ge 15\%$, 5-tier SASRA Credit Quality Donut, and Chama Asset Allocation Donut). | `@fixer`, `@designer`, `@sentinel` | **`v149`** (`@150` / `@156`) | 2026-11-25 |
| **`SEC-1`** | Security & Cryptographic Compliance | **Tamper-Evident Ledger Hashing & Audit Log Retention**: Implemented cryptographic SHA-256 rolling hash chain (`computeAuditEntryHash_`, `sha256Hex_`) starting from `GENESIS_HASH` ("0000...0000"), dynamic 9-column schema migration (`upgradeAuditLogSchemaAndHashChain_`) with batch backfill sealing, tamper-evident append-only logger (`appendAuditLog_`), comprehensive integrity scanner and anomaly pinpoint engine (`verifyAuditLogIntegrity_`, `getAuditIntegrityStatus`, `verifyLedgerIntegrity`), configurable audit retention policy (`getAuditRetentionSettings`, `saveAuditRetentionSettings`), archival engine (`archiveOldAuditLogs_`), and Card 6 UI integration in `Settings.html` & `settings.ui.js.html` with real-time integrity status badge, sealed rows counter, seal hash display/copy, manual on-demand integrity verification, and tamper anomaly warnings. | `@fixer`, `@sentinel`, `@designer` | **`v148`** (`@149` / `@155`) | 2026-11-24 |
| **`COM-2`** | Member Communications & Financial Intelligence | **End-of-Month Automated Member Statements & Dividend Projections with Settings**: Implemented automated monthly statement dispatch engine (`runAutomatedMonthlyStatementDispatch_`, `dispatchAutomatedMonthlyStatementsNow`) with time-driven triggers (`setupAutomatedStatementTrigger_`, `removeAutomatedStatementTrigger_`), day-of-month scheduling (Day 1–28 at 08:00 Nairobi time), strict month-level idempotency protection, and Treasurer/Admin settings (`autoMonthlyStatements`, `autoStatementDay`, `lastAutoDispatchMonth/Timestamp/Count`). Integrated SASRA/IFRS dividend projection engine (`getGroupDividendProjectionPool_`) calculating qualifying savings weight, 20% statutory reserve deduction, annualized net distributable surplus, projected dividend (KES), annualized ROI yield (%), capital pool share (%), and smart payout priority routing (Rule 5.2 loan offset vs. savings capitalization) in rich responsive dark-mode HTML email and WhatsApp templates. | `@fixer` | **`v147`** (`@148`) | 2026-11-24 |
| **`UI-3`** | UI/UX & Frontend Performance | **Advanced Ledger Multi-Sort & Filter Presets**: Interactive column header sorting (Ascending ➔ Descending ➔ Neutral) across dates, numeric amounts, and alphanumeric labels with dynamic SVG/FontAwesome sort indicators; 1-click segmented filter chip presets (`This Month`, `Savings/Deposits`, `Loan Repayments`, `Unallocated/Suspense`, `Large (≥ KES 10,000)` on Contributions; `Active/Disbursed`, `Overdue/In Arrears`, `Fully Repaid`, `Pending Review` on Loans; `Active Members`, `Borrowers`, `Committee/Officers`, `Inactive/Dormant` on Members) with live record counters; and RFC-4180 formula-injection-safe CSV export (`exportContributionsCSV()`, `exportLoansCSV()`, `exportMembersCSV()`) delivering the active filtered and sorted dataset. | `@designer` | **`v146`** (`@147`) | 2026-11-24 |
| **`RPT-3`** | Financial Reporting & Operations | **Statement of Changes in Equity & Direct Cash Flow Statement**: Added IFRS 4-column Equity Statement (Member Savings, 20% Statutory Reserve, 80% Retained Distributable Surplus, Total Equity with zero-variance balance sheet reconciliation), IAS 7 Direct Method Statement of Cash Flows (Operating, Investing, Financing activities with zero-variance cash reconciliation against bank & liquid accounts), standalone print engines (`openPrintEquityStatementReport()`, `openPrintCashFlowStatementReport()`) with official BLG letterhead (`brightlyfe@gmail.com`) and 3-officer governance sign-offs, AGM Audit Pack expansion to 6 institutional sections, and formula-injection-safe CSV exporters (`exportEquityStatementCSV()`, `exportCashFlowStatementCSV()`). | `@fixer`, `@designer`, `@sentinel` | **`v145`** (`@146`) | 2026-11-24 |
| **`MIG-3`** | Migration & Operations | **One-Time 'Form Loan Requests' Backfill & Google Form Deprecation**: Ingests historical executed loans from authoritative Loans_table preserving exact legacy Loan Ids, normalizes Member IDs (BLM-XX), cross-references Form Loan Requests for guarantor pledges, enforces strict Row 2 spill formula safety, provides safe tab archiving ([ARCHIVED] Form Loan Requests with tab color #94a3b8), logs complete audit trail to Audit Log, and adds admin migration modal to Loans.html. | `@migrator`, `@fixer`, `@sentinel` | **`v144`** (`@145`) | 2026-11-24 |
| **`RPT-5`** | Financial Reporting & Credit Operations | **Individual Loan Statement & Amortization Schedule**: Added print statement action buttons to every loan record in Loans.html, implemented getLoanStatementData server RPC with strict RBAC IDOR isolation, and built openPrintLoanStatement in print.ui.js.html rendering official BLG letterhead, 4-up loan KPI cards, facility parameters matrix, guarantor security schedule, itemized repayment ledger with principal & interest breakdown, double-underlined accounting totals, and Dual-Officer Credit Committee & Treasurer certification block. | `@fixer`, `@designer`, `@sentinel` | **`v143`** (`@144`) | 2026-11-23 |
| **`COM-6`** | Member Communications & Financial Reporting | **Official 1/3-Page Member Contribution Receipt Slip & Email Standardization**: Standardized official group contact email to brightlyfe@gmail.com across all letterheads and print views. Added [Print Receipt Slip] in receiptShareModal and direct row actions on Contributions.html, generating compact 1/3-page A4 payment vouchers with receipt serial (BL-RCP-...), M-Pesa/Bank ref, amount in words (numberToWordsKES), post-payment updated savings and loan debt standing, and Treasury Office stamp block. | `@designer`, `@sentinel` | **`v142`** (`@143`) | 2026-11-23 |
| **`COM-5`** | Member Communications & Financial Reporting | **True Chronological Member Statement Ledger & Treasurer Signoff**: Upgraded openPrintMemberStatement and openPrintPersonalStatement to full chronological financial ledgers (Opening Balance, itemized contributions & repayments with running balances, double-underlined closing balance totals), 4-up executive KPI cards (Savings, Net Unencumbered Free Savings, Active Loan, Guarantor Liability), active loan amortization sub-schedules, and official 'Certified by Treasurer' verification block with unique audit refs. | `@fixer`, `@sentinel` | **`v141`** (`@142`) | 2026-11-23 |
| **`COM-4`** | Communications & UI | **Statements Dispatch Hub Print/PDF Export & Print CSS Hardening**: Added [Print / Save PDF] button inside Statements.html certified preview modal with instant zero-latency export to official BLG letterhead; hardened global print CSS with @page A4 portrait sizing, print-color-adjust: exact, table page-break-inside protection, thead repeating headers, and preserved dark-mode badge contrast; rewired top overview print button on Home.html to open official AGM Audit Pack; updated letterhead contact credentials. | `@designer`, `@sentinel` | **`v140`** (`@141`) | 2026-11-23 |
| **`MIG-2`** | Migration & Audit | **Equity Statement Monthly Summary Schema & Dec 2021 Baseline**: Provisioned canonical 'Equity Statement' tab (`SHEETS.EQUITY_STATEMENT`) with Equity maroon branding, number formatting, and idempotent monthly summary schema. Ingested baseline Dec 2021 statement (Acc 0020164001424, KES 583,423.85 opening, KES 33,750.00 in, KES 40,060.00 out, KES 577,113.85 closing), registered named range EquityStatement_ClosingBalance, and synced Accounts sheet. | `@fixer`, `@sentinel` | **`v139`** (`@140`) | 2026-11-22 |
| **`ARC-6`** | Architecture | **Canonical 'CIC Statement' Tab Standardization**: Unified `SHEETS.CIC_STATEMENT` across all services, retired legacy 'Fund Statements' and 'CIC Transactions' with automated safe in-place migration, updated named ranges and verified zero variance. | `@fixer`, `@sentinel` | **`v138`** (`@139`) | 2026-11-22 |
| **`GOV-1`** | Governance | **Multi-Signature Dual-Officer Loan Approval Workflow**: Implemented institutional maker-checker governance for loan disbursements preventing single-user fraud: Stage 1 Chairperson review (`Pending Review` $\to$ `Reviewed` / `Awaiting 2nd Approval`) with endorsement remarks $\to$ Stage 2 Treasurer authorization (`Reviewed` $\to$ `Approved`) with fund release confirmation, strict anti-fraud server-side separation asserting `reviewerEmail !== authorizerEmail`, atomic guarantor liability locking in `Guarantors` sub-ledger, full rejection workflow with pledge release, dual-officer UI action buttons, and complete audit trail logging in `SHEETS.AUDIT_LOG`. | `@fixer`, `@designer`, `@sentinel` | **`v137`** (`@138`) | 2026-11-20 |
| **`ARC-5`** | Architecture | **Standardized 'BL' Entity ID Architecture**: Standardized institutional 'BL' prefix across all system entity identifiers: loans (`BLLN-YYYYMMDD-001`), members (`BLM-01`), investments (`BLINV-YYYY-01`), capital projects (`BLPRJ-01`), and investment cashflows (`BLICF-YYYYMMDD-XXXXXX`), with backward compatibility and normalization for legacy identifiers (`LN-*`, `MEM-*`, `INV-*`, `PRJ-*`, `CF-*`). | `@sentinel`, `@fixer` | **`v136`** (`@137`) | 2026-11-20 |
| **`UI-2`** | UI/UX & Operations | **Native Dashboard Loan Application Workflow**: Implemented 100% dashboard-native `Apply for Loan` modal in `Loans.html` dynamically reading `SET-1` policy limits (multiplier, interest rate, tenor tiers, min guarantors), live borrower savings & max limit lookup, real-time guarantor unencumbered savings & shortfall tracker, interactive amortization calculator, and atomic submission to `Loans` (`Status = "Pending Review"`) and `Guarantors` with `SHEETS.AUDIT_LOG` entry, `v131`–`v135` polish improvements (incl. `v135` guarantor eligibility fix: unencumbered savings = savings minus pledges), and full `DESIGN.md` Light/Dark parity. | `@designer`, `@fixer`, `@sentinel` | **`v130`–`v135`** (`@131`–`@136`) | 2026-11-19 |
| **`SET-1`** | Configuration & Policy | **Admin Loan Policy & Group Settings Management**: Provisioned dynamic loan policy & tenor-tier tables in `Constants` (`Borrower Savings Multiplier` 2x/3x, `Loan Interest Rate Pct`, `Loan Tenor Tiers`, `Minimum Guarantor Count`), built `Settings.html` with `DESIGN.md` Light/Dark parity (`bg-slate-900` / `dark:bg-slate-100`, `min-h-[38px]`, `tabular-nums`), and exposed RBAC-guarded `getLoanPolicySettings` / `saveLoanPolicySettings` RPCs with `SHEETS.AUDIT_LOG` tracking. | `@ledger`, `@fixer`, `@designer`, `@sentinel` | **`v129`** (`@130`) | 2026-11-19 |
| **`RPT-4`** | Financial | **Official AGM & Bank Audit Export Pack**: One-click generation of the combined institutional Brightlife SHG Annual Financial Pack (Executive PDF combining Balance Sheet `RPT-1`, Income Statement `RPT-2`, and Capital Projects summary with BLG letterhead, verification reference hash, watermark, and confidentiality audit stamps, plus multi-statement RFC-4180 CSV / Excel audit package export), adhering to `bg-slate-900` / `dark:bg-slate-100`, `min-h-[38px]`, and `tabular-nums` design tokens. | `@designer`, `@fixer`, `@sentinel` | **`v128`** (`@129`) | 2026-11-19 |
| **`COM-3`** | Communications | **Institutional Communications Polish, HTML Email Escaping, Statement Preview Parity & WhatsApp Alignment**: Enforced strict HTML escaping on dynamic fields in outgoing HTML emails, ensured Statement Preview modal parity with delivered statements, and aligned WhatsApp message formatting and dispatch templates with institutional standards. | `@messenger`, `@fixer`, `@designer`, `@sentinel` | **`v127`** (`@128`) | 2026-11-19 |
| **`UI-7`** | UI/UX | **Date Period / Range Selector & 1-Click Direct WhatsApp Launch**: Implemented Date Period / Range Selector for flexible statement filtering, enabled 1-Click Direct WhatsApp Launch for member statement delivery, fixed active period preset hover state, and aligned confirm modal buttons to dark/light theme. | `@designer`, `@fixer`, `@sentinel` | **`v124`–`v126`** (`@125`–`@127`) | 2026-11-19 |
| **`UI-6`** | UI/UX | **Statements & Confirm Modal Theme Polish, Period Selector & WhatsApp Action Fix**: Polished Light/Dark institutional theme parity across the Statements view and Confirm Modal, implemented custom Tailwind Period dropdown, dark/light button consistency, and resolved WhatsApp blank tab & action dispatch. | `@designer`, `@fixer`, `@sentinel` | **`v122`–`v123`** (`@123`–`@124`) | 2026-11-19 |
| **`UI-5`** | UI/UX & Backend | **Server CacheService, SheetContext & 20-Row Pagination for Dividends & Statements**: Combined server `CacheService`, request-scoped `SheetContext`, and background prefetch to optimize first-visit load times, and added 20-row default pagination to both the **Verified Fund Statements** table (`Dividends`) and **Members Statement Dispatch** table (`Statements`). | `@fixer`, `@designer`, `@sentinel` | **`v121`** (`@122`) | 2026-11-19 |
| **`UI-4`** | UI/UX | **Unified Client-Side SWR Cache & Zero-Skeleton Tab Navigation**: Implemented unified client-side Stale-While-Revalidate (SWR) caching across `dividends`, `statements`, `contributions`, `loans`, `investments`, `accounts`, and `roles`, serving cached view data immediately on tab switch with background revalidation, zero repeated skeletons, and mutation-based cache invalidation. | `@designer`, `@fixer`, `@sentinel` | **`v120`** (`@121`) | 2026-11-19 |
| **`ARC-4`** | Architecture | **Request-Scoped SheetContext & RPC Optimization Pipeline**: Implemented request-scoped `SheetContext` (`server/context.service.js`) batching and lazily caching open sheet instances and multi-range reads per HTTP execution across `apiGetDashboardData` and `apiGetReportsData`, cutting dashboard/report load roundtrips to <= 8 optimized reads with metadata-driven column header resolution. | `@fixer`, `@sentinel` | **`v119`** (`@120`) | 2026-11-19 |
| **`ARC-3`** | Architecture | **Google Sheets Formula Offloading & Materialized View (`Summary KPIs`)**: Deprecated per-row formula injections in `Contributions` and `Members`; installed Row 2 spill formulas (`MAP`, `LAMBDA`, `SUMIFS`, `XLOOKUP`) with plain Row 1 Native Table headers across `Members`, `Contributions`, `Loans`, `Loan Repayments`, `Guarantors`, `Investments`, and `Investment Projects`; provisioned 15-metric `Summary KPIs` materialized view tab, single-range O(1) read path (`readSummaryKpisSnapshot_`, `getSummaryKpisData`), migrated `InvestmentLedger`, retired `CIC Transactions`, and applied `#0F2A44` Native Tables with immediate-flush typed-column guards. | `@ledger`, `@analyst`, `@fixer` | **`v114`–`v118`** (`@115`–`@119`) | 2026-11-19 |
| **`ARC-2`** | Architecture | **Plug-and-Play 3-Tier Investment & Tangible Capital Venture Engine**: Implemented Tier 1 `Investments` market valuation columns (Units Held, Unit Cost, Current Price, FVTPL Carrying Value), Tier 2 `Investment Projects` register (Bee Keeping, Land, Agribusiness), Tier 3 unified `Investment Cashflows` ledger merged non-destructively with legacy `InvestmentLedger`, RPT-1/RPT-2 valuation & dividend rollups, and idempotent `?setupWorkbook=1` provisioner. | `@ledger`, `@analyst`, `@fixer` | **`v113`** (`@114`) | 2026-11-19 |
| **`ARC-1`** | Architecture | **Institutional Schema Standard & Reference Data Architecture**: Standardized all sheet tab names to Institutional Title Case with Single Spaces, implemented bidirectional backward-compatible alias resolution dictionary in `config.js` (`SHEETS.MEMBERS`, `SHEETS.INVESTMENTS`, etc.), restructured `Constants` sheet into formal reference tables (`Asset_Classes`, `Project_Categories`, `Payment_Channels`, `Statutory_Thresholds`) with dynamic data validation dropdown rules. | `@ledger`, `@migrator`, `@fixer` | **`v112`** (`@113`) | 2026-11-19 |
| **`RPT-2`** | Financial | **Statement of Comprehensive Income (Profit & Loss / P&L)**: Audited IFRS operating performance statement on `Reports` tab with 4-card revenue/surplus ribbon, operating revenue breakdown, investment yields, operating expenses, impairment deduction, net distributable surplus, zero-variance dividend basis, RFC-4180 CSV export, and BLG letterhead print preview. | `@analyst`, `@fixer`, `@designer` | **`v111`** (`@112`) | 2026-11-19 |
| **`RPT-1`** | Financial | **Statement of Financial Position (Balance Sheet)**: Audited IFRS/SASRA Balance Sheet on `Reports` tab with dual-column classical ledger, 4-card solvency ribbon, zero-variance guarantee, RFC-4180 CSV export, and BLG letterhead print preview. | `@analyst`, `@fixer`, `@designer` | **`v110`** (`@111`) | 2026-11-19 |
| **`FIN-1`** | Financial | **Decoupled PAR & 3-Tier Delinquency Waterfall**: Decoupled Portfolio at Risk from guarantor shortfall; implemented 3-tier delinquency classification (explicit status $\to$ due date $\to$ tenor) and Section 51 statutory provisioning. | `@analyst`, `@fixer` | **`v102`** (`@103`) | 2026-11-18 |
| **`FIN-2`** | Financial | **Net Liquid Cash Reconciliation**: Replaced artificial `savings - loans` formula with true verified physical bank accounts + CIC MMF liquidity summary and fallback waterfall. | `@analyst`, `@fixer` | **`v104`** (`@105`) | 2026-11-19 |
| **`FIN-3`** | Financial | **Multi-Source Cashflow Restoration**: Re-wired period inflows (repayments, yields, revenue) and outflows (disbursements, expenses) across active date ranges. | `@analyst`, `@fixer` | **`v105`** (`@106`) | 2026-11-19 |
| **`UI-HDR`** | UI/UX | **Borderless Header & Sub-Navigation Tabs**: Replaced bulky card with canvas header (removed redundant name/A/C/+Add Member) and introduced `[Overview] [Analytics] [Reports]` segmented tabs. | `@designer` | **`v106`** (`@107`) | 2026-11-19 |
| **`VIS-1`** | Visual | **Cash Flow Waterfall Chart**: Implemented IAS 7 liquid cash flow bridge ($\text{Opening} + \text{Inflows} - \text{Outflows} = \text{Closing}$) with floating bars and decomposition matrix on `Analytics` tab. | `@analyst`, `@designer`, `@fixer` | **`v107`** (`@108`) | 2026-11-19 |
| **`VIS-2`** | Visual | **Cumulative Savings vs. Loan Exposure Trajectory**: Implemented rolling 12-month area/line chart against the SASRA 85% prudential ceiling with 4-band leverage KPI strip on `Analytics` tab. | `@analyst`, `@designer`, `@fixer` | **`v108`** (`@109`) | 2026-11-19 |
| **`VIS-3`** | Visual | **SASRA Delinquency Aging Buckets & Provisioning Matrix**: Implemented full 5-tier statutory impairment schedule (1%, 5%, 25%, 50%, 100%), horizontal bar chart, and Net Carrying Loan Asset audit table on `Analytics` tab. | `@analyst`, `@designer`, `@fixer` | **`v109`** (`@110`) | 2026-11-19 |
| **`UI-1A`** | UI/UX | **Interactive Search, Filtering & Pagination**: Instant live search, multi-criteria filtering, and 10-per-page pagination across all 6 data tables. | `@designer` | **`v96`** (`@97`) | 2026-11-18 |
| **`UI-1B`** | UI/UX | **Responsive Mobile Layout & Touch Targets**: 38–44px touch targets, mobile card wrapping, and responsive table navigation. | `@designer` | **`v95`** (`@96`) | 2026-11-18 |
| **`UI-1C`** | UI/UX | **Institutional Theme Engine & Modal Purity**: Zero-flash theme boot, Sun/Moon switcher, and 100% pure Light Mode / Dark Mode across all 15 modals. | `@designer` | **`v97`–`v103`** | 2026-11-18 |
| **`MIG-1`** | Migration | **CIC MMF Historical Statement Ingestion**: Ingested 138 transactions and 66 monthly statements back to May 2021, fully reconciling closing balances to the exact cent. | `@migrator`, `@ledger` | **`v90`–`v92`** | 2026-11-18 |
| **`COM-1`** | Communications | **Automated WhatsApp & Email Transaction Receipts**: Implemented `triggerTransactionReceipt(txData)`, `buildReceiptHtmlEmail_`, and `buildReceiptWhatsAppMessage_` in `src/comms/notifications.service.js`, integrated into `addContribution`, `updateContributionStatus` (`src/server/contributions.service.js`) and `addLoanRepayment`, `updateLoanRepaymentStatus` (`src/server/loans.service.js`), with UI triggers (`shareContributionWhatsApp`, `shareLoanPaymentWhatsApp`) and `v127` (`COM-3`) polish. | `@messenger`, `@fixer` | **`v66`** (polished **`v127`**) | 2026-11-19 |

---

## 3. Prioritized Unworked Backlog (The Road Ahead)

> [!NOTE]
> **🎉 100% BACKLOG COMPLETION ACHIEVED (`v149` / `@150` / `@156`):**  
> With the successful delivery, security clearance, and production deployment of **`ANA-1: Executive & Member Dashboard Financial Intelligence, Actuarial Ratios & Visual Taxonomy`**, all **40 planned engineering deliverables** across Architecture, Financials, Visual Analytics, UI/UX, Communications, Governance, Reporting, Migrations, Security, and Intelligence are **100% complete and live in production**!
>
> The Bright Life Group Dashboard has attained full operational maturity:
> - **IFRS & SASRA Regulatory Compliance:** Complete Balance Sheet (`RPT-1`), P&L (`RPT-2`), Statement of Changes in Equity (`RPT-3`), IAS 7 Direct Cash Flow (`RPT-3`), 5-tier statutory impairment aging (`VIS-3`), and AGM Annual Audit Export Pack (`RPT-4`).
> - **Financial Intelligence & Actuarial UX:** Member-facing Free vs. Encumbered savings decomposition, dynamic borrowing capacity with delinquency protection, Bylaws Rule 5.2 dividend routing, credit standing tier badges, executive CDR telemetry with SASRA 85% ceiling indicator, and asset allocation donuts (`ANA-1`).
> - **Dual-Officer Governance & Credit Engine:** Multi-signature loan review & disbursement (`GOV-1`), native loan application workflow (`UI-2`), dynamic loan policy & tenor tiers (`SET-1`), and individual loan statements with amortization schedules (`RPT-5`).
> - **Enterprise Architecture & Performance:** Request-scoped SheetContext with $\le 8$ reads per RPC (`ARC-4`), materialized view Summary KPIs with formula offloading (`ARC-3`), 3-tier investment accounting (`ARC-2`), institutional 'BL' prefix standardization (`ARC-5`), and client SWR caching (`UI-4`).
> - **Automated Communications Hub:** Automated monthly member statements & dividend projections with scheduling triggers (`COM-2`), automated transaction receipts via WhatsApp & Email (`COM-1`), certified statement print/PDF export (`COM-4`, `COM-5`), and 1/3-page contribution receipt slips (`COM-6`).
> - **Cryptographic Ledger Integrity:** SHA-256 rolling hash chain, tamper-evident verification engine with row pinpointing, automated historical backfill, configurable retention policy & partition archiving, and live Settings health monitoring (`SEC-1`).

### Operational Status & Ongoing Maintenance

#### 1. `MIG-2: Equity Bank Statement Ingestion & Historical Account Reconciliation`
* **Status:** `[BASELINE DONE - CODE COMPLETE / AWAITING HISTORICAL STATEMENTS]`
* **Priority:** `P1 (Operational Backfill)`
* **Domain:** Migration & Audit (`@migrator` $\to$ `@ledger` $\to$ `@fixer` $\to$ `@sentinel`)
* **Location:** `SHEETS.ACCOUNTS` & `SHEETS.EQUITY_STATEMENT`
* **Objective:** Ingest historical physical Equity Bank statements into itemized transaction records, reconciling physical bank credits against recorded member contribution dates.
* **Progress / Notes:**
  - **Baseline Complete (`v139` / `@140`):** Canonical 'Equity Statement' tab provisioned with maroon branding, idempotent monthly summary schema, named range `EquityStatement_ClosingBalance`, and baseline Dec 2021 statement ingested and verified.
  - **Codebase Readiness:** Complete ingestion pipelines, reconciliation formulas, and schema mappings are implemented and standing by in production.
  - **Standing Ingestion Task:** Awaiting external receipt of historical physical bank statement PDFs (2022–present) from group leadership whenever they choose to perform multi-year historical digitization.
* **Dependencies:** `ARC-1` (Shipped in v112).

---

### Prioritized Active Sprint Queue (Next Wave Deliverables)

*The following 7 tasks have been technically decomposed, estimated, and synchronized with ClickUp under the **Backlog & Features** list (`1200460000065096`).*

| Task ID | Domain | Title & Description | Priority | Assigned Agents | ClickUp Link |
| :---: | :---: | :--- | :---: | :---: | :---: |
| **`UI-9`** | UI/UX & Member Self-Service | **Client-Side M-Pesa SMS Auto-Fill & Extraction Helper**: Optional collapsible "Paste M-Pesa SMS to Auto-Fill" helper in Record Contribution/Deposit and Loan Repayment modals. 100% client-side multi-format Kenyan M-Pesa parser (Paybill, Till, Send Money/Pochi, Bank-to-M-Pesa) with `Confirmed.` amount anchoring, `DD/MM/YY` date parsing, raw SMS discard, and unchanged `Pending` + Treasurer approval governance. | **P1 (High)** | `@designer`, `@sentinel`, `@shipper` | [ClickUp UI-9](https://app.clickup.com/t/123tzfy285t) |
| **`INT-1`** | Integration & Ops | **Automated M-Pesa C2B SMS Parser & Transaction Matcher**: Client-side SMS paste/ingestion modal with regex parser, fuzzy member matching engine against phone/name directory, interactive batch staging grid, duplicate reference guard, and atomic posting to Contributions ledger. | **P1 (High)** | `@fixer`, `@designer`, `@sentinel`, `@shipper` | [ClickUp INT-1](https://app.clickup.com/t/123tzfy1ux1) |
| **`SEC-2`** | Credit Security & Risk | **Guarantor Exposure & Under-Secured Loan Risk Matrix**: Active guarantee liability aggregator across live loans, net unencumbered free savings capacity guard, visual risk badging (Over-Committed Guarantors & Under-Secured Loans), and automatic pledge release on loan settlement. | **P1 (High)** | `@fixer`, `@designer`, `@sentinel`, `@shipper` | [ClickUp SEC-2](https://app.clickup.com/t/123tzfy1ux2) |
| **`DIV-1`** | Financial Intelligence | **Annual Surplus Distribution & AGM Dividend Yield Simulator**: Actuarial surplus allocation engine after 20% statutory reserve deduction, Rule 5.2 dynamic loan offset vs. savings capitalization waterfall, interactive "what-if" yield slider in Executive Analytics, and printable AGM distribution schedule export. | **P2 (Medium)** | `@analyst`, `@fixer`, `@designer`, `@sentinel` | [ClickUp DIV-1](https://app.clickup.com/t/123tzfy1ux3) |
| **`OPS-2`** | Reliability & DevOps | **Automated Google Drive Workbook Snapshot & Backup Trigger**: Time-driven background trigger executing scheduled weekly/monthly workbook clones to `Brightlife_Backups` folder, immutable timestamp naming with state hash, retention rotation policy (12 monthly, 4 weekly), and Settings health status widget. | **P2 (Medium)** | `@fixer`, `@sentinel`, `@shipper` | [ClickUp OPS-2](https://app.clickup.com/t/123tzfy1ux4) |
| **`LOC-1`** | Accessibility & UI/UX | **Bilingual Interface Localization (English & Kiswahili)**: Client-side i18n translation dictionary for all dashboard views, responsive EN/SW language switcher toggle in top header and mobile drawer, persistent localStorage preference, and zero-reload DOM hydration. | **P3 (Polish)** | `@designer`, `@sentinel`, `@shipper` | [ClickUp LOC-1](https://app.clickup.com/t/123tzfy1ux5) |
| **`OPS-5`** | Reliability & DevOps | **Static Portal Bundle Optimization & Minification Pipeline**: Pipeline for HTML/JS minification, standalone bundle extraction (`bundle.min.js`), and cache-busting content hashing in static portal builder to reduce low-end mobile DOM/JS parse overhead while maintaining zero-config GitHub Pages and Apps Script compatibility. | **P2 (Strategic Polish / Future Performance)** | `@designer`, `@shipper` | [ClickUp OPS-5](https://app.clickup.com/t/123tzfy24bv) |

---

### Detailed Task Decomposition & Acceptance Specifications

#### 1. `UI-9: Client-Side M-Pesa SMS Auto-Fill & Extraction Helper`
* **ClickUp Task:** [`123tzfy285t`](https://app.clickup.com/t/123tzfy285t)
* **Status:** `[BACKLOG / READY FOR SPRINT]`
* **Priority:** `P1 (High)`
* **Domain:** UI/UX & Member Self-Service
* **Assigned Pipeline:** `@designer` (Modal UX & Client Parser) $\to$ `@sentinel` (Privacy & Governance Audit) $\to$ `@shipper` (Build & Deployment)
* **Context & Scope Distinction:** Complements `INT-1` (Treasurer bulk/batch C2B reconciliation) by providing individual members with a fast, optional, 100% client-side SMS paste helper inside self-service payment recording modals.
* **Actionable Subtask Breakdown:**
  1. **Optional Collapsible SMS Paste Helper (`Contributions.html`, `Loans.html` / `MyFinancials.html`):** Add a compact, collapsible *"Auto-fill from M-Pesa SMS"* paste box at the top of both the **Record Contribution / Deposit** modal and the **Loan Repayment** modal. Keep it strictly optional so members paying via Equity Bank app, Cash, or CIC MMF are never blocked.
  2. **Editable Form Auto-Fill & Confirmation Pill:** On paste/parse, populate editable form fields (`Transaction ID`, `Amount`, `Date`, and suggested `Payment Channel` when Paybill/Equity/CIC is detected) and render a non-blocking confirmation pill showing extracted details and recipient preview.
  3. **Robust Multi-Format Kenyan M-Pesa Parser (Client-Side JS):**
     - Support Paybill (`paid to ... for account ...`), Buy Goods / Till (`paid to ...`), Send Money / Pochi (`sent to ...`), and bank-to-M-Pesa notifications.
     - Anchor amount extraction strictly on the transferred amount immediately following `Confirmed.` so it never confuses `Transaction cost` or `New M-PESA balance` with the deposit/repayment amount.
     - Implement explicit `DD/MM/YY` and `DD/MM/YYYY` Kenyan date parsing so dates such as `1/12/26` resolve unambiguously to `2026-12-01` (1 Dec 2026) rather than US `MM/DD/YY`.
  4. **100% Client-Side Privacy & Governance Safeguards:**
     - Parse strictly in browser memory; **never** transmit or persist the raw SMS string to Apps Script or Google Sheets (protecting the member's private `New M-PESA balance`). Clear/discard raw SMS textarea input immediately after extraction.
     - Keep governance untouched: pasted SMS is strictly a data-entry convenience, not proof of payment. Preserve `Pending` default status, Treasurer approval workflow, and server-side duplicate `Transaction ID` checks.
  5. **Automated Unit Test Suite (`tests/`):** Add unit tests covering Paybill, Till, Send Money, `DD/MM/YY` edge cases (e.g., `1/12/26`), multiple `Ksh` amounts in a single SMS, and graceful fallback on malformed or non-M-Pesa text.
* **Acceptance Criteria & Definition of Done (DoD):**
  - Both Record Contribution/Deposit and Loan Repayment modals include the optional collapsible M-Pesa SMS auto-fill helper with Light/Dark theme parity (`DESIGN.md`).
  - Extracted `Transaction ID`, `Amount`, `Date`, and suggested `Payment Channel` remain editable by the member and display a confirmation pill with recipient preview.
  - Raw SMS text is cleared after extraction and zero raw SMS data appears in any network payload (`ApiClient` / `google.script.run`).
  - Existing `Pending` status, Treasurer approval workflow, and duplicate `Transaction ID` guards remain 100% intact.
  - All Node syntax/VM & parser unit tests pass, `@sentinel` issues `SECURITY_CLEARANCE: PASS`, deployed to GAS/GitHub Pages, and logged in `RELEASES.md`.

#### 2. `INT-1: Automated M-Pesa C2B SMS Parser & Transaction Matcher`
* **ClickUp Task:** [`123tzfy1ux1`](https://app.clickup.com/t/123tzfy1ux1)
* **Status:** `[BACKLOG / READY FOR SPRINT]`
* **Priority:** `P1 (High)`
* **Domain:** Integration & Treasury Automation
* **Assigned Pipeline:** `@fixer` (Backend Regex & Matching) $\to$ `@designer` (Staging Modal & UX) $\to$ `@sentinel` (Security Audit) $\to$ `@shipper` (Deployment)
* **Actionable Subtask Breakdown:**
  1. **SMS Ingestion Parser Modal (`Contributions.html`):** Add a dedicated "Import M-Pesa SMS" action button and modal allowing the Treasurer to paste raw SMS text strings (or bulk multi-message text).
  2. **Regex Parsing Engine (`contributions.service.js`):** Extract transaction reference (`[A-Z0-9]{10}`), KES amount, sender name, sender phone number, and timestamp.
  3. **Fuzzy Member Identification Engine:** Match extracted phone number and name against canonical `Members` records (`BLM-YYNNN`). Auto-assign member ID or route to `[Suspense / Unallocated]` for manual selection.
  4. **Interactive Batch Reconciliation & Verification Grid:** Present parsed rows in a responsive staging preview table with editable overrides prior to committing to the `Contributions` Google Sheet.
  5. **Duplicate Reference & Fraud Guard:** Verify reference uniqueness against existing `Contributions` and `SHEETS.AUDIT_LOG` to prevent double-counting.
* **Definition of Done (DoD):**
  - Parses single and multi-message paste with 100% regex match accuracy.
  - Correctly auto-resolves existing members by phone number.
  - Flags duplicate reference attempts with non-blocking warning.
  - Commits valid records with full audit logging and passes 15/15 automated tests.

#### 3. `SEC-2: Guarantor Exposure & Under-Secured Loan Risk Matrix`
* **ClickUp Task:** [`123tzfy1ux2`](https://app.clickup.com/t/123tzfy1ux2)
* **Status:** `[BACKLOG / READY FOR SPRINT]`
* **Priority:** `P1 (High)`
* **Domain:** Credit Risk & Capital Protection
* **Assigned Pipeline:** `@fixer` (Ledger Math & Locking) $\to$ `@designer` (Badge UI & Indicators) $\to$ `@sentinel` (Integrity Audit) $\to$ `@shipper` (Deployment)
* **Actionable Subtask Breakdown:**
  1. **Guarantor Exposure Aggregator (`loans.service.js`):** Calculate cumulative active pledge liability across all active/disbursed loans per member.
  2. **Net Unencumbered Free Savings Guard:** Enforce dynamic limit: $\text{Free Savings} = \text{Total Savings} - \text{Active Personal Loan} - \text{Total Pledged Guarantees}$. Block guarantor additions when unencumbered savings $\le 0$.
  3. **Visual Risk Indicators & Badges (`Loans.html`, `Members.html`):** Add color-coded warning chips for `Under-Secured Loans` (shortfall in guarantor pledges) and `Over-Committed Guarantors`.
  4. **Automatic Pledge Release Lifecycle:** Automatically release pledged allocations back to guarantor free savings when a loan status transitions to `Fully Repaid` or `Closed`.
* **Definition of Done (DoD):**
  - Accurately tracks member guarantee exposure across multi-borrower portfolios.
  - Loan application modal strictly validates that guarantor pledges $\le$ net unencumbered savings.
  - Fully repaid loans immediately liberate pledged amounts without data leakage.

#### 4. `DIV-1: Annual Surplus Distribution & AGM Dividend Yield Simulator`
* **ClickUp Task:** [`123tzfy1ux3`](https://app.clickup.com/t/123tzfy1ux3)
* **Status:** `[BACKLOG / READY FOR SPRINT]`
* **Priority:** `P2 (Medium)`
* **Domain:** Financial Intelligence & Actuarial UX
* **Assigned Pipeline:** `@analyst` (Actuarial Allocation Math) $\to$ `@fixer` (RPCs & Calculations) $\to$ `@designer` (Interactive Simulation UI) $\to$ `@sentinel` (Audit Verification)
* **Actionable Subtask Breakdown:**
  1. **Actuarial Allocation Engine (`reports.service.js` / `personal.service.js`):** Ingest audited Net Profit from Income Statement (`RPT-2`), deduct 20% statutory reserve, and compute member qualifying savings weights.
  2. **Rule 5.2 Dynamic Offset Waterfall:** Automatically compute per-member dividend payouts, prioritizing loan arrears/interest offsets before routing to liquid payout or savings capitalization.
  3. **Interactive "What-If" AGM Planning Simulation Tool (`Home.html` Analytics):** Provide executive sliders for group officials to model dividend yields (e.g. 5%, 8%, 10%) and assess cash flow impact.
  4. **AGM Schedule Export Pack:** Generate printable official AGM dividend approval schedule with BLG letterhead and dual-officer sign-off lines.
* **Definition of Done (DoD):**
  - Allocation math reconciles to 100.00% of distributable surplus pool.
  - Bylaw Rule 5.2 offset logic accurately splits funds between debt offset and savings.
  - Exportable audit schedule matches executive dashboard calculations.

#### 5. `OPS-2: Automated Google Drive Workbook Snapshot & Backup Trigger`
* **ClickUp Task:** [`123tzfy1ux4`](https://app.clickup.com/t/123tzfy1ux4)
* **Status:** `[BACKLOG / READY FOR SPRINT]`
* **Priority:** `P2 (Medium)`
* **Domain:** Reliability, Disaster Recovery & DevOps
* **Assigned Pipeline:** `@fixer` (DriveApp & Triggers) $\to$ `@sentinel` (Permissions & Security) $\to$ `@shipper` (Deployment)
* **Actionable Subtask Breakdown:**
  1. **Scheduled Snapshot Engine (`backup.service.js`):** Time-driven Google Apps Script background trigger running weekly/monthly to clone master Google Sheet into dedicated `Brightlife_Backups` Drive folder.
  2. **Immutable Timestamp & State Hash:** Name backups `BrightLife_Master_Ledger_YYYYMMDD_HHMM` and log SHA-256 state seal in `SHEETS.AUDIT_LOG`.
  3. **Backup Retention & Rotation Policy:** Retain last 12 monthly backups and 4 weekly backups; automatically prune older archives to preserve Drive storage.
  4. **Settings Health Monitor (`Settings.html`):** Display backup health badge, last snapshot timestamp, and manual "Backup Now" button for authorized administrators.
* **Definition of Done (DoD):**
  - Automated trigger clones entire workbook without corrupting formulas or data.
  - Retention manager bounds storage footprint.
  - Settings panel reflects real-time backup health.

#### 6. `LOC-1: Bilingual Interface Localization (English & Kiswahili)`
* **ClickUp Task:** [`123tzfy1ux5`](https://app.clickup.com/t/123tzfy1ux5)
* **Status:** `[BACKLOG / READY FOR SPRINT]`
* **Priority:** `P3 (Polish)`
* **Domain:** Accessibility, Member Inclusion & UI Polish
* **Assigned Pipeline:** `@designer` (Translation Matrix & UI Toggle) $\to$ `@sentinel` (XSS Sanitization) $\to$ `@shipper` (Deployment)
* **Actionable Subtask Breakdown:**
  1. **Client-side i18n Translation Matrix (`i18n.translations.js`):** Establish comprehensive translation dictionary for dashboard labels, menus, modal headers, and status chips (e.g. Akiba, Mikopo, Michango, Wanachama).
  2. **Language Switcher Control (`Index.html`):** Add segmented toggle (`EN` | `SW`) in the top navigation bar and mobile drawer.
  3. **Zero-Reload Dynamic DOM Hydration:** Use `data-i18n` attributes for instantaneous client-side UI translation without full-page reloads.
  4. **Persistent Locale Preference:** Store user language preference in `localStorage` across sessions.
* **Definition of Done (DoD):**
  - Seamless 1-click toggling between English and Kiswahili across all core views.
  - User language preference persists across page reloads.
  - Zero layout displacement or broken styling.

#### 7. `OPS-5: Static Portal Bundle Optimization & Minification Pipeline`
* **ClickUp Task:** [`123tzfy24bv`](https://app.clickup.com/t/123tzfy24bv)
* **Status:** `[BACKLOG]`
* **Priority:** `P2 (Strategic Polish / Future Performance)`
* **Domain:** Reliability, DevOps & Frontend Performance
* **Assigned Pipeline:** `@designer` (Asset Bundling & Minification) $\to$ `@shipper` (Build Automation & Deployment)
* **Context & Motivation:**
  The compiled static portal (`index.html`) currently inlines all 13 view partials and 12 client scripts (~24,000 lines, 1.25 MB uncompressed, ~250 KB Brotli/Gzip) for zero-config GitHub Pages hosting. While over-the-wire compression is great (~250 KB), parsing 24k lines on low-end mobile devices can be optimized further when needed.
* **Scope & Execution Strategy:**
  1. **Phase 1 (Quick Win):** HTML & JS minification in `scripts/build-static-portal.js` using `terser` / `html-minifier`, stripping whitespace and comments (~50% raw size reduction to ~600 KB / ~80 KB gzipped).
  2. **Phase 2 (Asset Separation):** Extracting bundled JavaScript into a standalone `bundle.min.js` alongside `index.html` for independent browser caching across portal updates.
  3. **Phase 3 (Cache Busting):** Content hashing (`bundle.[hash].js`) to prevent stale cached versions during releases.
* **Definition of Done (DoD):**
  - Build script generates optimized bundle without breaking Apps Script template compatibility.
  - Mobile load times and initial JS parse benchmarks improve on low-end devices.
  - All regression test suites (`tests/verify-*.js`) continue to pass 100%.
  - Zero disruption to dual-deployment (Apps Script Web App + GitHub Pages).

---

## 4. Scrum Sprint Dependency Map

```mermaid
graph TD
    subgraph Shipped_Deliverables ["Shipped in Production (v102 - v1.0.1) — 42 Tasks Completed"]
        F1["FIN-1: Decoupled PAR"]
        F2["FIN-2: Net Liquid Cash"]
        F3["FIN-3: Cashflow Period Feeds"]
        H["UI-HDR: Borderless Header & Sub-Nav"]
        V1["VIS-1: Cash Flow Waterfall"]
        V2["VIS-2: Savings vs. Loan Trajectory"]
        C2["COM-2: Monthly Statements & Dividend Projections"]
        V3["VIS-3: SASRA Aging & Provision Matrix"]
        R1["RPT-1: Statement of Financial Position"]
        R2["RPT-2: Statement of Comprehensive Income"]
        R3["RPT-3: Statement of Changes in Equity & Direct Cash Flow"]
        A1["ARC-1: Schema Standard & Reference Constants"]
        A5["ARC-5: 'BL' Entity ID Standardization"]
        A6["ARC-6: Canonical CIC Statement Standardization"]
        M2B["MIG-2: Equity Statement Schema & Dec 2021 Baseline"]
        U2["UI-2: Native Dashboard Loan Application Workflow"]
        G1["GOV-1: Multi-Signature Dual-Officer Loan Approval"]
        C4["COM-4: Statements Dispatch Hub Print/PDF Export"]
        C5["COM-5: True Chronological Member Statement Ledger"]
        C6["COM-6: Official 1/3-Page Member Contribution Slip"]
        R5["RPT-5: Individual Loan Statement & Amortization Schedule"]
        M3["MIG-3: Form Loan Requests Backfill & Form Deprecation"]
        U3["UI-3: Advanced Ledger Multi-Sort & Filter Presets"]
        A2["ARC-2: 3-Tier Investment & Projects Engine"]
        A3["ARC-3: Formula Offload & Summary KPIs"]
        A4["ARC-4: Request-Scoped SheetContext"]
        R4["RPT-4: Official AGM & Bank Audit Pack"]
        C1["COM-1: Automated WhatsApp/Email Receipts"]
        S1["SEC-1: Tamper-Evident Ledger Hashing & Retention"]
        N1["ANA-1: Financial Intelligence & Actuarial UX"]
    end

    subgraph Prioritized_Sprint_Queue ["Prioritized Sprint Queue (ClickUp Synchronized)"]
        U9["UI-9: Client-Side M-Pesa SMS Auto-Fill (P1)"]
        I1["INT-1: Automated M-Pesa C2B SMS Parser (P1)"]
        S2["SEC-2: Guarantor Exposure Risk Matrix (P1)"]
        D1["DIV-1: Annual Surplus & AGM Dividend Simulator (P2)"]
        O2["OPS-2: Drive Workbook Backup Trigger (P2)"]
        L1["LOC-1: Bilingual Interface EN/SW (P3)"]
        O5["OPS-5: Static Bundle Optimization Pipeline (P2)"]
    end

    subgraph Ongoing_Operational_Backfill ["Ongoing Operational Backfill (Standing Ingestion)"]
        M2["MIG-2: Equity Historical Statements Full Ingestion<br>(Awaiting Remaining Statements from Leadership)"]
    end

    A1 --> A2
    A1 --> A3
    A1 & A3 --> A4
    A1 --> A6
    A1 --> M2B
    M2B -.-> M2
    R1 & R2 & A1 & A2 --> R4
    R1 & R2 --> R3
    U2 --> G1
    C4 --> C5
    C1 & C4 --> C6
    U2 & G1 & C4 --> R5
    U2 & G1 --> M3
    R2 --> C2
    C1 --> C2
    A1 --> S1
    R1 & R2 & V2 & V3 --> N1
    C2 --> N1

    C1 --> U9
    U9 -.-> I1
    C1 & A3 --> I1
    U2 & G1 & N1 --> S2
    N1 & R2 & C2 --> D1
    S1 & A1 --> O2
    H & U3 --> L1
    H --> O5
```

---

## 5. Scrum Master Operating Rules
1. **Single Source of Truth:** Any new feature request or bug must be assigned a unique Task ID and recorded in `BACKLOG.md` before implementation begins.
2. **Definition of Done (DoD):** A task is only marked `[DONE]` when:
   - Specialist agent has implemented code.
   - Automated Node syntax and VM tests pass (`15/15 PASS`).
   - `@sentinel` issues `SECURITY_CLEARANCE: PASS`.
   - `@shipper` commits code and deploys to Google Apps Script.
   - Release is recorded in `RELEASES.md` and `SYSTEM_CONTRACT.md`.
3. **Transparency:** Whenever the user asks "what are we working on?" or "what remains?", `@scrum` provides the exact burndown from this ledger.
