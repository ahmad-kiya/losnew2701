/* RETIRED 2026-12-10: the Calculate EMI button was removed from Lead Creation, so this scenario can no longer open
 * the Loan Simulator (the modal and its code are kept). Do not run it unless an entry point comes back.
 */
/* Loan Simulator: Loan Breakdown (P§31) + sliders and what-if rate (SF-09 / OQ-29).
 * Lead 299 = Land Loan LL01: 100,000 FJD, 12 months, scheme rate 18% (BRD example → 9,168).
 * Run: node tests/screens.mjs tests/scenarios/emi-breakdown-chart.mjs */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const chartData = `JSON.stringify(Chart.getChart("emiSplitChart").data.datasets[0].data)`;
const summary = `jQuery("#emiBreakdownList dd").map((i, el) => el.textContent).get().join("|")`;
const schedRows = `document.querySelectorAll("#emiScheduleTable .ag-center-cols-container .ag-row").length`;
const setVal = (id, v) => `jQuery("#${id}").val("${v}").trigger("input")`;
// Moves a slider the way a drag does (value + input event)
const slide = (id, v) => `(() => { const el = document.getElementById("${id}"); el.value = "${v}"; el.dispatchEvent(new Event("input", { bubbles: true })); })()`;
// Remember the chart + summary, so the next step can check that both changed
const remember = `(sessionStorage.setItem("t.chart", ${chartData}), sessionStorage.setItem("t.sum", ${summary}), true)`;
const changed = `(${chartData} !== sessionStorage.getItem("t.chart") && ${summary} !== sessionStorage.getItem("t.sum"))`;

// Generic checks for the modal (the runner's own checks only run on page load)
const MODAL_OK = `(() => {
  const m = document.querySelector("#lcEmiModal .modal-dialog");
  if (m.scrollWidth > m.clientWidth + 1) return "modal sideways scroll (" + m.scrollWidth + " > " + m.clientWidth + ")";
  if (document.documentElement.scrollWidth > innerWidth + 1) return "page sideways scroll";
  const raw = [...document.querySelectorAll("#lcEmiModal [data-i18n]")].find((el) => el.offsetParent && el.textContent.trim() === el.getAttribute("data-i18n"));
  if (raw) return "raw locale key " + raw.getAttribute("data-i18n");
  const bad = document.getElementById("lcEmiModal").innerText.match(/\\b(undefined|NaN)\\b|\\{rate\\}/);
  if (bad) return "modal text contains " + bad[0];
  return true; })()`;

export default {
  name: "EMI breakdown + sliders",
  steps: [
    { label: "popup opens with live breakdown (no Calculate, no Purpose)", go: "views/lead-creation.html?id=299",
      do: `(document.getElementById("lcCalcEmi").click(), true)`,
      wait: `!document.getElementById("emiResults").hidden && !!(window.Chart && Chart.getChart("emiSplitChart"))`,
      expect: `(() => {
        if (document.querySelector('#lcEmiForm [type="submit"]')) return "Calculate EMI button still in popup";
        if (document.querySelectorAll("#emiBreakdownList dt").length !== 4) return "summary rows";
        if (document.querySelectorAll('[data-legend-for="emiSplitChart"] .los-chart-legend__item').length !== 2) return "legend items";
        if (jQuery("#emiBreakdownList dd").first().text() !== "9,168.00") return "instalment " + jQuery("#emiBreakdownList dd").first().text();
        const a = document.getElementById("emiAmountRange"), r = document.getElementById("emiRateRange"), n = document.getElementById("emiTenureRange");
        if (a.min !== "10000" || a.max !== "500000" || a.value !== "100000") return "amount slider " + [a.min, a.max, a.value];
        if (n.min !== "12" || n.max !== "240" || n.value !== "12") return "tenure slider " + [n.min, n.max, n.value];
        if (r.min !== "13" || r.max !== "23" || r.step !== "0.25" || r.value !== "18") return "rate slider " + [r.min, r.max, r.step, r.value];
        if (!document.getElementById("emiRateReset").hidden) return "Reset shown at scheme rate";
        if (!document.getElementById("emiRateBase").textContent.includes("18.00")) return "scheme rate note";
        if (!a.style.getPropertyValue("--los-range-fill")) return "slider fill not painted";
        if (document.getElementById("emiPrint").disabled) return "Print disabled";
        return ${MODAL_OK}; })()` },

    { label: "amount slider updates box, summary and chart",
      do: `(${remember}, ${slide("emiAmountRange", "250000")}, true)`,
      wait: changed,
      expect: `(() => {
        if (jQuery("#emiAmount").val() !== "250000") return "box " + jQuery("#emiAmount").val();
        if (JSON.parse(${chartData})[0] !== 250000) return "principal " + ${chartData};
        if (!document.getElementById("emiAmountOut").textContent.includes("250,000.00")) return "readout " + document.getElementById("emiAmountOut").textContent;
        return ${MODAL_OK}; })()` },

    { label: "rate slider: what-if rate, Reset shown, details marked",
      do: `(${remember}, ${slide("emiRateRange", "20.5")}, true)`,
      wait: changed,
      expect: `(() => {
        const was = JSON.parse(sessionStorage.getItem("t.chart")), now = JSON.parse(${chartData});
        if (!(now[1] > was[1])) return "interest did not rise " + was[1] + " → " + now[1];
        if (now[0] !== was[0]) return "principal changed with the rate";
        if (document.getElementById("emiRateReset").hidden) return "Reset hidden";
        if (jQuery("#emiFixedRate").val() !== "18.0000") return "scheme Fixed Rate changed: " + jQuery("#emiFixedRate").val();
        if (!/^20\\.50 .*18\\.00/.test(jQuery("#emiOut11").val())) return "Simulated Rate detail " + jQuery("#emiOut11").val();
        return ${MODAL_OK}; })()` },

    { label: "Reset returns to scheme rate",
      do: `(${remember}, document.getElementById("emiRateReset").click(), true)`,
      wait: changed,
      expect: `(() => {
        if (document.getElementById("emiRateRange").value !== "18") return "rate " + document.getElementById("emiRateRange").value;
        if (!document.getElementById("emiRateReset").hidden) return "Reset still shown";
        if (jQuery("#emiOut11").val() !== "18.00") return "detail " + jQuery("#emiOut11").val();
        return true; })()` },

    { label: "tenure slider updates chart and schedule",
      do: `(${remember}, sessionStorage.setItem("t.rows", ${schedRows}), ${slide("emiTenureRange", "60")}, true)`,
      wait: changed,
      expect: `(() => {
        if (jQuery("#emiTenure").val() !== "60") return "box " + jQuery("#emiTenure").val();
        if (jQuery("#emiOut7").val() !== "60") return "No. of instalments " + jQuery("#emiOut7").val();
        const was = JSON.parse(sessionStorage.getItem("t.chart")), now = JSON.parse(${chartData});
        if (!(now[1] > was[1])) return "interest did not rise with tenure";
        return ${MODAL_OK}; })()` },

    { label: "typing in the box moves the slider",
      do: `(async () => { ${setVal("emiTenure", "120")}; ${sleep(600)}; return true; })()`,
      expect: `(() => {
        if (document.getElementById("emiTenureRange").value !== "120") return "slider " + document.getElementById("emiTenureRange").value;
        if (jQuery("#emiOut7").val() !== "120") return "results not updated";
        return true; })()` },

    { label: "invalid amount keeps last results, disables Print",
      do: `(async () => { ${remember}; ${setVal("emiAmount", "1")}; ${sleep(700)}; return true; })()`,
      expect: `(() => {
        if (!document.querySelector("#emiAmount").closest(".los-field").classList.contains("los-field--error")) return "no error on amount";
        if (!document.getElementById("emiPrint").disabled) return "Print still enabled";
        if (${chartData} !== sessionStorage.getItem("t.chart")) return "chart changed on invalid value";
        return true; })()` },

    { label: "Print needs Purpose",
      do: `(async () => { ${setVal("emiAmount", "120000")}; ${sleep(700)}; document.getElementById("emiPrint").click(); ${sleep(200)}; return true; })()`,
      expect: `(() => {
        if (document.getElementById("emiPrint").disabled) return "Print still disabled";
        if (!document.querySelector("#emiPurpose").closest(".los-field").classList.contains("los-field--error")) return "no Purpose error on Print";
        jQuery("#emiPurpose").val("expansion").trigger("change");
        if (document.querySelector("#emiPurpose").closest(".los-field").classList.contains("los-field--error")) return "Purpose error not cleared";
        return ${MODAL_OK}; })()` }
  ]
};
