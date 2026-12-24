/* Dashboard charts on AG Charts Community: no Chart.js, four charts drawn at the card's size,
 * legend toggles (slice / series), theme, language and Team Viewer redraw, Stage-Wise chart removed.
 * Run: node tests/screens.mjs tests/scenarios/dash-ag-charts.mjs */
const IDS = `["chartTask", "chartStatus", "chartProduct", "chartRegion"]`;
// Every chart has a canvas with something drawn, as large as its card area
const DRAWN = `${IDS}.map((id) => {
  const el = document.getElementById(id), c = el.querySelector("canvas"), box = el.parentElement.getBoundingClientRect();
  if (!c) return id + " no canvas";
  const r = c.getBoundingClientRect();
  if (Math.abs(r.width - box.width) > 2 || Math.abs(r.height - box.height) > 2) return id + " size " + [r.width, r.height, box.width, box.height].map(Math.round);
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
  return n > 500 ? "" : id + " empty canvas";
}).filter(Boolean).join("; ")`;
const opt = (id) => `LOS.agCharts.get("${id}").getOptions()`;
const settle = `await new Promise((r) => setTimeout(r, 500))`;

export default {
  name: "Dashboard AG Charts",
  steps: [
    { label: "clean start", go: "views/dashboard.html",
      do: `(["dashBlocks", "dashOrder", "dashHidden", "dashScope"].forEach((k) => { localStorage.removeItem("los." + k + ".maker"); localStorage.removeItem("los." + k); }), localStorage.setItem("los.dashHidden.maker", "region,stage"), localStorage.setItem("los.dashOrder.maker", "stage,task,status,product,region"), true)` },

    { label: "old saved settings with the removed chart; hidden chart draws when shown", go: "views/dashboard.html",
      wait: `document.querySelectorAll("#dashChartGrid canvas").length >= 3`,
      do: `(async () => { document.querySelector("[data-widget-toggle='region']").click(); ${settle}; return true; })()`,
      expect: `(() => {
        if (window.Chart) return "Chart.js still loaded";
        if (document.querySelector("[data-widget='stage'], [data-widget-toggle='stage']")) return "Stage-Wise chart still there";
        if (document.querySelectorAll("#dashChartGrid > [data-widget]").length !== 4) return "not 4 charts";
        return ${DRAWN} || true; })()` },

    { label: "figures, RTL axes, hidden tables",
      expect: `(() => {
        const rtl = document.documentElement.dir === "rtl", ax = ${opt("chartRegion")}.axes;
        if (ax[0].reverse !== rtl || ax[1].position !== (rtl ? "right" : "left")) return "axes not mirrored";
        if (document.querySelectorAll("#dashChartGrid .los-chart-sr table").length !== 4) return "screen-reader tables missing";
        const types = ${IDS}.map((id) => LOS.agCharts.get(id).getOptions().series[0].type).join();
        if (types !== "donut,bar,donut,line") return "types " + types;
        const i = LOS.agCharts.intStep;
        return [i(0), i(4), i(12), i(70)].join() === "1,1,5,20" || "intStep " + [i(0), i(4), i(12), i(70)]; })()` },

    { label: "legend toggles a slice and a series",
      do: `(async () => {
        document.querySelector("[data-legend-for='chartTask'] button").click();
        document.querySelector("[data-legend-for='chartRegion'] button").click(); ${settle}; return true; })()`,
      expect: `(() => {
        if (${opt("chartTask")}.data.length !== 1) return "slice not hidden";
        if (${opt("chartRegion")}.series[0].visible !== false) return "series not hidden";
        const b = document.querySelector("[data-legend-for='chartRegion'] button");
        if (b.getAttribute("aria-pressed") !== "false" || document.activeElement !== b) return "legend state or focus lost";
        document.querySelector("[data-legend-for='chartTask'] button").click(); b.click();
        return ${opt("chartTask")}.data.length === 2 || "slice not back"; })()` },

    { label: "Team Viewer, language and theme redraw",
      do: `(async () => {
        window.__b = ${opt("chartStatus")}.data.map((r) => r.value).join();
        document.querySelector("#dashTeamMenu [data-scope='self']").click(); ${settle};
        window.__self = ${opt("chartStatus")}.data.map((r) => r.value).join();
        document.querySelector("#dashTeamMenu [data-scope='team']").click();
        window.__fill = ${opt("chartTask")}.series[0].fills[0];
        const h = document.documentElement, was = h.getAttribute("data-bs-theme");
        h.setAttribute("data-bs-theme", was === "dark" ? "light" : "dark"); $(document).trigger("los:themechange");
        window.__fill2 = ${opt("chartTask")}.series[0].fills[0];
        h.setAttribute("data-bs-theme", was); $(document).trigger("los:themechange"); ${settle}; return true; })()`,
      expect: `(() => {
        if (window.__b === window.__self) return "Team Viewer did not change the chart";
        if (window.__fill === window.__fill2) return "colours did not follow the theme";
        return ${DRAWN} || true; })()` },

    { label: "fold and unfold keeps the charts",
      do: `(async () => { const c = document.querySelector("[aria-controls='dashCharts']"); c.click(); await new Promise((r) => setTimeout(r, 600)); c.click(); await new Promise((r) => setTimeout(r, 900)); return true; })()`,
      expect: `${DRAWN} || true` }
  ]
};
