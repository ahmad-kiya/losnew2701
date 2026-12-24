/* =============================================================================
 * LOS — TABLE STORE (session edits for tables without a store of their own)
 * -----------------------------------------------------------------------------
 * Static demo lists (product / sub product / scheme masters, signature lists,
 * dashboard configuration requests …) have no data store. Cells edited in their
 * grid are kept here, per table and row key, in sessionStorage, and laid over
 * the rows the next time the table loads. Tables with a real store (leads,
 * applications, addresses, IDs, debts, income lines) save there instead.
 *
 *   LOS.tableStore.apply("product-master", rows, "id")  → rows with edits merged (copies)
 *   LOS.tableStore.set("product-master", 726, "desc", "Auto Loan Plus")
 *   LOS.tableStore.edits("product-master")             → { "726": { desc: "…" } }
 *   LOS.tableStore.clearRow("product-master", 726)     → drop one row's edits
 *   LOS.tableStore.clear("product-master")             → drop one table (no name: all)
 *
 * Used by js/components/datatable.js ({ store: "name", rowKey: "…" }).
 * Plain functions, no DOM: unit tested in tests/table-store.test.js.
 * Future API: PATCH /api/<list>/<key> { field: value }.
 * ========================================================================== */
(function (window) {
  "use strict";

  var KEY = "los.tableEdits";

  function read() {
    try { return JSON.parse(window.sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function write(all) {
    try { window.sessionStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* storage full / blocked */ }
  }

  var TableStore = {
    KEY: KEY,

    /** Edits of one table: { rowKey: { field: value } } */
    edits: function (table) { return read()[table] || {}; },

    /** Rows with the table's edits merged in; rows without edits are returned as they are */
    apply: function (table, rows, rowKey) {
      var e = this.edits(table);
      return (rows || []).map(function (r) {
        var o = r && e[String(r[rowKey])];
        if (!o) return r;
        var copy = {}, k;
        for (k in r) if (Object.prototype.hasOwnProperty.call(r, k)) copy[k] = r[k];
        for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) copy[k] = o[k];
        return copy;
      });
    },

    /** Remember one edited cell */
    set: function (table, key, field, value) {
      if (!table || key === undefined || key === null) return;
      var all = read();
      var tbl = all[table] = all[table] || {};
      var row = tbl[String(key)] = tbl[String(key)] || {};
      row[field] = value;
      write(all);
    },

    /** Forget the edits of one row (e.g. a new row that reuses a key) */
    clearRow: function (table, key) {
      var all = read();
      if (!all[table] || !all[table][String(key)]) return;
      delete all[table][String(key)];
      write(all);
    },

    /** Forget the edits of one table, or of every table */
    clear: function (table) {
      var all = read();
      if (table) delete all[table]; else all = {};
      write(all);
    }
  };

  window.LOS = window.LOS || {};
  window.LOS.tableStore = TableStore;
})(window);
