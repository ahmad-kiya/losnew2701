/* =============================================================================
 * PAGE — Dashboard Configuration (views/dashboard-configuration.html)
 * -----------------------------------------------------------------------------
 * Admin view of the configuration module: system info boxes, five Chart.js
 * widgets and the list of configuration (maker/checker) requests.
 * Replace BASE / REQUESTS with API calls (e.g. GET /api/config/dashboard?user=…)
 * — the render functions stay the same.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ------------------------------------------------------------ Mock data */
  var BASE = {
    schemeExpiry:  { expired: 40, d1_7: 50, d8_15: 20, d16_30: 10 },
    recordSummary: { branch: 10, user: 25, bp: 15, scheme: 50 },
    reportBucket:  { processed: 300, unprocessed: 200 },
    eod: {
      dates: ["2026-01-15", "2026-02-16", "2026-03-17", "2026-04-18", "2026-05-19"],
      hours: [1, 5, 2, 7, 3]
    },
    notifications: {                       // [SMS, Email]
      usersDelivered:     [5, 3],
      usersUndelivered:   [3, 4],
      clientsDelivered:   [2, 5],
      clientsUndelivered: [3, 2]
    }
  };

  //   txn:    new | update | inactive
  //   status: pending | approved | rejected
  var REQUESTS = [
    { id: 11289, master: "Product Management",  subMaster: "Product Master",     txn: "new",      created: "2026-11-18 10:30", by: "Rahul Yadav",  status: "pending",  cycle: "12:12:30" },
    { id: 11287, master: "Product Management",  subMaster: "Scheme Master",      txn: "update",   created: "2026-11-18 09:45", by: "Rakesh Gupta", status: "pending",  cycle: "13:02:10" },
    { id: 11285, master: "Employee Management", subMaster: "Employee Master",    txn: "new",      created: "2026-11-17 16:20", by: "Rahul Yadav",  status: "pending",  cycle: "18:40:05" },
    { id: 11283, master: "Product Management",  subMaster: "Scheme Master",      txn: "inactive", created: "2026-11-17 11:05", by: "Rahul Yadav",  status: "pending",  cycle: "23:55:12" },
    { id: 11281, master: "Product Management",  subMaster: "Sub Product Master", txn: "new",      created: "2026-11-16 14:10", by: "Sneha Iyer",   status: "approved", cycle: "04:15:00" },
    { id: 11279, master: "Security Master",     subMaster: "Collateral Type",    txn: "update",   created: "2026-11-16 10:00", by: "Rakesh Gupta", status: "approved", cycle: "02:30:45" },
    { id: 11277, master: "Miscellaneous",       subMaster: "Holiday Master",     txn: "new",      created: "2026-11-15 17:35", by: "Sneha Iyer",   status: "rejected", cycle: "06:05:20" },
    { id: 11275, master: "Employee Management", subMaster: "Branch Master",      txn: "update",   created: "2026-11-15 12:50", by: "Rahul Yadav",  status: "approved", cycle: "01:48:30" },
    { id: 11273, master: "Product Management",  subMaster: "Product Master",     txn: "update",   created: "2026-11-14 15:15", by: "Sneha Iyer",   status: "approved", cycle: "03:22:10" },
    { id: 11271, master: "Miscellaneous",       subMaster: "System Parameters",  txn: "update",   created: "2026-11-14 09:40", by: "Rakesh Gupta", status: "rejected", cycle: "08:10:00" },
    { id: 11269, master: "Product Management",  subMaster: "Scheme Master",      txn: "new",      created: "2026-11-13 13:25", by: "Rahul Yadav",  status: "approved", cycle: "05:00:15" },
    { id: 11267, master: "Security Master",     subMaster: "Valuation Agency",   txn: "inactive", created: "2026-11-13 10:05", by: "Sneha Iyer",   status: "pending",  cycle: "30:12:40" }
  ];

  /* ----------------------------------------------------- Team Viewer scope */
  // factor scales the chart counts (demo only); user limits the request list
  var SCOPES = {
    all:           { factor: 1 },
    user1:         { factor: .4,  user: "Rahul Yadav" },
    user2:         { factor: .3,  user: "Rakesh Gupta" },
    creditOfficer: { factor: .25, user: "Sneha Iyer" }
  };
  var scope = LOS.Store.get("dcScope", "all");
  if (!SCOPES[scope]) scope = "all";

  function scaled(obj) {
    var f = SCOPES[scope].factor, out = {};
    $.each(obj, function (k, v) {
      out[k] = Array.isArray(v) ? v.map(function (n) { return Math.round(n * f); }) : Math.max(1, Math.round(v * f));
    });
    return out;
  }

  function scopedRequests() {
    var user = SCOPES[scope].user;
    return user ? REQUESTS.filter(function (r) { return r.by === user; }) : REQUESTS.slice();
  }

  /* ---------------------------------------------------------------- Charts */
  function keys(o) { return Object.keys(o); }
  function values(o) { return keys(o).map(function (k) { return o[k]; }); }

  function fmtDay(iso) {
    return new Intl.DateTimeFormat(LOS.I18n.lang, { day: "numeric", month: "short" }).format(new Date(iso + "T00:00:00"));
  }

  var WIDGETS = {
    // Pie — schemes by days left to expiry
    chartSchemeExpiry: function (ctx) {
      var d = scaled(BASE.schemeExpiry);
      return {
        type: "pie",
        data: {
          labels: keys(d).map(function (k) { return t("dc.expiry." + k); }),
          datasets: [{
            label: t("dc.schemes"),
            data: values(d),
            backgroundColor: [ctx.color("cyan"), ctx.color("navy"), ctx.color("green"), ctx.color("amber")],
            borderColor: ctx.tokens.surface,
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: { layout: { padding: 4 } }
      };
    },

    // Bar — records created this year, by master
    chartRecordSummary: function (ctx) {
      var d = scaled(BASE.recordSummary);
      var cols = [ctx.color("blue"), ctx.color("amber"), ctx.color("green"), ctx.color("purple")];
      return {
        type: "bar",
        data: {
          labels: keys(d).map(function (k) { return t("dc.rec." + k); }),
          datasets: [{
            label: t("dc.records"),
            data: values(d),
            backgroundColor: cols,
            borderRadius: { topLeft: 4, topRight: 4 },
            borderSkipped: "start",
            maxBarThickness: 26
          }]
        },
        options: {
          scales: (function () {
            var s = LOS.charts.axes(ctx);
            s.x.ticks.display = false;     // the legend names each bar
            return s;
          })()
        }
      };
    },

    // Doughnut — processed vs unprocessed reports, total in the centre
    chartReportBucket: function (ctx) {
      var d = scaled(BASE.reportBucket);
      $("#dcReportTotal").text(window.LOS_REGION.fmt.number(d.processed + d.unprocessed));
      return {
        type: "doughnut",
        data: {
          labels: [t("dc.processed") + " (" + d.processed + ")", t("dc.unprocessed") + " (" + d.unprocessed + ")"],
          datasets: [{
            label: t("dc.reports"),
            data: [d.processed, d.unprocessed],
            backgroundColor: [ctx.color("blue"), ctx.color("sky")],
            borderColor: ctx.tokens.surface,
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: { cutout: "68%", layout: { padding: 4 } }
      };
    },

    // Line — end-of-day batch duration
    chartEodTime: function (ctx) {
      var d = BASE.eod;
      return {
        type: "line",
        data: {
          labels: d.dates.map(fmtDay),
          datasets: [{
            label: t("dc.hours"),
            data: d.hours,
            borderColor: ctx.color("navy"),
            backgroundColor: ctx.color("navy"),
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: ctx.tokens.surface,
            pointBorderWidth: 2,
            tension: 0
          }]
        },
        options: {
          layout: { padding: { left: 12, right: 12 } },
          scales: (function () {
            var s = LOS.charts.axes(ctx, { catGrid: true, max: 10 });
            s.y.title = { display: true, text: t("dc.hours"), color: ctx.tokens.muted };
            s.x.ticks.maxRotation = 0;     // keep dates level; Chart.js skips labels if crowded
            return s;
          })()
        }
      };
    },

    // Stacked bar — SMS / Email delivery, users and clients side by side
    chartNotifications: function (ctx) {
      var d = scaled(BASE.notifications);
      var series = [
        ["usersDelivered", "blue", "users"],
        ["usersUndelivered", "sky", "users"],
        ["clientsDelivered", "navy", "clients"],
        ["clientsUndelivered", "gray", "clients"]
      ];
      var scales = LOS.charts.axes(ctx);
      scales.x.stacked = true;
      scales.y.stacked = true;
      return {
        type: "bar",
        data: {
          labels: [t("dc.sms"), t("dc.email")],
          datasets: series.map(function (s) {
            return {
              label: t("dc.notif." + s[0]),
              data: d[s[0]],
              backgroundColor: ctx.color(s[1]),
              stack: s[2],
              maxBarThickness: 26
            };
          })
        },
        options: { interaction: { mode: "index", intersect: false }, scales: scales }
      };
    }
  };

  /* ------------------------------------------------------- Request table */
  var TXN = { "new": "dc.txn.new", update: "dc.txn.update", inactive: "dc.txn.inactive" };
  var STATUS = {
    pending:  { key: "status.pending",  variant: "warning" },
    approved: { key: "status.approved", variant: "success" },
    rejected: { key: "status.rejected", variant: "danger" }
  };

  function fmtDateTime(v) { return window.LOS_REGION.fmt.dateTime(v); }   // "2026-11-18 10:30" → "18-11-2026 10:30 AM"

  // In-grid editing (double-click a cell): Transaction Type (select), kept in the
  // session by LOS.tableStore ("dashboard-configuration-requests", per id).
  // Read-only: ID (row key), master → sub master (cascade), created date-time
  // (not a plain date), created by (drives the Team Viewer scope), status
  // (workflow) and cycle time (calculated).
  var COLUMNS = [
    { key: "id", titleKey: "dc.col.id", sortable: true },
    { key: "master", titleKey: "dc.col.master", sortable: true },
    { key: "subMaster", titleKey: "dc.col.subMaster", sortable: true },
    { key: "txn", titleKey: "dc.col.txn", format: function (v) { return t(TXN[v]); },
      edit: { type: "select", required: true, options: Object.keys(TXN) } },
    { key: "created", titleKey: "dc.col.created", sortable: true,
      format: fmtDateTime, sortValue: function (r) { return r.created; } },
    { key: "by", titleKey: "dc.col.createdBy", sortable: true },
    { key: "status", titleKey: "dc.col.status",
      format: function (v) { return t(STATUS[v].key); },
      render: function (v) {
        return '<span class="los-status los-status--plain los-status--' + STATUS[v].variant + '">' + esc(t(STATUS[v].key)) + "</span>";
      } },
    { key: "cycle", titleKey: "dc.col.cycle", num: true }
  ];

  // Chips double as filters: "All" clears, the others show only that status
  function stats(rows) {
    function by(s) { return function (r) { return r.status === s; }; }
    function count(s) { return rows.filter(by(s)).length; }
    return [
      { labelKey: "pm.all", value: rows.length, variant: "success" },
      { labelKey: "status.pending", value: count("pending"), variant: "warning", filter: by("pending") },
      { labelKey: "status.approved", value: count("approved"), variant: "info", filter: by("approved") },
      { labelKey: "status.rejected", value: count("rejected"), variant: "danger", filter: by("rejected") }
    ];
  }

  var dt;

  /* ---------------------------------------------------- Customize dialog */
  var HIDDEN_KEY = "dcHidden";

  function hiddenWidgets() {
    return (LOS.Store.get(HIDDEN_KEY, "") || "").split(",").filter(Boolean);
  }

  function applyVisibility() {
    var hidden = hiddenWidgets();
    $("[data-widget]").each(function () {
      $(this).prop("hidden", hidden.indexOf($(this).data("widget")) > -1);
    });
    $("#dcCustomizeList input[data-widget-toggle]").each(function () {
      $(this).prop("checked", hidden.indexOf($(this).data("widget-toggle")) === -1);
    });
  }

  function initCustomize() {
    $("#dcCustomizeList").on("change", "input[data-widget-toggle]", function () {
      var hidden = $("#dcCustomizeList input[data-widget-toggle]").filter(function () { return !this.checked; })
        .map(function () { return $(this).data("widget-toggle"); }).get();
      LOS.Store.set(HIDDEN_KEY, hidden.join(","));
      applyVisibility();
    });
    $("#dcCustomizeReset").on("click", function () {
      LOS.Store.set(HIDDEN_KEY, "");
      applyVisibility();
    });
    applyVisibility();
  }

  /* ----------------------------------------------------------- Team scope */
  function syncScopeMenu() {
    $("#dcTeamMenu [data-scope]").each(function () {
      var on = $(this).data("scope") === scope;
      $(this).toggleClass("active", on).attr("aria-current", on ? "true" : null);
    });
  }

  function initScope() {
    syncScopeMenu();
    $("#dcTeamMenu").on("click", "[data-scope]", function (e) {
      e.preventDefault();
      var next = $(this).data("scope");
      if (next === scope) return;
      scope = next;
      LOS.Store.set("dcScope", scope);
      syncScopeMenu();
      LOS.charts.refresh();
      dt.setData(scopedRequests());
      if (LOS.toast) LOS.toast({ type: "info", message: t("dash.teamShowing") + " " + $(this).text().trim(), delay: 2500 });
    });
  }

  /* --------------------------------------------------------- Collapse */
  function initCollapse() {
    var $btn = $("#dcCollapseBtn");
    $("#dcCharts")
      .on("hide.bs.collapse", function () { $btn.find("[data-i18n]").attr("data-i18n", "dash.expand").text(t("dash.expand")); })
      .on("show.bs.collapse", function () { $btn.find("[data-i18n]").attr("data-i18n", "dash.collapse").text(t("dash.collapse")); });
  }

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    initCustomize();
    initScope();
    initCollapse();
    dt = $("#dcRequestTable").losDatatable({
      columns: COLUMNS,
      data: scopedRequests(),
      pageSize: 10,
      exportName: "configuration-requests",
      rowKey: "id",
      store: "dashboard-configuration-requests",
      tableClass: "los-table--hover los-table--compact",
      stats: stats
    }).data("losDatatable");
    $.each(WIDGETS, function (id, factory) { LOS.charts.create(id, factory); });
  });

})(window.jQuery, window);
