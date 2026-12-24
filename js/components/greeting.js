/* =============================================================================
 * LOS — TITLE ROW (Dashboard greeting; page name on every inside page)
 * -----------------------------------------------------------------------------
 *   LOS.greeting.init()          start the clock (Dashboard; inside pages start it here)
 *   LOS.greeting.briefing(apps)  the AI briefing sentence over the open
 *                                applications (Dashboard's AI Insights card)
 *
 * Dashboard: hand-written <section class="dash-greeting"> with #dashGreeting,
 * #dashGreetingDate and the Quick launch nav. "Good morning, Sara" + "Thursday,
 * 10 December 2026, 09:41" in the current language; first name from the
 * session; refreshed every minute and on a language change.
 * Inside pages: <section class="dash-greeting" data-los-greeting></section> is
 * filled here with the page name (vertically centred) and Quick launch. The
 * breadcrumb, with its Back chevron, stays in the page card's header. The clock keeps the day,
 * date and time under the user name in the header (shell.js) up to date. The page name is the page's
 * own <h1>, moved into the row, so the page keeps one heading and page scripts
 * that write to it (stage, report, application no.) still work. When the <h1>
 * is a record's name, data-page-name="<locale key>" gives the page name instead.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  function t(k) { return LOS.I18n.t(k); }

  function greetingKey(hour) {
    return hour < 12 ? "dash.greetMorning" : hour < 17 ? "dash.greetAfternoon" : "dash.greetEvening";
  }

  // Signed-in user without lead-data.js (master pages): same session record
  function userName() {
    if (window.LOS_LEAD) return window.LOS_LEAD.currentUser();
    try { return (JSON.parse(window.sessionStorage.getItem("los.session") || "null") || {}).name || ""; }
    catch (e) { return ""; }
  }

  function render() {
    var now = new Date();
    var first = String(userName()).split(" ")[0];
    $("#dashGreeting").text(t(greetingKey(now.getHours())).replace("{name}", first));
    $("#dashGreetingDate, [data-los-now]").attr("datetime", now.toISOString()).text(window.LOS_NOW_TEXT(LOS.I18n.lang, now));
  }

  // Demo stand-in for an AI summary: a rule over the open applications
  function briefing(apps) {
    var tat = apps.filter(function (v) { return v.beyondTat; }).length;
    var ret = apps.filter(function (v) { return !!v.timeline.returned; }).length;
    var key = tat && ret ? "dash.aiBriefBoth" : tat ? "dash.aiBriefTat" : ret ? "dash.aiBriefReturn" : "dash.aiBriefClear";
    return t(key).replace("{tat}", tat).replace("{ret}", ret);
  }

  /* -------------------------------------------- Inside-page placeholder */
  function esc(s) { return LOS.util ? LOS.util.escapeHtml(s) : String(s); }
  // Quick launch as on the Dashboard: the shortcuts shown in the row from 576px
  // (.dash-quick); on phones one Quick launch button (.dash-mbar, Home is in the
  // top header bar, js/shell.js) that opens a menu with the same
  // shortcuts (Letters / Documents not built yet). Icon only: the
  // name is the tooltip and the aria-label. Links not built yet look the same
  // and show the "coming soon" message on click (data-los-soon)
  var QUICK = [
    { href: "inbox.html", key: "nav.sales.inbox", icon: "inbox" },
    { href: "customer-360.html", key: "nav.misc.customer360", icon: "account_circle" },
    { href: "reports.html", key: "nav.reports", icon: "analytics" },
    { soon: true, key: "dash.quickLetters", icon: "mail" },
    { soon: true, key: "header.documents", icon: "description" }
  ];

  function build(el) {
    var quick = QUICK.map(function (q) {
      return '<a class="dash-quick__item" href="' + (q.soon ? "#" : q.href) + '"' + (q.soon ? " data-los-soon" : "") +
        ' data-bs-toggle="tooltip" data-i18n-attr="data-bs-title:' + q.key + ";aria-label:" + q.key + '" data-bs-title="' + esc(t(q.key)) + '" aria-label="' + esc(t(q.key)) + '">' +
        '<span class="dash-quick__icon">' + LOS.icon(q.icon) + "</span></a>";
    }).join("");
    $(el).html(
      '<div class="dash-greeting__text"></div>' +
      // Tablets and up: the shortcuts shown in the row; phones: the menu button below
      '<nav class="dash-quick" data-i18n-attr="aria-label:dash.quick" aria-label="' + esc(t("dash.quick")) + '">' + quick + "</nav>" +
      '<div class="dash-mbar dash-mbar--page">' +
        '<div class="dropdown">' +
          '<button type="button" class="dash-mbar__btn" data-bs-toggle="dropdown" aria-expanded="false" data-i18n-attr="aria-label:dash.quick" aria-label="' + esc(t("dash.quick")) + '">' +
            LOS.icon("apps") + "</button>" +
          '<div class="dropdown-menu dropdown-menu-end dash-mbar__menu">' +
            '<p class="dash-mbar__title" data-i18n="dash.quick">' + esc(t("dash.quick")) + "</p>" +
            '<nav class="dash-mbar__quick" data-i18n-attr="aria-label:dash.quick" aria-label="' + esc(t("dash.quick")) + '">' + quick + "</nav>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
    // ui.js has already run by now; it still rebuilds these on a language change
    if (window.bootstrap) $(el).find('[data-bs-toggle="tooltip"]').each(function () { window.bootstrap.Tooltip.getOrCreateInstance(this); });
    var key = el.getAttribute("data-page-name");
    var $name = key ? $('<p data-i18n="' + key + '"></p>').text(t(key)) : $("#appContent h1").first();
    $name.removeClass("visually-hidden page-header__title").addClass("dash-greeting__title")
      .appendTo($(el).find(".dash-greeting__text"));
  }

  // Clock + language refresh, once per page
  var started = false;
  function start() {
    if (started) return;
    started = true;
    render();
    window.setInterval(render, 60000);
    $(document).on("los:languagechange", render);
  }

  function init() { start(); }

  LOS.greeting = { init: init, briefing: briefing };

  $(function () {
    $("[data-los-greeting]").each(function () { build(this); start(); });
  });
})(window.jQuery, window);
