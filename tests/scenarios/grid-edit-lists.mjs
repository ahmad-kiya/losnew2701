/* In-grid cell editing on the static lists (group C): Product / Sub Product /
 * Scheme Master, the Signature audit trails of the three definitions, the
 * Scheme Definition child tabs (charges, eligibility, valuation) and the
 * Dashboard Configuration request list. Per table: a valid edit goes through
 * the column's valueSetter, lands in LOS.tableStore and is still there after a
 * reload; an invalid edit is rejected (value unchanged); keys / workflow /
 * calculated columns are not editable.
 * Run: node tests/screens.mjs tests/scenarios/grid-edit-lists.mjs [--quick] */
const DT = (id) => `jQuery("${id}").data("losDatatable")`;
const ready = (id) => `(!!window.agGrid && !!${DT(id)} && !!${DT(id)}.api && ${DT(id)}.api.getDisplayedRowCount() > 0)`;
const node = (id, key) => `${DT(id)}.api.getRowNode("k${key}")`;

/** Steps for one table */
function table(t) {
  const { page, id, store, key, col, value, bad, readOnly } = t;
  const label = `${page} ${id}`;
  return [
    { label: `${label}: clean start`, go: `views/${page}`, wait: ready(id),
      do: `(LOS.tableStore.clear("${store}"), true)`,
      expect: `Object.keys(LOS.tableStore.edits("${store}")).length === 0 || "store not cleared"` },
    { label: `${label}: reload without edits`, go: `views/${page}`, wait: ready(id),
      expect: `(() => {
        const n = ${node(id, key)};
        if (!n) return "row k${key} missing";
        return n.data[${JSON.stringify(col)}] !== ${JSON.stringify(value)} || "already edited"; })()` },
    { label: `${label}: read-only columns`,
      expect: `(() => {
        const dt = ${DT(id)};
        const bad = ${JSON.stringify(readOnly)}.filter((k) => { const c = dt.api.getColumn(k); return !c || c.getColDef().editable; });
        if (bad.length) return "editable / missing: " + bad.join(",");
        const c = dt.api.getColumn(${JSON.stringify(col)});
        const n = ${node(id, key)};
        return (c && typeof c.getColDef().editable === "function" && c.getColDef().editable({ data: n.data })) || "${col} not editable"; })()` },
    { label: `${label}: invalid edit rejected`,
      do: `(window.__old = ${node(id, bad.key || key)}.data[${JSON.stringify(bad.col || col)}],
            ${node(id, bad.key || key)}.setDataValue(${JSON.stringify(bad.col || col)}, ${JSON.stringify(bad.value)}), true)`,
      expect: `(() => {
        const v = ${node(id, bad.key || key)}.data[${JSON.stringify(bad.col || col)}];
        if (v !== window.__old) return "changed to " + JSON.stringify(v);
        const e = LOS.tableStore.edits("${store}")["${bad.key || key}"];
        return !(e && ${JSON.stringify(bad.col || col)} in e) || "stored"; })()` },
    { label: `${label}: valid edit kept in the store`,
      do: `(${node(id, key)}.setDataValue(${JSON.stringify(col)}, ${JSON.stringify(value)}), true)`,
      expect: `(() => {
        const n = ${node(id, key)};
        if (n.data[${JSON.stringify(col)}] !== ${JSON.stringify(value)}) return "row value " + JSON.stringify(n.data[${JSON.stringify(col)}]);
        const e = LOS.tableStore.edits("${store}")["${key}"];
        return (e && e[${JSON.stringify(col)}] === ${JSON.stringify(value)}) || "store " + JSON.stringify(LOS.tableStore.edits("${store}")); })()` },
    { label: `${label}: edit still shown after reload`, go: `views/${page}`, wait: ready(id),
      expect: `(() => {
        const dt = ${DT(id)}, n = ${node(id, key)};
        if (!n || n.data[${JSON.stringify(col)}] !== ${JSON.stringify(value)}) return "lost on reload";
        const cell = document.querySelector('${id} .ag-row[row-id="k${key}"] .ag-cell[col-id="${col}"]');
        const col = dt.opts.columns.find((c) => c.key === ${JSON.stringify(col)});
        const text = col.format ? String(col.format(${JSON.stringify(value)}, n.data)) : String(${JSON.stringify(value)});
        if (cell && cell.offsetParent && cell.textContent.trim() !== text) return "cell shows " + cell.textContent.trim();
        LOS.tableStore.clear("${store}");
        return true; })()` }
  ];
}

const TABLES = [
  { page: "product-master.html", id: "#productTable", store: "product-master", key: 726,
    col: "description", value: "Auto Loan Plus", bad: { value: "" },
    readOnly: ["id", "code", "segment", "completion", "active"] },
  { page: "product-master.html", id: "#productTable", store: "product-master", key: 727,
    col: "activation", value: "2024-05-05", bad: { value: "" },
    readOnly: ["id", "code"] },
  { page: "sub-productmaster.html", id: "#subProductTable", store: "sub-product-master", key: 1202,
    col: "subProduct", value: "Auto Fleet Plus", bad: { value: "x".repeat(101) },
    readOnly: ["id", "product", "completion", "active"] },
  { page: "scheme-master.html", id: "#schemeTable", store: "scheme-master", key: 3101,
    col: "scheme", value: "Festive Offer Two", bad: { value: "" },
    readOnly: ["id", "productType", "subType", "completion", "active"] },
  { page: "product-definition.html", id: "#pdSignatureTable", store: "product-definition-signature", key: 1,
    col: "curr", value: "AAL2", bad: { col: "by", value: "" },
    readOnly: ["on", "approvedOn"] },
  { page: "sub-product-definition.html", id: "#spdSignatureTable", store: "sub-product-definition-signature", key: 1,
    col: "field", value: "Sub Product Code X", bad: { value: "" },
    readOnly: ["on", "approvedOn"] },
  { page: "scheme-definition.html", id: "#sdChargesTable", store: "scheme-definition-sdCharges", key: 1,
    col: "calcType", value: "Slab", bad: { value: "Bogus" },
    readOnly: ["id", "masterCharge", "active"] },
  { page: "scheme-definition.html", id: "#sdEligTable", store: "scheme-definition-sdElig", key: 1,
    col: "base", value: "gross", bad: { col: "eligibility", value: "" },
    readOnly: ["id", "type", "active"] },
  { page: "scheme-definition.html", id: "#sdValTable", store: "scheme-definition-sdVal", key: 1,
    col: "count", value: 3, bad: { value: -1 },
    readOnly: ["id", "types", "active"] },
  { page: "scheme-definition.html", id: "#sdSignatureTable", store: "scheme-definition-signature", key: 2,
    col: "approver", value: "System Admin 9", bad: { value: "" },
    readOnly: ["on", "approvedOn"] },
  { page: "dashboard-configuration.html", id: "#dcRequestTable", store: "dashboard-configuration-requests", key: 11289,
    col: "txn", value: "inactive", bad: { value: "bogus" },
    readOnly: ["id", "master", "subMaster", "created", "by", "status", "cycle"] }
];

export default {
  name: "grid-edit-lists",
  steps: TABLES.flatMap(table)
};
