/* =============================================================================
 * DATA — Credit Score: Credit Score Card, Customer Risk Rating, Corporate
 * Credit Rating Scoresheet
 * BRD §16.3, §16.4, §15.8.2 · SF-111…113 · OQ-114, OQ-115
 * -----------------------------------------------------------------------------
 *   LOS_SCORE.card(facts)        → { rows, dims, total, rating }   (Retail)
 *   LOS_SCORE.risk(facts)        → { rows, dims, total, rating }   (KYC risk)
 *   LOS_SCORE.corporate(answers, securities, exposure)
 *                                → { rows, total, max, rating, indicator, ratio }
 *   LOS_SCORE.RATING_OF(total)   Low / Medium / High (risk)
 *   LOS_SCORE.store.get / save(appId, rec)
 *
 * Score Card: each parameter scores 0–100 from bands on its value; × weight
 * (per product, client overlay) ÷ 100 = its share; dimension score = Σ shares;
 * total = Σ dimension scores (0–100). Rating: ≥ 70 Low risk, ≥ 50 Medium,
 * below High. A missing value scores 0 and is shown as Not available.
 * Customer Risk Rating: each factor Low 1 / Medium 2 / High 3 × weight;
 * total 1–3 → ≤ 1.5 Low, ≤ 2.2 Medium, above High.
 * Corporate: answers score as listed (BRD §15.8.2); rating 1 (weak) … 8
 * (strong) = ⌈total ÷ max × 8⌉; Group Security Indicator from the security
 * coverage ratio: ≥ 150 % A, ≥ 100 % B, ≥ 50 % C, below D.
 * facts: LOS_APP.creditFacts(v). Record: { card, risk, corp: { answers,
 *   securities, exposure, savedAt } } — card / risk are the generated
 *   results with generatedAt.
 * ========================================================================== */
(function (window) {
  "use strict";

  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function has(x) { return x !== null && x !== undefined && x !== "" && !(typeof x === "number" && isNaN(x)); }
  function band(x, steps) {
    // steps: [[test, score], …], first match wins
    for (var i = 0; i < steps.length; i++) if (steps[i][0](x)) return steps[i][1];
    return 0;
  }
  function ge(n) { return function (x) { return x >= n; }; }
  function le(n) { return function (x) { return x <= n; }; }
  var ANY = function () { return true; };

  /* ------------------------------------------------------ Score Card */
  // Parameters: dim, value from facts, bands → score 0–100 (client overlay sample)
  var CARD_PARAMS = [
    { code: "idr", dim: "capacity", pct: true, value: function (f) { return f.idr; },
      score: function (x) { return band(x, [[le(0.30), 100], [le(0.40), 75], [le(0.45), 50], [le(0.50), 25], [ANY, 0]]); } },
    { code: "nws", dim: "capacity", money: true, value: function (f) { return f.nws; },
      score: function (x) { return band(x, [[ge(12000), 100], [ge(6000), 60], [ge(0), 20], [ANY, 0]]); } },
    { code: "bureauScore", dim: "history", value: function (f) { return f.bureauScore; },
      score: function (x) { return band(x, [[ge(750), 100], [ge(700), 75], [ge(650), 50], [ge(600), 20], [ANY, 0]]); } },
    { code: "worstDpd", dim: "history", value: function (f) { return f.worstDpd; },
      score: function (x) { return band(x, [[le(0), 100], [le(30), 60], [le(90), 20], [ANY, 0]]); } },
    { code: "yearsEmployed", dim: "stability", value: function (f) { return f.yearsEmployed; },
      score: function (x) { return band(x, [[ge(5), 100], [ge(2), 70], [ge(1), 40], [ANY, 10]]); } },
    { code: "age", dim: "stability", value: function (f) { return f.age; },
      score: function (x) { return band(x, [[function (a) { return a >= 25 && a <= 55; }, 100], [ANY, 60]]); } },
    { code: "ltv", dim: "security", pct: true, value: function (f) { return f.secured ? f.ltv : null; },
      score: function (x) { return band(x, [[le(0.6), 100], [le(0.8), 70], [le(1), 40], [ANY, 10]]); } },
    { code: "relationship", dim: "relationship", yesNo: true, value: function (f) { return f.existingCustomer ? "yes" : "no"; },
      score: function (x) { return x === "yes" ? 100 : 50; } }
  ];
  var CARD_DIMS = ["capacity", "history", "stability", "security", "relationship"];
  // Weights per sub product (client overlay sample, OQ-114); unsecured loans weigh capacity and history more
  var CARD_WEIGHTS = {
    "default": { idr: 25, nws: 10, bureauScore: 20, worstDpd: 10, yearsEmployed: 10, age: 5, ltv: 15, relationship: 5 },
    UPL: { idr: 30, nws: 15, bureauScore: 25, worstDpd: 15, yearsEmployed: 10, age: 0, ltv: 0, relationship: 5 }
  };
  function weightsOf(sub) { return CARD_WEIGHTS[sub] || CARD_WEIGHTS["default"]; }

  function RATING_OF(total) { return total >= 70 ? "low" : total >= 50 ? "medium" : "high"; }

  function card(facts) {
    var w = weightsOf(facts.subProduct);
    var rows = CARD_PARAMS.filter(function (p) { return (w[p.code] || 0) > 0; }).map(function (p) {
      var v = p.value(facts), ok = has(v);
      var sc = ok ? p.score(v) : 0;
      return { code: p.code, dim: p.dim, value: ok ? v : null, pct: !!p.pct, money: !!p.money, yesNo: !!p.yesNo,
        weight: w[p.code], score: sc, weighted: round2(sc * w[p.code] / 100) };
    });
    var dims = CARD_DIMS.map(function (d) {
      var rs = rows.filter(function (r) { return r.dim === d; });
      return { dim: d, weight: rs.reduce(function (s, r) { return s + r.weight; }, 0), score: round2(rs.reduce(function (s, r) { return s + r.weighted; }, 0)) };
    }).filter(function (d) { return d.weight > 0; });
    var total = round2(dims.reduce(function (s, d) { return s + d.score; }, 0));
    return { rows: rows, dims: dims, total: total, rating: RATING_OF(total) };
  }

  /* --------------------------------------------- Customer Risk Rating */
  // Factor levels: 1 Low, 2 Medium, 3 High (region pack + overlay sample)
  var RISK_FACTORS = [
    { code: "custType", dim: "customer", weight: 25,
      level: function (f) { return f.category === "individual" ? 1 : f.entity === "soleTrader" ? 2 : f.entity === "trust" ? 3 : 2; },
      value: function (f) { return f.category === "individual" ? "individual" : (f.entity || "company"); } },
    { code: "geography", dim: "geography", weight: 25,
      level: function (f) { return { indRes: 1, indOci: 1, indNri: 2, foreignDual: 2, other: 3 }[f.nationality] || (f.category === "individual" ? 2 : 1); },
      value: function (f) { return f.nationality || "resident"; } },
    { code: "product", dim: "product", weight: 25,
      level: function (f) { return f.secured ? 1 : f.category === "individual" ? 2 : 3; },
      value: function (f) { return f.secured ? "secured" : "unsecured"; } },
    { code: "channel", dim: "channel", weight: 25,
      level: function (f) { return { direct: 1, referral: 1, dealer: 2, campaign: 2, onlineChannel: 3, socialMedia: 3 }[f.source] || 2; },
      value: function (f) { return f.source || "direct"; } }
  ];
  function riskRating(total) { return total <= 1.5 ? "low" : total <= 2.2 ? "medium" : "high"; }
  function risk(facts) {
    var rows = RISK_FACTORS.map(function (r) {
      var lv = r.level(facts);
      return { code: r.code, dim: r.dim, value: r.value(facts), level: lv, weight: r.weight, weighted: round2(lv * r.weight / 100) };
    });
    var total = round2(rows.reduce(function (s, r) { return s + r.weighted; }, 0));
    return { rows: rows, dims: rows.map(function (r) { return { dim: r.dim, score: r.weighted }; }), total: total, rating: riskRating(total) };
  }

  /* ------------------------------------- Corporate Credit Rating Scoresheet */
  // BRD §15.8.2: section, question, options [code, score]
  var CORP = [
    { code: "arrears", sec: "account", opts: [["d120", 0], ["d90", 1], ["d60", 2], ["d30", 3], ["current", 4]] },
    { code: "over90", sec: "account", opts: [["yes", 0], ["no", 2]] },
    { code: "limitReduction", sec: "account", opts: [["notMet", 0], ["partly", 1], ["met", 2], ["na", 2]] },
    { code: "overdue15", sec: "financial", opts: [["yes", 0], ["no", 2]] },
    { code: "losses", sec: "financial", opts: [["l3", 0], ["l2", 1], ["l1", 2], ["none", 3]] },
    { code: "creditors", sec: "customer", opts: [["liquidator", 0], ["recovery", 1], ["preferential", 2], ["none", 3]] },
    { code: "taxes", sec: "customer", opts: [["yes", 0], ["no", 2]] },
    { code: "relationship", sec: "customer", opts: [["lt1", 0], ["y1to3", 1], ["y3to6", 2], ["y6plus", 3]] },
    { code: "experience", sec: "customer", opts: [["lt3", 0], ["y3to6", 1], ["y6to10", 2], ["y10plus", 3]] },
    { code: "trend", sec: "industry", opts: [["reducing", 0], ["stable", 1], ["growing", 2]] }
  ];
  var CORP_SECTIONS = ["account", "financial", "customer", "industry"];
  var CORP_MAX = CORP.reduce(function (s, q) { return s + Math.max.apply(null, q.opts.map(function (o) { return o[1]; })); }, 0);
  function optScore(q, code) { var o = q.opts.filter(function (x) { return x[0] === code; })[0]; return o ? o[1] : null; }
  function indicator(ratio) { return ratio === null ? "" : ratio >= 1.5 ? "A" : ratio >= 1 ? "B" : ratio >= 0.5 ? "C" : "D"; }
  function corporate(answers, securities, exposure) {
    answers = answers || {};
    var rows = CORP.map(function (q) { return { code: q.code, sec: q.sec, answer: answers[q.code] || "", score: optScore(q, answers[q.code]) }; });
    var done = rows.every(function (r) { return r.score !== null; });
    var total = rows.reduce(function (s, r) { return s + (r.score || 0); }, 0);
    var sv = Number(securities) || 0, ex = Number(exposure) || 0;
    var ratio = ex > 0 ? sv / ex : null;
    return { rows: rows, complete: done, total: total, max: CORP_MAX, rating: done ? Math.max(1, Math.ceil(total / CORP_MAX * 8)) : null,
      indicator: indicator(ratio), ratio: ratio };
  }
  function checkCorp(answers, securities, exposure) {
    var e = {};
    CORP.forEach(function (q) { if (!answers[q.code]) e[q.code] = "fm.required"; });
    [["securities", securities], ["exposure", exposure]].forEach(function (p) {
      if (p[1] === "" || p[1] === null || p[1] === undefined) e[p[0]] = "fm.required";
      else if (isNaN(Number(p[1])) || Number(p[1]) < 0) e[p[0]] = "aff.err.amount";
    });
    if (!e.exposure && Number(exposure) === 0) e.exposure = "cs.err.exposure";
    return e;
  }

  /* ---------------------------------------------------------------- Store */
  var KEY = "los.score", LEAD_VERSION_KEY = "los.leads.version";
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
    get: function (appId) { return readAll()[String(appId)] || null; },
    save: function (appId, rec) { var all = readAll(); all[String(appId)] = JSON.parse(JSON.stringify(rec)); writeAll(all); return store.get(appId); }
  };

  window.LOS_SCORE = {
    CARD_PARAMS: CARD_PARAMS, CARD_DIMS: CARD_DIMS, CARD_WEIGHTS: CARD_WEIGHTS, weightsOf: weightsOf,
    RISK_FACTORS: RISK_FACTORS, CORP: CORP, CORP_SECTIONS: CORP_SECTIONS, CORP_MAX: CORP_MAX,
    RATING_OF: RATING_OF, riskRating: riskRating, indicator: indicator,
    card: card, risk: risk, corporate: corporate, checkCorp: checkCorp, store: store
  };
})(window);
