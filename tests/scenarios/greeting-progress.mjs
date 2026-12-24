/* Dashboard: greeting; inside pages: page name + Quick launch; application screens:
 * "N% Completed" bar right after the help (?) button, following Mark Completed. PROGRESS §92.
 * Run: node tests/screens.mjs tests/scenarios/greeting-progress.mjs [--quick] */
const greet = (ai) => `(() => {
        const g = document.querySelector(".dash-greeting");
        if (!g) return "no greeting row";
        if (!document.querySelector(".user-chip__branch") || document.querySelector("[data-los-now]")) return "Dashboard user chip changed";
        if (!document.getElementById("dashGreeting").textContent.trim()) return "empty greeting";
        if (!document.getElementById("dashGreetingDate").textContent.trim()) return "empty date";
        if (g.querySelectorAll("nav.dash-quick .dash-quick__item").length !== 5) return "quick launch missing";
        if (!!document.getElementById("dashAiBrief") !== ${ai}) return "AI briefing ${ai ? "missing" : "shown"}";
        return true; })()`;
const page = `(() => {
        const g = document.querySelector(".dash-greeting"), n = document.querySelector(".dash-greeting h1.dash-greeting__title, .dash-greeting p[data-i18n].dash-greeting__title");
        if (!g) return "no title row";
        const now = document.querySelector(".user-chip__meta > [data-los-now]");
        if (g.querySelector(".breadcrumb") || document.querySelectorAll("#appContent .breadcrumb").length !== 1) return "breadcrumb not in the page content";
        const G = g.getBoundingClientRect(), N = n && n.getBoundingClientRect();
        if (N && innerWidth > 575 && Math.abs((G.top + G.bottom) / 2 - (N.top + N.bottom) / 2) > 3) return "page name not vertically centred";
        if (!now || now.textContent !== LOS_NOW_TEXT(LOS.I18n.lang, new Date(now.getAttribute("datetime")))) return "date and time not under the user name";
        if (document.querySelector(".user-chip__branch")) return "branch still under the user name";
        if (innerWidth > 1000) {
          const c = document.querySelector(".app-header__user").getBoundingClientRect(), a = document.querySelector(".app-header__actions").getBoundingClientRect();
          if (c.left < -1 || c.right > innerWidth + 1 || (c.left < a.right - 1 && a.left < c.right - 1)) return "user chip does not fit the header";
        }
        if (document.getElementById("dashGreeting") || document.getElementById("dashGreetingDate")) return "greeting still on an inside page";
        if (!n || !n.textContent.trim() || !n.offsetParent || n.getBoundingClientRect().width < 10) return "page name not shown";
        if (document.querySelectorAll("#appContent h1").length !== 1) return "page has " + document.querySelectorAll("#appContent h1").length + " h1";
        if (g.querySelectorAll("nav.dash-quick .dash-quick__item").length !== 5) return "quick launch missing";
        return true; })()`;
const bar = (pct) => `(() => {
        const help = document.querySelector(".page-header__actions .page-header__help");
        const p = help && help.nextElementSibling;
        if (!p || !p.classList.contains("los-app-progress")) return "no progress bar after help";
        if (document.querySelectorAll(".los-app-progress").length !== 1) return "more than one bar";
        const txt = p.querySelector(".los-app-progress__pct").textContent;
        ${pct == null ? "" : `if (txt !== "${pct}%") return "pct " + txt;`}
        if (p.getAttribute("aria-valuenow") + "%" !== txt) return "aria-valuenow " + p.getAttribute("aria-valuenow");
        if (p.querySelector(".los-app-progress__fill").style.width !== txt) return "fill width";
        return true; })()`;
const both = (a, b) => `(() => { const r = ${a}; return r !== true ? r : ${b}; })()`;
const ready = `document.querySelectorAll("nav.dash-quick .dash-quick__item").length === 5 && document.readyState === "complete"`;
const PAGES = ["app-overview.html", "app-summary.html", "app-stage.html", "customer-360.html", "reports.html", "report-view.html", "dashboard-configuration.html",
  "personal-info.html", "personal-info-detail.html", "affordability.html", "scheme-definition.html", "sub-productmaster.html"];

export default {
  name: "Page name on inside pages + header progress bar",
  steps: [
    { label: "dashboard: greeting, no AI button (AI briefing is a card)", go: "views/dashboard.html", wait: ready, expect: greet(false) },
    { label: "inbox: page name", go: "views/inbox.html", wait: ready, expect: page },
    ...PAGES.map((p) => ({ label: p + ": page name", go: "views/" + p, wait: ready, expect: page })),
    { label: "product master: page name", go: "views/product-master.html", wait: ready, expect: page },
    { label: "basic info: page name + bar", go: "views/basic-info.html?app=11281", wait: ready,
      do: `(LOS_PROGRESS.clear(), LOS.appNav.refresh(), true)`, expect: both(page, bar(0)) },
    { label: "mark Basic completed → bar grows", do: `(LOS_PROGRESS.mark(LOS_APP.currentId(), "basic", "all", 1), LOS.appNav.refresh(), true)`,
      expect: `(() => { const v = +document.querySelector(".los-app-progress").getAttribute("aria-valuenow"); return v > 0 || "still " + v; })()` },
    { label: "income details: bar", go: "views/income-details.html", wait: ready, expect: both(page, bar(null)) },
    { label: "offer details (submenu): bar", go: "views/offer-details.html", wait: ready, expect: bar(null) }
  ]
};
