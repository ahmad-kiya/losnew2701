/* =============================================================================
 * LOS — DATATABLE (jQuery plugin, no external dependencies)
 * -----------------------------------------------------------------------------
 * Client-side search, sort, paging, stats and export (CSV / Excel / PDF-print).
 *
 *   $("#myTable").losDatatable({
 *     columns: [
 *       { key: "id",     titleKey: "col.appNo", sortable: true,
 *         cellClass: function (row) { return row.late ? "is-alert" : ""; } },
 *       { key: "amount", titleKey: "col.amount", num: true,
 *         format: function (v) { return v.toLocaleString(); } },        // plain text
 *       { key: "status", title: "Status",
 *         render: function (v, row) { return "<span class='los-status'>" + v + "</span>"; } } // HTML
 *     ],
 *     data: rows,
 *     pageSize: 10,
 *     exportName: "applications",
 *     stats: function (rows) { return [{ labelKey: "wl.total", value: rows.length }]; }
 *   });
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
 * Text from `format` is escaped; `render` output is trusted HTML — only use it
 * with values you control or escape yourself (LOS.util.escapeHtml).
 * Future React: <DataTable columns data pageSize onExport />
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
    exports: ["csv", "xls", "pdf"],
    exportName: "export",
    stats: null,          // function(searchedRows) -> [{ labelKey|label, value, variant?, filter? }]
                          //   variant: "info" | "warning" | "danger" → rendered as a coloured pill
                          //   filter: function(row) -> bool; clicking the chip shows only matching rows
    tableClass: "los-table--hover", // extra modifiers, e.g. "los-table--hover los-table--compact"
    collapsible: true,    // arrow toggle that expands / collapses the table body
    collapsed: false,     // initial state when collapsible
    toggleDock: null,     // selector / element to put the toggle in (e.g. the page header actions)
    selectable: false,    // leading checkbox column + select-all
    rowKey: "id",         // unique row field used to remember the selection
    rowClass: null,       // function(row) -> string
    onRowClick: null      // function(row, event)
  };

  // Chevron drawn pointing down; CSS turns it up while the table is expanded
  var TOGGLE_ICON = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 8l4.5 4.5L14.5 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var EXPORT_ICONS = { csv: "Csv.svg", xls: "Excel.svg", pdf: "Pdf.svg" };
  var EXPORT_KEYS = { csv: "dt.exportCsv", xls: "dt.exportXls", pdf: "dt.exportPdf" };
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

  function Datatable(el, options) {
    this.$el = $(el);
    this.opts = $.extend({}, DEFAULTS, options);
    this.id = "losdt" + (++uid);
    this.rows = this.opts.data.slice();
    this.state = { query: "", statIndex: null, sortKey: null, sortDir: 1, page: 1, pageSize: this.opts.pageSize, selected: {} };
    this.build();
    this.render();

    var self = this;
    $(document).on("los:languagechange." + this.id, function () { self.translateStatic(); self.render(); });
  }

  Datatable.prototype = {
    /* ---------------------------------------------------------- Public API */
    setData: function (rows) {
      this.rows = (rows || []).slice();
      this.state.page = 1;
      this.state.selected = {};
      this.render();
      if (this.opts.selectable) this.$el.trigger("los:dt:select", [[]]);
    },

    /** Selected rows (selectable tables only) */
    getSelected: function () {
      var sel = this.state.selected, key = this.opts.rowKey;
      return this.rows.filter(function (r) { return sel[r[key]]; });
    },

    clearSelection: function () {
      this.state.selected = {};
      this.render();
      this.$el.trigger("los:dt:select", [[]]);
    },

    refresh: function () { this.render(); },

    destroy: function () {
      $(document).off("." + this.id);
      if (this.$toggle) this.$toggle.remove();
      this.$el.empty().removeData("losDatatable").removeClass("los-dt");
    },

    /** Show only rows matching stats chip `index` (null → all rows) */
    setStatFilter: function (index) {
      this.state.statIndex = index === null || index === undefined ? null : index;
      this.state.page = 1;
      this.render();
      this.$el.trigger("los:dt:statfilter", [this.state.statIndex]);
    },

    /** Rows after search only (what the stats chips count) */
    searchedRows: function () {
      var self = this, q = this.state.query.toLowerCase(), cols = this.opts.columns;
      return !q ? this.rows.slice() : this.rows.filter(function (row) {
        return cols.some(function (c) { return self.cellText(c, row).toLowerCase().indexOf(q) > -1; });
      });
    },

    /** Stats chips for the given (searched) rows */
    statList: function (searched) {
      return this.opts.stats ? this.opts.stats(searched || this.searchedRows()) || [] : [];
    },

    /** Rows after search + stat filter + sort (all pages) */
    filteredRows: function (searched, statList) {
      var cols = this.opts.columns;
      var rows = searched || this.searchedRows();
      var stat = this.state.statIndex !== null ? (statList || this.statList(rows))[this.state.statIndex] : null;
      if (stat && typeof stat.filter === "function") rows = rows.filter(stat.filter);

      var key = this.state.sortKey;
      if (key) {
        var col = cols.filter(function (c) { return c.key === key; })[0];
        var dir = this.state.sortDir;
        rows.sort(function (a, b) {
          var va = col.sortValue ? col.sortValue(a) : a[key];
          var vb = col.sortValue ? col.sortValue(b) : b[key];
          if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
          return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
        });
      }
      return rows;
    },

    /* ------------------------------------------------------------ Internals */
    cellText: function (col, row) {
      var v = row[col.key];
      return col.format ? String(col.format(v, row)) : (v === null || v === undefined ? "" : String(v));
    },

    colTitle: function (col) { return col.titleKey ? t(col.titleKey) : (col.title || col.key); },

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
          (o.searchable ? '<label class="los-dt__search"><span data-dt-i18n="dt.search"></span>' +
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
          '<div class="los-table-wrap"><table class="los-table ' + esc(o.tableClass || "") + '"><thead></thead><tbody></tbody></table></div>' +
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
      this.$thead = this.$el.find("thead");
      this.$tbody = this.$el.find("tbody");
      this.$info = this.$el.find(".los-dt__info");
      this.$pager = this.$el.find(".los-pagination");
      this.translateStatic();

      // Events
      this.$el.on("input", ".los-dt__search input", function () {
        self.state.query = this.value.trim();
        self.state.page = 1;
        self.render();
      });
      this.$el.on("change", ".los-dt__length select", function () {
        self.state.pageSize = parseInt(this.value, 10);
        self.state.page = 1;
        self.render();
      });
      this.$el.on("click", "th.is-sortable", function () { self.sortBy($(this).data("key")); });
      this.$el.on("keydown", "th.is-sortable", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); self.sortBy($(this).data("key")); }
      });
      this.$el.on("click", "[data-page]", function () {
        self.state.page = parseInt($(this).data("page"), 10);
        self.render();
      });
      this.$el.on("click", "[data-export]", function () { self.exportAs($(this).data("export")); });
      this.$el.on("click", "[data-dt-stat]", function () {
        var i = parseInt(this.getAttribute("data-dt-stat"), 10);
        var stat = self.statList()[i];
        // A chip without a filter ("All") resets; so does re-clicking the active chip
        self.setStatFilter(stat && typeof stat.filter === "function" && self.state.statIndex !== i ? i : null);
      });
      if (o.selectable) {
        this.$el.on("change", "[data-dt-select]", function () {
          var row = self._pageRows[$(this).closest("tr").data("index")];
          $(this).closest("tr").toggleClass("is-selected", this.checked);
          if (this.checked) self.state.selected[row[o.rowKey]] = true;
          else delete self.state.selected[row[o.rowKey]];
          self.syncSelectAll();
          self.$el.trigger("los:dt:select", [self.getSelected()]);
        });
        this.$el.on("change", "[data-dt-select-all]", function () {
          var on = this.checked;
          self._pageRows.forEach(function (row) {
            if (on) self.state.selected[row[o.rowKey]] = true;
            else delete self.state.selected[row[o.rowKey]];
          });
          self.$tbody.find("[data-dt-select]").prop("checked", on);
          self.$tbody.find("tr[data-index]").toggleClass("is-selected", on);
          self.syncSelectAll();
          self.$el.trigger("los:dt:select", [self.getSelected()]);
        });
      }
      if (o.onRowClick) {
        this.$el.on("click", "tbody tr[data-index]", function (e) {
          if ($(e.target).closest(".los-dt__select").length) return; // checkbox, not a row click
          o.onRowClick(self._pageRows[$(this).data("index")], e);
        });
      }
    },

    translateStatic: function () {
      this.$el.find("[data-dt-i18n]").each(function () { $(this).text(t($(this).attr("data-dt-i18n"))); });
      this.$el.find("[data-i18n-title]").each(function () {
        var label = t($(this).attr("data-i18n-title"));
        $(this).attr({ title: label, "aria-label": label });
      });
      this.$el.find(".los-dt__search input").attr("aria-label", t("dt.search"));
      this.$el.find(".los-dt__length select").attr("aria-label", t("dt.records"));
      $(this.$toggle).each(function () {
        var label = t(this.getAttribute("aria-expanded") === "true" ? "dt.collapse" : "dt.expand");
        $(this).attr({ title: label, "aria-label": label });
      });
    },

    /** Header checkbox: checked / indeterminate / clear for the current page */
    syncSelectAll: function () {
      var sel = this.state.selected, key = this.opts.rowKey;
      var n = this._pageRows.filter(function (r) { return sel[r[key]]; }).length;
      this.$thead.find("[data-dt-select-all]")
        .prop("checked", n > 0 && n === this._pageRows.length)
        .prop("indeterminate", n > 0 && n < this._pageRows.length)
        .prop("disabled", !this._pageRows.length);
    },

    sortBy: function (key) {
      if (this.state.sortKey === key) this.state.sortDir *= -1;
      else { this.state.sortKey = key; this.state.sortDir = 1; }
      this.render();
    },

    render: function () {
      var self = this, o = this.opts, s = this.state;
      var searched = this.searchedRows();
      var statList = this.statList(searched);
      if (s.statIndex !== null && !(statList[s.statIndex] && typeof statList[s.statIndex].filter === "function")) s.statIndex = null;
      var active = s.statIndex;
      var rows = this.filteredRows(searched, statList);
      var total = rows.length;
      var pages = Math.max(1, Math.ceil(total / s.pageSize));
      if (s.page > pages) s.page = pages;
      var start = (s.page - 1) * s.pageSize;
      var pageRows = rows.slice(start, start + s.pageSize);
      this._pageRows = pageRows;

      var sel = o.selectable;
      var colCount = o.columns.length + (sel ? 1 : 0);

      // Head
      this.$thead.html("<tr>" + (sel ? '<th scope="col" class="los-dt__select"><input type="checkbox" class="los-check__input" data-dt-select-all aria-label="' +
        esc(t("dt.selectAll")) + '"></th>' : "") + o.columns.map(function (c) {
        var sortable = c.sortable !== false;
        var aria = s.sortKey === c.key ? (s.sortDir === 1 ? "ascending" : "descending") : null;
        return '<th scope="col"' +
          (c.num ? ' class="is-num' + (sortable ? " is-sortable" : "") + '"' : (sortable ? ' class="is-sortable"' : "")) +
          (sortable ? ' tabindex="0" data-key="' + esc(c.key) + '"' : "") +
          (aria ? ' aria-sort="' + aria + '"' : "") + ">" + esc(self.colTitle(c)) + "</th>";
      }).join("") + "</tr>");

      // Body
      if (!pageRows.length) {
        this.$tbody.html('<tr><td class="los-table__empty" colspan="' + colCount + '">' + esc(t("dt.noData")) + "</td></tr>");
      } else {
        this.$tbody.html(pageRows.map(function (row, i) {
          var cls = o.rowClass ? o.rowClass(row) : "";
          var picked = sel && s.selected[row[o.rowKey]];
          if (picked) cls = (cls + " is-selected").trim();
          return '<tr data-index="' + i + '"' + (cls ? ' class="' + esc(cls) + '"' : "") + ">" +
            (sel ? '<td class="los-dt__select"><input type="checkbox" class="los-check__input" data-dt-select aria-label="' +
              esc(t("dt.selectRow")) + '"' + (picked ? " checked" : "") + "></td>" : "") +
            o.columns.map(function (c) {
              var cc = [c.num ? "is-num" : "", c.cellClass ? c.cellClass(row) : ""].join(" ").trim();
              var content = c.render ? c.render(row[c.key], row) : esc(self.cellText(c, row));
              return "<td" + (cc ? ' class="' + esc(cc) + '"' : "") + ">" + content + "</td>";
            }).join("") + "</tr>";
        }).join(""));
      }
      if (sel) this.syncSelectAll();

      // Stats
      if (o.stats) {
        this.$stats.html(statList.map(function (st, i) {
          var label = esc(st.labelKey ? t(st.labelKey) : st.label);
          var pressed = typeof st.filter === "function" ? active === i : active === null;
          var cls = "los-dt__stat los-dt__stat--" + (st.variant ? esc(st.variant) : "plain") + (pressed ? " is-active" : "");
          var value = st.variant ? esc(st.value) : "(" + esc(st.value) + ")";
          return '<button type="button" class="' + cls + '" data-dt-stat="' + i + '" aria-pressed="' + pressed + '">' +
            label + " <span>" + value + "</span></button>";
        }).join(""));
      }

      // Info + pager
      this.$info.text(t("dt.showing", {
        from: total ? start + 1 : 0,
        to: Math.min(start + s.pageSize, total),
        total: total
      }));
      this.$pager.html(this.pagerHtml(s.page, pages));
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
        var csv = [m.head].concat(m.body).map(function (r) {
          return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
        }).join("\r\n");
        download("﻿" + csv, name + ".csv", "text/csv;charset=utf-8");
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
