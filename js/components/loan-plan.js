/* =============================================================================
 * LOS — LOAN PLAN SCREEN: Loan Details › Step-Up & Step-Down and Free-Format
 * SF-96 (step), SF-97 (free format), SF-99 (type), SF-100 (flow), SF-102 (chart)
 * -----------------------------------------------------------------------------
 * The shell both plan screens share: Loan Terms (read-only, from Loan
 * Parameters), Calculation Result boxes, the plan grid (in-cell editing, Add /
 * Delete row), the instalment bar chart, the Repayment Schedule popup, Save /
 * section flow. The page script gives the plan's own parts:
 *
 *   LOS.loanPlan({
 *     type: "stepped" | "freeFormat",        // Repayment Type the screen is for
 *     section: "loan.stepUpDown",            // LOS_APP_NAV id (section flow)
 *     screenKey: "app.nav.stepUpDown",       // the screen's name
 *     read: function (rec) { return plan; }, // the plan (array) of a record
 *     write: function (rec, plan) {},        // put the plan on a record
 *     check: function (rec, ctx) {},        // LOS_LOAN.checkSteps / checkLines
 *     columns: function (S) { return [...]; },  // datatable columns (edit: {...})
 *     rows: function (S) { return [...]; },     // grid rows, each with idx
 *     blankRow: function (S) { return item; },  // Add Row
 *     reset: function (S) { return plan; },    // Reset Plan (optional)
 *     buttons: [{ id, click: function (S, api) {} }],  // extra plan buttons
 *     note: function (S) { return text; },      // text above the grid (optional)
 *     planNote: function (S) { return text; }   // limits line (optional)
 *   });
 *
 * S (state): { v, ctx, rec, plan, last (LOS_LOAN.calc), check }. Grid edits
 * change S.plan; everything follows on each change. Save writes the plan onto
 * the stored Loan Details record (LOS_LOAN.store). When the record's Repayment
 * Type is another one, the screen says so and offers to switch.
 * Needs: app-data.js, loan-calc.js, loan-data.js, datatable.js, charts.js,
 * section-flow.js. Markup ids: lnp* (views/loan-step.html, loan-free-format.html).
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = function (s) { return LOS.util.escapeHtml(s); };
  var DASH = "—";

  function fill(str, vars) {
    Object.keys(vars || {}).forEach(function (k) { str = str.split("{" + k + "}").join(vars[k]); });
    return str;
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function alertHtml(tone, icon, body) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body">' + body + "</div></div>";
  }

  LOS.loanPlan = function (cfg) {
    var A = window.LOS_APP, N = window.LOS_LOAN;
    var money = function (n) { return n === null || n === undefined || n === "" ? "" : A.fmt.money(n); };
    var pct = function (n) { return n === null || n === undefined ? DASH : Number(n).toFixed(2) + "%"; };
    var S = { v: null, ctx: null, rec: null, plan: [], last: null, check: { errors: [], warnings: [] }, active: false };
    var dt = null, schedDt = null, flow = null, chartMade = false;

    /** The working record: stored record + the plan as edited */
    function working() { var r = Object.assign({}, S.rec); cfg.write(r, S.plan); return r; }

    /** Message of a check item: amounts as money, dates as dates */
    function message(it) {
      var vars = {};
      Object.keys(it.vars || {}).forEach(function (k) {
        var x = it.vars[k];
        vars[k] = k === "total" || k === "finance" || k === "diff" ? money(x) : k === "date" ? A.fmt.date(x) : String(x);
      });
      var m = fill(t(it.key), vars);
      return it.row === null || it.row === undefined ? m : fill(t("lnp.row"), { no: it.row + 1 }) + ": " + m;
    }

    /* ------------------------------------------------------------ Render */
    function terms() {
      var r = S.rec, n = N.periods(r);
      $("#lnpTerms").html([
        ["ln.financeAmt", money(N.finance(r))],
        ["ln.tenure", r.tenure ? r.tenure + " " + t("ln.months").toLowerCase() : DASH],
        ["ln.freqLabel", r.freq ? t(N.LABEL.FREQ + r.freq) : DASH],
        ["ln.effective", pct(N.effective(r))],
        ["ln.firstDate", A.fmt.date(r.firstDate) || DASH],
        ["ln.n", n ? String(n) : DASH],
        ["ln.calcOnLabel", r.calcOn ? t(N.LABEL.CALC_ON + r.calcOn) : DASH]
      ].map(function (it) { return '<div class="app-facts__item"><dt>' + esc(t(it[0])) + "</dt><dd>" + esc(it[1]) + "</dd></div>"; }).join(""));
    }

    function totals() {
      var L = S.last, has = L && L.rows.length;
      var principal = S.plan.reduce(function (s, x) { return s + (Number(x.principal) || 0); }, 0);
      var vals = {
        first: has ? money(L.inst) : DASH, last: has ? money(L.last) : DASH,
        interest: has ? money(L.interest) : DASH, total: has ? money(L.total) : DASH,
        principal: money(Math.round(principal * 100) / 100),
        leftover: has && L.leftover !== undefined ? money(L.leftover) : DASH,
        maturity: has ? A.fmt.date(L.maturity) : DASH
      };
      $("[data-lnp-total]").each(function () { $(this).text(vals[$(this).data("lnpTotal")]); });
    }

    function alerts() {
      var c = S.check;
      $("#lnpPlanAlerts").html(
        (c.errors.length ? alertHtml("danger", "error", "<ul class=\"mb-0 ps-3\">" + c.errors.map(function (e) { return "<li>" + esc(message(e)) + "</li>"; }).join("") + "</ul>") : "") +
        c.warnings.map(function (w) { return alertHtml("warning", "warning", "<span>" + esc(message(w)) + "</span>"); }).join(""));
    }

    function rowClass(r) {
      return S.check.errors.some(function (e) { return e.row === r.idx; }) ? "is-invalid" : "";
    }

    function grid() {
      var rows = cfg.rows(S);
      if (!dt) {
        dt = $("#lnpGrid").losDatatable({
          columns: cfg.columns(S).concat([{ key: "del", titleKey: "fin.actions", sortable: false, filter: false, render: function (x, r) {
            var label = esc(fill(t("lnp.deleteRow"), { no: r.idx + 1 }));
            return '<button type="button" class="los-btn los-btn--tertiary los-btn--icon los-btn--sm" data-lnp-del="' + r.idx + '" title="' + label + '" aria-label="' + label + '">' +
              LOS.icon("delete", { cls: "los-btn__icon" }) + "</button>";
          } }]),
          data: rows, rowKey: "idx", toolbar: false, searchable: false, collapsible: false, selectable: false, rowDrag: false, columnDrag: false,
          pageSize: 50, tableClass: "los-table--compact", exportName: cfg.type + "-plan", rowClass: rowClass,
          onEdit: function (row, key, value) { S.plan[row.idx][key] = value; return undefined; }
        }).data("losDatatable");
        $("#lnpGrid").on("los:dt:edit", function () { window.setTimeout(recalc, 0); });
        $("#lnpGrid").on("click", "[data-lnp-del]", function () {
          S.plan.splice(Number($(this).attr("data-lnp-del")), 1);
          recalc();
        });
      } else dt.setData(rows);
    }

    /* SF-102: principal + interest of each instalment, stacked */
    function chartConfig(ctx) {
      var rows = S.last ? S.last.rows : [];
      var scales = LOS.charts.axes(ctx);
      scales.x.stacked = true;
      scales.y.stacked = true;
      scales.x.ticks = $.extend({}, scales.x.ticks, { autoSkip: true, maxTicksLimit: 12, maxRotation: 0 });
      return {
        type: "bar",
        data: {
          labels: rows.map(function (r) { return String(r.no); }),
          datasets: [
            { label: t("ln.s.principal"), data: rows.map(function (r) { return r.principal; }), backgroundColor: ctx.color("blue"), stack: "inst", maxBarThickness: 28 },
            { label: t("ln.s.interest"), data: rows.map(function (r) { return r.interest; }), backgroundColor: ctx.color("sky"), stack: "inst", maxBarThickness: 28 }
          ]
        },
        options: { interaction: { mode: "index", intersect: false }, scales: scales,
          plugins: { tooltip: { callbacks: {
            title: function (items) { var r = rows[items[0].dataIndex]; return r ? "#" + r.no + " · " + A.fmt.date(r.due) : ""; },
            label: function (item) { return item.dataset.label + ": " + money(item.raw); },
            footer: function (items) { var r = rows[items[0].dataIndex]; return r ? t("ln.s.amount") + ": " + money(r.amount) : ""; }
          } } } }
      };
    }
    function chart() {
      if (!LOS.charts || !window.Chart) return;
      if (!chartMade) { LOS.charts.create("lnpChart", chartConfig); chartMade = true; }
      else LOS.charts.update("lnpChart", "none");
    }

    function recalc() {
      var rec = working();
      S.last = N.calc(rec, S.ctx);
      S.check = cfg.check(rec, S.ctx);
      totals(); alerts(); grid(); chart();
      if (cfg.planNote) $("#lnpPlanNote").text(cfg.planNote(S) || "");
      if (flow) flow.render();
      return rec;
    }

    /* ------------------------------------------------- Repayment schedule */
    function openSchedule() {
      recalc();
      var L = S.last;
      if (!L.rows.length) {
        LOS.toast({ type: "error", title: t("ln.schedule"), message: S.check.errors.length ? message(S.check.errors[0]) : t("ln.err.noSchedule") });
        return;
      }
      $("#lnpSchedFacts").html([
        ["ln.financeAmt", money(L.finance)], ["ln.n", String(L.rows.length)], ["lnp.firstInst", money(L.inst)], ["ln.lastInst", money(L.last)],
        ["ln.effective", pct(L.effective)], ["ln.totalInterest", money(L.interest)], ["ln.totalPaid", money(L.total)], ["ln.maturity", A.fmt.date(L.maturity)]
      ].map(function (it) { return '<div class="app-facts__item"><dt>' + esc(t(it[0])) + "</dt><dd>" + esc(it[1]) + "</dd></div>"; }).join(""));
      var rows = L.rows.map(function (r) { return Object.assign({ sr: r.no }, r); });
      if (!schedDt) {
        schedDt = $("#lnpSchedGrid").losDatatable({
          columns: [
            { key: "sr", titleKey: "fin.srNo", num: true },
            { key: "due", titleKey: "ln.s.due", format: function (d) { return A.fmt.date(d); } },
            { key: "amount", titleKey: "ln.s.amount", num: true, format: money },
            { key: "principal", titleKey: "ln.s.principal", num: true, format: money },
            { key: "interest", titleKey: "ln.s.interest", num: true, format: money },
            { key: "balance", titleKey: "ln.s.balance", num: true, format: money },
            { key: "cumPrincipal", titleKey: "ln.s.cumPrincipal", num: true, format: money },
            { key: "cumInterest", titleKey: "ln.s.cumInterest", num: true, format: money }
          ],
          data: rows, toolbar: true, searchable: false, exports: ["csv", "xls"], exportName: "repayment-schedule-" + S.v.appId,
          collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact"
        }).data("losDatatable");
      } else schedDt.setData(rows);
      window.bootstrap.Modal.getOrCreateInstance("#lnpScheduleModal").show();
    }

    /* --------------------------------------------------------------- Save */
    // Draft: the plan as it is. Save / Mark Completed: the plan's checks.
    function save(opts) {
      opts = opts || {};
      if (!S.active) {
        LOS.toast({ type: "error", title: t(cfg.screenKey), message: otherTypeText() });
        return false;
      }
      var rec = recalc();
      if (!opts.draft && S.check.errors.length) {
        if (!opts.quiet || opts.complete) LOS.toast({ type: "error", title: t(cfg.screenKey), message: t("lnp.fix") });
        document.getElementById("lnpPlanTitle").scrollIntoView({ block: "start" });
        return false;
      }
      // Onto the latest stored record (Loan Parameters may have saved meanwhile)
      var stored = A.loanDetails(S.v);
      cfg.write(stored, S.plan);
      S.rec = N.store.save(S.v.appId, stored);
      if (flow) flow.clean();
      if (!opts.quiet) LOS.toast({ type: "success", title: t(cfg.screenKey), message: t("lnp.saved") });
      return true;
    }

    /* ------------------------------------------- Another Repayment Type */
    function otherTypeText() {
      return fill(t("lnp.otherType"), { type: S.rec.repayType ? t(N.LABEL.REPAY_TYPE + S.rec.repayType) : DASH, own: t(N.LABEL.REPAY_TYPE + cfg.type) });
    }
    function showType() {
      $(".lnp-plan-only").prop("hidden", !S.active);
      if (S.active) { $("#lnpAlerts").empty(); return; }
      var own = t(N.LABEL.REPAY_TYPE + cfg.type);
      var blocked = cfg.type === "stepped" && !N.stepAllowed(N.schemeOf(S.rec, S.ctx));
      $("#lnpAlerts").html(alertHtml("info", "info", "<span>" + esc(otherTypeText()) + "</span>" +
        (blocked ? " <span>" + esc(t("lns.err.notAllowed")) + "</span>"
          : ' <button type="button" class="los-btn los-btn--secondary los-btn--sm ms-2" id="lnpUseType">' + esc(fill(t("lnp.useType"), { own: own })) + "</button>") +
        ' <a class="ms-2" href="loan-details.html?app=' + encodeURIComponent(S.v.appId) + '">' + esc(t("lnp.editTerms")) + "</a>"));
    }
    function useType() {
      var rec = A.loanDetails(S.v);
      rec.repayType = cfg.type;
      rec.calcOn = "reducing";          // plans run on the reducing balance
      S.rec = N.store.save(S.v.appId, rec);
      S.plan = cfg.read(S.rec);
      S.active = true;
      showType(); terms(); recalc();
      if (flow) flow.refresh();
      LOS.toast({ type: "success", title: t(cfg.screenKey), message: fill(t("lnp.switched"), { own: t(N.LABEL.REPAY_TYPE + cfg.type) }) });
    }

    /* --------------------------------------------------------------- Boot */
    $(function () {
      S.v = A.get(A.currentId());
      if (!S.v) {
        $("#lnpForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
        $("#lnpAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
          '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
          '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
        return;
      }
      A.remember(S.v.appId);
      S.ctx = A.loanContext(S.v);
      S.ctx.today = today();
      S.rec = A.loanDetails(S.v);
      S.plan = cfg.read(S.rec);
      S.active = S.rec.repayType === cfg.type;
      var back = "loan-details.html?app=" + encodeURIComponent(S.v.appId);
      $("#lnpBack, #lnpEditTerms").attr("href", back);
      if (cfg.note) $("#lnpNote").text(cfg.note(S));

      terms();
      showType();
      recalc();

      var api = { recalc: recalc, money: money, fill: fill };
      $("#lnpAddRow").on("click", function () { S.plan.push(cfg.blankRow(S)); recalc(); });
      if (cfg.reset) $("#lnpReset").on("click", function () {
        S.plan = cfg.reset(S); recalc();
        LOS.toast({ type: "info", title: t(cfg.screenKey), message: t("lnp.resetDone") });
      });
      (cfg.buttons || []).forEach(function (b) { $("#" + b.id).on("click", function () { b.click(S, api); }); });
      $("#lnpScheduleBtn").on("click", openSchedule);
      $("#lnpSchedPrint").on("click", function () { window.print(); });
      $(document).on("click", "#lnpUseType", useType);

      flow = LOS.sectionFlow({
        section: cfg.section, top: $("#lnpSaveTop"), bottom: $("#lnpSave"), complete: true,
        save: save, state: function () { return S.plan; }
      });
      $("#lnpForm").on("submit", function (e) { e.preventDefault(); save(); });

      $(document).on("los:languagechange", function () {
        terms(); showType(); recalc();
        if (cfg.note) $("#lnpNote").text(cfg.note(S));
      });
    });

    return S;
  };

})(window.jQuery, window, document);
