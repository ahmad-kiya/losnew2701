/* =============================================================================
 * LOS — ICON SYSTEM (SF-133): Google Material Symbols Rounded
 * -----------------------------------------------------------------------------
 * One icon family for every screen. Loaded in <head> on every page, before
 * prefs-boot.js, so the font request starts before first paint.
 *
 *   Markup (static HTML):
 *     <span class="los-icon" data-icon="home" aria-hidden="true"></span>
 *     <span class="los-icon los-icon--sm los-icon--filled" data-icon="star" aria-hidden="true"></span>
 *
 *   Markup from scripts:
 *     LOS.icon("delete")                                  // decorative, 20px
 *     LOS.icon("check_circle", { size: "sm", tone: "success", filled: true })
 *     LOS.icon("arrow_back", { directional: true })       // mirrors in RTL
 *     LOS.icon("info", { label: "More information" })     // meaningful → role="img"
 *
 * The glyph is drawn by CSS from data-icon (::before { content: attr(data-icon) }),
 * so icon names never become text content: button labels, copy/paste and the
 * screen checks only see the real words. Size, fill, tone and state are classes
 * (scss/components/_icons.scss); colour is currentColor, so light / dark and
 * the colour themes need no extra rules.
 *
 * NAMES is the only list of glyphs the font serves (the request is subset with
 * icon_names=…). Add a name here when a screen needs a new icon;
 * tests/icons.test.js fails if a page uses a name that is missing.
 *
 * Plain functions, no DOM access except load() → tests load this unchanged.
 * ========================================================================== */
(function (window) {
  "use strict";

  var NAMES = [
    "account_circle", "account_tree", "add", "add_circle", "admin_panel_settings", "analytics", "apps",
    "arrow_back", "arrow_downward", "arrow_forward", "arrow_upward", "assignment", "auto_awesome", "badge",
    "bar_chart", "block", "calendar_month", "campaign", "cancel", "check", "check_circle", "chevron_left",
    "chevron_right", "close", "cloud_upload", "comment", "content_copy", "dark_mode", "delete", "description",
    "directions_car", "download", "draft", "drag_indicator", "edit", "edit_note", "error", "expand_less",
    "expand_more", "fact_check", "filter_list", "flag", "grid_view", "groups", "help", "home",
    "hub", "inbox", "info", "inventory_2", "keyboard_arrow_up", "keyboard_double_arrow_left",
    "keyboard_double_arrow_right", "landscape", "language", "layers", "lightbulb", "link", "location_on", "logout", "mail",
    "more_vert", "notifications", "open_with", "payments", "person", "person_search", "photo_camera",
    "photo_library", "policy", "precision_manufacturing", "print", "progress_activity", "radio_button_unchecked", "request_quote", "restart_alt", "save",
    "schedule", "search", "send", "settings", "shield", "space_dashboard", "sticky_note_2", "storefront", "summarize", "table_rows",
    "task_alt", "toc", "trending_down", "trending_up", "tune", "undo", "upload_file", "verified_user",
    "visibility", "visibility_off", "warning", "widgets", "zoom_in", "zoom_out"
  ];

  var SIZES = { "2xs": 1, xs: 1, sm: 1, md: 1, lg: 1, xl: 1, "2xl": 1, feature: 1, hero: 1 };
  var TONES = { primary: 1, success: 1, warning: 1, danger: 1, info: 1, muted: 1, inverse: 1 };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /** HTML for one icon. opts: size, tone, filled, directional, label, cls, disabled, active */
  function icon(name, opts) {
    opts = opts || {};
    var cls = ["los-icon"];
    if (opts.size && SIZES[opts.size]) cls.push("los-icon--" + opts.size);
    if (opts.tone && TONES[opts.tone]) cls.push("los-icon--" + opts.tone);
    if (opts.filled) cls.push("los-icon--filled");
    if (opts.directional) cls.push("los-icon--directional");
    if (opts.active) cls.push("is-active");
    if (opts.disabled) cls.push("is-disabled");
    if (opts.cls) cls.push(opts.cls);
    var a11y = opts.label
      ? ' role="img" aria-label="' + esc(opts.label) + '"'
      : ' aria-hidden="true"';
    return '<span class="' + cls.join(" ") + '" data-icon="' + esc(name) + '"' + a11y + "></span>";
  }

  /** Google Fonts URL: Rounded only, opsz 20–24, weight 300–500, fill 0–1, subset to NAMES. */
  function fontUrl() {
    var names = NAMES.slice().sort().filter(function (n, i, a) { return a.indexOf(n) === i; });
    return "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..24,300..500,0..1,0" +
      "&icon_names=" + names.join(",") + "&display=block";
  }

  /** Adds the font <link> once (called below on load in the browser). */
  function load(doc) {
    if (!doc || !doc.head || doc.getElementById("losIconFont")) return;
    var link = doc.createElement("link");
    link.id = "losIconFont";
    link.rel = "stylesheet";
    link.href = fontUrl();
    doc.head.appendChild(link);
  }

  icon.names = NAMES;
  icon.has = function (name) { return NAMES.indexOf(name) > -1; };
  icon.fontUrl = fontUrl;
  icon.load = load;

  var LOS = window.LOS = window.LOS || {};
  LOS.icon = icon;
  load(window.document);
})(window);
