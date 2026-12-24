/* Inbox tabs, Flag and Priority (SF-63):
 *   tabs All · My Queue · Return · Within TAT · Beyond TAT with the right counts; no My Roles
 *   opens on All
 *   no checkbox column; Flag column toggles without opening the row, kept after reload
 *   Priority column (High / Medium / Low) sorts High first; Return tab lists returned applications
 * Run: node tests/screens.mjs tests/scenarios/inbox-tabs-flag.mjs [--quick] */
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const DT = `jQuery("#inboxTable").data("losDatatable")`;
const ready = `(!!window.agGrid && !!${DT} && !!${DT}.api && ${DT}.api.getDisplayedRowCount() > 0)`;
const flagBtn = (app) => `document.querySelector('#inboxTable .ag-row[row-id="k${app}"] [data-inbox-flag]')`;

export default {
  name: "inbox-tabs-flag",
  steps: [
    { label: "sign in as Sara Ahmed, clean flags", go: "views/dashboard.html",
      do: `(sessionStorage.setItem("los.session", JSON.stringify({ loginId: "maker", name: "Sara Ahmed", role: "lendingOfficer" })), LOS_LEAD.store.reset(), sessionStorage.removeItem("los.tableEdits"), true)`,
      expect: `true` },

    { label: "tabs and counts; opens on All", go: "views/inbox.html", wait: ready,
      expect: `(() => {
        const chips = [...document.querySelectorAll("#inboxTable .los-dt__stat")];
        const want = [${t("pm.all")}, ${t("inbox.mine")}, ${t("inbox.return")}, ${t("wl.withinTat")}, ${t("wl.beyondTat")}];
        if (chips.length !== 5) return "tabs " + chips.length;
        const bad = want.findIndex((w, i) => !chips[i].textContent.includes(w));
        if (bad > -1) return "tab " + bad + ": " + chips[bad].textContent;
        const open = LOS_APP.all().filter((v) => v.open);
        const n = [open.length, open.filter((v) => v.allocatedTo === "Sara Ahmed").length, open.filter((v) => !!v.timeline.returned).length,
          open.filter((v) => !v.beyondTat).length, open.filter((v) => v.beyondTat).length];
        const off = n.findIndex((c, i) => !chips[i].textContent.includes(String(c)));
        if (off > -1) return "count " + off + " want " + n[off] + " got " + chips[off].textContent;
        if (n[2] < 3) return "Return has " + n[2];
        const active = document.querySelector("#inboxTable .los-dt__stat.is-active");
        if (active !== chips[0]) return "not on All";
        return ${DT}.filteredRows().length === open.length || "rows filtered"; })()` },

    { label: "no checkbox column; Flag and Priority columns",
      expect: `(() => {
        if (document.querySelector("#inboxTable .ag-selection-checkbox, #inboxTable [col-id=ag-Grid-SelectionColumn]")) return "checkbox column";
        const ids = ${DT}.api.getAllDisplayedColumns().map((c) => c.getColId());
        if (ids[0] !== "flagged") return "first column " + ids[0];
        return ids.includes("priority") || "no Priority"; })()` },

    { label: "Priority pills same width, centred in the cell",
      expect: `(() => {
        const pills = [...document.querySelectorAll('#inboxTable .ag-cell[col-id="priority"] .los-status')];
        if (pills.length < 2) return "pills " + pills.length;
        const w = new Set(pills.map((p) => Math.round(p.getBoundingClientRect().width)));
        if (w.size !== 1) return "widths " + [...w].join(",");
        const off = pills.find((p) => { const c = p.closest(".ag-cell").getBoundingClientRect(), r = p.getBoundingClientRect();
          return Math.abs((r.left - c.left) - (c.right - r.right)) > 2; });
        return !off || "not centred: " + off.textContent; })()` },

    { label: "Return tab: only returned applications",
      do: `(document.querySelectorAll("#inboxTable .los-dt__stat")[2].click(), true)`,
      expect: `(() => {
        const rows = ${DT}.filteredRows();
        if (rows.length < 3) return "rows " + rows.length;
        return rows.every((r) => r.returned) || "not returned: " + rows.find((r) => !r.returned).appId; })()` },

    { label: "Priority sorts High → Medium → Low",
      do: `(document.querySelectorAll("#inboxTable .los-dt__stat")[0].click(), ${DT}.api.applyColumnState({ state: [{ colId: "priority", sort: "asc" }], defaultState: { sort: null } }), true)`,
      expect: `(() => {
        const p = ${DT}.filteredRows().map((r) => r.priority), rank = { high: 1, medium: 2, low: 3 };
        if (!p.includes("high") || !p.includes("low")) return "values " + p.join(",");
        const cell = document.querySelector("#inboxTable .ag-center-cols-container .ag-cell[col-id=priority]").textContent.trim();
        if (cell !== ${t("priority.high")}) return "first cell " + cell;
        return p.every((v, i) => !i || rank[p[i - 1]] <= rank[v]) || "order " + p.join(","); })()` },

    { label: "flag 11281: flagged, row not opened",
      do: `(${DT}.api.applyColumnState({ defaultState: { sort: null } }), ${DT}.api.ensureNodeVisible(${DT}.api.getRowNode("k11281")), ${flagBtn(11281)}.click(), true)`,
      wait: `${flagBtn(11281)} && ${flagBtn(11281)}.getAttribute("aria-pressed") === "true"`,
      expect: `(() => {
        if (!location.pathname.endsWith("/inbox.html")) return "navigated to " + location.pathname;
        const b = ${flagBtn(11281)};
        if (b.getAttribute("aria-label") !== ${t("inbox.unflag")}) return "label " + b.getAttribute("aria-label");
        return getComputedStyle(b).color !== getComputedStyle(${flagBtn(11201)} || document.body).color || "same colour as unflagged"; })()` },

    { label: "flag kept after reload", go: "views/inbox.html", wait: ready,
      do: `(${DT}.setStatFilter(null), ${DT}.api.ensureNodeVisible(${DT}.api.getRowNode("k11281")), true)`,
      expect: `(${DT}.api.getRowNode("k11281").data.flagged === true && ${DT}.api.getRowNode("k11201").data.flagged === false) || "not kept"` },

    { label: "unflag 11281",
      do: `(${flagBtn(11281)}.click(), true)`,
      wait: `${flagBtn(11281)}.getAttribute("aria-pressed") === "false"`,
      expect: `(LOS.tableStore.edits("inbox-flags:Sara Ahmed")["11281"] || {}).flagged === false || "store"` },

    { label: "clean up", do: `(LOS.tableStore.clear(), sessionStorage.removeItem("los.session"), true)`, expect: `true` }
  ]
};
