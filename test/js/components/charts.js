/* =============================================================================
 * LOS — CHARTS (Chart.js 4 wrapper)
 * -----------------------------------------------------------------------------
 *   LOS.charts.create(canvasId, factory)   register + draw a chart
 *   LOS.charts.color(name)                 series colour for current theme
 *   LOS.charts.refresh()                   rebuild all charts
 *
 * `factory(ctx)` returns a normal Chart.js config. It is re-run whenever the
 * theme or language changes, so labels/colours always come from the current
 * state. ctx = { t, color, tokens, isRtl, lang }.
 *
 * Legend: rendered as HTML into  <div class="los-chart-legend" data-legend-for="canvasId">
 *   - one dataset  → one item per label (pie/doughnut items toggle the slice)
 *   - many datasets → one item per dataset (toggles the series)
 * A visually-hidden data table is added next to each canvas for screen readers.
 *
 * Requires: jQuery, Chart.js (UMD), app.js (LOS.I18n).
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var Chart = window.Chart;
  if (!Chart) { window.console && console.warn("[LOS.charts] Chart.js not loaded"); return; }

  /* --------------------------------------------------------- Palette */
  // Fixed series order — colour follows the entity (e.g. Home Loan is always blue).
  // Dark values are separately chosen steps, not an automatic flip.
  var PALETTE = {
    light: {
      blue:     "#0063BA",
      amber:    "#EDA83A",
      gray:     "#B4BBC6",
      green:    "#1E9E4A",
      navy:     "#0B4F71",
      cyan:     "#14ADE6",
      sky:      "#C9E3FA",
      orange:   "#F07A2A",
      red:      "#E2475A",
      purple:   "#8B5CF6"
    },
    dark: {
      blue:     "#4DA3F0",
      amber:    "#F2B33D",
      gray:     "#7D8696",
      green:    "#3FBF6A",
      navy:     "#3E86AE",
      cyan:     "#3CC4F2",
      sky:      "#A9D2F7",
      orange:   "#F58C45",
      red:      "#F06272",
      purple:   "#A78BFA"
    }
  };

  var registry = {};   // canvasId → { factory, chart }

  function theme() { return document.documentElement.getAttribute("data-bs-theme") === "dark" ? "dark" : "light"; }
  function t(key) { return LOS.I18n ? LOS.I18n.t(key) : key; }
  function isRtl() { return LOS.I18n ? LOS.I18n.isRtl() : document.documentElement.dir === "rtl"; }
  function lang() { return LOS.I18n ? LOS.I18n.lang : "en"; }
  function esc(s) { return LOS.util ? LOS.util.escapeHtml(s) : String(s); }

  function color(name) { return PALETTE[theme()][name] || name; }

  /** Translucent version of a hex colour (for pastel fills with solid borders). */
  function alpha(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }

  /** Read the runtime CSS tokens so charts match light/dark surfaces. */
  function tokens() {
    var cs = window.getComputedStyle(document.documentElement);
    function v(name, fb) { return (cs.getPropertyValue(name) || "").trim() || fb; }
    return {
      text:    v("--los-text", "#1F2937"),
      muted:   v("--los-text-muted", "#6A7181"),
      grid:    v("--los-surface-border", "#E3E8EF"),
      surface: v("--los-surface", "#FFFFFF")
    };
  }

  /* ------------------------------------------------- Global defaults */
  function applyDefaults() {
    var tk = tokens();
    Chart.defaults.font.family = '"Inter", "Noto Sans Arabic", system-ui, sans-serif';
    Chart.defaults.font.size = 11;
    Chart.defaults.color = tk.muted;
    Chart.defaults.borderColor = tk.grid;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.responsive = true;

    // HTML legends are used instead of the canvas legend
    Chart.defaults.plugins.legend.display = false;

    var tip = Chart.defaults.plugins.tooltip;
    tip.backgroundColor = theme() === "dark" ? "#0B0F15" : "#1F2937";
    tip.titleColor = "#FFFFFF";
    tip.bodyColor = "#E5E9F0";
    tip.padding = 8;
    tip.cornerRadius = 6;
    tip.boxPadding = 4;
    tip.usePointStyle = true;
    tip.titleFont = { weight: "600" };
  }

  /* ------------------------------------------------------ HTML legend */
  function renderLegend(id, chart) {
    var $box = $('[data-legend-for="' + id + '"]');
    if (!$box.length) return;

    var type = chart.config.type;
    var sets = chart.data.datasets;
    var perData = sets.length === 1;
    var sliceToggle = perData && (type === "pie" || type === "doughnut" || type === "polarArea");
    var items;

    if (perData) {
      var ds = sets[0];
      items = chart.data.labels.map(function (label, i) {
        var c = Array.isArray(ds.legendColor || ds.backgroundColor) ? (ds.legendColor || ds.backgroundColor)[i] : (ds.legendColor || ds.backgroundColor);
        return { label: [].concat(label).join(" "), color: c, on: sliceToggle ? chart.getDataVisibility(i) : true, index: i };
      });
    } else {
      items = sets.map(function (ds, i) {
        return { label: ds.label, color: ds.legendColor || ds.borderColor || ds.backgroundColor, on: chart.isDatasetVisible(i), index: i };
      });
    }

    var interactive = sliceToggle || !perData;
    $box.attr("role", "list").html(items.map(function (it) {
      return '<button type="button" role="listitem" class="los-chart-legend__item' + (it.on ? "" : " is-off") + '"' +
        ' data-index="' + it.index + '"' + (interactive ? ' aria-pressed="' + it.on + '"' : " disabled") + ">" +
        '<span class="los-chart-legend__swatch" style="background-color:' + esc(it.color) + '"></span>' +
        '<span class="los-chart-legend__label">' + esc(it.label) + "</span></button>";
    }).join(""));

    $box.off("click.losLegend").on("click.losLegend", ".los-chart-legend__item:not(:disabled)", function () {
      var i = +$(this).data("index");
      if (sliceToggle) chart.toggleDataVisibility(i);
      else chart.setDatasetVisibility(i, !chart.isDatasetVisible(i));
      chart.update();
      renderLegend(id, chart);
    });
  }

  /* -------------------------------------- Screen-reader data table */
  function renderTable(id, chart, title) {
    var $canvas = $("#" + id);
    var $wrap = $canvas.parent();
    $wrap.find(".los-chart-sr").remove();

    var sets = chart.data.datasets;
    var head = "<tr><th scope=\"col\"></th>" + sets.map(function (ds) {
      return '<th scope="col">' + esc(ds.label || title) + "</th>";
    }).join("") + "</tr>";
    var body = chart.data.labels.map(function (label, r) {
      return '<tr><th scope="row">' + esc([].concat(label).join(" ")) + "</th>" + sets.map(function (ds) {
        return "<td>" + esc(ds.data[r]) + "</td>";
      }).join("") + "</tr>";
    }).join("");

    $wrap.append('<table class="visually-hidden los-chart-sr"><caption>' + esc(title) + "</caption>" +
      "<thead>" + head + "</thead><tbody>" + body + "</tbody></table>");
    $canvas.attr({ role: "img", "aria-label": title });
  }

  /* ----------------------------------------------------------- Build */
  function build(id, animate) {
    var entry = registry[id];
    var canvas = document.getElementById(id);
    if (!entry || !canvas) return;
    if (entry.chart) entry.chart.destroy();

    var ctx = { t: t, color: color, alpha: alpha, tokens: tokens(), isRtl: isRtl(), lang: lang() };
    var cfg = entry.factory(ctx);
    cfg.options = cfg.options || {};
    cfg.options.locale = ctx.lang;
    if (!animate) cfg.options.animation = false;
    cfg.options.plugins = cfg.options.plugins || {};
    cfg.options.plugins.tooltip = $.extend({ rtl: ctx.isRtl, textDirection: ctx.isRtl ? "rtl" : "ltr" }, cfg.options.plugins.tooltip);

    // Mirroring is handled by the axis options; keep the canvas text context LTR
    // so Chart.js label measurement/alignment stays correct (Arabic still shapes fine).
    canvas.setAttribute("dir", "ltr");

    entry.chart = new Chart(canvas, cfg);
    renderLegend(id, entry.chart);

    var title = $(canvas).closest(".los-chart-card").find(".los-chart-card__title").text() || id;
    renderTable(id, entry.chart, title);
  }

  function refresh() {
    applyDefaults();
    Object.keys(registry).forEach(function (id) { build(id, false); });
  }

  /* ------------------------------------------------------------ API */
  LOS.charts = {
    palette: PALETTE,
    color: color,
    alpha: alpha,
    tokens: tokens,

    create: function (id, factory) {
      registry[id] = { factory: factory, chart: null };
      applyDefaults();
      build(id, true);
      return registry[id].chart;
    },

    get: function (id) { return registry[id] && registry[id].chart; },
    refresh: refresh,

    /**
     * Split a long axis label into lines of ~maxChars (Chart.js draws arrays as
     * multi-line labels). Side axes are capped at half the canvas width, so long
     * labels — especially translated ones — would otherwise be clipped.
     */
    wrap: function (text, maxChars) {
      var words = String(text).split(/\s+/), lines = [], line = "";
      words.forEach(function (w) {
        if (line && (line + " " + w).length > maxChars) { lines.push(line); line = w; }
        else line = line ? line + " " + w : w;
      });
      if (line) lines.push(line);
      return lines.length > 1 ? lines : lines[0] || "";
    },

    /** Common axis options (recessive grid, RTL-aware). */
    axes: function (ctx, o) {
      o = o || {};
      var horizontal = !!o.horizontal;
      var valueAxis = {
        beginAtZero: true,
        border: { display: false },
        grid: { color: ctx.tokens.grid, drawTicks: false },
        ticks: { padding: 6, maxTicksLimit: 6 },
        max: o.max,
        reverse: horizontal && ctx.isRtl
      };
      var catAxis = {
        border: { color: ctx.tokens.grid },
        grid: { display: !!o.catGrid, color: ctx.tokens.grid, drawTicks: false },
        ticks: { padding: 6, color: ctx.tokens.muted },
        reverse: !horizontal && ctx.isRtl,
        position: horizontal ? (ctx.isRtl ? "right" : "left") : undefined
      };
      if (!horizontal) valueAxis.position = ctx.isRtl ? "right" : "left";
      return horizontal ? { x: valueAxis, y: catAxis } : { x: catAxis, y: valueAxis };
    }
  };

  // Rebuild on theme / language change (labels + colours come from the factory)
  $(document).on("los:themechange los:languagechange", function () {
    if (Object.keys(registry).length) refresh();
  });

  // Chart.js measures label widths once, at draw time. If a web font (Inter /
  // Noto Sans Arabic) finishes loading afterwards, labels get clipped — redraw.
  if (document.fonts && document.fonts.addEventListener) {
    var refreshSoon = LOS.util ? LOS.util.debounce(refresh, 50) : refresh;
    document.fonts.addEventListener("loadingdone", function () {
      if (Object.keys(registry).length) refreshSoon();
    });
  }

})(window.jQuery, window, document);
