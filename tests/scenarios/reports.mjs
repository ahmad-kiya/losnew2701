/* Reports module (BRD §21.11): catalogue (SF-10), viewer + periods (SF-11), starter reports (SF-12),
 * audit trail (SF-13), exception rules (SF-14), TXT / XML / PNG export (SF-15).
 * Run: node tests/screens.mjs tests/scenarios/reports.mjs [--quick] */
const DT = `jQuery("#repTable").data("losDatatable")`;
const rows = `document.querySelectorAll("#repTable .ag-center-cols-container .ag-row").length`;
const flagged = `document.querySelectorAll("#repTable .ag-center-cols-container .ag-row.is-exception").length`;
const chart = `(window.Chart && Chart.getChart("repChart"))`;
const ready = `(!!${chart} && !!${DT})`;
const setVal = (sel, v) => `jQuery("${sel}").val(${JSON.stringify(v)}).trigger("change")`;
const submit = `jQuery("#repForm").trigger("submit")`;
// Rendered text must not show raw locale keys (dynamic content has no data-i18n)
const NO_KEYS = `(() => { const m = document.getElementById("appContent").innerText.match(/\\b(rep|appStage|nav|pd|lead|wl|dt)\\.[a-zA-Z.]+/); return m ? "raw key " + m[0] : true; })()`;
// Export output for the rows on screen (the download itself is unit tested)
const XML_OK = `(() => { const m = ${DT}.exportMatrix(); const x = LOS.dtFormats.xml(m, "r"), t = LOS.dtFormats.txt(m, "r");
  if ((x.match(/<row>/g) || []).length !== m.body.length) return "xml rows";
  if (/undefined|NaN/.test(x + t)) return "export contains undefined/NaN";
  return true; })()`;

export default {
  name: "reports",
  steps: [
    { label: "catalogue lists reports by area, Soon cards, search", go: "views/reports.html",
      expect: `(() => {
        const run = document.querySelectorAll('#repCatalogue a[href^="report-view.html?r="]').length;
        const soon = document.querySelectorAll("#repCatalogue a[data-los-soon]").length;
        if (run !== 5 || soon !== 3) return "cards " + run + "/" + soon;
        if (document.querySelectorAll(".rep-area").length !== 5) return "areas";
        if (document.querySelector('.app-nav__item[data-id="reports.all"] .is-active, .app-nav__item.is-active[data-id="reports.all"]') === null &&
            !document.querySelector('[data-id="reports.all"]').className.match(/active/)) return "menu item not active";
        if (document.querySelector('[data-id="reports.regulatory"]').className.indexOf("is-soon") < 0) return "regulatory not Soon";
        return ${NO_KEYS}; })()` },
    { label: "search filters the cards", do: `(jQuery("#repSearch").val("zzzz").trigger("input"), true)`,
      wait: `!document.getElementById("repNoMatch").hidden`,
      expect: `document.querySelectorAll(".rep-card").length === 0 || "cards still shown"` },

    { label: "daily pipeline: tiles, chart, table, sample exception rule applied", go: "views/report-view.html?r=pipeline",
      wait: ready,
      expect: `(() => {
        if (document.getElementById("repTitle").textContent !== LOS.I18n.t("nav.reports.daily")) return "title";
        if (jQuery("#repPeriod").val() !== "daily") return "default period " + jQuery("#repPeriod").val();
        if (!document.querySelector('.app-nav__item[data-id="reports.daily"]').className.match(/active/)) return "menu item not active";
        if (document.querySelectorAll("#repTiles .los-kpi").length !== 5) return "tiles " + document.querySelectorAll("#repTiles .los-kpi").length;
        if (${chart}.data.labels.length !== 7) return "stage labels";
        if (!${rows}) return "no rows";
        const ex = [...document.querySelectorAll("#repTable [data-export]")].map((b) => b.dataset.export).join(",");
        if (ex !== "pdf,xls,csv,txt,xml") return "exports " + ex;
        if (document.querySelectorAll("#repRules .rep-rule").length !== 1) return "sample rule row";
        if (jQuery("#repRuleSet").val() !== "sample") return "sample set not selected";
        if (!document.querySelector('#repTable .los-dt__stat--danger')) return "exceptions chip";
        if (!jQuery("[data-rep-filter=user]").prop("hidden")) return "audit filter shown";
        return ${XML_OK} === true ? ${NO_KEYS} : ${XML_OK}; })()` },
    { label: "monthly period regenerates", do: `(${setVal("#repPeriod", "monthly")}, ${submit}, true)`,
      wait: `/–/.test(document.getElementById("repMeta").textContent)`,
      expect: `(${rows} > 0 && !!${DT}) || "no rows"` },
    { label: "ad hoc: date range required", do: `(${setVal("#repPeriod", "adhoc")}, jQuery("#repFrom").val(""), ${submit}, true)`,
      expect: `(() => {
        if (jQuery("[data-rep-adhoc]").first().prop("hidden")) return "from/to hidden";
        if (!jQuery("#repRefCol").prop("hidden")) return "report date shown";
        return document.querySelector("#repFrom").closest(".los-field").classList.contains("los-field--error") || "no error on empty From"; })()` },
    { label: "ad hoc range generates", do: `(jQuery("#repFrom").val("2026-06-01"), jQuery("#repTo").val("2026-08-31"), ${submit}, true)`,
      wait: `document.getElementById("repMeta").textContent.includes("01-06-2026")`,
      expect: `!document.querySelector("#repForm .los-field--error") || "error left"` },

    { label: "disbursement summary: yearly, 12 monthly buckets, PNG", go: "views/report-view.html?r=disbursement",
      wait: ready,
      do: `(${setVal("#repPeriod", "yearly")}, ${submit}, true)`,
      expect: `(() => {
        if (${chart}.data.labels.length !== 12) return "labels " + ${chart}.data.labels.length;
        if (${chart}.data.datasets.length !== 2) return "product series";
        if (!${rows}) return "no rows";
        if (LOS.charts.toPng("repChart", "t") !== true) return "png export";
        return ${XML_OK}; })()` },
    { label: "clear rules: no flags, no chip", do: `(jQuery("#repRuleClear").click(), true)`,
      expect: `(${flagged} === 0 && !document.querySelector("#repTable .los-dt__stat--danger") && document.querySelectorAll("#repTiles .los-kpi").length === 4) || "flags left"` },
    { label: "incomplete rule is not applied", do: `(jQuery("#repRuleAdd").click(), jQuery("#repRuleApply").click(), true)`,
      expect: `(document.querySelector("#repRules .los-field--error") && ${flagged} === 0) || "incomplete rule applied"` },
    { label: "between rule flags rows; saved set survives reload",
      do: `(() => { ${setVal("#repRules [data-rule-input=field]", "disbursedAmount")}; ${setVal("#repRules [data-rule-input=op]", "between")};
        jQuery("#repRules [data-rule-input=v1]").val("100000").trigger("input"); jQuery("#repRules [data-rule-input=v2]").val("300000").trigger("input");
        jQuery("#repRuleApply").click(); jQuery("#repRuleName").val("Mid-size loans"); jQuery("#repRuleSaveForm").trigger("submit"); return true; })()`,
      expect: `(() => {
        const dt = ${DT};
        const bad = dt.rows.filter((r) => r._exc !== (r.disbursedAmount >= 100000 && r.disbursedAmount <= 300000)).length;
        if (bad) return bad + " rows flagged wrongly";
        const n = dt.rows.filter((r) => r._exc).length;
        if (!n) return "nothing flagged";
        const chip = document.querySelector("#repTable .los-dt__stat--danger span");
        if (!chip || chip.textContent !== String(n)) return "exceptions chip " + (chip && chip.textContent) + " vs " + n;
        if (document.getElementById("repExcTile").textContent !== String(n)) return "exceptions tile";
        if (jQuery("#repRuleSet option").filter((i, o) => o.textContent === "Mid-size loans").length !== 1) return "set not listed";
        return true; })()` },
    { label: "saved set reloads", go: "views/report-view.html?r=disbursement", wait: ready,
      do: `(${setVal("#repRuleSet", "s0")}, true)`,
      expect: `(document.querySelectorAll("#repRules .rep-rule").length === 1 && jQuery("#repRules [data-rule-input=op]").val() === "between") || "saved set not loaded"` },

    { label: "conversion: doughnut of reasons, branch rows", go: "views/report-view.html?r=conversion", wait: ready,
      do: `(${setVal("#repPeriod", "yearly")}, ${submit}, true)`,
      expect: `(${chart}.config.type === "doughnut" && ${chart}.data.labels.length > 3 && ${rows} === 8) || "conversion " + ${rows}` },
    { label: "TAT: breach chip and highlighted cells", go: "views/report-view.html?r=tat", wait: ready,
      // Largest overrun first, so a breach is on page 1 whatever today's generated data holds
      do: `(${DT}.sortBy("overBy"), ${DT}.sortBy("overBy"), true)`,
      expect:`(() => {
        if (!document.querySelector("#repTable .los-dt__stat--warning")) return "beyond TAT chip";
        if (${chart}.data.datasets[1].type !== "line") return "target line";
        if (!document.querySelector("#repTable .ag-cell.is-alert")) return "breach not highlighted";
        return ${NO_KEYS}; })()` },
    { label: "audit trail: own filters; user filter", go: "views/report-view.html?r=audit", wait: ready,
      do: `(${setVal("#repUser", "John Mathew")}, ${submit}, true)`,
      expect: `(() => {
        if (jQuery("[data-rep-filter=user]").prop("hidden") || !jQuery("[data-rep-filter=product]").prop("hidden")) return "filters";
        if (!${DT}.rows.length || ${DT}.rows.some((r) => r.user !== "John Mathew")) return "user filter";
        if (!document.querySelector('.app-nav__item[data-id="reports.audit"]').className.match(/active/)) return "menu";
        return ${NO_KEYS}; })()` },
    { label: "colour theme spot check (Ledger Green)",
      do: `(document.documentElement.setAttribute("data-skin", "ledger"), LOS.charts.refresh(), true)`,
      expect: `(${chart}.data.datasets[0].backgroundColor === LOS.charts.color("blue") && LOS.charts.color("blue") !== LOS.charts.palette[document.documentElement.getAttribute("data-bs-theme")].blue) || "chart did not follow the skin"` },

    { label: "unknown report shows a message", go: "views/report-view.html?r=nope",
      expect: `(!document.getElementById("repUnknown").hidden && document.getElementById("repBody").hidden) || "no message"` }
  ]
};
