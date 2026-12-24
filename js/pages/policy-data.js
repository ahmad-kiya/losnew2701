/* =============================================================================
 * DATA — Policy Check, deviations and Policy Exceptions
 * BRD §15.8.1, §15.9.4.2 · SF-109, SF-110, SF-116 · OQ-113, OQ-116, OQ-117
 * -----------------------------------------------------------------------------
 *   LOS_POLICY.RULES                 Business Policy Rule Master (client overlay sample)
 *   LOS_POLICY.LEVELS                Level of Authority (BRD approval matrix)
 *   LOS_POLICY.evaluate(facts)       → [{ code, status: pass | fail | na, value }]
 *   LOS_POLICY.run(rec, facts, user, at)  new results; deviations of rules that pass are dropped
 *   LOS_POLICY.rows(rec)             results with the rule and Fail-Deviated
 *   LOS_POLICY.overall(rec)          "approve" | "reject" | "" (not run)
 *   LOS_POLICY.knockOuts(rec)        failed knock-out rules (the application can only be declined)
 *   LOS_POLICY.deviate(rec, codes, reason, who, cust)   → errors key or ""
 *   LOS_POLICY.raiseScore(rec, rating, who, cust)       High risk → exception (SF-111)
 *   LOS_POLICY.addException / decide / checkException
 *   LOS_POLICY.blocking(rec)         key why Credit Assessment cannot approve, or ""
 *   LOS_POLICY.deviated(rec)         an exception is still open (stage shown Deviated)
 *   LOS_POLICY.deviationsField(rec)  Pre-Disbursement Deviations: none | approved | pending
 *   LOS_POLICY.store.get / save(appId, rec)
 *
 * facts: LOS_APP.creditFacts(v) — plain values only (see app-data.js).
 * Record: { runAt, runBy, results: [{ code, status, value }],
 *           deviations: { code: { reason, by, at } },
 *           exceptions: [{ id, source: policy | score | manual, code, custType,
 *             custName, level, remarks, status, raisedBy, raisedAt,
 *             decidedBy, decidedAt, decisionRemarks, belowLevel }] }
 * Roles are shown, not enforced (OQ-15): a decision by a user below the
 * rule's level is kept and flagged.
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------ Client overlay */
  // BRD approval matrix (§16.2): L1 Credit Managers … L4 CEO
  var LEVELS = ["L1", "L2", "L3A", "L3B", "L4"];
  var OVERLAY = {
    maxAgeAtMaturity: 65, minAge: 18, idrCap: 0.5, exposureLimit: 30000000, minYearsEmployed: 1, minBureauScore: 650, maxDpd: 30,
    scoreLevel: "L2",
    userLevels: { "John Mathew": "L1" }
  };
  var TYPES = ["internal", "regulatory"];
  var DIMS = ["customerInfo", "income", "collateral", "exposure", "employment", "kyc", "credit"];
  var STATUS = ["pending", "recommended", "approved", "rejected", "waived"];

  function has(x) { return x !== null && x !== undefined && !(typeof x === "number" && isNaN(x)); }
  function test(ok, value) { return { status: ok ? "pass" : "fail", value: value }; }
  var NA = { status: "na", value: null };

  //   unit: pct | money | years | yesNo | num — how the value is shown
  //   vars(): values for the criteria text pol.crit.<code>
  var RULES = [
    { code: "P01", type: "internal", dim: "customerInfo", sub: "ageMaturity", level: "L1", unit: "years",
      vars: function () { return { max: OVERLAY.maxAgeAtMaturity }; },
      eval: function (f) { return f.category !== "individual" || !has(f.ageAtMaturity) ? NA : test(f.ageAtMaturity <= OVERLAY.maxAgeAtMaturity, f.ageAtMaturity); } },
    { code: "P02", type: "regulatory", dim: "customerInfo", sub: "minAge", level: "L4", knockOut: true, unit: "years",
      vars: function () { return { min: OVERLAY.minAge }; },
      eval: function (f) { return f.category !== "individual" || !has(f.age) ? NA : test(f.age >= OVERLAY.minAge, f.age); } },
    { code: "P03", type: "regulatory", dim: "income", sub: "idrCap", level: "L4", knockOut: true, unit: "pct",
      vars: function () { return { max: Math.round(OVERLAY.idrCap * 100) }; },
      eval: function (f) { return !has(f.idr) ? NA : test(f.idr <= OVERLAY.idrCap, f.idr); } },
    { code: "P04", type: "internal", dim: "income", sub: "serviceability", level: "L1", unit: "yesNo",
      vars: function (f) { return { max: f.maxIdr, nws: f.minNws }; },
      eval: function (f) { return f.serviceable === null || f.serviceable === undefined ? NA : test(f.serviceable, f.serviceable ? "yes" : "no"); } },
    { code: "P05", type: "internal", dim: "collateral", sub: "coverage", level: "L2", unit: "pct",
      vars: function (f) { return { min: Math.round((f.minCover || 0) * 100) }; },
      eval: function (f) { return !f.secured || !f.minCover ? NA : test((f.coverage || 0) >= f.minCover, f.coverage || 0); } },
    { code: "P06", type: "internal", dim: "exposure", sub: "exposureLimit", level: "L3B", unit: "money",
      vars: function () { return { max: OVERLAY.exposureLimit }; },
      eval: function (f) { return !has(f.exposure) ? NA : test(f.exposure <= OVERLAY.exposureLimit, f.exposure); } },
    { code: "P07", type: "internal", dim: "employment", sub: "experience", level: "L1", unit: "years",
      vars: function () { return { min: OVERLAY.minYearsEmployed }; },
      eval: function (f) { return !has(f.yearsEmployed) ? NA : test(f.yearsEmployed >= OVERLAY.minYearsEmployed, f.yearsEmployed); } },
    { code: "P08", type: "regulatory", dim: "kyc", sub: "idValid", level: "L2", unit: "yesNo",
      vars: function () { return {}; },
      eval: function (f) { return test(!f.idExpired, f.idExpired ? "no" : "yes"); } },
    { code: "P09", type: "regulatory", dim: "kyc", sub: "blacklist", level: "L4", knockOut: true, unit: "yesNo",
      vars: function () { return {}; },
      eval: function (f) { return test(!f.blacklisted, f.blacklisted ? "yes" : "no"); } },
    { code: "P10", type: "internal", dim: "credit", sub: "bureauScore", level: "L1", unit: "num",
      vars: function () { return { min: OVERLAY.minBureauScore }; },
      eval: function (f) { return !has(f.bureauScore) ? NA : test(f.bureauScore >= OVERLAY.minBureauScore, f.bureauScore); } },
    { code: "P11", type: "internal", dim: "credit", sub: "writtenOff", level: "L4", knockOut: true, unit: "num",
      vars: function () { return {}; },
      eval: function (f) { return !f.bureauFetched ? NA : test(!f.writtenOff, f.writtenOff || 0); } },
    { code: "P12", type: "internal", dim: "credit", sub: "arrears", level: "L1", unit: "num",
      vars: function () { return { max: OVERLAY.maxDpd }; },
      eval: function (f) { return !f.bureauFetched || !has(f.worstDpd) ? NA : test(f.worstDpd <= OVERLAY.maxDpd, f.worstDpd); } }
  ];
  // Pseudo rule for a High credit score (SF-111)
  var SCORE_RULE = { code: "SCORE", type: "internal", dim: "credit", sub: "riskScore", level: OVERLAY.scoreLevel, unit: "num", vars: function () { return {}; } };
  function rule(code) { return code === "SCORE" ? SCORE_RULE : RULES.filter(function (r) { return r.code === code; })[0] || null; }
  function rank(level) { return LEVELS.indexOf(level); }
  function userLevel(name) { return OVERLAY.userLevels[name] || ""; }
  function belowLevel(user, level) { var u = userLevel(user); return !u || rank(u) < rank(level); }

  /* ---------------------------------------------------------- Evaluate */
  function evaluate(facts) {
    return RULES.map(function (r) { var x = r.eval(facts || {}); return { code: r.code, status: x.status, value: x.value, vars: r.vars(facts || {}) }; });
  }
  function blank() { return { runAt: "", runBy: "", results: [], deviations: {}, exceptions: [] }; }

  function run(rec, facts, who, at) {
    rec = rec || blank();
    rec.results = evaluate(facts);
    rec.runAt = at;
    rec.runBy = who || "";
    // A rule that now passes needs no deviation; its open exception goes too
    Object.keys(rec.deviations).forEach(function (code) {
      var r = rec.results.filter(function (x) { return x.code === code; })[0];
      if (r && r.status === "fail") return;
      delete rec.deviations[code];
      rec.exceptions = rec.exceptions.filter(function (e) { return !(e.source === "policy" && e.code === code && isOpen(e)); });
    });
    return rec;
  }

  function rows(rec) {
    return ((rec && rec.results) || []).map(function (x) {
      var r = rule(x.code), dev = rec.deviations[x.code];
      return { code: x.code, type: r.type, dim: r.dim, sub: r.sub, knockOut: !!r.knockOut, level: r.level, unit: r.unit, vars: x.vars || r.vars({}),
        value: x.value, status: x.status === "fail" && dev ? "failDeviated" : x.status, deviation: dev || null };
    });
  }
  function knockOuts(rec) { return rows(rec).filter(function (r) { return r.knockOut && r.status === "fail"; }); }
  function overall(rec) {
    if (!rec || !rec.runAt) return "";
    return rows(rec).some(function (r) { return r.status === "fail"; }) ? "reject" : "approve";
  }
  function canDeviate(row) { return row.status === "fail" && !row.knockOut; }

  /* ---------------------------------------------------------- Exceptions */
  function isOpen(e) { return e.status === "pending" || e.status === "recommended"; }
  function nextId(rec) { return rec.exceptions.reduce(function (m, e) { return Math.max(m, e.id || 0); }, 0) + 1; }
  function newException(rec, src, code, cust, who, at, remarks) {
    var r = rule(code);
    return { id: nextId(rec), source: src, code: code, custType: cust.custType || "primary", custName: cust.custName || "",
      level: r.level, remarks: remarks || "", status: "pending", raisedBy: who || "", raisedAt: at || "",
      decidedBy: "", decidedAt: "", decisionRemarks: "", belowLevel: false };
  }

  /** Deviate failed rules: reason required; knock-outs cannot be deviated */
  function deviate(rec, codes, reason, who, at, cust) {
    if (!String(reason || "").trim()) return "pol.err.reason";
    var list = rows(rec).filter(function (r) { return codes.indexOf(r.code) > -1; });
    if (!list.length) return "pol.err.select";
    if (list.some(function (r) { return r.knockOut; })) return "pol.err.knockOut";
    if (list.some(function (r) { return r.status !== "fail"; })) return "pol.err.notFailed";
    list.forEach(function (r) {
      rec.deviations[r.code] = { reason: String(reason).trim(), by: who || "", at: at || "" };
      rec.exceptions.push(newException(rec, "policy", r.code, cust || {}, who, at, String(reason).trim()));
    });
    return "";
  }

  /** A High credit score raises an exception; a better score drops an open one */
  function raiseScore(rec, rating, who, at, cust) {
    var open = rec.exceptions.filter(function (e) { return e.source === "score" && isOpen(e); });
    if (rating === "high") {
      if (!open.length && !rec.exceptions.some(function (e) { return e.source === "score" && e.status !== "rejected"; }))
        rec.exceptions.push(newException(rec, "score", "SCORE", cust || {}, who, at, ""));
    } else {
      rec.exceptions = rec.exceptions.filter(function (e) { return !(e.source === "score" && isOpen(e)); });
    }
    return rec;
  }

  function checkException(x, rec) {
    var e = {};
    ["custType", "custName", "policyType", "code", "remarks"].forEach(function (k) { if (!String(x[k] || "").trim()) e[k] = "fm.required"; });
    if (!e.code && !rule(x.code)) e.code = "fm.required";
    if (!e.code && rec && rec.exceptions.some(function (o) { return o.code === x.code && o.custName === x.custName && isOpen(o) && o.id !== x.id; })) e.code = "pol.err.duplicate";
    return e;
  }
  function addException(rec, x, who, at) {
    var e = checkException(x, rec);
    if (Object.keys(e).length) return e;
    rec.exceptions.push(newException(rec, "manual", x.code, x, who, at, String(x.remarks).trim()));
    return {};
  }
  /** Decide (or change) an exception's status; remarks required for Rejected / Waived */
  function decide(rec, id, status, remarks, who, at) {
    var ex = rec.exceptions.filter(function (e) { return e.id === id; })[0];
    if (!ex) return { status: "fm.required" };
    if (STATUS.indexOf(status) < 0) return { status: "fm.required" };
    if ((status === "rejected" || status === "waived") && !String(remarks || "").trim()) return { decisionRemarks: "pol.err.decisionRemarks" };
    ex.status = status;
    ex.decisionRemarks = String(remarks || "").trim();
    if (status === "pending") { ex.decidedBy = ""; ex.decidedAt = ""; ex.belowLevel = false; }
    else { ex.decidedBy = who || ""; ex.decidedAt = at || ""; ex.belowLevel = belowLevel(who, ex.level); }
    return {};
  }

  function blocking(rec) {
    if (!rec) return "";
    if (knockOuts(rec).length) return "pol.err.knockOutBlock";
    if (rec.exceptions.some(function (e) { return e.status === "rejected"; })) return "pol.err.rejected";
    if (rec.exceptions.some(isOpen)) return "pol.err.pending";
    return "";
  }
  function deviated(rec) { return !!rec && rec.exceptions.some(isOpen); }
  function deviationsField(rec) {
    if (!rec || !rec.exceptions.length) return "none";
    return rec.exceptions.every(function (e) { return e.status === "approved" || e.status === "waived"; }) ? "approved" : "pending";
  }

  /* ---------------------------------------------------------------- Seed */
  /**
   * An application past Preliminary had its check run then: failed rules
   * were deviated with the reason given, and the exceptions decided as the
   * demo data says. o: { facts, at, by, approver, reasons: { code: text },
   * status: "approved" | "pending" (default approved) }
   */
  function seed(o) {
    var rec = run(blank(), o.facts, o.by, o.at);
    var cust = { custType: "primary", custName: o.custName || "" };
    rows(rec).forEach(function (r) {
      if (!canDeviate(r)) return;
      deviate(rec, [r.code], (o.reasons && o.reasons[r.code]) || o.reason || "Mitigated: see the credit memo.", o.by, o.at, cust);
    });
    rec.exceptions.forEach(function (e) {
      var st = (o.statuses && o.statuses[e.code]) || o.status || "approved";
      if (st !== "pending") decide(rec, e.id, st, st === "approved" ? "" : "Demo", o.approver || "John Mathew", o.at);
    });
    return rec;
  }

  /* ---------------------------------------------------------------- Store */
  var KEY = "los.policy", LEAD_VERSION_KEY = "los.leads.version";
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

  window.LOS_POLICY = {
    RULES: RULES, SCORE_RULE: SCORE_RULE, LEVELS: LEVELS, TYPES: TYPES, DIMS: DIMS, STATUS: STATUS, OVERLAY: OVERLAY,
    rule: rule, rank: rank, userLevel: userLevel, belowLevel: belowLevel,
    evaluate: evaluate, blank: blank, run: run, rows: rows, overall: overall, knockOuts: knockOuts, canDeviate: canDeviate,
    isOpen: isOpen, deviate: deviate, raiseScore: raiseScore, checkException: checkException, addException: addException, decide: decide,
    blocking: blocking, deviated: deviated, deviationsField: deviationsField, seed: seed, store: store
  };
})(window);
