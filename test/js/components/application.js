/* =============================================================================
 * LOS — APPLICATION CONTEXT (shared by every loan-application screen)
 * -----------------------------------------------------------------------------
 * Drop these placeholders into a page and they are rendered from config:
 *
 *   <section class="los-app-summary" data-los-app-summary></section>
 *        key facts + collapsible stage stepper, from LOS_APPLICATION
 *   <nav class="los-app-nav" data-los-app-nav data-active="customer.personal"
 *        data-i18n-attr="aria-label:app.sections" aria-label="Application sections"></nav>
 *        horizontal section menu, from LOS_APP_NAV
 *   <div class="los-fab dropup" data-los-app-actions></div>
 *        floating action menu, from LOS_APP_ACTIONS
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
  function img(file) { return window.LOS_ROOT + "assets/images/svg/" + file; }
  // Text written with t() and tagged with data-i18n so I18n.apply() keeps it in sync
  function i18nSpan(key, cls) {
    return "<span" + (cls ? ' class="' + cls + '"' : "") + ' data-i18n="' + esc(key) + '">' + esc(t(key)) + "</span>";
  }
  var CHEVRON = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 8l4.5 4.5L14.5 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ------------------------------------------------------------- Config */
  // The open application (mock — GET /api/applications/{appNo})
  //   stage.state: complete | active | pending
  window.LOS_APPLICATION = window.LOS_APPLICATION || {
    appNo: "11281",
    customer: "Priya Nair",
    product: "Home Improvement",
    amount: "62,00,000",
    eta: "26 Mar 2027",
    stages: [
      { key: "stage.dde", icon: "data entry.svg", state: "complete", checks: [
        { key: "app.check.idVerified", done: true },
        { key: "app.check.feesCollected", done: true },
        { key: "app.check.creditScore", done: true },
        { key: "app.check.documents", done: true },
        { key: "app.check.exposure", done: false },
        { key: "app.check.verification", done: false }
      ] },
      { key: "app.stage.dataCheck", icon: "data check.svg", state: "complete", checks: [
        { key: "app.check.creditScore", done: true },
        { key: "app.check.exposure", done: false }
      ] },
      { key: "app.stage.verification", icon: "verification.svg", state: "active" },
      { key: "app.stage.underwriting", icon: "underwriting.svg", state: "pending" },
      { key: "stage.offering", icon: "offer.svg", state: "pending" },
      { key: "stage.disbursement", icon: "disbursement.svg", state: "pending" }
    ]
  };

  window.LOS_APP_NAV = window.LOS_APP_NAV || [
    { id: "basic", key: "app.nav.basic", href: "basic-info.html" },
    {
      id: "customer", key: "app.nav.customer",
      children: [
        { id: "customer.personal", key: "app.nav.personal", href: "personal-info.html" },
        { id: "customer.income", key: "app.nav.income", href: "#" },
        { id: "customer.employment", key: "app.nav.employment", href: "#" },
        { id: "customer.identification", key: "app.nav.identification", href: "#" },
        { id: "customer.address", key: "app.nav.address", href: "#" },
        { id: "customer.debt", key: "app.nav.debt", href: "#" },
        { id: "customer.living", key: "app.nav.livingExpenses", href: "#" },
        { id: "customer.repayment", key: "app.nav.repayment", href: "#" },
        { id: "customer.additional", key: "app.nav.additionalInfo", href: "#" },
        { id: "customer.references", key: "app.nav.references", href: "#" }
      ]
    },
    { id: "asset", key: "app.nav.asset", href: "#" },
    { id: "followUp", key: "app.nav.followUp", href: "#" },
    { id: "documentation", key: "app.nav.documentation", href: "#" },
    {
      id: "loan", key: "app.nav.loanDetails",
      children: [
        { id: "loan.params", key: "app.nav.loanParams", href: "#" },
        { id: "loan.stepUpDown", key: "app.nav.stepUpDown", href: "#" },
        { id: "loan.freeFormat", key: "app.nav.freeFormat", href: "#" }
      ]
    },
    {
      id: "insurance", key: "app.nav.insurance",
      children: [
        { id: "insurance.quotation", key: "app.nav.quotation", href: "#" },
        { id: "insurance.info", key: "app.nav.insuranceInfo", href: "#" }
      ]
    },
    { id: "charges", key: "app.nav.charges", href: "#" },
    {
      id: "policy", key: "app.nav.policyReview",
      children: [
        { id: "policy.creditScore", key: "app.nav.creditScore", href: "#" },
        { id: "policy.check", key: "app.nav.policyCheck", href: "#" },
        { id: "policy.exception", key: "app.nav.policyException", href: "#" },
        { id: "policy.simah", key: "app.nav.simahAff", href: "#" },
        { id: "policy.simahResponse", key: "app.nav.simahAffResp", href: "#" }
      ]
    },
    {
      id: "offering", key: "app.nav.offering",
      children: [
        { id: "offering.details", key: "app.nav.offerDetails", href: "#" },
        { id: "offering.downPayment", key: "app.nav.downPayment", href: "#" }
      ]
    }
  ];

  // Icons are white (menu sits on the brand colour)
  window.LOS_APP_ACTIONS = window.LOS_APP_ACTIONS || [
    { id: "approve", icon: "approve.svg" },
    { id: "decline", icon: "rejected.svg" },
    { id: "return", icon: "return.svg" },
    { id: "submit", icon: "subit.svg" },
    { id: "kiv", icon: "kiv-w.svg" },
    { id: "comments", icon: "comments.svg" },
    { id: "workflow", icon: "workflow.svg" },
    { id: "print", icon: "print.svg" }
  ];

  /* ------------------------------------------------------------ Summary */
  var uid = 0;

  function renderSummary(el) {
    var app = window.LOS_APPLICATION, n = ++uid;
    var progressId = "losAppProgress" + n;

    var facts = [
      ["app.appNo", app.appNo], ["app.customer", app.customer],
      ["app.product", app.product], ["app.amount", app.amount]
    ].map(function (f) {
      return '<div class="los-app-summary__fact"><dt data-i18n="' + f[0] + '">' + esc(t(f[0])) + "</dt><dd>" + esc(f[1]) + "</dd></div>";
    }).join("");

    var steps = app.stages.map(function (s, i) {
      var labelId = "losStage" + n + "_" + i;
      var cls = "los-stepper__step" + (s.state === "complete" ? " is-complete" : s.state === "active" ? " is-active" : "");
      var icon = '<img src="' + esc(img(s.icon)) + '" alt="">';
      // Completed stages with a checklist get a focusable marker that opens it
      var marker = s.checks && s.checks.length
        ? '<button type="button" class="los-stepper__marker" data-los-stage-checks aria-labelledby="' + labelId + '">' + icon + "</button>"
        : '<span class="los-stepper__marker">' + icon + "</span>";
      var checks = s.checks && s.checks.length ? '<ul class="los-stage-checks" hidden>' + s.checks.map(function (c) {
        return '<li class="' + (c.done ? "is-done" : "is-pending") + '">' +
          i18nSpan(c.done ? "app.check.done" : "app.check.pending", "visually-hidden") + i18nSpan(c.key) + "</li>";
      }).join("") + "</ul>" : "";
      return '<li class="' + cls + '"' + (s.state === "active" ? ' aria-current="step"' : "") + ">" + marker +
        '<span class="los-stepper__label" id="' + labelId + '" data-i18n="' + esc(s.key) + '">' + esc(t(s.key)) + "</span>" + checks + "</li>";
    }).join("");

    $(el).attr({ "data-i18n-attr": "aria-label:app.summary", "aria-label": t("app.summary") }).html(
      '<div class="los-app-summary__bar">' +
        '<dl class="los-app-summary__facts">' + facts + "</dl>" +
        '<button type="button" class="los-app-summary__toggle collapsed" data-bs-toggle="collapse" data-bs-target="#' + progressId +
          '" aria-expanded="false" aria-controls="' + progressId + '">' + i18nSpan("app.progress", "los-app-summary__toggle-text") + CHEVRON + "</button>" +
      "</div>" +
      '<div class="collapse" id="' + progressId + '"><div class="los-app-summary__progress">' +
        '<ol class="los-stepper los-app-summary__stepper" data-i18n-attr="aria-label:app.stage" aria-label="' + esc(t("app.stage")) + '">' + steps + "</ol>" +
        // Phones only (stepper labels are hidden there)
        '<p class="los-app-summary__current" data-los-current-stage aria-hidden="true"></p>' +
        '<div class="los-app-summary__eta"><strong>' + esc(app.eta) + "</strong>" + i18nSpan("app.eta") + "</div>" +
      "</div></div>"
    );
  }

  /* -------------------------------------------------------- Section nav */
  function renderAppNav(el) {
    var $nav = $(el);
    var active = String($nav.data("active") || "");

    var html = window.LOS_APP_NAV.map(function (item) {
      var isActive = active === item.id || active.indexOf(item.id + ".") === 0;
      var cls = "los-app-nav__link" + (isActive ? " is-active" : "");

      if (!item.children) {
        return '<li><a class="' + cls + '" href="' + esc(item.href) + '"' +
          (active === item.id ? ' aria-current="page"' : "") + ">" + i18nSpan(item.key) + "</a></li>";
      }

      // Fixed strategy: the scrollable list would otherwise clip the menu
      return '<li class="dropdown">' +
        '<button type="button" class="' + cls + ' dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false"' +
          " data-bs-popper-config='{\"strategy\":\"fixed\"}'>" + i18nSpan(item.key) + "</button>" +
        '<ul class="dropdown-menu">' + item.children.map(function (child) {
          var on = active === child.id;
          return '<li><a class="dropdown-item' + (on ? " active" : "") + '" href="' + esc(child.href) + '"' +
            (on ? ' aria-current="page"' : "") + ">" + i18nSpan(child.key) + "</a></li>";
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
  }

  // Screens that are not built yet
  $(document).on("click", '.los-app-nav a[href="#"]', function (e) { e.preventDefault(); });

  /* ------------------------------------------- Current stage (phones) */
  // Stepper labels are hidden on phones; spell out "Verification · Stage 3 of 6"
  function renderCurrentStage() {
    $("[data-los-current-stage]").each(function () {
      var $steps = $(this).closest(".los-app-summary").find(".los-stepper__step");
      var $active = $steps.filter(".is-active");
      if (!$active.length) { $(this).empty(); return; }
      var n = $steps.index($active) + 1;
      $(this).html("<strong>" + esc($active.find(".los-stepper__label").text()) + "</strong> · " +
        esc(t("app.stageOf").replace("{n}", n).replace("{total}", $steps.length)));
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
        title: function () { return $(marker).closest(".los-stepper__step").find(".los-stepper__label").text(); },
        content: function () {
          return $(marker).closest(".los-stepper__step").find(".los-stage-checks").clone().removeAttr("hidden")[0].outerHTML;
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
        '<svg class="los-fab__open" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          [5, 12, 19].map(function (y) { return [5, 12, 19].map(function (x) { return '<circle cx="' + x + '" cy="' + y + '" r="2"/>'; }).join(""); }).join("") +
        "</svg>" +
        '<svg class="los-fab__close" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>' +
      "</button>" +
      '<ul class="dropdown-menu dropdown-menu-end los-fab__menu">' + window.LOS_APP_ACTIONS.map(function (a) {
        return '<li><button type="button" class="dropdown-item" data-los-app-action="' + esc(a.id) + '">' +
          '<img src="' + esc(img(a.icon)) + '" alt="">' + i18nSpan("app.act." + a.id) + "</button></li>";
      }).join("") + "</ul>"
    );
  }

  $(document).on("click", "[data-los-app-action]", function () {
    var action = $(this).attr("data-los-app-action");
    var e = $.Event("los:app:action");
    $(document).trigger(e, [action]);
    if (e.isDefaultPrevented()) return;
    // Default until the workflow service is connected
    if (action === "print") { window.print(); return; }
    LOS.toast({ type: "info", title: t("app.act." + action), message: t("app.actionQueued") });
  });

  /* ---------------------------------------------------------------- Boot */
  LOS.application = {
    renderSummary: renderSummary,
    renderNav: renderAppNav,
    renderActions: renderActions,
    initStageChecks: initStageChecks,
    renderCurrentStage: renderCurrentStage
  };

  $(function () {
    $("[data-los-app-summary]").each(function () { renderSummary(this); });
    $("[data-los-app-nav]").each(function () { renderAppNav(this); });
    $("[data-los-app-actions]").each(function () { renderActions(this); });
    initStageChecks(document);
    renderCurrentStage();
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
    syncLayout();
  });
})(window.jQuery, window, document);
