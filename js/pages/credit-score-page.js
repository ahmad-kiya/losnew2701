/* =============================================================================
 * PAGE — Policy Review › Credit Score (views/credit-score.html?app=…)
 * BRD §16.3 Credit Score Card · §16.4 Customer Risk Rating · §15.8.2 Credit
 * Rating Scoresheet (Corporate) · SF-111…113 · OQ-114, OQ-115
 * -----------------------------------------------------------------------------
 * Tab 1: an individual gets the Credit Score Card (Internal Credit Score:
 *   parameters × weights → dimension scores → total → Low / Medium / High);
 *   a company gets the Credit Rating Scoresheet (questionnaire → total →
 *   rating 1–8 and Group Security Indicator).
 * Tab 2: Customer Risk Rating (KYC risk).
 * A High credit score raises an exception on Policy Exception (SF-111).
 * Data: LOS_APP.score(v) → LOS_SCORE.store; facts LOS_APP.creditFacts(v).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, S = window.LOS_SCORE, P = window.LOS_POLICY;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var money = function (n) { return A.fmt.money(n); };
  var RTONE = { low: "success", medium: "warning", high: "danger" };
  var ITONE = { A: "success", B: "info", C: "warning", D: "danger" };

  var v, rec, corporate, cardDt, riskDt, flow;

  function pill(tone, text) { return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>"; }
  function rating(r) { return r ? pill(RTONE[r] || "plain", t("cs.rating." + r)) : DASH; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function num2(x) { return (Math.round(x * 100) / 100).toFixed(2); }

  function valueText(r) {
    if (r.value === null || r.value === undefined) return t("cs.na");
    if (r.pct) return (Math.round(r.value * 1000) / 10).toFixed(1) + "%";
    if (r.money) return money(r.value);
    if (r.yesNo) return t("ex.yn." + r.value);
    return String(Math.round(r.value * 10) / 10);
  }
  var RISK_VALUE = {
    custType: function (x) { return t("cs.entity." + x); },
    geography: function (x) { return x === "resident" ? t("cs.resident") : t("lead.nat." + x); },
    product: function (x) { return t("cs.prod." + x); },
    channel: function (x) { return x ? t("lead.source." + x) : ""; }
  };

  /* ---------------------------------------------------------- Score Card */
  function renderCard() {
    var c = rec.card;
    $("[data-cs=total]").text(c ? num2(c.total) : DASH);
    $("[data-cs=rating]").html(c ? rating(c.rating) : DASH);
    $("#csCardMeta").text(c ? t("cs.generatedOn").replace("{date}", A.fmt.date(c.generatedAt)).replace("{user}", c.by || DASH) : t("cs.notGenerated"));
    $("#csCardHigh").html(c && c.rating === "high" ? '<div class="los-alert los-alert--danger mb-2" role="status" data-cs-high><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(t("cs.highRaised")) + '</span> <a href="policy-exception.html?app=' + encodeURIComponent(v.appId) + '">' + esc(t("cs.openExceptions")) + "</a></div></div>" : "");
    if (!cardDt) return;
    var dimScore = {};
    (c ? c.dims : []).forEach(function (d) { dimScore[d.dim] = d.score; });
    cardDt.setData((c ? c.rows : []).map(function (r, i) {
      return { sr: i + 1, dim: r.dim, param: r.code, value: valueText(r), weight: r.weight, score: r.score, weighted: r.weighted, dimScore: dimScore[r.dim] };
    }));
  }
  function generateCard() {
    var res = S.card(A.creditFacts(v));
    rec.card = Object.assign(res, { generatedAt: today(), by: window.LOS_LEAD.currentUser() });
    rec = S.store.save(v.appId, rec);
    // A High score raises an exception; a better one drops the open one (SF-111)
    var pr = A.policy(v);
    P.raiseScore(pr, res.rating, window.LOS_LEAD.currentUser(), today(), { custType: "primary", custName: v.name });
    P.store.save(v.appId, pr);
    renderCard();
    if (flow) flow.render();
    LOS.toast({ type: res.rating === "high" ? "warning" : "success", title: t("cs.cardTitle"), message: t("cs.generated").replace("{score}", num2(res.total)).replace("{rating}", t("cs.rating." + res.rating)) });
  }

  /* -------------------------------------------------------- Risk Rating */
  function renderRisk() {
    var r = rec.risk;
    $("[data-cs=riskTotal]").text(r ? num2(r.total) : DASH);
    $("[data-cs=riskRating]").html(r ? rating(r.rating) : DASH);
    $("#csRiskMeta").text(r ? t("cs.generatedOn").replace("{date}", A.fmt.date(r.generatedAt)).replace("{user}", r.by || DASH) : t("cs.notGenerated"));
    if (riskDt) riskDt.setData((r ? r.rows : []).map(function (x, i) {
      return { sr: i + 1, dim: x.dim, param: x.code, value: (RISK_VALUE[x.code] || String)(x.value), level: x.level, weight: x.weight, weighted: x.weighted };
    }));
  }
  function generateRisk() {
    var res = S.risk(A.creditFacts(v));
    rec.risk = Object.assign(res, { generatedAt: today(), by: window.LOS_LEAD.currentUser() });
    rec = S.store.save(v.appId, rec);
    renderRisk();
    if (flow) flow.render();
    LOS.toast({ type: "success", title: t("cs.riskTitle"), message: t("cs.generated").replace("{score}", num2(res.total)).replace("{rating}", t("cs.rating." + res.rating)) });
  }

  /* -------------------------------------------- Corporate Scoresheet */
  function corpHtml() {
    return S.CORP_SECTIONS.map(function (sec) {
      var qs = S.CORP.filter(function (q) { return q.sec === sec; });
      return '<h3 class="los-panel__title mt-3 mb-2" data-i18n="cs.sec.' + sec + '">' + esc(t("cs.sec." + sec)) + '</h3><div class="row gx-3">' + qs.map(function (q) {
        var id = "csq_" + q.code;
        return '<div class="col-md-6 col-xl-4" data-field="' + q.code + '"><div class="los-field">' +
          '<label class="los-field__label" for="' + id + '"><span data-i18n="cs.q.' + q.code + '">' + esc(t("cs.q." + q.code)) + '</span><span class="los-field__req">*</span></label>' +
          '<select class="los-field__control" id="' + id + '" name="' + q.code + '" required><option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" +
          q.opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(t("cs.o." + q.code + "." + o[0])) + " (" + o[1] + ")</option>"; }).join("") +
          '</select><div class="los-field__meta"><span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div></div></div>";
      }).join("") + "</div>";
    }).join("");
  }
  function corpValues() {
    var a = {};
    S.CORP.forEach(function (q) { a[q.code] = $("#csq_" + q.code).val() || ""; });
    return { answers: a, securities: String($("#csq_securities").val() || "").trim(), exposure: String($("#csq_exposure").val() || "").trim() };
  }
  function corpFill() {
    var c = rec.corp || { answers: {}, securities: "", exposure: "" };
    S.CORP.forEach(function (q) { $("#csq_" + q.code).val(c.answers[q.code] || ""); });
    $("#csq_securities").val(c.securities === "" || c.securities === undefined ? "" : String(c.securities));
    $("#csq_exposure").val(c.exposure === "" || c.exposure === undefined ? "" : String(c.exposure));
    corpCalc();
  }
  function corpCalc() {
    var x = corpValues(), r = S.corporate(x.answers, x.securities, x.exposure);
    $("[data-cs=corpTotal]").text(r.total + " / " + r.max);
    $("[data-cs=corpRating]").text(r.rating === null ? DASH : String(r.rating));
    $("[data-cs=corpIndicator]").html(r.indicator ? pill(ITONE[r.indicator], r.indicator) : DASH);
    $("[data-cs=corpRatio]").text(r.ratio === null ? DASH : Math.round(r.ratio * 100) + "%");
    return r;
  }
  function corpSave(quiet) {
    var x = corpValues(), e = S.checkCorp(x.answers, x.securities, x.exposure), first = null;
    S.CORP.forEach(function (q) { LOS.fieldError($("#csq_" + q.code), e[q.code] || ""); if (e[q.code] && !first) first = "csq_" + q.code; });
    ["securities", "exposure"].forEach(function (k) {
      var $c = $("#csq_" + k);
      LOS.fieldError($c, e[k] || "");
      if (e[k]) { $c.closest(".los-field").find(".los-field__error").text(t(e[k])); if (!first) first = "csq_" + k; }
    });
    if (first) { $("#" + first).trigger("focus"); return false; }
    rec.corp = { answers: x.answers, securities: Number(x.securities), exposure: Number(x.exposure), savedAt: today(), by: window.LOS_LEAD.currentUser() };
    rec = S.store.save(v.appId, rec);
    if (!quiet) LOS.toast({ type: "success", title: t("cs.corpTitle"), message: t("cs.corpSaved") });
    return true;
  }

  /* --------------------------------------------------------------- Save */
  function save(opts) {
    opts = opts || {};
    if (corporate && (opts.complete || $("#csCorp select").filter(function () { return this.value; }).length) && !corpSave(true)) return false;
    if (opts.complete && ((!corporate && !rec.card) || !rec.risk)) {
      LOS.toast({ type: "error", title: t("app.nav.creditScore"), message: t("cs.err.notGenerated") });
      return false;
    }
    rec = S.store.save(v.appId, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.creditScore"), message: t("cs.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#csForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#csAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    rec = A.score(v);
    corporate = v.lead.category !== "individual";
    $("#csBack").attr("href", "affordability.html?app=" + encodeURIComponent(v.appId));

    // Tab 1: Score Card (individual) or Scoresheet (company)
    $("#csTab1Label").attr("data-i18n", corporate ? "cs.corpTitle" : "cs.cardTitle").text(t(corporate ? "cs.corpTitle" : "cs.cardTitle"));
    $("#csCardPane").prop("hidden", corporate);
    $("#csCorpPane").prop("hidden", !corporate);
    if (corporate) {
      $("#csCorpQuestions").html(corpHtml());
      corpFill();
    } else {
      cardDt = $("#csCardGrid").losDatatable({
        columns: [
          { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
          { key: "dim", titleKey: "cs.dim", format: function (d) { return t("cs.dim." + d); } },
          { key: "param", titleKey: "cs.param", format: function (p) { return t("cs.p." + p); } },
          { key: "value", titleKey: "cs.value" },
          { key: "weight", titleKey: "cs.weight", num: true, format: function (w) { return w + "%"; } },
          { key: "score", titleKey: "cs.score", num: true },
          { key: "weighted", titleKey: "cs.weighted", num: true, format: num2 },
          { key: "dimScore", titleKey: "cs.dimScore", num: true, format: num2 }
        ],
        data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "credit-score-card"
      }).data("losDatatable");
    }
    riskDt = $("#csRiskGrid").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "dim", titleKey: "cs.dim", format: function (d) { return t("cs.rdim." + d); } },
        { key: "param", titleKey: "cs.param", format: function (p) { return t("cs.rp." + p); } },
        { key: "value", titleKey: "cs.value" },
        { key: "level", titleKey: "cs.level", format: function (l) { return t("cs.lvl." + l); },
          render: function (l) { return pill({ 1: "success", 2: "warning", 3: "danger" }[l], t("cs.lvl." + l)); } },
        { key: "weight", titleKey: "cs.weight", num: true, format: function (w) { return w + "%"; } },
        { key: "weighted", titleKey: "cs.weighted", num: true, format: num2 }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "customer-risk-rating"
    }).data("losDatatable");
    renderCard();
    renderRisk();

    $("#csGenerate").on("click", generateCard);
    $("#csRiskGenerate").on("click", generateRisk);
    $("#csCorpBody").on("change input", "select, input", function () { if ($(this).val()) LOS.fieldError($(this), ""); corpCalc(); });
    $("#csCorpSave").on("click", function () { if (corpSave()) { if (flow) flow.clean(); } });
    $("#csCorpReset").on("click", function () { corpFill(); S.CORP.forEach(function (q) { LOS.fieldError($("#csq_" + q.code), ""); }); });

    flow = LOS.sectionFlow({
      section: "policy.creditScore", top: $("#csSaveTop"), bottom: $("#csSave"), complete: true,
      save: save, state: function () { return corporate ? [corpValues(), rec.risk && rec.risk.generatedAt] : [rec.card && rec.card.total, rec.risk && rec.risk.total]; }
    });
    $("#csForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      if (corporate) { var keep = corpValues(); $("#csCorpQuestions").html(corpHtml()); S.CORP.forEach(function (q) { $("#csq_" + q.code).val(keep.answers[q.code]); }); corpCalc(); }
      renderCard();
      renderRisk();
    });
  });

})(window.jQuery, window);
