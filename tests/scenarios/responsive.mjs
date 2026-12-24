/* Responsive: dashboard title row, tiles without a lone last card, tables, dialogs, menu, search and
 * the pages that need data, on every device size. Page-by-page checks: sweep.mjs --devices.
 * Run: node tests/screens.mjs tests/scenarios/responsive.mjs --devices */
const box = (s) => `document.querySelector('${s}').getBoundingClientRect()`;
const settle = "new Promise((r) => setTimeout(r, 700))";
const layout = `(() => { const p = window.__layout(innerWidth); return p.length ? p.join("; ") : true; })()`;
// Nothing in the open panel past the screen edge
const inside = (s) => `(() => {
  const el = document.querySelector('${s}'); if (!el) return "not open";
  const r = el.getBoundingClientRect();
  if (r.left < -1 || r.right > innerWidth + 1) return "panel " + Math.round(r.left) + "-" + Math.round(r.right) + " of " + innerWidth;
  return document.documentElement.scrollWidth <= innerWidth + 1 || "page scrolls sideways";
})()`;
// Tiles: every row is full (equal right edge)
const fullRows = (s) => `(() => {
  const g = document.querySelector('${s}'), tiles = [...g.children].filter((e) => e.tagName !== "H2" && e.offsetParent);
  const last = tiles.at(-1).getBoundingClientRect(), b = g.getBoundingClientRect(), rtl = document.dir === "rtl";
  return Math.abs(rtl ? last.left - b.left : last.right - b.right) < 2 || "last tile does not reach the end of its row";
})()`;
const titleRow = `(() => {
  const t = ${box(".dash-greeting__title")}, q = ${box(".dash-quick")}, bar = ${box(".dash-greeting .dash-toolbar")};
  if (t.height > 26) return "greeting wraps (" + Math.round(t.height) + "px)";
  if (innerWidth < 576) {
    const m = ${box(".dash-mbar")};
    if (Math.abs((m.top + m.bottom) / 2 - (t.top + t.bottom) / 2) > 14 || m.left < 0 || m.right > innerWidth) return "phone icons not beside the greeting";
    return true;
  }
  if (innerWidth >= 576 && q.top > t.bottom) return "quick launch under the greeting";
  if (innerWidth < 1200 && bar.top < q.bottom - 1) return "page actions not under the quick launch";
  const links = [...document.querySelectorAll(".dash-greeting .dash-toolbar .dash-link")].filter((e) => e.offsetParent);
  return innerWidth < 768 || new Set(links.map((e) => Math.round(e.getBoundingClientRect().top / 8))).size <= (document.documentElement.lang === "en" ? 1 : 2) || "page actions wrap";
})()`;

export default { name: "responsive", steps: [
  { label: "dashboard: title row", go: "views/dashboard.html", expect: titleRow },
  { label: "dashboard: work queue rows are full", expect: fullRows(".dash-stats") },
  { label: "dashboard: customize dialog", do: `(document.querySelector('[data-bs-target="#dashCustomizeModal"]').click(), ${settle})`, expect: inside("#dashCustomizeModal.show .modal-content") },
  { label: "dashboard: rows are full", go: "views/dashboard.html", expect: fullRows(".dash-stats") },
  { label: "header: notifications", do: `(document.querySelector(".app-header .header-icon-btn__badge").closest("button").click(), ${settle})`, expect: inside(".notif-menu.show") },
  { label: "header: user menu", do: `(document.querySelector(".user-chip").click(), ${settle})`, expect: inside(".app-header__user .dropdown-menu.show") },
  { label: "spotlight search", do: `(document.getElementById("globalSearchToggle").click(), ${settle})`, expect: `(() => {
      const i = document.getElementById("spotlightInput"), r = i.getBoundingClientRect();
      if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== i) return "spotlight input covered";
      return ${layout}; })()` },
  { label: "menu opens and fits", go: "views/inbox.html", do: `(document.getElementById("sidebarToggle").click(), ${settle})`, expect: inside("#appSidebar") },
  { label: "inbox: summary rows are full", go: "views/inbox.html", expect: fullRows(".dash-summary") },
  { label: "inbox: tile view", do: `(document.querySelector('[data-inbox-view="tiles"]').click(), ${settle})`, expect: layout },
  { label: "dashboard configuration: rows are full", go: "views/dashboard-configuration.html", expect: fullRows(".dash-summary") },
  { label: "application summary: facts not cut", go: "views/basic-info.html", expect: `[...document.querySelectorAll(".los-app-summary__fact dd")].every((d) => d.scrollWidth <= d.clientWidth + 1) || "a fact is cut"` },
  { label: "application summary: progress panel", do: `(document.querySelector(".los-app-summary__toggle").click(), ${settle})`, expect: layout },
  { label: "all form sections open", do: `(document.querySelectorAll("#appContent .los-panel .collapse:not(.show)").forEach((c) => c.classList.add("show")), ${settle})`, expect: layout },
  { label: "sub product: all sections open", go: "views/sub-product-definition.html", do: `(document.querySelectorAll("#appContent .los-panel .collapse:not(.show)").forEach((c) => c.classList.add("show")), ${settle})`, expect: layout },
  { label: "empty table: header names readable", go: "views/policy-check.html", expect: `(() => {
      const h = [...document.querySelectorAll(".los-dt.is-empty .ag-header-cell-text")].filter((e) => e.offsetParent && e.textContent);
      return h.length > 0 && h.every((e) => e.scrollWidth <= e.clientWidth + 1) || "header names cut";
    })()` },
  { label: "customer 360 with a customer", go: "views/customer-360.html?app=11257", expect: layout },
  { label: "report with data", go: "views/report-view.html?r=pipeline", expect: layout },
  { label: "report: audit trail", go: "views/report-view.html?r=audit", expect: layout },
  { label: "application overview", go: "views/app-overview.html?app=11257", expect: fullRows(".app-status") },
  { label: "loan details: repayment schedule", go: "views/loan-details.html", do: `([...document.querySelectorAll("#appContent button")].find((b) => /schedule/i.test(b.id)).click(), ${settle})`, expect: inside(".modal.show .modal-content") }
] };
