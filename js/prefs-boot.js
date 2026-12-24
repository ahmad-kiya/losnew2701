/* =============================================================================
 * LOS — PRE-PAINT BOOT (theme · language · sidebar · user preferences)
 * -----------------------------------------------------------------------------
 * Loaded synchronously in <head> of every app page, right AFTER the Bootstrap
 * <link id="bootstrapCss"> and BEFORE css/styles.css:
 *
 *   <script src="../js/prefs-boot.js"></script>
 *
 * Sets the <html> attributes before the first render so there is no flash:
 *   data-skin       classic | ledger | indigo  (colour theme, scss/base/_skins.scss)
 *   data-bs-theme   light | dark          (Bootstrap colour mode)
 *   data-font       sm | md | lg          (scss/base/_preferences.scss)
 *   data-density    compact | comfortable | spacious
 *   lang / dir      + swaps Bootstrap to the RTL build for Arabic
 *   .is-sidebar-expanded
 *
 * Preferences are saved per user in localStorage "los.prefs.<loginId>"
 * (loginId from the sessionStorage "los.session" set by login-page.js):
 *   { template, skin: "classic|ledger|indigo", theme: "light|dark|system", font, density }
 * Templates set theme / font / density only; the skin is chosen separately.
 * With no saved preferences the defaults apply: Classic blue skin, Data-dense
 * template (Light · Small font · Compact spacing). An explicit legacy
 * "los.theme" value (header Dark mode switch) still overrides the theme.
 *
 * Exposes window.LOS_PREFS so app.js (Preferences flyout) reuses the same
 * read / save / apply logic. Login does not load this file.
 * ========================================================================== */
(function (window, document) {
  "use strict";

  var root = document.documentElement;
  var ls = null, ss = null;
  try { ls = window.localStorage; } catch (e) { /* storage blocked */ }
  try { ss = window.sessionStorage; } catch (e) { /* storage blocked */ }

  var ALLOWED = {
    skin:    ["classic", "ledger", "indigo"],   // colour theme (scss/base/_skins.scss)
    theme:   ["light", "dark", "system"],       // appearance
    font:    ["sm", "md", "lg"],
    density: ["compact", "comfortable", "spacious"]
  };
  var DEFAULTS = { template: "dense", skin: "classic", theme: "light", font: "sm", density: "compact" };

  // Web fonts per skin. Every skin uses Poppins, which every page already
  // loads; add an entry here only if a skin needs an extra font.
  var SKIN_FONTS = {};

  function loadFonts(skin) {
    var href = SKIN_FONTS[skin];
    if (!href || document.getElementById("losSkinFont-" + skin)) return;
    var link = document.createElement("link");
    link.id = "losSkinFont-" + skin;
    link.rel = "stylesheet";
    link.href = href;
    (document.head || root).appendChild(link);
  }

  // One-click presets shown in the Preferences flyout. Picking one fills in the
  // three settings; the user can still change each afterwards ("custom").
  var TEMPLATES = [
    { id: "standard", theme: "light", font: "md", density: "comfortable" },
    { id: "dense",    theme: "light", font: "sm", density: "compact" },
    { id: "reading",  theme: "light", font: "lg", density: "spacious" },
    { id: "night",    theme: "dark",  font: "md", density: "comfortable" }
  ];

  /** Template id whose values match p exactly, or "custom" */
  function matchTemplate(p) {
    for (var i = 0; i < TEMPLATES.length; i++) {
      var tp = TEMPLATES[i];
      if (tp.theme === p.theme && tp.font === p.font && tp.density === p.density) return tp.id;
    }
    return "custom";
  }

  function get(store, key) {
    try { return store ? store.getItem(key) : null; } catch (e) { return null; }
  }

  function userId() {
    try {
      var s = JSON.parse(get(ss, "los.session") || "null");
      return (s && s.loginId) || "";
    } catch (e) { return ""; }
  }

  /** localStorage key for the signed-in user ("los.prefs" when nobody is signed in) */
  function key() {
    var id = userId();
    return id ? "los.prefs." + id : "los.prefs";
  }

  /** Saved preferences, or null when the user has never saved any */
  function read() {
    try {
      var p = JSON.parse(get(ls, key()) || "null");
      return p && typeof p === "object" ? sanitize(p) : null;
    } catch (e) { return null; }
  }

  /** Keep only known values; anything missing / invalid falls back to the default */
  function sanitize(p) {
    var out = {};
    for (var k in DEFAULTS) {
      if (!DEFAULTS.hasOwnProperty(k)) continue;
      var v = p && p[k];
      out[k] = (!ALLOWED[k] && typeof v === "string" && v) || (ALLOWED[k] && ALLOWED[k].indexOf(v) > -1 && v) || DEFAULTS[k];
    }
    return out;
  }

  function save(p) {
    var clean = sanitize(p);
    try { ls.setItem(key(), JSON.stringify(clean)); } catch (e) { /* ignore */ }
    return clean;
  }

  function systemDark() {
    return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  /** "light" | "dark" — resolves "system" against the OS setting */
  function resolveTheme(theme) {
    if (theme === "light" || theme === "dark") return theme;
    return systemDark() ? "dark" : "light";
  }

  /** Effective settings: saved prefs, else the defaults (Classic blue · Data-dense ·
   *  Light · Small · Compact). An explicit legacy los.theme choice still overrides the theme. */
  function current() {
    var p = read();
    if (p) return p;
    var legacy = get(ls, "los.theme");
    var d = sanitize(DEFAULTS);
    if (legacy === "light" || legacy === "dark") d.theme = legacy;
    return d;
  }

  /** Write the attributes on <html>. Defaults are written too, so the DOM always shows the state. */
  function apply(p) {
    p = sanitize(p);
    loadFonts(p.skin);
    root.setAttribute("data-skin", p.skin);
    root.setAttribute("data-bs-theme", resolveTheme(p.theme));
    root.setAttribute("data-font", p.font);
    root.setAttribute("data-density", p.density);
    return p;
  }

  /* ---- Run now (before first paint) -------------------------------------- */
  apply(current());

  var lang = get(ls, "los.lang") || "en";
  root.setAttribute("lang", lang);
  root.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  if (lang === "ar") {
    var bs = document.getElementById("bootstrapCss");
    if (bs) bs.href = bs.getAttribute("data-href-rtl");
  }

  if (get(ls, "los.sidebarExpanded") === "1") root.classList.add("is-sidebar-expanded");

  // Theme "system": follow the OS when it switches light/dark while the page is open
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    var onChange = function () {
      var p = current();
      if (p.theme === "system") {
        root.setAttribute("data-bs-theme", resolveTheme("system"));
        if (window.jQuery) window.jQuery(document).trigger("los:themechange", [resolveTheme("system")]);
      }
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  window.LOS_PREFS = {
    ALLOWED: ALLOWED,
    DEFAULTS: DEFAULTS,
    TEMPLATES: TEMPLATES,
    matchTemplate: matchTemplate,
    loadFonts: loadFonts,
    key: key,
    read: read,
    save: save,
    current: current,
    apply: apply,
    resolveTheme: resolveTheme,
    sanitize: sanitize
  };
})(window, document);
