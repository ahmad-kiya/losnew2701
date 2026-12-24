/* =============================================================================
 * COMPONENT — Loan summary cards (LOS.loanSummary)
 * -----------------------------------------------------------------------------
 * Four info boxes: Loan Originated Value · Value of Loan Denied · Percentage
 * Denied · Average Loan Value, each with a demo "vs. yesterday" trend.
 * Shown on the Inbox above the applications table (moved off the Dashboard).
 *
 *   LOS.loanSummary.compute(apps, rejected)   plain function, no DOM
 *     apps      LOS_APP view models (open, disbursed and declined)
 *     rejected  rejected leads from the lead store
 *     → { origination, denied, percentDenied, average }
 *   LOS.loanSummary.render(el)                fills el from LOS_APP + LOS_LEAD
 *
 *   Assumptions (no BRD rule yet)
 *     Originated  every application not declined (open + disbursed)
 *     Denied      rejected leads + applications declined at Credit Assessment
 *                 or by the customer at Offering
 * ========================================================================== */
(function (window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};

  // Demo: no daily history in the store yet. Change vs. yesterday in % (pp for
  // Percentage Denied). Replace with the API's previous-day figures.
  var DEMO_TREND = { origination: 12.8, denied: -6.3, percentDenied: -0.8, average: 3.4 };

  var CARDS = [
    { key: "origination", label: "dash.originationValue", variant: "primary" },
    { key: "denied", label: "dash.deniedValue", variant: "danger" },
    { key: "percentDenied", label: "dash.percentDenied", variant: "warning", percent: true },
    { key: "average", label: "dash.avgLoan", variant: "success" }
  ];

  // Trend: a "trending" line arrow, shown in a small round badge (green up / red down)
  var ICON = {
    up: LOS.icon("trending_up", { size: "2xs" }),
    down: LOS.icon("trending_down", { size: "2xs" })
  };

  function sum(list, fn) { return list.reduce(function (s, x) { return s + (Number(fn(x)) || 0); }, 0); }

  function compute(apps, rejected) {
    var declined = apps.filter(function (v) { return v.closed === "declined"; });
    var originatedApps = apps.filter(function (v) { return v.closed !== "declined"; });
    var originated = sum(originatedApps, function (v) { return v.lead.amount; });
    var denied = sum(rejected, function (l) { return l.amount; }) + sum(declined, function (v) { return v.lead.amount; });
    return {
      origination: originated,
      denied: denied,
      percentDenied: originated + denied ? denied / (originated + denied) : 0,
      average: originatedApps.length ? originated / originatedApps.length : 0
    };
  }

  function render(el) {
    if (!el) return;
    var t = function (k) { return LOS.I18n.t(k); };
    var esc = LOS.util.escapeHtml;
    var lang = LOS.I18n.lang;
    var s = compute(window.LOS_APP.all(), window.LOS_LEAD.store.rejected());
    var pct = new Intl.NumberFormat(window.LOS_REGION.pack().locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
    var dec = new Intl.NumberFormat(window.LOS_REGION.pack().locale, { maximumFractionDigits: 1 });

    var currency = window.LOS_REGION.pack().currency;   // region pack
    // Big number; the percent sign (wherever the locale puts it) in small type
    function value(c) {
      if (!c.percent) return esc(window.LOS_REGION.fmt.compact(s[c.key]));   // 8.5 Cr
      return pct.formatToParts(s[c.key]).map(function (p) {
        return p.type === "percentSign" ? '<span class="dash-kpi__suffix">' + esc(p.value) + "</span>" : esc(p.value);
      }).join("");
    }
    // Tiles in a blue → green series (dash-kpi--1…4); the data is unchanged
    el.innerHTML = CARDS.map(function (c, i) {
      var v = DEMO_TREND[c.key], up = v >= 0;
      var trend = t(c.key === "percentDenied" ? "dash.trendPp" : "dash.trendPct").replace("{val}", dec.format(Math.abs(v)));
      var unit = c.percent ? t("dash.unitPercent") : currency;
      return '<div class="dash-kpi dash-kpi--' + (i + 1) + '">' +
        '<span class="dash-kpi__text">' +
          '<span class="dash-kpi__label">' + esc(t(c.label)) + "</span>" +
          '<span class="dash-kpi__trend' + (up ? "" : " is-down") + '" data-trend="' + c.key + '"><span class="dash-kpi__trend-ico">' + ICON[up ? "up" : "down"] + "</span>" +
            '<span class="visually-hidden">' + esc(t(up ? "dash.trendUp" : "dash.trendDown")) + " </span>" + esc(trend) + "</span>" +
        "</span>" +
        '<span class="dash-kpi__figure">' +
          '<span class="dash-kpi__value" data-summary="' + c.key + '">' + value(c) + "</span>" +
          (unit ? '<span class="dash-kpi__unit">' + esc(unit) + "</span>" : "") +
        "</span>" +
        "</div>";
    }).join("");
  }

  LOS.loanSummary = { compute: compute, render: render, DEMO_TREND: DEMO_TREND };
})(window);
