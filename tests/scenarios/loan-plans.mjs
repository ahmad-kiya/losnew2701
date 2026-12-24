/* Loan Details › Step-Up & Step-Down and Free-Format (SF-96…102): seeded
 * plans, in-grid edits with the checks, Reset / Add Row, Generate from Equated
 * and Put Remainder on Last Line, Save, the chart, switching the Repayment
 * Type, the Loan Parameters note, the feed to LOS_APP.terms(), Next / Previous
 * skipping the plan screen not in use, Mark Completed.
 * App 11238: Land Loan, stepped 36 / 36 (+15%) / 48 (+15%). App 11219: Working
 * Capital, 8 quarterly free-format lines (48,00,000). App 11281: Home Loan,
 * equated (scheme allows steps). App 11249: Personal Loan (no steps).
 * Run: node tests/screens.mjs tests/scenarios/loan-plans.mjs [--quick] */
const STEP = (app) => `views/loan-step.html?app=${app}`;
const FREE = (app) => `views/loan-free-format.html?app=${app}`;
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const dt = `jQuery("#lnpGrid").data("losDatatable")`;
const rows = `${dt}.api.getDisplayedRowCount()`;
const node = (i) => `(() => { let n = null; ${dt}.api.forEachNode((x) => { if (x.data.idx === ${i}) n = x; }); return n; })()`;
const setCell = (i, key, v) => `${node(i)}.setDataValue(${JSON.stringify(key)}, ${JSON.stringify(v)})`;
const errs = `jQuery("#lnpPlanAlerts .los-alert--danger li").map((i, e) => e.textContent).get().join(" | ")`;
const chartN = `(LOS.charts.get("lnpChart") ? LOS.charts.get("lnpChart").data.labels.length : -1)`;
const stored = (app) => `LOS_LOAN.store.get(${JSON.stringify(app)})`;

export default {
  name: "loan-plans",
  steps: [
    { label: "Step-Up & Step-Down opens 11238's three bands with the figures and the chart", go: STEP("11238"),
      wait: `${chartN} > 0`,
      expect: `(() => {
        if (${rows} !== 3) return "rows " + ${rows};
        const r = LOS_LOAN.calc(LOS_APP.loanDetails(LOS_APP.get("11238")), LOS_APP.loanContext(LOS_APP.get("11238"))).rows;
        const b = ${node(1)}.data;
        if (b.from !== 37 || b.to !== 72 || b.amount !== r[36].amount) return "band 2 " + JSON.stringify(b);
        if (${chartN} !== 120) return "chart " + ${chartN};
        if (jQuery("#lnpAlerts .los-alert").length || jQuery(".lnp-plan-only[hidden]").length) return "not active";
        if (!jQuery("#lnpPlanNote").text().includes("3")) return "limits " + jQuery("#lnpPlanNote").text();
        if (jQuery("#lnpTerms dd").length !== 7) return "terms";
        const a = jQuery('.los-app-nav a[href^="loan-step.html"]');
        if (!a.length || a.is("[data-los-soon]")) return "menu";
        return true; })()` },
    { label: "bands that no longer cover the loan are flagged; Save is refused",
      do: `(${setCell(1, "count", 30)}, true)`,
      wait: `${errs} !== ""`,
      expect: `(() => {
        if (!${errs}.includes("114")) return "cover " + ${errs};
        jQuery("#lnpSave").trigger("click");
        const s = ${stored("11238")};
        if (s && s.steps[1].count === 30) return "saved";
        return true; })()` },
    { label: "a step above +100% is refused by the grid",
      do: `(${setCell(2, "pct", 150)}, true)`,
      expect: `(${node(2)}.data.pct === 15) || "pct " + ${node(2)}.data.pct` },
    { label: "Reset Plan gives two level-then-+10% bands; Save keeps them",
      do: `(jQuery("#lnpReset").trigger("click"), jQuery("#lnpSave").trigger("click"), true)`,
      wait: `${stored("11238")} !== null`,
      expect: `(() => { const s = ${stored("11238")};
        if (JSON.stringify(s.steps) !== JSON.stringify([{ count: 60, pct: 0 }, { count: 60, pct: 10 }])) return "steps " + JSON.stringify(s.steps);
        if (${errs} !== "") return "errors " + ${errs};
        return true; })()` },
    { label: "Add Row splits the last band (still covers the loan)",
      do: `(jQuery("#lnpAddRow").trigger("click"), true)`,
      expect: `(${rows} === 3 && ${node(1)}.data.count === 30 && ${node(2)}.data.count === 30 && ${errs} === "" && ${chartN} === 120) || "rows " + ${rows} + " " + ${errs}` },
    { label: "the schedule popup lists every instalment",
      do: `(jQuery("#lnpScheduleBtn").trigger("click"), true)`,
      wait: `jQuery("#lnpScheduleModal").hasClass("show")`,
      expect: `(jQuery("#lnpSchedGrid").data("losDatatable").api.getDisplayedRowCount() === 120) || "schedule"` },
    { label: "Mark Completed saves the plan and ticks the section", go: STEP("11238"),
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `LOS_PROGRESS.isDone("11238", "loan.stepUpDown", "all")`,
      expect: "true" },
    { label: "colour theme spot check (Ledger Green): the chart follows the theme",
      do: `(document.documentElement.setAttribute("data-skin", "ledger"), LOS.charts.refresh(), true)`,
      expect: `(() => { const c = LOS.charts.get("lnpChart");
        return (c.data.datasets[0].backgroundColor === LOS.charts.color("blue") && LOS.charts.color("blue") !== LOS.charts.palette[document.documentElement.getAttribute("data-bs-theme")].blue) || "chart did not follow the skin"; })()` },
    { label: "Next from Step-Up & Step-Down skips Free-Format (not in use) to the Insurance Quotation",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("insurance-quotation.html")`,
      expect: "true" },

    { label: "Free-Format opens 11219's eight lines, fully repaid", go: FREE("11219"),
      wait: `${chartN} > 0`,
      expect: `(() => {
        if (${rows} !== 8 || ${chartN} !== 8) return "rows " + ${rows};
        const d = ${node(1)}.data;
        if (!(d.days > 80 && d.interest > 0 && d.amount === Math.round((d.principal + d.interest) * 100) / 100)) return "line 2 " + JSON.stringify(d);
        if (!jQuery("#lnpNote").text().includes("365")) return "note";
        if (${errs} !== "") return "errors " + ${errs};
        return true; })()` },
    { label: "a principal that leaves a balance is flagged with the difference",
      do: `(${setCell(7, "principal", 400000)}, true)`,
      wait: `${errs} !== ""`,
      expect: `(${errs}.includes(${money(400000)}) && jQuery("#lnpGrid .ag-row.is-invalid").length === 0) || ${errs}` },
    { label: "Put Remainder on Last Line closes the gap; Save keeps the lines",
      do: `(jQuery("#lnfRemainder").trigger("click"), jQuery("#lnpSave").trigger("click"), true)`,
      wait: `${stored("11219")} !== null`,
      expect: `(() => { const s = ${stored("11219")};
        if (s.lines.length !== 8 || s.lines[7].principal !== 800000) return "lines " + JSON.stringify(s.lines.at(-1));
        return ${errs} === "" || ${errs}; })()` },
    { label: "a line out of date order is flagged on its row",
      do: `(${setCell(2, "due", "2020-01-01")}, true)`,
      wait: `${errs} !== ""`,
      expect: `(${errs}.includes(${t("lnf.err.order")}) && jQuery("#lnpGrid .ag-row.is-invalid").length >= 1) || ${errs}` },
    { label: "Generate from Equated replaces the lines with the equated schedule",
      do: `(jQuery("#lnfGenerate").trigger("click"), true)`,
      expect: `(${rows} === 24 && ${errs} === "" && ${chartN} === 24) || "rows " + ${rows} + " " + ${errs}` },
    { label: "Previous from the Insurance Quotation (11219) goes back to Free-Format", go: "views/insurance-quotation.html?app=11219",
      do: `(jQuery(".los-card__footer [data-flow=prev]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("loan-free-format.html")`,
      expect: "true" },

    { label: "on an equated loan the plan screen says so and offers the type", go: STEP("11281"),
      expect: `(jQuery("#lnpAlerts .los-alert--info").length === 1 && jQuery("#lnpUseType").length === 1 && jQuery(".lnp-plan-only").is("[hidden]")) || "alert"` },
    { label: "Use Step-Up / Step-Down switches the Repayment Type and shows the plan",
      do: `(jQuery("#lnpUseType").trigger("click"), true)`,
      wait: `${stored("11281")} !== null`,
      expect: `(${stored("11281")}.repayType === "stepped" && !jQuery(".lnp-plan-only").is("[hidden]") && ${rows} === 2 && ${errs} === "") || "switch"` },
    { label: "Loan Parameters links to the plan; the Summary's instalment follows it", go: "views/loan-details.html?app=11281",
      expect: `(() => {
        if (!jQuery('#lnPlanNote a[href^="loan-step.html"]').length) return "note";
        if (jQuery("#lnF_repayType").val() !== "stepped") return "type";
        const v = LOS_APP.get("11281"), c = LOS_LOAN.calc(LOS_LOAN.store.get("11281"), LOS_APP.loanContext(v));
        if (LOS_APP.terms(v).emi !== c.inst) return "terms " + LOS_APP.terms(v).emi + " vs " + c.inst;
        return true; })()` },
    { label: "Next from Loan Parameters (stepped) opens Step-Up & Step-Down",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("loan-step.html")`,
      expect: "true" },
    { label: "Next from Loan Parameters (equated, 11257) skips both plan screens to the Insurance Quotation", go: "views/loan-details.html?app=11257",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("insurance-quotation.html")`,
      expect: "true" },
    { label: "a scheme without steps: no switch, the reason is given", go: STEP("11249"),
      expect: `(jQuery("#lnpUseType").length === 0 && jQuery("#lnpAlerts").text().includes(${t("lns.err.notAllowed")})) || "not allowed"` },
    { label: "Free-Format on an equated loan offers the switch", go: FREE("11249"),
      expect: `(jQuery("#lnpUseType").length === 1) || "free switch"` }
  ]
};
