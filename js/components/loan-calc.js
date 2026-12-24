/* =============================================================================
 * LOS — LOAN CALCULATOR (plain functions, no DOM)
 * -----------------------------------------------------------------------------
 *   LOS.loanCalc.simulate(P, months, freq, rate, type, firstDate[, method])
 *        → { rows, n, ppy, irr }   repayment schedule (BRD §13.2.5, §15.6.3)
 *   LOS.loanCalc.stepped(P, freq, rate, bands, firstDate)
 *        → { rows, n, ppy, irr, factors }   step-up / step-down plan (SF-98)
 *        bands: [{ count, pct }] — pct = % change from the previous band
 *        (ignored on the first band); the base instalment is solved so the
 *        instalments repay P (reducing balance); last instalment clears it.
 *   LOS.loanCalc.freeFormat(P, rate, lines, fromDate, basis)
 *        → { rows, n, leftover, annualIrr }   free-format (uneven) plan (SF-98)
 *        lines: [{ due, principal }] in date order; interest on the balance for
 *        the actual days since the previous date (fromDate first) ÷ basis
 *        (365 or 360, region pack). leftover = balance not repaid.
 *   LOS.loanCalc.daysBetween(isoA, isoB)
 *   LOS.loanCalc.breakdown(rows)
 *        → { firstInstalment, principal, interest, total, interestPct }
 *   LOS.loanCalc.addPeriods(iso, freq, k)   date k repayment periods later
 *   LOS.loanCalc.sliderStep(min, max)       "nice" slider step (~200 stops)
 *   LOS.loanCalc.rateBand(schemeRate)       what-if rate slider range (OQ-29)
 *
 * Standard: equal instalments (rounded to whole currency units, last one adjusts).
 * Balloon: 30% of the amount is paid with the last instalment.
 * Flexi: equal principal + interest on the balance (instalments decrease).
 * Bullet: interest each period, the whole principal with the last instalment.
 * method "flat": interest on the original amount for the whole term, spread
 * evenly (equal instalments); default "reducing" (interest on the balance).
 *
 * Unit tested in tests/loan-calc.test.js.
 * ========================================================================== */
(function (window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};

  var PERIODS = { daily: 365, weekly: 52, fortnightly: 26, monthly: 12 };
  var STEP_DAYS = { daily: 1, weekly: 7, fortnightly: 14 };
  var BALLOON_PCT = 0.3;

  function round2(n) { return Math.round(n * 100) / 100; }
  function isoOf(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function parseIso(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }

  /** Date `k` repayment periods after `iso` (monthly keeps the day, clamped to month end) */
  function addPeriods(iso, freq, k) {
    var d = parseIso(iso);
    if (freq === "monthly") {
      var day = d.getDate();
      var target = new Date(d.getFullYear(), d.getMonth() + k, 1);
      var last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(day, last));
      return isoOf(target);
    }
    d.setDate(d.getDate() + k * STEP_DAYS[freq]);
    return isoOf(d);
  }

  function simulate(P, months, freq, rate, type, firstDate, method) {
    var ppy = PERIODS[freq];
    var n = Math.max(1, Math.round(months * ppy / 12));
    var r = rate / 100 / ppy;
    var balloon = type === "balloon" ? round2(P * BALLOON_PCT) : 0;
    var inst = r === 0 ? Math.round((P - balloon) / n)
      : Math.round((P - balloon / Math.pow(1 + r, n)) * r / (1 - Math.pow(1 + r, -n)));
    var flat = method === "flat";
    var flatInterest = round2(P * rate / 100 * n / ppy);
    if (flat) inst = Math.round((P + flatInterest) / n);
    var rows = [], bal = P, cumP = 0, cumI = 0;
    for (var i = 1; i <= n; i++) {
      var interest = flat ? round2(i === n ? flatInterest - cumI : flatInterest / n) : round2(bal * r), principal, amt;
      if (i === n) { principal = round2(bal); amt = round2(principal + interest); }
      else if (type === "bullet") { principal = 0; amt = interest; }
      else if (flat) { principal = round2(inst - interest); amt = inst; }
      else if (type === "flexi") { principal = round2(P / n); amt = round2(principal + interest); }
      else { principal = round2(inst - interest); amt = inst; }
      bal = round2(bal - principal);
      cumP = round2(cumP + principal);
      cumI = round2(cumI + interest);
      rows.push({ no: i, due: addPeriods(firstDate, freq, i - 1), amount: amt, principal: principal, interest: interest, balance: Math.max(0, bal), cumPrincipal: cumP, cumInterest: cumI });
    }
    return { rows: rows, n: n, ppy: ppy, irr: periodicIrr(P, rows) };
  }

  /** Periodic IRR of the amount financed vs evenly spaced instalments (bisection) */
  function periodicIrr(P, rows) {
    var lo = 0, hi = 1;
    for (var k = 0; k < 200; k++) {
      var mid = (lo + hi) / 2, pv = 0;
      rows.forEach(function (row, j) { pv += row.amount / Math.pow(1 + mid, j + 1); });
      if (pv > P) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function daysBetween(a, b) { return Math.round((parseIso(b) - parseIso(a)) / 86400000); }

  /** Instalment factor of each period: 1 for the first band, then × (1 + pct/100) per band */
  function stepFactors(bands) {
    var f = [], cur = 1;
    (bands || []).forEach(function (b, k) {
      if (k > 0) cur = cur * (1 + (Number(b.pct) || 0) / 100);
      for (var i = 0; i < (Number(b.count) || 0); i++) f.push(cur);
    });
    return f;
  }

  function stepped(P, freq, rate, bands, firstDate) {
    var ppy = PERIODS[freq], r = rate / 100 / ppy, f = stepFactors(bands), n = f.length;
    if (!n) return { rows: [], n: 0, ppy: ppy, irr: 0, factors: [] };
    // PV of the factors at the periodic rate → base instalment
    var pv = f.reduce(function (s, x, i) { return s + (r === 0 ? x : x / Math.pow(1 + r, i + 1)); }, 0);
    var base = P / pv;
    var rows = [], bal = P, cumP = 0, cumI = 0;
    for (var i = 0; i < n; i++) {
      var interest = round2(bal * r), amt, principal;
      if (i === n - 1) { principal = round2(bal); amt = round2(principal + interest); }
      else { amt = Math.round(base * f[i]); principal = round2(amt - interest); }
      bal = round2(bal - principal);
      cumP = round2(cumP + principal);
      cumI = round2(cumI + interest);
      rows.push({ no: i + 1, due: addPeriods(firstDate, freq, i), amount: amt, principal: principal, interest: interest, balance: Math.max(0, bal), cumPrincipal: cumP, cumInterest: cumI });
    }
    return { rows: rows, n: n, ppy: ppy, irr: periodicIrr(P, rows), factors: f };
  }

  function freeFormat(P, rate, lines, fromDate, basis) {
    basis = basis || 365;
    var rows = [], bal = P, cumP = 0, cumI = 0, prev = fromDate;
    (lines || []).forEach(function (ln, i) {
      var days = Math.max(0, daysBetween(prev, ln.due));
      var interest = round2(Math.max(0, bal) * rate / 100 * days / basis);
      var principal = round2(Number(ln.principal) || 0);
      bal = round2(bal - principal);
      cumP = round2(cumP + principal);
      cumI = round2(cumI + interest);
      rows.push({ no: i + 1, due: ln.due, days: days, amount: round2(principal + interest), principal: principal, interest: interest, balance: bal, cumPrincipal: cumP, cumInterest: cumI });
      prev = ln.due;
    });
    // Annual IRR on actual days (XIRR, bisection)
    var lo = 0, hi = 10;
    for (var k = 0; k < 200 && rows.length; k++) {
      var mid = (lo + hi) / 2, pv = 0;
      rows.forEach(function (row) { pv += row.amount / Math.pow(1 + mid, daysBetween(fromDate, row.due) / 365); });
      if (pv > P) lo = mid; else hi = mid;
    }
    return { rows: rows, n: rows.length, leftover: bal, annualIrr: rows.length ? (lo + hi) / 2 : 0 };
  }

  /** Principal vs interest split of a schedule (drives the simulator doughnut) */
  function breakdown(rows) {
    var interest = rows.length ? rows[rows.length - 1].cumInterest : 0;
    // Same figure as "Total Amount To Be Paid" (sum of instalments)
    var total = round2(rows.reduce(function (s, r) { return s + r.amount; }, 0));
    return {
      firstInstalment: rows.length ? rows[0].amount : 0,
      principal: round2(total - interest),
      interest: interest,
      total: total,
      interestPct: total > 0 ? Math.round(interest / total * 1000) / 10 : 0
    };
  }

  /** A round step (1 / 2 / 2.5 / 5 × 10^k) giving about 200 stops between min and max */
  function sliderStep(min, max) {
    var raw = (max - min) / 200;
    if (!(raw > 0)) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var nice = [1, 2, 2.5, 5, 10].filter(function (m) { return m * mag >= raw; })[0] * mag;
    return Math.max(1, nice);
  }

  // What-if rate band (SF-09 / OQ-29): scheme rate ± RATE_BAND points, 0.25 steps,
  // never below 0. The lower end stays on the scheme rate's 0.25 grid, so the
  // slider can always return exactly to the scheme rate.
  var RATE_BAND = 5, RATE_STEP = 0.25;
  function rateBand(rate) {
    var below = Math.floor(Math.min(rate, RATE_BAND) / RATE_STEP) * RATE_STEP;
    return { min: round2(rate - below), max: round2(rate + RATE_BAND), step: RATE_STEP, base: rate };
  }

  LOS.loanCalc = {
    PERIODS: PERIODS,
    round2: round2,
    addPeriods: addPeriods,
    simulate: simulate,
    stepped: stepped,
    stepFactors: stepFactors,
    freeFormat: freeFormat,
    daysBetween: daysBetween,
    breakdown: breakdown,
    sliderStep: sliderStep,
    rateBand: rateBand
  };

})(window);
