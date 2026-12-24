/* =============================================================================
 * LOS — APPLICATION SHELL (jQuery 4)
 * -----------------------------------------------------------------------------
 * Modules (each maps to a future React/Angular service or component):
 *   Store      – localStorage wrapper
 *   I18n       – translations, language switch, LTR/RTL + Bootstrap RTL CSS
 *   Theme      – light/dark switch
 *   Sidebar    – 3-level menu render, accordion, rail/expanded/off-canvas
 *   Search     – global "search anything" dropdown
 *   DemoPage   – demo-only helpers for this master layout page
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOCALES = window.LOS_LOCALES || {};
  var MENU = window.LOS_MENU || [];
  var LOANS = window.LOS_MOCK_LOANS || [];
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

  /* --------------------------------------------------------------- Theme */
  var Theme = {
    init: function () {
      var $switch = $("#themeSwitch");
      $switch.prop("checked", this.current() === "dark");
      $switch.on("change", function () {
        Theme.set(this.checked ? "dark" : "light");
      });
    },
    current: function () { return $html.attr("data-bs-theme") || "light"; },
    set: function (theme) {
      $html.attr("data-bs-theme", theme);
      $("#themeSwitch").prop("checked", theme === "dark");
      Store.set("theme", theme);
      // Canvas-based widgets (charts) can't follow CSS vars on their own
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

        // Leaf item. Real pages navigate via href; '#' placeholders stay in-page.
        if ($link.attr("href") !== "#") return;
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
          else out.push({ id: item.id, key: item.key, path: p });
        });
      })(MENU, []);
      return out;
    }
  };

  /* -------------------------------------------------------------- Search */
  var Search = {
    MAX_PER_GROUP: 6,
    $toggle: null,
    $input: null,
    $results: null,

    init: function () {
      this.$toggle = $("#globalSearchToggle");
      this.$input = $("#globalSearchInput");
      this.$results = $("#globalSearchResults");
      var self = this;

      this.$input.on("input", debounce(function () { self.run(this.value); }, 120));
      this.$input.on("keydown", function (e) { self.onKeydown(e); });

      // Focus the field whenever the dropdown opens
      $("#globalSearch").on("shown.bs.dropdown", function () { self.$input.trigger("focus").trigger("select"); });

      this.$results.on("click", ".global-search__item", function (e) {
        e.preventDefault();
        self.choose($(this));
      });

      // Ctrl/Cmd + K, or "/" outside of form fields, opens search
      $(document).on("keydown", function (e) {
        var inField = $(e.target).is("input, textarea, select, [contenteditable]");
        if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !inField)) {
          e.preventDefault();
          window.bootstrap.Dropdown.getOrCreateInstance(self.$toggle[0]).show();
        }
      });

      // Results contain translated labels — refresh on language change
      $(document).on("los:languagechange", function () { self.run(self.$input.val()); });
    },

    run: function (raw) {
      var q = String(raw || "").trim();
      var t = I18n.t.bind(I18n);

      if (q.length < 2) {
        this.$results.html('<div class="global-search__empty">' + escapeHtml(t("search.hint")) + "</div>");
        return;
      }

      var needle = q.toLowerCase();
      var fmt = new Intl.NumberFormat(I18n.lang, { style: "currency", currency: "AED", maximumFractionDigits: 0 });

      var loans = LOANS.filter(function (l) {
        return l.id.toLowerCase().indexOf(needle) > -1 || l.applicant.toLowerCase().indexOf(needle) > -1;
      }).slice(0, this.MAX_PER_GROUP);

      var menu = Sidebar.leaves().filter(function (leaf) {
        return leaf.path.some(function (k) { return t(k).toLowerCase().indexOf(needle) > -1; });
      }).slice(0, this.MAX_PER_GROUP);

      if (!loans.length && !menu.length) {
        this.$results.html('<div class="global-search__empty">' + escapeHtml(t("search.noResults")) + "</div>");
        return;
      }

      var html = "";
      if (loans.length) {
        html += '<div class="global-search__group">' + escapeHtml(t("search.loans")) + "</div>";
        html += loans.map(function (l) {
          return '<a href="#" class="dropdown-item global-search__item" role="option" data-type="loan" data-id="' + escapeHtml(l.id) + '">' +
            "<span><strong>" + highlight(l.id, q) + "</strong> · " + highlight(l.applicant, q) + "</span>" +
            '<span class="text-muted text-nowrap">' + escapeHtml(t("loanType." + l.type)) + " · " + escapeHtml(fmt.format(l.amount)) + "</span></a>";
        }).join("");
      }
      if (menu.length) {
        html += '<div class="global-search__group">' + escapeHtml(t("search.menu")) + "</div>";
        html += menu.map(function (leaf) {
          var parents = leaf.path.slice(0, -1).map(t).join(" › ");
          return '<a href="#" class="dropdown-item global-search__item" role="option" data-type="menu" data-id="' + escapeHtml(leaf.id) + '">' +
            "<span>" + highlight(t(leaf.key), q) + "</span>" +
            '<span class="text-muted text-truncate">' + escapeHtml(parents) + "</span></a>";
        }).join("");
      }
      this.$results.html(html);
    },

    onKeydown: function (e) {
      var $items = this.$results.find(".global-search__item");
      if (!$items.length) return;
      var idx = $items.index($items.filter(".is-focused"));

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        idx = e.key === "ArrowDown" ? (idx + 1) % $items.length : (idx <= 0 ? $items.length - 1 : idx - 1);
        $items.removeClass("is-focused").attr("aria-selected", "false");
        var $cur = $items.eq(idx).addClass("is-focused").attr("aria-selected", "true");
        $cur[0].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        this.choose(idx > -1 ? $items.eq(idx) : $items.first());
      }
    },

    choose: function ($item) {
      var type = $item.data("type");
      var id = $item.data("id");
      window.bootstrap.Dropdown.getOrCreateInstance(this.$toggle[0]).hide();

      if (type === "menu") {
        var trail = Sidebar.setActive(id);
        $(document).trigger("los:navigate", [id, trail]);
      } else {
        // TODO: route to the loan application view
        $(document).trigger("los:openloan", [id]);
      }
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
        $bc.append('<li class="breadcrumb-item"><a href="masterlayout.html" data-i18n="page.home"></a></li>');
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
  $(function () {
    I18n.init();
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
  window.LOS = { I18n: I18n, Theme: Theme, Sidebar: Sidebar, Search: Search, Store: Store,
    util: { escapeHtml: escapeHtml, highlight: highlight, debounce: debounce } };

})(window.jQuery, window, document);
