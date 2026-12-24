/* =============================================================================
 * LOS — WORKLIST (queue tabs + datatable)
 * -----------------------------------------------------------------------------
 * Shared by the dashboard and the UI-kit page.
 *
 *   <ul class="los-tabs" role="tablist" id="myTabs">
 *     <li role="presentation"><button type="button" class="los-tabs__link active" role="tab"
 *         aria-selected="true" data-queue="new"><span data-i18n="wl.new"></span>
 *         <span class="los-count" data-count="new"></span></button></li> …
 *   </ul>
 *   <div id="myTable" role="tabpanel"></div>
 *
 *   LOS.worklist.mount({ tabs: "#myTabs", table: "#myTable", tableClass: "los-table--hover los-table--compact" });
 *
 * Data: LOS.worklist.queues (mock). Replace with an API call per queue
 * (e.g. GET /api/worklist?queue=wip) and pass the rows to dt.setData().
 * Requires: jQuery, app.js, components/datatable.js.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};

  function pad(n) { return String(n).padStart(2, "0"); }

  /* ------------------------------------------------------------- Mock data */
  // Deterministic pseudo-random generator so the demo looks the same every load
  var seed = 7;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }

  var NAMES = ["Naresh Saljan", "Andrew Conell", "Kevin Flanagan", "Gill Lopes", "Ava Cohen", "Charlotte Cole",
    "Dimple Jacob", "Kevin Hudson", "Sophie Backham", "Ahmed Al Mansouri", "Maria Gonzalez", "Rahul Sharma",
    "Fatima Hassan", "Priya Nair", "Carlos Mendoza", "Layla Ibrahim", "John Carter", "Omar Haddad"];
  var PRODUCTS = {
    "Home Loan": ["New Home Loan", "Home Improvement", "Plot Loan"],
    "Auto Loan": ["Car Loan", "Vehicle Loan", "Two Wheeler Loan"],
    "Personal Loan": ["Salaried PL", "Top-up Loan"]
  };
  var STAGES = {
    "new": ["App Data Entry", "Data Check", "Offering"],
    wip: ["Underwriting", "Credit Appraisal", "Verification"],
    kiv: ["Kept In View"],
    "return": ["Returned to RM", "Returned to Branch"]
  };
  var LOCATIONS = ["Mumbai", "Thane", "Pune", "Navi Mumbai", "Dubai"];
  var COUNTS = { "new": 50, wip: 1, kiv: 4, "return": 4 };

  var appNo = 11281;
  var QUEUES = {};
  $.each(COUNTS, function (queue, count) {
    QUEUES[queue] = [];
    for (var i = 0; i < count; i++) {
      var product = pick(Object.keys(PRODUCTS));
      var day = 1 + Math.floor(rand() * 27);
      var hh = 9 + Math.floor(rand() * 9), mm = Math.floor(rand() * 60);
      QUEUES[queue].push({
        appNo: appNo++,
        customer: pick(NAMES),
        product: product,
        subProduct: pick(PRODUCTS[product]),
        stage: pick(STAGES[queue]),
        location: pick(LOCATIONS),
        amount: (5 + Math.floor(rand() * 76)) * 100000,
        employment: rand() > .25 ? "Salaried" : "Self Employed",
        since: new Date(2026, 10, day, hh, mm),
        cycleSecs: Math.floor(rand() * 72 * 3600),
        beyondTat: rand() < .3
      });
    }
  });

  // Rows with an href open the application on click (demo: only Priya Nair's
  // application 11281 has screens behind it — basic-info / personal-info).
  $.each(QUEUES["new"], function (i, r) {
    if (r.appNo === 11281) r.href = "basic-info.html";
  });

  /* --------------------------------------------------------------- Columns */

  var COLUMNS = [
    { key: "appNo", titleKey: "col.appNo", cellClass: function (r) { return r.beyondTat ? "is-alert" : ""; } },
    { key: "customer", titleKey: "col.customer" },
    { key: "product", titleKey: "col.product" },
    { key: "subProduct", titleKey: "col.subProduct" },
    { key: "stage", titleKey: "col.stage" },
    { key: "location", titleKey: "col.location" },
    { key: "amount", titleKey: "col.amount", format: function (v) { return window.LOS_REGION.fmt.number(v); } },
    { key: "employment", titleKey: "col.employment" },
    { key: "since", titleKey: "col.since", format: function (d) {
        return window.LOS_REGION.fmt.dateTime(d);
      }, sortValue: function (r) { return r.since.getTime(); } },
    { key: "cycleSecs", titleKey: "col.cycle", format: function (s) {
        return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
      } }
  ];

  // Chips double as filters: "Total" clears, the others split by TAT
  function stats(rows) {
    var beyond = rows.filter(function (r) { return r.beyondTat; }).length;
    return [
      { labelKey: "wl.total", value: rows.length, variant: "info" },
      { labelKey: "wl.withinTat", value: rows.length - beyond, variant: "warning", filter: function (r) { return !r.beyondTat; } },
      { labelKey: "wl.beyondTat", value: beyond, variant: "danger", filter: function (r) { return r.beyondTat; } }
    ];
  }

  /* ----------------------------------------------------------------- Mount */
  //   opts.queues  { new: [...], wip: [...], kiv: [...], return: [...] } — real rows
  //                (the dashboard); defaults to the mock QUEUES (UI kit page).
  //   dt.setQueues(queues) swaps the rows later (e.g. Team Viewer scope).
  function mount(opts) {
    opts = $.extend({ queue: "new", pageSize: 10, tableClass: "los-table--hover" }, opts);
    var $tabs = $(opts.tabs);
    var $table = $(opts.table);
    var queues = opts.queues || QUEUES;
    var current = opts.queue;

    function counts() {
      $tabs.find("[data-count]").each(function () {
        $(this).text(pad((queues[$(this).attr("data-count")] || []).length));
      });
    }
    counts();

    $table.losDatatable({
      columns: COLUMNS,
      data: queues[opts.queue] || [],
      pageSize: opts.pageSize,
      tableClass: opts.tableClass,
      exportName: opts.queue + "-applications",
      stats: stats,
      rowKey: "appNo",
      rowClass: function (r) { return r.href ? "is-clickable" : ""; },
      // Read-only (SF-64): a click opens the application
      onRowClick: function (r) { if (r.href) window.location.href = r.href; }
    });
    var dt = $table.data("losDatatable");

    $tabs.on("click", "[data-queue]", function () {
      var q = $(this).data("queue");
      $tabs.find("[data-queue]").removeClass("active").attr("aria-selected", "false");
      $(this).addClass("active").attr("aria-selected", "true");
      current = q;
      dt.opts.exportName = q + "-applications";
      dt.setData(queues[q] || []);
    });

    dt.setQueues = function (next) {
      queues = next;
      counts();
      dt.setData(queues[current] || []);
    };

    return dt;
  }

  LOS.worklist = { queues: QUEUES, columns: COLUMNS, mount: mount };

})(window.jQuery, window);
