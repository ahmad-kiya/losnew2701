/* Title row (page name + Quick launch) on Lead List, Lead Creation, Lead Conversion and Rejected Lead List:
 * page name, no greeting, 5 quick links, no AI briefing button, row above the page card.
 * Run: node tests/screens.mjs tests/scenarios/lead-greeting.mjs */
const check = `(() => {
  const n = document.querySelector(".dash-greeting h1.dash-greeting__title, .dash-greeting p[data-i18n].dash-greeting__title");
  if (document.getElementById("dashGreeting")) return "greeting still shown";
  if (!n || !n.textContent.trim() || n.getBoundingClientRect().width < 10) return "page name not shown";
  if (document.querySelectorAll("nav.dash-quick .dash-quick__item").length !== 5) return "quick links not 5";
  if (document.querySelector(".dash-quick__item[aria-current]")) return "a quick link marked current";
  if (document.getElementById("dashAiBrief")) return "AI briefing button shown";
  const row = document.querySelector(".dash-greeting").getBoundingClientRect(), card = document.querySelector(".los-card").getBoundingClientRect();
  if (row.bottom > card.top) return "title row not above the page card";
  return true; })()`;
export default {
  name: "Lead pages title row",
  steps: ["lead-list", "lead-creation", "lead-conversion", "rejected-lead-list"].map((p) =>
    ({ label: p + " page name", go: "views/" + p + ".html", wait: `document.querySelectorAll("nav.dash-quick .dash-quick__item").length === 5`, expect: check })),
};
