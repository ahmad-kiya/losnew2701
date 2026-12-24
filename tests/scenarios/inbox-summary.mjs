/* Loan summary cards moved from the Dashboard to the Inbox, above the table;
 * the Inbox cards sit outside (above) the table card. Dashboard: Work Queue tiles first, in their own card.
 * Run: node tests/screens.mjs tests/scenarios/inbox-summary.mjs [--quick] */
const ready = `(!!window.agGrid && !!jQuery("#inboxTable").data("losDatatable"))`;

export default {
  name: "inbox-summary",
  steps: [
    { label: "Inbox: four summary cards above the table card, outside it", go: "views/inbox.html", wait: ready,
      expect: `(() => {
        const cards = [...document.querySelectorAll("#inboxSummary .dash-kpi")];
        if (cards.length !== 4) return cards.length + " cards";
        if (cards.some((c) => !c.querySelector("[data-summary]").textContent.trim())) return "empty value";
        if (cards.some((c) => !c.querySelector("[data-trend] .los-icon") || !c.querySelector("[data-trend]").textContent.trim())) return "trend missing";
        const s = document.getElementById("inboxSummary").getBoundingClientRect();
        if (document.getElementById("inboxSummary").closest(".los-card")) return "cards inside the table card";
        const tb = document.getElementById("inboxTable").closest(".los-card").getBoundingClientRect();
        return s.bottom <= tb.top + 1 || "cards not above the table"; })()` },

    { label: "Inbox: separate blue → green tiles, white text, number with its unit", expect: `(() => {
        const cards = [...document.querySelectorAll("#inboxSummary .dash-kpi")];
        const bg = cards.map((c) => getComputedStyle(c).backgroundImage);
        if (bg.some((b) => !b.includes("gradient"))) return "tile without its colour";
        if (new Set(bg).size !== 4) return "tiles do not have four colours";
        if (cards.some((c) => getComputedStyle(c).color !== "rgb(255, 255, 255)")) return "text not white";
        if (cards.some((c) => !c.querySelector(".dash-kpi__unit") || !c.querySelector(".dash-kpi__unit").textContent.trim())) return "unit missing";
        if (!cards[2].querySelector(".dash-kpi__suffix")) return "percent sign not split out";
        const h = Math.max(...cards.map((c) => c.getBoundingClientRect().height));
        const phone = innerWidth < 576, max = phone ? 90 : 50; // phones: two a row, the figure under the label (P§137)
        if (h > max) return "cards too tall: " + Math.round(h) + "px (expected " + (phone ? "≤ 90" : "48") + "px)";
        if (phone && cards.length === 4 && Math.round(cards[1].getBoundingClientRect().top) !== Math.round(cards[0].getBoundingClientRect().top)) return "phone: not two a row";
        for (const c of cards) {
          const ico = c.querySelector(".dash-kpi__trend-ico");
          if (!ico || !ico.querySelector(".los-icon")) return "trend badge missing";
          if (getComputedStyle(ico).backgroundColor !== "rgb(255, 255, 255)") return "trend badge not white";
          const down = c.querySelector(".dash-kpi__trend").classList.contains("is-down");
          const col = getComputedStyle(ico).color;
          if (col !== (down ? "rgb(220, 38, 38)" : "rgb(21, 128, 61)")) return "trend arrow colour wrong: " + col;
        }
        const r = cards.map((c) => c.getBoundingClientRect());
        for (let i = 1; i < r.length; i++) {
          const sameRow = Math.abs(r[i].top - r[i - 1].top) < 2;
          const gap = sameRow ? Math.abs(r[i].left - r[i - 1].left) - r[i - 1].width : r[i].top - r[i - 1].bottom;
          if (gap < 8) return "tiles " + i + " and " + (i + 1) + " touch (gap " + gap.toFixed(1) + "px)";
        }
        return true; })()` },

    { label: "Dashboard: no summary cards; Work Queue tiles first, then Application Analytics", go: "views/dashboard.html",
      wait: `!!document.querySelector("#dashAlerts li")`,
      expect: `(() => {
        if (document.querySelector(".dash-kpi, [data-summary]")) return "summary cards still on the dashboard";
        const first = document.querySelector("#dashBlocks > [data-block]");
        if (first.dataset.block !== "stats" || !first.querySelector(".dash-stats")) return "first section: " + first.dataset.block;
        return first.nextElementSibling.dataset.block === "charts" || "second section: " + first.nextElementSibling.dataset.block; })()` },
  ],
};
