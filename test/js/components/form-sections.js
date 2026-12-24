/* =============================================================================
 * LOS — FORM SECTIONS (long definition forms: tabs + collapsible panels)
 * -----------------------------------------------------------------------------
 * Used by sub-product-definition.html and scheme-definition.html.
 *
 *   [data-los-panels-toggle]        page-level "Collapse All" / "Expand All"
 *                                   for the panels of the active tab pane
 *
 *   input[data-los-ph="i18n.key"]   placeholder = "Enter" + translated label,
 *                                   refreshed on language change
 *   .los-panel__toggle               "Hide" / "Show All" label follows the
 *                                   Bootstrap collapse state
 *   LOS.formSections.reveal($scope)  after LOS.validate() fails: opens the tab
 *                                   + panel holding the first error, focuses it
 *   [data-los-section-nav]           sticky left "jump to section" nav: animated
 *                                   scroll, opens collapsed panels, scroll-spy,
 *                                   arrival flash (styles: _section-nav.scss)
 *   [data-los-section-nav-toggle]    shows / hides the nav named by aria-controls
 *   LOS.formSections.subform($el, { onAdd(values, texts) })
 *                                   add-row editor ([data-los-subform]) with
 *                                   [data-subform-add] / [data-subform-clear]
 *                                   buttons; returns { read, clear }
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n ? LOS.I18n.t(k) : k; };

  /* ------------------------------------------------------- Placeholders */
  function applyPlaceholders(root) {
    $(root || document).find("[data-los-ph]").each(function () {
      this.placeholder = t("fm.enter") + " " + t(this.getAttribute("data-los-ph"));
    });
  }
  $(document).on("los:languagechange", function () { applyPlaceholders(); });

  /* ------------------------------------------- Panel Hide / Show label */
  function setToggleLabel($collapse, open) {
    var $label = $('.los-panel__toggle[data-bs-target="#' + $collapse.attr("id") + '"] [data-i18n]');
    var key = open ? "pd.hide" : "pd.showAll";
    $label.attr("data-i18n", key).text(t(key));
  }
  $(document)
    .on("show.bs.collapse", ".los-panel > .collapse", function (e) { if (e.target === this) setToggleLabel($(this), true); })
    .on("hide.bs.collapse", ".los-panel > .collapse", function (e) { if (e.target === this) setToggleLabel($(this), false); });

  /* ------------------------------- Page-level Collapse All / Expand All */
  // [data-los-panels-toggle] acts on the panels of the active tab pane in the
  // same form (or the form named by its form="…" attribute, e.g. when the
  // button sits in the page header). Label shows "Collapse All" while any panel is open.
  function panelsOf(btn) {
    var $scope = $(btn.form || $(btn).closest("form")[0] || []);
    if (!$scope.length) $scope = $(document.body);
    var $pane = $scope.find(".tab-pane.active");
    return ($pane.length ? $pane : $scope).find(".los-panel > .collapse");
  }

  function syncPanelsToggle(btn) {
    var anyOpen = panelsOf(btn).filter(".show").length > 0;
    var key = anyOpen ? "fm.collapseAll" : "fm.expandAll";
    $(btn).attr("aria-expanded", anyOpen ? "true" : "false")
      .find("[data-i18n]").attr("data-i18n", key).text(t(key));
  }

  function syncAllPanelsToggles() {
    $("[data-los-panels-toggle]").each(function () { syncPanelsToggle(this); });
  }

  $(document)
    .on("click", "[data-los-panels-toggle]", function () {
      var $panels = panelsOf(this);
      var open = !($panels.filter(".show").length > 0);
      $panels.each(function () {
        var c = window.bootstrap.Collapse.getOrCreateInstance(this, { toggle: false });
        if (open) c.show(); else c.hide();
      });
      // Update immediately; the collapse events re-sync once transitions end
      var key = open ? "fm.collapseAll" : "fm.expandAll";
      $(this).attr("aria-expanded", open ? "true" : "false")
        .find("[data-i18n]").attr("data-i18n", key).text(t(key));
    })
    .on("shown.bs.collapse hidden.bs.collapse shown.bs.tab", syncAllPanelsToggles);

  /* ------------------------------------------- Reveal first invalid field */
  function reveal($scope) {
    var $field = $($scope).find(".los-field--error").first();
    if (!$field.length) return;

    var $pane = $field.closest(".tab-pane");
    if ($pane.length && !$pane.hasClass("active")) {
      var tabBtn = document.querySelector('[data-bs-target="#' + $pane.attr("id") + '"]');
      if (tabBtn) window.bootstrap.Tab.getOrCreateInstance(tabBtn).show();
    }
    var $collapse = $field.closest(".collapse");
    if ($collapse.length && !$collapse.hasClass("show")) {
      window.bootstrap.Collapse.getOrCreateInstance($collapse[0], { toggle: false }).show();
    }
    // Wait for tab / collapse transitions before focusing
    setTimeout(function () {
      var $c = $field.find(".los-field__control").first();
      $c[0].scrollIntoView({ block: "center", behavior: "smooth" });
      $c.trigger("focus");
    }, 350);
  }

  /* --------------------------------------------------- Add-row sub-form */
  function subform($el, options) {
    $el = $($el);

    /** values: raw form values · texts: display text (selected option label / checked labels) */
    function read() {
      var values = {}, texts = {};
      $el.find("input[name], select[name]").each(function () {
        var name = this.name;
        if (this.type === "checkbox") {
          values[name] = values[name] || [];
          texts[name] = texts[name] || [];
          if (this.checked) {
            values[name].push(this.value);
            texts[name].push($(this).next("span").text());
          }
        } else if (this.tagName === "SELECT") {
          values[name] = this.value;
          texts[name] = this.value ? $(this.options[this.selectedIndex]).text() : "";
        } else {
          values[name] = this.value.trim();
          texts[name] = this.value.trim();
        }
      });
      return { values: values, texts: texts };
    }

    function clear() {
      $el.find("input[name]").each(function () {
        if (this.type === "checkbox") this.checked = false; else this.value = "";
      });
      $el.find("select[name]").prop("selectedIndex", 0);
      $el.find(".los-field--error").removeClass("los-field--error")
        .find("[aria-invalid]").removeAttr("aria-invalid");
    }

    $el.on("click", "[data-subform-clear]", clear);
    $el.on("click", "[data-subform-add]", function () {
      if (!LOS.validate($el)) return;
      var r = read();
      options.onAdd(r.values, r.texts);
      clear();
    });
    // Enter inside the sub-form adds the row instead of submitting the page form
    $el.on("keydown", "input", function (e) {
      if (e.key === "Enter") { e.preventDefault(); $el.find("[data-subform-add]").trigger("click"); }
    });

    return { read: read, clear: clear };
  }

  /* ------------------------------------------- Section nav (sticky jump links) */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initSectionNav(nav) {
    var $nav = $(nav);
    var $links = $nav.find(".los-section-nav__link");
    var $scroller = $(document.scrollingElement || document.documentElement);
    var spyLocked = false;

    function sections() {
      return $links.map(function () { return document.getElementById(this.getAttribute("href").slice(1)); }).get();
    }

    // Space taken by the fixed app header, the sticky application section menu
    // on loan-application screens (application.js), and the nav strip itself
    // on small screens
    function topOffset() {
      var header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--los-header-h")) || 50;
      var appNav = document.querySelector(".los-app-nav");
      var appNavH = appNav && getComputedStyle(appNav).position === "sticky" ? appNav.offsetHeight : 0;
      var stacked = window.matchMedia("(max-width: 991.98px)").matches;
      return header + appNavH + (stacked ? nav.offsetHeight : 0) + 16;
    }

    function setActive($link) {
      $links.removeClass("is-active").removeAttr("aria-current");
      $link.addClass("is-active").attr("aria-current", "true");
      // Keep the active pill visible in the horizontal (small-screen) strip
      var list = $nav.find(".los-section-nav__list")[0];
      if (list.scrollWidth > list.clientWidth) {
        list.scrollTo({ left: $link[0].offsetLeft - 16, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }

    $nav.on("click", ".los-section-nav__link", function (e) {
      e.preventDefault();
      var $link = $(this);
      var target = document.getElementById(this.getAttribute("href").slice(1));
      if (!target) return;

      // Open the panel if it was collapsed
      var collapse = target.querySelector(":scope > .collapse");
      if (collapse && !collapse.classList.contains("show")) {
        window.bootstrap.Collapse.getOrCreateInstance(collapse, { toggle: false }).show();
      }

      setActive($link);
      spyLocked = true;
      var top = $(target).offset().top - topOffset();
      // Bootstrap sets `scroll-behavior: smooth` on :root, which fights the
      // per-frame jQuery animation — switch it off while animating.
      var root = document.documentElement;
      root.style.scrollBehavior = "auto";
      $scroller.stop(true).animate({ scrollTop: Math.max(0, top) }, reduceMotion ? 0 : 600, "swing", function () {
        root.style.scrollBehavior = "";
        spyLocked = false;
        // Accessibility: move focus to the section without another jump
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
        // Brief arrival highlight
        target.classList.remove("is-section-target");
        void target.offsetWidth; // restart the animation
        target.classList.add("is-section-target");
      });
    });

    // Scroll-spy: highlight the section currently at the top of the viewport
    var ticking = false;
    function spy() {
      ticking = false;
      if (spyLocked || !nav.offsetParent) return; // animating, or tab hidden
      var line = topOffset() + 8;
      var list = sections(), current = list[0];
      var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      list.forEach(function (sec) { if (sec && sec.getBoundingClientRect().top <= line) current = sec; });
      if (atBottom) {
        // Last sections can't reach the top; pick the last one that is visible
        list.forEach(function (sec) { if (sec && sec.getBoundingClientRect().top < window.innerHeight) current = sec; });
      }
      var $link = $links.filter('[href="#' + current.id + '"]');
      if (!$link.hasClass("is-active")) setActive($link);
    }
    $(window).on("scroll resize", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(spy); }
    });
    // Panels opening / closing shift the layout
    $(document).on("shown.bs.collapse hidden.bs.collapse shown.bs.tab", spy);
  }

  // [data-los-section-nav-toggle aria-controls="navId"] shows / hides the nav;
  // hidden = .is-nav-hidden on the .los-section-layout (body goes full width)
  $(document).on("click", "[data-los-section-nav-toggle]", function () {
    var nav = document.getElementById(this.getAttribute("aria-controls"));
    if (!nav) return;
    var show = this.getAttribute("aria-expanded") !== "true";
    $(nav).closest(".los-section-layout").toggleClass("is-nav-hidden", !show);
    this.setAttribute("aria-expanded", show ? "true" : "false");
    if (show) $(window).trigger("scroll"); // scroll-spy highlights the current section
  });

  // A nav inside a tab pane: hide its toggle while another tab is active
  function syncSectionNavToggles() {
    $("[data-los-section-nav-toggle]").each(function () {
      var nav = document.getElementById(this.getAttribute("aria-controls"));
      var pane = nav && $(nav).closest(".tab-pane")[0];
      this.hidden = !!pane && !pane.classList.contains("active");
    });
  }
  $(document).on("shown.bs.tab", syncSectionNavToggles);

  LOS.formSections = { applyPlaceholders: applyPlaceholders, reveal: reveal, subform: subform };

  $(function () {
    applyPlaceholders();
    $("[data-los-section-nav]").each(function () { initSectionNav(this); });
  });

})(window.jQuery, window);
