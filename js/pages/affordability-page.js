/* =============================================================================
 * PAGE — Policy Review › Affordability (views/affordability.html?app=…)
 * BRD §15.9.3.2.1 (Serviceability – Individual Customer) · SF-114 · OQ-116
 * -----------------------------------------------------------------------------
 * The region pack names this screen (India: Affordability (FOIR)). Per individual
 * customer: monthly income and outgoings (pre-filled from Income, Living
 * Expenses and Debt; editable), then Check Serviceability works out Surplus
 * Funds, Surplus Available after the new instalment, Net Weekly Surplus and
 * IDR against the region pack's limits, plus three stress scenarios.
 * Companies: Corporate Serviceability (§15.9.3.2.2) is a later build.
 * Data: LOS_APP.afford(v, idx) → LOS_AFFORD.store.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, F = window.LOS_AFFORD;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var money = function (n) { return A.fmt.money(n); };
  function pct(x) { return x === null || x === undefined ? DASH : (Math.round(x * 1000) / 10).toFixed(1) + "%"; }

  var v, applicants, people, idx = 0, rec, inst = 0, flow;

  function pill(ok, yes, no) { return ok === null ? DASH : '<span class="los-status los-status--' + (ok ? "success" : "danger") + '">' + esc(t(ok ? yes : no)) + "</span>"; }
  function decision(ok) { return pill(ok, "aff.serviceable", "aff.notServiceable"); }

  /* -------------------------------------------------------------- Fields */
  function lineHtml(code) {
    var id = "aff_" + code;
    return '<div class="col-sm-6 col-xl-3" data-field="' + code + '"><div class="los-field">' +
      '<label class="los-field__label" for="' + id + '"><span data-i18n="aff.line.' + code + '">' + esc(t("aff.line." + code)) + "</span></label>" +
      '<input class="los-field__control" type="number" min="0" step="0.01" inputmode="decimal" autocomplete="off" id="' + id + '" name="' + code + '" data-los-ph="aff.line.' + code + '">' +
      '<div class="los-field__meta">' + (code === "creditCard" ? '<span class="los-field__helper" data-i18n="aff.cardHelp">' + esc(t("aff.cardHelp").replace("{pct}", F.region().cardPct)) + "</span>" : "") +
      '<span class="los-field__error"></span></div></div></div>';
  }
  function build() {
    $("#affIncome").html(F.INCOME.map(lineHtml).join(""));
    $("#affLiving").html(F.LIVING.map(lineHtml).join(""));
    $("#affCommit").html(F.COMMIT.map(lineHtml).join(""));
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#affForm"));
  }
  function lines() {
    var o = {};
    F.ALL.forEach(function (c) { var x = String($("#aff_" + c).val() || "").trim(); o[c] = x === "" ? "" : Number(x); });
    return o;
  }
  function fill() {
    F.ALL.forEach(function (c) { $("#aff_" + c).val(rec.lines[c] === "" || rec.lines[c] === undefined ? "" : String(rec.lines[c])); });
    $("#affComments").val(rec.comments || "");
    $("#affSensRemarks").val(rec.sensRemarks || "");
    scenarioTable();
  }

  /* ------------------------------------------------------------- Metrics */
  function metrics() {
    var ls = lines(), r = F.calc(ls, inst);
    $("[data-aff=income]").text(money(r.income));
    $("[data-aff=outgoings]").text(money(r.outgoings));
    var shown = !!rec.checkedAt;
    $("#affMetrics").prop("hidden", !shown);
    $("#affNotChecked").prop("hidden", shown);
    if (!shown) return r;
    $("[data-aff=surplus]").text(money(r.surplus));
    $("[data-aff=instalment]").text(money(r.instalment));
    $("[data-aff=available]").text(money(r.available));
    $("[data-aff=nws]").text(money(r.nws));
    $("[data-aff=idr]").text(pct(r.idr));
    $("[data-aff=maxIdr]").text(r.maxIdr + "%");
    $("[data-aff=minNws]").text(r.minNws === null ? DASH : money(r.minNws));
    $("[data-aff=byIdr]").html(decision(r.idrOk));
    $("[data-aff=byNws]").html(r.nwsOk === null ? esc(t("aff.notUsed")) : decision(r.nwsOk));
    $("[data-aff=decision]").html(decision(r.serviceable));
    $("#affDecisionBox").attr("class", "los-info-box los-info-box--" + (r.serviceable ? "success" : "danger"));
    scenarioResults(ls);
    return r;
  }

  /* ----------------------------------------------------------- Scenarios */
  function changeOptions(sel) {
    return F.CHANGES.map(function (c) {
      return '<option value="' + c + '"' + (c === sel ? " selected" : "") + ">" + (c > 0 ? "+" : "") + c + "%</option>";
    }).join("");
  }
  function scenarioTable() {
    var html = rec.scenarios.map(function (s, i) {
      var kind = F.KINDS[i];
      var inc = '<label class="visually-hidden" for="affS' + i + 'inc">' + esc(t("aff.incomeChange")) + "</label>" +
        '<select class="los-field__control" id="affS' + i + 'inc" data-aff-s="' + i + '" data-aff-k="income"' + (kind === "expense" ? " disabled" : "") + ">" + changeOptions(kind === "expense" ? 0 : s.income) + "</select>";
      var exp = '<label class="visually-hidden" for="affS' + i + 'exp">' + esc(t("aff.expenseChange")) + "</label>" +
        '<select class="los-field__control" id="affS' + i + 'exp" data-aff-s="' + i + '" data-aff-k="expense"' + (kind === "income" ? " disabled" : "") + ">" + changeOptions(kind === "income" ? 0 : s.expense) + "</select>";
      return "<tr><th scope=\"row\">" + esc(t("aff.scenario").replace("{n}", i + 1)) + '<div class="small text-body-secondary">' + esc(t("aff.kind." + kind)) + "</div></th>" +
        "<td>" + inc + "</td><td>" + exp + '</td><td class="text-end" data-aff-r="available"></td><td class="text-end" data-aff-r="idr"></td><td class="text-end" data-aff-r="nws"></td><td data-aff-r="decision"></td></tr>';
    }).join("");
    $("#affScenarios tbody").html(html);
  }
  function scenarioResults(ls) {
    var all = true;
    $("#affScenarios tbody tr").each(function (i) {
      var r = F.scenario(ls, inst, rec.scenarios[i]);
      all = all && r.serviceable;
      var $r = $(this);
      $r.find("[data-aff-r=available]").text(money(r.available));
      $r.find("[data-aff-r=idr]").text(pct(r.idr));
      $r.find("[data-aff-r=nws]").text(money(r.nws));
      $r.find("[data-aff-r=decision]").html(decision(r.serviceable));
    });
    $("#affSensSummary").text(t(all ? "aff.sens.all" : "aff.sens.some"));
  }

  /* --------------------------------------------------------------- Check */
  function checkNow() {
    var e = F.check({ lines: lines() }), first = null;
    F.ALL.forEach(function (c) {
      LOS.fieldError($("#aff_" + c), e[c] || "");
      if (e[c]) { $("#aff_" + c).closest(".los-field").find(".los-field__error").text(t(e[c])); if (!first) first = c; }
    });
    if (first) { $("#aff_" + first).trigger("focus"); return false; }
    rec.checkedAt = new Date().toISOString();
    var r = metrics();
    if (flow) flow.render();
    LOS.toast({ type: r.serviceable ? "success" : "warning", title: t(F.region().labelKey), message: t(r.serviceable ? "aff.result.ok" : "aff.result.no") });
    return true;
  }

  function save(opts) {
    opts = opts || {};
    if (!people.length) return true;
    if (opts.complete && !rec.checkedAt) { LOS.toast({ type: "error", title: t(F.region().labelKey), message: t("aff.err.notChecked") }); return false; }
    var e = F.check({ lines: lines() });
    if (Object.keys(e).length) { checkNow(); return false; }
    rec.lines = lines();
    rec.comments = String($("#affComments").val() || "").trim();
    rec.sensRemarks = String($("#affSensRemarks").val() || "").trim();
    rec = F.store.save(v.appId, idx, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t(F.region().labelKey), message: t("aff.saved") });
    return true;
  }

  function load(i) {
    idx = i;
    rec = A.afford(v, idx);
    fill();
    metrics();
  }

  function titles() {
    var k = F.region().labelKey;
    $("[data-aff-title]").attr("data-i18n", k).text(t(k));
    document.title = t(k) + " · " + t("app.title");
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#affForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#affAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    titles();
    applicants = A.summary(v).applicants;
    people = applicants.map(function (a, i) { return { a: a, i: i }; }).filter(function (p) { return p.a.category === "individual"; });
    inst = A.monthlyInstalment(v);
    $("#affBack").attr("href", "bureau-response.html?app=" + encodeURIComponent(v.appId));
    build();

    if (!people.length) {
      $("#affBody").prop("hidden", true);
      $("#affAlerts").html('<div class="los-alert los-alert--info mb-2" role="status" data-aff-corporate><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><span data-i18n="aff.corporate">' + esc(t("aff.corporate")) + "</span></div></div>");
    } else {
      $("#affCust").html(people.map(function (p) { return '<option value="' + p.i + '">' + esc(p.a.name + " · " + t("pi." + (p.a.role || "primary"))) + "</option>"; }).join(""));
      load(people[0].i);
    }

    $("#affCust").on("change", function () {
      if (flow && flow.dirty()) save({ quiet: true });
      load(Number($(this).val()) || 0);
    });
    $("#affForm").on("input change", "[id^=aff_]", function () { LOS.fieldError($(this), ""); metrics(); });
    $("#affScenarios").on("change", "[data-aff-s]", function () {
      rec.scenarios[Number($(this).attr("data-aff-s"))][$(this).attr("data-aff-k")] = Number($(this).val());
      metrics();
      if (flow) flow.render();
    });
    $("#affCheck").on("click", checkNow);
    $("#affPrefill").on("click", function () {
      var keep = rec.scenarios;
      rec = Object.assign(F.blank(F.prefill(A.affordSource(v, idx))), { scenarios: keep, checkedAt: rec.checkedAt });
      fill();
      metrics();
      if (flow) flow.render();
      LOS.toast({ type: "info", title: t(F.region().labelKey), message: t("aff.prefilled") });
    });

    flow = LOS.sectionFlow({
      section: "policy.affordability", top: $("#affSaveTop"), bottom: $("#affSave"), complete: true,
      save: save, state: function () { return people.length ? [lines(), rec.scenarios, $("#affComments").val(), $("#affSensRemarks").val(), rec.checkedAt] : []; }
    });
    $("#affForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var keep = lines();
      titles();
      build();
      F.ALL.forEach(function (c) { $("#aff_" + c).val(keep[c] === "" ? "" : String(keep[c])); });
      $("#affCust option").each(function () { var p = applicants[Number(this.value)]; $(this).text(p.name + " · " + t("pi." + (p.role || "primary"))); });
      scenarioTable();
      metrics();
    });
  });

})(window.jQuery, window);
