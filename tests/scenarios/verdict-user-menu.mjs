/* Dedupe verdict banner (SF: out of the panel, larger) and the user menu (P3 accent list).
 * - Lead Conversion: the search result is a .los-verdict:
 *   clear → success tone; blacklisted / active lead → danger tone with reasons; headline ≥ 15px.
 *   match → review tone in the theme colour (same as the Populate button).
 * - Header: the user menu opens 8px below the header, white initials, surface background, no Soon badge; shows the identity block and two groups; every item's icon sits in one column;
 *   the Dark mode switch is on the same row as its icon and label; accent top border is the primary colour.
 * Run: node tests/screens.mjs tests/scenarios/verdict-user-menu.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
// Opens Lead Conversion on a new lead holding these numbers with the Dedupe Check done
const search = (idType, idNo, mobile) => `(() => {
  LOS_LEAD.store.reset();
  const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", firstName: "Test", surname: "Lead", product: "BF",
    idType: ${JSON.stringify(idType)}, idNumber: ${JSON.stringify(idNo)}, mobileCc: "+91", mobile: ${JSON.stringify(mobile)} });
  LOS_LEAD.store.save({ id: l.id, dedupe: LOS_LEAD.dedupeStamp(l) });
  location.href = "lead-conversion.html?lead=" + l.id; return true; })()`;
const result = `/lead-conversion/.test(location.pathname) && document.readyState === "complete" && !!document.querySelector("#cvVerdict .los-verdict")`;
const verdict = (tone) => `(() => {
  const v = document.querySelector("#cvVerdict .los-verdict");
  if (!v) return "no verdict banner";
  if (!v.classList.contains("los-verdict--${tone}")) return "tone: " + v.className;
  const title = v.querySelector(".los-verdict__title");
  if (!title || parseFloat(getComputedStyle(title).fontSize) < 15) return "headline not large";
  const badge = getComputedStyle(v.querySelector(".los-verdict__badge .los-icon"), "::before").content;
  if (badge === "none" || badge === '""') return "badge glyph missing";
  return true; })()`;

export default {
  name: "Verdict banner + user menu",
  steps: [
    { label: "dedupe clear: success verdict, no records", go: "views/lead-list.html",
      do: search("PASSPORT", "ZX9081726", "9990001"), wait: result,
      expect: `(() => {
        const r = ${verdict("success")}; if (r !== true) return r;
        if (document.querySelector(".los-verdict__reasons")) return "reasons shown for a clear result";
        if (!document.getElementById("cvRecords").hidden) return "records shown for a clear result";
        return true; })()` },
    { label: "dedupe hard alert: danger verdict with reasons", go: "views/lead-list.html",
      do: search("PAN", "DEKPP1078G", "2424376078"), wait: result,
      expect: `(() => {
        const r = ${verdict("danger")}; if (r !== true) return r;
        const reasons = document.querySelectorAll(".los-verdict__reason");
        if (reasons.length < 2) return "reasons: " + reasons.length;
        if (!document.querySelector(".los-verdict__reason--danger")) return "no hard-alert reason";
        if (parseFloat(getComputedStyle(reasons[0]).fontSize) < 12) return "reason text too small";
        if (document.getElementById("cvRecords").hidden) return "records hidden";
        return true; })()` },
    { label: "rejected lead: review verdict in the theme colour with Populate", go: "views/lead-list.html",
      do: search("PAN", "WAPPK9216R", "1234567"), wait: result,
      expect: `(() => {
        const r = ${verdict("warning")}; if (r !== true) return r;
        const v = document.querySelector(".los-verdict"), btn = document.getElementById("cvPopulate");
        if (getComputedStyle(v.querySelector(".los-verdict__badge")).backgroundColor !== getComputedStyle(btn).backgroundColor) return "badge not the Populate button colour";
        if (getComputedStyle(v).borderInlineStartColor !== getComputedStyle(btn).backgroundColor) return "border not the theme colour";
        return true; })()` },
    { label: "user menu: identity, groups, aligned icons, switch on its row, accent border",
      do: `(async () => { document.querySelector(".user-chip").click(); ${sleep(450)}; return true; })()`,
      expect: `(() => {
        const m = document.querySelector(".user-menu.show");
        if (!m) return "menu not open";
        if (!m.querySelector(".user-menu__avatar").textContent.trim()) return "no avatar initials";
        if (!m.querySelector(".user-menu__name").textContent.trim()) return "no name";
        if (m.querySelectorAll(".user-menu__group").length !== 2) return "groups missing";
        const icons = [...m.querySelectorAll(".dropdown-item > .los-icon:first-child")];
        if (icons.length < 5) return "items without a leading icon: " + icons.length;
        const xs = icons.map((i) => Math.round(i.getBoundingClientRect()[document.dir === "rtl" ? "right" : "left"]));
        if (Math.max(...xs) - Math.min(...xs) > 1) return "icons not aligned: " + xs.join(",");
        const row = document.getElementById("themeSwitch").closest(".dropdown-item");
        if (!row || !row.querySelector(".los-icon")) return "Dark mode row has no icon";
        const a = row.getBoundingClientRect(), s = document.getElementById("themeSwitch").getBoundingClientRect();
        if (s.top < a.top || s.bottom > a.bottom) return "switch not on the Dark mode row";
        const prim = getComputedStyle(document.documentElement).getPropertyValue("--los-primary").trim();
        const probe = document.createElement("i"); probe.style.color = prim; document.body.append(probe);
        const want = getComputedStyle(probe).color; probe.remove();
        if (getComputedStyle(m).borderTopColor !== want) return "top border not primary";
        if (document.querySelector(".user-chip").getAttribute("aria-expanded") !== "true") return "chip not expanded";
        const hb = document.querySelector(".app-header").getBoundingClientRect().bottom, mt = m.getBoundingClientRect().top;
        if (mt < hb + 4 || mt > hb + 12) return "menu top " + mt + " vs header bottom " + hb;
        if (getComputedStyle(m.querySelector(".user-menu__avatar")).color !== "rgb(255, 255, 255)") return "initials not white";
        if (m.querySelector(".los-soon")) return "Soon badge still in the menu";
        const surf = getComputedStyle(document.documentElement).getPropertyValue("--los-surface").trim();
        probe.style.color = surf; document.body.append(probe); const bg = getComputedStyle(probe).color; probe.remove();
        if (getComputedStyle(m).backgroundColor !== bg) return "menu background not the surface colour";
        return true; })()` }
  ]
};
