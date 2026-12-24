/* =============================================================================
 * PAGE — Dashboard (views/dashboard.html, and views/dashboard.html: the same
 * sections in the one-screen split layout, <div id="dashBlocks" data-layout="split">)
 * -----------------------------------------------------------------------------
 * Every figure is calculated from the lead store (js/pages/lead-data.js) and
 * the application view model (js/pages/app-data.js), so the dashboard always
 * agrees with the Inbox, Lead List and Rejected Lead List — including leads
 * saved, converted or rejected during the demo. Replace data() with an API
 * call (e.g. GET /api/dashboard?scope=team); the render functions stay the same.
 *
 *   Sections (SF-62 order, per user): Work Queue tiles · Application Analytics · AI Daily
 *   Briefing · Today's
 *   Insights · Key Alerts · Company Broadcast. The loan summary cards moved
 *   to the Inbox (js/components/loan-summary.js). The worklist grid is off the
 *   dashboard for now; it returns as a user preference.
 *
 *   Demo content (no source in the store yet): the "vs. yesterday" trends
 *   (DEMO_TREND), the agenda, the broadcasts and the system alerts. Counts
 *   in the insights and alerts come from data().
 *
 *   Team Viewer scope
 *     self    applications allocated to / converted by me; leads I created
 *     team    every application and lead (the demo has one team)
 *     branch  every application and lead (the demo has one branch view)
 *
 *   Assumptions (no BRD rule yet)
 *     Approved   past Credit Assessment (Offering or later)
 *     Return     sent back from a later stage
 *     Rejected / Value of Loan Denied   rejected leads + applications declined at
 *                                       Credit Assessment or by the customer at Offering
 *     Region     branch → zone (Northern / Western / Southern / Eastern)
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };

  // Split layout: everything on one screen from 1200px (scss/pages/_dashboard-split.scss)
  var SPLIT = !!document.querySelector("#dashBlocks[data-layout='split']");

  /* --------------------------------------------------------- Data (store) */
  var REGIONS = ["west", "south", "northEast"];
  // Branch Master code → division
  var DIVISION = { "1": "west", "2": "west", "3": "west", "6": "west", "4": "south", "7": "south", "8": "northEast", "5": "northEast" };

  var SCOPES = { self: 1, team: 1, branch: 1 };
  var scope = LOS.Store.get("dashScope", "team");
  if (!SCOPES[scope]) scope = "team";

  function me() { return LD.currentUser(); }
  function appInScope(v) { return scope !== "self" || v.allocatedTo === me() || v.officer === me(); }
  function leadInScope(l) { return scope !== "self" || l.createdBy === me(); }

  // Period of each chart (split layout): daily / weekly / monthly / yearly, the
  // last 24 hours / 7 / 30 / 365 days. Yearly on every page load.
  var period = {};
  if (SPLIT) ["chartTask", "chartStatus", "chartProduct", "chartRegion"].forEach(function (id) { period[id] = "yearly"; });

  /**
   * Every figure of the page. `per` (charts only) keeps what happened in that
   * period: stages that ran in it, applications that moved or closed in it,
   * leads created and leads rejected in it.
   */
  function data(per) {
    var now = Date.now(), inPer = function (when) { return LOS.dashLayout.inPeriod(when, per, now); };
    var allApps = A.all().filter(appInScope);
    var everyApp = allApps.filter(function (v) { return inPer(v.closedOn || v.timeline.current.start); });
    var declined = everyApp.filter(function (v) { return v.closed === "declined"; });
    var apps = everyApp.filter(function (v) { return v.closed !== "declined"; });   // originated (open + disbursed)
    var open = apps.filter(function (v) { return v.open; });                       // still in the workflow
    var active = LD.store.active().filter(leadInScope).filter(function (l) { return inPer(l.createdOn); });
    var rejected = LD.store.rejected().filter(leadInScope).filter(function (l) { return inPer(l.rejectedOn); });

    // Task completion: every stage an application has been through (or is in)
    var tat = { within: 0, beyond: 0 };
    allApps.filter(function (v) { return v.closed !== "declined"; }).forEach(function (v) {
      v.timeline.rows.forEach(function (r) { if (r.start && inPer(r.end || now)) tat[r.beyond ? "beyond" : "within"]++; });
    });

    var returned = open.filter(function (v) { return !!v.timeline.returned; });
    var approved = apps.filter(function (v) { return !v.timeline.returned && (v.stageIndex > 2 || v.closed === "disbursed"); });

    // Applications per sub product (share %)
    var bySub = {};
    apps.forEach(function (v) { bySub[v.subProductName] = (bySub[v.subProductName] || 0) + 1; });

    // Applications + active leads per division and product
    var region = {};
    LD.PRODUCTS.forEach(function (p) { region[p.code] = REGIONS.map(function () { return 0; }); });
    apps.map(function (v) { return v.lead; }).concat(active).forEach(function (l) {
      var i = REGIONS.indexOf(DIVISION[l.branch]);
      if (i > -1 && region[l.product]) region[l.product][i]++;
    });

    // Application Analytics stat tiles: SLA state of each open application (A.slaState)
    var breached = open.filter(function (v) { return A.slaState(v) === "breached"; });
    var atRisk = open.filter(function (v) { return A.slaState(v) === "atRisk"; });
    var riskBranches = {};
    atRisk.forEach(function (v) { riskBranches[v.lead.branch] = 1; });

    return {
      apps: open,
      stats: {
        assigned: open.length,
        newCases: open.filter(function (v) { return !v.timeline.returned && v.stageIndex === 0; }).length,
        critical: breached.length,
        atRisk: atRisk.length,
        riskBranches: keys(riskBranches).length,
        withinSla: open.length ? 1 - breached.length / open.length : 1
      },
      // Today's Insights / Key Alerts counters (open applications in scope)
      insights: {
        "new": open.filter(function (v) { return !v.timeline.returned && v.stageIndex === 0; }).length,
        returned: returned.length,
        escalated: open.filter(function (v) { return v.beyondTat; }).length
      },
      tat: tat,
      status: {
        approved: approved.length,
        pending: open.filter(function (v) { return !v.timeline.returned && v.stageIndex <= 2; }).length,
        "return": returned.length,
        rejected: rejected.length + declined.length
      },
      product: bySub,
      region: region
    };
  }

  /* ------------------------------------------------------------- Helpers */
  function esc(s) { return LOS.util ? LOS.util.escapeHtml(s) : String(s); }
  // Dashboard icon ids → Material Symbols (SF-133; js/icons.js)
  var ICONS = {
    up: "arrow_upward", down: "arrow_downward", chev: "chevron_right", arrow: "arrow_forward", users: "groups",
    clock: "schedule", cal: "calendar_month", inbox: "inbox", "return": "undo", warn: "warning", info: "info",
    chart: "bar_chart", flag: "flag", "users-b": "groups", "flag-b": "flag", "clock-b": "schedule",
    "shield-b": "shield", sparkle: "auto_awesome", bulb: "lightbulb", shield: "shield", doc: "description",
    "search-user": "person_search", check: "check_circle", tasks: "assignment", home: "home",
    land: "landscape", car: "directions_car", equip: "precision_manufacturing", user: "person",
    shop: "storefront", layers: "layers", megaphone: "campaign", bell: "notifications"
  };
  function icon(id, cls) { return window.LOS.icon(ICONS[id] || id, { cls: cls }); }
  // Numbers, percents, times and dates in the region-pack format (OQ-126)
  var RF = window.LOS_REGION.fmt;
  function num(v) { return RF.number(v); }
  function pct(share, digits) { return RF.percent(share, digits); }
  function timeAt(h, m) {
    var d = new Date();
    d.setHours(h, m, 0, 0);
    return RF.time(d);
  }

  /**
   * Whole-number shares (%) of a list of counts. Plain function, no DOM.
   *   shares([2, 1, 1]) → [50, 25, 25]   ·   shares([0, 0]) → [0, 0]
   */
  function shares(counts) {
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    return counts.map(function (n) { return total ? Math.round(n / total * 100) : 0; });
  }

  /* ------------------------------------------------------- Trend line */
  // Demo: no daily history in the store yet. Change vs. yesterday in %.
  // Replace with the API's previous-day figures.
  var DEMO_TREND = {
    "new": 12, returned: 2, escalated: 11,
    withinSla: 2.1          // vs. last week (dash.vsLastWeek)
  };

  // short: just the % on screen (Insights counters, to keep them one line);
  // the full "… vs. yesterday" text stays for screen readers and the tooltip
  function trendHtml(key, short) {
    var v = DEMO_TREND[key], up = v >= 0;
    var val = RF.number(Math.round(Math.abs(v) * 10) / 10);
    var text = t(key === "percentDenied" ? "dash.trendPp" : "dash.trendPct").replace("{val}", val);
    var dir = '<span class="visually-hidden">' + esc(t(up ? "dash.trendUp" : "dash.trendDown")) + " </span>";
    if (short) return icon(up ? "up" : "down") + dir + '<span aria-hidden="true">' + esc(pct(Math.abs(v) / 100, 1)) + '</span><span class="visually-hidden">' + esc(text) + "</span>";
    return icon(up ? "up" : "down") + dir + esc(text);
  }
  function trendText(key) {
    var v = DEMO_TREND[key];
    return t(key === "percentDenied" ? "dash.trendPp" : "dash.trendPct")
      .replace("{val}", RF.number(Math.round(Math.abs(v) * 10) / 10));
  }

  /* ------------------------------------------- Application Analytics tiles */
  function renderStats(d) {
    var s = (d || data()).stats;
    var pctFmt = { format: function (x) { return RF.percent(x, 1); } };
    var up = function (text) { return '<span class="dash-trend">' + icon("up") + esc(text) + "</span>"; };

    $("[data-stat='assigned']").text(num(s.assigned));
    $("[data-stat='critical']").text(num(s.critical));
    $("[data-stat='atRisk']").text(num(s.atRisk));
    $("[data-stat='withinSla']").text(pctFmt.format(s.withinSla));

    $("[data-stat-meta='assigned']").html(s.newCases
      ? up(t("dash.stat.newSince").replace("{n}", num(s.newCases)))
      : esc(t("dash.stat.noNew")));
    $("[data-stat-meta='atRisk']").text(!s.atRisk ? t("dash.stat.noneAtRisk")
      : s.riskBranches === 1 ? t("dash.stat.oneBranch")
      : t("dash.stat.branches").replace("{n}", num(s.riskBranches)));
    // Arrow + % on the first line, "vs. last week" on the second
    $("[data-stat-meta='withinSla']").html(up(pct(DEMO_TREND.withinSla / 100, 1)) +
      '<span class="dash-stat__meta-sub">' + esc(t("dash.vsLastWeek")) + "</span>");
  }

  /* ---------------------------------------------------------------- Charts */
  var STATUS_COLORS = { approved: "green", pending: "amber", "return": "blue", rejected: "red" };
  var PRODUCT_COLORS = ["blue", "amber", "gray", "cyan", "navy", "green", "sky", "orange", "purple", "red"];
  var REGION_COLORS = ["blue", "amber", "gray"];

  function keys(o) { return Object.keys(o); }
  function values(o) { return keys(o).map(function (k) { return o[k]; }); }

  /** Doughnut options (js/components/ag-charts.js); `tip(row)` → tooltip value text */
  function donut(ctx, innerRatio, tip) {
    return {
      padding: { top: 4, right: 4, bottom: 4, left: 4 },
      series: [{
        type: "donut",
        angleKey: "value",
        innerRadiusRatio: innerRatio,
        strokes: [ctx.tokens.surface],
        strokeWidth: 2,
        sectorSpacing: 0,
        tooltip: { renderer: function (p) { return { data: [{ label: p.datum.label, value: tip(p.datum) }] }; } }
      }]
    };
  }

  // Factories for LOS.agCharts (AG Charts Community)
  var WIDGETS = {
    // Doughnut — stages completed (or running) within / beyond their TAT; share in the hole
    chartTask: function (ctx) {
      var d = data(period.chartTask).tat, total = d.within + d.beyond;
      var within = total ? d.within / total : 0;
      $("#dashTaskPct").text(pct(within));
      return {
        slices: true,
        data: [
          { id: "within", label: t("chart.withinTat"), value: d.within, color: ctx.color("blue"), legendValue: pct(within) },
          { id: "beyond", label: t("chart.beyondTat"), value: d.beyond, color: ctx.color("amber"), legendValue: pct(total ? 1 - within : 0) }
        ],
        values: [{ key: "value", name: t("chart.tasks") }],
        options: donut(ctx, 0.7, function (r) { return num(r.value); })
      };
    },

    // Bar — applications by status, value above each bar (no value axis)
    chartStatus: function (ctx) {
      var d = data(period.chartStatus).status;
      return {
        data: keys(d).map(function (k) { return { id: k, label: t("status." + k), value: d[k], color: ctx.color(STATUS_COLORS[k]) }; }),
        values: [{ key: "value", name: t("chart.applications") }],
        options: {
          padding: { top: 4, right: 4, bottom: 4, left: 4 },
          series: [{
            type: "bar", xKey: "label", yKey: "value", yName: t("chart.applications"),
            cornerRadius: 4,
            itemStyler: function (p) { return { fill: p.datum.color }; },
            label: { enabled: true, placement: "outside-end", fontWeight: 600, color: ctx.tokens.text, formatter: function (p) { return num(p.value); } },
            tooltip: { renderer: function (p) { return { heading: p.datum.label, data: [{ label: t("chart.applications"), value: num(p.datum.value) }] }; } }
          }],
          axes: LOS.agCharts.axes(ctx, {
            hideValues: true, max: Math.max.apply(null, values(d)),
            category: { paddingInner: 0.55, paddingOuter: 0.3 }
          })
        }
      };
    },

    // Doughnut — share of applications per sub product (%), share in the legend
    chartProduct: function (ctx) {
      var d = data(period.chartProduct).product, names = keys(d);      // Sub Product Master names (English, like the other masters)
      var share = shares(names.map(function (k) { return d[k]; }));
      return {
        slices: true,
        data: names.map(function (k, i) {
          return { id: k, label: k, value: share[i], color: ctx.color(PRODUCT_COLORS[i % PRODUCT_COLORS.length]), legendValue: pct(share[i] / 100) };
        }),
        values: [{ key: "value", name: t("chart.sharePct") }],
        options: donut(ctx, 0.55, function (r) { return r.legendValue; })
      };
    },

    // Line — applications + active leads per division, one line per product
    chartRegion: function (ctx) {
      var d = data(period.chartRegion).region;
      var max = Math.max.apply(null, LD.PRODUCTS.map(function (p) { return Math.max.apply(null, d[p.code]); }));
      var products = LD.PRODUCTS.map(function (p, i) {
        return { key: p.code, name: p.name, color: ctx.color(REGION_COLORS[i % REGION_COLORS.length]) };
      });
      return {
        data: REGIONS.map(function (r, i) {
          var row = { id: r, label: t("region." + r) };
          products.forEach(function (p) { row[p.key] = d[p.key][i]; });
          return row;
        }),
        values: products,
        options: {
          padding: { top: 8, right: 8, bottom: 4, left: 8 },
          tooltip: { mode: "shared" },
          series: products.map(function (p) {
            return {
              type: "line", xKey: "label", yKey: p.key, yName: p.name,
              stroke: p.color, strokeWidth: 2,
              marker: { size: 8, fill: ctx.tokens.surface, stroke: p.color, strokeWidth: 2 },
              tooltip: { renderer: function (q) { return { heading: q.datum.label, data: [{ label: p.name, value: num(q.datum[p.key]) }] }; } }
            };
          }),
          axes: LOS.agCharts.axes(ctx, { max: max })
        }
      };
    }
  };

  /* ------------------------------------ Split layout: gauge and bar list */
  // Same figures as chartTask / chartProduct above, drawn another way
  // (views/dashboard.html). Product → [icon, tone] by words in its name.
  var PRODUCT_ICONS = [
    [/home|housing|mortgage/i, "home", "primary"], [/land|property/i, "land", "success"],
    [/vehicle|auto|car\b/i, "car", "primary"], [/equipment|machinery/i, "equip", "warning"],
    [/working capital|business|overdraft/i, "shop", "teal"], [/personal/i, "user", "violet"]
  ];
  function productIcon(name) {
    var hit = PRODUCT_ICONS.filter(function (p) { return p[0].test(name); })[0];
    return hit ? { icon: hit[1], tone: hit[2] } : { icon: "layers", tone: "primary" };
  }

  // Half-ring gauge with two tiles, a split bar and the total
  function taskGauge(ctx) {
    var d = data(period.chartTask).tat, total = d.within + d.beyond;
    var within = total ? d.within / total : 0, beyond = total ? 1 - within : 0;
    var tasks = function (n) { return t(n === 1 ? "chart.oneTask" : "chart.nTasks").replace("{n}", num(n)); };
    $("#dashTaskPct").text(pct(within));
    $("#dashTaskMin").text(pct(0));
    $("#dashTaskMax").text(pct(1));
    $("#dashTaskTiles").html([["within", within, "primary", "check"], ["beyond", beyond, "warning", "clock"]].map(function (r) {
      return '<div class="dash-task__tile dash-tone-' + r[2] + '">' + icon(r[3]) +
        '<span><strong>' + esc(pct(r[1])) + '</strong><span class="dash-task__label">' + esc(t("chart." + r[0] + "Tat")) + '</span>' +
        '<span class="dash-task__count">(' + esc(tasks(d[r[0]])) + ")</span></span></div>";
    }).join(""));
    $("#dashTaskBar").html([["within", within, "blue"], ["beyond", beyond, "amber"]].map(function (r) {
      return d[r[0]] ? '<span class="is-' + r[0] + '" style="flex-grow:' + r[1].toFixed(4) + ";background-color:" + esc(ctx.color(r[2])) + '">' +
        esc(pct(r[1]) + " (" + num(d[r[0]]) + ")") + "</span>" : "";
    }).join(""));
    $("#dashTaskTotal").text(num(total));
    var rows = [
      { id: "within", label: t("chart.withinTat"), value: d.within, color: ctx.color("blue") },
      { id: "beyond", label: t("chart.beyondTat"), value: d.beyond, color: ctx.color("amber") }
    ];
    var options = donut(ctx, 0.74, function (r) { return num(r.value); });
    options.padding = { top: 0, right: 0, bottom: 0, left: 0 };
    return {
      slices: true, half: true,
      data: ctx.isRtl ? rows.reverse() : rows,      // the gauge fills from the start side
      values: [{ key: "value", name: t("chart.tasks") }],
      options: options
    };
  }

  // Horizontal bars between the product names and their shares; one row each
  function productBars(ctx) {
    var d = data(period.chartProduct).product, names = keys(d), counts = values(d), share = shares(counts);
    var max = Math.max.apply(null, counts.concat(1));
    $("#dashProductRows").css("--rows", Math.max(1, names.length));
    $("#dashProductNames").html(names.map(function (k) {
      var p = productIcon(k);
      return '<li class="dash-tone-' + p.tone + '"><span class="dash-prod__icon">' + icon(p.icon) + '</span><span class="dash-prod__name" title="' + esc(k) + '">' + esc(k) + "</span></li>";
    }).join(""));
    $("#dashProductShares").html(share.map(function (s) { return "<li><span>" + esc(pct(s / 100)) + "</span></li>"; }).join(""));
    $("#dashProductTotal").text(num(counts.reduce(function (a, b) { return a + b; }, 0)));
    $("#dashProductCount").text(num(names.length));
    var off = { line: { enabled: false }, tick: { enabled: false }, label: { enabled: false }, gridLine: { enabled: false } };
    return {
      data: names.map(function (k, i) {
        return { id: k, label: k, value: counts[i], share: share[i], color: ctx.color("blue"), top: counts[i] === max };
      }),
      values: [{ key: "value", name: t("chart.applications") }, { key: "share", name: t("chart.sharePct") }],
      options: {
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        series: [{
          type: "bar", direction: "horizontal", xKey: "label", yKey: "value", yName: t("chart.applications"),
          cornerRadius: 4,
          // Highest count in full colour, the others lighter
          itemStyler: function (p) { return { fill: p.datum.color, fillOpacity: p.datum.top ? 1 : 0.6 }; },
          label: { enabled: true, placement: "outside-end", fontWeight: 700, color: ctx.tokens.text,
            padding: 6, formatter: function (p) { return num(p.value); } },   // gap after the bar
          tooltip: { renderer: function (p) { return { heading: p.datum.label, data: [{ label: t("chart.applications"), value: num(p.datum.value) }] }; } }
        }],
        axes: [
          $.extend({ type: "category", position: ctx.isRtl ? "right" : "left", paddingInner: 0.5, paddingOuter: 0.25 }, off),
          $.extend({ type: "number", position: "bottom", reverse: ctx.isRtl, min: 0, max: max * 1.2, nice: false }, off)   // room for the count
        ]
      }
    };
  }

  /** Place of ring i (0 = outermost) of n: distance of its middle from the centre, 0…1 */
  function ringMid(i, n, inner, outer, gap) {
    var thick = (outer - inner - gap * (n - 1)) / n;
    return outer - i * (thick + gap) - thick / 2;
  }

  /** Two hex colours mixed: `part` (0…1) of the second one */
  function mix(a, b, part) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    return "#" + [16, 8, 0].map(function (s) {
      var v = Math.round((x >> s & 255) * (1 - part) + (y >> s & 255) * part);
      return ("0" + v.toString(16)).slice(-2);
    }).join("");
  }

  // Application Status: one radial bar per status over three quarters of a circle,
  // its name and count in the free quarter
  function statusRings(ctx) {
    var d = data(period.chartStatus).status, ks = keys(d), top = Math.max.apply(null, values(d).concat(1));
    var inner = 0.06, outer = 0.95, gap = 0.045;
    $("#dashStatusNames").html(ks.map(function (k, i) {
      return '<li style="top:' + ((1 - ringMid(i, ks.length, inner, outer, gap)) * 100).toFixed(2) + '%">' +
        esc(t("status." + k)) + " <strong>" + esc(num(d[k])) + "</strong></li>";
    }).join(""));
    return {
      rings: true,
      data: ks.map(function (k) { return { id: k, label: t("status." + k), value: d[k] }; }),
      values: [{ key: "value", name: t("chart.applications") }],
      options: LOS.agCharts.rings(ctx, {
        sweep: 270, start: 0, inner: inner, outer: outer, gap: gap, edge: ctx.tokens.grid,
        gradient: [mix(ctx.color("blue"), "#000000", 0.2), mix(ctx.color("blue"), "#FFFFFF", 0.45)],
        items: ks.map(function (k) {
          return {
            share: d[k] / top * 0.92,      // the highest count stops just short of the full sweep
            label: t("status." + k),
            rows: [{ label: t("chart.applications"), value: num(d[k]) }]
          };
        })
      })
    };
  }

  // Region-Wise Product Sales: one half ring per division (share of the total),
  // the total in the middle, share and units beside it; products in the tooltip
  var DIVISION_TONES = ["blue", "amber", "purple"];
  function regionRings(ctx) {
    var d = data(period.chartRegion).region, inner = 0.56, gap = 0.05;
    var counts = REGIONS.map(function (r, i) { return LD.PRODUCTS.reduce(function (a, p) { return a + d[p.code][i]; }, 0); });
    var total = counts.reduce(function (a, b) { return a + b; }, 0), share = shares(counts);
    var tone = function (i) { return ctx.color(DIVISION_TONES[i % DIVISION_TONES.length]); };
    $("#dashRegionTotal").text(num(total));
    $("#dashRegionList").html(REGIONS.map(function (r, i) {
      return '<li style="--dash-tone:' + esc(tone(i)) + '"><span class="dash-region__name">' + esc(t("region." + r)) + "</span>" +
        "<strong>" + esc(pct(share[i] / 100)) + "</strong> <span>(" +
        esc(t(counts[i] === 1 ? "chart.oneUnit" : "chart.nUnits").replace("{n}", num(counts[i]))) + ")</span></li>";
    }).join(""));
    // White dot at the end of each ring
    $("#dashRegionDots").html(REGIONS.map(function (r, i) {
      if (!counts[i]) return "";
      var mid = ringMid(i, REGIONS.length, inner, 1, gap), a = Math.PI * counts[i] / total;
      var x = 50 - Math.cos(a) * mid * 50 * (ctx.isRtl ? -1 : 1), y = 100 - Math.sin(a) * mid * 100;
      return '<span style="left:' + x.toFixed(2) + "%;top:" + y.toFixed(2) + "%;--dash-tone:" + esc(tone(i)) + '"></span>';
    }).join(""));
    return {
      rings: true,
      data: REGIONS.map(function (r, i) {
        var row = { id: r, label: t("region." + r), value: counts[i] };
        LD.PRODUCTS.forEach(function (p) { row[p.code] = d[p.code][i]; });
        return row;
      }),
      values: LD.PRODUCTS.map(function (p) { return { key: p.code, name: p.name }; }).concat({ key: "value", name: t("chart.totalSales") }),
      options: LOS.agCharts.rings(ctx, {
        sweep: 180, start: -90, inner: inner, gap: gap, round: true, track: ctx.tokens.grid,
        items: REGIONS.map(function (r, i) {
          return {
            share: total ? counts[i] / total : 0, color: tone(i), label: t("region." + r),
            rows: LD.PRODUCTS.map(function (p) { return { label: p.name, value: num(d[p.code][i]) }; })
          };
        })
      })
    };
  }

  if (SPLIT) {
    WIDGETS.chartTask = taskGauge; WIDGETS.chartProduct = productBars;
    WIDGETS.chartStatus = statusRings; WIDGETS.chartRegion = regionRings;
  }

  /* ----------------------------------------------------- Today's Insights */
  // Counters from data(); the week strip starts on Monday; demo agenda for today.
  var COUNTERS = [
    { key: "new", label: "dash.ins.new", icon: "inbox", tone: "success" },
    { key: "returned", label: "dash.ins.returned", icon: "return", tone: "primary" },
    { key: "escalated", label: "dash.ins.escalated", icon: "warn", tone: "danger" }
  ];
  // [hour, minute, locale key base, icon, length in minutes]
  var DEMO_AGENDA = [
    [10, 0, "dash.agenda.1", "doc", 30],
    [11, 30, "dash.agenda.2", "search-user", 45],
    [14, 0, "dash.agenda.3", "users", 45]
  ];
  var dayIndex = null;   // 0 = Monday … 6 = Sunday; null = today

  function weekDays() {
    var now = new Date(), start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }

  /* --------------------------------------------------- AI Insights */
  // Demo stand-in for an AI summary: the greeting's briefing rule for the focus
  // line; at-risk cases and their branches (Application Analytics) for the detail
  function renderAiCard(d) {
    d = d || data();
    $("#dashAiFocus").text(LOS.greeting.briefing(d.apps));
    var s = d.stats;
    $("#dashAiDetail").text(s.atRisk
      ? t("dash.ai.detail").replace("{risk}", num(s.atRisk)).replace("{branches}", num(s.riskBranches))
      : t("dash.ai.detailClear"));
    renderAiFacts(d.apps);
  }

  // Split layout: three one-line bullets under the AI text, from the open
  // applications: furthest past its TAT, next to reach it, and the stage
  // holding the most. Plain text, nothing to click.
  function aiFactLines(apps) {
    var left = function (v) { return v.stage.tat * A.H - v.timeline.current.elapsed; };   // ms to the stage TAT
    var hours = function (v) { return num(Math.max(1, Math.round(Math.abs(left(v)) / A.H))); };
    var byLeft = apps.slice().sort(function (a, b) { return left(a) - left(b); });
    var late = byLeft.filter(function (v) { return left(v) < 0; })[0];
    var next = byLeft.filter(function (v) { return left(v) >= 0; })[0];
    var count = {}, busiest = null;
    apps.forEach(function (v) {
      count[v.stage.id] = (count[v.stage.id] || 0) + 1;
      if (!busiest || count[v.stage.id] > count[busiest]) busiest = v.stage.id;
    });
    return [
      late ? t("dash.ai.line.late").replace("{app}", late.appId).replace("{h}", hours(late)) : t("dash.ai.line.noLate"),
      next ? t("dash.ai.line.next").replace("{app}", next.appId).replace("{h}", hours(next)) : t("dash.ai.line.noNext"),
      busiest ? t("dash.ai.line.busiest").replace("{stage}", t("appStage." + busiest)).replace("{n}", num(count[busiest])) : t("dash.ai.line.noCases")
    ];
  }

  function renderAiFacts(apps) {
    var $box = $("#dashAiFacts");
    if (!$box.length) return;
    $box.html(aiFactLines(apps).map(function (line) {
      return '<li title="' + esc(line) + '"><span class="dash-ai-facts__text">' + esc(line) + "</span></li>";
    }).join(""));
  }

  function renderInsights(d) {
    var ins = (d || data()).insights;
    $("#dashCounters").html(COUNTERS.map(function (c) {
      var v = DEMO_TREND[c.key];
      var trend = '<span class="dash-trend' + (v < 0 ? " dash-trend--down" : "") + '" title="' + esc(trendText(c.key)) + '">' + trendHtml(c.key, true) + "</span>";
      return '<div class="dash-counter dash-tone-' + c.tone + '">' +
        '<span class="dash-counter__top">' + icon(c.icon) + '<span class="dash-counter__value">' + esc(num(ins[c.key])) + "</span>" + (SPLIT ? trend : "") + "</span>" +
        '<span class="dash-counter__label">' + esc(t(c.label)) + "</span>" + (SPLIT ? "" : trend) + "</div>";
    }).join(""));
    renderWeek();
  }

  function renderWeek() {
    var days = weekDays(), lang = LOS.I18n.lang;
    var todayIdx = (new Date().getDay() + 6) % 7;
    var sel = dayIndex === null ? todayIdx : dayIndex;
    var wd = new Intl.DateTimeFormat(lang, { weekday: "short" });
    var dn = new Intl.DateTimeFormat(lang, { day: "numeric" });
    var full = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long" });
    $("#dashWeek").html(days.map(function (day, i) {
      return '<li><button type="button" class="dash-day' + (i === todayIdx ? " is-today" : "") + '" data-day="' + i + '" aria-pressed="' + (i === sel) + '" aria-label="' + esc(full.format(day)) + '">' +
        '<span aria-hidden="true">' + esc(wd.format(day)) + '</span><strong aria-hidden="true">' + esc(dn.format(day)) + "</strong></button></li>";
    }).join(""));
    var items = sel === todayIdx ? DEMO_AGENDA : [];
    // Split layout: time with its length under it, then the title (no icon, details or row link)
    $("#dashAgenda").html(items.length ? items.map(function (a) {
      var title = t(a[2] + ".title");
      if (SPLIT) return '<li class="dash-agenda__item">' +
        '<span class="dash-agenda__when"><span class="dash-agenda__time">' + esc(timeAt(a[0], a[1])) + "</span>" +
        '<span class="dash-agenda__meta">' + esc(t("dash.agenda.minutes").replace("{n}", num(a[4]))) + "</span></span>" +
        '<span class="dash-agenda__title" title="' + esc(title) + '">' + esc(title) + "</span></li>";
      return '<li class="dash-agenda__item">' +
        '<span class="dash-agenda__time">' + esc(timeAt(a[0], a[1])) + "</span>" +
        '<span class="dash-ico dash-ico--sm">' + icon(a[3]) + "</span>" +
        '<span class="dash-agenda__body"><span class="dash-agenda__title">' + esc(title) + "</span>" +
        '<span class="dash-agenda__meta">' + esc(t(a[2] + ".meta")) + "</span></span>" +
        '<a href="#" data-los-soon class="dash-icon-btn" aria-label="' + esc(title) + '">' + icon("chev", "dash-flip") + "</a></li>";
    }).join("") : '<li class="dash-agenda__empty">' + esc(t("dash.noMeetings")) + "</li>");
  }

  /* ----------------------------------------------------------- Key Alerts */
  // The escalation alert counts open applications beyond TAT (data()); the
  // others are demo system notices. Most important MAX_ALERTS, newest first
  // (the full list is behind View All, not built yet).
  var MAX_ALERTS = 3;
  function alertList(d) {
    var ins = d.insights;
    var credit = d.apps.filter(function (v) { return A.STAGES[v.stageIndex].id === "creditAssessment"; })[0] || d.apps[0];
    var list = [];
    if (ins.escalated) list.push({ tone: "danger", icon: "warn", time: [9, 35], critical: true,
      title: t("dash.alert.escalated").replace("{n}", num(ins.escalated)), meta: t("dash.alert.escalatedMeta") });
    list.push({ tone: "warning", icon: "clock", time: [9, 5], title: t("dash.alert.nearTat").replace("{n}", num(3)),
      meta: t("dash.alert.nearTatMeta").replace("{stage}", t("appStage.creditAssessment")) });
    if (credit) list.push({ tone: "primary", icon: "doc", time: [8, 50], title: t("dash.alert.bureau"),
      meta: t("dash.alert.bureauMeta").replace("{app}", credit.appId) });
    list.push({ tone: "warning", icon: "info", time: [9, 20], title: t("dash.alert.docService") });
    return list.slice(0, MAX_ALERTS).sort(function (a, b) { return (b.time[0] * 60 + b.time[1]) - (a.time[0] * 60 + a.time[1]); });
  }

  function renderAlerts(d) {
    var list = alertList(d || data());
    var critical = list.filter(function (a) { return a.critical; }).length;
    $("#dashAlertsCritical").prop("hidden", !critical).text(t("dash.alert.critical").replace("{n}", num(critical)));
    $("#dashAlerts").html(list.map(function (a) {
      return '<li class="dash-alert dash-tone-' + a.tone + '">' + icon(a.icon) +
        '<span class="dash-alert__body"><span class="dash-alert__title">' + esc(a.title) + "</span>" +
        (a.meta && !SPLIT ? '<span class="dash-alert__meta">' + esc(a.meta) + "</span>" : "") + "</span>" +
        '<span class="dash-alert__time">' + esc(timeAt(a.time[0], a.time[1])) + "</span></li>";
    }).join(""));
  }

  /* ---------------------------------------------------- Company Broadcast */
  // Demo messages: [locale key base, days ago]
  var DEMO_BROADCASTS = [["dash.bc.1", 0], ["dash.bc.2", 2], ["dash.bc.3", 5]];
  var slide = 0;

  function renderBroadcast() {
    var b = DEMO_BROADCASTS[slide], when = new Date();
    when.setDate(when.getDate() - b[1]);
    $("#dashBcTitle").text(t(b[0] + ".title"));
    $("#dashBcText").text(t(b[0] + ".text"));
    $("#dashBcDate").attr("datetime", when.toISOString().slice(0, 10))
      .text(RF.date(when));
    $("#dashBcDots").html(DEMO_BROADCASTS.map(function (x, i) {
      var label = t("dash.bc.slide").replace("{n}", num(i + 1)).replace("{total}", num(DEMO_BROADCASTS.length));
      return '<button type="button" class="dash-dot" data-slide="' + i + '" aria-label="' + esc(label) + '"' +
        (i === slide ? ' aria-current="true"' : "") + "></button>";
    }).join(""));
  }

  // Split layout: one row per broadcast (dot, title, date), newest first.
  // [locale key base, days ago, tone]. The newest MAX_BROADCASTS show; the full
  // message and the rest are behind All Broadcasts (not built yet), so a row is a Soon link.
  var MAX_BROADCASTS = 3;
  var DEMO_BROADCAST_LIST = [
    ["dash.bc.1", 0, "primary"], ["dash.bc.4", 1, "danger"], ["dash.bc.2", 2, "warning"],
    ["dash.bc.3", 5, "success"], ["dash.bc.5", 6, "violet"]
  ].slice(0, MAX_BROADCASTS);

  function renderBroadcastList() {
    var day = new Intl.DateTimeFormat(LOS.I18n.lang, { day: "numeric", month: "short" });
    var time = function (b) {
      var d = new Date(); d.setDate(d.getDate() - b[1]);
      return '<time class="dash-bc__date" datetime="' + d.toISOString().slice(0, 10) + '">' + esc(day.format(d)) + "</time>";
    };
    $("#dashBcList").html(DEMO_BROADCAST_LIST.map(function (b) {
      var title = esc(t(b[0] + ".title"));
      return '<li><a href="#" data-los-soon class="dash-bc__row dash-tone-' + b[2] + '" title="' + title + '">' +
        '<span class="dash-bc__dot" aria-hidden="true"></span><span class="dash-bc__name">' + title + "</span>" + time(b) + "</a></li>";
    }).join(""));
  }

  /** Everything except the charts (ag-charts.js redraws them itself) */
  function renderPanels(d) {
    renderStats(d);
    renderAiCard(d);
    renderInsights(d);
    renderAlerts(d);
    if (SPLIT) renderBroadcastList(); else renderBroadcast();
  }

  // Period list on each chart card (split layout)
  function initPeriods() {
    function hint(el) { $(el).attr("title", t("dash.period." + el.value + "Hint")); }
    $(".dash-period").each(function () { this.value = period[$(this).data("period-for")]; hint(this); })
      .on("change", function () {
        var id = $(this).data("period-for");
        period[id] = this.value;
        hint(this);
        LOS.agCharts.refresh(id);
      });
    $(document).on("los:languagechange", function () { $(".dash-period").each(function () { hint(this); }); });
  }

  function initPanels() {
    initPeriods();
    $("#dashWeek").on("click", "[data-day]", function () {
      dayIndex = +$(this).data("day");
      renderWeek();
      $('#dashWeek [data-day="' + dayIndex + '"]').trigger("focus");
    });
    $("#dashBcDots").on("click", "[data-slide]", function () {
      slide = +$(this).data("slide");
      renderBroadcast();
      $('#dashBcDots [data-slide="' + slide + '"]').trigger("focus");
    });
  }

  /* ---------------------------- Customize dialog + layout (SF-61, SF-62) */
  // Saved per signed-in user in localStorage:
  //   los.dashHidden.<loginId>   charts switched off in Customize Dashboard
  //   los.dashOrder.<loginId>    chart card order (SF-61)
  //   los.dashBlocks.<loginId>   section order: stats / charts / ai / insights / alerts / broadcast (SF-62)
  var DL = LOS.dashLayout;
  var loginId = (function () {
    try { return (JSON.parse(window.sessionStorage.getItem("los.session") || "null") || {}).loginId || ""; }
    catch (e) { return ""; }
  })();
  // The split layout keeps its own saved layout: los.dash01Hidden / dash01Order / dash01Blocks
  function layoutKey(name) { return SPLIT ? name.replace("dash", "dash01") : name; }
  var HIDDEN_KEY = DL.userKey(layoutKey("dashHidden"), loginId);

  var ARROW = LOS.icon("expand_less");
  var GRIP = LOS.icon("drag_indicator");

  function hiddenWidgets() {
    return DL.parse(LOS.Store.get(HIDDEN_KEY, ""));
  }

  function applyVisibility() {
    var hidden = hiddenWidgets();
    $("[data-widget]").each(function () {
      $(this).prop("hidden", hidden.indexOf($(this).data("widget")) > -1);
    });
    $("#dashCustomizeList input[data-widget-toggle]").each(function () {
      $(this).prop("checked", hidden.indexOf($(this).data("widget-toggle")) === -1);
    });
    queueFitSide();
  }

  function moveButtons() {
    return $('<div class="dash-order-row__move"></div>')
      .append($('<button type="button" class="dash-order-row__btn" data-move="up"></button>').html(ARROW))
      .append($('<button type="button" class="dash-order-row__btn dash-order-row__btn--down" data-move="down"></button>').html(ARROW));
  }

  /**
   * One reorderable collection: the chart cards (SF-61) or the page sections
   * (SF-62). The sections hold the chart grid, so the two sit one inside the
   * other: each only reacts to its own drag.
   *   attr       data attribute naming each item ("widget" / "block")
   *   container  element holding the items
   *   list       Customize dialog list, one [data-order-row] per item
   *   key        storage key (made per user)
   *   name(id)   display name, for labels and the screen-reader message
   *   handle     "item": the whole card drags; "bar": only the section's bar,
   *              so controls inside a section keep their own clicks / drag
   *   after      optional, called with the order once the items are placed
   *   frame, snap, dragTo   optional (split layout): the nearest order the layout
   *              can show; the same after one move; the order while dragging
   *              (null = the usual before / after rule)
   */
  function Sorter(o) {
    this.o = o;
    this.key = DL.userKey(o.key, loginId);
    this.defaults = this.items().map(function () { return $(this).data(o.attr); }).get();
    this.order = DL.normalize(DL.parse(LOS.Store.get(this.key, "")), this.defaults);
    if (o.frame) this.order = o.frame(this.order);
    this.drag = null;   // { id, start, dropped } while a drag is running
  }

  Sorter.prototype = {
    items: function () { return $(this.o.container).children("[data-" + this.o.attr + "]"); },
    item: function (id) { return $(this.o.container).children("[data-" + this.o.attr + "='" + id + "']"); },
    grip: function (id) { return this.item(id).find("[data-grip='" + this.o.attr + "']").first(); },
    visible: function () {
      var self = this;
      return this.order.filter(function (id) { return !self.item(id).prop("hidden"); });
    },

    /** Put the items and the dialog rows in the current order */
    apply: function () {
      var box = $(this.o.container)[0], list = $(this.o.list)[0], self = this;
      this.order.forEach(function (id) {
        var el = self.item(id)[0];
        if (el && box.lastElementChild !== el) box.appendChild(el);
        var row = $(list).children("[data-order-row='" + id + "']")[0];
        if (row && list.lastElementChild !== row) list.appendChild(row);
      });
      if (this.o.after) this.o.after(this.order);
      queueFitSide();
      var n = this.order.length;
      $(list).children("[data-order-row]").each(function (i, row) {
        $(row).find("[data-move='up']").prop("disabled", i === 0);
        $(row).find("[data-move='down']").prop("disabled", i === n - 1);
      });
    },

    /** Save and show a new order; `movedId` is announced to screen readers */
    set: function (next, movedId) {
      if (movedId && this.o.snap) next = this.o.snap(next, this.order, movedId);
      if (DL.same(next, this.order)) return;
      this.order = next;
      LOS.Store.set(this.key, DL.same(next, this.defaults) ? "" : next.join(","));
      this.apply();
      if (!movedId) return;
      var vis = this.visible(), pos = vis.indexOf(movedId);
      var where = pos > -1 ? pos + 1 : next.indexOf(movedId) + 1;
      var total = pos > -1 ? vis.length : next.length;
      $("#dashArrangeLive").text(t("dash.movedTo").replace("{name}", this.o.name(movedId))
        .replace("{pos}", where).replace("{total}", total));
    },

    reset: function () { this.set(this.defaults.slice()); },

    /** New order for an arrow / Home / End key on a grip, or null */
    keyMove: function (id, key) {
      var vis = this.visible(), i = vis.indexOf(id);
      var rtl = document.documentElement.dir === "rtl";
      var prev = key === "ArrowUp" || key === (rtl ? "ArrowRight" : "ArrowLeft");
      var next = key === "ArrowDown" || key === (rtl ? "ArrowLeft" : "ArrowRight");
      if (prev && i > 0) return DL.place(this.order, id, vis[i - 1], false);
      if (next && i < vis.length - 1) return DL.place(this.order, id, vis[i + 1], true);
      if (key === "Home" && i > 0) return DL.place(this.order, id, vis[0], false);
      if (key === "End" && i < vis.length - 1) return DL.place(this.order, id, vis[vis.length - 1], true);
      return null;
    },

    /** Before / after the item under the pointer: reading direction when the
     *  items sit side by side, top / bottom when they are stacked. */
    dropAfter: function (target, e) {
      var r = target.getBoundingClientRect();
      if (r.width > $(this.o.container)[0].getBoundingClientRect().width * 0.75) return e.clientY > r.top + r.height / 2;
      var pastMid = e.clientX > r.left + r.width / 2;
      return document.documentElement.dir === "rtl" ? !pastMid : pastMid;
    },

    label: function () {
      var self = this;
      this.items().each(function () {
        var id = $(this).data(self.o.attr), text = t("dash.moveHandle").replace("{name}", self.o.name(id));
        self.grip(id).attr({ "aria-label": text, title: text });
      });
      $(this.o.list).children("[data-order-row]").each(function () {
        var name = self.o.name($(this).data("order-row"));
        $(this).find(".dash-order-row__name").text(name);
        $(this).find("[data-move='up']").attr({ "aria-label": t("dash.moveUp") + ": " + name, title: t("dash.moveUp") });
        $(this).find("[data-move='down']").attr({ "aria-label": t("dash.moveDown") + ": " + name, title: t("dash.moveDown") });
      });
    },

    mode: function (on) {
      var dragEls = this.o.handle === "bar" ? this.items().children("[data-drag-bar]") : this.items();
      $(this.o.container).toggleClass("is-arranging", on);
      dragEls.attr("draggable", on ? "true" : null);
      this.items().find("[data-grip='" + this.o.attr + "']").prop("hidden", !on);
      if (this.o.handle === "bar") this.items().children("[data-drag-bar]").prop("hidden", !on);
    },

    bind: function () {
      var self = this, o = this.o, $box = $(o.container);
      var dragSel = o.handle === "bar" ? "[data-drag-bar]" : "[data-" + o.attr + "]";
      var own = function (el) { return $(el).closest("[data-" + o.attr + "]").filter(function () { return this.parentNode === $box[0]; }); };

      // Dialog: Move up / Move down (the way to reorder on touch screens)
      $(o.list).on("click", "[data-move]", function () {
        var id = $(this).closest("[data-order-row]").data("order-row");
        var i = self.order.indexOf(id), up = $(this).data("move") === "up";
        var ref = self.order[up ? i - 1 : i + 1];
        if (!ref) return;
        self.set(DL.place(self.order, id, ref, !up), id);
        // The row moved: keep focus on the same button, or its partner at an end
        var $row = $(o.list).children("[data-order-row='" + id + "']");
        var $btn = $row.find("[data-move='" + (up ? "up" : "down") + "']");
        ($btn.prop("disabled") ? $row.find("[data-move='" + (up ? "down" : "up") + "']") : $btn).trigger("focus");
      });

      // Keyboard on a grip
      $box.on("keydown", "[data-grip='" + o.attr + "']", function (e) {
        var id = own(this).data(o.attr), next = self.keyMove(id, e.key);
        if (!next) return;
        e.preventDefault();
        e.stopPropagation();
        self.set(next, id);
        self.grip(id).trigger("focus");   // moving the item drops focus
      });

      // Drag and drop (native HTML5). The dragged item itself shows where it
      // will land; the order is saved on drop and put back on a cancel.
      $box.on("dragstart", dragSel, function (e) {
        var $it = own(this);
        if (!arranging || !$it.length) { if (!arranging) e.preventDefault(); return; }
        e.stopPropagation();
        self.drag = { id: $it.data(o.attr), start: self.order.slice(), dropped: false };
        var dt = e.originalEvent.dataTransfer, d = self.drag;
        dt.effectAllowed = "move";
        try { dt.setData("text/plain", d.id); } catch (err) { /* old browsers */ }
        if (o.handle === "bar" && dt.setDragImage) dt.setDragImage($it[0], 16, 16);
        // After the drag image is taken; skipped if the drag already ended
        window.setTimeout(function () { if (self.drag === d) $it.addClass("is-dragging"); }, 0);
      });
      $box.on("dragover", function (e) {
        if (!self.drag) return;
        e.preventDefault();
        e.originalEvent.dataTransfer.dropEffect = "move";
        var target = own(e.target)[0];
        if (!target || $(target).data(o.attr) === self.drag.id) return;
        var next = (o.dragTo && o.dragTo(self.order, self.drag.id, $(target).data(o.attr), e.originalEvent)) ||
          DL.place(self.order, self.drag.id, $(target).data(o.attr), self.dropAfter(target, e.originalEvent));
        if (!DL.same(next, self.order)) { self.order = next; self.apply(); }
      });
      $box.on("drop", function (e) { if (self.drag) { e.preventDefault(); self.drag.dropped = true; } });
      $box.on("dragend", dragSel, function () {
        var d = self.drag;
        if (!d) return;
        var moved = self.order;
        own(this).removeClass("is-dragging");
        self.drag = null;
        self.order = d.start;
        if (!d.dropped) { self.apply(); return; }   // Escape, or released outside
        self.set(moved, d.id);                     // saves + announces (no-op when nothing moved)
      });
    }
  };

  var sorters = {};
  var arranging = false;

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
    // Chart rows: each switch gets Move up / Move down
    $("#dashCustomizeList > label").each(function () {
      var id = $(this).find("[data-widget-toggle]").data("widget-toggle");
      var $row = $('<div class="dash-order-row"></div>').attr("data-order-row", id);
      $(this).before($row);
      $row.append(this).append(moveButtons());
    });
    applyVisibility();
  }

  /* ------------------------------------- Rearrange mode (SF-61, SF-62) */
  // Off by default so nothing is dragged by accident. While on: each section
  // shows a bar with a grip and its name, each chart card a grip; chart
  // tooltips are paused (CSS). Keys on a grip: ← → ↑ ↓ one place (← → follow
  // the reading direction in RTL), Home / End to the start / end.
  // Escape or Done ends the mode.
  function setArranging(on) {
    arranging = on;
    $("#dashArrangeBtn").attr("aria-pressed", String(on)).find("[data-i18n]")
      .attr("data-i18n", on ? "dash.done" : "dash.rearrange").text(t(on ? "dash.done" : "dash.rearrange"));
    $("#dashArrangeReset, #dashArrangeHint").prop("hidden", !on);
    $("#dashBlocks").attr("aria-describedby", on ? "dashArrangeHint" : null);
    sorters.blocks.mode(on);
    sorters.charts.mode(on);
    queueFitSide();
    // The charts may be collapsed: open them so there is something to arrange
    if (on && !SPLIT && !$("#dashCharts").hasClass("show") && window.bootstrap) window.bootstrap.Collapse.getOrCreateInstance("#dashCharts").show();
    if (on) sorters.blocks.grip(sorters.blocks.order[0]).trigger("focus");
  }

  function initArrange() {
    var BLOCK_NAME = {
      stats: "dash.block.stats", charts: "dash.block.charts", ai: "dash.aiBrief", insights: "dash.block.insights",
      alerts: "dash.block.alerts", broadcast: "dash.block.broadcast"
    };

    // Section bars (grip + name) and card grips, hidden until Rearrange
    $("#dashBlocks > [data-block]").each(function () {
      $(this).prepend($('<div class="dash-block__bar" data-drag-bar hidden></div>')
        .append($('<button type="button" class="dash-grip" data-grip="block" hidden></button>').html(GRIP))
        .append($('<span class="dash-block__name"></span>').text(t(BLOCK_NAME[$(this).data("block")]))));
      $("#dashSectionList").append($('<div class="dash-order-row"></div>').attr("data-order-row", $(this).data("block"))
        .append('<span class="dash-order-row__name"></span>').append(moveButtons()));
    });
    $("#dashChartGrid > [data-widget]").each(function () {
      $(this).prepend($('<button type="button" class="dash-grip" data-grip="widget" hidden></button>').html(GRIP));
    });

    sorters.blocks = new Sorter($.extend({
      attr: "block", container: "#dashBlocks", list: "#dashSectionList", key: layoutKey("dashBlocks"), handle: "bar",
      name: function (id) { return t(BLOCK_NAME[id]); }
    }, SPLIT ? {
      // Tiles: top / bottom edge; charts: start / end side; the others swap among themselves
      frame: DL.frame,
      snap: DL.snap,
      dragTo: function (order, id, targetId, e) {
        var edge = function (x) { return x === "stats" || x === "charts"; };
        if (!edge(id)) return edge(targetId) ? order : null;
        var r = document.getElementById("dashBlocks").getBoundingClientRect(), first;
        if (id === "stats" || window.innerWidth < 1200) first = e.clientY < r.top + r.height / 2;
        else first = (e.clientX < r.left + r.width / 2) !== (document.documentElement.dir === "rtl");
        var refs = order.filter(function (x) { return x !== id && (id === "stats" || x !== "stats"); });
        return DL.snap(DL.place(order, id, first ? refs[0] : refs[refs.length - 1], !first), order, id);
      }
    } : {
      // The toolbar sits right under the Work Queue tiles; when a user moves the
      // tiles down it stays above all sections, so it never ends up mid-page.
      // The tiles move, not the toolbar, so its buttons keep the focus.
      after: function (order) {
        var tools = document.getElementById("dashTools");
        if (order[0] === "stats") tools.parentNode.insertBefore(tools.parentNode.querySelector(":scope > [data-block='stats']"), tools);
      }
    }));
    sorters.charts = new Sorter({
      attr: "widget", container: "#dashChartGrid", list: "#dashCustomizeList", key: layoutKey("dashOrder"), handle: "item",
      name: function (id) { return $("#dashChartGrid > [data-widget='" + id + "'] .los-chart-card__title").text().trim(); }
    });
    $.each(sorters, function (k, s) { s.label(); s.apply(); s.bind(); });

    $("#dashArrangeBtn").on("click", function () { setArranging(!arranging); });
    $("#dashArrangeReset").on("click", function () {
      LOS.Store.set(HIDDEN_KEY, "");
      applyVisibility();
      sorters.blocks.reset();
      sorters.charts.reset();
      $("#dashArrangeLive").text(t("dash.layoutReset"));
      if (LOS.toast) LOS.toast({ type: "info", message: t("dash.layoutReset"), delay: 2500 });
    });
    $(document).on("keydown", function (e) {
      if (arranging && e.key === "Escape" && !$(".modal.show").length) setArranging(false);
    });
    $(document).on("los:languagechange", function () {
      $("#dashBlocks > [data-block]").each(function () {
        $(this).find("> [data-drag-bar] .dash-block__name").text(t(BLOCK_NAME[$(this).data("block")]));
      });
      $.each(sorters, function (k, s) { s.label(); });
    });
  }

  /* ----------------------------------------------------------- Team scope */
  function refreshAll() {
    var d = data();
    renderPanels(d);
    LOS.agCharts.refresh();
  }

  function syncScopeMenu() {
    $("#dashTeamMenu [data-scope], #dashMbarLinks [data-scope]").each(function () {
      var on = $(this).data("scope") === scope;
      $(this).toggleClass("active", on).attr("aria-current", on ? "true" : null);
    });
  }

  function initScope() {
    syncScopeMenu();
    $("#dashTeamMenu, #dashMbarLinks").on("click", "[data-scope]", function (e) {
      e.preventDefault();
      var next = $(this).data("scope");
      if (next === scope) return;
      scope = next;
      LOS.Store.set("dashScope", scope);
      syncScopeMenu();
      refreshAll();
      if (LOS.toast) LOS.toast({ type: "info", message: t("dash.teamShowing") + " " + $(this).text().trim(), delay: 2500 });
    });
  }

  /* ------------------------------------------------ Phone action bar */
  // Quick launch menu: the same links as the greeting row (hidden on phones),
  // without tooltips (touch); the names stay in aria-label
  function initPhoneBar() {
    $(".dash-greeting > .dash-quick .dash-quick__item").clone()
      .removeAttr("data-bs-toggle data-bs-title data-bs-original-title aria-describedby title")
      .each(function () {
        var a = $(this).attr("data-i18n-attr") || "";
        $(this).attr("data-i18n-attr", a.split(";").filter(function (x) { return x.indexOf("data-bs-title:") !== 0; }).join(";"));
      })
      .appendTo("#dashMbarQuick");
  }

  /* --------------------------------------------------------- Collapse */
  function initCollapse() {
    // Toolbar: Collapse All / Expand All over every card, as on the form pages
    // (form-sections.js): "Expand All" while any card is folded
    // Phones: the icon button beside the greeting does the same, its name in aria-label / tooltip
    var $btn = $("#dashCollapseBtn, #dashMbarCollapse"), $cards = $(".dash-card__collapse");
    function setAll(open) {
      var key = open ? "fm.collapseAll" : "fm.expandAll";
      $btn.toggleClass("collapsed", !open).attr("aria-expanded", String(open))
        .find("[data-i18n]").attr("data-i18n", key).text(t(key));
      var $m = $("#dashMbarCollapse").attr({ "data-i18n-attr": "data-bs-title:" + key + ";aria-label:" + key, "aria-label": t(key), "data-bs-title": t(key) });
      var tip = window.bootstrap && window.bootstrap.Tooltip.getInstance($m[0]);
      if (tip) tip.setContent({ ".tooltip-inner": t(key) });
    }
    function allOpen() { return !$cards.not(".show").length; }
    $btn.on("click", function () {
      var open = !allOpen();
      $cards.each(function () {
        var c = window.bootstrap.Collapse.getOrCreateInstance(this, { toggle: false });
        if (open) c.show(); else c.hide();
      });
      setAll(open);   // at once; re-synced when the cards finish moving
    });
    $cards.on("shown.bs.collapse hidden.bs.collapse", function () {
      if (!$cards.filter(".collapsing").length) setAll(allOpen());
    });

    // Each card: the chevron's label follows the state
    // (Bootstrap sets aria-expanded and .collapsed on the button itself)
    $(".dash-card__collapse").on("hide.bs.collapse show.bs.collapse", function (e) {
      if (e.target !== this) return;
      var key = e.type === "hide" ? "dash.expand" : "dash.collapse";
      $("[aria-controls='" + this.id + "']").attr({
        "data-i18n-attr": "aria-label:" + key + ";title:" + key, "aria-label": t(key), title: t(key)
      });
    });

    // Any card folded or unfolded: refit the side column
    $("#dashBlocks").on("shown.bs.collapse hidden.bs.collapse hide.bs.collapse show.bs.collapse", queueFitSide);
    $(window).on("resize", queueFitSide);
    $(document).on("los:languagechange los:prefschange", queueFitSide);
    queueFitSide();
  }

  /* ------------------------------------------- Side column (wide screens) */
  // From xl the charts span three grid rows beside the side sections (Insights,
  // Alerts, Broadcast), which sit at their own height. A grid shares the
  // charts' extra height equally between those rows, which would leave gaps
  // between the cards. Instead the last side row takes the rest (1fr), so the
  // cards stay stacked under each other (folded or not) and any spare height
  // is below the last one.
  var fitQueued = false;
  function queueFitSide() {
    if (fitQueued) return;
    fitQueued = true;
    window.requestAnimationFrame(function () { fitQueued = false; if (SPLIT) fitSplit(); else fitSide(); });
  }

  /* ---------------------------------------- Split layout (wide screens) */
  // Order + folded cards → grid places, as CSS variables that only the wide
  // layout reads (below 1200px the sections stack and scroll as usual)
  function fitSplit() {
    var $grid = $("#dashBlocks"), order = sorters.blocks ? sorters.blocks.order : null;
    if (!order) return;
    var stripFirst = order[0] === "stats", mainFirst = order[stripFirst ? 1 : 0] === "charts";
    $grid.toggleClass("is-strip-end", !stripFirst).toggleClass("is-main-end", !mainFirst);

    function put($cards, row0, col0) {
      var cards = $cards.get();
      DL.slots(cards.map(function (c) {
        var body = c.querySelector(".dash-card__collapse");
        return !!body && !body.classList.contains("show") && !body.classList.contains("collapsing");
      })).forEach(function (s, i) {
        cards[i].style.setProperty("--fit-row", (s.from + row0) + " / " + (s.to + row0));
        cards[i].style.setProperty("--fit-col", (s.col + col0) + " / span " + s.span);
      });
    }
    put($grid.children(".dash-block--side"), stripFirst ? 2 : 0, mainFirst ? 1 : 0);
    put($("#dashChartGrid > [data-widget]").not("[hidden]"), 0, 0);
  }

  function fitSide() {
    var grid = document.getElementById("dashBlocks");
    if (!grid) return;
    grid.style.gridTemplateRows = "";
    var main = grid.querySelector(":scope > .dash-block--main");
    if (!main || !main.offsetParent || window.innerWidth < 1200) return;
    var mr = main.getBoundingClientRect();
    var side = Array.prototype.filter.call(grid.querySelectorAll(":scope > .dash-block--side"), function (b) {
      var r = b.getBoundingClientRect();
      return b.offsetParent && r.top >= mr.top - 1 && r.top < mr.bottom - 1;   // beside the charts
    });
    if (!side.length) return;
    var target = side[side.length - 1];

    // Row index of the target from the resolved tracks (implicit rows included)
    var cs = window.getComputedStyle(grid);
    var tracks = cs.gridTemplateRows.split(" ").map(parseFloat);
    var gap = parseFloat(cs.rowGap) || 0, y = grid.getBoundingClientRect().top, top = target.getBoundingClientRect().top, idx = -1;
    tracks.forEach(function (h, i) { if (idx < 0 && Math.abs(top - y) < 2) idx = i; y += h + gap; });
    if (idx < 0) return;
    grid.style.gridTemplateRows = tracks.map(function (h, i) { return i === idx ? "1fr" : "auto"; }).join(" ");
  }

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    initCustomize();
    initArrange();
    initPhoneBar();
    initScope();
    initCollapse();
    initPanels();
    var d = data();
    renderPanels(d);
    // Greeting row clock (js/components/greeting.js); the AI briefing is the card in the side column
    LOS.greeting.init();
    $.each(WIDGETS, function (id, factory) { LOS.agCharts.create(id, factory); });
    // Panels hold translated text, dates and numbers: rebuild on language change
    // (ag-charts.js redraws the charts itself)
    $(document).on("los:languagechange", function () {
      renderPanels(data());
    });
  });

})(window.jQuery, window);
