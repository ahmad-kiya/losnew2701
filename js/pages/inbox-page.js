/* =============================================================================
 * PAGE — Inbox (views/inbox.html) · BRD §14.1
 * -----------------------------------------------------------------------------
 * Open applications. A converted lead is allocated to the user who converted
 * it; reallocation is done by a manager (Manual Reallocation, not built).
 * Tabs (SF-63): All · My Queue (allocated to me) · Return (sent back from a
 * later stage) · Within TAT · Beyond TAT. The list opens on All.
 * Flag column: a personal follow-up marker per application, kept for the
 * session in LOS.tableStore ("inbox-flags:<user>", by application number;
 * OQ-78). Priority column: High / Medium / Low from the lead (none = Medium;
 * OQ-77). The Role column names the role that works the current step (SF-52).
 * Read-only grid (SF-64). Clicking an application opens its Basic Details
 * (basic-info.html, SF-50), a newly converted one too (SF-136: the read-only
 * customer view step of SF-66 is skipped). After Lead Basic Info converts a lead (SF-49), a
 * one-time message names the new application and its row is highlighted.
 * Tile / Grid switch (page header): Tile View shows the same rows (search,
 * queue chip and sort apply) as cards in High / Medium / Low priority lanes;
 * the page always opens on Grid View.
 * Data: js/pages/app-data.js (LOS_APP) over the lead store.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var fmt = A.fmt;

  var TYPE_VARIANT = { "new": "info", topUp: "success", tranche: "warning", restructure: "danger", creditReview: "" };
  var PRIORITY = {
    high:   { rank: 1, variant: "danger" },
    medium: { rank: 2, variant: "warning" },
    low:    { rank: 3, variant: "" }
  };
  var FLAG_ICON = LOS.icon("flag", { size: "sm" });
  var FLAG_ICON_ON = LOS.icon("flag", { size: "sm", filled: true });

  // Every application, a newly converted one too, opens its Basic Details (SF-50, SF-136)
  function appHref(appId) {
    return "basic-info.html?app=" + encodeURIComponent(appId);
  }
  function flagStore() { return "inbox-flags:" + LD.currentUser(); }

  // One-time message from Lead Basic Info (SF-49): { lead, app, officer }
  var FLASH_KEY = "los.inbox.flash";
  function takeFlash() {
    try {
      var f = JSON.parse(window.sessionStorage.getItem(FLASH_KEY) || "null");
      window.sessionStorage.removeItem(FLASH_KEY);
      return f && f.app ? f : null;
    } catch (e) { return null; }
  }

  var COLUMNS = [
    { key: "flagged", titleKey: "inbox.col.flag", filter: false,
      format: function (v) { return v ? t("inbox.flagged") : ""; },
      sortValue: function (r) { return r.flagged ? 0 : 1; },
      render: function (v) {
        var label = esc(t(v ? "inbox.unflag" : "inbox.flag"));
        return '<button type="button" class="los-flag" data-inbox-flag aria-pressed="' + !!v + '" title="' + label + '" aria-label="' + label + '">' +
          (v ? FLAG_ICON_ON : FLAG_ICON) + "</button>";
      } },
    { key: "appId", titleKey: "inbox.col.appNo",
      cellClass: function (r) { return r.beyondTat ? "is-alert" : ""; },
      render: function (v) { return '<a href="' + appHref(v) + '">' + esc(v) + "</a>"; } },
    { key: "priority", titleKey: "inbox.col.priority", center: true,
      format: function (v) { return t("priority." + v); },
      sortValue: function (r) { return PRIORITY[r.priority].rank; },
      render: function (v) {
        return '<span class="los-status los-status--plain los-status--fixed' +(PRIORITY[v].variant ? " los-status--" + PRIORITY[v].variant : "") + '">' + esc(t("priority." + v)) + "</span>";
      } },
    { key: "nameUpper", titleKey: "ll.col.name" },
    { key: "mobileFull", titleKey: "ll.col.mobile" },
    { key: "branchName", titleKey: "lead.branch" },
    { key: "idType", titleKey: "lead.idType", format: function (v) { return v ? t("lead.idType." + v) : ""; } },
    { key: "idNumber", titleKey: "inbox.col.id" },
    { key: "productName", titleKey: "lead.product" },
    { key: "subProductName", titleKey: "lead.subProduct" },
    { key: "schemeName", titleKey: "lead.scheme" },
    { key: "appDate", titleKey: "inbox.col.appDate", format: fmt.dateTime, sortValue: function (r) { return r.appDate.getTime(); } },
    { key: "appType", titleKey: "lead.appType",
      format: function (v) { return t("lead.appType." + v); },
      render: function (v) {
        return '<span class="los-status los-status--plain' + (TYPE_VARIANT[v] ? " los-status--" + TYPE_VARIANT[v] : "") + '">' + esc(t("lead.appType." + v)) + "</span>";
      } },
    { key: "createdBy", titleKey: "inbox.col.leadCreatedBy" },
    { key: "allocatedTo", titleKey: "inbox.col.allocatedTo" },
    { key: "role", titleKey: "inbox.col.role", format: function (v) { return v ? t("role." + v) : ""; } },
    { key: "stageId", titleKey: "inbox.col.stage",
      format: function (v) { return t("appStage." + v); },
      render: function (v, r) {
        return esc(t("appStage." + v)) + (r.returned ? ' <span class="los-status los-status--plain los-status--danger">' + esc(t("appStatus.return")) + "</span>" : "");
      } },
    { key: "pct", titleKey: "inbox.col.completed", num: true,
      format: function (v) { return v + "%"; },
      render: function (v) {
        return '<span class="app-pct"><span class="los-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + v +
          '" aria-label="' + esc(t("inbox.col.completed")) + '"><span class="los-progress__bar" style="width:' + v + '%"></span></span>' +
          "<span>" + v + "%</span></span>";
      } },
    { key: "convertedAt", titleKey: "inbox.col.convertedOn", format: fmt.date, sortValue: function (r) { return r.convertedAt.getTime(); } }
  ];

  function toRow(v) {
    return $.extend({}, v, {
      flagged: false,
      priority: PRIORITY[v.lead.priority] ? v.lead.priority : "medium",
      nameUpper: v.name.toUpperCase(),
      idType: v.lead.idType,
      idNumber: v.lead.idNumber,
      createdBy: v.lead.createdBy || "",
      stageId: v.stage.id,
      returned: !!v.timeline.returned
    });
  }

  function mine(r) { return r.allocatedTo === LD.currentUser(); }
  function returned(r) { return r.returned; }
  function within(r) { return !r.beyondTat; }
  function beyond(r) { return r.beyondTat; }

  // Tabs: All · My Queue · Return · Within TAT · Beyond TAT (index 1 = My Queue)
  function stats(rows) {
    return [
      { labelKey: "pm.all", value: rows.length, variant: "success" },
      { labelKey: "inbox.mine", value: rows.filter(mine).length, variant: "info", filter: mine },
      { labelKey: "inbox.return", value: rows.filter(returned).length, variant: "danger", filter: returned },
      { labelKey: "wl.withinTat", value: rows.filter(within).length, variant: "warning", filter: within },
      { labelKey: "wl.beyondTat", value: rows.filter(beyond).length, variant: "danger", filter: beyond }
    ];
  }

  /* ----------------------------------------------------------- Tile view */
  // Lanes by priority (High · Medium · Low). Each tile: Application No., stage,
  // name, loan amount, product, priority, TAT (due in / beyond), allocated user and date.
  var LANES = ["high", "medium", "low"];

  function currency() { return (LD.CURRENCIES || [])[0] || ""; }
  function amountText(r) {
    var n = Number(r.lead.amount) || 0;
    return window.LOS_REGION.fmt.whole(n, true);   // ₹ and lakh / crore grouping
  }
  function tatText(r) {
    var tat = r.stage.tat * A.H, elapsed = r.timeline.current.elapsed || 0;
    return r.beyondTat
      ? t("inbox.tile.beyond").replace("{d}", fmt.dur(elapsed - tat))
      : t("inbox.tile.dueIn").replace("{d}", fmt.dur(tat - elapsed));
  }

  function tileHtml(r, flash) {
    var p = PRIORITY[r.priority];
    var flagLabel = esc(t(r.flagged ? "inbox.unflag" : "inbox.flag"));
    return '<article class="inbox-tile' + (r.beyondTat ? " is-alert" : "") + (flash && String(r.appId) === String(flash.app) ? " is-selected" : "") +
      '" data-app="' + esc(r.appId) + '">' +
      '<div class="inbox-tile__row"><a class="inbox-tile__id" href="' + appHref(r.appId) + '">' + esc(r.appId) + "</a>" +
        '<span class="inbox-tile__stage">' + esc(t("appStage." + r.stageId)) +
          (r.returned ? ' <span class="los-status los-status--plain los-status--danger">' + esc(t("appStatus.return")) + "</span>" : "") +
          '<button type="button" class="los-flag" data-inbox-flag aria-pressed="' + !!r.flagged + '" title="' + flagLabel + '" aria-label="' + flagLabel + '">' +
            (r.flagged ? FLAG_ICON_ON : FLAG_ICON) + "</button></span></div>" +
      '<div class="inbox-tile__row"><span class="inbox-tile__name" title="' + esc(r.nameUpper) + '">' + esc(r.nameUpper) + "</span>" +
        '<span class="inbox-tile__amount">' + esc(amountText(r)) + "</span></div>" +
      '<div class="inbox-tile__product">' + esc(r.subProductName || r.productName) + "</div>" +
      '<div class="inbox-tile__row"><span class="los-status los-status--plain los-status--fixed' + (p.variant ? " los-status--" + p.variant : "") + '">' + esc(t("priority." + r.priority)) + "</span>" +
        '<span class="inbox-tile__tat' + (r.beyondTat ? " is-beyond" : "") + '">' + esc(tatText(r)) + "</span></div>" +
      '<div class="inbox-tile__row inbox-tile__foot"><span>' + esc(r.allocatedTo) + "</span><span>" + esc(fmt.dateTime(r.appDate)) + "</span></div>" +
      "</article>";
  }

  function renderTiles(el, rows, flash) {
    el.innerHTML = LANES.map(function (lane) {
      var list = rows.filter(function (r) { return r.priority === lane; });
      return '<section class="inbox-lane inbox-lane--' + lane + '">' +
        '<header class="inbox-lane__head"><h2 class="inbox-lane__title">' + esc(t("inbox.tile.lane").replace("{p}", t("priority." + lane))) + "</h2>" +
          '<span class="inbox-lane__count">' + esc(t("inbox.tile.cases").replace("{n}", list.length)) + "</span></header>" +
        '<div class="inbox-lane__list">' +
          (list.length ? list.map(function (r) { return tileHtml(r, flash); }).join("") : '<p class="inbox-lane__empty">' + esc(t("inbox.tile.empty")) + "</p>") +
        "</div></section>";
    }).join("");
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    // Loan summary cards above the table (js/components/loan-summary.js, moved from the Dashboard)
    var summaryEl = document.getElementById("inboxSummary");
    LOS.loanSummary.render(summaryEl);
    $(document).on("los:languagechange", function () { LOS.loanSummary.render(summaryEl); });

    // Work queue: disbursed / declined applications leave the Inbox (Overview, search and Customer 360 still show them)
    var flash = takeFlash();
    var rows = A.all().filter(function (v) { return v.open; }).map(toRow).sort(function (a, b) { return b.appDate - a.appDate; });
    if (LOS.tableStore) rows = LOS.tableStore.apply(flagStore(), rows, "appId");

    var $table = $("#inboxTable").losDatatable({
      columns: COLUMNS,
      data: rows,
      pageSize: 10,
      exportName: "inbox",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      selectable: false,
      rowClass: function (r) { return "is-clickable" + (flash && String(r.appId) === String(flash.app) ? " is-selected" : ""); },
      onRowClick: function (row, e) {
        if ($(e.target).closest("a").length) return; // the Application No. link navigates itself
        window.location.href = appHref(row.appId);
      },
      rowKey: "appId"
    });
    var dt = $table.data("losDatatable");

    // Tile view (same rows as the grid: search + queue chip + sort)
    var tilesEl = document.getElementById("inboxTiles");
    var $tiles = $(tilesEl);
    var view = "grid";
    function tiles() { return view === "tiles"; }
    function drawTiles() {
      if (!tiles()) return;
      tilesEl.hidden = $table.hasClass("is-collapsed");
      renderTiles(tilesEl, dt.filteredRows(), flash);
    }
    function setView(v) {
      view = v === "tiles" ? "tiles" : "grid";
      $("[data-inbox-view]").each(function () { this.setAttribute("aria-pressed", String(this.getAttribute("data-inbox-view") === view)); });
      $table.toggleClass("los-dt--tiles", tiles());
      tilesEl.hidden = !tiles();
      if (tiles()) drawTiles(); else { tilesEl.innerHTML = ""; dt.refresh(); }
    }
    $(document).on("click", "[data-inbox-view]", function () { setView(this.getAttribute("data-inbox-view")); });
    $table.on("input", ".los-dt__search input", drawTiles);
    $table.on("los:dt:statfilter los:table:toggle", drawTiles);
    $(document).on("los:languagechange", drawTiles);

    // Tile click opens the application (the Application No. link and the flag handle themselves)
    $tiles.on("click", ".inbox-tile", function (e) {
      if ($(e.target).closest("a, button").length) return;
      window.location.href = appHref(this.getAttribute("data-app"));
    });

    // Flag / unflag, in the grid or on a tile (the datatable does not open the row on a button click)
    function toggleFlag(row) {
      row.flagged = !row.flagged;
      if (LOS.tableStore) LOS.tableStore.set(flagStore(), row.appId, "flagged", row.flagged);
    }
    $table.on("click", "[data-inbox-flag]", function (e) {
      e.preventDefault();
      var rowId = $(this).closest(".ag-row").attr("row-id");
      var node = rowId && dt.api.getRowNode(rowId), row = node && node.data;
      if (!row) return;
      toggleFlag(row);
      dt.refresh();
      $table.find('.ag-row[row-id="' + rowId + '"] [data-inbox-flag]').first().trigger("focus");
    });
    $tiles.on("click", "[data-inbox-flag]", function (e) {
      e.preventDefault();
      var appId = $(this).closest(".inbox-tile").attr("data-app");
      var row = dt.rows.filter(function (r) { return String(r.appId) === appId; })[0];
      if (!row) return;
      toggleFlag(row);
      drawTiles();
      $tiles.find('.inbox-tile[data-app="' + appId + '"] [data-inbox-flag]').first().trigger("focus");
    });

    if (flash) {
      LOS.toast({ type: "success", title: t("lead.convertTitle"), delay: 6000,
        message: t("lead.converted").replace("{lead}", flash.lead).replace("{app}", flash.app).replace("{officer}", flash.officer) });
    }
  });

})(window.jQuery, window);
