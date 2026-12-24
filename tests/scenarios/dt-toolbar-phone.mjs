/* Table toolbar on a phone:
 *   search, export and page size sit on one row (same top, nothing past the toolbar)
 *   the filter chips stay on one line and scroll sideways inside the toolbar
 *   from 576px up the toolbar is unchanged (Export / Records words visible)
 * Run: node tests/screens.mjs tests/scenarios/dt-toolbar-phone.mjs --devices=390x844,360x740,390x844ar,768x1024 */
const DT = `jQuery("#inboxTable").data("losDatatable")`;
const ready = `(!!window.agGrid && !!${DT} && !!${DT}.api && ${DT}.api.getDisplayedRowCount() > 0)`;

export default {
  name: "dt-toolbar-phone",
  steps: [
    { label: "sign in", go: "views/dashboard.html",
      do: `(sessionStorage.setItem("los.session", JSON.stringify({ loginId: "maker", name: "Sara Ahmed", role: "lendingOfficer" })), LOS_LEAD.store.reset(), true)`,
      expect: `true` },

    { label: "Inbox toolbar: one row on a phone, chips scroll", go: "views/inbox.html", wait: ready,
      expect: `(() => {
        const q = (s) => document.querySelector("#inboxTable " + s);
        const bar = q(".los-dt__toolbar").getBoundingClientRect();
        const s = q(".los-dt__search").getBoundingClientRect(), t = q(".los-dt__tools").getBoundingClientRect();
        const st = q(".los-dt__stats");
        if (t.right > bar.right + 1 || t.left < bar.left - 1 || s.left < bar.left - 1) return "tools outside toolbar";
        if (innerWidth >= 576) return getComputedStyle(q(".los-dt__length > span")).position !== "absolute" || "Records hidden on tablet";
        if (Math.abs(s.top - t.top) > 4) return "search " + Math.round(s.top) + " tools " + Math.round(t.top);
        if (s.width < 90) return "search too narrow " + Math.round(s.width);
        if (getComputedStyle(st).flexWrap !== "nowrap" || getComputedStyle(st).overflowX !== "auto") return "chips not scrolling";
        const chips = [...st.children].map((c) => c.getBoundingClientRect());
        if (new Set(chips.map((c) => Math.round(c.top))).size > 1) return "chips wrap";
        return st.getBoundingClientRect().top >= t.bottom - 1 || "chips above tools"; })()` },
  ],
};
