/* =============================================================================
 * PAGE — Loan Details · Free-Format (views/loan-free-format.html?app=…)
 * SF-97 (screen), SF-99 (Repayment Type), SF-102 (chart) · OQ-107
 * -----------------------------------------------------------------------------
 * A repayment schedule entered by hand: Due Date and Principal per line are
 * edited in the grid; Days, Interest, Instalment and Balance are worked out
 * (LOS.loanCalc.freeFormat: interest on the balance for the actual days ÷ the
 * region pack's day basis). Generate from Equated fills the lines; Put
 * Remainder on Last Line closes the gap to the amount financed.
 * Shell: js/components/loan-plan.js. Data: the Loan Details record's lines
 * (LOS_LOAN.store). Replace with GET / PUT /api/applications/{appNo}/loan.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS, N = window.LOS_LOAN, A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };
  var money = function (n) { return n === null || n === undefined || n === "" ? "—" : A.fmt.money(n); };
  function round2(n) { return Math.round(n * 100) / 100; }
  function working(S) { var r = Object.assign({}, S.rec); r.lines = S.plan; return r; }

  LOS.loanPlan({
    type: "freeFormat",
    section: "loan.freeFormat",
    screenKey: "app.nav.freeFormat",
    read: function (rec) { return N.linesOf(rec); },
    write: function (rec, plan) { rec.lines = plan.map(function (l) { return { due: l.due, principal: l.principal }; }); },
    check: function (rec, ctx) { return N.checkLines(rec, ctx); },
    columns: function () {
      return [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "due", titleKey: "ln.s.due", sortable: false, format: function (d) { return d ? A.fmt.date(d) : ""; }, edit: { type: "date", required: true } },
        { key: "days", titleKey: "lnf.days", num: true, sortable: false },
        { key: "principal", titleKey: "ln.s.principal", num: true, sortable: false, format: money, edit: { type: "number", required: true, min: 0, precision: 2 } },
        { key: "interest", titleKey: "ln.s.interest", num: true, sortable: false, format: money },
        { key: "amount", titleKey: "ln.s.amount", num: true, sortable: false, format: money },
        { key: "balance", titleKey: "ln.s.balance", num: true, sortable: false, format: money }
      ];
    },
    rows: function (S) {
      var rows = S.last ? S.last.rows : [];
      return S.plan.map(function (l, i) {
        var r = rows[i];
        return { idx: i, sr: i + 1, due: l.due, principal: l.principal,
          days: r ? r.days : null, interest: r ? r.interest : null, amount: r ? r.amount : null, balance: r ? r.balance : null };
      });
    },
    // A new line one period after the last, no principal yet
    blankRow: function (S) {
      var last = S.plan[S.plan.length - 1];
      var due = last && last.due ? LOS.loanCalc.addPeriods(last.due, S.rec.freq || "monthly", 1) : S.rec.firstDate;
      return { due: due, principal: 0 };
    },
    note: function () { return t("lnf.note").replace("{basis}", N.region().dayBasis); },
    buttons: [
      { id: "lnfGenerate", click: function (S, api) {
        S.plan = N.linesFromEquated(working(S));
        api.recalc();
        LOS.toast({ type: "info", title: t("app.nav.freeFormat"), message: t("lnf.generated") });
      } },
      { id: "lnfRemainder", click: function (S, api) {
        var last = S.plan[S.plan.length - 1];
        if (!last) return;
        var sum = S.plan.reduce(function (s, l) { return s + (Number(l.principal) || 0); }, 0);
        var diff = round2(N.finance(S.rec) - sum);
        if (round2((Number(last.principal) || 0) + diff) < 0) {
          LOS.toast({ type: "error", title: t("app.nav.freeFormat"), message: t("lnf.err.principal") });
          return;
        }
        last.principal = round2((Number(last.principal) || 0) + diff);
        api.recalc();
        LOS.toast({ type: "info", title: t("app.nav.freeFormat"), message: t("lnf.remainderDone").replace("{diff}", api.money(diff)) });
      } }
    ]
  });

})(window.jQuery, window);
