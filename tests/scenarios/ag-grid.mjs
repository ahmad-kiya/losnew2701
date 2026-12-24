/* SF-56: every datatable is AG Grid Community, behind the same losDatatable API.
 * Row click / Enter navigation (Inbox, Lead List, Rejected Leads,
 * Personal Info), checkbox selection without navigating, header sort, ⋮ column menu
 * (sort, pin, hide, reset, filter), search,
 * stats chips, page size, empty state, RTL, row drag (unsorted only) and column drag
 * (SF-58), checkbox column on every table (SF-59), rebuild on language change, default
 * Quartz theme with dark mode following the app.
 * Run: node tests/screens.mjs tests/scenarios/ag-grid.mjs [--quick] */
const DT = (id) => `jQuery("${id}").data("losDatatable")`;
const rows = (id) => `document.querySelectorAll("${id} .ag-center-cols-container .ag-row")`;
const ready = (id) => `(!!window.agGrid && !!${DT(id)} && ${rows(id)}.length > 0)`;
// Click a plain (non-link, non-checkbox) cell of the first clickable row
const clickRow = (id) => `(() => {
  const row = document.querySelector("${id} .ag-center-cols-container .ag-row.is-clickable");
  const cell = [...row.querySelectorAll(".ag-cell")].find((c) => !c.querySelector("a, input, button") && c.getAttribute("col-id") !== "ag-Grid-SelectionColumn");
  cell.click(); return true; })()`;
const at = (page) => `location.pathname.endsWith("/${page}")`;
const rtlOk = (id) => `(document.documentElement.dir === "rtl") === !!document.querySelector("${id} .ag-root-wrapper.ag-rtl")`;

export default {
  name: "ag-grid",
  steps: [
    { label: "Inbox renders in AG Grid with toolbar, chips and pager", go: "views/inbox.html",
      wait: ready("#inboxTable"),
      expect: `(() => {
        if (!document.querySelector("#inboxTable .ag-root-wrapper")) return "no grid";
        if (!document.querySelector("#inboxTable .los-dt__stat.is-active")) return "no active chip";
        if (!/\\d/.test(document.querySelector("#inboxTable .los-dt__info").textContent)) return "info";
        if (!document.querySelector("#inboxTable .los-pagination .active")) return "pager";
        if (!${rtlOk("#inboxTable")}) return "RTL not applied";
        return true; })()` },
    { label: "Inbox: row click opens the application", do: clickRow("#inboxTable"),
      wait: at("basic-info.html"),
      expect: `/[?&]app=\\d+/.test(location.search) || "no app in " + location.search` },

    { label: "Lead List: sort by header, both directions", go: "views/lead-list.html",
      wait: ready("#leadTable"),
      do: `(document.querySelector('#leadTable .ag-header-cell[col-id="id"] .ag-header-cell-label').click(), true)`,
      expect: `(() => {
        const ids = ${DT("#leadTable")}.filteredRows().map((r) => Number(r.id));
        if (ids.some((v, i) => i && v < ids[i - 1])) return "not ascending " + ids.join(",");
        document.querySelector('#leadTable .ag-header-cell[col-id="id"] .ag-header-cell-label').click();
        const desc = ${DT("#leadTable")}.filteredRows().map((r) => Number(r.id));
        if (desc.some((v, i) => i && v > desc[i - 1])) return "not descending";
        return true; })()` },
    { label: "Lead List: checkbox selects without navigating, enables bulk actions",
      do: `(document.querySelector("#leadTable .ag-center-cols-container .ag-row .ag-selection-checkbox input").click(), true)`,
      wait: `!jQuery("#llConvert").prop("disabled")`,
      expect: `(${at("lead-list.html")} && ${DT("#leadTable")}.getSelected().length === 1) || "selection"` },
    { label: "Lead List: search narrows rows, chips count the search, empty line when none",
      do: `(jQuery("#leadTable .los-dt__search input").val("zzzz-no-match").trigger("input"), true)`,
      expect: `(() => {
        if (${rows("#leadTable")}.length) return "rows left";
        if (document.querySelector("#leadTable .los-dt__empty").hidden) return "no empty line";
        if (document.querySelector("#leadTable .los-dt__empty").textContent !== LOS.I18n.t("dt.noData")) return "empty text";
        jQuery("#leadTable .los-dt__search input").val("").trigger("input");
        if (!${rows("#leadTable")}.length || !document.querySelector("#leadTable .los-dt__empty").hidden) return "not restored";
        return ${DT("#leadTable")}.getSelected().length === 1 || "selection lost by search"; })()` },
    { label: "Lead List: page size 5 pages the rows",
      do: `(jQuery("#leadTable .los-dt__length select").val("5").trigger("change"), true)`,
      expect: `(() => {
        const total = ${DT("#leadTable")}.filteredRows().length;
        const n = ${rows("#leadTable")}.length;
        return n === Math.min(5, total) || "rows " + n + " of " + total; })()` },
    { label: "Lead List: language change rebuilds the grid, keeps sort and selection",
      do: `(LOS.I18n.setLanguage(document.documentElement.lang === "ar" ? "en" : "ar"), true)`,
      wait: `!!document.querySelector("#leadTable .ag-root-wrapper")`,
      expect: `(() => {
        const dt = ${DT("#leadTable")};
        if (!${rtlOk("#leadTable")}) return "RTL after switch";
        if (dt.getSelected().length !== 1) return "selection lost";
        const ids = dt.filteredRows().map((r) => Number(r.id));
        if (ids.some((v, i) => i && v > ids[i - 1])) return "sort lost";
        const head = document.querySelector('#leadTable .ag-header-cell[col-id="id"] .ag-header-cell-text').textContent.trim();
        return head === LOS.I18n.t(dt.opts.columns.find((c) => c.key === "id").titleKey) || "header not translated: " + head; })()` },
    { label: "Lead List: default Quartz theme, dark mode follows the app",
      expect: `(() => {
        const mode = document.body.getAttribute("data-ag-theme-mode");
        const dark = document.documentElement.getAttribute("data-bs-theme") === "dark";
        if (mode !== (dark ? "dark" : "light")) return "grid mode " + mode;
        const bg = getComputedStyle(document.querySelector("#leadTable .ag-root-wrapper")).backgroundColor;
        const lum = bg.match(/\\d+/g).slice(0, 3).reduce((x, y) => x + +y, 0);
        return (dark ? lum < 200 : lum > 600) || "grid background " + bg; })()` },
    { label: "Lead List: a ⋮ menu button shows on every column header",
      expect: `(() => {
        const heads = [...document.querySelectorAll("#leadTable .ag-header-cell")].filter((h) => h.getAttribute("col-id") !== "ag-Grid-SelectionColumn");
        const missing = heads.filter((h) => { const b = h.querySelector("[data-los-col-menu]"); return !b || !b.offsetWidth || getComputedStyle(b).visibility === "hidden"; });
        return (heads.length > 3 && !missing.length) || "no visible menu on " + missing.map((h) => h.getAttribute("col-id")).join(","); })()` },
    { label: "⋮ opens the menu without sorting; translated items",
      do: `(window._sort = JSON.stringify(${DT("#leadTable")}.api.getColumnState().map((s) => s.sort)), document.querySelector('#leadTable .ag-header-cell[col-id="name"] [data-los-col-menu]').click(), true)`,
      wait: `!!document.querySelector(".los-col-menu")`,
      expect: `(() => {
        const items = [...document.querySelectorAll(".los-col-menu .dropdown-item")].map((b) => b.textContent);
        if (items.length < 8) return "items " + items.length;
        if (items.some((x) => /^dt\\.|undefined/.test(x))) return "raw text " + items.join("|");
        if (JSON.stringify(${DT("#leadTable")}.api.getColumnState().map((s) => s.sort)) !== window._sort) return "⋮ click sorted";
        return document.querySelector('#leadTable .ag-header-cell[col-id="name"] [data-los-col-menu]').getAttribute("aria-expanded") === "true" || "aria-expanded"; })()` },
    { label: "menu: Sort descending sorts the column",
      do: `([...document.querySelectorAll(".los-col-menu .dropdown-item")].find((b) => b.textContent === LOS.I18n.t("dt.menu.sortDesc")).click(), true)`,
      expect: `(() => {
        const names = ${DT("#leadTable")}.filteredRows().map((r) => ${DT("#leadTable")}.cellText(${DT("#leadTable")}.opts.columns.find((c) => c.key === "name"), r));
        if (document.querySelector(".los-col-menu")) return "menu still open";
        return names.every((n, i) => !i || names[i - 1].localeCompare(n, undefined, { numeric: true }) >= 0) || "not descending"; })()` },
    { label: "menu: Pin left, Hide, Reset columns",
      do: `(document.querySelector('#leadTable .ag-header-cell[col-id="name"] [data-los-col-menu]').click(), [...document.querySelectorAll(".los-col-menu .dropdown-item")].find((b) => b.textContent === LOS.I18n.t("dt.menu.pinLeft")).click(), true)`,
      expect: `(() => {
        if (!document.querySelector('#leadTable .ag-pinned-left-header [col-id="name"]')) return "not pinned";
        document.querySelector('#leadTable .ag-header-cell[col-id="mobileFull"] [data-los-col-menu]').click(); [...document.querySelectorAll(".los-col-menu .dropdown-item")].find((b) => b.textContent === LOS.I18n.t("dt.menu.hide")).click();
        if (document.querySelector('#leadTable .ag-header-cell[col-id="mobileFull"]')) return "not hidden";
        document.querySelector('#leadTable .ag-header-cell[col-id="name"] [data-los-col-menu]').click(); [...document.querySelectorAll(".los-col-menu .dropdown-item")].find((b) => b.textContent === LOS.I18n.t("dt.menu.reset")).click();
        if (document.querySelector('#leadTable .ag-pinned-left-header [col-id="name"]')) return "still pinned";
        return !!document.querySelector('#leadTable .ag-header-cell[col-id="mobileFull"]') || "not back"; })()` },
    { label: "menu: Filter… opens a translated filter; it narrows the rows",
      do: `(document.querySelector('#leadTable .ag-header-cell[col-id="name"] [data-los-col-menu]').click(), [...document.querySelectorAll(".los-col-menu .dropdown-item")].find((b) => b.textContent === LOS.I18n.t("dt.menu.filter")).click(), true)`,
      wait: `!!document.querySelector(".ag-filter input.ag-input-field-input:not([disabled])")`,
      expect: `(async () => {
        const txt = document.querySelector(".ag-filter").innerText;
        if (!txt.includes(LOS.I18n.t("ag.contains"))) return "filter not translated: " + txt.slice(0, 60);
        const dt = ${DT("#leadTable")}, all = dt.filteredRows().length;
        const first = dt.cellText(dt.opts.columns.find((c) => c.key === "name"), dt.filteredRows()[0]);
        const inp = document.querySelector(".ag-filter input.ag-input-field-input:not([disabled])");
        inp.value = first; inp.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((r) => setTimeout(r, 700));
        const n = dt.filteredRows().length;
        if (!(n >= 1 && n < all)) return "filtered " + n + " of " + all;
        if (!document.querySelector('#leadTable .ag-header-cell[col-id="name"].ag-header-cell-filtered')) return "no filter mark";
        dt.api.setFilterModel(null);
        return dt.filteredRows().length === all || "not cleared"; })()` },
    { label: "Alt + ↓ on a header opens the menu; Esc closes it and focuses ⋮",
      do: `(jQuery("#leadTable").data("losDatatable").api.setFocusedHeader("name"), document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true })), true)`,
      wait: `!!document.querySelector(".los-col-menu")`,
      expect: `(() => {
        document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        return (!document.querySelector(".los-col-menu") && document.activeElement === document.querySelector('#leadTable .ag-header-cell[col-id="name"] [data-los-col-menu]')) || "esc"; })()` },
    { label: "SF-58: row drag handle while unsorted; moving a row reorders it; hidden once sorted",
      do: `(jQuery("#leadTable").data("losDatatable").api.setFilterModel(null), jQuery("#leadTable").data("losDatatable").api.applyColumnState({ defaultState: { sort: null } }), true)`,
      wait: `!!document.querySelector("#leadTable .ag-row .ag-row-drag:not(.ag-hidden)")`,
      expect: `(() => {
        const dt = jQuery("#leadTable").data("losDatatable");
        const before = dt.filteredRows().map((r) => r.id);
        dt.moveRow(dt.rows[0], dt.rows[2]);
        const after = dt.filteredRows().map((r) => r.id);
        if (after[2] !== before[0] || after[0] !== before[1]) return "not moved " + after.slice(0, 3);
        dt.sortBy("id");
        if (!document.querySelector("#leadTable .los-dt.is-ordered, #leadTable.is-ordered")) return "not marked ordered";
        if (document.querySelector("#leadTable .ag-row .ag-row-drag:not(.ag-hidden)")) return "handle still shown while sorted";
        dt.moveRow(dt.rows[0], dt.rows[1]);
        const sorted = dt.filteredRows().map((r) => Number(r.id));
        return sorted.every((v, i) => !i || v >= sorted[i - 1]) || "moved while sorted"; })()` },
    { label: "SF-58: columns can be dragged; the new order survives a language change",
      do: `(jQuery("#leadTable").data("losDatatable").api.moveColumns(["idNumber"], 1), LOS.I18n.setLanguage(document.documentElement.lang === "ar" ? "en" : "ar"), true)`,
      wait: `!!document.querySelector("#leadTable .ag-root-wrapper")`,
      expect: `(() => {
        const dt = jQuery("#leadTable").data("losDatatable");
        if (dt.api.getColumnDefs().some((d) => d.suppressMovable)) return "a column is not movable";
        const ids = dt.api.getAllDisplayedColumns().map((c) => c.getColId()).filter((id) => !/^ag-Grid-/.test(id));
        return ids[0] === "idNumber" || "order lost: " + ids.slice(0, 3).join(","); })()` },
    // SF-63: the Inbox has no checkbox column (Flag instead)
    { label: "SF-59: datatables have the checkbox column (Inbox: none, SF-63; dedupe keeps its radio)", go: "views/inbox.html",
      wait: `!!document.querySelector("#inboxTable .ag-row")`,
      expect: `!document.querySelector('#inboxTable [col-id="ag-Grid-SelectionColumn"]') || "Inbox checkbox column"` },
    { label: "SF-59: Lead List select-all and row checkbox", go: "views/lead-list.html",
      wait: `!!document.querySelector("#leadTable .ag-row")`,
      expect: `(() => {
        if (!document.querySelector('#leadTable .ag-header-cell[col-id="ag-Grid-SelectionColumn"] input')) return "no select-all";
        document.querySelector("#leadTable .ag-row .ag-selection-checkbox input").click();
        return jQuery("#leadTable").data("losDatatable").getSelected().length === 1 || "not selected"; })()` },
    { label: "Lead List: row click opens the lead", go: "views/lead-list.html",
      wait: ready("#leadTable"), do: clickRow("#leadTable") },
    { label: "Lead List → Lead Creation", wait: at("lead-creation.html"),
      expect: `/[?&]id=\\d+/.test(location.search) || location.search` },

    { label: "Rejected Leads: row click opens the lead", go: "views/rejected-lead-list.html",
      expect: `(() => {
        const dt = ${DT("#rejectedTable")};
        if (!dt) return "no table";
        if (!dt.rows.length) { window._noRejected = true; return true; }
        ${clickRow("#rejectedTable")};
        return true; })()` },
    { label: "Rejected Leads → Lead Creation", wait: `window._noRejected || ${at("lead-creation.html")}` },

    { label: "Personal Info: Enter on a focused cell opens the row", go: "views/personal-info.html",
      wait: ready("#personalTable"),
      do: `(() => {
        const dt = ${DT("#personalTable")};
        const i = dt.filteredRows().findIndex((r) => r.href);
        window.name = dt.filteredRows()[i].href.split("?")[0];
        dt.api.setFocusedCell(i % dt.state.pageSize, dt.opts.columns[1].key);
        const cell = document.querySelector("#personalTable .ag-cell-focus");
        cell.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        return true; })()`,
      wait: `!${at("personal-info.html")}`,
      expect: `location.pathname.endsWith("/" + window.name) || location.pathname` }
  ]
};
