/* =============================================================================
 * DEBT (Existing Loan Details) and affordability — masters, client overlay,
 * calculations, rules, store · BRD §15.5.5, §15.5.2 · SF-43…45
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/debt-calc.test.js.
 *
 *   LOS_DEBT.FACILITY / STATUS / CLASSIFICATION / COLLATERAL / FREQUENCY / APR
 *                                     master codes (labels: debt.<list>.<code>)
 *   LOS_DEBT.OVERLAY                  client overlay ({ lender })
 *   LOS_DEBT.isLender(name)           the institution is the lender itself
 *   LOS_DEBT.monthly(amount, freq)    instalment as a monthly amount, 2 dp
 *   LOS_DEBT.isOpen(status)           counts toward the totals (OQ-58)
 *   LOS_DEBT.totals(facilities)       { outstanding, instalments, open }
 *   LOS_DEBT.checkFacility(f, list, today)
 *                                     { field: errorKey } (empty when valid)
 *   LOS_DEBT.fromLms(row)             LMS facility → locked record (src "lms")
 *   LOS_DEBT.affordability(o)         { net, dbr } (OQ-60)
 *   LOS_DEBT.seed({ lms, others })    record from LMS + the demo data
 *   LOS_DEBT.store.get / save         per application + customer
 *
 * Record (one per application and customer, companies too):
 *   { remarks, facilities: [{ id, src: "lms" | "debt", institution, account,
 *       facility, status, opened, dpd, outstanding, classification, unpaid,
 *       instalment, firstDate, firstAmount, disbursed, tenure, limit,
 *       collateral, freq, lastDate, lastAmount, overdue, closing, apr }] }
 * Amounts in the application currency; numbers are stored as numbers, an
 * empty optional field as "". Codes never change with language.
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------------- Masters */
  var FACILITY = ["personalLoan", "homeLoan", "vehicleLoan", "creditCard", "overdraft"];
  var STATUS = ["open", "upToDate", "arrears", "litigation", "inquiry", "closed", "writeOff"];
  var CLASSIFICATION = ["standard", "substandard", "doubtful", "loss"];
  var COLLATERAL = ["property", "vehicle", "fixedDeposit", "personalGuarantee", "unsecured"];
  var FREQUENCY = ["monthly", "quarterly", "halfYearly", "yearly"];
  var APR = ["completed", "pending", "notApplicable"];

  // Facilities still owed: their outstanding and instalments count (BRD
  // §15.5.5 Total Debt Deductions; OQ-58)
  var OPEN = ["open", "upToDate", "arrears", "litigation"];
  var MONTHS = { monthly: 1, quarterly: 3, halfYearly: 6, yearly: 12 };

  /* ------------------------------------------------------ Client overlay */
  // MFL: the lender's own loans come from LMS; Annual Performance Review is
  // required for them only.
  var OVERLAY = { lender: "MFL" };

  function isLender(name) {
    return String(name || "").trim().toLowerCase() === OVERLAY.lender.toLowerCase();
  }

  /* --------------------------------------------------------- Calculations */
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function monthly(amount, freq) { return round2((Number(amount) || 0) / (MONTHS[freq] || 1)); }
  function isOpen(status) { return OPEN.indexOf(status) > -1; }

  function totals(list) {
    var out = { outstanding: 0, instalments: 0, open: 0 };
    (list || []).forEach(function (f) {
      if (!isOpen(f.status)) return;
      out.open += 1;
      out.outstanding += Number(f.outstanding) || 0;
      out.instalments += monthly(f.instalment, f.freq);
    });
    out.outstanding = round2(out.outstanding);
    out.instalments = round2(out.instalments);
    return out;
  }

  /**
   * Affordability (OQ-60): living expenses reduce net income, the Debt Burden
   * Ratio counts debt only.
   *   o: { income, living, instalments, emi }  (monthly, considered)
   *   → { net: income − living − instalments, dbr: (instalments + emi) ÷ income | null }
   */
  function affordability(o) {
    var inc = Number(o.income) || 0, inst = Number(o.instalments) || 0;
    return {
      net: round2(inc - (Number(o.living) || 0) - inst),
      dbr: inc > 0 ? (inst + (Number(o.emi) || 0)) / inc : null
    };
  }

  /* ---------------------------------------------------------------- Rules */
  var NUMBERS = ["dpd", "outstanding", "unpaid", "instalment", "firstAmount", "limit", "lastAmount", "overdue"];
  var INTEGERS = ["dpd", "unpaid", "tenure"];
  var REQUIRED = ["institution", "account", "facility", "status", "opened", "dpd"];

  function blankVal(x) { return x === "" || x === null || x === undefined; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  /**
   * Facility → { field: errorKey }. list: the customer's other facilities
   * (duplicate check, the record itself is skipped by id). today: ISO date.
   */
  function checkFacility(f, list, today) {
    var e = {};
    today = today || todayIso();
    REQUIRED.forEach(function (k) { if (blankVal(f[k])) e[k] = "wiz.required"; });
    // Annual Performance Review: only for the lender's own loans (BRD §15.5.5)
    if (isLender(f.institution) && blankVal(f.apr)) e.apr = "wiz.required";

    NUMBERS.forEach(function (k) {
      if (!e[k] && !blankVal(f[k]) && !(Number(f[k]) >= 0)) e[k] = "debt.err.min0";
    });
    INTEGERS.forEach(function (k) {
      if (!e[k] && !blankVal(f[k]) && Math.floor(Number(f[k])) !== Number(f[k])) e[k] = "debt.err.whole";
    });
    if (!e.tenure && !blankVal(f.tenure) && !(Number(f.tenure) > 0)) e.tenure = "debt.err.tenure";

    ["opened", "disbursed", "lastDate"].forEach(function (k) {
      if (!e[k] && !blankVal(f[k]) && f[k] > today) e[k] = "debt.err.future";
    });
    if (!blankVal(f.firstDate) && !blankVal(f.disbursed) && f.firstDate < f.disbursed) e.firstDate = "debt.err.firstPay";
    if (!blankVal(f.closing) && !blankVal(f.opened) && f.closing <= f.opened) e.closing = "debt.err.closing";

    // One record per account at an institution
    var key = function (x) { return String(x.institution || "").trim().toLowerCase() + "|" + String(x.account || "").trim().toLowerCase(); };
    if (!e.account && (list || []).some(function (x) { return String(x.id) !== String(f.id) && key(x) === key(f); })) e.account = "debt.err.duplicate";
    return e;
  }

  /* --------------------------------------------------------------- LMS */
  var LMS_FACILITY = { "Motor Vehicle Finance": "vehicleLoan", "Home Loan": "homeLoan", "Unsecured Personal Loan": "personalLoan" };
  var LMS_COLLATERAL = { vehicleLoan: "vehicle", homeLoan: "property", personalLoan: "unsecured" };

  /** Status of an LMS facility as an Account Status code; null = not a facility (application) */
  function lmsStatus(r) {
    if (r.status === "closed") return "closed";
    if (r.status !== "disbursed") return null;
    if (r.stage === "Written Off") return "writeOff";
    return r.overdue > 0 ? "arrears" : "upToDate";
  }

  function addMonths(iso, n) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    var d = new Date(Date.UTC(+m[1], +m[2] - 1 + n, +m[3]));
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  /** LMS facility (LOS_LEAD.EXPOSURE row) → record, or null for an application */
  function fromLms(r, id) {
    var status = lmsStatus(r);
    if (!status) return null;
    var facility = LMS_FACILITY[r.subProduct] || "personalLoan";
    var inst = Number(r.instalment) || 0;
    var dpd = r.overdue > 0 ? Math.min(180, Math.round(r.overdue / 4000)) : 0;
    return {
      id: id, src: "lms", institution: OVERLAY.lender, account: r.ref, facility: facility, status: status,
      opened: r.opened || "", dpd: dpd, outstanding: Number(r.outstanding) || 0,
      classification: status === "writeOff" ? "loss" : dpd > 90 ? "doubtful" : dpd > 30 ? "substandard" : "standard",
      unpaid: inst ? Math.ceil((Number(r.overdue) || 0) / inst) : 0, instalment: inst,
      firstDate: addMonths(r.opened, 1), firstAmount: inst, disbursed: r.opened || "", tenure: r.tenure || "",
      limit: Number(r.sanctioned) || 0, collateral: LMS_COLLATERAL[facility] || "", freq: "monthly",
      lastDate: "", lastAmount: "", overdue: Number(r.overdue) || 0,
      closing: status === "closed" ? (r.closing || "") : addMonths(r.opened, Number(r.tenure) || 0),
      apr: status === "closed" ? "notApplicable" : "completed"
    };
  }

  /* ---------------------------------------------------------------- Seed */
  function blank() { return { remarks: "", facilities: [] }; }

  /**
   * o.lms: the customer's LMS facilities (EXPOSURE rows) · o.others: facilities
   * at other lenders from the demo data (partial records)
   */
  function seed(o) {
    var rec = blank(), id = 0;
    (o && o.lms || []).forEach(function (r) { var f = fromLms(r, id + 1); if (f) { id += 1; rec.facilities.push(f); } });
    (o && o.others || []).forEach(function (x) {
      id += 1;
      var f = { id: id, src: "debt", institution: "", account: "", facility: "", status: "", opened: "", dpd: 0, outstanding: "",
        classification: "", unpaid: "", instalment: "", firstDate: "", firstAmount: "", disbursed: "", tenure: "", limit: "",
        collateral: "", freq: "monthly", lastDate: "", lastAmount: "", overdue: "", closing: "", apr: "" };
      rec.facilities.push(Object.assign(f, x, { id: id, src: "debt" }));
    });
    return rec;
  }

  /* ---------------------------------------------------------------- Store */
  // sessionStorage, dropped with the lead store (new seed version or demo reset)
  var STORE_KEY = "los.debt";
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
    get: function (appId, i) {
      var app = readAll()[String(appId)];
      return app && app[String(i)] ? JSON.parse(JSON.stringify(app[String(i)])) : null;
    },
    save: function (appId, i, rec) {
      var all = readAll(), k = String(appId);
      all[k] = all[k] || {};
      all[k][String(i)] = JSON.parse(JSON.stringify(rec));
      writeAll(all);
      return store.get(appId, i);
    },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_DEBT = {
    FACILITY: FACILITY, STATUS: STATUS, CLASSIFICATION: CLASSIFICATION, COLLATERAL: COLLATERAL,
    FREQUENCY: FREQUENCY, APR: APR, OVERLAY: OVERLAY,
    isLender: isLender, monthly: monthly, isOpen: isOpen, totals: totals, affordability: affordability,
    checkFacility: checkFacility, fromLms: fromLms, seed: seed, blank: blank, store: store
  };
})(window);
