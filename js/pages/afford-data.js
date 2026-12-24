/* =============================================================================
 * DATA — Affordability (India region pack: FOIR)
 * BRD §15.9.3.2.1 · SF-114 · OQ-116
 * -----------------------------------------------------------------------------
 *   LOS_AFFORD.INCOME / LIVING / COMMIT   line codes (labels aff.line.<code>)
 *   LOS_AFFORD.REGIONS / region()         thresholds and the screen label per region
 *   LOS_AFFORD.CHANGES                    stress assumptions in % (−20 … +20)
 *   LOS_AFFORD.prefill(src)               lines from Income, Living Expenses and Debt
 *   LOS_AFFORD.calc(lines, instalment)    totals, surplus, NWS, IDR, decision
 *   LOS_AFFORD.scenario(lines, inst, s)   the same under a stress scenario
 *   LOS_AFFORD.check(rec)                 { field: key } errors of the lines
 *   LOS_AFFORD.store.get / save(appId, idx, rec)
 *
 * Formulas (BRD §15.9.3.2.1):
 *   Total Monthly Outgoings = living costs + commitments
 *   Surplus Funds           = Total Monthly Income − Total Monthly Outgoings
 *   Surplus Available       = Surplus Funds − new instalment (from the loan terms)
 *   Net Weekly Surplus      = Surplus Available ÷ 52 × 12
 *   IDR                     = (commitments + new instalment) ÷ Total Monthly Income
 *   Serviceable             = IDR ≤ the region limit and (where used) NWS ≥ the minimum
 * Stress: income × (1 + income %), living costs × (1 + expense %); commitments
 * and the new instalment are fixed.
 * Record: { lines: { code: amount }, scenarios: [{ income, expense }] ×3,
 *           comments, sensRemarks, checkedAt }
 * ========================================================================== */
(function (window) {
  "use strict";

  var INCOME = ["salary", "spouseSalary", "otherIncome"];
  var LIVING = ["groceries", "rent", "electricity", "telephone", "water", "housekeeping", "schoolFees", "travel",
    "entertainment", "internet", "donations", "lifeInsurance", "motorInsurance", "propertyInsurance"];
  var COMMIT = ["hirePurchase", "existingFinance", "otherHirePurchase", "creditCard", "homeLoan", "lenderLoans", "otherLoans"];
  var ALL = INCOME.concat(LIVING, COMMIT);
  var CHANGES = [-20, -15, -10, -5, 0, 5, 10, 15, 20];
  // Scenario 1 changes income, 2 expenses, 3 both (BRD sensitivity analysis)
  var KINDS = ["income", "expense", "both"];
  var DEFAULT_SCENARIOS = [{ income: -10, expense: 0 }, { income: 0, expense: 10 }, { income: -10, expense: 10 }];

  /* ---------------------------------------------------------- Region pack */
  //   maxIdr: % of income; minNws: weekly surplus (null = not used); labelKey: screen name
  var REGIONS = {
    in: { maxIdr: 45, minNws: null, labelKey: "aff.title.in", cardPct: 5 },   // FOIR ≤ 45 % (sample), no weekly-surplus test
    ae: { maxIdr: 50, minNws: null, labelKey: "aff.title", cardPct: 5 },
    es: { maxIdr: 35, minNws: null, labelKey: "aff.title", cardPct: 3 }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function num(x) { return Number(x) || 0; }
  function sum(lines, codes) { return round2(codes.reduce(function (s, c) { return s + num(lines[c]); }, 0)); }

  /* ------------------------------------------------------------ Prefill */
  // Living Expenses types (LOS_INCOME.LIVING_TYPES) → lines
  var FROM_LIVING = { rent: "rent", household: "groceries", utilities: "electricity", education: "schoolFees", transport: "travel", insurance: "lifeInsurance", other: "housekeeping" };
  /**
   * src: { salary, spouseSalary, otherIncome,
   *        living: [{ type, amount }] (monthly, considered),
   *        debts: [{ facility, instalment (monthly), limit, own, open }] }
   */
  function prefill(src) {
    src = src || {};
    var lines = {};
    ALL.forEach(function (c) { lines[c] = 0; });
    lines.salary = round2(src.salary);
    lines.spouseSalary = round2(src.spouseSalary);
    lines.otherIncome = round2(src.otherIncome);
    (src.living || []).forEach(function (l) {
      var c = FROM_LIVING[l.type] || "housekeeping";
      lines[c] = round2(lines[c] + num(l.amount));
    });
    (src.debts || []).forEach(function (d) {
      if (d.open === false) return;
      if (d.facility === "creditCard") { lines.creditCard = round2(lines.creditCard + num(d.limit) * region().cardPct / 100); return; }
      var c = d.own ? "lenderLoans" : d.facility === "homeLoan" ? "homeLoan" : d.facility === "vehicleLoan" ? "hirePurchase" : "otherLoans";
      lines[c] = round2(lines[c] + num(d.instalment));
    });
    return lines;
  }

  /* --------------------------------------------------------------- Calc */
  function calc(lines, instalment, change) {
    change = change || { income: 0, expense: 0 };
    var r = region();
    var income = round2(sum(lines, INCOME) * (1 + num(change.income) / 100));
    var living = round2(sum(lines, LIVING) * (1 + num(change.expense) / 100));
    var commit = sum(lines, COMMIT);
    var inst = round2(instalment);
    var outgoings = round2(living + commit);
    var surplus = round2(income - outgoings);
    var available = round2(surplus - inst);
    var nws = round2(available / 52 * 12);
    var idr = income > 0 ? (commit + inst) / income : null;
    var idrOk = idr !== null && idr * 100 <= r.maxIdr;
    var nwsOk = r.minNws === null ? null : nws >= r.minNws;
    return {
      income: income, living: living, commitments: commit, outgoings: outgoings, surplus: surplus, instalment: inst,
      available: available, nws: nws, idr: idr, maxIdr: r.maxIdr, minNws: r.minNws, idrOk: idrOk, nwsOk: nwsOk,
      serviceable: idrOk && nwsOk !== false
    };
  }
  function scenario(lines, instalment, s) { return calc(lines, instalment, s); }

  function check(rec) {
    var e = {};
    ALL.forEach(function (c) {
      var x = rec.lines[c];
      if (x === "" || x === null || x === undefined) return;
      if (isNaN(Number(x)) || Number(x) < 0) e[c] = "aff.err.amount";
    });
    if (!e.salary && sum(rec.lines, INCOME) <= 0) e.salary = "aff.err.noIncome";
    return e;
  }

  function blank(lines) {
    return { lines: lines || prefill({}), scenarios: DEFAULT_SCENARIOS.map(function (s) { return Object.assign({}, s); }), comments: "", sensRemarks: "", checkedAt: "" };
  }

  /* ---------------------------------------------------------------- Store */
  var KEY = "los.afford", LEAD_VERSION_KEY = "los.leads.version";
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

  window.LOS_AFFORD = {
    INCOME: INCOME, LIVING: LIVING, COMMIT: COMMIT, ALL: ALL, CHANGES: CHANGES, KINDS: KINDS, DEFAULT_SCENARIOS: DEFAULT_SCENARIOS,
    REGIONS: REGIONS, region: region, prefill: prefill, calc: calc, scenario: scenario, check: check, blank: blank, store: store
  };
})(window);
