/* =============================================================================
 * LOS — AG CHARTS (AG Charts Community 11 wrapper)
 * -----------------------------------------------------------------------------
 *   LOS.agCharts.create(id, factory)   register + draw a chart in <div id>
 *   LOS.agCharts.refresh([id])         redraw one chart, or all charts (new data, theme, language)
 *   LOS.agCharts.get(id)               the AgChartInstance
 *   LOS.agCharts.axes(ctx, o)          common axes: category + value, RTL-aware
 *   LOS.agCharts.rings(ctx, o)         concentric progress rings (radial bars), RTL-aware
 *
 * `factory(ctx)` is re-run on every redraw, so labels / colours / figures always
 * come from the current state. ctx = { t, color, tokens, isRtl, lang, font }.
 * It returns:
 *   {
 *     data:    [{ id, label, value, color, legendValue }, …]   rows
 *     values:  [{ key, name, color }, …]       value columns (one per series)
 *     slices:  true                            doughnut: one legend item per row
 *     rings:   true                            options come from LOS.agCharts.rings()
 *     options: { … }                           AG Charts options (series, axes, …);
 *                                              data, theme and container are set here
 *   }
 *
 * Legend: rendered as HTML into <div class="los-chart-legend" data-legend-for="id">
 *   (same markup as charts.js). An item toggles its slice / series.
 * A visually-hidden data table is added next to each chart for screen readers.
 * Community has no chart animation (Enterprise only).
 *
 * Requires: jQuery, AG Charts Community (UMD), app.js (LOS.I18n), charts.js
 * (palette and tokens only; Chart.js itself is not needed).
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var AgCharts = window.agCharts && window.agCharts.AgCharts;
  if (!AgCharts) { window.console && console.warn("[LOS.agCharts] AG Charts not loaded"); return; }

  var registry = {};   // id → { factory, chart, hidden: { itemId: true } }

  function t(key) { return LOS.I18n.t(key); }
  function esc(s) { return LOS.util.escapeHtml(s); }

  function context() {
    var root = window.getComputedStyle(document.documentElement);
    return {
      t: t,
      color: LOS.charts.color,
      tokens: LOS.charts.tokens(),
      isRtl: LOS.I18n.isRtl(),
      lang: LOS.I18n.lang,
      font: {
        // Same font as the page body, so it follows the colour theme (skin)
        family: window.getComputedStyle(document.body).fontFamily,
        // 11px at the default size; scales with Preferences → Font size (root rem)
        size: Math.round(11 * (parseFloat(root.fontSize) || 16) / 16 * 10) / 10
      }
    };
  }

  function theme(ctx) {
    var dark = document.documentElement.getAttribute("data-bs-theme") === "dark";
    return {
      baseTheme: dark ? "ag-default-dark" : "ag-default",
      params: {
        fontFamily: ctx.font.family,
        fontSize: ctx.font.size,
        textColor: ctx.tokens.text,
        subtleTextColor: ctx.tokens.muted,
        axisColor: ctx.tokens.grid,
        gridLineColor: ctx.tokens.grid,
        // Tooltip: dark in both modes, like the rest of the app
        chromeBackgroundColor: dark ? "#0B0F15" : "#1F2937",
        chromeTextColor: "#FFFFFF",
        chromeSubtleTextColor: "#E5E9F0"
      }
    };
  }

  /** Legend items: one per row (doughnut) or one per series */
  function legendItems(def) {
    return def.slices
      ? def.data.map(function (r) { return { id: r.id, label: r.label, value: r.legendValue, color: r.color }; })
      : def.values.map(function (v) { return { id: v.key, label: v.name, color: v.color }; });
  }

  /* ------------------------------------------------------ HTML legend */
  function renderLegend(id, def) {
    var $box = $('[data-legend-for="' + id + '"]');
    if (!$box.length) return;
    var entry = registry[id];

    $box.attr("role", "list").html(legendItems(def).map(function (it) {
      var on = !entry.hidden[it.id];
      return '<span role="listitem"><button type="button" class="los-chart-legend__item' + (on ? "" : " is-off") + '"' +
        ' data-item="' + esc(it.id) + '" aria-pressed="' + on + '">' +
        '<span class="los-chart-legend__swatch" style="background-color:' + esc(it.color) + '"></span>' +
        '<span class="los-chart-legend__label">' + esc(it.label) + "</span>" +
        (it.value != null ? ' <span class="los-chart-legend__value">' + esc(it.value) + "</span>" : "") + "</button></span>";
    }).join(""));

    $box.off("click.losLegend").on("click.losLegend", ".los-chart-legend__item", function () {
      var item = String($(this).attr("data-item"));
      entry.hidden[item] = !entry.hidden[item];
      draw(id);
      // The legend was rebuilt: keep the focus on the same item
      $box.find(".los-chart-legend__item").filter(function () { return $(this).attr("data-item") === item; }).trigger("focus");
    });
  }

  /* -------------------------------------- Screen-reader data table */
  function renderTable(id, def) {
    var $el = $("#" + id), $wrap = $el.parent();
    var title = $el.closest(".los-chart-card").find(".los-chart-card__title").text() || id;
    $wrap.find(".los-chart-sr").remove();
    $wrap.append('<div class="visually-hidden los-chart-sr"><table><caption>' + esc(title) + "</caption>" +
      '<thead><tr><th scope="col"></th>' + def.values.map(function (v) { return '<th scope="col">' + esc(v.name) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + def.data.map(function (r) {
        return '<tr><th scope="row">' + esc(r.label) + "</th>" +
          def.values.map(function (v) { return "<td>" + esc(r[v.key]) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>");
    $el.attr({ role: "img", "aria-label": title });
  }

  /* ------------------------------------------------------------ Draw */
  function draw(id) {
    var entry = registry[id], el = document.getElementById(id);
    if (!entry || !el) return;
    var ctx = context(), def = entry.factory(ctx), hidden = entry.hidden;
    var shown = def.slices ? def.data.filter(function (r) { return !hidden[r.id]; }) : def.data;
    var empty = { text: t("dt.noData") };

    var options = $.extend({
      container: el,
      data: shown,
      theme: theme(ctx),
      minWidth: 0,                       // the card sets the size (defaults are 300)
      minHeight: 0,
      background: { visible: false },
      legend: { enabled: false },        // HTML legend instead
      keyboard: { enabled: false },      // the legend and the hidden table serve keyboard / screen reader
      touch: { dragAction: "none" },     // a finger drag over a chart scrolls the page
      overlays: { noData: empty, noVisibleSeries: empty }
    }, def.options);

    if (def.slices) {
      // Half ring (gauge): an unseen slice as large as all the others fills the
      // lower half; the page gives the chart twice its height and clips that half
      if (def.half) {
        var sum = shown.reduce(function (a, r) { return a + r.value; }, 0);
        if (!sum) {                        // nothing to show: an empty grey track
          sum = 1;
          shown = [{ id: "_track", label: "", value: 1, color: ctx.tokens.grid }];
          options.tooltip = { enabled: false };
        }
        options.data = shown = shown.concat({ id: "_rest", label: "", value: sum, color: "transparent" });
        options.series[0].rotation = -90;
      }
      options.series[0].fills = shown.map(function (r) { return r.color; });
    } else if (!def.rings) {
      options.series.forEach(function (s, i) { s.visible = !hidden[def.values[i].key]; });
    }

    // AG Charts keeps the old itemStyler results on an update (bars in the wrong
    // colour after new data), so those charts are drawn afresh
    if (entry.chart && options.series.some(function (s) { return !!s.itemStyler; })) {
      entry.chart.destroy();
      entry.chart = null;
    }
    if (entry.chart) entry.chart.update(options);
    else {
      // Mirroring is done by the axis options; the canvas text context stays LTR
      // so labels are measured and aligned correctly (Arabic still shapes fine).
      el.setAttribute("dir", "ltr");
      entry.chart = AgCharts.create(options);
    }
    renderLegend(id, def);
    renderTable(id, def);
  }

  /** One chart (id), or all of them (also used as an event handler) */
  function refresh(id) {
    if (typeof id === "string") draw(id); else Object.keys(registry).forEach(draw);
  }

  /** Whole-number tick step giving at most 5 steps: 4 → 1, 12 → 5, 70 → 20 */
  function intStep(max) {
    var raw = Math.max(1, max / 5), pow = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 5, 10].map(function (m) { return m * pow; }).filter(function (s) { return s >= raw; })[0];
  }

  /* ------------------------------------------------------------- API */
  LOS.agCharts = {
    create: function (id, factory) {
      registry[id] = { factory: factory, chart: null, hidden: {} };
      draw(id);
      return registry[id].chart;
    },

    get: function (id) { return registry[id] && registry[id].chart; },
    refresh: refresh,
    intStep: intStep,

    /**
     * Radial bars: one ring per item, the first one outermost. Built from
     * doughnut series, as the radial-bar type is Enterprise only.
     *   o.items     [{ share: 0…1 of the sweep, color, label, rows: [{ label, value }] }]
     *               (label + rows = tooltip)
     *   o.sweep     degrees of a full ring (270, 180)
     *   o.start     start angle, 0 = 12 o'clock, clockwise; mirrored in RTL
     *   o.inner     radius of the hole, 0…1
     *   o.outer     outer radius of the first ring, 0…1 (default 1)
     *   o.gap       space between rings, as a share of the radius
     *   o.track     colour of the unfilled part (default: none)
     *   o.round     rounded ends
     *   o.gradient  [from, to] colours along the sweep, instead of item.color
     *   o.edge      colour of a thin line around the rings (default: none)
     */
    rings: function (ctx, o) {
      var n = o.items.length, outer = o.outer || 1, none = "transparent";
      var thick = (outer - o.inner - o.gap * (n - 1)) / n, full = o.sweep / 360;
      var rotation = ctx.isRtl ? -o.start - o.sweep : o.start;   // RTL: same arc, mirrored

      // Colours follow the angle, so every ring has the same shade at the same place
      var sweepFill = o.gradient && {
        type: "gradient", gradient: "conic", bounds: "series", rotation: rotation,
        reverse: false,                    // doughnuts reverse the stops by default
        colorStops: ctx.isRtl
          ? [{ color: o.gradient[1], stop: 0 }, { color: o.gradient[0], stop: full }]
          : [{ color: o.gradient[0], stop: 0 }, { color: o.gradient[1], stop: full }]
      };

      function ring(r1, r0, share, fill, tip) {
        var parts = [{ v: share * full, fill: fill }, { v: (1 - share) * full, fill: none }];
        if (ctx.isRtl) parts.reverse();
        parts = parts.concat({ v: 1 - full, fill: none }).filter(function (p) { return p.v > 0; });
        return {
          type: "donut", data: parts, angleKey: "v", rotation: rotation,
          outerRadiusRatio: r1, innerRadiusRatio: r0,
          fills: parts.map(function (p) { return p.fill; }), strokeWidth: 0, sectorSpacing: 0,
          cornerRadius: o.round ? 50 : 0,
          highlightStyle: { item: { fill: none, fillOpacity: 0, strokeWidth: 0 } },
          tooltip: tip ? { renderer: function () { return tip; } } : { enabled: false }
        };
      }

      var series = o.edge ? [ring(1, 0.994, 1, o.edge)] : [];
      o.items.forEach(function (it, i) {
        var r1 = outer - i * (thick + o.gap), r0 = r1 - thick;
        if (o.track) series.push(ring(r1, r0, 1, o.track));
        series.push(ring(r1, r0, Math.min(1, it.share), sweepFill || it.color, { heading: it.label, data: it.rows }));
      });
      return { padding: { top: 0, right: 0, bottom: 0, left: 0 }, series: series };
    },

    /**
     * Category axis (bottom) + value axis (start side) for counts.
     *   o.max      highest value in the data (whole-number ticks)
     *   o.hideValues   no value axis and no grid (values are drawn on the bars)
     *   o.category  extra options for the category axis
     */
    axes: function (ctx, o) {
      var fmt = { format: function (v) { return window.LOS_REGION.fmt.number(v); } };   // region-pack grouping (OQ-126)
      return [
        $.extend({
          type: "category", position: "bottom", reverse: ctx.isRtl,
          line: { stroke: ctx.tokens.grid }, tick: { enabled: false },
          label: { color: ctx.tokens.muted, spacing: 6 }
        }, o.category),
        {
          type: "number", position: ctx.isRtl ? "right" : "left", min: 0,
          max: o.hideValues ? Math.max(1, o.max) * 1.15 : undefined,   // room for the value above the bar
          nice: !o.hideValues,
          interval: { step: intStep(o.max) },
          line: { enabled: false }, tick: { enabled: false },
          gridLine: { enabled: !o.hideValues },
          label: { enabled: !o.hideValues, color: ctx.tokens.muted, spacing: 6, formatter: function (p) { return fmt.format(p.value); } }
        }
      ];
    }
  };

  // Redraw on theme / language change (labels + colours come from the factory)
  $(document).on("los:themechange los:languagechange", refresh);

  // Font size / spacing / colour theme changed (los:themechange covers light / dark)
  $(document).on("los:prefschange", function (e, now, prev) {
    if (prev && (now.font !== prev.font || now.density !== prev.density || now.skin !== prev.skin)) refresh();
  });

  // Label widths are measured when drawn: redraw once a web font has loaded
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener("loadingdone", LOS.util.debounce(refresh, 50));
  }

})(window.jQuery, window, document);
