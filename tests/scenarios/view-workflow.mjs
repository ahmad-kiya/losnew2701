/* View Workflow: link next to Manage Notes under the Progress panel opens a
 * modal with the processing-stage history (No · Stage · Processing Stage ·
 * Status · Role · Staff · Start · End · Duration).
 * Run: node tests/screens.mjs tests/scenarios/view-workflow.mjs [--quick] */
const APP = "11281";
const shown = `jQuery("#losWorkflow").hasClass("show")`;
const clean = `(() => {
  const m = document.getElementById("losWorkflow"), txt = m.innerText;
  if (/\\b(wf|ov|app|appAct|appStage|appStatus|role)\\.[a-zA-Z]/.test(txt)) return "raw key: " + txt.match(/\\b\\w+\\.[a-zA-Z.]+/)[0];
  if (/\\bundefined\\b|\\bNaN\\b/.test(txt)) return "undefined / NaN in modal";
  const d = m.querySelector(".modal-dialog").getBoundingClientRect();
  if (d.right > innerWidth + 1 || d.left < -1) return "modal wider than the screen: " + Math.round(d.width);
  if (document.documentElement.scrollWidth > innerWidth + 1) return "page scrolls sideways";
  return true; })()`;
const open = `(jQuery(".los-app-summary__toggle").first().trigger("click"), jQuery("[data-los-workflow]").first().trigger("click"), true)`;

export default {
  name: "view-workflow",
  steps: [
    { label: "the link sits next to Manage Notes; nothing is loaded until it is used", go: `views/basic-info.html?app=${APP}`,
      expect: `(() => {
        const $l = jQuery(".los-app-summary__progress .los-app-summary__links");
        if ($l.find("[data-los-notes]").length !== 1 || $l.find("[data-los-workflow]").length !== 1) return "links";
        if (LOS.workflowViewer) return "loaded early";
        return true; })()` },
    { label: "opening it lists the lead conversion and the stage steps with the application facts",
      do: open, wait: shown,
      expect: `(() => {
        const rows = jQuery("#losWorkflow tbody tr");
        if (rows.length < 2) return "rows " + rows.length;
        if (jQuery("#losWorkflow thead th").length !== 9) return "columns";
        if (!jQuery(".los-workflow__facts").text().includes("${APP}")) return "app no";
        if (rows.first().find("td").first().text() !== "1") return "numbering";
        return ${clean}; })()` },
    { label: "the open step is highlighted with no end time",
      expect: `(() => {
        const cur = jQuery("#losWorkflow tbody tr.is-current");
        if (cur.length !== 1) return "current " + cur.length;
        if (cur.find("td").eq(6).text() !== "—") return "end " + cur.find("td").eq(6).text();
        return true; })()` },
    { label: "also on a stage screen", go: `views/app-stage.html?stage=verification&app=${APP}`,
      do: open, wait: shown, expect: clean }
  ]
};
