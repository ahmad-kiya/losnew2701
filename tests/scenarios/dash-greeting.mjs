/* Dashboard greeting + quick launch (Inbox, Customer 360, Reports, Letters / Documents Soon) ; no AI briefing button in the row (the AI Insights is a card in the side column).
 * Greeting: "Good morning, Sara" (first name from the session; the runner logs in as Sara Ahmed) + localised date and time.
 * Run: node tests/screens.mjs tests/scenarios/dash-greeting.mjs */
// Icon-only links: one fixed blue on every page, no text, border or Soon label (Letters / Documents keep the message on click),
// name in the tooltip + aria-label in the current language, 28px round gradient with a white icon
const ICONS = `(() => {
  if (innerWidth < 576 && document.body.dataset.page === "dashboard") return true; // phones: icons in the Quick launch menu (phone steps)
  const a = [...document.querySelectorAll("nav.dash-quick .dash-quick__item")];
  if (a.some((x) => /\\bdash-tone-/.test(x.className))) return "a link still has a tone class";
  if (document.querySelector(".dash-quick .los-soon")) return "Soon label still shown";
  const bg = a.map((x) => getComputedStyle(x.querySelector(".dash-quick__icon")).backgroundImage);
  if (new Set(bg).size !== 1) return "the five icons do not share one colour";
  if (!bg[0].includes("rgb(0, 99, 186)")) return "icon colour is not the fixed blue: " + bg[0];
  const keys = ["nav.sales.inbox", "nav.misc.customer360", "nav.reports", "dash.quickLetters", "header.documents"];
  for (let i = 0; i < 5; i++) {
    const want = LOS.I18n.t(keys[i]), tip = bootstrap.Tooltip.getInstance(a[i]);
    if (a[i].textContent.trim()) return "link " + i + " still shows text";
    if (a[i].getAttribute("aria-label") !== want) return "link " + i + " aria-label: " + a[i].getAttribute("aria-label");
    if (!tip) return "link " + i + " has no tooltip";
    tip.show();
    const shown = document.getElementById(a[i].getAttribute("aria-describedby"));
    if (!shown || shown.textContent.trim() !== want) return "link " + i + " tooltip: " + (shown && shown.textContent);
    tip.hide();
  }
  for (const x of a) {
    const s = getComputedStyle(x);
    if (parseFloat(s.borderTopWidth)) return "border still shown";
    const r = x.getBoundingClientRect();
    if (Math.round(r.width) !== 28 || Math.round(r.height) !== 28) return "icon size " + r.width + " x " + r.height;
    const ic = getComputedStyle(x.querySelector(".dash-quick__icon"));
    if (!ic.backgroundImage.includes("gradient")) return "icon has no gradient";
    if (ic.borderTopLeftRadius !== "50%" && parseFloat(ic.borderTopLeftRadius) < 13) return "icon not round";
    if (ic.color !== "rgb(255, 255, 255)") return "icon not white: " + ic.color;
  }
  return true; })()`;

export default {
  name: "Dashboard greeting",
  steps: [
    { label: "greeting shown", go: "views/dashboard.html", wait: `document.getElementById("dashGreeting").textContent`,
      expect: `(() => {
        const g = document.getElementById("dashGreeting"), d = document.getElementById("dashGreetingDate");
        if (!g || !g.textContent.includes("Sara")) return "greeting missing name: " + (g && g.textContent);
        if (g.textContent.includes("Ahmed")) return "greeting uses full name";
        if (!/\\d/.test(d.textContent)) return "date/time missing: " + d.textContent;
        if (document.querySelector(".dash-greeting__sep, [data-i18n='dash.greetSub']")) return "dot / overview text still shown";
        if (document.querySelector(".dash-greeting__meta").textContent.trim() !== d.textContent.trim()) return "more than the date and time under the greeting";
        if (!d.getAttribute("datetime")) return "datetime attribute missing";
        const top = g.getBoundingClientRect().top, sum = document.querySelector(".dash-stats").getBoundingClientRect().top;
        if (top >= sum) return "greeting not above the cards";
        return true; })()` },
    { label: "no AI briefing button in the greeting row; the AI card is there", expect: `(() => {
        if (document.getElementById("dashAiBrief") || document.querySelector(".dash-greeting .dash-ai-btn")) return "AI button still in the row";
        return !!document.querySelector(".dash-ai-card") || "AI Insights card missing"; })()` },
    { label: "quick launch links", expect: `(() => {
        const a = [...document.querySelectorAll("nav.dash-quick .dash-quick__item")];
        if (a.length !== 5) return a.length + " quick links, expected 5";
        const want = ["inbox.html", "customer-360.html", "reports.html"];
        for (let i = 0; i < 3; i++) if (!a[i].getAttribute("href").endsWith(want[i]) || a[i].hasAttribute("data-los-soon")) return "link " + i + " wrong";
        if (!a[3].hasAttribute("data-los-soon") || !a[4].hasAttribute("data-los-soon")) return "Letters / Documents not Soon";
        const g = document.querySelector(".dash-greeting__text").getBoundingClientRect();
        const q = document.querySelector(".dash-quick").getBoundingClientRect();
        if (innerWidth >= 992) {
          if (Math.abs((q.top + q.bottom) / 2 - (g.top + g.bottom) / 2) > 12) return "quick launch not on the greeting row";
          const rtl = document.documentElement.dir === "rtl";
          if (rtl ? !(q.right <= g.left) : !(q.left >= g.right)) return "quick launch not after the greeting";
        } else if (innerWidth < 576) { if (q.width) return "quick launch row still shown on a phone"; }
        else if (q.top < g.bottom - 1) return "quick launch not below the greeting on a narrow screen";
        return true; })()` },
    { label: "Letters shows the Soon toast", do: `document.querySelectorAll("nav.dash-quick .dash-quick__item")[3].click()`,
      wait: `document.querySelector(".toast, .los-toast")` },
    { label: "quick launch icons: tooltip, no text or border (Dashboard)", expect: ICONS },
    // Phones: four round icon buttons beside the greeting; the toolbar and quick launch row are hidden
    { label: "phone bar: beside the greeting, toolbar hidden", expect: `(() => {
        const bar = document.querySelector(".dash-mbar"), b = [...bar.querySelectorAll(".dash-mbar__btn")];
        if (innerWidth >= 576) return getComputedStyle(bar).display === "none" || "phone bar shown on a wide screen";
        if (b.length !== 4) return b.length + " buttons, expected 4";
        if (document.querySelector(".dash-greeting > .dash-toolbar").offsetParent) return "toolbar still shown";
        const g = document.querySelector(".dash-greeting__text").getBoundingClientRect(), r = bar.getBoundingClientRect();
        if (Math.abs((r.top + r.bottom) / 2 - (g.top + g.bottom) / 2) > 14) return "bar not on the greeting row";
        const rtl = document.documentElement.dir === "rtl";
        if (rtl ? r.right > g.left + 1 : r.left < g.right - 1) return "bar not after the greeting";
        if (r.left < 0 || r.right > innerWidth) return "bar off screen";
        const keys = ["dash.newApps", "dash.quick", "dash.otherLinks", "fm.collapseAll"];
        for (let i = 0; i < 4; i++) {
          const s = b[i].getBoundingClientRect();
          if (Math.round(s.width) !== 32 || Math.round(s.height) !== 32) return "button " + i + " size " + s.width;
          if (b[i].getAttribute("aria-label") !== LOS.I18n.t(keys[i])) return "button " + i + " aria-label " + b[i].getAttribute("aria-label");
          if (b[i].textContent.trim()) return "button " + i + " shows text";
        }
        return true; })()` },
    { label: "phone bar: Quick launch menu", do: `innerWidth < 576 && document.querySelectorAll(".dash-mbar__btn")[1].click()`,
      expect: `(() => {
        if (innerWidth >= 576) return true;
        const m = document.querySelector(".dash-mbar__menu.show");
        if (!m) return "menu not open";
        const a = [...m.querySelectorAll(".dash-quick__item")];
        if (a.length !== 5) return a.length + " links";
        if (a.some((x) => x.hasAttribute("data-bs-toggle"))) return "tooltip left on a menu link";
        if (a[0].getAttribute("aria-label") !== LOS.I18n.t("nav.sales.inbox")) return "aria-label " + a[0].getAttribute("aria-label");
        const r = m.getBoundingClientRect();
        if (r.left < 0 || r.right > innerWidth + 1) return "menu off screen";
        return true; })()` },
    { label: "phone bar: Other links menu, Team scope", do: `innerWidth < 576 && document.querySelectorAll(".dash-mbar__btn")[2].click()`,
      expect: `(() => {
        if (innerWidth >= 576) return true;
        const m = document.querySelector("#dashMbarLinks.show");
        if (!m) return "menu not open";
        const r = m.getBoundingClientRect();
        if (r.left < 0 || r.right > innerWidth + 1) return "menu off screen";
        m.querySelector("[data-scope='team']").click();
        if (!document.querySelector("#dashTeamMenu [data-scope='team']").classList.contains("active")) return "scope not shared with Team Viewer";
        if (!m.querySelector("[data-scope='team']").classList.contains("active")) return "phone menu not marked";
        return true; })()` },
    { label: "phone bar: Collapse All folds the cards", do: `innerWidth < 576 && document.getElementById("dashMbarCollapse").click()`,
      wait: `innerWidth >= 576 || !document.querySelector(".dash-card__collapse.show, .dash-card__collapse.collapsing")`,
      expect: `(() => {
        if (innerWidth >= 576) return true;
        const b = document.getElementById("dashMbarCollapse");
        if (b.getAttribute("aria-expanded") !== "false" || !b.classList.contains("collapsed")) return "button state not updated";
        return b.getAttribute("aria-label") === LOS.I18n.t("fm.expandAll") || "label " + b.getAttribute("aria-label"); })()` },
    // Inside pages: the same icons in the title row (a menu on phones); see quick-launch-btns.mjs
    { label: "same icons in an inside page's Quick launch (Basic Details)", go: "views/basic-info.html",
      wait: `document.querySelectorAll("nav.dash-quick .dash-quick__item").length === 5`,
      do: `(innerWidth < 576 && document.querySelector(".dash-mbar--page [data-bs-toggle=dropdown]").click(), await new Promise((r) => setTimeout(r, 300)), true)`,
      expect: `innerWidth < 576 ? ${ICONS.replace(/nav\.dash-quick \.dash-quick__item/g, ".dash-mbar--page .dash-quick__item")} : ${ICONS}` },
  ],
};
