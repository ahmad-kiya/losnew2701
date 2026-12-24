/* Dashboard worklist: every queue tab (New / WIP / KIV / Return) shows at least 5 rows.
 * Real applications first; the page tops each queue up with demo rows (not clickable).
 * Run: node tests/screens.mjs tests/scenarios/dash-worklist-rows.mjs */
const check = (queue) => `(() => {
  const tab = document.querySelector('#dashWorklistTabs [data-queue="${queue}"]');
  const count = Number(document.querySelector('#dashWorklistTabs [data-count="${queue}"]').textContent);
  if (count < 5) return "${queue}: tab count " + count;
  const rows = document.querySelectorAll("#dashWorklistTable .ag-center-cols-container .ag-row");
  if (rows.length < 5) return "${queue}: " + rows.length + " grid rows";
  return true; })()`;

export default {
  name: "Dashboard worklist rows",
  steps: [
    { label: "New tab", go: "views/dashboard.html",
      wait: `document.querySelectorAll("#dashWorklistTable .ag-center-cols-container .ag-row").length >= 5`, expect: check("new") },
    ...["wip", "kiv", "return"].map((q) => ({
      label: q + " tab", do: `document.querySelector('#dashWorklistTabs [data-queue="${q}"]').click()`,
      wait: `document.querySelectorAll("#dashWorklistTable .ag-center-cols-container .ag-row").length >= 5`, expect: check(q)
    })),
  ],
};
