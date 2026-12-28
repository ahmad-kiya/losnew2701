/* =============================================================================
 * LOS — APPLICATION CONTEXT (shared by every loan-application screen)
 * -----------------------------------------------------------------------------
 * Drop these placeholders into a page and they are rendered from config:
 *
 *   <section class="los-app-summary" data-los-app-summary></section>
 *        key facts + collapsible stage progress (chevron pipeline with a status
 *        line per stage, owner and completion date), from LOS_APPLICATION.
 *        class los-app-summary--compact = lower bar; data-los-progress="percent" =
 *        share of the workflow done in the Progress button (same figure as the Inbox);
 *        data-los-stage-detail = the chevrons become a thin segmented bar of tabs
 *        (the current segment filled to its stage %) and a stage detail card
 *        (timing, owner, processing steps, % done, dates) shows the chosen stage;
 *        phones hide the bar labels and show "Stage · Stage n of 6" under it
 *        (every application screen uses it; without it: chevrons + footer line)
 *   <nav class="los-app-nav" data-los-app-nav data-active="customer.personal"
 *        data-i18n-attr="aria-label:app.sections" aria-label="Application sections"></nav>
 *        horizontal section menu, from LOS_APP_NAV
 *   <div class="los-fab dropup" data-los-app-actions></div>
 *        floating action menu, from LOS_APP_ACTIONS
 *
 * Under the Progress panel, a "Notes Manager" link (SF-137) opens the notes
 * modal (js/components/notes-manager.js); the files it needs are loaded on
 * first use (LOS.appNotes.open()).
 *
 * On pages with the summary bar, a small "N% Completed" bar is put after the
 * page-header help (?) button: share of sections marked completed
 * (LOS_PROGRESS.percent), redrawn with LOS.appNav.refresh().
 *
 * Events:  "los:app:action" on document with (event, action) when a floating
 *          action is chosen. Default handling (Print → window.print, others →
 *          info toast) runs unless a handler calls e.preventDefault().
 *
 * LOS_APP_NAV has the same shape as LOS_MENU (id, key, href, children — max
 * depth 2). LOS_APPLICATION / LOS_APP_NAV / LOS_APP_ACTIONS are mock data:
 * replace with the application API + role-based workflow config.
 * Scss: scss/components/_application.scss
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  function t(key) { return LOS.I18n ? LOS.I18n.t(key) : key; }
  function esc(s) { return LOS.util ? LOS.util.escapeHtml(s) : String(s); }
  // Text written with t() and tagged with data-i18n so I18n.apply() keeps it in sync
  function i18nSpan(key, cls) {
    return "<span" + (cls ? ' class="' + cls + '"' : "") + ' data-i18n="' + esc(key) + '">' + esc(t(key)) + "</span>";
  }
  var CHEVRON = LOS.icon("expand_more");
  var AVATAR = LOS.icon("person");

  /* ------------------------------------------------------------- Config */
  // The open application (mock — GET /api/applications/{appNo})
  //   stage.state: complete | active | pending
  //   optional per stage (LOS_APP.shellConfig): done, took | used, tat, over, declined (ms);
  //   owner: user the current stage is allocated to
  window.LOS_APPLICATION = window.LOS_APPLICATION || {
    appNo: "11281",
    customer: "Priya Nair",
    product: "Home Improvement",
    amount: "62,00,000",
    eta: "26 Mar 2027",
    stages: [
      { key: "stage.dde", icon: "edit_note", state: "complete", checks: [
        { key: "app.check.idVerified", done: true },
        { key: "app.check.feesCollected", done: true },
        { key: "app.check.creditScore", done: true },
        { key: "app.check.documents", done: true },
        { key: "app.check.exposure", done: false },
        { key: "app.check.verification", done: false }
      ] },
      { key: "app.stage.dataCheck", icon: "fact_check", state: "complete", checks: [
        { key: "app.check.creditScore", done: true },
        { key: "app.check.exposure", done: false }
      ] },
      { key: "app.stage.verification", icon: "verified_user", state: "active" },
      { key: "app.stage.underwriting", icon: "policy", state: "pending" },
      { key: "stage.offering", icon: "request_quote", state: "pending" },
      { key: "stage.disbursement", icon: "payments", state: "pending" }
    ]
  };

  // Application Summary opens the application last opened (js/pages/app-data.js)
  window.LOS_APP_NAV = window.LOS_APP_NAV || [
    { id: "summary", key: "app.nav.summary", href: "app-summary.html" },
    { id: "basic", key: "app.nav.basic", href: "basic-info.html" },
    {
      id: "customer", key: "app.nav.customer",
      children: [
        { id: "customer.personal", key: "app.nav.personal", href: "personal-info.html" },
        { id: "customer.income", key: "app.nav.income", href: "income-details.html", required: true },
        { id: "customer.employment", key: "app.nav.employment", href: "employment-details.html", required: true },
        { id: "customer.identification", key: "app.nav.identification", href: "identification-details.html" },
        { id: "customer.address", key: "app.nav.address", href: "address-details.html" },
        { id: "customer.debt", key: "app.nav.debt", href: "debt-details.html" },
        { id: "customer.living", key: "app.nav.livingExpenses", href: "living-expenses.html" },
        { id: "customer.repayment", key: "app.nav.repayment", href: "repayment.html" },
        { id: "customer.additional", key: "app.nav.additionalInfo", href: "additional-info.html" },
        { id: "customer.references", key: "app.nav.references", href: "references.html" }
      ]
    },
    { id: "asset", key: "app.nav.asset", href: "asset-details.html" },
    { id: "followUp", key: "app.nav.followUp", href: "follow-up.html" },
    { id: "documentation", key: "app.nav.documentation", href: "documentation.html" },
    {
      id: "loan", key: "app.nav.loanDetails",
      children: [
        { id: "loan.params", key: "app.nav.loanParams", href: "loan-details.html" },
        { id: "loan.stepUpDown", key: "app.nav.stepUpDown", href: "loan-step.html" },
        { id: "loan.freeFormat", key: "app.nav.freeFormat", href: "loan-free-format.html" }
      ]
    },
    {
      id: "insurance", key: "app.nav.insurance",
      children: [
        { id: "insurance.quotation", key: "app.nav.quotation", href: "insurance-quotation.html" },
        { id: "insurance.info", key: "app.nav.insuranceInfo", href: "insurance-details.html" }
      ]
    },
    { id: "charges", key: "app.nav.charges", href: "charges.html" },
    {
      id: "policy", key: "app.nav.policyReview",
      children: [
        // Policy Review (SF-109…116), in the order the data flows. The two
        // "Simah" entries are core Credit Bureau Response and Affordability; the
        // region pack names the local check (India: Affordability (FOIR)) and bureau.
        { id: "policy.bureau", key: "app.nav.bureauResponse", href: "bureau-response.html" },
        { id: "policy.affordability", key: "app.nav.affordability", href: "affordability.html",
          regionKey: function () { return window.LOS_AFFORD ? window.LOS_AFFORD.region().labelKey : ""; } },
        { id: "policy.creditScore", key: "app.nav.creditScore", href: "credit-score.html" },
        { id: "policy.check", key: "app.nav.policyCheck", href: "policy-check.html" },
        { id: "policy.exception", key: "app.nav.policyException", href: "policy-exception.html" }
      ]
    },
    {
      id: "offering", key: "app.nav.offering",
      children: [
        // Offering (SF-117…122): Offer Details, Down Payment, Loan Kit (§17.2.2, §17.2.3)
        { id: "offering.details", key: "app.nav.offerDetails", href: "offer-details.html" },
        { id: "offering.downPayment", key: "app.nav.downPayment", href: "down-payment.html" },
        { id: "offering.loanKit", key: "app.nav.loanKit", href: "loan-kit.html" }
      ]
    }
  ];

  // Icons are white (menu sits on the brand colour)
  window.LOS_APP_ACTIONS = window.LOS_APP_ACTIONS || [
    { id: "approve", icon: "task_alt" },
    { id: "decline", icon: "cancel" },
    { id: "return", icon: "undo" },
    { id: "submit", icon: "send" },
    { id: "kiv", icon: "visibility" },
    { id: "comments", icon: "comment" },
    { id: "workflow", icon: "account_tree" },
    { id: "print", icon: "print" }
  ];

  /* ------------------------------------------------------ Notes Manager */
  // SF-137: notes-manager.js and what it needs are loaded on first click, so
  // screens that never open it do not download AG Grid.
  var JS_BASE = (function () {
    var src = document.currentScript && document.currentScript.src;
    return src ? src.replace(/components\/application\.js(\?.*)?$/, "") : "../js/";
  })();
  var AG_GRID = "https://cdn.jsdelivr.net/npm/ag-grid-community@33.3.2/dist/ag-grid-community.min.js";

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function notesScripts() {
    return [
      [window.LOS_FOLLOWUP, JS_BASE + "pages/followup-data.js"],
      [window.agGrid, AG_GRID],
      [LOS.tableStore, JS_BASE + "components/table-store.js"],
      [$.fn.losDatatable, JS_BASE + "components/datatable.js"],
      [LOS.lookup, JS_BASE + "components/lookup.js"],
      [LOS.notesManager, JS_BASE + "components/notes-manager.js"]
    ].filter(function (x) { return !x[0]; }).map(function (x) { return x[1]; });
  }
  var notesLoading = null;
  function openNotes() {
    if (!notesLoading) {
      // In order: the datatable needs AG Grid, the modal needs all of them
      notesLoading = notesScripts().reduce(function (p, src) { return p.then(function () { return loadScript(src); }); }, Promise.resolve());
      notesLoading.catch(function () { notesLoading = null; });
    }
    return notesLoading.then(function () { LOS.notesManager.open(); });
  }
  $(document).on("click", "[data-los-notes]", function () {
    var $b = $(this).prop("disabled", true).attr("aria-busy", "true");
    openNotes().catch(function () {
      if (LOS.toast) LOS.toast({ type: "error", title: t("nm.title"), message: t("nm.loadError") });
    }).then(function () { $b.prop("disabled", false).removeAttr("aria-busy"); });
  });
  LOS.appNotes = { open: openNotes };

  // View Workflow (next to Manage Notes): processing-stage history in a modal,
  // js/components/workflow-viewer.js loaded on first use (no other dependencies)
  var workflowLoading = null;
  function openWorkflow() {
    if (!workflowLoading) {
      workflowLoading = LOS.workflowViewer ? Promise.resolve() : loadScript(JS_BASE + "components/workflow-viewer.js");
      workflowLoading.catch(function () { workflowLoading = null; });
    }
    return workflowLoading.then(function () { LOS.workflowViewer.open(); });
  }
  $(document).on("click", "[data-los-workflow]", function () {
    var $b = $(this).prop("disabled", true).attr("aria-busy", "true");
    openWorkflow().catch(function () {
      if (LOS.toast) LOS.toast({ type: "error", title: t("wf.title"), message: t("wf.loadError") });
    }).then(function () { $b.prop("disabled", false).removeAttr("aria-busy"); });
  });
  LOS.appWorkflow = { open: openWorkflow };

  /* ------------------------------------------------- Unknown application */
  // ?app= names an application that is not in the store (e.g. one converted
  // in an earlier session): no summary bar, menu or actions for the sample
  // application; "Application {app} not found." and a link to the Inbox, as
  // on the other application screens. hide: the screen's own content; the
  // alert goes before its first match outside the page header. Returns true when
  // the application is missing.
  LOS.appNotFound = function (hide) {
    var A = window.LOS_APP;
    if (!A || A.get(A.currentId())) return false;
    $(hide).not(".page-header *").first().before('<div class="los-alert los-alert--danger" role="alert" data-los-app-missing>' +
      '<span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
      '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
    $(hide).add(".los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
    return true;
  };

  /* ------------------------------------------------------------ Summary */
  var uid = 0;

  function renderSummary(el) {
    var app = window.LOS_APPLICATION, n = ++uid;
    var pct = el.getAttribute("data-los-progress") === "percent" && typeof app.pct === "number"
      ? '<span class="los-app-summary__pct">' + app.pct + "%</span>" : "";
    var progressId = "losAppProgress" + n;

    // Customer first as the hero (large name next to the avatar), the other
    // facts follow as "Label: value" pills
    var facts = [
      ["app.customer", app.customer, " los-app-summary__fact--hero"], ["app.appNo", app.appNo, "", "app.appNo.short"],
      ["app.product", app.product, ""], ["app.amount", app.amount, "", "app.amount.short"]
    ].map(function (f) {
      // f[3]: short label for phones (the long one shows from 576px)
      var dt = f[3] ? "<dt>" + i18nSpan(f[0], "los-app-summary__long") + i18nSpan(f[3], "los-app-summary__short") + "</dt>"
        : '<dt data-i18n="' + f[0] + '">' + esc(t(f[0])) + "</dt>";
      return '<div class="los-app-summary__fact' + f[2] + '">' + dt + "<dd>" + esc(f[1]) + "</dd></div>";
    }).join("");
    // Phones: the Progress button names the current stage ("Stage n of 6") and has a track bar
    var now = '<span class="los-app-summary__now"><strong class="los-app-summary__now-stage"></strong><span class="los-app-summary__now-of"></span></span>';
    var track = pct ? '<span class="los-app-summary__track" aria-hidden="true"><span style="width:' + app.pct + '%"></span></span>' : "";

    var steps = pipelineSteps(app.stages);
    var owner = app.owner ? '<span class="los-app-summary__owner">' + i18nSpan("app.allocated") + " <strong>" + esc(app.owner) + "</strong></span>" : "";
    // Manage Notes and View Workflow links, side by side (wrap on narrow screens)
    var notes = '<span class="los-app-summary__links">' +
      '<button type="button" class="los-btn los-btn--link los-btn--sm los-app-summary__notes" data-los-notes>' +
      LOS.icon("sticky_note_2", { cls: "los-btn__icon" }) + i18nSpan("nm.title") + "</button>" +
      '<button type="button" class="los-btn los-btn--link los-btn--sm los-app-summary__notes" data-los-workflow>' +
      LOS.icon("account_tree", { cls: "los-btn__icon" }) + i18nSpan("wf.title") + "</button></span>";
    var eta = '<span class="los-app-summary__eta">' + i18nSpan("app.eta") + " <strong>" + esc(app.eta) + "</strong></span>";
    // data-los-stage-detail: stage detail card under the pipeline (stage, owner, steps,
    // % done, dates) in place of the "Stage n of 6 | Allocated to" line
    var detail = el.hasAttribute("data-los-stage-detail") && app.stages.some(function (s) { return s.detail; });
    var foot = detail
      ? '<div class="los-stage-cap" aria-hidden="true"><strong class="los-stage-cap__name"></strong><span class="los-stage-cap__of"></span></div>' +
        '<div class="los-stage-detail" role="tabpanel" id="' + progressId + 'Detail"></div>' +
        '<div class="los-app-summary__foot los-app-summary__foot--end">' + notes + eta + "</div>"
      : '<div class="los-app-summary__foot"><span class="los-app-summary__where"><span data-los-current-stage></span>' + owner + "</span>" + notes + eta + "</div>";

    $(el).attr({ "data-i18n-attr": "aria-label:app.summary", "aria-label": t("app.summary") }).html(
      '<div class="los-app-summary__bar">' +
        '<span class="los-app-summary__avatar" aria-hidden="true"></span>' +
        '<dl class="los-app-summary__facts">' + facts + "</dl>" +
        '<button type="button" class="los-app-summary__toggle collapsed" data-bs-toggle="collapse" data-bs-target="#' + progressId +
          '" aria-expanded="false" aria-controls="' + progressId + '">' + i18nSpan("app.progress", "los-app-summary__toggle-text") + now + pct + CHEVRON + track + "</button>" +
      "</div>" +
      '<div class="collapse" id="' + progressId + '"><div class="los-app-summary__progress">' +
        '<ol class="los-app-pipeline' + (detail ? " los-app-pipeline--bar" : "") + '" data-i18n-attr="aria-label:app.stage" aria-label="' + esc(t("app.stage")) + '">' + steps + "</ol>" +
        foot +
      "</div></div>"
    );
    setAvatar(el, app.photo);
    fillNow(el);
    fillPipeline(el);
    if (detail) initStageDetail(el, app.stages);
  }

  /** Current stage in the Progress button (shown on phones): name and "Stage n of 6";
   *  "Completed" once every stage is done. Redone on language change. */
  function fillNow(root) {
    var stages = window.LOS_APPLICATION.stages, act = -1;
    stages.forEach(function (s, k) { if (s.state === "active") act = k; });
    $(root).find(".los-app-summary__now").each(function () {
      $(this).find(".los-app-summary__now-stage").text(act < 0 ? t("appStatus.completed") : t(stages[act].key));
      $(this).find(".los-app-summary__now-of").text(act < 0 ? "" : t("app.stageOf").replace("{n}", act + 1).replace("{total}", stages.length));
    });
  }

  /* ------------------------------------------------------- Stage detail */
  // Segments become tabs: choosing one shows its card (current stage first;
  // the last stage once every stage is done). Stage data: stages[i].detail
  // (LOS_APP.stageDetail in js/pages/app-data.js).
  var ICONS = { done: "check_circle", active: "progress_activity", pending: "radio_button_unchecked" };
  var ACT_STATE = { done: "app.check.done", active: "appStatus.inProgress", pending: "app.check.pending" };
  var DATE_KEY = { done: "app.sd.doneOn", due: "app.sd.dueBy", expected: "app.sd.expected", returned: "app.sd.returnedOn", declined: "app.sd.declinedOn" };

  /** Eyebrow key of a stage card: the stage's state */
  function stageKind(s) {
    if (s.declined) return "app.sd.declined";
    return { complete: "app.sd.completed", active: "app.sd.current", returned: "app.sd.returned" }[s.state] || "app.sd.upcoming";
  }

  function stageDetailHtml(s) {
    var d = s.detail, b = function (x) { return "<strong>" + esc(x) + "</strong>"; };
    var sep = '<span class="los-stage-detail__sep" aria-hidden="true">·</span>';
    var timing = [];
    if (d.start) timing.push(i18nSpan("app.sd.started") + " " + b(d.start));
    if (s.state === "active" && d.day) {
      timing.push('<span class="' + (d.day > d.days ? "is-over" : "") + '">' + b(t("app.sd.dayOf").replace("{n}", d.day).replace("{total}", d.days)) + "</span>");
    } else if (s.state === "complete" && typeof s.took === "number") {
      timing.push(i18nSpan("app.sd.took") + " " + b(dur(s.took)));
    } else {
      timing.push(i18nSpan("app.sd.tat") + " " + b(t("app.sd.days").replace("{n}", d.days)));
    }
    var who = [i18nSpan("app.sd.owner") + " " + b(d.owner) + ' <span class="los-stage-detail__role">(' + i18nSpan(d.role) + ")</span>"];
    if (d.next) who.push(i18nSpan("app.sd.next") + " " + '<strong data-i18n="' + esc(d.next) + '">' + esc(t(d.next)) + "</strong>");

    var acts = d.acts.map(function (a) {
      return '<li class="is-' + a.state + '">' + LOS.icon(ICONS[a.state], { size: "sm", filled: a.state === "done" }) +
        i18nSpan(ACT_STATE[a.state], "visually-hidden") + i18nSpan(a.key) + "</li>";
    }).join("");

    var pctText = d.pct + "% " + t("app.sd.complete");
    return '<div class="los-stage-detail__head">' +
        '<span class="los-stage-detail__tile">' + LOS.icon(s.state === "complete" ? "check_circle" : s.icon, { size: "md", filled: s.state === "complete" }) + "</span>" +
        '<div class="los-stage-detail__title">' + i18nSpan(stageKind(s), "los-stage-detail__eyebrow") +
          '<strong class="los-stage-detail__name" data-i18n="' + esc(s.key) + '">' + esc(t(s.key)) + "</strong>" +
          '<span class="los-stage-detail__line">' + timing.join(sep) + "</span>" +
          '<span class="los-stage-detail__line">' + who.join(sep) + "</span>" +
        "</div></div>" +
      '<ul class="los-stage-detail__acts" data-i18n-attr="aria-label:app.sd.activities" aria-label="' + esc(t("app.sd.activities")) + '">' + acts + "</ul>" +
      '<div class="los-stage-detail__end">' +
        '<span class="los-stage-detail__donut" role="img" aria-label="' + esc(pctText) + '" style="--los-sd-pct:' + d.pct + '">' +
          '<span aria-hidden="true"><strong>' + d.pct + "%</strong>" + i18nSpan("app.sd.complete") + "</span></span>" +
        (d.dateKind ? '<span class="los-stage-detail__date"><strong>' + esc(d.date) + "</strong>" + i18nSpan(DATE_KEY[d.dateKind]) + "</span>" : "") +
      "</div>";
  }

  function showStage(el, i) {
    var stages = $(el).data("losStages"), s = stages && stages[i];
    if (!s) return;
    var $steps = $(el).find(".los-app-pipeline__step");
    $steps.each(function (k) {
      $(this).toggleClass("is-selected", k === i).attr({ "aria-selected": k === i ? "true" : "false", tabindex: k === i ? "0" : "-1" });
    });
    var tone = s.state === "returned" || s.declined ? "stopped" : s.state === "active" ? "current" : s.state === "complete" ? "done" : "pending";
    $(el).data("losStageSel", i).find(".los-stage-detail")
      .attr({ "data-tone": tone, "aria-labelledby": $steps.eq(i).find(".los-app-pipeline__label").attr("id") })
      .html(stageDetailHtml(s));
    // Phone caption (the bar has no labels there): chosen stage and its position
    var $cap = $(el).find(".los-stage-cap").attr("data-tone", tone);
    $cap.find(".los-stage-cap__name").text(t(s.key));
    $cap.find(".los-stage-cap__of").text(t("app.stageOf").replace("{n}", i + 1).replace("{total}", stages.length));
  }

  function initStageDetail(el, stages) {
    var panelId = $(el).find(".los-stage-detail").attr("id");
    var $list = $(el).find(".los-app-pipeline").attr("role", "tablist");
    $list.children(".los-app-pipeline__step").attr({ role: "tab", "aria-controls": panelId });
    var act = -1;
    stages.forEach(function (s, k) { if (s.state === "active") act = k; });
    if (act < 0) stages.forEach(function (s, k) { if (s.state === "complete") act = k; });
    $(el).data("losStages", stages);
    showStage(el, Math.max(act, 0));
  }

  $(document).on("click", "[data-los-stage-detail] .los-app-pipeline__step", function (e) {
    if ($(e.target).closest("[data-los-stage-checks]").length) return;
    var el = $(this).closest("[data-los-stage-detail]")[0];
    showStage(el, $(this).index());
    scrollStepIntoView(this);
  });
  // Tabs: arrows move between stages (visual order, so mirrored in RTL), Home / End
  $(document).on("keydown", "[data-los-stage-detail] .los-app-pipeline__step", function (e) {
    var $steps = $(this).parent().children(), i = $(this).index(), n = $steps.length;
    var rtl = window.getComputedStyle(this).direction === "rtl";
    var to = { ArrowRight: rtl ? i - 1 : i + 1, ArrowLeft: rtl ? i + 1 : i - 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Enter" || e.key === " ") to = i;
    if (to === undefined) return;
    e.preventDefault();
    to = (to + n) % n;
    var el = $(this).closest("[data-los-stage-detail]")[0];
    showStage(el, to);
    // preventScroll: focus() would also scroll the page (in RTL towards the
    // hidden side menu); only the row scrolls
    $steps[to].focus({ preventScroll: true });
    scrollStepIntoView($steps[to]);
  });

  /** Customer photo in the summary bar avatar (src "" = person icon; the icon
   *  also comes back if the photo cannot be loaded). Without el: every summary bar. */
  function setAvatar(el, src) {
    $(el || "[data-los-app-summary]").find(".los-app-summary__avatar").each(function () {
      var $av = $(this).html(AVATAR);
      if (!src) return;
      $("<img>").attr({ src: src, alt: "" }).prop("hidden", true)
        .on("load", function () { $(this).prop("hidden", false); $av.children(".los-icon").remove(); })
        .on("error", function () { $(this).remove(); })
        .appendTo($av);
    });
  }

  /* ---------------------------------------------------- Stage pipeline */
  // Chevron blocks, one per stage, used by the summary bar and the Application
  // Overview (LOS.application.pipeline). Stage: { key, icon, state, … }
  //   state     complete | active | pending | returned (a later stage that sent it back)
  //   complete  done (date text), took (ms)     returned  done (date text)
  //   active    used, tat (ms), over, declined  checks    checklist popover items
  //   pct       share of the current stage done (fill of the segmented bar, .los-app-pipeline--bar)
  // Returned and declined blocks are red ("stopped").
  var pipeId = 0;
  function pipelineSteps(stages) {
    var n = ++pipeId;
    return stages.map(function (s, i) {
      var labelId = "losPipe" + n + "_" + i;
      var cls = "los-app-pipeline__step" + (s.state === "complete" ? " is-complete" : s.state === "active" ? " is-active" : "") +
        (s.state === "returned" || s.declined ? " is-stopped" : "") + (s.over ? " is-over" : "");
      var icon = LOS.icon(s.state === "complete" ? "check_circle" : s.icon, { size: "md", filled: s.state === "complete" });
      // Stages with a checklist get a focusable icon that opens it
      var marker = s.checks && s.checks.length
        ? '<button type="button" class="los-app-pipeline__icon" data-los-stage-checks aria-labelledby="' + labelId + '">' + icon + "</button>"
        : '<span class="los-app-pipeline__icon">' + icon + "</span>";
      var checks = s.checks && s.checks.length ? '<ul class="los-stage-checks" hidden>' + s.checks.map(function (c) {
        return '<li class="' + (c.done ? "is-done" : "is-pending") + '">' +
          i18nSpan(c.done ? "app.check.done" : "app.check.pending", "visually-hidden") + i18nSpan(c.key) + "</li>";
      }).join("") + "</ul>" : "";
      var data = ' data-state="' + esc(s.state) + '"' + (s.done ? ' data-done="' + esc(s.done) + '"' : "") +
        ["took", "used", "tat"].map(function (k) { return typeof s[k] === "number" ? " data-" + k + '="' + s[k] + '"' : ""; }).join("") +
        (s.over ? ' data-over=""' : "") + (s.declined ? ' data-declined=""' : "");
      // Segmented bar: the current segment is filled to the stage's % (s.pct, or the stage detail's)
      var segPct = typeof s.pct === "number" ? s.pct : s.detail && typeof s.detail.pct === "number" ? s.detail.pct : null;
      var fill = s.state === "active" && segPct !== null ? ' style="--los-seg-pct:' + segPct + '"' : "";
      return '<li class="' + cls + '"' + fill + (s.state === "active" ? ' aria-current="step"' : "") + ">" + marker +
        '<span class="los-app-pipeline__text"><span class="los-app-pipeline__label" id="' + labelId + '" data-i18n="' + esc(s.key) + '">' + esc(t(s.key)) + "</span>" +
        '<span class="los-app-pipeline__meta" data-los-pipe-meta' + data + "></span></span>" + checks + "</li>";
    }).join("");
  }

  // Status lines are written from data-* so they follow the language (durations use its units)
  function dur(ms) {
    var A = window.LOS_APP, mins = Math.round(ms / 6e4);
    if (mins > 0 && mins % 1440 === 0) return t("app.dur.d").replace("{d}", mins / 1440);
    return A && A.fmt ? A.fmt.dur(ms) : "";
  }

  /** Status line of one stage (plain function over the data-* values) */
  function pipeMeta(d) {
    if (d.state === "complete") {
      return [d.done, d.took !== undefined ? dur(+d.took) : ""].filter(Boolean).join(" · ") || t("appStatus.completed");
    }
    if (d.state === "active") {
      if (d.declined !== undefined) return t("appStatus.declined");
      return d.used !== undefined && d.tat !== undefined
        ? t("app.pipe.used").replace("{used}", dur(+d.used)).replace("{tat}", dur(+d.tat)) : t("appStatus.inProgress");
    }
    if (d.state === "returned") return [d.done, t("appStatus.return")].filter(Boolean).join(" · ");
    return t("appStatus.notStarted");
  }

  function fillPipeline(root) {
    $(root).find("[data-los-pipe-meta]").each(function () {
      var over = this.hasAttribute("data-over") && this.getAttribute("data-declined") === null;
      $(this).text(pipeMeta($(this).data()))
        .attr("title", over ? t("wl.beyondTat") : null)
        .prepend(over ? LOS.icon("schedule", { size: "2xs" }) + i18nSpan("wl.beyondTat", "visually-hidden") : "");
    });
  }

  // Narrow screens scroll the pipeline: bring the current stage into view once
  // it is visible (scroll the list itself; scrollIntoView would move the page).
  // Its start edge goes to the row's start, which matches the scroll-snap points.
  function scrollToCurrent(root) {
    $(root).find(".los-app-pipeline").addBack(".los-app-pipeline").each(function () {
      scrollStepIntoView($(this).find(".is-selected")[0] || $(this).find(".is-active")[0]);
    });
  }
  function scrollStepIntoView(step) {
    var list = step && step.parentNode;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    var lr = list.getBoundingClientRect(), cr = step.getBoundingClientRect();
    if (cr.left >= lr.left - 1 && cr.right <= lr.right + 1) return;
    list.scrollLeft += window.getComputedStyle(list).direction === "rtl" ? cr.right - lr.right : cr.left - lr.left;
  }
  $(document).on("shown.bs.collapse", ".collapse", function (e) { if (e.target === this) scrollToCurrent(this); });

  /* -------------------------------------------------------- Section nav */
  // Completed: a small filled green tick badge after the section name (SF-35)
  var DONE_ICON = LOS.icon("check_circle", { size: "xs", filled: true });

  // Redraw the section menu (e.g. after Mark Completed / Reopen)
  LOS.appNav = { refresh: function () { $("[data-los-app-nav]").each(function () { renderAppNav(this); }); renderProgress(); } };

  /* ---------------------------------------------- Header progress bar */
  function completion() {
    var P = window.LOS_PROGRESS, A = window.LOS_APP, appId = A && A.currentId && A.currentId();
    if (!P || !P.percent || !appId) return 0;
    var v = A.sectionApplies ? A.get(appId) : null;
    return P.percent(appId, v ? function (id) { return A.sectionApplies(v, id); } : null);
  }

  function renderProgress() {
    if (!$("[data-los-app-summary]").length) return;
    var pct = completion();
    var $help = $(".page-header__actions .page-header__help").first();
    if (!$help.length) return;
    var $bar = $help.siblings(".los-app-progress");
    if (!$bar.length) {
      $bar = $('<div class="los-app-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" data-i18n-attr="aria-label:app.progress">' +
        '<span class="los-app-progress__head"><strong class="los-app-progress__pct"></strong>' + i18nSpan("flow.completed", "los-app-progress__label") + "</span>" +
        '<span class="los-app-progress__track"><span class="los-app-progress__fill"></span></span></div>').insertAfter($help);
    }
    $bar.attr({ "aria-label": t("app.progress"), "aria-valuenow": pct, "aria-valuetext": pct + "% " + t("flow.completed") });
    $bar.find(".los-app-progress__pct").text(pct + "%");
    $bar.find(".los-app-progress__fill").css("width", pct + "%");
  }

  function renderAppNav(el) {
    var $nav = $(el);
    var active = String($nav.data("active") || "");

    // Sections marked completed (SF-35, js/pages/section-progress.js): a tick
    var P = window.LOS_PROGRESS, appId = window.LOS_APP && window.LOS_APP.currentId();
    var isDone = function (item) {
      if (!P || !appId) return false;
      // A group's sections the application does not use do not count (SF-100)
      var A = window.LOS_APP, v = A && A.sectionApplies ? A.get(appId) : null;
      var used = function (c) { return !v || A.sectionApplies(v, c.id); };
      return item.children ? P.groupDone(appId, item.children.filter(used).map(function (c) { return c.id; })) : P.sectionDone(appId, item.id);
    };
    var tick = function (item) {
      return isDone(item) ? '<span class="los-app-nav__done">' + DONE_ICON + i18nSpan("flow.completed", "visually-hidden") + "</span>" : "";
    };

    // Required sections (item.required; a client overlay may change the list): a red * as on form labels
    var req = function (item) {
      return item.required ? '<span class="los-app-nav__req" aria-hidden="true">*</span>' + i18nSpan("app.nav.required", "visually-hidden") : "";
    };

    var html = window.LOS_APP_NAV.map(function (item) {
      var isActive = active === item.id || active.indexOf(item.id + ".") === 0;
      var cls = "los-app-nav__link" + (isActive ? " is-active" : "");

      // Sections without a screen yet (href "#") are muted and show a "Soon"
      // toast (handler in shell.js); in dropdowns they also get a "Soon" badge
      var soon = function (x) { return !x.href || x.href === "#"; };
      if (!item.children) {
        return '<li><a class="' + cls + (soon(item) ? " is-soon" : "") + '" href="' + esc(item.href) + '"' + (soon(item) ? " data-los-soon" : "") +
          (active === item.id ? ' aria-current="page"' : "") + ">" + i18nSpan(item.key) + tick(item) + "</a></li>";
      }

      // Fixed strategy: the scrollable list would otherwise clip the menu
      return '<li class="dropdown">' +
        '<button type="button" class="' + cls + ' dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false"' +
          " data-bs-popper-config='{\"strategy\":\"fixed\"}'>" + i18nSpan(item.key) + tick(item) + "</button>" +
        '<ul class="dropdown-menu">' + item.children.map(function (child) {
          var on = active === child.id;
          var later = soon(child);
          return '<li><a class="dropdown-item' + (on ? " active" : "") + (later ? " is-soon" : "") + '" href="' + esc(child.href) + '"' +
            (later ? " data-los-soon" : "") + (on ? ' aria-current="page"' : "") + ">" + i18nSpan((child.regionKey && child.regionKey()) || child.key) + req(child) + tick(child) +
            (later ? i18nSpan("common.soon", "los-soon") : "") + "</a></li>";
        }).join("") + "</ul></li>";
    }).join("");

    $nav.html('<ul class="los-app-nav__list">' + html + "</ul>");

    // Keep the active section visible when the strip scrolls horizontally
    // (scroll the list itself — scrollIntoView would also scroll the page)
    var list = $nav.find(".los-app-nav__list")[0];
    var current = $nav.find(".is-active")[0];
    if (current && list.scrollWidth > list.clientWidth) {
      var lr = list.getBoundingClientRect(), cr = current.getBoundingClientRect();
      if (cr.right > lr.right) list.scrollLeft += cr.right - lr.right + 24;
      else if (cr.left < lr.left) list.scrollLeft -= lr.left - cr.left + 24;
    }

    $(list).on("scroll", function () { syncNavEdges($nav); });
    syncNavEdges($nav);
    syncStickyOffset();
    syncStuck();
  }

  /** Flag the edges that have more items so CSS can fade them (works in RTL:
   *  scrollLeft is 0 at the start and negative towards the end there). */
  function syncNavEdges($nav) {
    var list = $nav.find(".los-app-nav__list")[0];
    if (!list) return;
    var offset = Math.abs(list.scrollLeft);
    var max = list.scrollWidth - list.clientWidth;
    $nav.toggleClass("has-more-start", max > 1 && offset > 1)
        .toggleClass("has-more-end", max > 1 && offset < max - 1);
  }

  /** Height of the sticky section menu → --los-app-nav-h, so other sticky
   *  elements (e.g. the form section nav) can sit below it. */
  function syncStickyOffset() {
    var nav = document.querySelector("[data-los-app-nav]");
    document.documentElement.style.setProperty("--los-app-nav-h", (nav ? nav.offsetHeight : 0) + "px");
  }

  function syncLayout() {
    $("[data-los-app-nav]").each(function () { syncNavEdges($(this)); });
    syncStickyOffset();
    syncStuck();
  }

  /** Flag the section menu with .is-stuck while it is pinned under the header
   *  (CSS turns it blue). Not stuck when the menu is static (phones with a form nav). */
  function syncStuck() {
    $("[data-los-app-nav]").each(function () {
      var cs = window.getComputedStyle(this);
      var stuck = cs.position === "sticky" &&
        this.getBoundingClientRect().top <= (parseFloat(cs.top) || 0) + 1;
      $(this).toggleClass("is-stuck", stuck);
    });
  }

  // Capture phase: also catches scrolling inside a scroll container, not just the window
  var stuckFrame = 0;
  document.addEventListener("scroll", function () {
    if (stuckFrame) return;
    stuckFrame = window.requestAnimationFrame(function () { stuckFrame = 0; syncStuck(); });
  }, { capture: true, passive: true });

  // Screens that are not built yet: no jump to "#" (shell.js shows the "Soon" toast)
  $(document).on("click", '.los-app-nav a[href="#"]', function (e) { e.preventDefault(); });

  /* ------------------------------------------------------ Current stage */
  // Footer of the progress panel: "Stage 5 of 6" ("Completed" once all are done)
  function renderCurrentStage() {
    $("[data-los-current-stage]").each(function () {
      var $steps = $(this).closest(".los-app-summary").find(".los-app-pipeline__step");
      var $active = $steps.filter(".is-active");
      $(this).text($active.length
        ? t("app.stageOf").replace("{n}", $steps.index($active) + 1).replace("{total}", $steps.length)
        : t("appStatus.completed"));
    });
  }

  /* ----------------------------------------------------- Stage checklist */
  // Touch screens have no hover, and iOS does not focus buttons on tap
  var TOUCH = window.matchMedia && window.matchMedia("(hover: none)").matches;

  function initStageChecks(root) {
    $(root).find("[data-los-stage-checks]").each(function () {
      var marker = this;
      window.bootstrap.Popover.getOrCreateInstance(marker, {
        trigger: TOUCH ? "click" : "hover focus",
        placement: "bottom",
        html: true,
        // Read on every show so the list is in the current language
        title: function () { return $(marker).closest(".los-app-pipeline__step").find(".los-app-pipeline__label").text(); },
        content: function () {
          return $(marker).closest(".los-app-pipeline__step").find(".los-stage-checks").clone().removeAttr("hidden")[0].outerHTML;
        }
      });
    });
  }

  // Tap-to-open popovers: a tap anywhere else closes them
  $(document).on("click", function (e) {
    if (!TOUCH || $(e.target).closest("[data-los-stage-checks], .popover").length) return;
    $("[data-los-stage-checks]").each(function () {
      var pop = window.bootstrap && window.bootstrap.Popover.getInstance(this);
      if (pop) pop.hide();
    });
  });

  /* ----------------------------------------------------- Floating actions */
  function renderActions(el) {
    $(el).html(
      '<button type="button" class="los-fab__toggle" data-bs-toggle="dropdown" aria-expanded="false"' +
        ' data-i18n-attr="aria-label:app.actions" aria-label="' + esc(t("app.actions")) + '">' +
        LOS.icon("apps", { cls: "los-fab__open" }) + LOS.icon("close", { cls: "los-fab__close" }) +
      "</button>" +
      '<ul class="dropdown-menu dropdown-menu-end los-fab__menu">' + window.LOS_APP_ACTIONS.map(function (a) {
        return '<li><button type="button" class="dropdown-item" data-los-app-action="' + esc(a.id) + '">' +
          LOS.icon(a.icon, { size: "sm" }) + i18nSpan("app.act." + a.id) + "</button></li>";
      }).join("") + "</ul>"
    );
  }

  $(document).on("click", "[data-los-app-action]", function () {
    var action = $(this).attr("data-los-app-action");
    var e = $.Event("los:app:action");
    $(document).trigger(e, [action]);
    if (e.isDefaultPrevented()) return;
    if (action === "print") { window.print(); return; }
    // Workflow decisions are taken on the screen of the stage the application
    // is at (Preliminary → Application Summary; later stages → app-stage.html);
    // Workflow opens the Overview (App Tracker). Pages can override (above).
    var A = window.LOS_APP, v = A && A.get(A.currentId());
    if (v && /^(submit|approve|decline|return)$/.test(action)) {
      if (!v.open) { LOS.toast({ type: "info", title: t("app.act." + action), message: t("appClosed." + v.closed) }); return; }
      window.location.href = A.stageHref(v.stage, v.appId);
      return;
    }
    if (v && action === "workflow") { window.location.href = "app-overview.html?app=" + encodeURIComponent(v.appId); return; }
    // Comments & Notes (BRD §22.3) live on Follow Up (SF-77)
    if (v && action === "comments") { window.location.href = "follow-up.html?app=" + encodeURIComponent(v.appId); return; }
    LOS.toast({ type: "info", title: t("app.act." + action), message: t("common.soonMsg") });
  });

  /* ---------------------------------------------------------------- Boot */
  LOS.application = {
    renderSummary: renderSummary,
    renderNav: renderAppNav,
    renderActions: renderActions,
    initStageChecks: initStageChecks,
    renderCurrentStage: renderCurrentStage,
    renderProgress: renderProgress,
    setAvatar: function (src) { setAvatar(null, src); },
    // Chevron stage pipeline for other screens: $(ol.los-app-pipeline).html(html(stages)),
    // then fill(ol) (status lines; redone on language change) and scrollToCurrent(ol)
    pipeline: { html: pipelineSteps, fill: fillPipeline, scrollToCurrent: scrollToCurrent }
  };

  $(function () {
    $("[data-los-app-summary]").each(function () { renderSummary(this); });
    $("[data-los-app-nav]").each(function () { renderAppNav(this); });
    $("[data-los-app-actions]").each(function () { renderActions(this); });
    initStageChecks(document);
    renderCurrentStage();
    renderProgress();
    $(document).on("los:languagechange", renderProgress);
  });

  var resizeTimer;
  $(window).on("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(syncLayout, 100);
  });

  // Popovers cache placement (LTR/RTL) on creation: rebuild after a language change.
  // Label widths change too, so re-check the menu's scroll edges and height.
  $(document).on("los:languagechange", function () {
    $("[data-los-stage-checks]").each(function () {
      var pop = window.bootstrap && window.bootstrap.Popover.getInstance(this);
      if (pop) pop.dispose();
    });
    if (window.bootstrap) initStageChecks(document);
    renderCurrentStage();
    fillNow(document);
    fillPipeline(document);
    $("[data-los-stage-detail]").each(function () { showStage(this, $(this).data("losStageSel") || 0); });
    syncLayout();
  });
})(window.jQuery, window, document);
