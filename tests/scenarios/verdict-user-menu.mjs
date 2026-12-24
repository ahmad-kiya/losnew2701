/* Dedupe verdict banner (SF: out of the panel, larger) and the user menu (P3 accent list).
 * - Lead Creation: the dedupe result is a .los-verdict in the page flow (no .los-panel, no Hide toggle):
 *   clear → success tone + New Lead; blacklisted / active lead → danger tone with reasons; headline ≥ 18px.
 *   match → review tone in the theme colour (same as the Populate button).
 * - Header: the user menu opens 8px below the header, white initials, surface background, no Soon badge; shows the identity block and two groups; every item's icon sits in one column;
 *   the Dark mode switch is on the same row as its icon and label; accent top border is the primary colour.
 * Run: node tests/screens.mjs tests/scenarios/verdict-user-menu.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const search = (idType, idNo, mobile) => `(async () => {
  jQuery("#lcIdType").val(${JSON.stringify(idType)}).trigger("change");
  jQuery("#lcIdNumber").val(${JSON.stringify(idNo)}).trigger("input");
  jQuery("#lcMobile").val(${JSON.stringify(mobile)}).trigger("input");
  document.getElementById("lcSearch").click();
  ${sleep(700)};
  const yes = document.getElementById("lcMatchYes");
  if (yes && yes.offsetParent) { yes.click(); ${sleep(500)}; }
  return true; })()`;
const verdict = (tone) => `(() => {
  const v = document.querySelector("#lcDedupePanel .los-verdict");
  if (!v) return "no verdict banner";
  if (v.closest(".los-panel")) return "verdict still inside a panel";
  if (document.getElementById("lcDedupeBody")) return "old collapsible body still on the page";
  if (!v.classList.contains("los-verdict--${tone}")) return "tone: " + v.className;
  const title = v.querySelector(".los-verdict__title");
  if (!title || parseFloat(getComputedStyle(title).fontSize) < 18) return "headline not large";
  const badge = getComputedStyle(v.querySelector(".los-verdict__badge .los-icon"), "::before").content;
  if (badge === "none" || badge === '""') return "badge glyph missing";
  return true; })()`;

export default {
  name: "Verdict banner + user menu",
  steps: [
    { label: "dedupe clear: success verdict with New Lead, no records", go: "views/lead-creation.html",
      do: search("PASSPORT", "ZX9081726", "9990001"),
      expect: `(() => {
        const r = ${verdict("success")}; if (r !== true) return r;
        if (!document.querySelector(".los-verdict__action #lcCreateLead")) return "New Lead missing";
        if (document.querySelector(".los-verdict__reasons")) return "reasons shown for a clear result";
        if (!document.getElementById("lcDedupeRecords").hidden) return "records shown for a clear result";
        return true; })()` },
    { label: "dedupe hard alert: danger verdict with reasons and a records count", go: "views/lead-creation.html",
      do: search("PAN", "DEKPP1078G", "2424376078"),
      expect: `(() => {
        const r = ${verdict("danger")}; if (r !== true) return r;
        const reasons = document.querySelectorAll(".los-verdict__reason");
        if (reasons.length < 2) return "reasons: " + reasons.length;
        if (!document.querySelector(".los-verdict__reason--danger")) return "no hard-alert reason";
        if (parseFloat(getComputedStyle(reasons[0]).fontSize) < 14) return "reason text too small";
        const n = document.getElementById("lcDedupeCount").textContent.trim();
        if (!n || n === "0") return "records count empty";
        if (document.getElementById("lcDedupeRecords").hidden) return "records hidden";
        return true; })()` },
    { label: "dedupe match: review verdict in the theme colour with Populate", go: "views/lead-creation.html",
      do: search("PAN", "DEKPP1078G", "1234567"),
      expect: `(() => {
        const r = ${verdict("warning")}; if (r !== true) return r;
        if (!document.querySelector(".los-verdict__action #lcPopulate")) return "Populate missing";
        const v = document.querySelector(".los-verdict"), btn = document.getElementById("lcPopulate");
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
