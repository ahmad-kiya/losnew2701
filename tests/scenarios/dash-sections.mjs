/* SF-62: rearrange the Dashboard sections (Work Queue tiles / Application Analytics / AI Insights / Today's Insights / Key Alerts /
 * Company Broadcast) with the toolbar under the tiles. Wide screens: charts on the left, Insights and Alerts
 * in a right column, Broadcast full width. Rearrange mode: each section gets a bar (grip + name);
 * the bar drags, not the section. Arrow / Home / End on a grip; Customize Dashboard → Sections
 * Move up / down; saved per user ("los.dashBlocks.maker"); Reset layout; chart card drag still works.
 * The Work Queue tiles are the first section, then Application Analytics; the loan summary cards moved to the Inbox.
 * Also checks the new panels render (counters, week, alerts, broadcast)
 * and that the worklist grid is gone.
 * Run: node tests/screens.mjs tests/scenarios/dash-sections.mjs */
const DEFAULT = "stats,charts,ai,insights,alerts,broadcast";
const BLOCKS = `[...document.querySelectorAll("#dashBlocks > [data-block]")].map((b) => b.dataset.block).join()`;
const CHARTS = `[...document.querySelectorAll("#dashChartGrid > [data-widget]")].map((c) => c.dataset.widget).join()`;
const SAVED = `(localStorage.getItem("los.dashBlocks.maker") || "")`;
const block = (id) => `document.querySelector("#dashBlocks > [data-block='${id}']")`;
const grip = (id) => `${block(id)}.querySelector("[data-grip='block']")`;
const key = (id, k) => `${grip(id)}.dispatchEvent(new KeyboardEvent("keydown", { key: "${k}", bubbles: true }))`;
const rect = (id) => `${block(id)}.getBoundingClientRect()`;
// Simulated HTML5 drag: dragstart on `src`, dragover `dst` at its start / end edge (side by side)
// or top / bottom edge (stacked), then drop
const drag = (src, dst, after) => `(() => {
  const dt = new DataTransfer(), s = ${src}, d = ${dst};
  s.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
  const r = d.getBoundingClientRect(), rtl = document.documentElement.dir === "rtl";
  const stacked = r.width > d.parentElement.getBoundingClientRect().width * 0.75;
  const endX = rtl ? r.left + 5 : r.right - 5, startX = rtl ? r.right - 5 : r.left + 5;
  const x = stacked ? r.left + r.width / 2 : (${after} ? endX : startX);
  const y = stacked ? (${after} ? r.bottom - 5 : r.top + 5) : r.top + r.height / 2;
  d.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
  d.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
  s.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
  return true; })()`;

export default {
  name: "Dashboard sections",
  steps: [
    { label: "clean start", go: "views/dashboard.html",
      do: `(["dashBlocks", "dashOrder", "dashHidden"].forEach((k) => localStorage.removeItem("los." + k + ".maker")), true)` },

    { label: "default: Work Queue tiles under the greeting, then the toolbar, then the other sections; no worklist", go: "views/dashboard.html",
      wait: `!!window.agCharts && !!document.querySelector("#dashChartGrid canvas") && !!document.querySelector("#dashAlerts li")`,
      expect: `(() => {
        if (${BLOCKS} !== "${DEFAULT}") return "default sections: " + ${BLOCKS};
        if (document.getElementById("dashWorklistTable") || document.querySelector("[data-block='worklist']")) return "worklist still on the page";
        const g = document.querySelector(".dash-greeting").getBoundingClientRect().bottom;
        const tb = document.querySelector(".dash-toolbar").getBoundingClientRect();
        if (${rect("stats")}.top < g - 1) return "tiles above the greeting";
        if (tb.top < ${rect("stats")}.bottom - 1) return "toolbar not below the Work Queue tiles";
        if (tb.bottom > ${rect("charts")}.top + 1) return "toolbar not above the charts";
        if (document.querySelector("#dashBlocks [data-drag-bar]:not([hidden])")) return "section bar shown before Rearrange";
        const rows = document.querySelectorAll("#dashSectionList > [data-order-row]");
        if (rows.length !== 6) return rows.length + " section rows in Customize";
        if ([...rows].some((r) => !r.querySelector(".dash-order-row__name").textContent.trim())) return "section row without a name";
        return true; })()` },

    { label: "panels: no summary cards, no stage chart, counters, week, agenda, alerts, broadcast",
      expect: `(() => {
        if (document.querySelector("[data-summary], [data-trend], .dash-kpi")) return "loan summary cards still on the dashboard";
        if (!document.getElementById("dashTaskPct").textContent.trim()) return "task % empty";
        if (!document.querySelector("[data-legend-for='chartTask'] .los-chart-legend__value")) return "task legend without values";
        const pl = document.querySelector("[data-legend-for='chartProduct']"), pi = [...pl.children].map((x) => x.getBoundingClientRect());
        if (pi.length > 1 && Math.abs(pi[0].top - pi[1].top) > 2) return "product legend not in two columns";
        if (pl.getBoundingClientRect().height > 95) return "product legend too tall: " + Math.round(pl.getBoundingClientRect().height) + "px";
        if ([...pl.children].some((x) => x.scrollWidth > x.clientWidth + 1)) return "product legend text cut off";
        if (document.querySelector("#dashStages, [data-widget='stage'], [data-widget-toggle='stage']")) return "Stage-Wise chart still on the dashboard";
        if (document.querySelectorAll("#dashCounters .dash-counter").length !== 3) return "counters missing";
        if (document.querySelectorAll("#dashWeek [data-day]").length !== 7) return "week strip not 7 days";
        if (document.querySelectorAll("#dashWeek [aria-pressed='true']").length !== 1) return "no selected day";
        if (document.querySelectorAll("#dashAgenda .dash-agenda__item").length !== 3) return "today's agenda not 3 items";
        const nAlerts = document.querySelectorAll("#dashAlerts .dash-alert").length;
        if (nAlerts < 2 || nAlerts > 3) return nAlerts + " alerts (want 2–3)";
        if (!document.getElementById("dashBcTitle").textContent.trim()) return "broadcast title empty";
        if (document.querySelectorAll("#dashBcDots .dash-dot").length !== 3) return "broadcast dots missing";
        if (window.innerWidth >= 1200) {
          const c = ${rect("charts")}, ai = ${rect("ai")}, i = ${rect("insights")}, a = ${rect("alerts")}, b = ${rect("broadcast")};
          const rtl = document.documentElement.dir === "rtl";
          if (rtl ? i.right > c.left + 1 : i.left < c.right - 1) return "insights not beside the charts";
          // Insights, Alerts, Broadcast stacked at their own height beside the charts (no stretched cards, no gaps)
          // AI Insights, Insights, Alerts, Broadcast stacked beside the charts
          if (rtl ? ai.right > c.left + 1 : ai.left < c.right - 1) return "AI briefing not beside the charts";
          if (Math.abs(ai.top - c.top) > 2) return "AI briefing not level with the top of the charts";
          if (!(i.top >= ai.bottom - 1) || i.top - ai.bottom > 20) return "insights not directly below the AI briefing";
          if (!(a.top >= i.bottom - 1) || a.top - i.bottom > 20) return "alerts not directly below insights";
          if (!(b.top >= a.bottom - 1) || b.top - a.bottom > 20) return "broadcast not directly below alerts";
          if (Math.abs(b.left - i.left) > 1) return "broadcast not in the right column";
          if (Math.abs(b.bottom - c.bottom) > 2) return "broadcast does not reach the bottom of the charts";
          const list = document.getElementById("dashAlerts").getBoundingClientRect();
          if (a.bottom - list.bottom > 24) return "empty space in Key Alerts: " + Math.round(a.bottom - list.bottom) + "px";
          // the grid sits inside the Application Analytics card: allow for its bottom padding
          const g = document.getElementById("dashChartGrid").getBoundingClientRect();
          const pad = parseFloat(getComputedStyle(document.querySelector(".dash-analytics")).paddingBottom) + 1;
          if (c.bottom - g.bottom > pad + 2) return "empty band under the chart cards: " + Math.round(c.bottom - g.bottom) + "px";
        }
        return true; })()` },

    { label: "week strip: another day shows no meetings; broadcast dot changes the message",
      do: `(() => {
        const days = [...document.querySelectorAll("#dashWeek [data-day]")];
        days.find((d) => d.getAttribute("aria-pressed") !== "true").click();
        window.__bc = document.getElementById("dashBcTitle").textContent;
        document.querySelector("#dashBcDots [data-slide='1']").click();
        return true; })()`,
      expect: `(() => {
        if (!document.querySelector("#dashAgenda .dash-agenda__empty")) return "agenda not empty for another day";
        if (document.getElementById("dashBcTitle").textContent === window.__bc) return "broadcast did not change";
        if (document.querySelector("#dashBcDots [data-slide='1']").getAttribute("aria-current") !== "true") return "dot not current";
        return true; })()` },

    { label: "Rearrange on: section bars", do: `document.getElementById("dashArrangeBtn").click()`,
      expect: `(() => {
        const bars = [...document.querySelectorAll("#dashBlocks > [data-block] > [data-drag-bar]")];
        if (bars.length !== 6 || bars.some((b) => b.hidden || !b.offsetParent)) return "section bars not all shown";
        if (bars.some((b) => b.getAttribute("draggable") !== "true")) return "bar not draggable";
        if (document.querySelector("#dashBlocks > [data-block][draggable]")) return "whole section draggable";
        const names = bars.map((b) => b.querySelector(".dash-block__name").textContent.trim());
        if (names.some((n) => !n || n.includes("dash."))) return "section names wrong: " + names;
        if (document.activeElement !== ${grip("stats")}) return "focus not on the Work Queue grip";
        const lbl = ${grip("broadcast")}.getAttribute("aria-label");
        if (!lbl || /[{}]/.test(lbl)) return "grip label wrong: " + lbl;
        return true; })()` },

    { label: "Home key: Broadcast to the top", do: key("broadcast", "Home"),
      expect: `(() => {
        if (${BLOCKS} !== "broadcast,stats,charts,ai,insights,alerts") return "sections after Home: " + ${BLOCKS};
        if (${SAVED} !== "broadcast,stats,charts,ai,insights,alerts") return "not saved: " + ${SAVED};
        if (!(${rect("broadcast")}.top <= ${rect("stats")}.top + 1)) return "broadcast not shown first";
        if (document.querySelector(".dash-toolbar").getBoundingClientRect().bottom > ${rect("broadcast")}.top + 1) return "toolbar not on top when the tiles are not first";
        if (document.activeElement !== ${grip("broadcast")}) return "focus lost after the move";
        const live = document.getElementById("dashArrangeLive").textContent;
        if (!/1/.test(live) || /[{}]/.test(live)) return "live message wrong: " + live;
        return true; })()` },

    { label: "drag Insights before Analytics",
      do: drag(`${block("insights")}.querySelector("[data-drag-bar]")`, block("charts"), false),
      expect: `(() => {
        if (${BLOCKS} !== "broadcast,stats,insights,charts,ai,alerts") return "sections after drag: " + ${BLOCKS};
        if (${SAVED} !== "broadcast,stats,insights,charts,ai,alerts") return "drag not saved: " + ${SAVED};
        if (document.querySelector("#dashBlocks > .is-dragging")) return "is-dragging left on a section";
        return true; })()` },

    { label: "chart card drag still works inside Charts",
      do: drag(`document.querySelector("#dashChartGrid > [data-widget='region']")`, `document.querySelector("#dashChartGrid > [data-widget='task']")`, false),
      expect: `(() => {
        if (${CHARTS} !== "region,task,status,product") return "charts after drag: " + ${CHARTS};
        if (${BLOCKS} !== "broadcast,stats,insights,charts,ai,alerts") return "a card drag moved the sections: " + ${BLOCKS};
        return true; })()` },

    { label: "Done ends the mode", do: `document.getElementById("dashArrangeBtn").click()`,
      expect: `(() => {
        if (document.querySelector("#dashBlocks [data-drag-bar]:not([hidden])")) return "section bars still shown";
        if (document.querySelector("#dashBlocks.is-arranging")) return "still arranging";
        return true; })()` },

    { label: "order kept after reload", go: "views/dashboard.html", wait: `!!document.querySelector("#dashChartGrid canvas") && !!document.querySelector("#dashAlerts li")`,
      expect: `(() => {
        if (${BLOCKS} !== "broadcast,stats,insights,charts,ai,alerts") return "sections not restored: " + ${BLOCKS};
        if (${CHARTS} !== "region,task,status,product") return "charts not restored: " + ${CHARTS};
        const rows = [...document.querySelectorAll("#dashSectionList > [data-order-row]")].map((r) => r.dataset.orderRow).join();
        if (rows !== ${BLOCKS}) return "Sections list not in page order: " + rows;
        // A side section moved first sits beside the charts from xl, above them on narrower screens
        if (!(${rect("broadcast")}.top <= ${rect("charts")}.top + 1)) return "broadcast not on top after reload";
        return true; })()` },

    { label: "Customize → Sections: Move down", do: `(async () => {
        bootstrap.Modal.getOrCreateInstance("#dashCustomizeModal").show();
        await new Promise((r) => setTimeout(r, 400));
        document.querySelector("#dashSectionList [data-order-row='broadcast'] [data-move='down']").click();
        return true; })()`,
      expect: `(() => {
        if (${BLOCKS} !== "stats,broadcast,insights,charts,ai,alerts") return "sections after Move down: " + ${BLOCKS};
        if (!document.querySelector("#dashSectionList > [data-order-row]:first-child [data-move='up']").disabled) return "first row Move up enabled";
        if (!document.querySelector("#dashSectionList > [data-order-row]:last-child [data-move='down']").disabled) return "last row Move down enabled";
        return true; })()` },

    { label: "Reset layout restores sections and charts", do: `(async () => {
        bootstrap.Modal.getInstance("#dashCustomizeModal").hide();
        await new Promise((r) => setTimeout(r, 400));
        document.getElementById("dashArrangeBtn").click();
        document.getElementById("dashArrangeReset").click();
        document.getElementById("dashArrangeBtn").click();
        return true; })()`,
      expect: `(() => {
        if (${BLOCKS} !== "${DEFAULT}") return "sections after reset: " + ${BLOCKS};
        if (${CHARTS} !== "task,status,product,region") return "charts after reset: " + ${CHARTS};
        if (document.querySelector(".dash-toolbar").getBoundingClientRect().top < ${rect("stats")}.bottom - 1) return "toolbar not back under the tiles";
        if (${SAVED} !== "" || localStorage.getItem("los.dashOrder.maker")) return "saved orders not cleared";
        return true; })()` },

    { label: "old saved order with 'worklist' / 'summary' is cleaned up", do: `(async () => {
        localStorage.setItem("los.dashBlocks.maker", "worklist,alerts,summary,charts");
        location.reload();
        return true; })()`,
      wait: `document.readyState === "complete" && !!document.querySelector("#dashAlerts li")`,
      expect: `(() => {
        if (${BLOCKS} !== "alerts,charts,stats,ai,insights,broadcast") return "saved order not normalised: " + ${BLOCKS};
        localStorage.removeItem("los.dashBlocks.maker");
        return true; })()` },
  ],
};
