/* =============================================================================
 * LOS — APP SHELL RENDERER (vanilla JS, no dependencies)
 * -----------------------------------------------------------------------------
 * Renders the shared layout components into placeholders so every page stays
 * free of duplicated header / sidebar / footer markup:
 *
 *   <div id="losHeader"></div>     → AppHeader
 *   <div id="losSidebar"></div>    → AppSidebar (+ menu from LOS_MENU)
 *   <div id="losFooter"></div>     → AppFooter  (place inside .app-main, after content)
 *
 * Load order (end of <body>):  locales.js → menu.js → shell.js → vendor → app.js
 * shell.js runs before the CDN scripts download, so the shell paints at once.
 * Text is pre-translated here; app.js re-translates on language change.
 *
 * Future: each template below becomes a React/Angular layout component.
 * ========================================================================== */
(function (window, document) {
  "use strict";

  // Project root derived from this script's URL (works from any folder depth)
  var ROOT = document.currentScript.src.replace(/js\/shell\.js(\?.*)?$/, "");
  var SVG = ROOT + "assets/images/svg/";
  var LOGO = ROOT + "assets/images/logo/kiya.svg";
  var VIEWS = ROOT + "views/";
  window.LOS_ROOT = ROOT;

  var LOCALES = window.LOS_LOCALES || {};
  var lang = "en";
  try { lang = window.localStorage.getItem("los.lang") || "en"; } catch (e) { /* ignore */ }
  if (!LOCALES[lang]) lang = "en";

  function t(key) {
    var d = LOCALES[lang] || {};
    if (d[key] !== undefined) return d[key];
    return (LOCALES.en && LOCALES.en[key] !== undefined) ? LOCALES.en[key] : key;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /** <span data-i18n="key">translated</span> */
  function i18n(key, tag) {
    tag = tag || "span";
    return "<" + tag + ' data-i18n="' + key + '">' + esc(t(key)) + "</" + tag + ">";
  }

  /** Attribute helper: attrs("title:header.home;aria-label:header.home") */
  function attrs(spec) {
    var out = ' data-i18n-attr="' + spec + '"';
    spec.split(";").forEach(function (pair) {
      var p = pair.split(":");
      out += " " + p[0] + '="' + esc(t(p[1])) + '"';
    });
    return out;
  }

  /** aria-current="page" when <body data-page="…"> matches (header quick links) */
  function current(page) {
    return document.body && document.body.getAttribute("data-page") === page ? ' aria-current="page"' : "";
  }

  function icon(name, cls) {
    return '<img class="los-icon' + (cls ? " " + cls : "") + '" src="' + SVG + name + '" alt="">';
  }

  /* ------------------------------------------------------------- Header */
  function header() {
    return '' +
'<header class="app-header" id="appHeader">' +
  '<div class="app-header__brand">' +
    '<button type="button" class="hamburger" id="sidebarToggle" aria-controls="appSidebar" aria-expanded="false"' + attrs("aria-label:header.toggleMenu;title:header.toggleMenu") + '>' +
      '<span class="hamburger__bar"></span><span class="hamburger__bar"></span><span class="hamburger__bar"></span>' +
    '</button>' +
    '<a href="' + VIEWS + 'masterlayout.html" class="app-header__logo"><img src="' + LOGO + '" alt="Kiya.ai"></a>' +
  '</div>' +

  '<div class="app-header__center">' +
    '<nav class="app-header__quick d-flex align-items-center gap-1" aria-label="Quick links">' +
      '<a href="' + VIEWS + 'dashboard.html" class="header-icon-btn"' + current("dashboard") + attrs("title:header.dashboard;aria-label:header.dashboard") + '>' + icon("dashboard.svg") + '</a>' +
      '<a href="' + VIEWS + 'masterlayout.html" class="header-icon-btn"' + attrs("title:header.home;aria-label:header.home") + '>' + icon("home.svg") + '</a>' +
    '</nav>' +
    '<div class="app-header__context">' +
      '<select class="form-select app-header__select app-header__select--wide" id="ctxModule"' + attrs("aria-label:context.module") + '>' +
        '<option value="los" data-i18n="context.module.los">' + esc(t("context.module.los")) + '</option>' +
        '<option value="lms" data-i18n="context.module.lms">' + esc(t("context.module.lms")) + '</option>' +
        '<option value="col" data-i18n="context.module.col">' + esc(t("context.module.col")) + '</option>' +
      '</select>' +
      '<select class="form-select app-header__select" id="ctxBranch"' + attrs("aria-label:context.branch") + '>' +
        '<option value="" data-i18n="context.branch">' + esc(t("context.branch")) + '</option>' +
        '<option value="dxb" data-i18n="context.branch.dubai">' + esc(t("context.branch.dubai")) + '</option>' +
        '<option value="auh" data-i18n="context.branch.abudhabi">' + esc(t("context.branch.abudhabi")) + '</option>' +
        '<option value="shj" data-i18n="context.branch.sharjah">' + esc(t("context.branch.sharjah")) + '</option>' +
      '</select>' +
      '<select class="form-select app-header__select" id="ctxEntity"' + attrs("aria-label:context.entity") + '>' +
        '<option value="kiya">Kiya.ai</option><option value="infrasoft">Infrasoft</option>' +
      '</select>' +
    '</div>' +
  '</div>' +

  '<div class="app-header__actions">' +
    // GlobalSearch
    '<div class="dropdown global-search" id="globalSearch">' +
      '<button type="button" class="header-icon-btn dropdown-toggle" id="globalSearchToggle" data-bs-toggle="dropdown" data-bs-display="static" data-bs-auto-close="outside" aria-expanded="false"' + attrs("title:header.search;aria-label:header.search") + '>' + icon("search-input.svg") + '</button>' +
      '<div class="dropdown-menu dropdown-menu-end global-search__menu">' +
        '<div class="global-search__field">' + icon("search.svg") +
          '<input type="search" class="form-control" id="globalSearchInput" autocomplete="off" role="combobox" aria-controls="globalSearchResults" aria-expanded="true"' + attrs("placeholder:search.placeholder;aria-label:header.search") + '>' +
          '<kbd class="global-search__kbd bg-transparent">Ctrl K</kbd>' +
        '</div>' +
        '<div class="global-search__results" id="globalSearchResults" role="listbox">' +
          '<div class="global-search__empty" data-i18n="search.hint">' + esc(t("search.hint")) + '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    // LanguageSwitcher
    '<div class="dropdown">' +
      '<button type="button" class="header-icon-btn dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" aria-expanded="false"' + attrs("title:header.language;aria-label:header.language") + '>' + icon("web.svg") + '</button>' +
      '<ul class="dropdown-menu dropdown-menu-end" id="languageMenu">' +
        '<li><button type="button" class="dropdown-item" data-lang="en"><strong>EN</strong> English</button></li>' +
        '<li><button type="button" class="dropdown-item" data-lang="ar"><strong>AR</strong> العربية</button></li>' +
        '<li><button type="button" class="dropdown-item" data-lang="es"><strong>ES</strong> Español</button></li>' +
      '</ul>' +
    '</div>' +
    '<a href="#" class="header-icon-btn header-icon-btn--optional"' + attrs("title:header.messages;aria-label:header.messages") + '>' + icon("message-chat.svg") + '</a>' +
    '<a href="#" class="header-icon-btn header-icon-btn--optional"' + attrs("title:header.email;aria-label:header.email") + '>' + icon("email.svg") + '</a>' +
    // NotificationBell
    '<div class="dropdown">' +
      '<button type="button" class="header-icon-btn dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" aria-expanded="false"' + attrs("title:header.notifications;aria-label:header.notifications") + '>' + icon("notification.svg") +
        '<span class="header-icon-btn__badge">3</span></button>' +
      '<div class="dropdown-menu dropdown-menu-end notif-menu">' +
        i18n("notif.title", "div").replace("<div", '<div class="notif-menu__head"') +
        notifItem("underwriting.svg", "notif.item1") +
        notifItem("file.svg", "notif.item2") +
        notifItem("disbursement.svg", "notif.item3") +
        '<a href="#" class="dropdown-item justify-content-center text-primary fw-semibold" data-i18n="notif.viewAll">' + esc(t("notif.viewAll")) + '</a>' +
      '</div>' +
    '</div>' +
    '<a href="#" class="header-icon-btn header-icon-btn--optional"' + attrs("title:header.documents;aria-label:header.documents") + '>' + icon("file.svg") + '</a>' +
  '</div>' +

  // UserMenu
  '<div class="dropdown app-header__user">' +
    '<button type="button" class="user-chip dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" aria-expanded="false"' + attrs("aria-label:header.userMenu") + '>' +
      '<img class="user-chip__avatar" src="' + SVG + 'profile.svg" alt="">' +
      '<span class="user-chip__meta"><span class="user-chip__name">Tony Smith</span>' +
        '<span class="user-chip__branch"><span data-i18n="user.branchLabel" class="text-body">' + esc(t("user.branchLabel")) + '</span> ' + i18n("context.branch.dubai") + '</span>' +
      '</span>' +
    '</button>' +
    '<ul class="dropdown-menu dropdown-menu-end">' +
      '<li><a class="dropdown-item" href="#">' + icon("team-viewer.svg") + i18n("user.profile") + '</a></li>' +
      '<li><a class="dropdown-item" href="#">' + icon("preferences.svg") + i18n("user.preferences") + '</a></li>' +
      '<li><div class="dropdown-item form-check form-switch m-0 justify-content-between">' +
        '<label class="form-check-label flex-grow-1" for="themeSwitch" data-i18n="user.darkMode">' + esc(t("user.darkMode")) + '</label>' +
        '<input class="form-check-input m-0 float-none" type="checkbox" role="switch" id="themeSwitch">' +
      '</div></li>' +
      '<li><hr class="dropdown-divider"></li>' +
      '<li><a class="dropdown-item text-danger" href="#">' + icon("logout.svg") + i18n("user.logout") + '</a></li>' +
    '</ul>' +
  '</div>' +
'</header>';
  }

  function notifItem(iconName, key) {
    return '<a href="#" class="dropdown-item notif-menu__item">' + icon(iconName) +
      '<span>' + i18n(key) + i18n(key + ".time", "small") + '</span></a>';
  }

  /* ------------------------------------------------------------ Sidebar */
  function renderMenu(items, level) {
    return items.map(function (item) { return renderMenuItem(item, level); }).join("");
  }

  function renderMenuItem(item, level) {
    var hasChildren = item.children && item.children.length;
    var subId = "nav-sub-" + item.id.replace(/\./g, "-");
    var href = hasChildren ? "#" + subId : resolveHref(item.href);
    var html = '<li class="app-nav__item" data-id="' + esc(item.id) + '" data-level="' + level + '">';

    html += '<a class="app-nav__link" href="' + esc(href) + '"' +
      (hasChildren ? ' role="button" aria-expanded="false" aria-controls="' + subId + '"' : "") + ">";
    if (level === 1 && item.icon) html += icon(item.icon, "app-nav__icon");
    html += '<span class="app-nav__label" data-i18n="' + esc(item.key) + '">' + esc(t(item.key)) + "</span>";
    if (hasChildren) html += '<span class="app-nav__chevron" aria-hidden="true"></span>';
    html += "</a>";

    if (hasChildren) {
      html += '<ul class="app-nav__submenu app-nav__submenu--l' + (level + 1) + '" id="' + subId + '">' +
        // Module heading for the rail-mode flyout panel (hidden otherwise)
        (level === 1 ? '<li class="app-nav__flyout-title" aria-hidden="true" data-i18n="' + esc(item.key) + '">' + esc(t(item.key)) + "</li>" : "") +
        renderMenu(item.children, level + 1) + "</ul>";
    }
    return html + "</li>";
  }

  // Menu hrefs are relative to /views
  function resolveHref(href) {
    if (!href || href === "#" || /^([a-z]+:|\/|#)/i.test(href)) return href || "#";
    return VIEWS + href;
  }

  function sidebar() {
    return '' +
'<aside class="app-sidebar offcanvas-lg offcanvas-start" id="appSidebar" tabindex="-1" aria-labelledby="appSidebarLabel">' +
  '<div class="app-sidebar__inner">' +
    '<div class="offcanvas-header app-sidebar__header">' +
      '<h2 class="offcanvas-title" id="appSidebarLabel" data-i18n="sidebar.title">' + esc(t("sidebar.title")) + '</h2>' +
      '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas" data-bs-target="#appSidebar"' + attrs("aria-label:sidebar.close") + '></button>' +
    '</div>' +
    '<nav class="app-sidebar__scroll" aria-labelledby="appSidebarLabel">' +
      '<ul class="app-nav" id="appNav">' + renderMenu(window.LOS_MENU || [], 1) + '</ul>' +
    '</nav>' +
  '</div>' +
'</aside>' +
'<div class="rail-tooltip" id="railTooltip" role="tooltip" aria-hidden="true"></div>';
  }

  /* ------------------------------------------------------------- Footer */
  function footer() {
    return '' +
'<footer class="app-footer">' +
  i18n("footer.copyright") +
  '<span class="app-footer__powered">' + i18n("footer.poweredBy") + '<img src="' + LOGO + '" alt="Kiya.ai"></span>' +
'</footer>';
  }

  /* -------------------------------------------------------------- Mount */
  function mount(id, html) {
    var el = document.getElementById(id);
    if (el) el.outerHTML = html;
  }

  mount("losHeader", header());
  mount("losSidebar", sidebar());
  mount("losFooter", footer());

  window.LOS_SHELL = { t: t, root: ROOT, svg: SVG };
})(window, document);
