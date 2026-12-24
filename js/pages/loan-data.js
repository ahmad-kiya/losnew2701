/* =============================================================================
 * LOAN DETAILS — the facility of an application (BRD §15.6.3): lists, defaults,
 * calculation, checks, store · SF-84…89 (OQ-99…102)
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/loan-rules.test.js. The
 * schedule comes from LOS.loanCalc (js/components/loan-calc.js, D4).
 *
 *   LOS_LOAN.defaults(ctx)          new record from the lead and the scheme
 *   LOS_LOAN.calc(rec, ctx)         { finance, n, rows, inst, last, total, interest,
 *                                     effective, irr, maturity, ageAtMaturity,
 *                                     collateralPrice, ltv, links }
 *   LOS_LOAN.check(rec, ctx, today) { field: errorKey } (vars in .vars)
 *   LOS_LOAN.seed(ctx, src) / store.get / save(appId[, rec])
 *
 * Step-Up & Step-Down and Free-Format plans (SF-96…99, OQ-106…108):
 *   LOS_LOAN.stepsOf(rec, n)        the record's bands, else defaultSteps(n)
 *   LOS_LOAN.linesOf(rec)           the record's lines, else linesFromEquated(rec)
 *   LOS_LOAN.checkSteps(rec, ctx)   { errors: [{ key, vars, row }], warnings: [..] }
 *   LOS_LOAN.checkLines(rec, ctx)   { errors: [..], warnings: [..] }
 *   LOS_LOAN.stepAllowed(scheme)    the scheme offers step plans
 *   LOS_LOAN.region()               region pack (dayBasis for uneven dates)
 *
 * ctx: { amount, tenure, deposit (lead), scheme: { code, amount: [min, max],
 *   tenure: [min, max], rate, varRate }, schemes: [..], category, dob,
 *   assets: [Asset Details records], secured (bool), today }
 * Record: { scheme, rateType, amount, tenure, purpose, deposit, depositTo,
 *   repayType, freq, calcOn, startDate, disbDate, firstDate, graceDays,
 *   graceCharges, fixedRate, varRate, steps: [{ count, pct }],
 *   lines: [{ due, principal }] }
 * Required Amount = what the customer needs (lead amount + deposit); the
 * amount financed = Required Amount − Deposit (the lead's loan amount), so the
 * seeded terms do not change.
 * ========================================================================== */
(function (window) {
  "use strict";

  var PURPOSE = ["purchase", "construction", "renovation", "refinance", "startUp", "expansion", "workingCapital", "other"];
  var DEPOSIT_TO = ["mfl", "dealer"];
  var REPAY_TYPE = ["equated", "balloon", "bullet", "stepped", "freeFormat"];
  var SOON_TYPES = [];                       // repayment types not built yet
  var PLAN_TYPES = ["stepped", "freeFormat"]; // instalments from a sub-screen plan
  var FREQ = ["monthly", "fortnightly", "weekly", "daily"];
  var CALC_ON = ["reducing", "flat"];
  var RATE_TYPE = ["fixed", "flexi"];
  var LABEL = { PURPOSE: "ln.purpose.", DEPOSIT_TO: "ln.depositTo.", REPAY_TYPE: "ln.repay.", FREQ: "ln.freq.", CALC_ON: "ln.calcOn.", RATE_TYPE: "ln.rateType." };

  // Client overlay (MFL, sample; OQ-101): rate band around the scheme rate and
  // the age limit at maturity (individuals)
  var OVERLAY = { rateBelow: 2, rateAbove: 5, maxAgeAtMaturity: 65,
    // Step plans (OQ-108): change per step, % of the previous band
    stepMin: -50, stepMax: 100 };

  // Region pack: day-count basis for interest between uneven dates (OQ-107)
  var REGIONS = { in: { dayBasis: 365 }, ae: { dayBasis: 360 }, es: { dayBasis: 360 } };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  function LC() { return window.LOS && window.LOS.loanCalc; }
  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayIso() { return isoDate(new Date()); }
  function addDays(iso, n) { var p = iso.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() + n); return isoDate(d); }
  function years(fromIso, toIso) {
    if (!fromIso || !toIso) return null;
    var a = fromIso.split("-").map(Number), b = toIso.split("-").map(Number);
    var y = b[0] - a[0];
    if (b[1] < a[1] || (b[1] === a[1] && b[2] < a[2])) y -= 1;
    return y;
  }

  /** A new record: the lead's amounts and the scheme's rate; dates from today */
  function defaults(ctx) {
    var today = ctx.today || todayIso(), sc = ctx.scheme || {};
    return {
      scheme: sc.code || "", rateType: "fixed",
      amount: round2(num(ctx.amount) + num(ctx.deposit)), tenure: num(ctx.tenure) || "", purpose: "",
      deposit: num(ctx.deposit), depositTo: num(ctx.deposit) > 0 ? "mfl" : "",
      repayType: "equated", freq: "monthly", calcOn: "reducing",
      startDate: today, disbDate: today, firstDate: LC().addPeriods(today, "monthly", 1),
      graceDays: 0, graceCharges: 0, fixedRate: num(sc.rate), varRate: 0,
      steps: [], lines: []
    };
  }

  /* ------------------------------------------------------ Plans (SF-96…99) */
  function stepAllowed(sc) { return !!(sc && sc.stepAllowed); }
  function schemeOf(rec, ctx) {
    ctx = ctx || {};
    return (ctx.schemes || []).filter(function (s) { return s.code === rec.scheme; })[0] || ctx.scheme || null;
  }
  /** Number of instalments the tenure gives at the record's frequency */
  function periods(rec) {
    var ppy = LC().PERIODS[rec.freq], tenure = num(rec.tenure);
    return ppy && tenure > 0 ? Math.max(1, Math.round(tenure * ppy / 12)) : 0;
  }
  /** Two bands: the first half level, then +10% */
  function defaultSteps(n) {
    if (n < 2) return n ? [{ count: n, pct: 0 }] : [];
    var a = Math.floor(n / 2);
    return [{ count: a, pct: 0 }, { count: n - a, pct: 10 }];
  }
  function stepsOf(rec, n) {
    return rec.steps && rec.steps.length ? rec.steps.map(function (b) { return { count: b.count, pct: b.pct }; }) : defaultSteps(n === undefined ? periods(rec) : n);
  }
  /** Lines of the equated schedule (due date + principal): Generate from Equated */
  function linesFromEquated(rec) {
    var n = periods(rec), fin = finance(rec);
    if (!n || fin <= 0 || !rec.firstDate) return [];
    var sim = LC().simulate(fin, num(rec.tenure), rec.freq, effective(rec), "standard", rec.firstDate, "reducing");
    return sim.rows.map(function (r) { return { due: r.due, principal: r.principal }; });
  }
  function linesOf(rec) {
    return rec.lines && rec.lines.length ? rec.lines.map(function (l) { return { due: l.due, principal: l.principal }; }) : linesFromEquated(rec);
  }
  /** Date of the last instalment the tenure allows */
  function lastAllowed(rec) {
    var n = periods(rec);
    return n && rec.firstDate ? LC().addPeriods(rec.firstDate, rec.freq, n - 1) : "";
  }

  function effective(rec) { return round2(num(rec.fixedRate) + num(rec.varRate)); }
  function finance(rec) { return round2(num(rec.amount) - num(rec.deposit)); }

  /** Calculated fields and the repayment schedule (null rows when inputs are missing) */
  function calc(rec, ctx) {
    var out = { finance: finance(rec), effective: effective(rec), n: 0, rows: [], inst: null, last: null, total: null, interest: null, irr: null,
      maturity: "", ageAtMaturity: null, collateralPrice: 0, ltv: null, links: [] };
    var assets = (ctx && ctx.assets) || [];
    out.collateralPrice = round2(assets.reduce(function (s, a) { return s + num(a.value); }, 0));
    var ppy = LC().PERIODS[rec.freq];
    var tenure = num(rec.tenure);
    if (ppy && tenure > 0) out.n = Math.max(1, Math.round(tenure * ppy / 12));
    var ok = out.finance > 0 && out.n > 0 && rec.firstDate && rec.repayType && SOON_TYPES.indexOf(rec.repayType) < 0;
    var sim = null;
    if (ok && rec.repayType === "stepped") {
      // Bands that do not cover every instalment give no schedule (checkSteps says why)
      var bands = stepsOf(rec, out.n);
      out.steps = bands;
      if (bands.reduce(function (s, b) { return s + num(b.count); }, 0) === out.n) sim = LC().stepped(out.finance, rec.freq, out.effective, bands, rec.firstDate);
    } else if (ok && rec.repayType === "freeFormat") {
      out.lines = linesOf(rec);
      // A line without a due date gives no schedule (checkLines says which)
      var ff = out.lines.some(function (l) { return blank(l.due); }) ? { rows: [] } : LC().freeFormat(out.finance, out.effective, out.lines, rec.disbDate || rec.startDate || rec.firstDate, region().dayBasis);
      if (ff.rows.length) {
        sim = { rows: ff.rows, ppy: ppy, irr: Math.pow(1 + ff.annualIrr, 1 / ppy) - 1 };
        out.n = ff.n;
        out.leftover = ff.leftover;
      }
    } else if (ok) {
      var type = rec.repayType === "equated" ? "standard" : rec.repayType;
      sim = LC().simulate(out.finance, tenure, rec.freq, out.effective, type, rec.firstDate, rec.calcOn);
    }
    if (sim && sim.rows.length) {
      var b = LC().breakdown(sim.rows);
      out.rows = sim.rows;
      out.inst = sim.rows[0].amount;
      out.last = sim.rows[sim.rows.length - 1].amount;
      out.total = b.total;
      out.interest = b.interest;
      out.irr = round2(sim.irr * sim.ppy * 100);
      out.maturity = sim.rows[sim.rows.length - 1].due;
    }
    if (ctx && ctx.category === "individual" && ctx.dob && out.maturity) out.ageAtMaturity = years(ctx.dob, out.maturity);
    // LTV = financing amount ÷ collateral value; per collateral by its share of the allocation
    if (out.collateralPrice > 0) out.ltv = round2(out.finance / out.collateralPrice * 100);
    var alloc = assets.reduce(function (s, a) { return s + num(a.value) * num(a.coverage) / 100; }, 0);
    out.links = assets.map(function (a) {
      var al = round2(num(a.value) * num(a.coverage) / 100);
      var share = alloc > 0 ? round2(out.finance * al / alloc) : 0;
      return { type: a.type, subType: a.subType, value: num(a.value), allocated: al, share: share, ltv: num(a.value) > 0 ? round2(share / num(a.value) * 100) : null, asset: a };
    });
    return out;
  }

  /** { field: errorKey }; e.vars[field] = values for the message */
  function check(rec, ctx, today) {
    var e = {}, vars = {};
    today = today || todayIso();
    ["scheme", "rateType", "amount", "tenure", "purpose", "repayType", "freq", "calcOn", "startDate", "disbDate", "firstDate", "fixedRate"].forEach(function (k) {
      if (blank(rec[k])) e[k] = "wiz.required";
    });
    if (num(rec.deposit) > 0 && blank(rec.depositTo)) e.depositTo = "wiz.required";
    if (!e.repayType && SOON_TYPES.indexOf(rec.repayType) > -1) e.repayType = "ln.err.soonType";
    var sc = schemeOf(rec, ctx);
    // Step / free-format plans: the sub-screen's own checks (SF-99)
    if (!e.repayType && rec.repayType === "stepped") {
      if (!stepAllowed(sc)) e.repayType = "lns.err.notAllowed";
      else if (checkSteps(rec, ctx).errors.length) e.repayType = "lns.err.plan";
    }
    if (!e.repayType && rec.repayType === "freeFormat" && checkLines(rec, ctx).errors.length) e.repayType = "lnf.err.plan";
    var fin = finance(rec);
    if (!e.amount && num(rec.deposit) < 0) e.deposit = "ln.err.min0";
    if (!e.amount && fin <= 0) e.deposit = "ln.err.deposit";
    else if (!e.amount && sc && sc.amount && (fin < sc.amount[0] || fin > sc.amount[1])) { e.amount = "ln.err.amount"; vars.amount = { min: sc.amount[0], max: sc.amount[1] }; }
    if (!e.tenure && sc && sc.tenure && (num(rec.tenure) < sc.tenure[0] || num(rec.tenure) > sc.tenure[1])) { e.tenure = "ln.err.tenure"; vars.tenure = { min: sc.tenure[0], max: sc.tenure[1] }; }
    if (!e.fixedRate && sc) {
      var lo = Math.max(0, round2(sc.rate - OVERLAY.rateBelow)), hi = round2(sc.rate + OVERLAY.rateAbove), eff = effective(rec);
      if (eff < lo || eff > hi) { e.varRate = "ln.err.rate"; vars.varRate = { min: lo, max: hi }; }
    }
    if (!e.disbDate && !e.startDate && rec.disbDate < rec.startDate) e.disbDate = "ln.err.disbBefore";
    if (!e.firstDate && !e.startDate && rec.firstDate <= rec.startDate) e.firstDate = "ln.err.firstAfter";
    if (num(rec.graceDays) < 0) e.graceDays = "ln.err.min0";
    if (num(rec.graceCharges) < 0) e.graceCharges = "ln.err.min0";
    var c = calc(rec, ctx);
    if (c.ageAtMaturity !== null && c.ageAtMaturity > OVERLAY.maxAgeAtMaturity) { e.tenure = e.tenure || "ln.err.age"; vars.tenure = vars.tenure || { max: OVERLAY.maxAgeAtMaturity, age: c.ageAtMaturity }; }
    // Secured sub products need the collateral first (Asset Details)
    if (ctx.secured && !(ctx.assets || []).length) e.collateral = "ln.err.noCollateral";
    if (Object.keys(e).length) e.vars = vars;
    return e;
  }

  /** Step plan checks (SF-96, OQ-106, OQ-108). row = band index (0-based) */
  function checkSteps(rec, ctx) {
    var out = { errors: [], warnings: [] }, sc = schemeOf(rec, ctx), n = periods(rec);
    var err = function (key, vars, row) { out.errors.push({ key: key, vars: vars || null, row: row === undefined ? null : row }); };
    if (!stepAllowed(sc)) err("lns.err.notAllowed");
    if (rec.calcOn !== "reducing") err("ln.err.reducingOnly");
    var bands = stepsOf(rec, n);
    if (!bands.length) { err("lns.err.none"); return out; }
    bands.forEach(function (b, i) {
      var c = Number(b.count);
      if (!(c >= 1) || Math.round(c) !== c) err("lns.err.count", null, i);
      if (i > 0) {
        var p = Number(b.pct);
        if (blank(b.pct) || !isFinite(p) || p < OVERLAY.stepMin || p > OVERLAY.stepMax) err("lns.err.pct", { min: OVERLAY.stepMin, max: OVERLAY.stepMax }, i);
      }
    });
    if (sc && stepAllowed(sc) && bands.length - 1 > num(sc.maxSteps)) err("lns.err.maxSteps", { max: num(sc.maxSteps) });
    var have = bands.reduce(function (s, b) { return s + num(b.count); }, 0);
    if (n && have !== n) err("lns.err.cover", { n: n, have: have });
    // Negative amortisation: an instalment below the interest due (warning only)
    if (!out.errors.length) {
      var c2 = calc(rec, ctx), neg = c2.rows.filter(function (r) { return r.principal < 0; })[0];
      if (neg) out.warnings.push({ key: "lns.warn.negAm", vars: { no: neg.no }, row: null });
    }
    return out;
  }

  /** Free-format plan checks (SF-97, OQ-107). row = line index (0-based) */
  function checkLines(rec, ctx) {
    var out = { errors: [], warnings: [] };
    var err = function (key, vars, row) { out.errors.push({ key: key, vars: vars || null, row: row === undefined ? null : row }); };
    if (rec.calcOn !== "reducing") err("ln.err.reducingOnly");
    var lines = linesOf(rec);
    if (lines.length < 2) { err("lnf.err.few"); return out; }
    lines.forEach(function (l, i) {
      if (blank(l.due)) err("lnf.err.due", null, i);
      else if (i > 0 && !blank(lines[i - 1].due) && l.due <= lines[i - 1].due) err("lnf.err.order", null, i);
      if (blank(l.principal) || !isFinite(Number(l.principal)) || Number(l.principal) < 0) err("lnf.err.principal", null, i);
    });
    if (rec.firstDate && !blank(lines[0].due) && lines[0].due !== rec.firstDate) err("lnf.err.first", { date: rec.firstDate }, 0);
    var last = lastAllowed(rec), lastDue = lines[lines.length - 1].due;
    if (last && !blank(lastDue) && lastDue > last) err("lnf.err.last", { date: last }, lines.length - 1);
    var total = round2(lines.reduce(function (s, l) { return s + num(l.principal); }, 0)), fin = finance(rec);
    if (total !== fin) err("lnf.err.total", { total: total, finance: fin, diff: round2(fin - total) });
    if (!out.errors.length && lines.some(function (l) { return num(l.principal) === 0; })) out.warnings.push({ key: "lnf.warn.interestOnly", vars: null, row: null });
    return out;
  }

  /** Record from the demo data: defaults + src (startIn: days from today) */
  function seed(ctx, src) {
    var today = ctx.today || todayIso();
    var r = defaults(ctx);
    if (!src) return r;
    Object.keys(src).forEach(function (k) { if (k !== "startIn" && k !== "freeLines") r[k] = src[k]; });
    if (src.startIn !== undefined) {
      r.startDate = addDays(today, src.startIn);
      r.disbDate = r.startDate;
      r.firstDate = LC().addPeriods(r.startDate, r.freq, 1);
    }
    // Free-format demo lines: [[periods after the first date, principal], …]
    if (src.freeLines) r.lines = src.freeLines.map(function (x) { return { due: LC().addPeriods(r.firstDate, r.freq, x[0]), principal: x[1] }; });
    return r;
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.loan";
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
    get: function (appId) { var r = readAll()[String(appId)]; return r ? JSON.parse(JSON.stringify(r)) : null; },
    save: function (appId, rec) { var all = readAll(); all[String(appId)] = JSON.parse(JSON.stringify(rec)); writeAll(all); return store.get(appId); },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_LOAN = {
    PURPOSE: PURPOSE, DEPOSIT_TO: DEPOSIT_TO, REPAY_TYPE: REPAY_TYPE, SOON_TYPES: SOON_TYPES, PLAN_TYPES: PLAN_TYPES, FREQ: FREQ, CALC_ON: CALC_ON, RATE_TYPE: RATE_TYPE,
    LABEL: LABEL, OVERLAY: OVERLAY, REGIONS: REGIONS, region: region,
    defaults: defaults, effective: effective, finance: finance, calc: calc, check: check, seed: seed, store: store,
    stepAllowed: stepAllowed, schemeOf: schemeOf, periods: periods, defaultSteps: defaultSteps, stepsOf: stepsOf,
    linesFromEquated: linesFromEquated, linesOf: linesOf, lastAllowed: lastAllowed, checkSteps: checkSteps, checkLines: checkLines
  };
})(window);
