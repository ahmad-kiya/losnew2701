/* Inbox Tile / Grid view switch:
 *   Grid View is the default; Tile View hides the grid and shows High / Medium / Low lanes
 *   tiles follow the queue chip and the search; a tile flag toggles without opening the app
 *   Grid View is the first button and brings the grid back; the page always opens on it
 * Run: node tests/screens.mjs tests/scenarios/inbox-tiles.mjs [--quick] */
const DT = `jQuery("#inboxTable").data("losDatatable")`;
const ready = `(!!window.agGrid && !!${DT} && !!${DT}.api && ${DT}.api.getDisplayedRowCount() > 0)`;
const tiles = `[...document.querySelectorAll("#inboxTiles .inbox-tile")]`;

export default {
  name: "inbox-tiles",
  steps: [
    { label: "sign in, clean state", go: "views/dashboard.html",
      do: `(sessionStorage.setItem("los.session", JSON.stringify({ loginId: "maker", name: "Sara Ahmed", role: "lendingOfficer" })), LOS_LEAD.store.reset(), sessionStorage.removeItem("los.tableEdits"), true)`,
      expect: `true` },

    { label: "opens on Grid View", go: "views/inbox.html", wait: ready,
      expect: `(() => {
        const g = document.querySelector('[data-inbox-view="grid"]');
        if (g.getAttribute("aria-pressed") !== "true") return "grid not pressed";
        if (document.querySelector("#inboxViewSwitch button") !== g) return "grid not first";
        return document.getElementById("inboxTiles").hidden || "tiles shown"; })()` },

    { label: "Tile View: three lanes, grid hidden, tiles = filtered rows",
      do: `(document.querySelector('[data-inbox-view="tiles"]').click(), true)`,
      expect: `(() => {
        const lanes = document.querySelectorAll("#inboxTiles .inbox-lane");
        if (lanes.length !== 3) return "lanes " + lanes.length;
        if (getComputedStyle(document.querySelector("#inboxTable .los-dt__body")).display !== "none") return "grid visible";
        const rows = ${DT}.filteredRows();
        if (${tiles}.length !== rows.length) return "tiles " + ${tiles}.length + " rows " + rows.length;
        const bad = ["high", "medium", "low"].findIndex((p, i) =>
          [...lanes[i].querySelectorAll(".inbox-tile")].some((el) => rows.find((r) => r.appId === el.dataset.app).priority !== p));
        return bad < 0 || "wrong lane " + bad; })()` },

    { label: "Tile priority pills same width, label centred",
      expect: `(() => {
        const pills = [...document.querySelectorAll("#inboxTiles .inbox-tile .los-status--fixed")];
        if (pills.length < 2) return "pills " + pills.length;
        const w = new Set(pills.map((p) => Math.round(p.getBoundingClientRect().width)));
        if (w.size !== 1) return "widths " + [...w].join(",");
        return pills.every((p) => getComputedStyle(p).justifyContent === "center") || "label not centred"; })()` },

    { label: "All chip and search narrow the tiles",
      do: `(document.querySelectorAll("#inboxTable .los-dt__stat")[0].click(), true)`,
      expect: `(() => {
        const all = ${tiles}.length;
        if (all !== ${DT}.rows.length) return "All tiles " + all + " of " + ${DT}.rows.length;
        const app = ${DT}.rows[0].appId, inp = document.querySelector("#inboxTable .los-dt__search input");
        inp.value = app; inp.dispatchEvent(new Event("input", { bubbles: true }));
        const n = ${tiles}.length;
        inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true }));
        return (n >= 1 && n < all) || "search tiles " + n; })()` },

    { label: "tile flag toggles and stays on the page",
      do: `(window.__app = ${tiles}[0].dataset.app, ${tiles}[0].querySelector("[data-inbox-flag]").click(), true)`,
      expect: `(() => {
        const el = document.querySelector('#inboxTiles .inbox-tile[data-app="' + window.__app + '"] [data-inbox-flag]');
        if (!/inbox\\.html/.test(location.href)) return "navigated";
        return (el && el.getAttribute("aria-pressed") === "true") || "not flagged"; })()` },

    { label: "Grid View brings the grid back",
      do: `(document.querySelector('[data-inbox-view="grid"]').click(), true)`,
      expect: `(() => {
        if (!document.getElementById("inboxTiles").hidden) return "tiles shown";
        return getComputedStyle(document.querySelector("#inboxTable .los-dt__body")).display !== "none" || "grid hidden"; })()` },

    { label: "opens on Grid View again after Tile View", do: `(document.querySelector('[data-inbox-view="tiles"]').click(), true)`, expect: `!document.getElementById("inboxTiles").hidden` },
    { label: "reload: Grid View", go: "views/inbox.html", wait: ready,
      expect: `(document.getElementById("inboxTiles").hidden && document.querySelector('[data-inbox-view="grid"]').getAttribute("aria-pressed") === "true") || "tiles kept"` }
  ]
};
