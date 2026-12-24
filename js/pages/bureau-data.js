/* =============================================================================
 * DATA — Credit Bureau Response (Credit Bureau Exposure Check)
 * BRD §15.9.3.1 · SF-115 · D10 (mock bureau adapter)
 * -----------------------------------------------------------------------------
 *   LOS_BUREAU.REGIONS / region()        bureau of the region pack (CIBIL, AECB, CIRBE)
 *   LOS_BUREAU.STATUS / PRODUCT          facility lists (codes; labels bur.status.* / bur.product.*)
 *   LOS_BUREAU.grade(score)              A ≥ 750, B ≥ 700, C ≥ 650, D below (OQ-08)
 *   LOS_BUREAU.fetch(src, today)         mock bureau response from the application data
 *   LOS_BUREAU.check(line, list)         field errors of a hand-added line { field: key }
 *   LOS_BUREAU.totals(rec)               open facilities, exposure, instalments, arrears…
 *   LOS_BUREAU.store.get / save(appId, idx, rec)
 *
 * Record (one per application and customer):
 *   { fetchedAt, ref, score, grade, enquiries, remarks,
 *     lines: [{ id, src: "bureau" | "manual", lender, product, financed,
 *               instalment, collateral, collValue, balance, overdue, dpd, status }] }
 * fetchedAt "" = not fetched yet. Amounts in the application currency.
 * Replace fetch() with the bureau API (POST /api/bureau/enquiry).
 * The KSA pack would name SIMAH here; the core screen is "Credit Bureau Response".
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------------- Masters */
  var PRODUCT = ["personalLoan", "homeLoan", "vehicleLoan", "creditCard", "overdraft", "hirePurchase", "businessLoan"];
  var STATUS = ["current", "arrears", "writtenOff", "closed"];
  var COLLATERAL = ["property", "vehicle", "fixedDeposit", "personalGuarantee", "unsecured"];
  var OPEN = ["current", "arrears"];

  /* ---------------------------------------------------------- Region pack */
  var REGIONS = {
    in: { bureau: "CIBIL", nameKey: "bur.name.in" },
    ae: { bureau: "AECB", nameKey: "bur.name.ae" },
    es: { bureau: "CIRBE", nameKey: "bur.name.es" }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  /* ----------------------------------------------------------- Helpers */
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function isOpen(s) { return OPEN.indexOf(s) > -1; }

  function grade(score) {
    if (typeof score !== "number") return "";
    return score >= 750 ? "A" : score >= 700 ? "B" : score >= 650 ? "C" : "D";
  }

  /* -------------------------------------------------------------- Fetch */
  // Debt facility codes (LOS_DEBT) → bureau products and statuses
  var FROM_DEBT_PRODUCT = { personalLoan: "personalLoan", homeLoan: "homeLoan", vehicleLoan: "vehicleLoan", creditCard: "creditCard", overdraft: "overdraft" };
  var FROM_DEBT_STATUS = { open: "current", upToDate: "current", arrears: "arrears", litigation: "arrears", closed: "closed", writeOff: "writtenOff", inquiry: "" };
  var MONTHS = { monthly: 1, quarterly: 3, halfYearly: 6, yearly: 12 };

  /**
   * Mock bureau response (D10).
   *   src: { score, facilities (LOS_DEBT facilities), extra: [bureau-only lines], enquiries }
   * Facilities the customer declared or the LMS holds are reported by the
   * bureau too; extra lines are those only the bureau knows (e.g. a write-off).
   */
  function fetch(src, today) {
    src = src || {};
    var n = 0;
    var lines = (src.facilities || []).map(function (f) {
      var st = FROM_DEBT_STATUS[f.status];
      if (!st) return null;
      var bal = Number(f.outstanding) || 0;
      return {
        id: ++n, src: "bureau", lender: f.institution || "", product: FROM_DEBT_PRODUCT[f.facility] || "personalLoan",
        financed: Number(f.limit) || bal, instalment: round2((Number(f.instalment) || 0) / (MONTHS[f.freq] || 1)),
        collateral: f.collateral || "unsecured", collValue: "", balance: st === "closed" ? 0 : bal,
        overdue: Number(f.overdue) || 0, dpd: Number(f.dpd) || 0, status: st
      };
    }).filter(Boolean);
    (src.extra || []).forEach(function (x) { lines.push(Object.assign({ id: ++n, src: "bureau", collValue: "", overdue: 0, dpd: 0 }, x)); });
    var score = typeof src.score === "number" ? src.score : null;
    // A write-off pulls the score down
    if (score !== null && lines.some(function (l) { return l.status === "writtenOff"; })) score = Math.min(score, 560);
    return {
      fetchedAt: today || todayIso(), ref: region().bureau + "-" + String(src.ref || "").replace(/\D/g, "") + "-" + (today || todayIso()).replace(/-/g, ""),
      score: score, grade: grade(score), enquiries: Number(src.enquiries) || 0, remarks: "", lines: lines
    };
  }

  /* ---------------------------------------------------------------- Rules */
  var REQUIRED = ["lender", "product", "financed", "balance", "status"];
  var NUMBERS = ["financed", "instalment", "collValue", "balance", "overdue", "dpd"];
  function check(line, list) {
    var e = {};
    REQUIRED.forEach(function (k) { if (blank(line[k])) e[k] = "fm.required"; });
    NUMBERS.forEach(function (k) {
      if (!blank(line[k]) && !e[k] && (isNaN(Number(line[k])) || Number(line[k]) < 0)) e[k] = "bur.err.amount";
    });
    if (!blank(line.dpd) && !e.dpd && Number(line.dpd) % 1 !== 0) e.dpd = "bur.err.dpd";
    if (!e.balance && !e.financed && Number(line.balance) > Number(line.financed) * 1.5) e.balance = "bur.err.balance";
    if (!e.status && line.status === "closed" && Number(line.balance) > 0) e.balance = "bur.err.closedBalance";
    return e;
  }

  function totals(rec) {
    var out = { open: 0, exposure: 0, instalments: 0, overdue: 0, worstDpd: 0, writtenOff: 0, arrears: 0 };
    ((rec && rec.lines) || []).forEach(function (l) {
      if (l.status === "writtenOff") out.writtenOff += 1;
      out.worstDpd = Math.max(out.worstDpd, Number(l.dpd) || 0);
      if (!isOpen(l.status)) return;
      out.open += 1;
      if (l.status === "arrears") out.arrears += 1;
      out.exposure += Number(l.balance) || 0;
      out.instalments += Number(l.instalment) || 0;
      out.overdue += Number(l.overdue) || 0;
    });
    out.exposure = round2(out.exposure);
    out.instalments = round2(out.instalments);
    out.overdue = round2(out.overdue);
    return out;
  }

  function empty() { return { fetchedAt: "", ref: "", score: null, grade: "", enquiries: 0, remarks: "", lines: [] }; }

  /* ---------------------------------------------------------------- Store */
  // sessionStorage "los.bureau": { appId: { idx: rec } }; dropped with the lead store
  var KEY = "los.bureau", LEAD_VERSION_KEY = "los.leads.version";
  function ss() { try { return window.sessionStorage; } catch (e) { return null; } }
  function readAll() {
    var s = ss(); if (!s) return {};
    try {
      var raw = JSON.parse(s.getItem(KEY) || "null");
      return raw && raw.v === s.getItem(LEAD_VERSION_KEY) ? raw.data : {};
    } catch (e) { return {}; }
  }
  function writeAll(data) { var s = ss(); if (s) s.setItem(KEY, JSON.stringify({ v: s.getItem(LEAD_VERSION_KEY), data: data })); }
  var store = {
    get: function (appId, idx) { var a = readAll()[String(appId)]; return a && a[idx] ? a[idx] : null; },
    save: function (appId, idx, rec) {
      var all = readAll(), k = String(appId);
      all[k] = all[k] || {};
      all[k][idx] = JSON.parse(JSON.stringify(rec));
      writeAll(all);
      return store.get(appId, idx);
    }
  };

  window.LOS_BUREAU = {
    PRODUCT: PRODUCT, STATUS: STATUS, COLLATERAL: COLLATERAL, OPEN: OPEN, REGIONS: REGIONS, region: region,
    LABEL: { PRODUCT: "bur.product.", STATUS: "bur.status.", COLLATERAL: "debt.coll." },
    grade: grade, fetch: fetch, check: check, totals: totals, isOpen: isOpen, empty: empty, store: store
  };
})(window);
