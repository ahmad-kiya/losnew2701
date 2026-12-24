/* Dashboard: a chevron in each card head (charts, AI Insights, Today's Insights, Key Alerts, Company
 * Broadcast) folds the card body; Collapse All / Expand All in the toolbar does all five.
 * The head stays; the label follows the state (Collapse / Expand); the card shrinks to its head.
 * Also reports the layout gap under a collapsed side card on wide screens.
 * Run: node tests/screens.mjs tests/scenarios/dash-card-collapse.mjs */
const btn = (id) => `document.querySelector("[aria-controls='${id}']")`;
const settled = (id) => `!document.getElementById("${id}").classList.contains("collapsing")`;
const card = (id) => `document.getElementById("${id}").closest(".dash-card")`;

export default {
  name: "Dashboard card collapse",
  steps: [
    { label: "all cards open, each with a labelled chevron", go: "views/dashboard.html",
      wait: `!!document.querySelector("#dashAlerts li") && !!document.querySelector("#dashCounters .dash-counter")`,
      expect: `(() => {
        for (const id of ["dashCharts", "dashAiBody", "dashInsightsBody", "dashAlertsBody", "dashBroadcastBody"]) {
          const b = document.querySelector("[aria-controls='" + id + "']");
          if (!b) return id + ": no toggle";
          if (b.getAttribute("aria-expanded") !== "true") return id + ": not expanded";
          if (!b.getAttribute("aria-label") || !b.title) return id + ": unlabelled toggle";
          if (!document.getElementById(id).classList.contains("show")) return id + ": body hidden";
        }
        return true; })()` },

    { label: "collapse Today's Insights", do: `(${btn("dashInsightsBody")}.click(), true)`,
      wait: `${settled("dashInsightsBody")} && !document.getElementById("dashInsightsBody").classList.contains("show")
        && (innerWidth < 1200 || !!document.getElementById("dashBlocks").style.gridTemplateRows)`,
      expect: `(() => {
        const b = ${btn("dashInsightsBody")}, c = ${card("dashInsightsBody")};
        if (b.getAttribute("aria-expanded") !== "false") return "aria-expanded not false";
        if (b.getAttribute("aria-label") === document.querySelector("[aria-controls='dashAlertsBody']").getAttribute("aria-label")) return "label did not change";
        if (document.getElementById("dashCounters").offsetParent !== null) return "counters still visible";
        const head = c.querySelector(".dash-card__head").getBoundingClientRect();
        const r = c.getBoundingClientRect();
        if (r.bottom - head.bottom > 24) return "card did not shrink to its head: " + Math.round(r.bottom - head.bottom) + "px";
        if (document.querySelector("#dashAlerts").offsetParent === null) return "alerts hidden too";
        if (innerWidth >= 1200) {
          // wide: Key Alerts moves up under the folded card (side cards keep their own height)
          const a = ${card("dashAlertsBody")}.getBoundingClientRect();
          const ch = document.querySelector("[data-block='charts']").getBoundingClientRect();
          if (a.top - r.bottom > 20) return "hole under the folded card: " + Math.round(a.top - r.bottom) + "px";
          if (a.bottom > ch.bottom + 2) return "alerts below the end of the charts";
        }
        return true; })()` },

    { label: "collapse Key Alerts too", do: `(${btn("dashAlertsBody")}.click(), true)`,
      wait: `${settled("dashAlertsBody")} && !document.getElementById("dashAlertsBody").classList.contains("show")`,
      expect: `document.querySelector("#dashAlerts").offsetParent === null || "alerts still visible"` },

    { label: "expand both again", do: `(${btn("dashInsightsBody")}.click(), ${btn("dashAlertsBody")}.click(), true)`,
      wait: `${settled("dashInsightsBody")} && ${settled("dashAlertsBody")} && document.getElementById("dashAlertsBody").classList.contains("show") && document.getElementById("dashInsightsBody").classList.contains("show")`,
      expect: `(() => {
        if (${btn("dashInsightsBody")}.getAttribute("aria-expanded") !== "true") return "insights not expanded";
        if (document.getElementById("dashCounters").offsetParent === null) return "counters hidden";
        return true; })()` },

    { label: "Collapse All folds the five cards", do: `(document.getElementById("dashCollapseBtn").click(), true)`,
      wait: `document.querySelectorAll(".dash-card__collapse:not(.show):not(.collapsing)").length === 5`,
      expect: `(() => {
        const b = document.getElementById("dashCollapseBtn");
        if (b.querySelector("span").dataset.i18n !== "fm.expandAll" || b.getAttribute("aria-expanded") !== "false") return "button does not say Expand All";
        if (document.querySelector(".dash-stats").offsetParent === null) return "tiles hidden";
        for (const c of document.querySelectorAll(".dash-card__collapse")) {
          const card = c.closest(".dash-card"), head = card.querySelector(".dash-card__head");
          if (card.getBoundingClientRect().bottom - head.getBoundingClientRect().bottom > 24) return c.id + ": card did not shrink to its head";
          if (!card.querySelector(".dash-card__toggle").classList.contains("collapsed")) return c.id + ": chevron not flipped";
        }
        return true; })()` },

    { label: "one card opened: still Expand All", do: `(${btn("dashCharts")}.click(), true)`,
      wait: `${settled("dashCharts")} && document.getElementById("dashCharts").classList.contains("show")`,
      expect: `(() => {
        if (document.getElementById("dashCollapseBtn").querySelector("span").dataset.i18n !== "fm.expandAll") return "button changed too early";
        return document.getElementById("chartStatus").getBoundingClientRect().height > 50 || "chart has no height after opening"; })()` },

    { label: "Expand All opens every card", do: `(document.getElementById("dashCollapseBtn").click(), true)`,
      wait: `document.querySelectorAll(".dash-card__collapse.show:not(.collapsing)").length === 5`,
      expect: `document.getElementById("dashCollapseBtn").querySelector("span").dataset.i18n === "fm.collapseAll" || "button does not say Collapse All"` }
  ]
};
