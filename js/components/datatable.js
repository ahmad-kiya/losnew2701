/* =============================================================================
 * LOS — DATATABLE (jQuery plugin on AG Grid Community)
 * -----------------------------------------------------------------------------
 * The grid itself (rows, sorting, paging, row selection, RTL) is AG Grid
 * Community 33 (window.agGrid, loaded from the CDN before this file). The LOS
 * toolbar around it stays our own: search, stats chips, export (CSV / Excel /
 * PDF-print, plus Text and XML on request: exports: ["csv", "xls", "pdf", "txt", "xml"]),
 * page size, the pager and the expand / collapse arrow.
 *
 *   $("#myTable").losDatatable({
 *     columns: [
 *       { key: "id",     titleKey: "col.appNo", sortable: true,
 *         cellClass: function (row) { return row.late ? "is-alert" : ""; } },
 *       { key: "amount", titleKey: "col.amount", num: true,
 *         format: function (v) { return v.toLocaleString(); } },        // plain text
 *       { key: "status", title: "Status",
 *         render: function (v, row) { return "<span class='los-status'>" + v + "</span>"; } } // HTML
 *       // center: true → header and cells centred (short pills, e.g. Inbox Priority)
 *       // width: 340 → fixed starting width (not auto-sized; still grows to fill spare room)
 *       // wrap: 3 → text wraps up to 3 lines (row grows); longer text is cut with "…"
 *       //   and shows in full in a popover on hover / focus (e.g. Notes Manager, Note)
 *       // highlight: true → tinted column, header and cells (e.g. Notes Manager, Processing Stage)
 *     ],
 *     data: rows,
 *     pageSize: 10,
 *     exportName: "applications",
 *     stats: function (rows) { return [{ labelKey: "wl.total", value: rows.length }]; }
 *   });
 *
 * Column menu: a ⋮ button in every header (AG Grid's own menu is Enterprise-only):
 *   sort, pin left / right, autosize, hide, Filter… (AG Grid Community text /
 *   number filter on the shown text / the number; not on Sr No / Actions, or
 *   { filter: false } on a column) and Reset columns. Alt + ↓ opens it from a header.
 *
 * Row click: { onRowClick: function (row, event) {…}, rowClass: → "is-clickable" }.
 *   Fires on a click anywhere in the row (not on the selection checkbox) and on
 *   Enter in a focused cell, so rows that navigate also work from the keyboard.
 *
 * Stat filters: stats chips are clickable buttons. A chip with
 *   filter: function (row) { return bool; }  narrows the table to matching
 *   rows; a chip without one (e.g. "All" / "Total") clears the filter, as does
 *   clicking the active chip again. Counts are computed on the searched rows,
 *   so they stay put while a chip is active. The element triggers
 *   "los:dt:statfilter" with (event, index|null).
 *
 *   var dt = $("#myTable").data("losDatatable");
 *   dt.setData(newRows);   // e.g. on tab change / API response
 *
 * Expand / collapse: every table gets an arrow toggle at the top — docked at the
 *   end of .page-header__actions when the table directly follows a .page-header,
 *   at the end of the tab row when it directly follows a .los-tabs-bar,
 *   in { toggleDock: "#selector" } when given (a docked toggle of a table inside a
 *   tab pane only shows while that tab is active),
 *   otherwise in a slim bar above the toolbar — that hides the table + pager. Opt out with
 *   { collapsible: false }; start closed with { collapsed: true }. The body
 *   triggers "los:table:toggle" with (event, expanded). Behaviour: js/components/ui.js.
 *
 * Row selection:  { selectable: true, rowKey: "id" }  → checkbox column with
 *   select-all (current page). dt.getSelected() returns the rows; the element
 *   triggers "los:dt:select" with (event, selectedRows) on every change.
 *
 * Export serialisers are plain functions on LOS.dtFormats (csv / txt / xml),
 * unit tested in tests/export-formats.test.js. { exportTitle } heads TXT / XML.
 *
 * Text from `format` is escaped; `render` output is trusted HTML — only use it
 * with values you control or escape yourself (LOS.util.escapeHtml).
 * Look: AG Grid's default Quartz theme (light / dark follows the app).
 * The grid is rebuilt on a language change (RTL, headers); sort, page and
 * selection are kept.
 * Rows in the DOM: "#id .ag-center-cols-container .ag-row" (tests).
 * Future React: <AgGridReact> with the same column model.
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  // A toggle docked outside its table (page header, tab row) only shows while
  // the table's tab pane — if it sits in one — is the active tab
  function syncDockedToggles() {
    $(".los-table-toggle--docked").each(function () {
      var body = document.getElementById(this.getAttribute("aria-controls"));
      var pane = body && $(body).closest(".tab-pane")[0];
      this.hidden = !!pane && !pane.classList.contains("active");
    });
  }
  $(document).on("shown.bs.tab", syncDockedToggles);

  var DEFAULTS = {
    columns: [],
    data: [],
    pageSize: 10,
    pageSizes: [5, 10, 25, 50],
    toolbar: true,        // false → no search / stats / export / page-size row
    searchable: true,
    exports: ["csv", "xls", "pdf"],   // also "txt" (fixed-width text) and "xml"
    exportName: "export",
    exportTitle: null,    // title line in TXT / XML exports (default: exportName)
    stats: null,          // function(searchedRows) -> [{ labelKey|label, value, variant?, filter? }]
                          //   variant: "info" | "warning" | "danger" → rendered as a coloured pill
                          //   filter: function(row) -> bool; clicking the chip shows only matching rows
    tableClass: "los-table--hover", // kept for compatibility; the default AG Grid theme ignores it
    collapsible: true,    // arrow toggle that expands / collapses the table body
    collapsed: false,     // initial state when collapsible
    toggleDock: null,     // selector / element to put the toggle in (e.g. the page header actions)
    selectable: true,     // leading checkbox column + select-all (false: none, e.g. a radio-pick table)
    rowKey: "id",         // unique row field: selection, store edits (used only when the page sets it)
    rowClass: null,       // function(row) -> string
    onRowClick: null,     // function(row, event)
    rowDrag: true,        // drag handle on the first column (only while not sorted / filtered)
    columnDrag: true,     // drag headers to reorder columns
    onEdit: null,         // function(row, key, value, oldValue) -> undefined | false | "error text / key"
    store: null           // LOS.tableStore name: edits kept per rowKey (static lists without a store)
  };

  // Rows without a page-given key get a stable id per row object
  var rowIds = typeof WeakMap === "function" ? new WeakMap() : null, rowSeq = 0;
  function objectId(r) {
    if (!rowIds || !r || typeof r !== "object") return "r" + (++rowSeq);
    if (!rowIds.has(r)) rowIds.set(r, "r" + (++rowSeq));
    return rowIds.get(r);
  }

  var EDITORS = { text: "agTextCellEditor", number: "agNumberCellEditor", date: "agDateStringCellEditor", select: "agSelectCellEditor" };

  function isBlank(v) { return v === null || v === undefined || String(v).trim() === ""; }

  /* ------------------------------------------- Edit checks (pure)
   * edit = { type: "text"|"number"|"date"|"select", required, min, max, maxLength,
   *          validate: function(value, row) -> null | "locale key or text" }
   * Returns null when the value is fine, else { key, vars } for the message. */
  function coerceEdit(edit, v) {
    var type = (edit && edit.type) || "text";
    if (type === "number") {
      if (isBlank(v)) return null;
      var n = typeof v === "number" ? v : Number(String(v).replace(/,/g, ""));
      return isFinite(n) ? n : NaN;
    }
    if (v === null || v === undefined) return type === "select" ? v : "";
    return typeof v === "string" ? v.trim() : v;
  }
  function checkEdit(edit, v, row) {
    edit = edit || {};
    if (edit.required && isBlank(v)) return { key: "dt.edit.required" };
    if (edit.type === "number" && typeof v === "number" && isNaN(v)) return { key: "dt.edit.number" };
    if (edit.type === "number" && typeof v === "number" &&
        ((edit.min !== undefined && v < edit.min) || (edit.max !== undefined && v > edit.max))) {
      return { key: "dt.edit.range", vars: { min: edit.min !== undefined ? edit.min : "−∞", max: edit.max !== undefined ? edit.max : "∞" } };
    }
    if (edit.maxLength && typeof v === "string" && v.length > edit.maxLength) return { key: "dt.edit.tooLong", vars: { max: edit.maxLength } };
    if (edit.type === "select" && !isBlank(v) && edit.options) {
      var opts = typeof edit.options === "function" ? edit.options(row) : edit.options;
      if (opts.indexOf(v) < 0) return { key: "dt.edit.option" };
    }
    if (typeof edit.validate === "function") {
      var msg = edit.validate(v, row);
      if (msg) return { key: msg };
    }
    return null;
  }
  window.LOS = window.LOS || {};
  window.LOS.dtEdit = { coerce: coerceEdit, check: checkEdit };

  // Chevron drawn pointing down; CSS turns it up while the table is expanded
  var TOGGLE_ICON = LOS.icon("expand_more");
  var EXPORT_ICONS = { csv: "Csv.svg", xls: "Excel.svg", pdf: "Pdf.svg", txt: "Txt.svg", xml: "Xml.svg" };
  var EXPORT_KEYS = { csv: "dt.exportCsv", xls: "dt.exportXls", pdf: "dt.exportPdf", txt: "dt.exportTxt", xml: "dt.exportXml" };
  var uid = 0;

  function t(key, vars) {
    var s = window.LOS && window.LOS.I18n ? window.LOS.I18n.t(key) : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return s;
  }

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ------------------------------------------- Export serialisers (pure)
   * m = { head: [column titles], body: [[cell text]] } */
  var FORMATS = {
    csv: function (m) {
      return [m.head].concat(m.body).map(function (r) {
        return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\r\n");
    },
    // Fixed-width text: title, header, a rule under it, one line per row
    txt: function (m, title) {
      var rows = [m.head].concat(m.body).map(function (r) {
        return r.map(function (v) { return String(v === null || v === undefined ? "" : v).replace(/\s+/g, " "); });
      });
      var widths = m.head.map(function (h, i) {
        return Math.max.apply(null, rows.map(function (r) { return (r[i] || "").length; }));
      });
      function cell(v, i, last) { return last ? v : v + new Array(widths[i] - v.length + 1).join(" "); }
      function line(r) { return r.map(function (v, i) { return cell(v, i, i === r.length - 1); }).join("  ").replace(/\s+$/, ""); }
      var out = rows.map(line);
      out.splice(1, 0, widths.map(function (w) { return new Array(w + 1).join("-"); }).join("  "));
      return (title ? title + "\r\n\r\n" : "") + out.join("\r\n") + "\r\n";
    },
    // <report name="…" rows="n"><row><field name="Column title">value</field>…</row>…</report>
    xml: function (m, name) {
      function x(v) {
        return String(v === null || v === undefined ? "" : v)
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
          .replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]; });
      }
      return '<?xml version="1.0" encoding="UTF-8"?>\n<report name="' + x(name) + '" rows="' + m.body.length + '">\n' +
        m.body.map(function (r) {
          return "  <row>\n" + r.map(function (v, i) {
            return '    <field name="' + x(m.head[i]) + '">' + x(v) + "</field>";
          }).join("\n") + "\n  </row>\n";
        }).join("") + "</report>\n";
    }
  };
  window.LOS = window.LOS || {};
  window.LOS.dtFormats = FORMATS;

  /* ---------------------------------------------------- AG Grid theme
   * AG Grid's default Quartz theme as shipped, with two links to the app:
   * - light / dark follows the app (data-ag-theme-mode on <body>, read by
   *   AG Grid's colorSchemeVariable), so the grid is never white on a dark page;
   * - the page font: Quartz's IBM Plex Sans has no Arabic letters, so Arabic
   *   words broke apart in AR (and AG Grid no longer fetches it from Google). */
  var theme = null;
  function gridTheme() {
    if (!theme) theme = window.agGrid.themeQuartz.withPart(window.agGrid.colorSchemeVariable).withParams({ fontFamily: "inherit" });
    return theme;
  }

  function syncGridMode() {
    if (document.body) document.body.setAttribute("data-ag-theme-mode", document.documentElement.getAttribute("data-bs-theme") === "dark" ? "dark" : "light");
  }
  $(document).on("los:themechange", syncGridMode);

  /* -------------------------------------------------------- Column menu
   * AG Grid's own column menu is Enterprise-only, so every header gets an LOS
   * ⋮ button instead, built on free Community calls: sort, pin, autosize,
   * hide, filter (AG Grid's Community filter popup) and reset. Keyboard:
   * Alt + ↓ on a header opens it; ↑ / ↓ move, Esc closes. */
  var MENU_ICON = LOS.icon("more_vert");

  // AG Grid's default header template (v33), plus the ⋮ button. The container
  // is row-reverse, so the first child shows at the end of the header.
  function headerTemplate() {
    return '<div class="ag-cell-label-container" role="presentation">' +
      '<button type="button" class="los-col-menu-btn" data-los-col-menu aria-haspopup="menu" aria-expanded="false" title="' +
        esc(t("dt.menu")) + '" aria-label="' + esc(t("dt.menu")) + '">' + MENU_ICON + "</button>" +
      '<span data-ref="eMenu" class="ag-header-icon ag-header-cell-menu-button" aria-hidden="true"></span>' +
      '<span data-ref="eFilterButton" class="ag-header-icon ag-header-cell-filter-button" aria-hidden="true"></span>' +
      '<div data-ref="eLabel" class="ag-header-cell-label" role="presentation">' +
        '<span data-ref="eText" class="ag-header-cell-text"></span>' +
        '<span data-ref="eFilter" class="ag-header-icon ag-header-label-icon ag-filter-icon" aria-hidden="true"></span>' +
        '<ag-sort-indicator data-ref="eSortIndicator"></ag-sort-indicator>' +
      "</div></div>";
  }

  var $openMenu = null;
  function closeColMenu(focusBack) {
    if (!$openMenu) return;
    var btn = $openMenu.data("btn");
    $openMenu.remove();
    $openMenu = null;
    $(btn).attr("aria-expanded", "false");
    if (focusBack && btn && document.body.contains(btn)) btn.focus();
  }
  $(document).on("mousedown", function (e) {
    if ($openMenu && !$(e.target).closest(".los-col-menu, [data-los-col-menu]").length) closeColMenu();
  });
  $(window).on("resize", function () { closeColMenu(); });
  $(document).on("los:languagechange", function () { closeColMenu(); });

  function Datatable(el, options) {
    this.$el = $(el);
    this.opts = $.extend({}, DEFAULTS, options);
    this.id = "losdt" + (++uid);
    this.keyed = !!(options && options.rowKey);
    this.rows = this.withStore(this.opts.data);
    this.state = { query: "", statIndex: null, pageSize: this.opts.pageSize };
    this.api = null;
    this.build();
    this.mount();
    this.renderStats();

    var self = this;
    this.bindClampPopover();
    $(document).on("los:languagechange." + this.id, function () {
      self.translateStatic();
      self.remount();
      self.renderStats();
    });
  }

  Datatable.prototype = {
    /* ---------------------------------------------------------- Public API */
    setData: function (rows) {
      if (this.api) this.api.stopEditing(true);
      this.rows = this.withStore(rows);
      this._stat = this.activeStat();
      this._quiet = true;
      this.api.setGridOption("rowData", this.rows);
      this.api.deselectAll();
      this._quiet = false;
      this.api.paginationGoToFirstPage();
      this.renderStats();
      this.afterChange();
      if (this.opts.selectable) this.$el.trigger("los:dt:select", [[]]);
    },

    /** Selected rows (selectable tables only) */
    getSelected: function () {
      return this.api && this.opts.selectable ? this.api.getSelectedRows() : [];
    },

    clearSelection: function () {
      this.api.deselectAll();
    },

    refresh: function () {
      this.api.refreshCells({ force: true });
      this.api.redrawRows();
      this.renderStats();
      this.afterChange();
    },

    destroy: function () {
      $(document).off("." + this.id);
      this.hideClampPopover();
      if (this.api) this.api.destroy();
      this.api = null;
      if (this.$toggle) this.$toggle.remove();
      this.$el.empty().removeData("losDatatable").removeClass("los-dt");
    },

    /* ------------------------------------- Wrapped cells (column wrap: n) */
    // Text cut after n lines shows in full in a Bootstrap popover on hover, or
    // on keyboard focus of its cell. Nothing shows when the text fits.
    bindClampPopover: function () {
      var self = this;
      this.$el.on("mouseenter", ".los-dt__clamp", function () { self.showClampPopover(this); })
        .on("mouseleave", ".los-dt__clamp", function () { self.hideClampPopover(); })
        .on("focusin", ".ag-cell", function () {
          var clamp = this.querySelector(".los-dt__clamp");
          if (clamp) self.showClampPopover(clamp); else self.hideClampPopover();
        })
        .on("focusout", ".ag-cell", function () { self.hideClampPopover(); });
      $(document).on("scroll." + this.id, function () { self.hideClampPopover(); });
      this.$el.closest(".modal").on("hide.bs.modal." + this.id, function () { self.hideClampPopover(); });
    },
    showClampPopover: function (el) {
      this.hideClampPopover();
      var P = window.bootstrap && window.bootstrap.Popover;
      if (!P || el.scrollHeight <= el.clientHeight + 1) return;
      var modal = $(el).closest(".modal")[0];
      this._pop = new P(el, {
        content: el.textContent, trigger: "manual", placement: "top", fallbackPlacements: ["bottom"],
        container: modal || "body", customClass: "los-dt-popover"
      });
      this._pop.show();
    },
    hideClampPopover: function () {
      if (this._pop) { this._pop.dispose(); this._pop = null; }
    },

    /** Show only rows matching stats chip `index` (null → all rows) */
    setStatFilter: function (index) {
      this.state.statIndex = index === null || index === undefined ? null : index;
      this.applyFilter();
      this.api.paginationGoToFirstPage();
      this.renderStats();
      this.afterChange();
      this.$el.trigger("los:dt:statfilter", [this.state.statIndex]);
    },

    /** Sort by column `key`: ascending first, then toggles (like a header click) */
    sortBy: function (key) {
      var cur = this.api.getColumnState().filter(function (s) { return s.colId === key; })[0];
      this.api.applyColumnState({ state: [{ colId: key, sort: cur && cur.sort === "asc" ? "desc" : "asc" }], defaultState: { sort: null } });
      this.syncRowDrag();
    },

    /** Rows after search only (what the stats chips count) */
    searchedRows: function () {
      var self = this;
      return this.rows.filter(function (row) { return self.matchesSearch(row); });
    },

    /** Stats chips for the given (searched) rows */
    statList: function (searched) {
      return this.opts.stats ? this.opts.stats(searched || this.searchedRows()) || [] : [];
    },

    /** Rows after search + stat filter + sort (all pages), in grid order */
    filteredRows: function () {
      var out = [];
      this.api.forEachNodeAfterFilterAndSort(function (node) { if (node.data) out.push(node.data); });
      return out;
    },

    /* ------------------------------------------------------------ Internals */
    cellText: function (col, row) {
      return this.valueText(col, row[col.key], row);
    },

    // Text for value `v` of column `col` (also for the options of a select editor)
    valueText: function (col, v, row) {
      return col.format ? String(col.format(v, row)) : (v === null || v === undefined ? "" : String(v));
    },

    withStore: function (rows) {
      rows = (rows || []).slice();
      return this.opts.store && window.LOS.tableStore ? window.LOS.tableStore.apply(this.opts.store, rows, this.opts.rowKey) : rows;
    },

    rowId: function (row) {
      var k = this.keyed && row ? row[this.opts.rowKey] : undefined;
      return k === undefined || k === null || k === "" ? objectId(row) : "k" + String(k);
    },

    // Sorted or filtered (search, chip, column filter): row drag would be meaningless
    isOrdered: function () {
      var api = this.api;
      if (!api) return false;
      return !!this.state.query || this.state.statIndex !== null || api.isColumnFilterPresent() ||
        api.getColumnState().some(function (s) { return !!s.sort; });
    },

    syncRowDrag: function () {
      if (!this.api || !this.opts.rowDrag) return;
      var ordered = this.isOrdered();
      this.api.setGridOption("suppressRowDrag", ordered);
      this.$el.toggleClass("is-ordered", ordered);
    },

    editError: function (err) {
      var msg = t(err.key, err.vars);
      if (window.LOS.toast) window.LOS.toast({ type: "error", title: t("dt.edit.title"), message: msg });
    },

    colTitle: function (col) { return col.titleKey ? t(col.titleKey) : (col.title || col.key); },

    matchesSearch: function (row) {
      var self = this, q = this.state.query.toLowerCase();
      return !q || this.opts.columns.some(function (c) { return self.cellText(c, row).toLowerCase().indexOf(q) > -1; });
    },

    // Re-run the grid filter (search + chip); the chip filter is looked up once
    applyFilter: function () {
      this._stat = this.activeStat();
      this.api.onFilterChanged();
    },

    // The active chip's filter (only while it still exists and has one)
    activeStat: function () {
      if (this.state.statIndex === null) return null;
      var st = this.statList()[this.state.statIndex];
      if (!(st && typeof st.filter === "function")) { this.state.statIndex = null; return null; }
      return st;
    },

    build: function () {
      var o = this.opts, self = this;
      var exportBtns = o.exports.map(function (type) {
        return '<button type="button" data-export="' + type + '" data-i18n-title="' + EXPORT_KEYS[type] + '">' +
          '<img src="' + window.LOS_ROOT + "assets/images/svg/" + EXPORT_ICONS[type] + '" alt=""></button>';
      }).join("");

      var bodyId = this.id + "-body";
      var closed = o.collapsible && o.collapsed;
      var toggle = o.collapsible ? '<button type="button" class="los-table-toggle" data-los-table-toggle aria-controls="' + bodyId +
        '" aria-expanded="' + !closed + '">' + TOGGLE_ICON + "</button>" : "";

      this.$el.addClass("los-dt").toggleClass("is-collapsed", closed).html(
        (o.toolbar ? '<div class="los-dt__toolbar">' +
          (o.searchable ? '<label class="los-dt__search">' +
            '<input type="search" autocomplete="off"></label>' : "<span></span>") +
          '<div class="los-dt__stats" aria-live="polite"></div>' +
          '<div class="los-dt__tools">' +
            (o.exports.length ? '<div class="los-dt__export"><span data-dt-i18n="dt.export"></span>' + exportBtns + "</div>" : "") +
            '<label class="los-dt__length"><select>' +
              o.pageSizes.map(function (n) { return '<option value="' + n + '"' + (n === o.pageSize ? " selected" : "") + ">" + n + "</option>"; }).join("") +
            '</select><span data-dt-i18n="dt.records"></span></label>' +
          "</div>" +
        "</div>" : "") +
        '<div class="los-dt__body" id="' + bodyId + '"' + (closed ? " hidden" : "") + ">" +
          '<div class="los-dt__grid ' + esc(o.tableClass || "") + '"></div>' +
          '<div class="los-table__empty los-dt__empty" hidden></div>' +
          '<div class="los-dt__footer"><div class="los-dt__info"></div><nav><ul class="los-pagination"></ul></nav></div>' +
        "</div>"
      );

      // Collapse toggle sits on top, never among the toolbar controls: in the
      // page header's actions when the table directly follows one, else in a bar
      if (toggle) {
        var $prev = this.$el.prev();
        var $actions = o.toggleDock ? $(o.toggleDock).first()
          : $prev.is(".los-tabs-bar") ? $prev
          : $prev.filter(".page-header").find(".page-header__actions").first();
        this.$toggle = $(toggle);
        if ($actions.length) this.$toggle.addClass("los-table-toggle--docked").appendTo($actions);
        else $('<div class="los-dt__bar"></div>').append(this.$toggle).prependTo(this.$el);
        syncDockedToggles();
      }

      this.$stats = this.$el.find(".los-dt__stats");
      this.$grid = this.$el.find(".los-dt__grid");
      this.$empty = this.$el.find(".los-dt__empty");
      this.$info = this.$el.find(".los-dt__info");
      this.$pager = this.$el.find(".los-pagination");
      this.translateStatic();

      // Events
      this.$el.on("input", ".los-dt__search input", function () {
        self.state.query = this.value.trim();
        self.applyFilter();
        self.api.paginationGoToFirstPage();
        self.renderStats();
        self.afterChange();
      });
      this.$el.on("change", ".los-dt__length select", function () {
        self.state.pageSize = parseInt(this.value, 10);
        self.api.setGridOption("paginationPageSize", self.state.pageSize);
        self.api.paginationGoToFirstPage();
        self.afterChange();
      });
      this.$el.on("click", "[data-page]", function () {
        self.api.paginationGoToPage(parseInt($(this).data("page"), 10) - 1);
      });
      this.$el.on("click", "[data-export]", function () { self.exportAs($(this).data("export")); });
      this.$el.on("click", "[data-dt-stat]", function () {
        var i = parseInt(this.getAttribute("data-dt-stat"), 10);
        var stat = self.statList()[i];
        // A chip without a filter ("All") resets; so does re-clicking the active chip
        self.setStatFilter(stat && typeof stat.filter === "function" && self.state.statIndex !== i ? i : null);
      });
      // The body was hidden (collapsed / inactive tab): fit the columns once shown
      this.$el.on("los:table:toggle", function (e, open) { if (open) self.fitColumns(); });

      // Column menu (⋮ in every header; Alt + ↓ on a focused header)
      this.$el.on("mousedown", "[data-los-col-menu]", function (e) { e.stopPropagation(); });
      this.$el.on("click", "[data-los-col-menu]", function (e) {
        e.preventDefault();
        e.stopPropagation();
        self.openColMenu(this, $(this).closest(".ag-header-cell").attr("col-id"));
      });
      this.$el.on("keydown", ".ag-header-cell", function (e) {
        if (e.altKey && e.key === "ArrowDown") {
          var btn = $(this).find("[data-los-col-menu]")[0];
          if (btn) { e.preventDefault(); e.stopPropagation(); self.openColMenu(btn, this.getAttribute("col-id")); }
        }
      });
    },

    /** The LOS column menu for column `colId`, under its ⋮ button */
    openColMenu: function (btn, colId) {
      var self = this, api = this.api;
      if ($openMenu && $openMenu.data("btn") === btn) { closeColMenu(true); return; }
      closeColMenu();
      var col = api && api.getColumn(colId);
      if (!col) return;
      var def = col.getColDef(), sort = col.getSort(), pinned = col.getPinned();
      var shown = api.getAllDisplayedColumns().filter(function (c) { return !/^ag-Grid-/.test(c.getColId()); }).length;

      var groups = [
        def.sortable ? [
          { key: "sortAsc", active: sort === "asc", run: function () { self.sortTo(colId, "asc"); } },
          { key: "sortDesc", active: sort === "desc", run: function () { self.sortTo(colId, "desc"); } },
          { key: "sortClear", disabled: !sort, run: function () { self.sortTo(colId, null); } }
        ] : [],
        [
          { key: "pinLeft", active: pinned === "left", run: function () { api.setColumnsPinned([colId], "left"); } },
          { key: "pinRight", active: pinned === "right", run: function () { api.setColumnsPinned([colId], "right"); } },
          { key: "unpin", disabled: !pinned, run: function () { api.setColumnsPinned([colId], null); } }
        ],
        [
          { key: "autosize", run: function () { api.autoSizeColumns([colId]); } },
          { key: "autosizeAll", run: function () { self.autoSizeFree(); } },
          { key: "hide", disabled: shown <= 1, run: function () { api.setColumnsVisible([colId], false); } }
        ],
        [
          def.filter ? { key: "filter", keepFocus: true, run: function () { window.setTimeout(function () { api.showColumnFilter(colId); }, 0); } } : null,
          { key: "reset", run: function () { api.resetColumnState(); self.fitColumns(); } }
        ].filter(Boolean)
      ].filter(function (g) { return g.length; });

      var items = [];
      var html = groups.map(function (g) {
        return g.map(function (it) {
          items.push(it);
          return '<li><button type="button" class="dropdown-item' + (it.active ? " is-active" : "") + '" role="menuitem" data-i="' + (items.length - 1) + '"' +
            (it.disabled ? " disabled" : "") + (it.active ? ' aria-current="true"' : "") + ">" + esc(t("dt.menu." + it.key)) + "</button></li>";
        }).join("");
      }).join('<li role="separator"><hr class="dropdown-divider"></li>');

      var $menu = $('<ul class="dropdown-menu show los-col-menu" role="menu"></ul>')
        .attr("aria-label", t("dt.menu") + ": " + (def.headerName || colId)).html(html)
        .data("btn", btn).appendTo(document.body);
      $openMenu = $menu;
      $(btn).attr("aria-expanded", "true");

      // Under the button, aligned to its end edge (start edge in RTL), kept on screen
      var r = btn.getBoundingClientRect(), w = $menu.outerWidth(), h = $menu.outerHeight();
      var rtl = document.documentElement.dir === "rtl";
      var left = rtl ? r.left : r.right - w;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      var top = r.bottom + 4;
      if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
      $menu.css({ position: "fixed", top: top, left: left, right: "auto", margin: 0 });

      var $btns = $menu.find(".dropdown-item:not(:disabled)");
      $btns.first().trigger("focus");
      $menu.on("click", ".dropdown-item", function () {
        var it = items[parseInt(this.getAttribute("data-i"), 10)];
        closeColMenu(!it.keepFocus);
        it.run();
      });
      $menu.on("keydown", function (e) {
        var i = $btns.index(document.activeElement);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          $btns.eq((i + (e.key === "ArrowDown" ? 1 : -1) + $btns.length) % $btns.length).trigger("focus");
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          $btns.eq(e.key === "Home" ? 0 : $btns.length - 1).trigger("focus");
        } else if (e.key === "Escape") {
          e.preventDefault();
          closeColMenu(true);
        } else if (e.key === "Tab") {
          closeColMenu();
        }
      });
    },

    /** Sort by one column ("asc" | "desc" | null to clear) */
    sortTo: function (colId, dir) {
      this.api.applyColumnState({ state: [{ colId: colId, sort: dir }], defaultState: dir ? { sort: null } : undefined });
      this.syncRowDrag();
    },

    translateStatic: function () {
      this.$el.find("[data-dt-i18n]").each(function () { $(this).text(t($(this).attr("data-dt-i18n"))); });
      this.$el.find("[data-i18n-title]").each(function () {
        var label = t($(this).attr("data-i18n-title"));
        $(this).attr({ title: label, "aria-label": label });
      });
      this.$el.find(".los-dt__search input").attr({ "aria-label": t("dt.search"), placeholder: t("dt.search") });
      this.$el.find(".los-dt__length select").attr("aria-label", t("dt.records"));
      this.$empty.text(t("dt.noData"));
      $(this.$toggle).each(function () {
        var label = t(this.getAttribute("aria-expanded") === "true" ? "dt.collapse" : "dt.expand");
        $(this).attr({ title: label, "aria-label": label });
      });
    },

    columnDefs: function () {
      var self = this, o = this.opts, first = true;
      return this.opts.columns.map(function (c) {
        var def = {
          colId: c.key,
          headerName: self.colTitle(c),
          valueGetter: function (p) { return p.data ? p.data[c.key] : null; },
          // p.value, not the row's: the select editor formats its options with this too
          valueFormatter: function (p) { return p.data ? self.valueText(c, p.value, p.data) : ""; },
          sortable: c.sortable !== false,
          comparator: function (a, b, na, nb) {
            var va = c.sortValue ? c.sortValue(na.data) : na.data[c.key];
            var vb = c.sortValue ? c.sortValue(nb.data) : nb.data[c.key];
            if (typeof va === "number" && typeof vb === "number") return va - vb;
            return String(va === null || va === undefined ? "" : va)
              .localeCompare(String(vb === null || vb === undefined ? "" : vb), undefined, { numeric: true });
          },
          type: c.num ? "rightAligned" : undefined,
          headerClass: [c.center ? "is-center" : "", c.highlight ? "is-highlight" : ""].join(" ").trim() || undefined,
          cellClass: function (p) {
            return [c.center ? "is-center" : "", c.highlight ? "is-highlight" : "", c.cellClass && p.data ? c.cellClass(p.data) || "" : "", c.edit && self.canEdit(c, p.data) ? "is-editable" : ""].join(" ").trim();
          }
        };
        if (c.width) { def.width = c.width; def.minWidth = Math.min(c.width, 160); def.suppressAutoSize = true; }
        if (c.wrap) { def.wrapText = true; def.autoHeight = true; }
        // Row drag handle on the first column (hidden while sorted / filtered: syncRowDrag)
        if (first && o.rowDrag) def.rowDrag = true;
        first = false;

        // Editing: { edit: { type, required, min, max, maxLength, options, validate, when } }
        if (c.edit) {
          var edit = c.edit === true ? { type: "text" } : c.edit;
          var type = edit.type || "text";
          def.editable = function (p) { return self.canEdit(c, p.data); };
          def.cellEditor = EDITORS[type] || EDITORS.text;
          def.cellEditorParams = function (p) {
            if (type === "select") {
              var opts = typeof edit.options === "function" ? edit.options(p.data) : (edit.options || []);
              return { values: (edit.required ? [] : [""]).concat(opts) };
            }
            if (type === "number") return { min: edit.min, max: edit.max, precision: edit.precision, showStepperButtons: false };
            if (type === "text") return { maxLength: edit.maxLength || 200 };
            return {};
          };
          def.valueSetter = function (p) { return self.saveEdit(c, edit, p); };
        }
        // Column filter (opened from the ⋮ menu): on the numbers for num
        // columns, on the shown text otherwise. Not on Sr No / Actions.
        if (c.sortable !== false && c.filter !== false) {
          def.filter = c.num ? "agNumberColumnFilter" : "agTextColumnFilter";
          def.filterValueGetter = c.num
            ? function (p) { var v = c.sortValue ? c.sortValue(p.data) : p.data[c.key]; v = Number(v); return isFinite(v) ? v : null; }
            : function (p) { return self.cellText(c, p.data); };
        }
        if (c.render || c.wrap) {
          def.cellRenderer = function (p) {
            var span = document.createElement("span");
            span.className = "los-dt__cell";
            if (c.wrap) {
              // Cut after c.wrap lines; the popover (bindClampPopover) shows the rest
              span.className += " los-dt__clamp";
              span.style.setProperty("--los-clamp", String(c.wrap));
            }
            if (!p.data) return span;
            if (c.render) span.innerHTML = c.render(p.data[c.key], p.data);
            else span.textContent = self.valueText(c, p.data[c.key], p.data);
            return span;
          };
        }
        return def;
      });
    },

    // Editable now? Never on tables whose rows open a record (SF-64): a click opens it
    canEdit: function (col, row) {
      if (!col.edit || !row || this.opts.onRowClick) return false;
      return typeof col.edit.when === "function" ? !!col.edit.when(row) : true;
    },

    /** AG Grid valueSetter: check, let the page save (onEdit), keep, report */
    saveEdit: function (c, edit, p) {
      var row = p.data, old = row[c.key];
      var v = coerceEdit(edit, p.newValue);
      if (v === old || (isBlank(v) && isBlank(old))) return false;
      var err = checkEdit(edit, v, row);
      if (!err && typeof this.opts.onEdit === "function") {
        var res = this.opts.onEdit(row, c.key, v, old);
        if (typeof res === "string") err = { key: res };
        else if (res === false) return false;
      }
      if (err) { this.editError(err); return false; }
      row[c.key] = v;
      if (this.opts.store && window.LOS.tableStore) window.LOS.tableStore.set(this.opts.store, row[this.opts.rowKey], c.key, v);
      return true;
    },

    /** Create the AG Grid (again on language / spacing change) */
    mount: function () {
      var self = this, o = this.opts;
      this._stat = this.activeStat();
      syncGridMode();

      var gridOptions = {
        theme: gridTheme(),
        enableRtl: document.documentElement.dir === "rtl",
        columnDefs: this.columnDefs(),
        rowData: this.rows,
        defaultColDef: { resizable: true, suppressMovable: !o.columnDrag, sortingOrder: ["asc", "desc"], minWidth: 48,
          suppressHeaderMenuButton: true, suppressHeaderFilterButton: true,
          headerComponentParams: { template: headerTemplate() } },
        // AG Grid's own words (filter popup) from js/locales.js ("ag.<key>"), else its English
        getLocaleText: function (p) {
          var k = "ag." + p.key, v = t(k);
          return v && v !== k ? v : p.defaultValue;
        },
        onFilterChanged: function () { self.afterChange(); self.syncRowDrag(); },
        onSortChanged: function () { self.syncRowDrag(); },
        suppressDragLeaveHidesColumns: true,
        getRowId: function (p) { return self.rowId(p.data); },
        // Editing (columns with `edit`, tables without onRowClick): double-click
        stopEditingWhenCellsLoseFocus: true,
        onCellValueChanged: function (e) {
          self.renderStats();
          self.afterChange();
          self.api.redrawRows({ rowNodes: [e.node] });
          if (window.LOS.toast) window.LOS.toast({ type: "success", title: t("dt.edit.title"), message: t("dt.edit.saved"), delay: 2000 });
          self.$el.trigger("los:dt:edit", [e.data, e.colDef.colId, e.newValue, e.oldValue]);
        },
        // Row drag (handle on the first column): move the row in this.rows
        onRowDragEnd: function (e) { self.moveRow(e.node && e.node.data, e.overNode && e.overNode.data); },
        domLayout: "autoHeight",
        suppressColumnVirtualisation: true,
        ensureDomOrder: true,
        suppressCellFocus: false,
        suppressNoRowsOverlay: true,
        animateRows: false,
        pagination: true,
        paginationPageSize: this.state.pageSize,
        paginationPageSizeSelector: false,
        suppressPaginationPanel: true,
        isExternalFilterPresent: function () { return !!self.state.query || self.state.statIndex !== null; },
        doesExternalFilterPass: function (node) {
          if (!self.matchesSearch(node.data)) return false;
          return !self._stat || !!self._stat.filter(node.data);
        },
        getRowClass: function (p) {
          var cls = o.rowClass && p.data ? o.rowClass(p.data) : "";
          return cls || undefined;
        },
        onPaginationChanged: function () { self.renderFooter(); },
        onFirstDataRendered: function () { self.fitColumns(); },
        onGridSizeChanged: function () { self.fitColumns(); },
        onRowDataUpdated: function () { self.fitColumns(); }
      };

      if (o.selectable) {
        gridOptions.rowSelection = { mode: "multiRow", checkboxes: true, headerCheckbox: true, selectAll: "currentPage", enableClickSelection: false };
        gridOptions.selectionColumnDef = { width: 44, minWidth: 44, maxWidth: 44, resizable: false, suppressSizeToFit: true };
        gridOptions.onSelectionChanged = function () {
          if (!self._quiet) self.$el.trigger("los:dt:select", [self.getSelected()]);
        };
      }

      if (o.onRowClick) {
        gridOptions.onRowClicked = function (e) {
          var ev = e.event;
          if (!e.data || (ev && $(ev.target).closest(".ag-selection-checkbox, .ag-checkbox, .ag-row-drag, .los-dt__cell button").length)) return; // checkbox / drag handle / a button in a cell, not a row click
          o.onRowClick(e.data, ev);
        };
        // Enter on a focused cell opens the row, like a click
        gridOptions.onCellKeyDown = function (e) {
          var ev = e.event;
          if (!ev || ev.key !== "Enter" || !e.data || $(ev.target).closest("a, button, input, select").length) return;
          o.onRowClick(e.data, ev);
        };
      }

      this.api = window.agGrid.createGrid(this.$grid[0], gridOptions);
      this.afterChange();
      this.syncRowDrag();
    },

    /** Row drag dropped `row` on `over`: move it there (on screen and in export; setData resets) */
    moveRow: function (row, over) {
      if (!row || !over || row === over || this.isOrdered()) return;
      var from = this.rows.indexOf(row), to = this.rows.indexOf(over);
      if (from < 0 || to < 0) return;
      this.rows.splice(from, 1);
      this.rows.splice(to, 0, row);
      var page = this.api.paginationGetCurrentPage();
      this.api.setGridOption("rowData", this.rows);
      this.api.paginationGoToPage(page);
      this.afterChange();
      this.$el.trigger("los:dt:rowmove", [row, from, to]);
    },

    /** Rebuild the grid, keeping sort, column order / pins / hidden columns, filters, page and selection */
    remount: function () {
      if (!this.api) return;
      var api = this.api;
      var colState = api.getColumnState().map(function (s) {
        return { colId: s.colId, sort: s.sort, sortIndex: s.sortIndex, pinned: s.pinned, hide: s.hide };
      });
      var filters = api.getFilterModel();
      var page = api.paginationGetCurrentPage();
      var picked = api.getSelectedNodes().map(function (n) { return n.id; });
      this._quiet = true;
      api.destroy();
      this.$grid.empty();
      this.mount();
      this.api.applyColumnState({ state: colState, applyOrder: true, defaultState: { sort: null } });
      if (filters && Object.keys(filters).length) this.api.setFilterModel(filters);
      if (picked.length) {
        var grid = this.api;
        picked.forEach(function (id) { var n = grid.getRowNode(id); if (n) n.setSelected(true); });
      }
      this._quiet = false;
      this.api.paginationGoToPage(page);
      this.afterChange();
      this.syncRowDrag();
    },

    /** Auto-size the columns without a fixed width. AG Grid 33's autoSizeAllColumns
     *  also widens suppressAutoSize columns, which undid the wrap: n clamp */
    autoSizeFree: function () {
      var api = this.api;
      api.autoSizeAllColumns();
      var fixed = api.getAllDisplayedColumns().filter(function (col) { var d = col.getColDef(); return d.suppressAutoSize && d.width; });
      api.setColumnWidths(fixed.map(function (col) { return { key: col.getColId(), newWidth: col.getColDef().width }; }));
      return fixed;
    },

    /** Auto-size columns to their content; stretch to the width when narrower */
    fitColumns: function () {
      var api = this.api, el = this.$grid[0];
      if (!api || !el.offsetWidth) return;
      if (!api.getDisplayedRowCount()) {
        // Headers not drawn yet: once more in a moment
        if (!this.fitHeaders() && !this._headersWait) {
          var self = this;
          this._headersWait = window.setTimeout(function () { self._headersWait = 0; self.fitHeaders(); }, 100);
        }
        return;
      }
      var fixed = this.autoSizeFree();
      var used = api.getAllDisplayedColumns().reduce(function (sum, col) { return sum + col.getActualWidth(); }, 0);
      var spare = el.clientWidth - 2 - used;
      if (spare <= 0) return;
      // A fixed-width column (e.g. a wrapped Note) takes the spare width;
      // sizeColumnsToFit would even the columns out and shrink it
      if (fixed.length) api.setColumnWidths([{ key: fixed[0].getColId(), newWidth: fixed[0].getActualWidth() + spare }]);
      else api.sizeColumnsToFit();
    },

    /** No rows: AG Grid has nothing to measure, so each column takes its header's width plus an equal share of the spare width */
    fitHeaders: function () {
      var api = this.api, widths = [];
      if (!api || api.getDisplayedRowCount() || !this.$grid[0].offsetWidth) return false;
      this.$grid.find(".ag-header-cell[col-id]").each(function () {
        var text = this.querySelector(".ag-header-cell-text");
        if (text && text.textContent) widths.push({ key: this.getAttribute("col-id"), newWidth: text.scrollWidth + 68 });
      });
      if (!widths.length) return false;
      var used = api.getAllDisplayedColumns().reduce(function (sum, col) {
        var w = widths.filter(function (x) { return x.key === col.getColId(); })[0];
        return sum + (w ? w.newWidth : col.getActualWidth());
      }, 0);
      var extra = Math.max(0, Math.floor((this.$grid[0].clientWidth - 2 - used) / widths.length));
      widths.forEach(function (w) { w.newWidth += extra; });
      api.setColumnWidths(widths);
      return true;
    },

    /** Empty state + footer after a filter / data / page change */
    afterChange: function () {
      if (!this.api) return;
      var none = this.api.getDisplayedRowCount() === 0;
      this.$empty.prop("hidden", !none);
      this.$el.toggleClass("is-empty", none);
      this.renderFooter();
    },

    renderStats: function () {
      var o = this.opts;
      if (!o.stats) return;
      var statList = this.statList();
      this.activeStat(); // drops a chip index that no longer filters
      var active = this.state.statIndex;
      this.$stats.html(statList.map(function (st, i) {
        var label = esc(st.labelKey ? t(st.labelKey) : st.label);
        var pressed = typeof st.filter === "function" ? active === i : active === null;
        var cls = "los-dt__stat los-dt__stat--" + (st.variant ? esc(st.variant) : "plain") + (pressed ? " is-active" : "");
        var value = st.variant ? esc(st.value) : "(" + esc(st.value) + ")";
        return '<button type="button" class="' + cls + '" data-dt-stat="' + i + '" aria-pressed="' + pressed + '">' +
          label + " <span>" + value + "</span></button>";
      }).join(""));
    },

    renderFooter: function () {
      if (!this.api) return;
      var total = this.api.getDisplayedRowCount();
      var size = this.state.pageSize;
      var pages = Math.max(1, this.api.paginationGetTotalPages());
      var page = Math.min(pages, this.api.paginationGetCurrentPage() + 1);
      var start = (page - 1) * size;
      this.$info.text(t("dt.showing", {
        from: total ? start + 1 : 0,
        to: Math.min(start + size, total),
        total: total
      }));
      this.$pager.html(this.pagerHtml(page, pages));
    },

    pagerHtml: function (page, pages) {
      var html = '<li><button type="button" class="los-pagination__btn los-pagination__btn--nav" data-page="' + (page - 1) + '"' +
        (page <= 1 ? " disabled" : "") + ">" + esc(t("dt.previous")) + "</button></li>";

      // Window of up to 5 page numbers, with first/last + ellipsis
      var from = Math.max(1, Math.min(page - 2, pages - 4));
      var to = Math.min(pages, from + 4);
      function num(n) {
        return '<li><button type="button" class="los-pagination__btn' + (n === page ? " active" : "") +
          '" data-page="' + n + '"' + (n === page ? ' aria-current="page"' : "") + ">" + n + "</button></li>";
      }
      if (from > 1) html += num(1) + (from > 2 ? '<li class="los-pagination__ellipsis">…</li>' : "");
      for (var n = from; n <= to; n++) html += num(n);
      if (to < pages) html += (to < pages - 1 ? '<li class="los-pagination__ellipsis">…</li>' : "") + num(pages);

      return html + '<li><button type="button" class="los-pagination__btn los-pagination__btn--nav" data-page="' + (page + 1) + '"' +
        (page >= pages ? " disabled" : "") + ">" + esc(t("dt.next")) + "</button></li>";
    },

    /* --------------------------------------------------------------- Export */
    exportMatrix: function () {
      var self = this, cols = this.opts.columns;
      return {
        head: cols.map(function (c) { return self.colTitle(c); }),
        body: this.filteredRows().map(function (row) { return cols.map(function (c) { return self.cellText(c, row); }); })
      };
    },

    exportAs: function (type) {
      var m = this.exportMatrix();
      var name = this.opts.exportName;

      if (type === "csv") {
        download("﻿" + FORMATS.csv(m), name + ".csv", "text/csv;charset=utf-8");
        return;
      }
      if (type === "txt") {
        download("﻿" + FORMATS.txt(m, this.opts.exportTitle || name), name + ".txt", "text/plain;charset=utf-8");
        return;
      }
      if (type === "xml") {
        download(FORMATS.xml(m, this.opts.exportTitle || name), name + ".xml", "application/xml;charset=utf-8");
        return;
      }

      var table = "<table border='1'><thead><tr>" + m.head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") +
        "</tr></thead><tbody>" + m.body.map(function (r) {
          return "<tr>" + r.map(function (v) { return "<td>" + esc(v) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table>";

      if (type === "xls") {
        // HTML-table workbook: opens in Excel without extra libraries
        download("<html><head><meta charset='utf-8'></head><body>" + table + "</body></html>",
          name + ".xls", "application/vnd.ms-excel");
        return;
      }

      if (type === "pdf") {
        // Print-to-PDF via the browser (swap for jsPDF / server export later)
        var w = window.open("", "_blank");
        if (!w) return;
        w.document.write("<!DOCTYPE html><html dir='" + document.documentElement.dir + "'><head><meta charset='utf-8'><title>" + esc(name) +
          "</title><style>body{font:12px Inter,Arial,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}" +
          "th,td{border:1px solid #ccc;padding:6px 8px;text-align:start}th{background:#f1f1f1}</style></head><body>" +
          "<h3>" + esc(name) + "</h3>" + table + "</body></html>");
        w.document.close();
        w.focus();
        w.print();
      }
    }
  };

  function download(content, filename, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  $.fn.losDatatable = function (options) {
    return this.each(function () {
      if (!$.data(this, "losDatatable")) $.data(this, "losDatatable", new Datatable(this, options));
    });
  };
})(window.jQuery, window, document);
