/* =============================================================================
 * PAGE — Dashboard (views/dashboard.html)
 * -----------------------------------------------------------------------------
 * Mock data → info boxes + Chart.js widgets. Replace DATA[...] with an API call
 * (e.g. GET /api/dashboard?scope=team) — the render functions stay the same.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };

  /* ------------------------------------------------------------ Mock data */
  // One dataset per Team Viewer scope
  var BASE = {
    summary:  { origination: 23700000, denied: 1800000, percentDenied: 0.076, average: 500000 },
    tat:      { within: 100, beyond: 50 },
    status:   { approved: 10, rejected: 25, hold: 15, kiv: 50, "return": 60, deviate: 20, pending: 30 },
    product:  { home: 45, auto: 33, personal: 22 },
    regions:  ["east", "west", "north", "south"],
    regionSales: { home: [1, 5, 2, 7], auto: [2, 6, 3, 4], personal: [3, 2, 8, 1] },
    stages:   { disbursement: 63, sanction: 58, offering: 78, appraisal: 80, dde: 55, qde: 54 }
  };
  var SCOPES = { self: 0.3, team: 1, branch: 2.6 };
  var scope = LOS.Store.get("dashScope", "team");
  if (!SCOPES[scope]) scope = "team";

  /** Scale the counts / values for the selected scope (demo only). */
  function data() {
    var f = SCOPES[scope];
    function sc(obj) {
      var out = {};
      $.each(obj, function (k, v) { out[k] = Math.max(1, Math.round(v * f)); });
      return out;
    }
    var s = BASE.summary;
    return {
      summary: s,                          // fixed figures, scope-independent
      tat: sc(BASE.tat),
      status: sc(BASE.status),
      product: BASE.product,               // share (%), scope-independent
      regions: BASE.regions,
      regionSales: {
        home: BASE.regionSales.home.map(function (v) { return Math.round(v * f); }),
        auto: BASE.regionSales.auto.map(function (v) { return Math.round(v * f); }),
        personal: BASE.regionSales.personal.map(function (v) { return Math.round(v * f); })
      },
      stages: sc(BASE.stages)
    };
  }

  /* ------------------------------------------------------------ Info boxes */
  function renderSummary() {
    var s = data().summary;
    var lang = LOS.I18n.lang;
    var compact = new Intl.NumberFormat(lang, { notation: "compact", maximumFractionDigits: 1 });
    var pct = new Intl.NumberFormat(lang, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
    var fmt = { compact: function (v) { return compact.format(v); }, percent: function (v) { return pct.format(v); } };

    $("[data-summary]").each(function () {
      var $el = $(this);
      $el.text(fmt[$el.data("format") || "compact"](s[$el.data("summary")]));
    });
  }

  /* ---------------------------------------------------------------- Charts */
  var STATUS_COLORS = { approved: "green", rejected: "navy", hold: "cyan", kiv: "amber", "return": "blue", deviate: "sky", pending: "orange" };
  var STAGE_COLORS  = { disbursement: "red", sanction: "orange", offering: "amber", appraisal: "green", dde: "cyan", qde: "purple" };

  function keys(o) { return Object.keys(o); }
  function values(o) { return keys(o).map(function (k) { return o[k]; }); }

  var WIDGETS = {
    // Pie — share of tasks completed within / beyond TAT
    chartTask: function (ctx) {
      var d = data().tat;
      return {
        type: "pie",
        data: {
          labels: [t("chart.withinTat"), t("chart.beyondTat")],
          datasets: [{
            label: t("chart.tasks"),
            data: [d.within, d.beyond],
            backgroundColor: [ctx.color("blue"), ctx.color("amber")],
            borderColor: ctx.tokens.surface,
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: { layout: { padding: 4 } }
      };
    },

    // Bar — applications by status (one colour per status, identified by the legend)
    chartStatus: function (ctx) {
      var d = data().status;
      return {
        type: "bar",
        data: {
          labels: keys(d).map(function (k) { return t("status." + k); }),
          datasets: [{
            label: t("chart.applications"),
            data: values(d),
            backgroundColor: keys(d).map(function (k) { return ctx.color(STATUS_COLORS[k]); }),
            borderRadius: { topLeft: 4, topRight: 4 },
            borderSkipped: "start",
            maxBarThickness: 22,
            categoryPercentage: .8,
            barPercentage: .9
          }]
        },
        options: {
          scales: (function () {
            var s = LOS.charts.axes(ctx);
            s.x.ticks.display = false;
            return s;
          })()
        }
      };
    },

    // Doughnut — product share
    chartProduct: function (ctx) {
      var d = data().product;
      return {
        type: "doughnut",
        data: {
          labels: keys(d).map(function (k) { return t("loanType." + k); }),
          datasets: [{
            label: t("chart.sharePct"),
            data: values(d),
            backgroundColor: [ctx.color("blue"), ctx.color("amber"), ctx.color("gray")],
            borderColor: ctx.tokens.surface,
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: {
          cutout: "48%",
          layout: { padding: 4 },
          plugins: { tooltip: { callbacks: { label: function (c) { return " " + c.label + ": " + c.parsed + "%"; } } } }
        }
      };
    },

    // Line — product sales per region
    chartRegion: function (ctx) {
      var d = data();
      var series = [["home", "blue"], ["auto", "amber"], ["personal", "gray"]];
      return {
        type: "line",
        data: {
          labels: d.regions.map(function (r) { return t("region." + r); }),
          datasets: series.map(function (s) {
            return {
              label: t("loanType." + s[0]),
              data: d.regionSales[s[0]],
              borderColor: ctx.color(s[1]),
              backgroundColor: ctx.color(s[1]),
              borderWidth: 2,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: ctx.tokens.surface,
              pointBorderWidth: 2,
              tension: 0
            };
          })
        },
        options: {
          interaction: { mode: "index", intersect: false },
          layout: { padding: { left: 20, right: 20 } },   // room for end tick labels
          scales: LOS.charts.axes(ctx, { catGrid: true })
        }
      };
    },

    // Horizontal bar — applications sitting at each stage
    chartStage: function (ctx) {
      var d = data().stages;
      var cols = keys(d).map(function (k) { return ctx.color(STAGE_COLORS[k]); });
      return {
        type: "bar",
        data: {
          labels: keys(d).map(function (k) { return LOS.charts.wrap(t("stage." + k), 16); }),
          datasets: [{
            label: t("chart.applications"),
            data: values(d),
            backgroundColor: cols.map(function (c) { return ctx.alpha(c, .22); }),
            legendColor: cols,
            borderColor: cols,
            borderWidth: 1,
            borderRadius: 3,
            borderSkipped: false,
            maxBarThickness: 14
          }]
        },
        options: {
          indexAxis: "y",
          scales: LOS.charts.axes(ctx, { horizontal: true, catGrid: false })
        }
      };
    }
  };

  /* ---------------------------------------------------- Customize dialog */
  var HIDDEN_KEY = "dashHidden";

  function hiddenWidgets() {
    return (LOS.Store.get(HIDDEN_KEY, "") || "").split(",").filter(Boolean);
  }

  function applyVisibility() {
    var hidden = hiddenWidgets();
    $("[data-widget]").each(function () {
      $(this).prop("hidden", hidden.indexOf($(this).data("widget")) > -1);
    });
    $("#dashCustomizeList input[data-widget-toggle]").each(function () {
      $(this).prop("checked", hidden.indexOf($(this).data("widget-toggle")) === -1);
    });
  }

  function initCustomize() {
    $("#dashCustomizeList").on("change", "input[data-widget-toggle]", function () {
      var hidden = $("#dashCustomizeList input[data-widget-toggle]").filter(function () { return !this.checked; })
        .map(function () { return $(this).data("widget-toggle"); }).get();
      LOS.Store.set(HIDDEN_KEY, hidden.join(","));
      applyVisibility();
    });
    $("#dashCustomizeReset").on("click", function () {
      LOS.Store.set(HIDDEN_KEY, "");
      applyVisibility();
    });
    applyVisibility();
  }

  /* ----------------------------------------------------------- Team scope */
  function syncScopeMenu() {
    $("#dashTeamMenu [data-scope]").each(function () {
      var on = $(this).data("scope") === scope;
      $(this).toggleClass("active", on).attr("aria-current", on ? "true" : null);
    });
  }

  function initScope() {
    syncScopeMenu();
    $("#dashTeamMenu").on("click", "[data-scope]", function (e) {
      e.preventDefault();
      var next = $(this).data("scope");
      if (next === scope) return;
      scope = next;
      LOS.Store.set("dashScope", scope);
      syncScopeMenu();
      renderSummary();
      LOS.charts.refresh();
      if (LOS.toast) LOS.toast({ type: "info", message: t("dash.teamShowing") + " " + $(this).text().trim(), delay: 2500 });
    });
  }

  /* --------------------------------------------------------- Collapse */
  function initCollapse() {
    var $btn = $("#dashCollapseBtn");
    $("#dashCharts")
      .on("hide.bs.collapse", function () { $btn.find("[data-i18n]").attr("data-i18n", "dash.expand").text(t("dash.expand")); })
      .on("show.bs.collapse", function () { $btn.find("[data-i18n]").attr("data-i18n", "dash.collapse").text(t("dash.collapse")); });
  }

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    initCustomize();
    initScope();
    initCollapse();
    LOS.worklist.mount({ tabs: "#dashWorklistTabs", table: "#dashWorklistTable", tableClass: "los-table--hover los-table--compact" });
    renderSummary();
    $.each(WIDGETS, function (id, factory) { LOS.charts.create(id, factory); });
    $(document).on("los:languagechange", renderSummary);
  });

})(window.jQuery, window);
