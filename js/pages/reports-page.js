/* =============================================================================
 * PAGE — Reports Catalogue (views/reports.html) · BRD §21.11 · SF-10
 * -----------------------------------------------------------------------------
 * One card per report, grouped by area, from LOS_REPORT.REPORTS
 * (js/pages/report-logic.js). Run opens the shared viewer
 * (report-view.html?r=<id>). Reports not built yet (scheduling, the custom
 * report builder, regulatory formats) stay visible as "Soon" cards.
 * The search box filters cards by title and description.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var R = window.LOS_REPORT;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  // Every report offers the same outputs: table exports + the chart as an image
  var FORMATS = ["pdf", "xls", "csv", "txt", "xml", "png"];

  function card(r, soon) {
    var formats = soon ? "" : '<ul class="rep-card__formats" aria-label="' + esc(t("rep.formats")) + '">' +
      FORMATS.map(function (f) { return '<li class="los-status los-status--plain">' + esc(t("rep.fmt." + f)) + "</li>"; }).join("") + "</ul>";
    var action = soon
      ? '<a href="#" class="los-btn los-btn--secondary los-btn--sm" data-los-soon>' + esc(t("rep.run")) + "</a>"
      : '<a href="report-view.html?r=' + encodeURIComponent(r.id) + '" class="los-btn los-btn--primary los-btn--sm">' + esc(t("rep.run")) + "</a>";
    return '<article class="los-panel rep-card" data-report="' + esc(r.id) + '">' +
      '<header class="los-panel__head"><h3 class="los-panel__title">' + esc(t(r.titleKey)) + "</h3>" +
        (soon ? '<span class="los-soon">' + esc(t("common.soon")) + "</span>" : "") + "</header>" +
      '<div class="los-panel__body rep-card__body"><p class="rep-card__desc">' + esc(t(r.descKey)) + "</p>" + formats + "</div>" +
      '<footer class="rep-card__foot">' + action + "</footer></article>";
  }

  function render() {
    var q = String($("#repSearch").val() || "").trim().toLowerCase();
    var shown = 0;
    var html = R.AREAS.map(function (area) {
      var list = R.REPORTS.filter(function (r) { return r.area === area; }).map(function (r) { return { r: r, soon: false }; })
        .concat(R.SOON.filter(function (r) { return r.area === area; }).map(function (r) { return { r: r, soon: true }; }))
        .filter(function (x) { return !q || (t(x.r.titleKey) + " " + t(x.r.descKey)).toLowerCase().indexOf(q) > -1; });
      shown += list.length;
      if (!list.length) return "";
      return '<section class="rep-area" aria-labelledby="repArea-' + area + '">' +
        '<h2 class="rep-area__title" id="repArea-' + area + '">' + esc(t("rep.area." + area)) + "</h2>" +
        '<div class="rep-grid rep-grid--cards">' + list.map(function (x) { return card(x.r, x.soon); }).join("") + "</div></section>";
    }).join("");
    $("#repCatalogue").html(html);
    $("#repNoMatch").prop("hidden", shown > 0);
  }

  $(function () {
    render();
    $("#repSearch").on("input", LOS.util.debounce(render, 120));
    $(document).on("los:languagechange", render);
  });
})(window.jQuery, window);
