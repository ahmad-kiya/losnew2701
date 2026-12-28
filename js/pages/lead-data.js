/* =============================================================================
 * LEAD — shared mock data + lead store (BRD §13 Lead)
 * -----------------------------------------------------------------------------
 * Used by lead-list.html, lead-creation.html and rejected-lead-list.html so the
 * flow works end to end in the prototype: a lead saved on Lead Creation shows
 * in the Lead List, a rejected lead moves to the Rejected Lead List, and a
 * re-initiated lead moves back.
 *
 *   LOS_LEAD.store.all() / active() / rejected() / rejectedOpen() / get(id)
 *   LOS_LEAD.store.save(lead) → lead (new Lead Id when lead.id is empty)
 *   LOS_LEAD.store.reject(ids, reason) / convert(ids) → [{ lead, appId, officer }]
 *   LOS_LEAD.store.byApp(appId) → the converted lead of an application (or null)
 *   LOS_LEAD.store.markReviewed(appId) → clears reviewPending (SF-66): a converted
 *                                 lead opens the read-only customer view from the
 *                                 Inbox until its Submit is pressed once
 *   LOS_LEAD.store.reinitiate(oldId, data) → new lead linked to the rejected one
 *   LOS_LEAD.dedupe({ tin, mobile, email }, excludeId) → match rows
 *   LOS_LEAD.customerSearch({ tin, mobile, email, idType, idNumber }, excludeId)
 *                                 → dedupe rows + core banking accounts, each with a
 *                                 relationship code (Lead Conversion, SF-140)
 *   LOS_LEAD.hardAlert(rows, product) → i18n key of the rule that blocks conversion, or ""
 *   LOS_LEAD.verification(lead) → { mobile, id }: true when the current value was
 *                                 confirmed by OTP (SF-139); a changed value is not
 *   LOS_LEAD.readyToCheck(lead) → mobile and ID verified: Dedupe Check allowed
 *   LOS_LEAD.readyToConvert(lead) → numbers verified and Dedupe Check done (dedupeStamp / dedupeDone)
 *   LOS_LEAD.verifyStamp(lead, "mobile" | "id") → lead.verified with that value added
 *   LOS_LEAD.exposure(row) → facilities for the Exposure popup
 *   LOS_LEAD.isPopulated(lead) → true when the lead was filled by Populate from a
 *                                 dedupe match (existing customer, SF-134)
 *   LOS_LEAD.employmentOf(lead) → { nature, employer, position, doj, empType, income }
 *                                 of an existing customer (from its CIF), or null
 *
 * Populated leads keep populatedFrom ("cif" | "lead"), cif and sourceLead.
 *
 * Leads are kept in sessionStorage ("los.leads"), so every new browser session
 * starts from the seed below. A session holding an older seed (SEED_VERSION)
 * is reseeded, and store.reset() (user menu → Reset demo data) starts over.
 * Master data (branches, products, schemes,
 * dealers …) is English only, like the other masters. Replace all of this
 * with API calls (lead service, LMS customer search, Scheme / Charges masters).
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------------- Masters */
  // Branch Master — active branches only
  var BRANCHES = [
    { code: "1", name: "1-City" },
    { code: "2", name: "2-Mumbai Fort" },
    { code: "3", name: "3-Pune" },
    { code: "4", name: "4-Bengaluru" },
    { code: "5", name: "5-Kolkata" },
    { code: "6", name: "6-Ahmedabad" },
    { code: "7", name: "7-Chennai" },
    { code: "8", name: "8-Jaipur" }
  ];

  // Product → Sub Product → Scheme (Scheme Master: limits, rates, charges)
  //   amount / tenure: [min, max]; rate = fixed %, varRate = variable %
  //   stepAllowed / maxSteps: Step-Up & Step-Down offered, most step changes (SF-101, MFL overlay sample)
  var PRODUCTS = [
    {
      code: "PF", name: "Personal Finance",
      subs: [
        { code: "MVF", name: "Motor Vehicle Finance", schemes: [
          { code: "MV01", name: "Standard Vehicle Loan", amount: [200000, 10000000], tenure: [12, 84], rate: 14, varRate: 14.5 },
          { code: "MV02", name: "Zero-Deposit Vehicle Loan", amount: [200000, 6000000], tenure: [12, 72], rate: 15.5, varRate: 16 }
        ] },
        { code: "HL", name: "Home Loan", schemes: [
          { code: "HL01", name: "Home Loan Standard", amount: [2000000, 60000000], tenure: [60, 360], rate: 8.5, varRate: 9, stepAllowed: true, maxSteps: 3 },
          { code: "HL02", name: "First Home Buyer", amount: [2000000, 32000000], tenure: [60, 360], rate: 7.75, varRate: 8.25, stepAllowed: true, maxSteps: 3 }
        ] },
        { code: "LL", name: "Land Loan", schemes: [
          { code: "LL01", name: "Land Loan", amount: [400000, 20000000], tenure: [12, 240], rate: 18, varRate: 18, stepAllowed: true, maxSteps: 3 }
        ] },
        { code: "UPL", name: "Unsecured Personal Loan", schemes: [
          { code: "UP01", name: "Personal Loan Monthly", amount: [40000, 2000000], tenure: [6, 60], rate: 21, varRate: 21.5 }
        ] }
      ]
    },
    {
      code: "BF", name: "Business Finance",
      subs: [
        { code: "EF", name: "Equipment Finance", schemes: [
          { code: "EF01", name: "Equipment Finance Standard", amount: [400000, 40000000], tenure: [12, 84], rate: 13, varRate: 13.5, stepAllowed: true, maxSteps: 2 }
        ] },
        { code: "MSME", name: "MSME Loan", schemes: [
          { code: "MS01", name: "MSME Growth Loan", amount: [200000, 20000000], tenure: [12, 120], rate: 12, varRate: 12.5, stepAllowed: true, maxSteps: 2 }
        ] },
        { code: "LSD", name: "Land Sub-division", schemes: [
          { code: "LS01", name: "Land Sub-division Loan", amount: [4000000, 120000000], tenure: [24, 180], rate: 11, varRate: 11.5, stepAllowed: true, maxSteps: 2 }
        ] },
        { code: "WC", name: "Unsecured Personal Working Capital", schemes: [
          { code: "WC01", name: "Working Capital Monthly", amount: [200000, 12000000], tenure: [3, 36], rate: 16, varRate: 16.5 }
        ] }
      ]
    }
  ];

  // Charges Master (per product)
  var CHARGES = {
    PF: [{ type: "27 - Insurance Charges", amount: 50000 }, { type: "3 - Document Charges", amount: 240000 }],
    BF: [{ type: "27 - Insurance Charges", amount: 100000 }, { type: "3 - Document Charges", amount: 300000 }, { type: "12 - Processing Fee", amount: 120000 }]
  };

  var DEALERS = ["Arena Motors (Maruti Suzuki)", "Concorde Motors (Tata)", "Toyota Kirloskar Dealer", "Niranjans Autoport", "Motorworld India", "Vision Motors", "Deccan Equipment Ltd", "Hyundai Motor India"];
  var EMPLOYEES = ["Suresh Pillai", "Kavya Raj", "Meera Iyer", "Ravinesh Kumar", "Anjali Verma", "Rohan Joshi", "Priya Lal"];

  // Workflow users and their BRD roles (§7 stage role mapping) — User Master.
  // role → role.* locale keys. tlManager = Verification Checker (§15.9.4).
  // Roles are shown, not enforced (OQ-15).
  // role = main role; extra = further roles the user also holds (SF-52: the Inbox
  // gathers the cases of every role). Demo: Sara Ahmed is also a TL / Manager,
  // John Mathew also a Settlement Officer.
  var USERS = [
    { name: "Suresh Pillai", login: "suresh", role: "lendingOfficer", branch: "1" },
    { name: "Kavya Raj", login: "kavya", role: "lendingOfficer", branch: "2" },
    { name: "Anjali Verma", login: "anjali", role: "lendingOfficer", branch: "5" },
    { name: "Rohan Joshi", login: "rohan", role: "lendingOfficer", branch: "6" },
    { name: "Sara Ahmed", login: "maker", role: "lendingOfficer", extra: ["tlManager"], branch: "1" },
    { name: "Meera Iyer", login: "checker", role: "tlManager", branch: "3" },
    { name: "Lata Rao", login: "lata", role: "tlManager", branch: "1" },
    { name: "John Mathew", login: "credit", role: "creditManager", extra: ["settlementOfficer"], branch: "1" },
    { name: "Priya Lal", login: "priya", role: "settlementOfficer", branch: "4" },
    { name: "Ravinesh Kumar", login: "ravinesh", role: "financeOfficer", branch: "2" }
  ];
  function rolesOf(u) { return u ? [u.role].concat(u.extra || []) : []; }
  function usersByRole(role) { return USERS.filter(function (u) { return rolesOf(u).indexOf(role) > -1; }); }
  /** Every role held by the named user (User Master); [] for an unknown user */
  function userRoles(name) { return rolesOf(USERS.filter(function (u) { return u.name === name; })[0]); }
  var CAMPAIGNS = ["Zero-Deposit", "No Campaign"];
  // Company Type / Business Type masters (Corporate and Group leads)
  var COMPANY_TYPES = [
    { code: "soleTrader", name: "Sole Trader / Individual" },
    { code: "partnership", name: "Partnership / Firm" },
    { code: "privateShares", name: "Private Company Limited by Shares" },
    { code: "publicShares", name: "Public Company Limited by Shares" },
    { code: "guarantee", name: "Company Limited by Guarantee (Non-profit)" },
    { code: "foreign", name: "Foreign Company (Branch Office)" },
    { code: "coop", name: "Co-operative Society" }
  ];
  var BUSINESS_TYPES = [
    { code: "soleProp", name: "Sole Proprietorship" },
    { code: "partnership", name: "Partnership" },
    { code: "privateLtd", name: "Private Limited Company" },
    { code: "publicLtd", name: "Public Limited Company" }
  ];

  var COLD_DAYS = 30;        // configured inactivity period for cold leads

  // Lead Creation: Required Amount currency (demo region-pack list; first = default)
  // and Tenure unit. Scheme limits and the stored lead.tenure stay in months; a
  // day count uses a 30-day month.
  var CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];
  // Mobile country codes (demo region pack, first = default; same list as Lead Creation)
  var PHONE_CODES = ["+91", "+971", "+65", "+44", "+1", "+61", "+94"];
  // Coded lists (descriptions: lead.title.* / lead.gender.* keys)
  var TITLES = ["mr", "mrs", "ms", "miss"];
  var GENDERS = ["male", "female", "unknown"];
  var TENURE_UNITS = { days: 1 / 30, months: 1, years: 12 };
  function tenureMonths(value, unit) {
    var n = Number(value);
    return n > 0 ? n * (TENURE_UNITS[unit] || 1) : 0;
  }
  var STORE_KEY = "los.leads";
  // Bump when SEED changes: sessions holding an older copy are reseeded
  var SEED_VERSION = "2026-12-28-dedupe-check";
  var VERSION_KEY = "los.leads.version";

  /* ---------------------------------------------------------- Seed leads */
  // status: active | rejected | converted (converted = application stage)
  function ind(o) { return Object.assign({ category: "individual", appType: "new", customerType: "main", nationality: "indRes", mobileCc: "+91", altCc: "+91", status: "active", createdBy: "Suresh Pillai" }, o); }
  function corp(o) { return Object.assign({ category: "corporate", appType: "new", customerType: "main", mobileCc: "+91", altCc: "+91", status: "active", createdBy: "Suresh Pillai" }, o); }

  var SEED = [
    ind({ id: 299, branch: "1", idType: "PAN", idNumber: "ZUMPZ7510J", mobile: "9877458123", email: "madhuri@gmail.com", product: "PF", subProduct: "LL", scheme: "LL01", amount: 4000000, tenure: 12, source: "direct", nearestBranch: "1", leadType: "hot",
      title: "ms", surname: "Patil", firstName: "Madhuri", gender: "female", dob: "1991-04-12", tin: "ZUMPZ7510J", risk: "low", riskReason: "Salaried, stable income", createdOn: "2026-11-18", lastActivity: "2026-11-18",
      populatedFrom: "cif", cif: "40219" }),
    ind({ id: 271, branch: "1", idType: "PASSPORT", idNumber: "958625", mobile: "9877458103", email: "rasanjali.s@yahoo.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 1800000, tenure: 48, source: "dealer", dealer: "Arena Motors (Maruti Suzuki)", nearestBranch: "2", leadType: "warm",
      title: "mrs", surname: "Saxena", firstName: "Rashmi", gender: "female", dob: "1987-09-03", risk: "medium", riskReason: "Self-employed", createdOn: "2026-11-18", lastActivity: "2026-11-19" }),
    ind({ id: 246, branch: "3", idType: "PAN", idNumber: "JNJPX7856Y", mobile: "9877458128", email: "tanvi@outlook.com", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 600000, tenure: 24, source: "referral", referralBy: "employee", employee: "Kavya Raj", nearestBranch: "3", leadType: "hot",
      title: "miss", surname: "Rajan", firstName: "Tanvi", gender: "female", dob: "1996-01-22", tin: "JNJPX7856Y", risk: "low", riskReason: "Existing depositor", createdOn: "2026-11-17", lastActivity: "2026-11-19" }),
    ind({ id: 166, branch: "4", idType: "DL", idNumber: "KA0520130061523", mobile: "9877458923", email: "munasingha@gmail.com", product: "PF", subProduct: "HL", scheme: "HL02", amount: 12800000, tenure: 240, source: "campaign", campaign: "Zero-Deposit", nearestBranch: "4", leadType: "warm",
      title: "mr", surname: "Menon", firstName: "Chetan", gender: "male", dob: "1983-06-30", risk: "low", riskReason: "Government employee", createdOn: "2026-11-16", lastActivity: "2026-11-16" }),
    ind({ id: 127, branch: "2", idType: "PAN", idNumber: "KEJPY3340K", mobile: "9877488123", email: "fawas.m@gmail.com", product: "BF", subProduct: "MSME", scheme: "MS01", amount: 3200000, tenure: 60, source: "direct", nearestBranch: "2", leadType: "hot",
      title: "mr", surname: "Mohamed", firstName: "Fawas", gender: "male", dob: "1979-11-08", tin: "KEJPY3340K", risk: "medium", riskReason: "New business", createdOn: "2026-11-15", lastActivity: "2026-11-18" }),
    ind({ id: 51, branch: "1", idType: "VOTER", idNumber: "184612", mobile: "9877458122", email: "damayanthi@gmail.com", product: "PF", subProduct: "MVF", scheme: "MV02", amount: 1520000, tenure: 60, source: "onlineChannel", nearestBranch: "1", leadType: "warm",
      title: "mrs", surname: "Fernandes", firstName: "Damini", gender: "female", dob: "1975-02-17", risk: "low", riskReason: "Online application", createdBy: "Online Relationship", online: true, createdOn: "2026-11-14", lastActivity: "2026-11-14" }),
    ind({ id: 312, branch: "5", idType: "PAN", idNumber: "AAVPT1203L", mobile: "9879921457", email: "anita.vyas@gmail.com", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 320000, tenure: 18, source: "socialMedia", nearestBranch: "5", leadType: "cold",
      title: "ms", surname: "Vyas", firstName: "Anita", gender: "female", dob: "1999-07-05", tin: "AAVPT1203L", risk: "medium", riskReason: "Thin credit file", createdBy: "Online Relationship", online: true, createdOn: "2026-11-12", lastActivity: "2026-11-12" }),
    corp({ id: 305, branch: "3", idType: "CIN", idNumber: "U51909MH2019PTC004471", mobile: "9876651200", email: "accounts@pacificagro.co.in", product: "BF", subProduct: "EF", scheme: "EF01", amount: 16800000, tenure: 60, source: "dealer", dealer: "Deccan Equipment Ltd", nearestBranch: "3", leadType: "hot",
      companyType: "privateShares", businessType: "privateLtd", companyName: "Deccan Agro Traders Pvt Ltd", regDate: "2019-03-14", regCountry: "India", regNo: "U51909MH2019PTC004471", tin: "WHDCG2345D", risk: "medium", riskReason: "Seasonal cash flow", createdOn: "2026-11-19", lastActivity: "2026-11-19" }),
    // Cold lead inactive beyond COLD_DAYS → auto-closed into the Rejected Lead List on load
    ind({ id: 98, branch: "6", idType: "PAN", idNumber: "AJEPD5871L", mobile: "9877310045", email: "rohan.t@gmail.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 1200000, tenure: 36, source: "direct", nearestBranch: "6", leadType: "cold",
      title: "mr", surname: "Thakur", firstName: "Rohan", gender: "male", dob: "1990-10-10", tin: "AJEPD5871L", risk: "low", riskReason: "Salaried", createdOn: "2026-09-02", lastActivity: "2026-09-10" }),
    // Rejected
    ind({ id: 158, status: "rejected", branch: "1", idType: "PAN", idNumber: "EGPPD2351A", mobile: "9877451188", email: "sameera@gmail.com", product: "PF", subProduct: "LL", scheme: "LL01", amount: 2400000, tenure: 36, source: "direct", nearestBranch: "1", leadType: "warm",
      title: "ms", surname: "Jain", firstName: "Sameera", gender: "female", dob: "1985-12-01", tin: "EGPPD2351A", risk: "high", riskReason: "Irregular income", createdOn: "2026-10-18", lastActivity: "2026-10-20", rejectedOn: "2026-10-20", rejectReason: "Not eligible – income criteria" }),
    ind({ id: 134, status: "rejected", branch: "1", idType: "PAN", idNumber: "WAPPK9216R", mobile: "9836900432", email: "amjad@gmail.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 2080000, tenure: 60, source: "dealer", dealer: "Concorde Motors (Tata)", nearestBranch: "1", leadType: "warm",
      title: "mr", surname: "Al Nagrash", firstName: "Amjad Ali Mohammad", gender: "male", dob: "1982-05-19", tin: "WAPPK9216R", risk: "medium", riskReason: "High existing obligations", createdOn: "2026-10-02", lastActivity: "2026-10-05", rejectedOn: "2026-10-05", rejectReason: "Customer not interested" }),
    // Rejected by the demo maker login (Sara Ahmed), so "My Applications" on the dashboard has denied values
    ind({ id: 214, status: "rejected", createdBy: "Sara Ahmed", branch: "1", idType: "PAN", idNumber: "GHLPA8203Y", mobile: "9877720418", email: "sneha.k@gmail.com", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 1800000, tenure: 48, source: "direct", nearestBranch: "1", leadType: "warm",
      title: "ms", surname: "Kulkarni", firstName: "Sneha", gender: "female", dob: "1988-04-22", tin: "GHLPA8203Y", risk: "high", riskReason: "Existing arrears", createdOn: "2026-11-24", lastActivity: "2026-11-27", rejectedOn: "2026-11-27", rejectReason: "Not eligible – adverse credit history" }),
    ind({ id: 221, status: "rejected", createdBy: "Sara Ahmed", branch: "1", idType: "PAN", idNumber: "TXVPS0917M", mobile: "9879034471", email: "r.prasad@outlook.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 1400000, tenure: 60, source: "dealer", dealer: "Concorde Motors (Tata)", nearestBranch: "1", leadType: "warm",
      title: "mr", surname: "Prasad", firstName: "Rohit", gender: "male", dob: "1992-09-08", tin: "TXVPS0917M", risk: "medium", riskReason: "Short employment history", createdOn: "2026-12-01", lastActivity: "2026-12-03", rejectedOn: "2026-12-03", rejectReason: "Customer not interested" }),
    // Converted (application stage) — shown in the Inbox (js/pages/app-data.js).
    //   stage: Preliminary | Verification | Credit Assessment | Offering | Pre-Disbursement | Disbursement
    //   officer = Lending Officer who converted the lead; allocatedTo = current task owner
    //   priority: high | medium | low (Inbox, SF-63; none = medium, OQ-77)
    //   stageHoursAgo / createdDaysAgo are resolved against "now" when the store is
    //   seeded (→ stageStartedAt / createdOn), so TAT figures stay realistic.
    //   activity = index of the processing stage within the stage; stageProgress 0–1
    ind({ id: 145, status: "converted", appId: "11201", priority: "high", stage: "Offering", activity: 1, stageProgress: .5, officer: "Kavya Raj", allocatedTo: "Sara Ahmed", stageHoursAgo: 20, deposit: 1800000,
      branch: "1", idType: "PAN", idNumber: "HGHPU4942M", mobile: "9866900330", email: "amjad1123@gmail.com", product: "PF", subProduct: "HL", scheme: "HL01", amount: 18000000, tenure: 300, source: "direct", nearestBranch: "1", leadType: "hot",
      title: "mr", surname: "Ali", firstName: "Amjad", gender: "male", dob: "1980-03-02", tin: "HGHPU4942M", risk: "low", riskReason: "Salaried", createdOn: "2026-09-21", lastActivity: "2026-10-01" }),
    ind({ id: 186, status: "converted", appId: "11281", priority: "medium", stage: "Preliminary", stageProgress: .6, officer: "Sara Ahmed", allocatedTo: "Sara Ahmed", stageHoursAgo: 30, createdDaysAgo: 3, deposit: 2480000,
      branch: "2", idType: "PAN", idNumber: "VHVPC4518L", mobile: "9879876543", email: "priya.nair@gmail.com", product: "PF", subProduct: "HL", scheme: "HL01", amount: 24800000, tenure: 240, source: "direct", nearestBranch: "2", leadType: "hot",
      title: "mrs", surname: "Nair", firstName: "Priya", gender: "female", dob: "1990-05-14", tin: "VHVPC4518L", risk: "low", riskReason: "Salaried, joint income", lastActivity: "2026-11-20" }),
    corp({ id: 233, status: "converted", appId: "11264", priority: "high", stage: "Credit Assessment", activity: 1, stageProgress: .4, officer: "Anjali Verma", allocatedTo: "John Mathew", stageHoursAgo: 80, createdDaysAgo: 12,
      branch: "3", idType: "CIN", idNumber: "U51909MH2014PTC002210", mobile: "9876672310", email: "finance@coralcoast.co.in", product: "BF", subProduct: "EF", scheme: "EF01", amount: 27200000, tenure: 60, source: "dealer", dealer: "Deccan Equipment Ltd", nearestBranch: "3", leadType: "hot",
      companyType: "privateShares", businessType: "privateLtd", companyName: "Coromandel Logistics Pvt Ltd", regDate: "2014-07-22", regCountry: "India", regNo: "U51909MH2014PTC002210", tin: "SMYCJ8811X", risk: "medium", riskReason: "Fleet expansion", lastActivity: "2026-11-19" }),
    ind({ id: 205, status: "converted", appId: "11257", priority: "medium", appType: "topUp", stage: "Verification", activity: 1, stageProgress: .5, officer: "Kavya Raj", allocatedTo: "Meera Iyer", stageHoursAgo: 10, createdDaysAgo: 5,
      // At the Verification Checker step: the Maker (Lending Officer) handed it over 4 hours ago (SF-16)
      seedHistory: [{ stage: 1, startHoursAgo: 10, endHoursAgo: 4, by: "Kavya Raj", action: "handover", checker: "Meera Iyer" }],
      branch: "1", idType: "PAN", idNumber: "DEKPP1078G", mobile: "9836607942", email: "amj11223@gmail.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 1000000, tenure: 36, source: "direct", nearestBranch: "1", leadType: "warm",
      title: "mr", surname: "Abdulrahman", firstName: "Amjad Mahmood Ali", gender: "male", dob: "1978-08-14", tin: "DEKPP1078G", risk: "low", riskReason: "Existing customer – good repayment", lastActivity: "2026-11-21" }),
    ind({ id: 190, status: "converted", appId: "11249", priority: "high", stage: "Preliminary", returnedFrom: "Verification", returnReason: "Payslips for the last 3 months are missing", stageProgress: .8, officer: "Suresh Pillai", allocatedTo: "Suresh Pillai", stageHoursAgo: 52, createdDaysAgo: 8,
      branch: "7", idType: "PAN", idNumber: "MNFPR8842B", mobile: "9878834120", email: "lalitha.naidu@gmail.com", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 720000, tenure: 36, source: "referral", referralBy: "employee", employee: "Meera Iyer", nearestBranch: "7", leadType: "warm",
      title: "ms", surname: "Naidu", firstName: "Lalitha", gender: "female", dob: "1994-02-09", tin: "MNFPR8842B", risk: "medium", riskReason: "Short employment history", lastActivity: "2026-11-20" }),
    ind({ id: 177, status: "converted", appId: "11238", priority: "low", appType: "tranche", stage: "Pre-Disbursement", returnedFrom: "Disbursement", returnReason: "Beneficiary account name does not match the vendor invoice", activity: 1, stageProgress: .5, officer: "Rohan Joshi", allocatedTo: "Priya Lal", stageHoursAgo: 6, createdDaysAgo: 16, deposit: 1200000,
      branch: "4", idType: "PAN", idNumber: "LKVPE1190S", mobile: "9879271554", email: "vijay.chand@outlook.com", product: "PF", subProduct: "LL", scheme: "LL01", amount: 6000000, tenure: 120, source: "direct", nearestBranch: "4", leadType: "hot",
      title: "mr", surname: "Chand", firstName: "Vijay", gender: "male", dob: "1977-12-03", tin: "LKVPE1190S", risk: "low", riskReason: "Land development in stages", lastActivity: "2026-11-22" }),
    ind({ id: 169, status: "converted", appId: "11226", priority: "medium", stage: "Disbursement", activity: 1, stageProgress: .6, officer: "Kavya Raj", allocatedTo: "Ravinesh Kumar", stageHoursAgo: 30, createdDaysAgo: 20, deposit: 320000,
      branch: "2", idType: "PASSPORT", idNumber: "N0417733", mobile: "9877041188", email: "m.rafiq@gmail.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 2080000, tenure: 60, source: "dealer", dealer: "Toyota Kirloskar Dealer", nearestBranch: "2", leadType: "hot",
      title: "mr", surname: "Rafiq", firstName: "Mohammed", gender: "male", dob: "1985-07-21", tin: "XRKPT0987B", risk: "low", riskReason: "Government employee", lastActivity: "2026-11-22" }),
    corp({ id: 151, status: "converted", appId: "11219", priority: "low", appType: "creditReview", stage: "Credit Assessment", returnedFrom: "Offering", returnReason: "Updated management accounts needed before the offer", activity: 0, stageProgress: .2, officer: "Rohan Joshi", allocatedTo: "John Mathew", stageHoursAgo: 12, createdDaysAgo: 9,
      branch: "5", idType: "CIN", idNumber: "U51909MH2008PTC000912", mobile: "9878812004", email: "accounts@bulahardware.co.in", product: "BF", subProduct: "WC", scheme: "WC01", amount: 4800000, tenure: 24, source: "direct", nearestBranch: "5", leadType: "warm",
      companyType: "privateShares", businessType: "privateLtd", companyName: "Bharat Hardware Ltd", regDate: "2008-03-11", regCountry: "India", regNo: "U51909MH2008PTC000912", tin: "CPRCP4567Y", risk: "low", riskReason: "Annual limit review", lastActivity: "2026-11-21" }),
    // Lead Conversion demo: the LOS record of CIF 00125 (other product category, so it does not block)
    ind({ id: 163, status: "converted", appId: "11207", priority: "low", stage: "Verification", activity: 0, stageProgress: .3, officer: "Kavya Raj", allocatedTo: "Kavya Raj", stageHoursAgo: 4, createdDaysAgo: 6,
      branch: "2", idType: "AADHAAR", idNumber: "444433332222", mobile: "3432435345", email: "richard@example.com", product: "BF", subProduct: "MSME", scheme: "MS01", amount: 1500000, tenure: 36, source: "direct", nearestBranch: "2", leadType: "warm",
      title: "mr", surname: "Miles", firstName: "Richard", gender: "male", dob: "1988-06-17", tin: "BKQPM4821R", risk: "low", riskReason: "Existing customer – good repayment", populatedFrom: "cif", cif: "00125", lastActivity: "2026-12-24" }),
    // Declined at Credit Assessment by the Credit Manager (closed; not in the Inbox).
    //   closedHoursAgo is resolved against "now" when the store is seeded (→ closedOn)
    ind({ id: 262, status: "converted", appId: "11273", priority: "medium", stage: "Credit Assessment", activity: 1, stageProgress: .6, officer: "Suresh Pillai", allocatedTo: "John Mathew", stageHoursAgo: 40, createdDaysAgo: 10, deposit: 360000,
      closed: "declined", closedHoursAgo: 6, closeReason: "Debt service ratio above policy limit",
      seedHistory: [{ stage: 2, startHoursAgo: 40, endHoursAgo: 6, by: "John Mathew", action: "decline", reason: "Debt service ratio above policy limit" }],
      branch: "1", idType: "PAN", idNumber: "KJZPM1045H", mobile: "9878820317", email: "t.rawat@gmail.com", product: "PF", subProduct: "MVF", scheme: "MV01", amount: 3400000, tenure: 60, source: "direct", nearestBranch: "1", leadType: "hot",
      title: "mr", surname: "Rawat", firstName: "Tarun", gender: "male", dob: "1983-01-17", tin: "KJZPM1045H", risk: "medium", riskReason: "High existing obligations", lastActivity: "2026-12-08" })
  ];

  // LMS customers (CIF level) — returned by the dedupe search
  //   employment: the customer's employment as held in the customer master
  //   (codes as on Employment Details; income monthly) — shown read-only on
  //   Lead Basic Info for a populated lead
  var CIFS = [
    { cif: "31824", name: "AMJAD MAHMOOD ALI ABDULRAHMAN", idType: "PAN", idNumber: "DEKPP1078G", mobileCc: "+91", mobile: "9836607942", email: "amj11223@gmail.com", status: "Active", branch: "1",
      fill: { title: "mr", surname: "Abdulrahman", firstName: "Amjad Mahmood Ali", gender: "male", dob: "1978-08-14", tin: "DEKPP1078G", risk: "low", riskReason: "Existing customer – good repayment", docs: 4 },
      employment: { nature: "salaried", employer: "Reserve Bank of India", position: "Deputy Manager", doj: "2010-07-01", empType: "permanent", income: 145000 } },
    { cif: "61037", name: "AMJAD PULIYALI", idType: "PAN", idNumber: "PSFPY8237Z", mobileCc: "+91", mobile: "", email: "aj123@gmail.com", status: "Active", branch: "1",
      fill: { title: "mr", surname: "Puliyali", firstName: "Amjad", gender: "male", dob: "1986-02-25", tin: "PSFPY8237Z", risk: "low", riskReason: "Existing customer", docs: 2 },
      employment: { nature: "salaried", employer: "Infosys Limited", position: "Senior Engineer", doj: "2015-03-16", empType: "permanent", income: 120000 } },
    { cif: "78333", name: "MARC TAYLOR", idType: "PAN", idNumber: "AUKPT9001R", mobileCc: "+91", mobile: "2424376078", email: "marc.taylor@gmail.com", status: "Blacklisted", branch: "2",
      fill: { title: "mr", surname: "Taylor", firstName: "Marc", gender: "male", dob: "1974-01-09", tin: "AUKPT9001R", risk: "high", riskReason: "Blacklisted in LMS", docs: 1 },
      employment: { nature: "selfEmployed", employer: "", position: "Proprietor", doj: "2012-01-01", empType: "", income: 90000 } },
    { cif: "40219", name: "MADHURI PATIL", idType: "PAN", idNumber: "ZUMPZ7510J", mobileCc: "+91", mobile: "9877458123", email: "madhuri@gmail.com", status: "Active", branch: "1",
      fill: { title: "ms", surname: "Patil", firstName: "Madhuri", gender: "female", dob: "1991-04-12", tin: "ZUMPZ7510J", risk: "low", riskReason: "Existing customer", docs: 3 },
      employment: { nature: "salaried", employer: "Tata Consultancy Services", position: "Business Analyst", doj: "2016-08-01", empType: "permanent", income: 95000 } },
    // Parties on seeded applications who already bank with MFL (Group Exposure / Link Analysis)
    { cif: "52207", name: "ARUN NAIR", idType: "PAN", idNumber: "WHVPC4519L", mobileCc: "+91", mobile: "9879876544", email: "arun.nair@gmail.com", status: "Active", branch: "2",
      fill: { title: "mr", surname: "Nair", firstName: "Arun", gender: "male", dob: "1987-11-02", tin: "WHVPC4519L", risk: "low", riskReason: "Existing customer", docs: 3 },
      employment: { nature: "salaried", employer: "Air India", position: "Flight Operations Officer", doj: "2013-11-04", empType: "permanent", income: 110000 } },
    { cif: "44890", name: "HASSAN ALI", idType: "PAN", idNumber: "FCHPE4911C", mobileCc: "+91", mobile: "9866900331", email: "hassan.ali@gmail.com", status: "Active", branch: "1",
      fill: { title: "mr", surname: "Ali", firstName: "Hassan", gender: "male", dob: "1956-09-30", tin: "FCHPE4911C", risk: "medium", riskReason: "Retired, pension income", docs: 2 },
      employment: { nature: "retired", employer: "", position: "", doj: "", empType: "", income: 48000 } },
    // Lead Conversion demo: found in LMS and core banking by mobile, email or Aadhaar
    { cif: "00125", name: "RICHARD MILES", idType: "AADHAAR", idNumber: "444433332222", mobileCc: "+91", mobile: "3432435345", email: "richard@example.com", status: "Active", branch: "2",
      fill: { title: "mr", surname: "Miles", firstName: "Richard", gender: "male", dob: "1988-06-17", tin: "BKQPM4821R", risk: "low", riskReason: "Existing customer – good repayment", docs: 3 },
      employment: { nature: "salaried", employer: "Larsen & Toubro", position: "Project Manager", doj: "2014-02-10", empType: "permanent", income: 135000 } }
  ];

  // Core banking accounts by CIF (Lead Conversion → Customer Search Results)
  //   type: savings | current
  var ACCOUNTS = [
    { cif: "00125", type: "savings" },
    { cif: "31824", type: "savings" },
    { cif: "40219", type: "savings" },
    { cif: "61037", type: "current" }
  ];

  // Facilities per CIF (Customer 360 / Exposure popup)
  //   status: disbursed | closed | inProcess | rejected
  //   opened, tenure (months), instalment (monthly), closing: loan details
  //   loaded on the Debt screen (LOS_DEBT.fromLms, SF-44)
  var EXPOSURE = {
    "31824": [
      { ref: "LN-2022-004812", product: "Personal Finance", subProduct: "Motor Vehicle Finance", sanctioned: 2600000, disbursed: 2600000, outstanding: 858030, overdue: 0, status: "disbursed", stage: "Active", opened: "2022-03-14", tenure: 60, instalment: 53700 },
      { ref: "LN-2019-001377", product: "Personal Finance", subProduct: "Unsecured Personal Loan", sanctioned: 480000, disbursed: 480000, outstanding: 0, overdue: 0, status: "closed", stage: "Closed", opened: "2019-05-02", tenure: 36, instalment: 15944, closing: "2022-05-02" },
      { ref: "APP-10988", product: "Business Finance", subProduct: "MSME Loan", sanctioned: 3600000, disbursed: 0, outstanding: 0, overdue: 0, status: "inProcess", stage: "Credit Appraisal" }
    ],
    "61037": [
      { ref: "LN-2023-007754", product: "Personal Finance", subProduct: "Home Loan", sanctioned: 15200000, disbursed: 15200000, outstanding: 13648336, overdue: 114420, status: "disbursed", stage: "Active", opened: "2023-06-20", tenure: 300, instalment: 114420 }
    ],
    "78333": [
      { ref: "LN-2018-000921", product: "Personal Finance", subProduct: "Unsecured Personal Loan", sanctioned: 800000, disbursed: 800000, outstanding: 592800, overdue: 384400, status: "disbursed", stage: "Written Off", opened: "2018-02-11", tenure: 48, instalment: 21808 },
      { ref: "APP-09812", product: "Personal Finance", subProduct: "Motor Vehicle Finance", sanctioned: 1800000, disbursed: 0, outstanding: 0, overdue: 0, status: "rejected", stage: "Declined" }
    ],
    "40219": [
      { ref: "LN-2021-003390", product: "Personal Finance", subProduct: "Unsecured Personal Loan", sanctioned: 720000, disbursed: 720000, outstanding: 0, overdue: 0, status: "closed", stage: "Closed", opened: "2021-01-18", tenure: 36, instalment: 23920, closing: "2024-01-18" }
    ],
    "52207": [
      { ref: "LN-2024-006115", product: "Personal Finance", subProduct: "Motor Vehicle Finance", sanctioned: 1520000, disbursed: 1520000, outstanding: 913624, overdue: 0, status: "disbursed", stage: "Active", opened: "2024-04-08", tenure: 60, instalment: 32496 }
    ],
    "00125": [
      { ref: "LN-2024-007216", product: "Personal Finance", subProduct: "Motor Vehicle Finance", sanctioned: 900000, disbursed: 900000, outstanding: 412350, overdue: 0, status: "disbursed", stage: "Active", opened: "2024-05-15", tenure: 48, instalment: 24594, closing: "2028-05-15" }
    ],
    "44890": [
      { ref: "LN-2015-000482", product: "Personal Finance", subProduct: "Home Loan", sanctioned: 10000000, disbursed: 10000000, outstanding: 0, overdue: 0, status: "closed", stage: "Closed", opened: "2015-09-01", tenure: 120, instalment: 118000, closing: "2025-09-01" },
      { ref: "LN-2023-008830", product: "Personal Finance", subProduct: "Unsecured Personal Loan", sanctioned: 600000, disbursed: 600000, outstanding: 244814, overdue: 16400, status: "disbursed", stage: "Active", opened: "2023-10-05", tenure: 36, instalment: 20048 }
    ]
  };

  /* ------------------------------------------------------------- Helpers */
  function isoDate(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function today() { return isoDate(new Date()); }

  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }

  function find(list, code) { return list.filter(function (x) { return x.code === code; })[0]; }
  function product(code) { return find(PRODUCTS, code); }
  function subProduct(pCode, sCode) { var p = product(pCode); return p ? find(p.subs, sCode) : null; }
  function scheme(pCode, sCode, schCode) { var s = subProduct(pCode, sCode); return s ? find(s.schemes, schCode) : null; }
  function branchName(code) { var b = find(BRANCHES, code); return b ? b.name : ""; }

  function leadName(l) {
    return l.category === "individual" ? [l.firstName, l.middleName, l.surname].filter(Boolean).join(" ") : (l.companyName || "");
  }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  // ID compare key: capitals and digits (India PAN has letters)
  function idKey(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function taxCode() { return (window.LOS_REGION && window.LOS_REGION.pack().taxId.code) || "PAN"; }
  function leadTin(l) { return l.idType === taxCode() ? idKey(l.idNumber) : idKey(l.tin); }

  /* --------------------------------------------------------------- Store */
  function read() {
    var rows = null;
    try {
      if (window.sessionStorage.getItem(VERSION_KEY) === SEED_VERSION) rows = JSON.parse(window.sessionStorage.getItem(STORE_KEY) || "null");
    } catch (e) { /* corrupt → reseed */ }
    if (!Array.isArray(rows)) rows = seedRows();
    return autoCloseCold(rows);
  }

  // Copy of the seed with relative times resolved against "now"
  function seedRows() {
    var now = Date.now();
    return JSON.parse(JSON.stringify(SEED)).map(function (l) {
      if (l.stageHoursAgo !== undefined) { l.stageStartedAt = new Date(now - l.stageHoursAgo * 36e5).toISOString(); delete l.stageHoursAgo; }
      if (l.createdDaysAgo !== undefined) { l.createdOn = isoDate(new Date(now - l.createdDaysAgo * 864e5)); delete l.createdDaysAgo; }
      if (l.closedHoursAgo !== undefined) { l.closedOn = new Date(now - l.closedHoursAgo * 36e5).toISOString(); delete l.closedHoursAgo; }
      if (l.seedHistory) {
        // Stage history entries with relative times → lead.history (js/pages/app-data.js)
        l.history = l.seedHistory.map(function (h) {
          var e = Object.assign({}, h, { start: new Date(now - h.startHoursAgo * 36e5).toISOString(), end: new Date(now - h.endHoursAgo * 36e5).toISOString() });
          delete e.startHoursAgo; delete e.endHoursAgo;
          return e;
        });
        delete l.seedHistory;
      }
      return l;
    });
  }

  function write(rows) {
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify(rows));
      window.sessionStorage.setItem(VERSION_KEY, SEED_VERSION);
    } catch (e) { /* private mode */ }
  }

  // Cold leads inactive beyond the configured period leave the active list
  // and are auto-rejected (they then show in the Rejected Lead List)
  function autoCloseCold(rows) {
    var now = today(), changed = false;
    rows.forEach(function (l) {
      if (l.status === "active" && l.leadType === "cold" && daysBetween(l.lastActivity || l.createdOn, now) > COLD_DAYS) {
        l.status = "rejected";
        l.autoClosed = true;
        l.rejectedOn = now;
        l.rejectReason = "Auto-closed: cold lead inactive for more than " + COLD_DAYS + " days";
        changed = true;
      }
    });
    var stale = true;
    try { stale = window.sessionStorage.getItem(VERSION_KEY) !== SEED_VERSION; } catch (e) { /* ignore */ }
    if (changed || stale) write(rows);
    return rows;
  }

  var store = {
    all: function () { return read(); },
    active: function () { return read().filter(function (l) { return l.status === "active"; }); },
    // All rejected leads (reports count these, including re-initiated ones)
    rejected: function () { return read().filter(function (l) { return l.status === "rejected"; }); },
    // Rejected Lead List: rejected leads not yet re-initiated
    rejectedOpen: function () { return read().filter(function (l) { return l.status === "rejected" && !l.reinitTo; }); },
    get: function (id) { return read().filter(function (l) { return String(l.id) === String(id); })[0] || null; },
    byApp: function (appId) {
      return read().filter(function (l) { return l.status === "converted" && String(l.appId) === String(appId); })[0] || null;
    },
    markReviewed: function (appId) {
      var rows = read(), hit = null;
      rows.forEach(function (l) { if (l.status === "converted" && String(l.appId) === String(appId)) { l.reviewPending = false; hit = l; } });
      if (hit) write(rows);
      return hit;
    },

    /** Demo: drop every change made in this browser session and start again from the seed */
    reset: function () {
      try {
        window.sessionStorage.removeItem(STORE_KEY);
        window.sessionStorage.removeItem(VERSION_KEY);
        window.sessionStorage.removeItem("los.currentApp");
        window.sessionStorage.removeItem("los.income");   // Employment / Income (income-data.js)
        window.sessionStorage.removeItem("los.ids");      // Identification (id-data.js)
        window.sessionStorage.removeItem("los.progress"); // Completed sections (section-progress.js)
        window.sessionStorage.removeItem("los.drafts");   // Section drafts (section-progress.js)
        window.sessionStorage.removeItem("los.addresses"); // Address & contact (address-data.js)
        window.sessionStorage.removeItem("los.debt");      // Existing loans (debt-data.js)
        window.sessionStorage.removeItem("los.extra");     // Repayment, Additional Info, References (extra-data.js)
        window.sessionStorage.removeItem("los.assets");    // Asset Details (asset-data.js)
        window.sessionStorage.removeItem("los.followup");  // Follow Up (followup-data.js)
        window.sessionStorage.removeItem("los.docs");      // Documentation (doc-data.js)
        window.sessionStorage.removeItem("los.loan");      // Loan Details (loan-data.js)
        window.sessionStorage.removeItem("los.insurance"); // Insurance (insurance-data.js)
        ["los.bureau", "los.afford", "los.score", "los.policy"].forEach(function (k) { window.sessionStorage.removeItem(k); }); // Policy Review
        window.sessionStorage.removeItem("los.charges");   // Charges (charges-data.js)
      } catch (e) { /* ignore */ }
    },

    /** Create (no id) or update a lead; returns the stored lead */
    save: function (lead) {
      var rows = read(), now = today();
      lead.lastActivity = now;
      if (!lead.id) {
        lead.id = rows.reduce(function (m, l) { return Math.max(m, l.id); }, 0) + 1;
        lead.createdOn = now;
        lead.status = "active";
        rows.push(lead);
      } else {
        rows = rows.map(function (l) { return l.id === lead.id ? Object.assign({}, l, lead) : l; });
      }
      write(rows);
      return store.get(lead.id);
    },

    reject: function (ids, reason) {
      var rows = read(), now = today();
      rows.forEach(function (l) {
        if (ids.indexOf(l.id) > -1) { l.status = "rejected"; l.autoClosed = false; l.rejectedOn = now; l.rejectReason = reason; l.lastActivity = now; }
      });
      write(rows);
    },

    /** Lead → application: new Loan Application Number, allocated to the user who
     *  converted it (BRD §14.1 — reallocation is a manager task, Manual Reallocation) */
    convert: function (ids) {
      var rows = read(), out = [], user = currentUser(), now = new Date().toISOString();
      var nextApp = rows.reduce(function (m, l) { return Math.max(m, parseInt(l.appId, 10) || 0); }, 11200);
      rows.forEach(function (l) {
        if (ids.indexOf(l.id) === -1) return;
        l.status = "converted";
        l.appId = String(++nextApp);
        l.appType = l.appType || "new";
        l.stage = "Preliminary";
        l.activity = 0;
        l.stageProgress = 0;
        l.officer = user;
        l.allocatedTo = user;
        l.stageStartedAt = now;
        l.reviewPending = true;   // SF-66: Inbox opens the read-only customer view first
        l.lastActivity = today();
        out.push({ lead: l, appId: l.appId, officer: l.officer });
      });
      write(rows);
      return out;
    },
    /** Re-initiate a rejected lead (BRD §13.2.6, gaps SF-04): creates a NEW active
     *  lead from `data`, linked both ways (new.reinitFrom / old.reinitTo). The old
     *  lead stays "rejected" so reports keep counting it, but leaves the Rejected
     *  Lead List. Returns the new lead, or null if the old one is not a rejected
     *  lead or was already re-initiated. */
    reinitiate: function (oldId, data) {
      var old = store.get(oldId);
      if (!old || old.status !== "rejected" || old.reinitTo) return null;
      var lead = Object.assign({}, data, { id: null, reinitFrom: old.id, status: "active",
        rejectReason: "", rejectedOn: "", autoClosed: false, appId: "", stage: "" });
      lead = store.save(lead);
      store.save({ id: old.id, reinitTo: lead.id, lastActivity: today() });
      return store.get(lead.id);
    }
  };

  /* -------------------------------------------------------------- Dedupe */
  // Matches on TIN, mobile number or email against LOS leads / applications
  // and LMS customers (CIF). Returns rows for the Dedupe Search results.
  function dedupe(q, excludeId) {
    var tin = idKey(q.tin), mob = digits(q.mobile), email = String(q.email || "").trim().toLowerCase();
    function hit(rTin, rMob, rEmail) {
      return (tin && idKey(rTin) === tin) || (mob && digits(rMob) === mob) || (email && String(rEmail || "").toLowerCase() === email);
    }
    var out = [];
    read().forEach(function (l) {
      if (String(l.id) === String(excludeId) || !hit(leadTin(l), l.mobile, l.email)) return;
      out.push({
        key: "L" + l.id, origin: "LOS", leadId: l.id, appId: l.status === "converted" ? l.appId : "", cif: l.cif || "",
        name: leadName(l).toUpperCase(), idType: l.idType, idNumber: l.idNumber, mobile: l.mobile, email: l.email,
        stage: l.status === "rejected" ? "Rejected" : l.status === "converted" ? l.stage : "Lead",
        kind: l.status === "rejected" ? "rejectedLead" : l.status === "converted" ? "application" : "activeLead",
        product: l.product, custStatus: "", branch: branchName(l.branch), lead: l
      });
    });
    CIFS.forEach(function (c) {
      if (!hit(c.idType === taxCode() ? c.idNumber : c.fill.tin, c.mobile, c.email)) return;
      out.push({
        key: "C" + c.cif, origin: "LMS", leadId: "", appId: "", cif: c.cif, name: c.name, idType: c.idType, idNumber: c.idNumber,
        mobile: c.mobile, email: c.email, stage: "", kind: "customer", custStatus: c.status, branch: branchName(c.branch), customer: c
      });
    });
    return out;
  }

  /** Lead Conversion search: the dedupe matches plus records with the same ID number,
   *  and the core banking accounts of the customers found. row.relation = lcv.rel.* code */
  function customerSearch(q, excludeId) {
    var rows = dedupe(q, excludeId), have = {}, num = idKey(q.idNumber);
    rows.forEach(function (r) { have[r.key] = 1; });
    if (q.idType && num) {
      // dedupe() compares tax IDs only: also match any other ID type by its number
      var same = function (o) { return o.idType === q.idType && idKey(o.idNumber) === num; };
      read().filter(same).forEach(function (l) {
        dedupe({ tin: leadTin(l), mobile: l.mobile, email: l.email }, excludeId).forEach(function (r) {
          if (r.key === "L" + l.id && !have[r.key]) { have[r.key] = 1; rows.push(r); }
        });
      });
      CIFS.filter(same).forEach(function (c) {
        dedupe({ tin: c.fill.tin, mobile: c.mobile, email: c.email }).forEach(function (r) {
          if (r.key === "C" + c.cif && !have[r.key]) { have[r.key] = 1; rows.push(r); }
        });
      });
    }
    rows.forEach(function (r) { r.relation = relationOf(r); });
    rows.filter(function (r) { return r.kind === "customer"; }).forEach(function (r) {
      ACCOUNTS.filter(function (a) { return a.cif === r.cif; }).forEach(function (a) {
        rows.push(Object.assign({}, r, { key: "A" + a.cif + a.type, origin: "CBS",
          relation: r.custStatus === "Blacklisted" ? "blacklisted" : a.type }));
      });
    });
    return rows;
  }
  function relationOf(r) {
    if (r.kind === "activeLead") return "openLead";
    if (r.kind === "rejectedLead") return "rejectedLead";
    if (r.kind === "application") return r.lead.closed ? "appClosed" : "appProgress";
    if (r.custStatus === "Blacklisted") return "blacklisted";
    var loans = EXPOSURE[r.cif] || [];
    function has(st) { return loans.some(function (x) { return x.status === st; }); }
    return has("disbursed") ? "loanActive" : has("closed") ? "loanClosed" : "customer";
  }

  /** The rule that stops a conversion → i18n key, or "" when clear */
  function hardAlert(rows, productCode) {
    if (rows.some(function (r) { return r.kind === "customer" && r.custStatus === "Blacklisted"; })) return "dd.alert.blacklistedShort";
    if (rows.some(function (r) { return r.kind === "activeLead"; })) return "dd.alert.activeLead";
    if (rows.some(function (r) { return r.kind === "application" && r.product === productCode; })) return "dd.alert.sameProduct";
    return "";
  }

  /* ------------------------------------------------------ Verification */
  // lead.verified = { mobile: { value, at, by }, id: { value, at, by } }. The value is
  // kept, so a number changed later no longer counts as verified.
  function verifyValue(l, what) {
    if (what === "mobile") return l.mobile ? (l.mobileCc || "") + digits(l.mobile) : "";
    return l.idType && l.idNumber ? l.idType + ":" + idKey(l.idNumber) : "";
  }
  function verification(l) {
    var v = (l && l.verified) || {};
    function ok(what) { var now = verifyValue(l, what); return !!now && !!v[what] && v[what].value === now; }
    return { mobile: !!l && ok("mobile"), id: !!l && ok("id") };
  }
  /* Dedupe Check: lead.dedupe = { key, at, by }. The key holds the numbers that were
   * searched, so a check no longer counts once one of them changes. */
  function dedupeKey(l) {
    return [digits(l.mobile), String(l.email || "").trim().toLowerCase(), l.idNumber ? (l.idType || "") + ":" + idKey(l.idNumber) : ""].join("|");
  }
  function dedupeDone(l) { return !!l && !!l.dedupe && l.dedupe.key === dedupeKey(l); }
  function dedupeStamp(l) { return { key: dedupeKey(l), at: new Date().toISOString(), by: currentUser() }; }
  /** Dedupe Check rule: mobile and ID number both verified */
  function readyToCheck(l) { var v = verification(l); return v.mobile && v.id; }
  /** Submit rule: both verified and Dedupe Check done */
  function readyToConvert(l) {
    return readyToCheck(l) && dedupeDone(l);
  }
  function verifyStamp(l, what) {
    var out = Object.assign({}, l.verified);
    out[what] = { value: verifyValue(l, what), at: new Date().toISOString(), by: currentUser() };
    return out;
  }

  // Exposure: LMS facilities for a CIF; for LOS-only records, the lead / application itself
  function exposure(row) {
    if (row.cif) return (EXPOSURE[row.cif] || []).slice();
    var l = row.lead;
    if (!l) return [];
    var p = product(l.product), s = subProduct(l.product, l.subProduct);
    return [{
      ref: l.appId ? "APP-" + l.appId : "LEAD-" + l.id, product: p ? p.name : "", subProduct: s ? s.name : "",
      sanctioned: l.amount, disbursed: 0, outstanding: 0, overdue: 0,
      status: l.status === "rejected" ? "rejected" : "inProcess", stage: row.stage
    }];
  }

  // Existing customer: the lead was filled by Populate from a dedupe match
  function isPopulated(l) { return !!(l && l.populatedFrom); }
  // Employment of an existing customer (customer master via the CIF), or null
  function employmentOf(l) {
    if (!isPopulated(l)) return null;
    if (l.employment) return l.employment;
    var c = CIFS.filter(function (x) { return x.cif === l.cif; })[0];
    return (c && c.employment) || null;
  }

  function currentUser() {
    try { return (JSON.parse(window.sessionStorage.getItem("los.session") || "null") || {}).name || "Suresh Pillai"; }
    catch (e) { return "Suresh Pillai"; }
  }

  window.LOS_LEAD = {
    BRANCHES: BRANCHES, PRODUCTS: PRODUCTS, CHARGES: CHARGES, DEALERS: DEALERS, EMPLOYEES: EMPLOYEES, CAMPAIGNS: CAMPAIGNS,
    COMPANY_TYPES: COMPANY_TYPES, BUSINESS_TYPES: BUSINESS_TYPES,
    USERS: USERS, usersByRole: usersByRole, userRoles: userRoles,
    CIFS: CIFS, EXPOSURE: EXPOSURE, COLD_DAYS: COLD_DAYS,
    CURRENCIES: CURRENCIES, TENURE_UNITS: TENURE_UNITS, tenureMonths: tenureMonths,
    PHONE_CODES: PHONE_CODES, TITLES: TITLES, GENDERS: GENDERS,
    product: product, subProduct: subProduct, scheme: scheme, branchName: branchName, leadName: leadName, leadTin: leadTin,
    today: today, store: store, dedupe: dedupe, customerSearch: customerSearch, hardAlert: hardAlert,
    verification: verification, verifyStamp: verifyStamp, dedupeDone: dedupeDone, dedupeStamp: dedupeStamp, readyToCheck: readyToCheck, readyToConvert: readyToConvert, exposure: exposure, currentUser: currentUser,
    isPopulated: isPopulated, employmentOf: employmentOf
  };
})(window);
