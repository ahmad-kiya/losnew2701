/* Header icons (all widths, phones too): Messages, Email and Documents removed; an App Summary icon (summarize) links to
 * views/app-summary.html, carrying ?app= from the current page when there is one.
 * Run: node tests/screens.mjs tests/scenarios/header-app-summary.mjs [--quick] */
const check = (app) => `(() => {
  const h = document.querySelector(".app-header");
  if (!h) return "no header";
  for (const n of ["chat", "mail", "folder_open"]) if (h.querySelector('.header-icon-btn [data-icon="' + n + '"]')) return n + " icon still in header";
  const a = document.getElementById("headerAppSummary");
  if (!a) return "App Summary icon missing";
  if (!a.querySelector('[data-icon="summarize"]')) return "App Summary icon glyph";
  if (a.hasAttribute("data-los-soon")) return "App Summary marked Soon";
  const r = a.getBoundingClientRect();
  if (!a.offsetParent || r.width < 20 || r.left < 0 || r.right > innerWidth) return "App Summary not visible at " + innerWidth + "px";
  const want = LOS.I18n.t("app.nav.summary");
  if (a.getAttribute("aria-label") !== want || a.getAttribute("title") !== want) return "label " + a.getAttribute("aria-label");
  const u = new URL(a.href);
  if (!u.pathname.endsWith("/views/app-summary.html")) return "href " + a.href;
  if ((u.searchParams.get("app") || "") !== ${JSON.stringify(app)}) return "app param " + u.search;
  return true; })()`;
export default {
  name: "Header App Summary icon",
  steps: [
    { label: "Dashboard", go: "views/dashboard.html", expect: check("") },
    { label: "Basic Details with app", go: "views/basic-info.html?app=11281", expect: check("11281") },
    { label: "Open App Summary", do: "document.getElementById('headerAppSummary').click()", wait: "document.body.dataset.page === 'app-summary' || location.pathname.endsWith('app-summary.html')",
      expect: "location.pathname.endsWith('/views/app-summary.html') || location.href" }
  ]
};
