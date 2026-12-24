/* =============================================================================
 * PAGE — Loan Details · Step-Up & Step-Down (views/loan-step.html?app=…)
 * SF-96 (screen), SF-99 (Repayment Type), SF-102 (chart) · OQ-106, OQ-108
 * -----------------------------------------------------------------------------
 * Bands of instalments: No. of Instalments and Change (%) from the band before
 * are edited in the grid; From / To and each band's instalment are worked out
 * (LOS.loanCalc.stepped: the base instalment repays the loan). The scheme must
 * allow steps (Is Step-Up Allowed?, Max Step Up). Shell: js/components/loan-plan.js.
 * Data: the Loan Details record's steps (LOS_LOAN.store). Replace with
 * GET / PUT /api/applications/{appNo}/loan.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS, N = window.LOS_LOAN, A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };
  var money = function (n) { return n === null || n === undefined ? "—" : A.fmt.money(n); };
  var O = N.OVERLAY;

  LOS.loanPlan({
    type: "stepped",
    section: "loan.stepUpDown",
    screenKey: "app.nav.stepUpDown",
    read: function (rec) { return N.stepsOf(rec); },
    write: function (rec, plan) { rec.steps = plan.map(function (b) { return { count: b.count, pct: b.pct }; }); },
    check: function (rec, ctx) { return N.checkSteps(rec, ctx); },
    columns: function () {
      return [
        { key: "band", titleKey: "lns.band", num: true, sortable: false },
        { key: "from", titleKey: "lns.from", num: true, sortable: false },
        { key: "to", titleKey: "lns.to", num: true, sortable: false },
        { key: "count", titleKey: "lns.count", num: true, sortable: false, edit: { type: "number", required: true, min: 1, precision: 0 } },
        { key: "pct", titleKey: "lns.pct", num: true, sortable: false, format: function (x) { return x === null ? "—" : Number(x).toFixed(2); },
          edit: { type: "number", required: true, min: O.stepMin, max: O.stepMax, precision: 2, when: function (r) { return r.idx > 0; } } },
        { key: "amount", titleKey: "ln.inst", num: true, sortable: false, format: money }
      ];
    },
    rows: function (S) {
      var at = 0, rows = S.last ? S.last.rows : [];
      return S.plan.map(function (b, i) {
        var c = Number(b.count) || 0, from = at + 1;
        at += c;
        var first = rows[from - 1];
        return { idx: i, band: i + 1, from: c ? from : null, to: c ? at : null, count: b.count, pct: i ? b.pct : null, amount: first ? first.amount : null };
      });
    },
    // A new band takes half of the last one, 10% up
    blankRow: function (S) {
      var last = S.plan[S.plan.length - 1];
      if (!last) return { count: N.periods(S.rec) || 1, pct: 0 };
      var c = Number(last.count) || 0, half = Math.floor(c / 2);
      if (half >= 1) { last.count = c - half; return { count: half, pct: 10 }; }
      return { count: 1, pct: 10 };
    },
    reset: function (S) { return N.defaultSteps(N.periods(S.rec)); },
    planNote: function (S) {
      var sc = N.schemeOf(S.rec, S.ctx);
      return N.stepAllowed(sc) ? t("lns.limits").replace("{max}", sc.maxSteps).replace("{min}", O.stepMin).replace("{maxPct}", O.stepMax) : t("lns.err.notAllowed");
    }
  });

})(window.jQuery, window);
