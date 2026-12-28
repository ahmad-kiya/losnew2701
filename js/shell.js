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
  var LOGO = ROOT + "assets/images/logo/kiya.svg";
  var VIEWS = ROOT + "views/";
  window.LOS_ROOT = ROOT;

  var LOCALES = window.LOS_LOCALES || {};
  var lang = "en";
  try { lang = window.localStorage.getItem("los.lang") || "en"; } catch (e) { /* ignore */ }
  if (!LOCALES[lang]) lang = "en";

  // Signed-in user, set by js/pages/login-page.js (demo only)
  var SESSION_KEY = "los.session";
  var session = null;
  try { session = JSON.parse(window.sessionStorage.getItem(SESSION_KEY) || "null"); } catch (e) { /* ignore */ }
  var userName = (session && session.name) || "Tony Smith";
  var userRole = session ? (session.role || "") : "administrator";   // no session: the default admin user
  // Avatar letters: first letter of the first and last name ("Tony Smith" → "TS")
  function initials(name) {
    var parts = String(name).trim().split(/\s+/);
    return ((parts[0] || "").charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "")).toUpperCase();
  }

  // Day, date and time in one language: the user chip here, the clock in components/greeting.js
  window.LOS_NOW_TEXT = function (lng, now) {
    var date = new Intl.DateTimeFormat(lng, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
    var time = window.LOS_REGION ? window.LOS_REGION.fmt.time(now) : new Intl.DateTimeFormat(lng, { hour: "2-digit", minute: "2-digit" }).format(now);   // pack: 12-hour
    return date + ", " + time;
  };
  // Inside page = a page with the page-name row; the Dashboard has its own greeting and date
  var insidePage = !!document.querySelector("[data-los-greeting]");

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

  // Material Symbols (SF-133): LOS.icon from js/icons.js, loaded in <head>
  function icon(name, cls) {
    return window.LOS.icon(name, { cls: cls });
  }

  /* ------------------------------------------------------------- Header */
  function header() {
    return '' +
'<header class="app-header" id="appHeader">' +
  '<div class="app-header__brand">' +
    '<button type="button" class="hamburger" id="sidebarToggle" aria-controls="appSidebar" aria-expanded="false"' + attrs("aria-label:header.toggleMenu;title:header.toggleMenu") + '>' +
      '<span class="hamburger__bar"></span><span class="hamburger__bar"></span><span class="hamburger__bar"></span>' +
    '</button>' +
    '<a href="' + VIEWS + 'dashboard.html" class="app-header__logo"><img src="' + LOGO + '" alt="Kiya.ai"></a>' +
  '</div>' +

  // Home and the context selects beside the logo (P§174)
  '<div class="app-header__center">' +
    '<nav class="app-header__quick d-flex align-items-center gap-1" aria-label="Quick links">' +
      '<a href="' + VIEWS + 'dashboard.html" class="header-icon-btn"' + current("dashboard") + attrs("title:header.home;aria-label:header.home") + '>' + icon("home") + '</a>' +
    '</nav>' +
    // SF-51: Tenant first (one lending company on a shared platform), then Module, then Branch
    '<div class="app-header__context">' +
      '<select class="form-select app-header__select" id="ctxTenant"' + attrs("aria-label:context.tenant") + '>' +
        '<option value="kiya">Kiya.ai</option><option value="infrasoft">Infrasoft</option>' +
      '</select>' +
      '<select class="form-select app-header__select app-header__select--wide" id="ctxModule"' + attrs("aria-label:context.module") + '>' +
        '<option value="los" data-i18n="context.module.los">' + esc(t("context.module.los")) + '</option>' +
        '<option value="lms" data-i18n="context.module.lms">' + esc(t("context.module.lms")) + '</option>' +
        '<option value="col" data-i18n="context.module.col">' + esc(t("context.module.col")) + '</option>' +
        '<option value="cfg" data-i18n="context.module.cfg">' + esc(t("context.module.cfg")) + '</option>' +
      '</select>' +
      '<select class="form-select app-header__select" id="ctxBranch"' + attrs("aria-label:context.branch") + '>' +
        '<option value="dxb" data-i18n="context.branch.dubai">' + esc(t("context.branch.dubai")) + '</option>' +
        '<option value="auh" data-i18n="context.branch.abudhabi">' + esc(t("context.branch.abudhabi")) + '</option>' +
        '<option value="shj" data-i18n="context.branch.sharjah">' + esc(t("context.branch.sharjah")) + '</option>' +
      '</select>' +
    '</div>' +
  '</div>' +

  // Search bar on the right, before the utility icons (P§174)
  '<div class="app-header__find">' +
    // GlobalSearch (P§173): a search bar that opens the Kiya AI
    // Spotlight overlay (spotlight(), SF-126); on phones only the AI logo.
    // The typing hint (.search-trigger__anim) is driven by Search.hint() in app.js.
    '<div class="app-header__search global-search" id="globalSearch">' +
      '<button type="button" class="search-trigger app-header__ai-btn" id="globalSearchToggle" data-los-spotlight aria-haspopup="dialog" aria-controls="losSpotlight" aria-keyshortcuts="Control+K"' + attrs("title:dash.ai.ask;aria-label:spotlight.placeholder") + '>' +
        '<img class="dash-ai-card__logo" src="' + ROOT + 'assets/images/logo/kiya-ai-search.png" alt="">' +
        '<span class="search-trigger__text">' +
          '<span class="search-trigger__idle" data-i18n="spotlight.placeholder">' + esc(t("spotlight.placeholder")) + '</span>' +
          '<span class="search-trigger__anim" aria-hidden="true" hidden>' +
            '<span class="search-trigger__lead"></span><span class="search-trigger__typed"></span><span class="search-trigger__caret"></span>' +
          '</span>' +
        '</span>' +
        '<kbd class="search-trigger__kbd" data-i18n="header.searchKey">' + esc(t("header.searchKey")) + '</kbd>' +
      '</button>' +
    '</div>' +
  '</div>' +

  '<div class="app-header__actions">' +
    // LanguageSwitcher
    '<div class="dropdown">' +
      '<button type="button" class="header-icon-btn dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" aria-expanded="false"' + attrs("title:header.language;aria-label:header.language") + '>' + icon("language") + '</button>' +
      '<ul class="dropdown-menu dropdown-menu-end" id="languageMenu">' +
        '<li><button type="button" class="dropdown-item" data-lang="en"><strong>EN</strong> English</button></li>' +
        '<li><button type="button" class="dropdown-item" data-lang="ar"><strong>AR</strong> العربية</button></li>' +
        '<li><button type="button" class="dropdown-item" data-lang="es"><strong>ES</strong> Español</button></li>' +
      '</ul>' +
    '</div>' +
    // NotificationBell
    '<div class="dropdown">' +
      '<button type="button" class="header-icon-btn dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" aria-expanded="false"' + attrs("title:header.notifications;aria-label:header.notifications") + '>' + icon("notifications") +
        '<span class="header-icon-btn__badge">3</span></button>' +
      '<div class="dropdown-menu dropdown-menu-end notif-menu">' +
        i18n("notif.title", "div").replace("<div", '<div class="notif-menu__head"') +
        notifItem("policy", "notif.item1") +
        notifItem("description", "notif.item2") +
        notifItem("payments", "notif.item3") +
        '<a href="#" data-los-soon class="dropdown-item justify-content-center text-primary fw-semibold" data-i18n="notif.viewAll">' + esc(t("notif.viewAll")) + '</a>' +
      '</div>' +
    '</div>' +
    // App Summary: the open application (?app= on this page, else the one last opened)
    '<a href="' + appSummaryHref() + '" class="header-icon-btn" id="headerAppSummary"' + attrs("title:app.nav.summary;aria-label:app.nav.summary") + '>' + icon("summarize") + '</a>' +
  '</div>' +

  // UserMenu
  '<div class="dropdown app-header__user">' +
    '<button type="button" class="user-chip dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" aria-expanded="false"' + attrs("aria-label:header.userMenu") + '>' +
      icon("account_circle", "user-chip__avatar") +
      '<span class="user-chip__meta"><span class="user-chip__name">' + esc(userName) + '</span>' +
        (insidePage
          ? '<time class="user-chip__date" data-los-now>' + esc(window.LOS_NOW_TEXT(lang, new Date())) + '</time>'
          : '<span class="user-chip__branch"><span data-i18n="user.branchLabel" class="text-body">' + esc(t("user.branchLabel")) + '</span> ' + i18n("context.branch.dubai") + '</span>') +
      '</span>' +
      icon("expand_more", "user-chip__caret") +
    '</button>' +
    // User menu: who is signed in, then Account and Session groups. Every row: icon · label · trailing
    // switch / badge (scss/components/_header.scss .user-menu); items cascade in when the menu opens.
    '<ul class="dropdown-menu dropdown-menu-end user-menu">' +
      '<li class="user-menu__id">' +
        '<span class="user-menu__avatar" aria-hidden="true">' + esc(initials(userName)) + '</span>' +
        '<span class="user-menu__who">' +
          '<span class="user-menu__name">' + esc(userName) + '</span>' +
          (userRole ? '<span class="user-menu__role">' + i18n("role." + userRole) + '</span>' : '') +
          '<span class="user-menu__branch">' + icon("location_on") + i18n("context.branch.dubai") + '</span>' +
        '</span>' +
      '</li>' +
      '<li><hr class="dropdown-divider mt-0"></li>' +
      '<li class="user-menu__group" data-i18n="user.group.account">' + esc(t("user.group.account")) + '</li>' +
      '<li><a class="dropdown-item" href="#" data-los-soon>' + icon("person") + i18n("user.profile") + '</a></li>' +
      '<li><button type="button" class="dropdown-item" id="prefsLink" data-bs-toggle="offcanvas" data-bs-target="#prefsPanel" aria-controls="prefsPanel">' + icon("tune") + i18n("user.preferences") + '</button></li>' +
      '<li><label class="dropdown-item user-menu__switch" for="themeSwitch">' + icon("dark_mode") + i18n("user.darkMode") +
        '<span class="form-check form-switch m-0 p-0"><input class="form-check-input m-0 float-none" type="checkbox" role="switch" id="themeSwitch"></span>' +
      '</label></li>' +
      '<li class="user-menu__group" data-i18n="user.group.session">' + esc(t("user.group.session")) + '</li>' +
      '<li><button type="button" class="dropdown-item" id="resetDemoLink">' + icon("restart_alt") + i18n("user.resetDemo") + '</button></li>' +
      '<li><a class="dropdown-item text-danger" href="' + VIEWS + 'login.html" id="logoutLink">' + icon("logout") + i18n("user.logout") + '</a></li>' +
    '</ul>' +
  '</div>' +
'</header>';
  }

  function appSummaryHref() {
    var m = /[?&]app=([^&#]+)/.exec(window.location.search);
    return VIEWS + "app-summary.html" + (m ? "?app=" + m[1] : "");
  }

  function notifItem(iconName, key) {
    return '<a href="#" data-los-soon class="dropdown-item notif-menu__item">' + icon(iconName) +
      '<span>' + i18n(key) + i18n(key + ".time", "small") + '</span></a>';
  }

  /* ------------------------------------------------------------ Sidebar */
  function renderMenu(items, level) {
    return items.map(function (item) { return renderMenuItem(item, level); }).join("");
  }

  // A leaf without a screen (href "#"), or a group whose leaves all lack one,
  // is marked "Soon": still listed (the menu shows the full scope), but it only
  // shows a toast — see the [data-los-soon] click handler at the end.
  function isSoon(item) {
    if (item.children && item.children.length) return item.children.every(isSoon);
    return !item.href || item.href === "#";
  }
  function soonBadge() { return '<span class="los-soon" data-i18n="common.soon">' + esc(t("common.soon")) + "</span>"; }

  function renderMenuItem(item, level) {
    var hasChildren = item.children && item.children.length;
    var subId = "nav-sub-" + item.id.replace(/\./g, "-");
    var href = hasChildren ? "#" + subId : resolveHref(item.href);
    var soon = isSoon(item);
    var html = '<li class="app-nav__item' + (soon ? " is-soon" : "") + '" data-id="' + esc(item.id) + '" data-level="' + level + '">';

    html += '<a class="app-nav__link" href="' + esc(href) + '"' +
      (hasChildren ? ' role="button" aria-expanded="false" aria-controls="' + subId + '"' : soon ? " data-los-soon" : "") + ">";
    if (level === 1 && item.icon) html += icon(item.icon, "app-nav__icon");
    html += '<span class="app-nav__label" data-i18n="' + esc(item.key) + '">' + esc(t(item.key)) + "</span>";
    if (soon && level > 1) html += soonBadge();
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
  '<span class="app-footer__powered"><span class="app-footer__powered-text">' + i18n("footer.poweredBy") + '</span><img src="' + LOGO + '" alt="Kiya.ai"></span>' +
'</footer>';
  }

  /* ---------------------------------------------------- Preferences flyout
   * Right-side offcanvas (left in RTL) opened from User menu → Preferences.
   * Controls are radio groups (input.btn-check + label) so keyboard arrows
   * and screen readers work without extra JS. The current values are
   * pre-checked from window.LOS_PREFS (js/prefs-boot.js); app.js
   * (Preferences module) applies and saves changes. */
  var PREFS_GROUPS = [
    { name: "theme",   label: "prefs.theme",   options: ["light", "dark", "system"] },
    { name: "font",    label: "prefs.font",    options: ["sm", "md", "lg"] },
    { name: "density", label: "prefs.density", options: ["compact", "comfortable", "spacious"] }
  ];

  function radio(name, value, checked, labelHtml, labelClass) {
    var id = "prefs-" + name + "-" + value;
    return '<input type="radio" class="btn-check" name="prefs-' + name + '" id="' + id + '" value="' + value + '" autocomplete="off"' + (checked ? " checked" : "") + '>' +
      '<label class="' + labelClass + '" for="' + id + '">' + labelHtml + '</label>';
  }

  function prefsPanel() {
    var P = window.LOS_PREFS;
    var cur = P ? P.current() : { theme: "light", font: "sm", density: "compact" };
    var tplNow = P ? P.matchTemplate(cur) : "dense";
    var templates = P ? P.TEMPLATES : [];

    var tplHtml = templates.map(function (tp) {
      var preview =
        '<span class="los-prefs__preview" data-theme="' + tp.theme + '" data-density="' + tp.density + '" aria-hidden="true">' +
          '<span class="los-prefs__preview-head"></span>' +
          '<span class="los-prefs__preview-row"></span><span class="los-prefs__preview-row"></span><span class="los-prefs__preview-row"></span>' +
          '<span class="los-prefs__preview-aa" data-font="' + tp.font + '">Aa</span>' +
        '</span>';
      return radio("template", tp.id, tp.id === tplNow,
        preview +
        '<span class="los-prefs__tpl-name">' + i18n("prefs.tpl." + tp.id) + '</span>' +
        '<span class="los-prefs__tpl-desc">' + i18n("prefs.tpl." + tp.id + ".desc") + '</span>',
        "los-prefs__tpl");
    }).join("");

    // Colour themes (data-skin). Preview colours are fixed in _prefs-panel.scss.
    var skinHtml = ["classic", "ledger", "indigo"].map(function (s) {
      var preview =
        '<span class="los-prefs__skin-preview" data-skin-preview="' + s + '" aria-hidden="true">' +
          '<span class="los-prefs__skin-side"></span>' +
          '<span class="los-prefs__skin-main">' +
            '<span class="los-prefs__skin-bar"></span>' +
            '<span class="los-prefs__skin-btn"></span>' +
          '</span>' +
          '<span class="los-prefs__skin-aa">Aa</span>' +
        '</span>';
      return radio("skin", s, (cur.skin || "classic") === s,
        preview +
        '<span class="los-prefs__tpl-name">' + i18n("prefs.skin." + s) + '</span>' +
        '<span class="los-prefs__tpl-desc">' + i18n("prefs.skin." + s + ".desc") + '</span>',
        "los-prefs__tpl los-prefs__skin");
    }).join("");

    var groupsHtml = PREFS_GROUPS.map(function (g) {
      return '<section class="los-prefs__group" role="radiogroup" aria-labelledby="prefsLbl-' + g.name + '">' +
        '<h3 class="los-prefs__label" id="prefsLbl-' + g.name + '" data-i18n="' + g.label + '">' + esc(t(g.label)) + '</h3>' +
        '<div class="los-segmented">' +
          g.options.map(function (v) {
            return radio(g.name, v, cur[g.name] === v, i18n(g.label + "." + v), "los-segmented__btn");
          }).join("") +
        '</div>' +
      '</section>';
    }).join("");

    return '' +
'<div class="offcanvas offcanvas-end los-prefs" tabindex="-1" id="prefsPanel" aria-labelledby="prefsPanelTitle">' +
  '<div class="offcanvas-header los-prefs__head">' +
    '<div>' +
      '<h2 class="offcanvas-title los-prefs__title" id="prefsPanelTitle" data-i18n="prefs.title">' + esc(t("prefs.title")) + '</h2>' +
      '<p class="los-prefs__intro" data-i18n="prefs.intro">' + esc(t("prefs.intro")) + '</p>' +
    '</div>' +
    '<button type="button" class="btn-close" data-bs-dismiss="offcanvas"' + attrs("aria-label:prefs.close;title:prefs.close") + '></button>' +
  '</div>' +
  '<div class="offcanvas-body los-prefs__body">' +
    '<section class="los-prefs__group" role="radiogroup" aria-labelledby="prefsLbl-skin">' +
      '<h3 class="los-prefs__label" id="prefsLbl-skin" data-i18n="prefs.skin">' + esc(t("prefs.skin")) + '</h3>' +
      '<div class="los-prefs__skins">' + skinHtml + '</div>' +
    '</section>' +
    '<section class="los-prefs__group" role="radiogroup" aria-labelledby="prefsLbl-template">' +
      '<h3 class="los-prefs__label" id="prefsLbl-template">' + i18n("prefs.templates") +
        ' <span class="los-prefs__custom"' + (tplNow === "custom" ? "" : " hidden") + ' id="prefsCustomBadge" data-i18n="prefs.tpl.custom">' + esc(t("prefs.tpl.custom")) + '</span>' +
      '</h3>' +
      '<div class="los-prefs__templates">' + tplHtml + '</div>' +
    '</section>' +
    groupsHtml +
  '</div>' +
  '<div class="los-prefs__foot">' +
    '<button type="button" class="los-btn los-btn--tertiary" id="prefsReset" data-i18n="prefs.reset">' + esc(t("prefs.reset")) + '</button>' +
    '<button type="button" class="los-btn los-btn--primary" id="prefsDone" data-bs-dismiss="offcanvas" data-i18n="prefs.done">' + esc(t("prefs.done")) + '</button>' +
  '</div>' +
'</div>';
  }

  /* ----------------------------------------------- Spotlight (SF-124)
   * Kiya AI global search: a centred pill over a dimmed page; the body
   * (chips, results, preview) opens once the user types. Behaviour: app.js Search. */
  function spotlight() {
    return '' +
'<div class="los-spotlight" id="losSpotlight" role="dialog" aria-modal="true" hidden' + attrs("aria-label:spotlight.title") + '>' +
  '<div class="los-spotlight__backdrop" data-spotlight-close></div>' +
  '<div class="los-spotlight__box">' +
    '<div class="los-spotlight__bar">' +
      icon("search", "los-spotlight__glass") +
      '<div class="los-spotlight__field">' +
        '<input type="text" class="los-spotlight__input" id="spotlightInput" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="spotlightList"' + attrs("placeholder:spotlight.placeholder;aria-label:spotlight.title") + '>' +
        // Typing hint over the empty field (same samples as the header bar; app.js Search.fieldHint)
        '<span class="los-spotlight__hint" id="spotlightHint" aria-hidden="true" hidden>' +
          '<span class="search-trigger__lead"></span><span class="search-trigger__typed"></span><span class="search-trigger__caret"></span>' +
        '</span>' +
      '</div>' +
      '<button type="button" class="los-spotlight__esc" data-spotlight-close' + attrs("title:spotlight.close;aria-label:spotlight.close") + '>' +
        '<kbd data-i18n="spotlight.escKey">' + esc(t("spotlight.escKey")) + '</kbd></button>' +
      '<img class="los-spotlight__logo" src="' + ROOT + 'assets/images/logo/kiya-ai-search.png" alt="">' +
      '<button type="button" class="los-spotlight__close" data-spotlight-close' + attrs("title:spotlight.close;aria-label:spotlight.close") + '>' +
        icon("close") + '</button>' +
    '</div>' +
    '<div class="los-spotlight__body" id="spotlightBody" hidden>' +
      '<div class="los-spotlight__chips" id="spotlightChips" role="group"' + attrs("aria-label:spotlight.suggestions") + '></div>' +
      '<div class="los-spotlight__main">' +
        '<div class="los-spotlight__results">' +
          '<div class="los-spotlight__answer" id="spotlightAnswer" hidden></div>' +
          '<div class="los-spotlight__list" id="spotlightList" role="listbox"' + attrs("aria-label:spotlight.title") + '></div>' +
        '</div>' +
        '<aside class="los-spotlight__preview" id="spotlightPreview" aria-live="polite" hidden></aside>' +
      '</div>' +
      '<div class="los-spotlight__foot" data-i18n="spotlight.keys">' + esc(t("spotlight.keys")) + '</div>' +
    '</div>' +
  '</div>' +
'</div>';
  }

  /* -------------------------------------------------------------- Mount */
  function mount(id, html) {
    var el = document.getElementById(id);
    if (el) el.outerHTML = html;
  }

  mount("losHeader", header());
  mount("losSidebar", sidebar());
  mount("losFooter", footer());

  // Preferences flyout: only on pages with the app header (not login)
  if (document.getElementById("appHeader")) {
    document.body.insertAdjacentHTML("beforeend", prefsPanel());
    document.body.insertAdjacentHTML("beforeend", spotlight());
  }

  /* -------------------------------------------------------- Back to top
   * Added to every shell page (not login). Appears once the window has
   * scrolled past SCROLL_SHOW px; smooth-scrolls to the top (instant when
   * the user prefers reduced motion). */
  var SCROLL_SHOW = 300;
  if (document.getElementById("appHeader")) {
    var toTop = document.createElement("button");
    toTop.type = "button";
    toTop.className = "back-to-top";
    toTop.id = "backToTop";
    toTop.setAttribute("data-i18n-attr", "title:common.backToTop;aria-label:common.backToTop");
    toTop.title = t("common.backToTop");
    toTop.setAttribute("aria-label", t("common.backToTop"));
    toTop.innerHTML = icon("keyboard_arrow_up");
    document.body.appendChild(toTop);

    var ticking = false;
    var syncToTop = function () {
      ticking = false;
      toTop.classList.toggle("is-visible", window.pageYOffset > SCROLL_SHOW);
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(syncToTop); }
    }, { passive: true });
    syncToTop();

    toTop.addEventListener("click", function () {
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      toTop.blur();
    });
  }

  // Tenant and Branch (SF-51): kept for the session; they filter nothing yet (OQ-64).
  // Branch opens on the user's home branch (the one on the Dashboard's user chip, the first option).
  [["ctxTenant", "los.ctx.tenant"], ["ctxBranch", "los.ctx.branch"]].forEach(function (c) {
    var sel = document.getElementById(c[0]);
    if (!sel) return;
    var saved = null;
    try { saved = window.sessionStorage.getItem(c[1]); } catch (e) { /* ignore */ }
    if (saved && sel.querySelector('option[value="' + saved + '"]')) sel.value = saved;
    sel.addEventListener("change", function () {
      try { window.sessionStorage.setItem(c[1], sel.value); } catch (e) { /* ignore */ }
    });
  });

  // Module switcher: Loan Origination → dashboard, Configuration → dashboard-configuration.
  // The selection follows the current page; the other modules have no pages yet.
  var MODULE_PAGES = { los: "dashboard.html", cfg: "dashboard-configuration.html" };
  var moduleSelect = document.getElementById("ctxModule");
  if (moduleSelect) {
    moduleSelect.value = document.body.getAttribute("data-page") === "dashboard-configuration" ? "cfg" : "los";
    moduleSelect.addEventListener("change", function () {
      var page = MODULE_PAGES[moduleSelect.value];
      if (page) window.location.href = VIEWS + page;
    });
  }

  // Logout: clear the demo session, then follow the link to login.html
  var logout = document.getElementById("logoutLink");
  if (logout) logout.addEventListener("click", function () {
    try { window.sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  });

  // Reset demo data: leads / applications go back to the seed (the user stays
  // signed in, preferences are kept), then the dashboard reloads
  var resetDemo = document.getElementById("resetDemoLink");
  if (resetDemo) resetDemo.addEventListener("click", function () {
    if (!window.confirm(t("user.resetDemoConfirm"))) return;
    if (window.LOS_LEAD) window.LOS_LEAD.store.reset();
    else {
      try { ["los.leads", "los.leads.version", "los.currentApp"].forEach(function (k) { window.sessionStorage.removeItem(k); }); } catch (e) { /* ignore */ }
    }
    // Grid edits of the static lists (js/components/table-store.js)
    try { window.sessionStorage.removeItem("los.tableEdits"); } catch (e) { /* ignore */ }
    window.location.href = VIEWS + "dashboard.html";
  });

  // "Soon" placeholders (menu entries, header icons, application sections
  // without a screen): no navigation, just say so (LOS.toast comes from ui.js)
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-los-soon]") : null;
    if (!el) return;
    e.preventDefault();
    var labelEl = el.querySelector(".app-nav__label, [data-i18n]:not(.los-soon)");
    var label = el.getAttribute("aria-label") || (labelEl ? labelEl.textContent : el.textContent).trim();
    // Sidebar: name the whole path ("Security Master › Option One › Maker")
    if (el.classList.contains("app-nav__link")) {
      var trail = [], item = el.closest(".app-nav__item");
      while (item) {
        var lab = item.querySelector(":scope > .app-nav__link .app-nav__label");
        if (lab) trail.unshift(lab.textContent.trim());
        item = item.parentElement ? item.parentElement.closest(".app-nav__item") : null;
      }
      if (trail.length) label = trail.join(" › ");
    }
    if (window.LOS && window.LOS.toast) window.LOS.toast({ type: "info", title: label, message: t("common.soonMsg") });
  });

  window.LOS_SHELL = { t: t, root: ROOT, soonBadge: soonBadge };
})(window, document);
