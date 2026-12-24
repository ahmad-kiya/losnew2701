/* =============================================================================
 * REPAYMENT, ADDITIONAL INFO (Family + Bank Details) and REFERENCES —
 * masters, region pack, client overlay, rules, store
 * BRD §17.3.2, §15.4.5, §15.4.8, §15.4.9 · SF-68…72
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/extra-rules.test.js.
 *
 *   LOS_EXTRA.<LIST>                     master codes (labels: LABEL[<LIST>] + code)
 *   LOS_EXTRA.region()                   active region pack (India): banks /
 *                                        branches (IFSC), nationalities, ethnicity
 *   LOS_EXTRA.OVERLAY                    client overlay (MFL: payroll required)
 *   LOS_EXTRA.bank(code) / branch(bank, code)
 *   LOS_EXTRA.age(dob, today)            whole years
 *   LOS_EXTRA.payroll(instalment, pct)   { surcharge, total }
 *   LOS_EXTRA.leafTo(from, n)            last cheque leaf number
 *   LOS_EXTRA.pdcSchedule(o)             PDC rows { sr, cheque, date, amount, bank, account }
 *   LOS_EXTRA.checkFamily / checkAccount / checkReference(rec, list, today)
 *   LOS_EXTRA.checkRepayment(rec, ctx)   { field: errorKey }
 *   LOS_EXTRA.repaymentIssues(rec, ctx)  [{ key, n?, left? }] that block Mark Completed
 *   LOS_EXTRA.refsNeeded(category) / refsIssue(list, category)
 *   LOS_EXTRA.seedRepayment / seedInfo / seedRefs   records from the demo data
 *   LOS_EXTRA.store.get / save(appId, key[, rec])   key: "repayment" | "info.<c>" | "refs.<c>"
 *
 * Records (amounts in the application currency, dates ISO, codes never change
 * with language):
 *   repayment (one per application, OQ-81): { payer, mode, employer, bank,
 *     branch, accType, account, bsb, mandate, from, to, mandateStatus, micr,
 *     count, start, received, leafFrom, accountRef }
 *   info (per customer): { family: [{ id, title, name, relationship, dob,
 *     marital, education, occupation, position, livesWith, dependent,
 *     nationality, ethnicity, idType, idNumber }],
 *     banks: [{ id, accType, bank, branch, account, bsb, disburse }] }
 *   refs (per customer): { refs: [{ id, type, relationship, name, cc, contact,
 *     status, email, city, years, remarks }] }
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------------- Masters */
  var MODE = ["cash", "payroll", "directDebit", "pdc"];
  var MANDATE_STATUS = ["pending", "submitted", "active", "rejected", "cancelled"];
  var ACC_TYPE = ["savings", "current", "fixedDeposit", "loan"];
  var TITLE = ["mr", "mrs", "ms", "miss"];
  var FAMILY_REL = ["father", "mother", "spouse", "son", "daughter", "brother", "sister", "relative", "other"];
  // References: the BRD list plus friend / colleague / employer / business associate (OQ-86)
  var REF_REL = ["father", "mother", "spouse", "son", "daughter", "brother", "sister", "relative", "friend", "colleague", "employer", "businessAssociate", "other"];
  var REF_TYPE = ["personal", "official", "business", "other"];
  var REF_STATUS = ["pending", "verified", "inactive"];
  var EDUCATION = ["primary", "secondary", "certificate", "diploma", "bachelors", "postGraduate", "masters", "doctorate", "other"];
  var MARITAL = ["single", "married", "divorced", "widowed", "separated"];
  var OCCUPATION = ["salaried", "selfEmployed", "business", "publicServant", "student", "homemaker", "retired", "unemployed", "other"];
  var YES_NO = ["yes", "no"];

  // Label key prefix per list (title / nationality / ID types reuse existing keys)
  var LABEL = {
    MODE: "ex.mode.", MANDATE_STATUS: "ex.mandate.", ACC_TYPE: "ex.acc.", TITLE: "bi.title.",
    FAMILY_REL: "ex.rel.", REF_REL: "ex.rel.", REF_TYPE: "ex.refType.", REF_STATUS: "ex.refStatus.",
    EDUCATION: "ex.edu.", MARITAL: "ex.marital.", OCCUPATION: "ex.occ.", YES_NO: "ex.yn.",
    NATIONALITY: "lead.nat.", ETHNICITY: "ex.eth.", BANK: "", ID_TYPE: "lead.idType."
  };

  /* ---------------------------------------------------------- Region pack */
  // Banks and branches with their bank code (India: IFSC). Names are proper
  // nouns and are not translated. The active pack comes from LOS_REGION
  // (India). The field keeps its code "bsb"; the label comes from bankCodeKey.
  //   bankCodeKey: label of the bank code · nationalities: Nationality master
  //   ethnicity:   only where the country asks for it (none in India: the field is hidden)
  var REGIONS = {
    in: {
      bankCodeKey: "ex.bsb",
      banks: [
        { code: "SBI", name: "State Bank of India", branches: [
          { code: "MUM", name: "Mumbai Main Branch", bsb: "SBIN0000300" }, { code: "DEL", name: "New Delhi Main Branch", bsb: "SBIN0000691" }, { code: "BLR", name: "Bengaluru Main Branch", bsb: "SBIN0000813" }] },
        { code: "HDFC", name: "HDFC Bank", branches: [
          { code: "MUM", name: "Fort, Mumbai", bsb: "HDFC0000060" }, { code: "PUN", name: "FC Road, Pune", bsb: "HDFC0000007" }, { code: "CHE", name: "Anna Salai, Chennai", bsb: "HDFC0000082" }] },
        { code: "ICICI", name: "ICICI Bank", branches: [
          { code: "MUM", name: "Bandra Kurla Complex, Mumbai", bsb: "ICIC0000104" }, { code: "HYD", name: "Banjara Hills, Hyderabad", bsb: "ICIC0000009" }, { code: "KOC", name: "MG Road, Kochi", bsb: "ICIC0000134" }] },
        { code: "AXIS", name: "Axis Bank", branches: [
          { code: "AMD", name: "Ashram Road, Ahmedabad", bsb: "UTIB0000003" }, { code: "KOL", name: "Park Street, Kolkata", bsb: "UTIB0000005" }] }
      ],
      nationalities: ["indRes", "indNri", "indOci", "foreignDual", "other"],
      ethnicity: null
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }
  function bank(code) { return region().banks.filter(function (b) { return b.code === code; })[0] || null; }
  function branch(bankCode, code) {
    var b = bank(bankCode);
    return b ? b.branches.filter(function (x) { return x.code === code; })[0] || null : null;
  }

  /* ------------------------------------------------------ Client overlay */
  // MFL: Payroll Deduction is mandatory for Unsecured Personal Loan (BRD §17.3.2, OQ-84)
  var OVERLAY = { payrollRequired: ["UPL"] };

  /* -------------------------------------------------------- Helpers */
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); return m ? [+m[1], +m[2], +m[3]] : null; }
  function addMonths(iso, n) {
    var p = parse(iso);
    if (!p) return "";
    var d = new Date(Date.UTC(p[0], p[1] - 1 + n, 1));
    // keep the day, capped at the month's last day (31 Jan + 1 month → 28/29 Feb)
    var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(Math.min(p[2], last));
  }
  function required(rec, names, e) { names.forEach(function (k) { if (blank(rec[k])) e[k] = "wiz.required"; }); return e; }
  function sameId(a, b) { return String(a.id) === String(b.id); }

  /* --------------------------------------------------------- Calculations */
  /** Whole years from dob to today (ISO dates); "" when no valid date */
  function age(dob, today) {
    var b = parse(dob), t = parse(today || todayIso());
    if (!b || !t) return "";
    var y = t[0] - b[0];
    if (t[1] < b[1] || (t[1] === b[1] && t[2] < b[2])) y -= 1;
    return Math.max(0, y);
  }

  /** Payroll: surcharge over the instalment (Employer Master %) and the amount deducted */
  function payroll(instalment, pct) {
    var s = round2((Number(instalment) || 0) * (Number(pct) || 0) / 100);
    return { surcharge: s, total: round2((Number(instalment) || 0) + s) };
  }

  /** Cheque Leaf Series To = From + Number of PDCs − 1 (keeps leading zeros) */
  function leafTo(from, n) {
    var s = String(from || "").trim(), k = parseInt(n, 10);
    if (!/^\d+$/.test(s) || !(k > 0)) return "";
    return String(Number(s) + k - 1).padStart(s.length, "0");
  }

  /** PDC schedule: one cheque a month from the start date */
  function pdcSchedule(o) {
    var n = parseInt(o.count, 10), out = [];
    if (!(n > 0) || !parse(o.start) || !/^\d+$/.test(String(o.leafFrom || ""))) return out;
    var width = String(o.leafFrom).length;
    for (var i = 0; i < n; i++) {
      out.push({ sr: i + 1, cheque: String(Number(o.leafFrom) + i).padStart(width, "0"), date: addMonths(o.start, i),
        amount: round2(o.amount), bank: o.bank || "", account: o.account || "" });
    }
    return out;
  }
  /** PDC End Date = date of the last cheque */
  function pdcEnd(start, count) { var n = parseInt(count, 10); return n > 0 && parse(start) ? addMonths(start, n - 1) : ""; }

  /* ---------------------------------------------------------------- Rules */
  var DIGITS = /^\d+$/;
  var ACCOUNT = /^[0-9A-Za-z-]{4,30}$/;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /** ID number checked with the region's ID formats (LOS_ID) when loaded */
  function idError(type, number) {
    var ID = window.LOS_ID;
    if (blank(type) && blank(number)) return null;
    if (blank(number)) return { idNumber: "wiz.required" };
    if (blank(type)) return { idType: "wiz.required" };
    if (ID && ID.formatError && ID.formatError(type, number)) return { idNumber: ID.formatError(type, number) };
    return null;
  }

  /** Family member → { field: errorKey } (BRD §15.4.5; ID optional, OQ-88) */
  function checkFamily(f, list, today) {
    var e = required(f, ["title", "name", "relationship", "dob", "marital", "occupation", "livesWith", "dependent", "nationality"], {});
    if (region().ethnicity && blank(f.ethnicity)) e.ethnicity = "wiz.required";
    if (!e.dob && f.dob > (today || todayIso())) e.dob = "ex.err.future";
    Object.assign(e, idError(f.idType, f.idNumber) || {});
    if (!e.relationship && f.relationship === "spouse" &&
        (list || []).some(function (x) { return !sameId(x, f) && x.relationship === "spouse"; })) e.relationship = "ex.err.oneSpouse";
    return e;
  }

  /** Bank account → { field: errorKey } (BRD §15.4.8; one disbursement account, OQ-87) */
  function checkAccount(a, list) {
    var e = required(a, ["accType", "bank", "branch", "account", "disburse"], {});
    if (!e.account && !ACCOUNT.test(String(a.account))) e.account = "ex.err.account";
    var key = function (x) { return x.bank + "|" + String(x.account || "").replace(/-/g, "").toLowerCase(); };
    if (!e.account && (list || []).some(function (x) { return !sameId(x, a) && key(x) === key(a); })) e.account = "ex.err.dupAccount";
    if (!e.disburse && a.disburse === "yes" &&
        (list || []).some(function (x) { return !sameId(x, a) && x.disburse === "yes"; })) e.disburse = "ex.err.oneDisburse";
    return e;
  }

  /** Reference → { field: errorKey } (BRD §15.4.9; email / city / years are optional) */
  function checkReference(r, list) {
    var e = required(r, ["type", "relationship", "name", "cc", "contact", "status"], {});
    var digits = String(r.contact || "");
    if (!e.contact && !(DIGITS.test(digits) && digits.length >= 7 && digits.length <= 10)) e.contact = "ex.err.phone";
    if (!blank(r.email) && !EMAIL.test(String(r.email).trim())) e.email = "ex.err.email";
    if (!blank(r.years) && !(DIGITS.test(String(r.years)) && Number(r.years) <= 99)) e.years = "ex.err.years";
    if (!e.contact && (list || []).some(function (x) { return !sameId(x, r) && x.cc === r.cc && String(x.contact) === digits; })) e.contact = "ex.err.dupContact";
    return e;
  }

  /** References needed to Mark Completed (OQ-82): 2 for an individual, 1 for a company */
  function refsNeeded(category) { return category === "individual" ? 2 : 1; }
  /** null when enough active references, else { key, n } */
  function refsIssue(list, category) {
    var n = refsNeeded(category);
    var active = (list || []).filter(function (r) { return r.status !== "inactive"; }).length;
    return active >= n ? null : { key: "ex.ref.needMore", n: n };
  }

  /**
   * Repayment → { field: errorKey } (BRD §17.3.2).
   *   ctx: { today, instalments (number of instalments = tenure),
   *          employer: Employer Master row of the chosen employer or null }
   */
  function checkRepayment(r, ctx) {
    ctx = ctx || {};
    var e = required(r, ["payer", "mode"], {});
    if (r.mode === "payroll") {
      required(r, ["employer"], e);
      if (!e.employer && !(ctx.employer && ctx.employer.mou)) e.employer = "ex.err.noMou";
    } else if (r.mode === "directDebit") {
      required(r, ["bank", "branch", "accType", "account", "mandate", "from", "to", "mandateStatus"], e);
      if (!e.account && !ACCOUNT.test(String(r.account))) e.account = "ex.err.account";
      if (!e.to && !e.from && r.to <= r.from) e.to = "ex.err.endAfter";
    } else if (r.mode === "pdc") {
      required(r, ["bank", "branch", "accType", "micr", "account", "count", "start", "received", "leafFrom"], e);
      if (!e.account && !ACCOUNT.test(String(r.account))) e.account = "ex.err.account";
      if (!e.micr && !/^[0-9A-Za-z]{1,15}$/.test(String(r.micr))) e.micr = "ex.err.micr";
      if (!e.leafFrom && !DIGITS.test(String(r.leafFrom))) e.leafFrom = "id.digitsOnly";
      if (!e.received && r.received > (ctx.today || todayIso())) e.received = "ex.err.future";
      if (!e.count) {
        var n = Number(r.count);
        if (!(DIGITS.test(String(r.count)) && n >= 1)) e.count = "ex.err.count";
        else if (ctx.instalments > 0 && n > ctx.instalments) e.count = "ex.err.pdcExceeds";
      }
    }
    return e;
  }

  /**
   * What still blocks Mark Completed once the fields are valid:
   *   ctx: { subProduct, instalments }
   *   → [{ key: "ex.err.payrollRequired" } | { key: "ex.pdcRemaining", n, left }]
   */
  function repaymentIssues(r, ctx) {
    ctx = ctx || {};
    var out = [];
    if (OVERLAY.payrollRequired.indexOf(ctx.subProduct) > -1 && r.mode !== "payroll") out.push({ key: "ex.err.payrollRequired" });
    if (r.mode === "pdc" && ctx.instalments > 0 && Number(r.count) < ctx.instalments) {
      out.push({ key: "ex.pdcRemaining", n: ctx.instalments, left: ctx.instalments - Number(r.count) });
    }
    return out;
  }

  /* ---------------------------------------------------------------- Seed */
  var REPAY_FIELDS = ["payer", "mode", "employer", "bank", "branch", "accType", "account", "bsb", "mandate", "from", "to",
    "mandateStatus", "micr", "count", "start", "received", "leafFrom", "accountRef"];
  function blankRepayment() {
    var r = {};
    REPAY_FIELDS.forEach(function (k) { r[k] = ""; });
    r.payer = 0;
    return r;
  }
  function withBsb(x) {
    var br = branch(x.bank, x.branch);
    return Object.assign(x, { bsb: br ? br.bsb : x.bsb || "" });
  }
  /** Repayment from the demo data (partial record), else blank */
  function seedRepayment(d) { return d ? withBsb(Object.assign(blankRepayment(), JSON.parse(JSON.stringify(d)))) : blankRepayment(); }

  var FAMILY_BLANK = { title: "", name: "", relationship: "", dob: "", marital: "", education: "", occupation: "", position: "",
    livesWith: "", dependent: "", nationality: "", ethnicity: "", idType: "", idNumber: "" };
  var ACCOUNT_BLANK = { accType: "", bank: "", branch: "", account: "", bsb: "", disburse: "no" };
  var REF_BLANK = { type: "", relationship: "", name: "", cc: "+91", contact: "", status: "pending", email: "", city: "", years: "", remarks: "" };

  function numbered(list, base, map) {
    return (list || []).map(function (x, i) { return (map || function (y) { return y; })(Object.assign({}, base, JSON.parse(JSON.stringify(x)), { id: i + 1 })); });
  }
  /** Additional Info from the demo data: src { family, banks } */
  function seedInfo(src) {
    src = src || {};
    return { family: numbered(src.family, FAMILY_BLANK), banks: numbered(src.banks, ACCOUNT_BLANK, withBsb) };
  }
  /** References from the demo data: src { refs } */
  function seedRefs(src) { return { refs: numbered((src || {}).refs, REF_BLANK) }; }

  /* ---------------------------------------------------------------- Store */
  // sessionStorage, dropped with the lead store (new seed version or demo reset)
  var STORE_KEY = "los.extra";
  var LEAD_VERSION_KEY = "los.leads.version";

  function ss() { try { return window.sessionStorage; } catch (e) { return null; } }
  function readAll() {
    var s = ss();
    if (!s) return {};
    try {
      var o = JSON.parse(s.getItem(STORE_KEY) || "null");
      if (o && o.v === s.getItem(LEAD_VERSION_KEY) && o.data) return o.data;
    } catch (e) { /* corrupt → start again */ }
    return {};
  }
  function writeAll(data) {
    var s = ss();
    if (!s) return;
    try { s.setItem(STORE_KEY, JSON.stringify({ v: s.getItem(LEAD_VERSION_KEY), data: data })); } catch (e) { /* private mode */ }
  }
  var store = {
    get: function (appId, key) {
      var app = readAll()[String(appId)];
      return app && app[key] ? JSON.parse(JSON.stringify(app[key])) : null;
    },
    save: function (appId, key, rec) {
      var all = readAll(), k = String(appId);
      all[k] = all[k] || {};
      all[k][key] = JSON.parse(JSON.stringify(rec));
      writeAll(all);
      return store.get(appId, key);
    },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_EXTRA = {
    MODE: MODE, MANDATE_STATUS: MANDATE_STATUS, ACC_TYPE: ACC_TYPE, TITLE: TITLE, FAMILY_REL: FAMILY_REL, REF_REL: REF_REL,
    REF_TYPE: REF_TYPE, REF_STATUS: REF_STATUS, EDUCATION: EDUCATION, MARITAL: MARITAL, OCCUPATION: OCCUPATION, YES_NO: YES_NO,
    LABEL: LABEL, OVERLAY: OVERLAY,
    region: region, bank: bank, branch: branch,
    age: age, payroll: payroll, leafTo: leafTo, pdcSchedule: pdcSchedule, pdcEnd: pdcEnd, addMonths: addMonths,
    checkFamily: checkFamily, checkAccount: checkAccount, checkReference: checkReference,
    checkRepayment: checkRepayment, repaymentIssues: repaymentIssues, refsNeeded: refsNeeded, refsIssue: refsIssue,
    blankRepayment: blankRepayment, seedRepayment: seedRepayment, seedInfo: seedInfo, seedRefs: seedRefs,
    FAMILY_BLANK: FAMILY_BLANK, ACCOUNT_BLANK: ACCOUNT_BLANK, REF_BLANK: REF_BLANK,
    store: store
  };
})(window);
