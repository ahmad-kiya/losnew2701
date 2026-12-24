/* =============================================================================
 * LOS — APPLICATION SHELL (jQuery 4)
 * -----------------------------------------------------------------------------
 * Modules (each maps to a future React/Angular service or component):
 *   Store      – localStorage wrapper
 *   I18n       – translations, language switch, LTR/RTL + Bootstrap RTL CSS
 *   Preferences – template / theme / font size / spacing flyout (per user)
 *   Theme      – header light/dark switch (shortcut for Preferences → Theme)
 *   Sidebar    – 3-level menu render, accordion, rail/expanded/off-canvas
 *   Search     – Kiya AI Spotlight global search (logic: components/search-core.js)
 *   DemoPage   – demo-only helpers for this master layout page
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOCALES = window.LOS_LOCALES || {};
  var MENU = window.LOS_MENU || [];
  var DESKTOP_MQ = window.matchMedia("(min-width: 992px)");
  var $html = $(document.documentElement);

  /* --------------------------------------------------------------- Utils */
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /** Escape text and wrap case-insensitive matches of `query` in <mark>. */
  function highlight(text, query) {
    var safe = escapeHtml(text);
    if (!query) return safe;
    return safe.replace(new RegExp("(" + escapeRegExp(escapeHtml(query)) + ")", "gi"), "<mark>$1</mark>");
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  /* --------------------------------------------------------------- Store */
  var Store = {
    get: function (key, fallback) {
      try {
        var v = window.localStorage.getItem("los." + key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem("los." + key, value); } catch (e) { /* private mode */ }
    }
  };

  /* ---------------------------------------------------------------- I18n */
  var I18n = {
    lang: "en",

    init: function () {
      var saved = Store.get("lang", "en");
      this.lang = LOCALES[saved] ? saved : "en";
      this.apply();

      $("#languageMenu").on("click", "[data-lang]", function () {
        I18n.setLanguage($(this).data("lang"));
      });
    },

    /** Translate a key for the current language (falls back to EN, then key). */
    t: function (key) {
      var dict = LOCALES[this.lang] || {};
      if (dict[key] !== undefined) return dict[key];
      if (LOCALES.en && LOCALES.en[key] !== undefined) return LOCALES.en[key];
      return key;
    },

    dir: function () {
      return (LOCALES[this.lang] && LOCALES[this.lang].meta.dir) || "ltr";
    },

    isRtl: function () { return this.dir() === "rtl"; },

    setLanguage: function (lang) {
      if (!LOCALES[lang] || lang === this.lang) return;
      var prevDir = this.dir();
      this.lang = lang;
      Store.set("lang", lang);
      if (prevDir !== this.dir()) this.swapBootstrapCss();
      this.apply();
    },

    /** Swap bootstrap.min.css <-> bootstrap.rtl.min.css without a flash of unstyled content. */
    swapBootstrapCss: function () {
      var $old = $("#bootstrapCss");
      var href = $old.attr(this.isRtl() ? "data-href-rtl" : "data-href-ltr");
      if ($old.attr("href") === href) return;

      var $new = $old.clone().attr("href", href).removeAttr("id");
      $new.on("load error", function () {
        $old.remove();
        $new.attr("id", "bootstrapCss");
      });
      $old.after($new);
    },

    /** Translate everything under `root` (defaults to whole document). */
    apply: function (root) {
      var self = this;
      var $root = root ? $(root) : $(document);

      $html.attr({ lang: this.lang, dir: this.dir() });

      $root.find("[data-i18n]").addBack("[data-i18n]").each(function () {
        $(this).text(self.t($(this).attr("data-i18n")));
      });

      // data-i18n-attr="placeholder:search.placeholder;title:header.search"
      $root.find("[data-i18n-attr]").addBack("[data-i18n-attr]").each(function () {
        var $el = $(this);
        $el.attr("data-i18n-attr").split(";").forEach(function (pair) {
          var parts = pair.split(":");
          if (parts.length === 2) $el.attr(parts[0].trim(), self.t(parts[1].trim()));
        });
      });

      $("#languageMenu [data-lang]").each(function () {
        var active = $(this).data("lang") === self.lang;
        $(this).toggleClass("active", active).attr("aria-current", active ? "true" : null);
      });

      $(document).trigger("los:languagechange", [this.lang]);
    }
  };

  /* --------------------------------------------------------- Preferences
   * Colour theme (skin) · template · appearance (light/dark/system) · font size ·
 * spacing, saved per user (los.prefs.<loginId>).
   * Read / save / apply logic lives in js/prefs-boot.js (window.LOS_PREFS) so
   * the pre-paint script and this module never disagree. The flyout markup
   * (#prefsPanel) is rendered by js/shell.js.
   *
   * Events:  los:prefschange [prefs, previous]   any setting changed
   *          los:themechange [light|dark]        resolved theme changed (charts)
   */
  var Preferences = {
    P: null,
    state: null,
    $panel: $(),

    init: function () {
      this.P = window.LOS_PREFS || null;
      if (!this.P) return;
      this.state = this.P.current();
      this.$panel = $("#prefsPanel");

      var self = this;
      this.$panel.on("change", "input.btn-check", function () {
        var name = this.name.replace(/^prefs-/, "");
        var value = this.value;
        if (name === "template") {
          var tp = self.P.TEMPLATES.filter(function (x) { return x.id === value; })[0];
          if (tp) self.update({ theme: tp.theme, font: tp.font, density: tp.density });
        } else {
          var patch = {};
          patch[name] = value;
          self.update(patch);
        }
      });

      $("#prefsReset").on("click", function () { self.update(self.P.DEFAULTS); });

      // Re-sync in case the header Dark mode switch changed the theme meanwhile.
      // Also fetch every skin's font so the Theme cards preview correctly.
      this.$panel.on("show.bs.offcanvas", function () {
        self.P.ALLOWED.skin.forEach(self.P.loadFonts);
        self.sync();
      });

      this.sync();
      // The flyout opens only from User menu → Preferences (no auto-open after login)
      try { window.sessionStorage.removeItem("los.prefsPrompt"); } catch (e) { /* ignore */ }
    },

    /** Merge `patch` into the current prefs, save for this user and apply. */
    update: function (patch) {
      if (!this.P) return;
      var prev = this.state;
      var next = $.extend({}, prev, patch);
      next.template = this.P.matchTemplate(next);
      this.state = this.P.save(next);
      this.apply(prev);
    },

    apply: function (prev) {
      var prevTheme = $html.attr("data-bs-theme");
      this.P.apply(this.state);
      var theme = $html.attr("data-bs-theme");

      // Keep the legacy key in step: login.html (no user) reads it
      Store.set("theme", theme);
      this.sync();

      $(document).trigger("los:prefschange", [this.state, prev]);
      // Canvas-based widgets (charts) can't follow CSS vars on their own
      if (theme !== prevTheme) $(document).trigger("los:themechange", [theme]);
    },

    /** Reflect the current state in the flyout + header switch. */
    sync: function () {
      var s = this.state;
      if (!s) return;
      var tpl = this.P.matchTemplate(s);
      var $p = this.$panel;
      $p.find('input[name="prefs-template"]').each(function () { this.checked = this.value === tpl; });
      ["skin", "theme", "font", "density"].forEach(function (k) {
        $p.find('input[name="prefs-' + k + '"]').each(function () { this.checked = this.value === s[k]; });
      });
      $("#prefsCustomBadge").prop("hidden", tpl !== "custom");
      $("#themeSwitch").prop("checked", $html.attr("data-bs-theme") === "dark");
    }
  };

  /* --------------------------------------------------------------- Theme
   * Header "Dark mode" switch — a shortcut for Preferences → Theme. */
  var Theme = {
    init: function () {
      var $switch = $("#themeSwitch");
      $switch.prop("checked", this.current() === "dark");
      $switch.on("change", function () {
        Theme.set(this.checked ? "dark" : "light");
      });
      // Theme "System": the OS switched light/dark (js/prefs-boot.js)
      $(document).on("los:themechange", function (e, theme) {
        $switch.prop("checked", theme === "dark");
      });
    },
    current: function () { return $html.attr("data-bs-theme") || "light"; },
    set: function (theme) {
      if (Preferences.P) { Preferences.update({ theme: theme }); return; }
      // Fallback when prefs-boot.js is not on the page
      $html.attr("data-bs-theme", theme);
      $("#themeSwitch").prop("checked", theme === "dark");
      Store.set("theme", theme);
      $(document).trigger("los:themechange", [theme]);
    }
  };

  /* ------------------------------------------------------------- Sidebar */
  var Sidebar = {
    $el: null,
    $nav: null,
    $toggle: null,
    $tooltip: null,

    init: function () {
      this.$el = $("#appSidebar");
      this.$nav = $("#appNav");
      this.$toggle = $("#sidebarToggle");
      this.$tooltip = $("#railTooltip");

      // Menu markup is rendered by shell.js (from LOS_MENU)
      this.bindEvents();
      this.syncToggleAria();

      // Pages can declare their menu item: <body data-active-menu="loans.retail">
      var activeId = $("body").data("active-menu");
      if (activeId) this.setActive(activeId);
    },

    /* ---- State helpers ---- */
    isDesktop: function () { return DESKTOP_MQ.matches; },
    isExpanded: function () { return $html.hasClass("is-sidebar-expanded"); },
    isRail: function () { return this.isDesktop() && !this.isExpanded(); },

    setExpanded: function (expanded) {
      this.hideFlyout();
      $html.toggleClass("is-sidebar-expanded", expanded);
      Store.set("sidebarExpanded", expanded ? "1" : "0");
      this.hideTooltip();
      this.syncToggleAria();
    },

    syncToggleAria: function () {
      var open = this.isDesktop() ? this.isExpanded() : this.$el.hasClass("show");
      this.$toggle.attr("aria-expanded", String(open));
    },

    offcanvas: function () {
      return window.bootstrap.Offcanvas.getOrCreateInstance(this.$el[0]);
    },

    /** Hamburger: expand/collapse on desktop, open/close drawer on mobile. */
    toggle: function () {
      if (this.isDesktop()) this.setExpanded(!this.isExpanded());
      else this.offcanvas().toggle();
    },

    /* ---- Accordion ---- */
    openItem: function ($item, animate) {
      var $sub = $item.children(".app-nav__submenu");
      // Close siblings at the same level (one open branch per level)
      $item.siblings(".is-open").each(function () { Sidebar.closeItem($(this), animate); });
      $item.addClass("is-open").children(".app-nav__link").attr("aria-expanded", "true");
      animate ? $sub.stop(true).slideDown(220) : $sub.stop(true).show();
    },

    closeItem: function ($item, animate) {
      var $sub = $item.children(".app-nav__submenu");
      $item.children(".app-nav__link").attr("aria-expanded", "false");
      // Remove .is-open only after the slide so the CSS display rule doesn't cut it short
      $sub.stop(true).slideUp(animate ? 220 : 0, function () { $item.removeClass("is-open"); });
      // Also close any open descendants
      $item.find(".app-nav__item.is-open").each(function () { Sidebar.closeItem($(this), false); });
    },

    /** Mark a leaf as active, open its ancestor chain. Returns the trail of menu keys. */
    setActive: function (id) {
      var $item = this.$nav.find('.app-nav__item[data-id="' + id + '"]');
      if (!$item.length) return [];

      this.$nav.find(".is-active").removeClass("is-active").removeAttr("aria-current");
      this.$nav.find(".is-active-trail").removeClass("is-active-trail");

      $item.children(".app-nav__link").addClass("is-active").attr("aria-current", "page");

      var self = this;
      var trail = [];
      $item.parents(".app-nav__item").addBack().each(function () {
        var $it = $(this);
        $it.addClass("is-active-trail");
        trail.push($it.children(".app-nav__link").find(".app-nav__label").attr("data-i18n"));
        if ($it.children(".app-nav__submenu").length) self.openItem($it, false);
      });
      return trail;
    },

    /* ---- Rail flyout (collapsed rail) ----
     * The 48px icon rail never widens. Hovering / focusing / tapping a module
     * icon adds .is-flyout to its level-1 item, which slides that module's
     * submenu out beside the rail (see _sidebar.scss). The flyout panel is a
     * DOM descendant of the item, so moving the mouse into it keeps it open. */
    _flyoutTimer: null,
    _flyoutAt: 0,

    flyoutItem: function () { return this.$nav.children(".app-nav__item.is-flyout"); },

    showFlyout: function ($item) {
      clearTimeout(this._flyoutTimer);
      if (!this.isRail()) return;
      if (this.flyoutItem().is($item)) return;
      this.hideFlyout();

      var $link = $item.children(".app-nav__link");
      if (!$item.children(".app-nav__submenu").length) { // leaf module: tooltip only
        this.showTooltip($link);
        return;
      }
      $item.addClass("is-flyout");
      $link.attr("aria-expanded", "true");
      this._flyoutAt = Date.now();
    },

    hideFlyout: function () {
      var self = this;
      clearTimeout(this._flyoutTimer);
      this.hideTooltip();
      var $item = this.flyoutItem();
      if (!$item.length) return;
      $item.removeClass("is-flyout");
      // aria-expanded mirrors the accordion state again outside the flyout
      $item.children(".app-nav__link").attr("aria-expanded", String($item.hasClass("is-open")));
      // Once the slide-out finishes, reset that module's branches to the active trail
      setTimeout(function () {
        if (!$item.hasClass("is-flyout")) self.resetToActiveTrail($item);
      }, 260);
    },

    /** Show `$item`'s flyout (or hide when `$item` is null) after `delay` ms. */
    scheduleFlyout: function ($item, delay) {
      var self = this;
      clearTimeout(this._flyoutTimer);
      this._flyoutTimer = setTimeout(function () {
        if ($item) self.showFlyout($item);
        else self.hideFlyout();
      }, delay);
    },

    /** Close every branch (inside `$scope`, default whole nav) that isn't part of the current page's trail. */
    resetToActiveTrail: function ($scope) {
      var self = this;
      $scope = $scope || this.$nav;
      $scope.find(".app-nav__item.is-open").not(".is-active-trail").each(function () {
        self.closeItem($(this), false);
      });
      $scope.find(".app-nav__item.is-active-trail").each(function () {
        if ($(this).children(".app-nav__submenu").length) self.openItem($(this), false);
      });
    },

    /* ---- Rail tooltip (collapsed mode) ---- */
    showTooltip: function ($link) {
      var text = $link.find(".app-nav__label").text();
      var rect = $link[0].getBoundingClientRect();
      var $tip = this.$tooltip.text(text);
      var left = I18n.isRtl() ? rect.left - 8 - $tip.outerWidth() : rect.right + 8;
      $tip.css({ top: rect.top + rect.height / 2, left: left }).addClass("is-visible");
    },

    hideTooltip: function () { this.$tooltip.removeClass("is-visible"); },

    /* ---- Events ---- */
    bindEvents: function () {
      var self = this;

      this.$toggle.on("click", function () { self.toggle(); });

      this.$nav.on("click", ".app-nav__link", function (e) {
        var $link = $(this);
        var $item = $link.parent();
        var hasChildren = $item.children(".app-nav__submenu").length > 0;

        if (hasChildren) {
          e.preventDefault();
          // Icon rail, module icon: toggle its flyout instead of the accordion
          // (covers touch taps). Ignore the click that follows a hover-open.
          if (self.isRail() && $item.data("level") === 1) {
            if (!$item.hasClass("is-flyout")) self.showFlyout($item);
            else if (Date.now() - self._flyoutAt > 350) self.hideFlyout();
            return;
          }
          $item.hasClass("is-open") ? self.closeItem($item, true) : self.openItem($item, true);
          return;
        }

        // Leaf item. Real pages navigate via href; "Soon" placeholders only show
        // a toast (shell.js) and do not become the active item.
        if ($link.attr("href") !== "#" || $link.is("[data-los-soon]")) return;
        e.preventDefault();
        var trail = self.setActive($item.data("id"));
        $(document).trigger("los:navigate", [$item.data("id"), trail]);
        if (!self.isDesktop()) self.offcanvas().hide();
        if (self.isRail()) self.hideFlyout();
      });

      // Rail mode: hover / focus a module icon → slide its submenu out
      var MODULE = '.app-nav__item[data-level="1"]';
      this.$nav.on("mouseenter", MODULE, function () {
        if (!self.isRail()) return;
        // Switch instantly when another flyout is already open
        self.scheduleFlyout($(this), self.flyoutItem().length ? 0 : 80);
      });
      this.$nav.on("mouseleave", MODULE, function () {
        if (self.isRail()) self.scheduleFlyout(null, 250);
      });
      this.$nav.on("focusin", MODULE, function () {
        if (self.isRail()) self.showFlyout($(this));
      });
      this.$el.on("focusout", function (e) {
        var $item = self.flyoutItem();
        if (!$item.length || $item.is(":hover")) return; // mouse still over the flyout
        if (!e.relatedTarget || !$item[0].contains(e.relatedTarget)) self.scheduleFlyout(null, 0);
      });
      // Tap / click outside the sidebar closes an open flyout
      $(document).on("click", function (e) {
        if (self.flyoutItem().length && !self.$el[0].contains(e.target)) self.hideFlyout();
      });
      $(document).on("keydown", function (e) {
        if (e.key !== "Escape") return;
        var $item = self.flyoutItem();
        if (!$item.length) return;
        var hadFocus = $item[0].contains(document.activeElement);
        self.hideFlyout();
        if (hadFocus) $item.children(".app-nav__link").trigger("focus");
      });
      $(".app-sidebar__scroll").on("scroll", function () { self.hideTooltip(); });

      // Keep aria state honest across off-canvas + breakpoint changes
      this.$el.on("shown.bs.offcanvas hidden.bs.offcanvas", function () { self.syncToggleAria(); });
      DESKTOP_MQ.addEventListener("change", function () {
        self.hideFlyout();
        self.hideTooltip();
        self.syncToggleAria();
      });

      // Re-translate the rendered menu on language change
      $(document).on("los:languagechange", function () { self.hideTooltip(); });
    },

    /** Flat list of leaf items with their key path (used by Search). */
    leaves: function () {
      var out = [];
      (function walk(items, path) {
        items.forEach(function (item) {
          var p = path.concat(item.key);
          if (item.children && item.children.length) walk(item.children, p);
          else out.push({ id: item.id, key: item.key, path: p, href: item.href || "#" });
        });
      })(MENU, []);
      return out;
    }
  };

  /* -------------------------------------------------------------- Search
   * Kiya AI Spotlight (SF-124 – SF-126): the overlay from shell.js, opened by
   * any [data-los-spotlight] (header search icon, Dashboard Kiya AI logo),
   * Ctrl/Cmd + K or "/". Matching, question rules and answers are plain
   * functions in js/components/search-core.js (LOS.SearchCore). */
  // Result kinds → Material Symbols (SF-133)
  var SP_ICONS = { app: "description", lead: "person", screen: "space_dashboard", spark: "auto_awesome", chevron: "chevron_right" };
  function spIcon(name) { return LOS.icon(SP_ICONS[name]); }

  var Search = {
    RECENT_KEY: "los.spotlight.recent",
    SUGGEST: [
      { key: "spotlight.suggest.pending" }, { key: "spotlight.suggest.rejected" },
      { key: "spotlight.suggest.week" }, { key: "spotlight.suggest.total" }, { key: "spotlight.suggest.disbursed" }
    ],
    items: [],       // rows in the listbox: { kind: app|lead|screen, rec | leaf }
    active: -1,
    opener: null,

    core: function () { return window.LOS && window.LOS.SearchCore; },

    init: function () {
      this.$root = $("#losSpotlight");
      if (!this.$root.length) return;
      this.$input = $("#spotlightInput");
      this.$body = $("#spotlightBody");
      this.$chips = $("#spotlightChips");
      this.$answer = $("#spotlightAnswer");
      this.$list = $("#spotlightList");
      this.$preview = $("#spotlightPreview");
      var self = this;

      $(document).on("click", "[data-los-spotlight]", function (e) {
        e.preventDefault();
        self.show(this);
      });
      this.$root.on("click", "[data-spotlight-close]", function () { self.hide(); });

      this.$input.on("input", debounce(function () { self.run(self.$input.val()); }, 100));
      this.$input.on("input", function () { self.fieldHintSync(); });
      this.$root.on("keydown", function (e) { self.onKeydown(e); });

      this.$list
        .on("mousemove", "[role=option]", function () {
          var i = Number($(this).attr("data-idx"));
          if (i !== self.active) self.setActive(i, true);
        })
        .on("click", "[role=option]", function (e) {
          e.preventDefault();
          self.choose(Number($(this).attr("data-idx")));
        });
      this.$chips.on("click", "[data-chip]", function () {
        var $c = $(this);
        if ($c.attr("data-chip") === "screen") { self.go($c.attr("data-href"), "screen", $c.attr("data-id")); return; }
        self.$input.val($c.text()).trigger("focus");
        self.run($c.text());
      });
      this.$preview.on("click", "[data-open]", function (e) {
        e.preventDefault();
        self.choose(self.active);
      });

      // Ctrl/Cmd + K toggles, "/" outside form fields opens
      $(document).on("keydown", function (e) {
        var inField = $(e.target).is("input, textarea, select, [contenteditable]");
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          if (self.isOpen()) self.hide(); else self.show(document.activeElement);
        } else if (e.key === "/" && !inField && !self.isOpen()) {
          e.preventDefault();
          self.show(document.activeElement);
        }
      });

      // Results hold translated text: run again on language change
      $(document).on("los:languagechange", function () { if (self.isOpen()) self.run(self.$input.val()); });

      this.hint();
    },

    /* Header search bar typing hint (P§173): sample searches typed and erased
     * (frames from SearchCore.hintFrames), 3 times through, then the resting
     * text. Once a day per user, then only on the Dashboard; never with reduced
     * motion, on phones (icon only) or once Spotlight has been opened. */
    HINT_KEY: "los.searchHint.",
    hintTimer: 0,

    hintUserKey: function () {
      var s = null;
      try { s = JSON.parse(window.sessionStorage.getItem("los.session") || "null"); } catch (e) { /* ignore */ }
      return this.HINT_KEY + ((s && s.name) || "demo");
    },

    hintSeen: function () {
      var C = this.core();
      if (!C || !C.dayKey) return;
      try { window.localStorage.setItem(this.hintUserKey(), C.dayKey(new Date())); } catch (e) { /* ignore */ }
    },

    hint: function () {
      var C = this.core(), $btn = $("#globalSearchToggle"), $anim = $btn.find(".search-trigger__anim");
      if (!C || !C.hintFrames || !$anim.length) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (!$btn.find(".search-trigger__text").is(":visible")) return;
      var last = null;
      try { last = window.localStorage.getItem(this.hintUserKey()); } catch (e) { /* ignore */ }
      if (!C.hintDue(last, C.dayKey(new Date()), document.body.getAttribute("data-page") === "dashboard")) return;

      var self = this, t = I18n.t.bind(I18n), $idle = $btn.find(".search-trigger__idle");
      var $lead = $anim.find(".search-trigger__lead"), $typed = $anim.find(".search-trigger__typed");
      var samples = C.hintSamples(C.records(window.LOS_APP, window.LOS_LEAD, t), t);
      var frames = C.hintFrames(samples.map(function (s) { return s.text.length; }));
      var f = 0;

      $(document).on("los:languagechange.searchHint", function () {
        samples = C.hintSamples(C.records(window.LOS_APP, window.LOS_LEAD, t), t);
      });
      function step() {
        if (self.isOpen() || f >= frames.length) { self.hintStop(f >= frames.length); return; }
        var fr = frames[f++], s = samples[fr.i] || samples[0];
        $lead.text(s.lead);
        $typed.text(s.text.slice(0, fr.n)).toggleClass("search-trigger__typed--mono", !!s.mono);
        self.hintTimer = window.setTimeout(step, fr.delay);
      }
      $btn.addClass("search-trigger--hint");
      $idle.prop("hidden", true);
      $anim.prop("hidden", false);
      this.hintTimer = window.setTimeout(step, C.HINT.start);
    },

    /** End the hint and show the resting text; `seen` stores today for this user */
    hintStop: function (seen) {
      window.clearTimeout(this.hintTimer);
      this.hintTimer = 0;
      $(document).off("los:languagechange.searchHint");
      var $btn = $("#globalSearchToggle");
      $btn.removeClass("search-trigger--hint");
      $btn.find(".search-trigger__anim").prop("hidden", true);
      $btn.find(".search-trigger__idle").prop("hidden", false);
      if (seen) this.hintSeen();
    },

    /* Spotlight field hint: the same sample searches typed over the empty
     * field, looping while Spotlight is open. Shown only while the field is
     * empty; never with reduced motion. */
    fieldTimer: 0,

    fieldHint: function () {
      this.fieldHintStop();
      var C = this.core(), $hint = $("#spotlightHint");
      if (!C || !C.hintFrames || !$hint.length) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var self = this, t = I18n.t.bind(I18n);
      var $lead = $hint.find(".search-trigger__lead"), $typed = $hint.find(".search-trigger__typed");
      var samples = C.hintSamples(C.records(window.LOS_APP, window.LOS_LEAD, t), t);
      var frames = C.hintFrames(samples.map(function (s) { return s.text.length; }), 1);
      var f = 0;
      function step() {
        if (!self.isOpen()) { self.fieldHintStop(); return; }
        if (f >= frames.length) f = 0;
        var fr = frames[f++], s = samples[fr.i] || samples[0];
        $lead.text(s.lead);
        $typed.text(s.text.slice(0, fr.n)).toggleClass("search-trigger__typed--mono", !!s.mono);
        self.fieldTimer = window.setTimeout(step, fr.delay);
      }
      this.fieldOn = true;
      this.fieldHintSync();
      this.fieldTimer = window.setTimeout(step, C.HINT.start);
    },

    /** Hint shows only while it is running and the field is empty */
    fieldHintSync: function () {
      var show = !!this.fieldOn && this.isOpen() && !this.$input.val();
      $("#spotlightHint").prop("hidden", !show);
      this.$input.closest(".los-spotlight__field").toggleClass("is-hinting", show);
    },

    fieldHintStop: function () {
      window.clearTimeout(this.fieldTimer);
      this.fieldTimer = 0;
      this.fieldOn = false;
      $("#spotlightHint").prop("hidden", true).children().not(".search-trigger__caret").text("");
      if (this.$input) this.$input.closest(".los-spotlight__field").removeClass("is-hinting");
    },

    isOpen: function () { return !this.$root.prop("hidden"); },

    show: function (opener) {
      // Opening Spotlight counts as having seen the header hint today
      if (this.hintTimer) this.hintStop(true); else this.hintSeen();
      if (this.isOpen()) { this.$input.trigger("focus"); return; }
      this.opener = opener && opener !== document.body ? opener : null;
      // Bootstrap tooltip on the opener would otherwise stay over the overlay
      if (this.opener && window.bootstrap && window.bootstrap.Tooltip) {
        var tip = window.bootstrap.Tooltip.getInstance(this.opener);
        if (tip) tip.hide();
      }
      this.$root.prop("hidden", false);
      $html.addClass("los-spotlight-open");
      var self = this;
      window.requestAnimationFrame(function () { self.$root.addClass("is-open"); });
      this.$input.val("").trigger("focus");
      this.run("");
      this.fieldHint();
    },

    hide: function () {
      if (!this.isOpen()) return;
      this.fieldHintStop();
      this.$root.removeClass("is-open").prop("hidden", true);
      $html.removeClass("los-spotlight-open");
      if (this.opener && document.contains(this.opener)) $(this.opener).trigger("focus");
      this.opener = null;
    },

    /** Screens from the menu ("Soon" entries without a page are left out). A name
     *  used by several screens ("Maker") is shown with its parent ("Product Master › Maker"). */
    screens: function () {
      var t = I18n.t.bind(I18n), seen = {};
      var leaves = Sidebar.leaves().filter(function (leaf) { return leaf.href !== "#"; });
      leaves.forEach(function (leaf) { seen[leaf.key] = (seen[leaf.key] || 0) + 1; });
      return leaves.map(function (leaf) {
        var n = seen[leaf.key] > 1 && leaf.path.length > 1 ? 2 : 1;
        return { id: leaf.id, href: leaf.href, label: leaf.path.slice(-n).map(t).join(" › "), parents: leaf.path.slice(0, -n).map(t).join(" › ") };
      });
    },

    stages: function () {
      var A = window.LOS_APP;
      if (!A) return [];
      return A.STAGES.map(function (s) {
        var names = [s.name, I18n.t("appStage." + s.id)];
        var alias = I18n.t("spotlight.alias." + s.id);
        if (alias !== "spotlight.alias." + s.id) names = names.concat(alias.split("|"));
        return { id: s.id, names: names };
      });
    },

    money: function (n) {
      // Region-pack format (India: ₹ and lakh / crore grouping), whatever the screen language (OQ-126)
      return window.LOS_REGION.fmt.whole(n || 0, true);
    },

    recent: function () {
      try { return JSON.parse(window.sessionStorage.getItem(this.RECENT_KEY) || "[]"); } catch (e) { return []; }
    },

    remember: function (id) {
      var list = this.recent().filter(function (x) { return x !== id; });
      list.unshift(id);
      try { window.sessionStorage.setItem(this.RECENT_KEY, JSON.stringify(list.slice(0, 3))); } catch (e) { /* ignore */ }
    },

    renderChips: function () {
      var t = I18n.t.bind(I18n);
      var html = this.SUGGEST.map(function (s) {
        return '<button type="button" class="los-spotlight__chip" data-chip="ask">' + escapeHtml(t(s.key)) + "</button>";
      }).join("");
      var screens = this.screens();
      html += this.recent().map(function (id) {
        var s = screens.filter(function (x) { return x.id === id; })[0];
        return s ? '<button type="button" class="los-spotlight__chip los-spotlight__chip--screen" data-chip="screen" data-id="' + escapeHtml(s.id) +
          '" data-href="' + escapeHtml(s.href) + '">' + spIcon("screen") + escapeHtml(s.label) + "</button>" : "";
      }).join("");
      this.$chips.html(html);
    },

    run: function (raw) {
      this.fieldHintSync();
      var q = String(raw || "").trim();
      var C = this.core(), t = I18n.t.bind(I18n), self = this;
      this.items = [];
      this.active = -1;
      if (!C || q.length < 2) {
        this.$body.prop("hidden", true);
        this.$root.removeClass("has-body has-preview");
        this.$input.attr("aria-expanded", "false").removeAttr("aria-activedescendant");
        this.$list.empty();
        return;
      }
      this.$body.prop("hidden", false);
      this.$root.addClass("has-body");
      this.$input.attr("aria-expanded", "true");
      this.renderChips();

      var recs = C.records(window.LOS_APP, window.LOS_LEAD, t);
      var ans = C.answer(C.intent(q, t, this.stages(), function (k) { return LOCALES.en ? LOCALES.en[k] : ""; }), recs, new Date());
      var html = "";

      function group(key, extra) {
        return '<div class="los-spotlight__group" role="presentation">' + escapeHtml(t(key)) + (extra ? " · " + escapeHtml(extra) : "") + "</div>";
      }
      function add(kind, obj) { self.items.push({ kind: kind, rec: obj }); return self.items.length - 1; }

      if (ans) {
        this.renderAnswer(ans);
        if (ans.items.length) {
          html += group("spotlight.matching", ans.count > ans.items.length ?
            t("spotlight.more").replace("{shown}", ans.items.length).replace("{n}", ans.count) : "");
          ans.items.forEach(function (r) { html += self.recordRow(add(r.type, r), r, ""); });
        }
      } else {
        this.$answer.prop("hidden", true).empty();
        var m = C.match(recs, this.screens(), q);
        // Best match first (large), then the groups without it
        if (m.top) {
          var kind = m.top.type || "screen";
          var i = add(kind, m.top);
          html += kind === "screen" ? this.screenRow(i, m.top, q, true) : this.recordRow(i, m.top, q, true);
        }
        var rest = function (list) { return list.filter(function (r) { return r !== m.top; }); };
        var apps = rest(m.apps), leads = rest(m.leads), screens = rest(m.screens);
        if (apps.length) { html += group("search.loans"); apps.forEach(function (r) { html += self.recordRow(add("app", r), r, q); }); }
        if (leads.length) { html += group("search.leads"); leads.forEach(function (r) { html += self.recordRow(add("lead", r), r, q); }); }
        if (screens.length) { html += group("spotlight.screens"); screens.forEach(function (s) { html += self.screenRow(add("screen", s), s, q); }); }
        if (!m.top) html = '<div class="los-spotlight__empty" role="presentation">' + escapeHtml(t("search.noResults")) + "</div>";
      }
      this.$list.html(html);
      this.setActive(this.items.length ? 0 : -1, false);
    },

    renderAnswer: function (ans) {
      var t = I18n.t.bind(I18n);
      var title = t(ans.type === "newLeads" ? "spotlight.ans." + ans.period : "spotlight.ans." + ans.type).replace("{n}", ans.count);
      var stage = ans.stage ? t("spotlight.ans.inStage").replace("{stage}", t("appStage." + ans.stage)) : "";
      var value = ans.kind === "sum" ? this.money(ans.value) : window.LOS_REGION.fmt.number(ans.value);
      this.$answer.prop("hidden", false).html(
        '<span class="los-spotlight__answer-icon">' + spIcon("spark") + "</span>" +
        '<div class="los-spotlight__answer-text">' +
          '<div class="los-spotlight__answer-label">' + escapeHtml(t("spotlight.answer")) + "</div>" +
          '<div class="los-spotlight__answer-value">' + escapeHtml(value) + "</div>" +
          '<div class="los-spotlight__answer-title">' + escapeHtml(title) + (stage ? " · " + escapeHtml(stage) : "") + "</div>" +
          '<div class="los-spotlight__answer-note">' + escapeHtml(t("spotlight.answerNote")) + "</div>" +
        "</div>");
    },

    recordRow: function (i, r, q, top) {
      return '<div class="los-spotlight__item' + (top ? " los-spotlight__item--top" : "") + '" role="option" id="spOpt' + i + '" data-idx="' + i + '" aria-selected="false">' +
        '<span class="los-spotlight__ico los-spotlight__ico--' + r.type + '">' + spIcon(r.type) + "</span>" +
        '<span class="los-spotlight__text"><span class="los-spotlight__title"><strong>' + highlight(r.label, q) + "</strong> · " + highlight(r.name, q) + "</span>" +
        '<span class="los-spotlight__meta">' + escapeHtml(r.detail) + " · " + escapeHtml(this.money(r.amount)) + "</span></span></div>";
    },

    screenRow: function (i, s, q, top) {
      var t = I18n.t.bind(I18n);
      var parts = t("spotlight.goTo").split("{name}");
      return '<div class="los-spotlight__item' + (top ? " los-spotlight__item--top" : "") + '" role="option" id="spOpt' + i + '" data-idx="' + i + '" aria-selected="false">' +
        '<span class="los-spotlight__ico los-spotlight__ico--screen">' + spIcon("screen") + "</span>" +
        '<span class="los-spotlight__text"><span class="los-spotlight__title">' + escapeHtml(parts[0]) + "<strong>" + highlight(s.label, q) + "</strong>" + escapeHtml(parts[1] || "") + "</span>" +
        '<span class="los-spotlight__meta">' + escapeHtml(s.parents) + "</span></span>" +
        '<span class="los-spotlight__go">' + spIcon("chevron") + "</span></div>";
    },

    setActive: function (i, fromPointer) {
      var $opts = this.$list.find("[role=option]");
      $opts.removeClass("is-active").attr("aria-selected", "false");
      this.active = i;
      if (i < 0) { this.$input.removeAttr("aria-activedescendant"); this.renderPreview(null); return; }
      var $cur = $opts.eq(i).addClass("is-active").attr("aria-selected", "true");
      this.$input.attr("aria-activedescendant", $cur.attr("id"));
      if (!fromPointer && $cur[0]) $cur[0].scrollIntoView({ block: "nearest" });
      var it = this.items[i];
      this.renderPreview(it && it.kind !== "screen" ? it.rec : null);
    },

    /** Record preview beside the list (below it on a phone). */
    renderPreview: function (r) {
      var t = I18n.t.bind(I18n);
      this.$root.toggleClass("has-preview", !!r);
      if (!r) { this.$preview.prop("hidden", true).empty(); return; }
      var date = "";
      if (r.createdOn) {
        var d = new Date(r.createdOn + "T00:00:00");
        if (!isNaN(d)) date = window.LOS_REGION.fmt.date(d);
      }
      var facts = [
        ["spotlight.f.product", r.product], ["spotlight.f.status", r.status], ["spotlight.f.amount", this.money(r.amount)],
        ["spotlight.f.mobile", r.mobile], ["spotlight.f.officer", r.officer], ["spotlight.f.created", date]
      ].filter(function (f) { return f[1]; });
      this.$preview.prop("hidden", false).html(
        '<div class="los-spotlight__pv-head">' +
          '<span class="los-spotlight__ico los-spotlight__ico--' + r.type + '">' + spIcon(r.type) + "</span>" +
          '<div class="los-spotlight__pv-titles"><span class="los-spotlight__pv-type">' + escapeHtml(t("spotlight.type." + r.type)) + " · " + escapeHtml(r.label) + "</span>" +
          '<span class="los-spotlight__pv-name">' + escapeHtml(r.name) + "</span></div></div>" +
        '<dl class="los-spotlight__pv-facts">' + facts.map(function (f) {
          return "<div><dt>" + escapeHtml(t(f[0])) + "</dt><dd>" + escapeHtml(f[1]) + "</dd></div>";
        }).join("") + "</dl>" +
        '<a class="los-btn los-btn--primary los-spotlight__open" data-open href="' + escapeHtml(this.url(r.href)) + '">' + escapeHtml(t("spotlight.open")) + "</a>");
    },

    url: function (href) {
      return ((window.LOS_SHELL && window.LOS_SHELL.root) || "../") + "views/" + href;
    },

    onKeydown: function (e) {
      if (e.key === "Escape") { e.preventDefault(); this.hide(); return; }
      if (e.key === "Tab") {
        // Keep focus inside the dialog
        var $f = this.$root.find("input, button, a[href]").filter(":visible");
        var first = $f[0], last = $f[$f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        return;
      }
      if (e.target !== this.$input[0] || !this.items.length) return;
      var n = this.items.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        this.setActive(e.key === "ArrowDown" ? (this.active + 1) % n : (this.active <= 0 ? n - 1 : this.active - 1), false);
      } else if (e.key === "Enter") {
        e.preventDefault();
        this.choose(this.active > -1 ? this.active : 0);
      }
    },

    choose: function (i) {
      var it = this.items[i];
      if (!it) return;
      if (it.kind === "screen") this.go(it.rec.href, "screen", it.rec.id);
      else this.go(it.rec.href, it.kind, it.rec.id);
    },

    go: function (href, kind, id) {
      if (kind === "screen") {
        this.remember(id);
        var trail = Sidebar.setActive(id);
        $(document).trigger("los:navigate", [id, trail]);
      } else {
        // Application → Overview; lead → Lead Creation (edit, or read-only when rejected)
        $(document).trigger(kind === "app" ? "los:openloan" : "los:openlead", [id]);
      }
      this.hide();
      if (href && href !== "#") window.location.href = this.url(href);
    }
  };

  /* ------------------------------------------------------------ DemoPage */
  var DemoPage = {
    init: function () {
      // Short / long content toggle to verify footer placement
      $("[data-demo-content]").on("click", function () {
        var long = $(this).data("demo-content") === "long";
        $("[data-demo-content]").removeClass("active");
        $(this).addClass("active");
        $("#demoLongContent").toggle(long);
      });

      // Reflect menu navigation in the page header/breadcrumb
      $(document).on("los:navigate", function (e, id, trail) {
        var $bc = $("#pageBreadcrumb").empty();
        $bc.append('<li class="breadcrumb-item"><a href="dashboard.html" data-i18n="page.home"></a></li>');
        trail.forEach(function (key, i) {
          var last = i === trail.length - 1;
          $bc.append('<li class="breadcrumb-item' + (last ? ' active" aria-current="page' : "") +
            '" data-i18n="' + escapeHtml(key) + '"></li>');
        });
        $("#pageTitle").attr("data-i18n", trail[trail.length - 1]);
        I18n.apply($bc);
        I18n.apply($("#pageTitle"));
      });
    }
  };

  /* ---------------------------------------------------------------- Boot */
  /* ------------------------------------------------- Photo box and viewer */
  // .los-photo--cover shows a blurred copy of its photo behind the circle
  // (CSS variable --los-photo-bg), and the photo opens large in a viewer
  // (click, Enter or Space). Any photo that loads in the box sets both up; after
  // removing the photo, call LOS.photoBackdrop(box) so the initials get the plain tint.
  function photoBackdrop(box) {
    if (!box) return;
    var img = box.querySelector(".los-photo__avatar img");
    var avatar = box.querySelector(".los-photo__avatar");
    var has = !!(img && img.complete && img.naturalWidth);
    if (has) box.style.setProperty("--los-photo-bg", "url(" + JSON.stringify(img.currentSrc || img.src) + ")");
    else box.style.removeProperty("--los-photo-bg");
    if (!avatar) return;
    if (has) {
      $(avatar).attr({ role: "button", tabindex: "0", "data-i18n-attr": "aria-label:photo.view;title:photo.view",
        "aria-label": I18n.t("photo.view"), title: I18n.t("photo.view") }).addClass("is-viewable");
    } else {
      $(avatar).removeAttr("role tabindex data-i18n-attr aria-label title").removeClass("is-viewable");
    }
  }
  // load does not bubble: listen in the capture phase
  document.addEventListener("load", function (e) {
    var box = e.target.tagName === "IMG" && e.target.closest(".los-photo--cover");
    if (box) photoBackdrop(box);
  }, true);

  // Viewer: one Bootstrap modal, built on first use. The zoom button (or a click
  // on the photo) doubles the size shown; the body scrolls to pan.
  var $viewer = null;
  function photoViewer() {
    if ($viewer) return $viewer;
    $viewer = $(
      '<div class="modal fade los-photo-viewer" id="losPhotoViewer" tabindex="-1" aria-labelledby="losPhotoViewerTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-dialog-centered modal-lg"><div class="modal-content">' +
          '<div class="modal-header">' +
            '<h2 class="modal-title" id="losPhotoViewerTitle"></h2>' +
            '<button type="button" class="los-photo-viewer__zoom" aria-pressed="false"></button>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" data-i18n-attr="aria-label:photo.close" aria-label="' + escapeHtml(I18n.t("photo.close")) + '"></button>' +
          "</div>" +
          '<div class="modal-body los-photo-viewer__body"><img class="los-photo-viewer__img" alt=""></div>' +
        "</div></div>" +
      "</div>").appendTo(document.body);
    $viewer.on("click", ".los-photo-viewer__zoom, .los-photo-viewer__img", function () { photoZoom(!$viewer.hasClass("is-zoomed")); });
    $viewer.on("hidden.bs.modal", function () { photoZoom(false); });
    return $viewer;
  }
  function photoZoom(on) {
    var key = on ? "photo.zoomOut" : "photo.zoomIn";
    $viewer.toggleClass("is-zoomed", on);
    $viewer.find(".los-photo-viewer__zoom").attr({ "aria-pressed": String(on), "data-i18n-attr": "aria-label:" + key + ";title:" + key,
      "aria-label": I18n.t(key), title: I18n.t(key) }).html(on ? LOS.icon("zoom_out") : LOS.icon("zoom_in"));
    if (on) { // start at the centre of the enlarged photo
      var body = $viewer.find(".los-photo-viewer__body")[0];
      body.scrollLeft = (body.scrollWidth - body.clientWidth) / 2;
      body.scrollTop = (body.scrollHeight - body.clientHeight) / 2;
    }
  }
  function openPhoto(avatar) {
    var img = avatar.querySelector("img");
    if (!img || !window.bootstrap) return;
    var $v = photoViewer();
    $v.find(".modal-title").text(img.alt || I18n.t("photo.title"));
    $v.find(".los-photo-viewer__img").attr({ src: img.currentSrc || img.src, alt: img.alt || I18n.t("photo.title") });
    photoZoom(false);
    window.bootstrap.Modal.getOrCreateInstance($v[0]).show();
  }
  $(document).on("click", ".los-photo--cover .los-photo__avatar.is-viewable", function () { openPhoto(this); });
  $(document).on("keydown", ".los-photo--cover .los-photo__avatar.is-viewable", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPhoto(this); }
  });

  $(function () {
    $(".los-photo--cover").each(function () { photoBackdrop(this); }); // photos loaded before this script
    I18n.init();
    Preferences.init();
    Theme.init();
    Sidebar.init();
    Search.init();
    DemoPage.init();

    // Enable transitions only after saved state has been applied
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () { $html.removeClass("is-preload"); });
    });
  });

  // Public surface for page-level scripts
  window.LOS = Object.assign(window.LOS || {}, { I18n: I18n, Theme: Theme, Preferences: Preferences, Sidebar: Sidebar, Search: Search, Store: Store,
    photoBackdrop: photoBackdrop,
    util: { escapeHtml: escapeHtml, highlight: highlight, debounce: debounce } });

})(window.jQuery, window, document);
