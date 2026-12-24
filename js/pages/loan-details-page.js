/* =============================================================================
 * PAGE — Loan Details · Loan Parameters (views/loan-details.html?app=…)
 * BRD §15.6.3 · SF-84 (screen), SF-85 (EMI + schedule), SF-87 (collateral),
 * SF-88 (rate type), SF-89 (flow)
 * -----------------------------------------------------------------------------
 * One Loan Details record per application (OQ-99), populated from the lead and
 * the scheme. Calculated fields follow as the user types (LOS_LOAN.calc on
 * LOS.loanCalc); Calculate EMI checks and shows the instalment; Repayment
 * Schedule opens the schedule with Print. Linked collateral comes from Asset
 * Details. Saved Loan Details feed LOS_APP.terms() (SF-86, OQ-100).
 * Step-Up / Step-Down (scheme permitting) and Free Format take their
 * instalments from the plan screens (loan-step.html, loan-free-format.html,
 * SF-99); a note under Repayment links to the one in use.
 * Data: LOS_APP.loanDetails(v) (saved, else demo data, else defaults) →
 * LOS_LOAN.store. Replace with GET / PUT /api/applications/{appNo}/loan.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, N = window.LOS_LOAN, AS = window.LOS_ASSET, LD = window.LOS_LEAD, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return n === null || n === undefined || n === "" ? "" : A.fmt.money(n); };
  var pct = function (n) { return n === null || n === undefined ? "" : Number(n).toFixed(2) + "%"; };
  var DASH = "—";

  var v, ctx, base, flow, collDt, schedDt, last = null;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function schemeName(c) { var s = ctx.schemes.filter(function (x) { return x.code === c; })[0]; return s ? s.code + " · " + s.name : c; }
  function schemeOf(c) { return ctx.schemes.filter(function (x) { return x.code === c; })[0] || null; }

  /* -------------------------------------------------------------- Fields */
  var L = N.LABEL;
  var GROUPS = {
    lnProductFields: [
      { name: "product", key: "lead.product", type: "ro", compute: function () { var p = LD.product(v.lead.product); return p ? p.name : v.lead.product; } },
      { name: "subProduct", key: "lead.subProduct", type: "ro", compute: function () { return v.subProductName || v.lead.subProduct; } },
      { name: "scheme", key: "lead.scheme", type: "select", req: true, codes: function () { return ctx.schemes.map(function (s) { return s.code; }); }, text: schemeName },
      { name: "rateType", key: "ln.rateType", type: "select", req: true, noBlank: true, codes: N.RATE_TYPE, prefix: L.RATE_TYPE, help: "ln.rateTypeHelp" }
    ],
    lnRequirementFields: [
      { name: "amount", key: "ln.amount", type: "num", req: true, format: money },
      { name: "tenure", key: "ln.tenure", type: "int", req: true, help: "ln.months" },
      { name: "purpose", key: "ln.purpose", type: "select", req: true, codes: N.PURPOSE, prefix: L.PURPOSE },
      { name: "collateralPrice", key: "ln.collateralPrice", type: "ro", help: "ln.fromAssets", compute: function () { return last ? money(last.collateralPrice) : ""; } },
      { name: "deposit", key: "ln.deposit", type: "num" },
      { name: "excl", key: "ln.excl", type: "ro", compute: function () { return last ? money(last.finance) : ""; } },
      { name: "depositTo", key: "ln.depositToLabel", type: "select", codes: N.DEPOSIT_TO, prefix: L.DEPOSIT_TO }
    ],
    lnRepaymentFields: [
      { name: "repayType", key: "ln.repayType", type: "select", req: true, noBlank: true, codes: N.REPAY_TYPE, prefix: L.REPAY_TYPE },
      { name: "freq", key: "ln.freqLabel", type: "select", req: true, noBlank: true, codes: N.FREQ, prefix: L.FREQ },
      { name: "calcOn", key: "ln.calcOnLabel", type: "select", req: true, noBlank: true, codes: N.CALC_ON, prefix: L.CALC_ON },
      { name: "startDate", key: "ln.startDate", type: "date", req: true },
      { name: "disbDate", key: "ln.disbDate", type: "date", req: true },
      { name: "firstDate", key: "ln.firstDate", type: "date", req: true },
      { name: "n", key: "ln.n", type: "ro", compute: function () { return last && last.n ? String(last.n) : ""; } },
      { name: "age", key: "ln.ageAtMaturity", type: "ro", compute: function () { return last && last.ageAtMaturity !== null ? String(last.ageAtMaturity) : DASH; } },
      { name: "graceDays", key: "ln.graceDays", type: "int" },
      { name: "graceCharges", key: "ln.graceCharges", type: "num" }
    ],
    lnInterestFields: [
      { name: "fixedRate", key: "ln.fixedRate", type: "num", req: true },
      { name: "varRate", key: "ln.varRate", type: "num", help: "ln.varRateHelp" },
      { name: "effective", key: "ln.effective", type: "ro", compute: function () { return last ? pct(last.effective) : ""; } },
      { name: "irr", key: "ln.irr", type: "ro", compute: function () { return last && last.irr !== null ? pct(last.irr) : ""; } },
      { name: "after", key: "ln.afterFixed", type: "ro", help: "ln.afterFixedHelp", compute: function (x) {
        var s = schemeOf(x.scheme); return x.rateType === "flexi" && s && s.varRate ? pct(s.varRate) : DASH; } }
    ],
    lnCalcFields: [
      { name: "inst", key: "ln.inst", type: "ro", compute: function () { return last ? money(last.inst) : ""; } },
      { name: "lastInst", key: "ln.lastInst", type: "ro", compute: function () { return last ? money(last.last) : ""; } },
      { name: "financeAmt", key: "ln.financeAmt", type: "ro", compute: function () { return last ? money(last.finance) : ""; } },
      { name: "total", key: "ln.totalPaid", type: "ro", compute: function () { return last ? money(last.total) : ""; } },
      { name: "interest", key: "ln.totalInterest", type: "ro", compute: function () { return last ? money(last.interest) : ""; } },
      { name: "ltvField", key: "ln.ltv", type: "ro", compute: function () { return last && last.ltv !== null ? pct(last.ltv) : DASH; } }
    ]
  };
  var FIELDS = [];
  Object.keys(GROUPS).forEach(function (g) { FIELDS = FIELDS.concat(GROUPS[g]); });
  function $f(name) { return $("#lnF_" + name); }

  function build() {
    Object.keys(GROUPS).forEach(function (g) {
      $("#" + g).html(GROUPS[g].map(function (f) { return RE.fieldHtml(f, "lnF"); }).join(""));
      if (LOS.formSections) LOS.formSections.applyPlaceholders($("#" + g));
    });
  }
  // Step-Up / Step-Down only when the scheme offers it (SF-99)
  function stepOption() {
    var ok = N.stepAllowed(schemeOf($f("scheme").val()));
    $f("repayType").find('option[value="stepped"]').prop("disabled", !ok).removeAttr("data-i18n")
      .text(t(L.REPAY_TYPE + "stepped") + (ok ? "" : " (" + t("lnp.notOffered") + ")"));
  }
  // Plan types: the instalments come from the plan screen (link)
  var PLAN = { stepped: ["loan-step.html", "app.nav.stepUpDown", "lnp.planNote.stepped"], freeFormat: ["loan-free-format.html", "app.nav.freeFormat", "lnp.planNote.freeFormat"] };
  function planNote(rec) {
    var p = PLAN[rec.repayType];
    $("#lnPlanNote").html(p ? '<div class="los-alert los-alert--info mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(t(p[2])) + '</span> <a href="' + p[0] + "?app=" + encodeURIComponent(v.appId) + '">' +
      esc(t("lnp.openPlan").replace("{screen}", t(p[1]))) + "</a></div></div>" : "");
  }
  function values() {
    var o = {};
    FIELDS.forEach(function (f) {
      if (f.type === "ro") return;
      var x = String($f(f.name).val() || "").trim();
      o[f.name] = (f.type === "num" || f.type === "int") ? (x === "" ? "" : Number(x)) : x;
    });
    return Object.assign({}, base, o);
  }
  function fill(rec) {
    // The scheme decides whether Step-Up / Step-Down can be chosen: set it first
    $f("scheme").val(rec.scheme || "");
    stepOption();
    FIELDS.forEach(function (f) { if (f.type !== "ro") $f(f.name).val(rec[f.name] === undefined || rec[f.name] === null ? "" : String(rec[f.name])); });
  }

  /* ------------------------------------------------------------ Calculate */
  function recalc() {
    var rec = values();
    last = N.calc(rec, ctx);
    FIELDS.forEach(function (f) { if (f.type === "ro") $f(f.name).val(f.compute(rec)); });
    $("[data-ln-total=inst]").text(last.inst !== null ? money(last.inst) : DASH);
    $("[data-ln-total=interest]").text(last.interest !== null ? money(last.interest) : DASH);
    $("[data-ln-total=total]").text(last.total !== null ? money(last.total) : DASH);
    $("[data-ln-total=ltv]").text(last.ltv !== null ? pct(last.ltv) : DASH);
    if (collDt) collDt.setData(collRows());
    planNote(rec);
    return rec;
  }
  // Limits in the message: amounts as money, rates as %, tenure and age as numbers
  function message(key, vars) {
    var fmt = key === "ln.err.amount" ? money : key === "ln.err.rate" ? function (x) { return Number(x).toFixed(2) + "%"; } : String;
    var m = t(key);
    Object.keys(vars || {}).forEach(function (k) { m = m.replace("{" + k + "}", fmt(vars[k])); });
    return m;
  }
  /** Errors on the fields (text with the limits); true when none */
  function showErrors(e) {
    var first = null, vars = e.vars || {};
    FIELDS.forEach(function (f) {
      if (f.type === "ro") return;
      var k = e[f.name] || "";
      LOS.fieldError($f(f.name), k ? (vars[f.name] ? message(k, vars[f.name]) : k) : "");
      if (k && !first) first = f.name;
    });
    $("#lnCollAlert").html(e.collateral ? alertHtml("danger", "error", t(e.collateral)) : "");
    if (first) $f(first).trigger("focus");
    else if (e.collateral) document.getElementById("lnCollTitle").scrollIntoView({ block: "center" });
    return !first && !e.collateral;
  }
  function alertHtml(tone, icon, text) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(text) + "</span></div></div>";
  }
  function checkAll() {
    var rec = recalc();
    var e = N.check(rec, ctx, today());
    return showErrors(e) ? rec : null;
  }

  /* ---------------------------------------------------- Linked collateral */
  function collRows() {
    return (last ? last.links : []).map(function (x, i) {
      return { sr: i + 1, id: AS.key(x.asset) || DASH, type: x.type, subType: x.subType, value: x.value, allocated: x.allocated, share: x.share, ltv: x.ltv };
    });
  }

  /* ------------------------------------------------------ Repayment schedule */
  function openSchedule() {
    var rec = recalc();
    if (!last.rows.length) {
      showErrors(N.check(rec, ctx, today()));
      LOS.toast({ type: "error", title: t("ln.schedule"), message: t("ln.err.noSchedule") });
      return;
    }
    $("#lnSchedFacts").html([
      ["ln.financeAmt", money(last.finance)], ["ln.n", String(last.n)], ["ln.inst", money(last.inst)], ["ln.lastInst", money(last.last)],
      ["ln.effective", pct(last.effective)], ["ln.totalInterest", money(last.interest)], ["ln.totalPaid", money(last.total)], ["ln.maturity", A.fmt.date(last.maturity)]
    ].map(function (it) { return '<div class="app-facts__item"><dt>' + esc(t(it[0])) + "</dt><dd>" + esc(it[1]) + "</dd></div>"; }).join(""));
    var rows = last.rows.map(function (r) { return Object.assign({ sr: r.no }, r); });
    if (!schedDt) {
      schedDt = $("#lnSchedGrid").losDatatable({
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
        data: rows, toolbar: true, searchable: false, exports: ["csv", "xls"], exportName: "repayment-schedule-" + v.appId,
        collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact"
      }).data("losDatatable");
    } else schedDt.setData(rows);
    window.bootstrap.Modal.getOrCreateInstance("#lnScheduleModal").show();
  }

  /* ----------------------------------------------------------------- Save */
  // Draft: as entered, no checks. Save and Mark Completed: every check (SF-84)
  function save(opts) {
    opts = opts || {};
    var rec = opts.draft ? recalc() : checkAll();
    if (!rec) {
      if (!opts.quiet || opts.complete) LOS.toast({ type: "error", title: t("ln.title"), message: t("ln.err.fix") });
      return false;
    }
    N.store.save(v.appId, rec);
    base = rec;
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("ln.title"), message: t("ln.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#lnPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#lnAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    ctx = A.loanContext(v);
    ctx.today = today();
    base = A.loanDetails(v);
    $("#lnBack").attr("href", "documentation.html?app=" + encodeURIComponent(v.appId));

    build();
    fill(base);
    collDt = $("#lnCollGrid").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "id", titleKey: "ast.collId" },
        { key: "type", titleKey: "ast.collType", format: function (c) { return c ? t("ast.type." + c) : DASH; } },
        { key: "subType", titleKey: "ast.subType", format: function (c) { return c ? t("ast.sub." + c) : DASH; } },
        { key: "value", titleKey: "ast.value", num: true, format: money },
        { key: "allocated", titleKey: "ast.allocated", num: true, format: money },
        { key: "share", titleKey: "ln.share", num: true, format: money },
        { key: "ltv", titleKey: "ln.ltv", num: true, format: function (x) { return x === null ? DASH : pct(x); } }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "linked-collateral"
    }).data("losDatatable");
    recalc();
    if (!ctx.assets.length) $("#lnCollAlert").html(ctx.secured ? alertHtml("warning", "warning", t("ln.collNeeded")) : alertHtml("info", "info", t("ln.collNone")));

    var $form = $("#lnPageForm");
    $form.on("input change", ".los-field__control", function () {
      if (String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      if (this.id === "lnF_scheme") {
        // A new scheme brings its rate
        var s = schemeOf($(this).val());
        if (s) $f("fixedRate").val(String(s.rate));
        stepOption();
      }
      if (this.id === "lnF_startDate" || this.id === "lnF_freq") {
        var st = $f("startDate").val();
        if (st && (!$f("firstDate").val() || $f("firstDate").val() <= st || this.id === "lnF_freq")) $f("firstDate").val(LOS.loanCalc.addPeriods(st, $f("freq").val(), 1));
        if (st && (!$f("disbDate").val() || $f("disbDate").val() < st)) $f("disbDate").val(st);
      }
      recalc();
    });
    $("#lnCalcBtn").on("click", function () {
      var rec = checkAll();
      if (rec) LOS.toast({ type: "success", title: t("ln.calc"), message: t("ln.calcDone").replace("{inst}", money(last.inst)).replace("{n}", last.n) });
    });
    $("#lnScheduleBtn").on("click", openSchedule);
    $("#lnSchedPrint").on("click", function () { window.print(); });

    // Previous / Next, Mark Completed, Save as Draft (SF-89)
    flow = LOS.sectionFlow({
      section: "loan.params", top: $("#lnSaveTop"), bottom: $("#lnSave"), complete: true,
      save: save, state: function () { return values(); }
    });
    $form.on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var keep = values();
      build(); fill(keep); recalc();
      if (flow) flow.render();
    });
  });

})(window.jQuery, window);
