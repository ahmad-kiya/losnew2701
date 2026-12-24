/* Dashboard → Work Queue tiles above Application Analytics: each tile its own card, no wrapping card,
 * soft tinted (option B of mocks/dashboard-stat-tiles.html, compact): gradient icon circle, value in the tone, meta text without a background.
 * Tiles: Assigned Cases, Critical Priority, TAT / SLA at Risk, Within SLA; values from the store.
 * Application Analytics (title + chart grid) is a separate card below; Collapse hides it, the tiles stay.
 * AI Insights card (title, small "AI Powered" under it, Kiya AI logo top end, focus line, detail) sits directly above Today's Insights.
 * Run: node tests/screens.mjs tests/scenarios/dash-analytics.mjs */
export default {
  name: "Dashboard Application Analytics",
  steps: [
    { label: "stat tiles as soft tinted cards, above the analytics card", go: "views/dashboard.html",
      wait: `!!window.agCharts && !!document.querySelector("#dashChartGrid canvas") && !!document.querySelector("[data-stat='assigned']").textContent`,
      expect: `(() => {
        const card = document.querySelector("[data-block='charts'] > .dash-card.dash-analytics");
        if (!card) return "no analytics card";
        if (!card.querySelector("#dashAnalyticsTitle").textContent.trim()) return "no title";
        if (!card.querySelector("#dashChartGrid")) return "grid not inside the analytics card";
        if (card.querySelector(".dash-stats")) return "tiles still inside the analytics card";
        const own = document.querySelector("[data-block='stats'] > .dash-stats");
        if (!own) return "no stat tiles";
        if (own.closest(".dash-card")) return "tiles inside a dash-card";
        const stats = own;
        if (own.getBoundingClientRect().bottom > card.getBoundingClientRect().top + 1) return "tiles card not above the analytics card";
        const tiles = stats.querySelectorAll(".dash-stat");
        if (tiles.length !== 4) return tiles.length + " tiles";
        for (const k of ["assigned", "critical", "atRisk", "withinSla"]) {
          if (!own.querySelector("[data-stat='" + k + "']").textContent.trim()) return k + " value empty";
        }
        for (const k of ["assigned", "atRisk", "withinSla"]) {
          if (!own.querySelector("[data-stat-meta='" + k + "']").textContent.trim()) return k + " meta empty";
        }
        if ([...tiles].some((t) => !t.querySelector(".dash-ico--round .los-icon"))) return "tile without a round icon";
        // Within SLA: arrow + % on the first line, "vs. last week" on the second
        const sla = own.querySelector("[data-stat-meta='withinSla']"), tr = sla.querySelector(".dash-trend"), sub = sla.querySelector(".dash-stat__meta-sub");
        if (!tr || !sub || !sub.textContent.trim()) return "Within SLA meta not split";
        if (!/\\d/.test(tr.textContent) || tr.textContent.includes(sub.textContent)) return "trend line wrong: " + tr.textContent;
        if (tr.getClientRects().length !== 1) return "arrow and % wrap";
        if (sub.getBoundingClientRect().top < tr.getBoundingClientRect().bottom - 1) return "'vs. last week' not on the second line";
        // Gradient icon circle with a white icon; tinted tile; value in the tone; meta pill centred vertically
        for (const t of tiles) {
          const ico = t.querySelector(".dash-ico--round"), ics = getComputedStyle(ico);
          if (!ics.backgroundImage.includes("gradient")) return "icon circle without a gradient";
          if (ics.color !== "rgb(255, 255, 255)") return "icon not white";
          if (!getComputedStyle(t).backgroundImage.includes("gradient")) return "tile not tinted";
          if (getComputedStyle(t.querySelector(".dash-stat__value")).color === getComputedStyle(t.querySelector(".dash-stat__label")).color) return "value not in the tone colour";
          if (getComputedStyle(t.querySelector(".dash-stat__meta")).backgroundColor !== "rgba(0, 0, 0, 0)") return "meta has a background";
          if (t.getBoundingClientRect().height > 90) return "tile not compact: " + Math.round(t.getBoundingClientRect().height) + "px";
          if (!/-b$/.test(t.querySelector(".dash-ico--round use").getAttribute("href"))) return "tile icon not the solid one";
          const m = t.querySelector(".dash-stat__meta").getBoundingClientRect(), r = t.getBoundingClientRect();
          if (Math.abs((m.top + m.bottom) / 2 - (r.top + r.bottom) / 2) > 2) return "meta not vertically centred";
        }
        if ([...tiles].some((t) => t.querySelector(".dash-stat__value").getBoundingClientRect().top > t.querySelector(".dash-stat__label").getBoundingClientRect().top)) return "value not above the label";
        return true; })()` },

    { label: "AI Insights card above Today's Insights",
      expect: `(() => {
        const ai = document.querySelector("[data-block='ai'] .dash-ai-card"), ins = document.querySelector("[data-block='insights']");
        if (!ai) return "no AI card";
        if (ai.closest("[data-block]").nextElementSibling !== ins) return "AI card not directly before Today's Insights";
        for (const id of ["dashAiCardTitle", "dashAiFocus", "dashAiDetail"]) if (!document.getElementById(id).textContent.trim()) return id + " empty";
        const badge = ai.querySelector(".dash-ai-card__badge"), title = document.getElementById("dashAiCardTitle");
        if (!badge || !badge.textContent.trim()) return "no AI Powered text";
        if (badge.getBoundingClientRect().top < title.getBoundingClientRect().bottom - 1) return "AI Powered not under the title";
        if (parseFloat(getComputedStyle(badge).fontSize) >= parseFloat(getComputedStyle(title).fontSize)) return "AI Powered not smaller than the title";
        const logo = ai.querySelector(".dash-ai-card__logo"), lr = logo && logo.getBoundingClientRect(), cr = ai.getBoundingClientRect();
        if (!logo || !logo.complete || !logo.naturalWidth) return "Kiya AI logo missing or not loaded";
        const rtl = document.documentElement.dir === "rtl";
        if ((rtl ? lr.left - cr.left : cr.right - lr.right) > 64 || lr.top - cr.top > 24) return "logo not at the top end, beside the fold arrow";
        if (getComputedStyle(ai.querySelector(".dash-ai-card__panel")).backgroundColor !== "rgba(0, 0, 0, 0)") return "briefing text still on a tinted background";
        if (ai.getBoundingClientRect().bottom > ins.getBoundingClientRect().top + 1) return "AI card not above Today's Insights";
        return true; })()` },

    { label: "Collapse All hides the charts, the card head and the tiles stay", do: `(document.getElementById("dashCollapseBtn").click(), true)`,
      wait: `!document.getElementById("dashCharts").classList.contains("collapsing") && !document.getElementById("dashCharts").classList.contains("show")`,
      expect: `(() => {
        if (document.getElementById("dashChartGrid").offsetParent !== null) return "charts still visible";
        if (document.getElementById("dashAnalyticsTitle").offsetParent === null) return "card head hidden";
        return document.querySelector(".dash-stats").offsetParent !== null || "tiles hidden"; })()` },

    { label: "expand again", do: `(document.getElementById("dashCollapseBtn").click(), true)`,
      wait: `document.getElementById("dashCharts").classList.contains("show") && !document.getElementById("dashCharts").classList.contains("collapsing")`,
      expect: `document.getElementById("dashChartGrid").offsetParent !== null || "charts hidden"` }
  ]
};
