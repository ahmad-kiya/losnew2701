/* Inside pages: from 576px the five Quick launch shortcuts show in the title row (.dash-quick);
 * on phones one Quick launch button (.dash-mbar) opens a menu with them, beside the page name.
 * Home is in the top header bar at every width (§152); the Dashboard hides it on phones.
 * Inbox Grid / Tile switch: icons only below 576px (§151).
 * Run: node tests/screens.mjs tests/scenarios/quick-launch-btns.mjs [--quick] */
const BAR = `(() => {
  const home = document.querySelector(".app-header .app-header__quick a[href$='dashboard.html']");
  if (!home || !home.offsetWidth) return "Home not in the header bar";
  const bar = document.querySelector(".dash-greeting > .dash-mbar--page");
  const row = document.querySelector(".dash-greeting > nav.dash-quick");
  if (innerWidth >= 576) {
    if (bar && bar.offsetParent) return "compact bar shown on a wide screen";
    if (!row || !row.offsetParent) return "quick launch row not shown";
    const a = [...row.querySelectorAll(".dash-quick__item")];
    if (a.length !== 5 || a.some((x) => !x.offsetWidth)) return "row items " + a.length;
    const t = document.querySelector(".dash-greeting__title").getBoundingClientRect(), m = row.getBoundingClientRect();
    if (Math.abs((m.top + m.bottom) / 2 - (t.top + t.bottom) / 2) > 14) return "row not beside the page name";
    return document.documentElement.scrollWidth <= innerWidth + 1 || "page scrolls sideways";
  }
  if (row && row.offsetParent) return "quick launch row shown on a phone";
  if (!bar || !bar.offsetParent) return "compact bar not shown";
  const b = [...bar.querySelectorAll(":scope > .dash-mbar__btn, :scope > .dropdown > .dash-mbar__btn")];
  if (b.length !== 1) return "buttons " + b.length;
  if (b[0].getAttribute("aria-label") !== LOS.I18n.t("dash.quick")) return "Quick launch label";
  if (bar.querySelector(".los-icon[data-icon=home]")) return "Home still in the title row";
  const h = home.getBoundingClientRect(), hd = document.querySelector(".app-header").getBoundingClientRect();
  if (h.top < hd.top - 1 || h.bottom > hd.bottom + 1 || h.left < -1 || h.right > innerWidth + 1) return "Home outside the header bar";
  for (const x of b) {
    const r = x.getBoundingClientRect();
    if (Math.round(r.width) < 28 || Math.abs(r.width - r.height) > 1) return "button size " + r.width + "x" + r.height;
    if (x.querySelector(".los-icon").getBoundingClientRect().width < 14) return "icon not visible";
  }
  const t = document.querySelector(".dash-greeting__title").getBoundingClientRect(), m = bar.getBoundingClientRect();
  if (Math.abs((m.top + m.bottom) / 2 - (t.top + t.bottom) / 2) > 14) return "bar not beside the page name";
  return document.documentElement.scrollWidth <= innerWidth + 1 || "page scrolls sideways"; })()`;

const MENU = `(() => {
  if (innerWidth >= 576) return true;
  const menu = document.querySelector(".dash-mbar--page .dash-mbar__menu.show");
  if (!menu) return "menu not open";
  const r = menu.getBoundingClientRect();
  if (r.left < -1 || r.right > innerWidth + 1) return "menu off screen";
  const a = [...menu.querySelectorAll(".dash-quick__item")];
  if (a.length !== 5) return "items " + a.length;
  if (a.some((x) => !x.offsetWidth)) return "an item is hidden";
  return true; })()`;

const SWITCH = `(() => {
  for (const b of document.querySelectorAll(".los-view-switch__btn")) {
    const ic = b.querySelector(".los-icon").getBoundingClientRect();
    if (ic.width < 14 || ic.height < 14) return "switch icon hidden";
    const txt = b.querySelector("span:not(.los-icon)");
    // Icons only on phones (§151); icon and text from 576px
    if (innerWidth >= 576 && !txt.offsetWidth) return "switch text hidden";
    if (innerWidth < 576 && txt.offsetWidth) return "switch text shown on a phone";
  }
  return document.documentElement.scrollWidth <= innerWidth + 1 || "page scrolls sideways"; })()`;

const open = `(innerWidth >= 576 || document.querySelector(".dash-mbar--page [data-bs-toggle=dropdown]").click(), await new Promise((r) => setTimeout(r, 300)), true)`;

export default {
  name: "Inside-page compact bar + view switch",
  steps: [
    { label: "inbox: Quick launch; Home in the header", go: "views/inbox.html",
      wait: `document.querySelectorAll(".dash-quick__item").length === 10`, expect: BAR },
    { label: "inbox: Quick launch menu", do: open, expect: MENU },
    { label: "inbox: Grid / Tile switch visible", do: `(document.body.click(), true)`, expect: SWITCH },
    { label: "basic details: Quick launch; Home in the header", go: "views/basic-info.html?app=11201",
      wait: `document.querySelectorAll(".dash-quick__item").length === 10`, expect: BAR },
    { label: "basic details: Quick launch menu", do: open, expect: MENU },
    { label: "dashboard keeps its own quick launch", go: "views/dashboard.html",
      wait: `!!document.getElementById("dashGreeting").textContent`,
      expect: `(() => {
        if (document.querySelector(".dash-mbar--page")) return "dashboard got the inside-page bar";
        const home = document.querySelector(".app-header__quick a[href$='dashboard.html']");
        return innerWidth >= 992 || !home.offsetWidth || "header Home shown on the dashboard phone layout"; })()` },
  ],
};
