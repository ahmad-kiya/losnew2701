/* Record tables (rows open a record) are read-only (SF-64, replaces the SF-60
 * Edit toggle): Lead List, Rejected Lead List, Inbox, Personal Details and the
 * worklist (UI kit). Per table: no Edit toggle, no editable column, a row
 * click still opens the record. Data-entry grids keep their cell editing
 * (grid-edit-lines.mjs, grid-edit-lists.mjs).
 * Run: node tests/screens.mjs tests/scenarios/grid-edit-records.mjs [--quick] */
const DT = (id) => `jQuery("${id}").data("losDatatable")`;
const ready = (id) => `(!!window.agGrid && !!${DT(id)} && !!${DT(id)}.api && ${DT(id)}.api.getDisplayedRowCount() > 0)`;
const at = (page) => `location.pathname.endsWith("/${page}")`;

// No Edit toggle and no editable column on the table
const readOnly = (id) => `(() => {
  if (document.querySelector("${id} [data-dt-edit], ${id} .los-dt__edit")) return "Edit toggle shown";
  const dt = ${DT(id)}, row = dt.api.getDisplayedRowAtIndex(0);
  const bad = dt.api.getColumns().filter((c) => { const e = c.getColDef().editable; return typeof e === "function" ? e({ data: row.data }) : !!e; });
  return !bad.length || "editable: " + bad.map((c) => c.getColId()).join(","); })()`;
// Click a plain cell of a row
const clickRow = (id, key) => `(() => {
  const el = document.querySelector('${id} .ag-center-cols-container .ag-row[row-id="k${key}"]');
  const cell = [...el.querySelectorAll(".ag-cell")].find((c) => !c.querySelector("a, input, button") && c.getAttribute("col-id") !== "ag-Grid-SelectionColumn");
  cell.click(); return true; })()`;

export default {
  name: "grid-edit-records",
  steps: [
    { label: "Lead List: read-only", go: "views/lead-list.html", wait: ready("#leadTable"), expect: readOnly("#leadTable") },
    { label: "Lead List: row click opens Lead Creation", do: clickRow("#leadTable", 299),
      wait: at("lead-creation.html"), expect: `/id=299/.test(location.search) || location.search` },

    { label: "Rejected Lead List: read-only", go: "views/rejected-lead-list.html", wait: ready("#rejectedTable"), expect: readOnly("#rejectedTable") },

    { label: "Inbox: read-only", go: "views/inbox.html", wait: ready("#inboxTable"), expect: readOnly("#inboxTable") },
    { label: "Inbox: show 11281",
      do: `(${DT("#inboxTable")}.setStatFilter(null), ${DT("#inboxTable")}.api.ensureNodeVisible(${DT("#inboxTable")}.api.getRowNode("k11281")), true)`,
      wait: `!!document.querySelector('#inboxTable .ag-row[row-id="k11281"]')`, expect: `true` },
    { label: "Inbox: row click opens Basic Details", do: clickRow("#inboxTable", 11281),
      wait: at("basic-info.html"), expect: `/app=11281/.test(location.search) || location.search` },

    { label: "UI kit worklist: read-only, no store", go: "views/components.html", wait: ready("#worklistTable"),
      expect: `(() => { const r = ${readOnly("#worklistTable")}; return r !== true ? r : !${DT("#worklistTable")}.opts.store || "store set"; })()` },

    { label: "Personal Details: read-only", go: "views/personal-info.html?app=11281", wait: ready("#personalTable"), expect: readOnly("#personalTable") },
    { label: "Personal Details: row click opens the customer", do: clickRow("#personalTable", 1),
      wait: at("personal-info-detail.html"), expect: `/c=0/.test(location.search) || location.search` }
  ]
};
