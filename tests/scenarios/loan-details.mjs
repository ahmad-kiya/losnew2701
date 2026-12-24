/* Loan Details · Loan Parameters (SF-84…89): fields from the lead and scheme,
 * checks, frequency / repayment type, schedule, linked collateral, the feed to
 * LOS_APP.terms(), Mark Completed and links.
 * App 11281: Home Loan, lead amount 2,48,00,000 + down payment 24,80,000, 240 months,
 * 8.5 %, house 3,28,00,000. App 11201: age 71 at maturity. App 11249: unsecured.
 * Run: node tests/screens.mjs tests/scenarios/loan-details.mjs [--quick] */
const LD = "views/loan-details.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const f = (name) => `jQuery("#lnF_${name}").val()`;
const err = (name) => `jQuery("#lnF_${name}").closest(".los-field").hasClass("los-field--error")`;
const errText = (name) => `jQuery("#lnF_${name}").closest(".los-field").find(".los-field__error").text()`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const count = (sel) => `jQuery("${sel}").data("losDatatable").api.getDisplayedRowCount()`;

export default {
  name: "loan-details",
  steps: [
    { label: "Loan Details opens with the lead's amounts, the scheme rate and the collateral", go: LD,
      expect: `(() => {
        if (${f("amount")} !== "27280000" || ${f("deposit")} !== "2480000" || ${f("excl")} !== ${money(24800000)}) return "amounts " + ${f("amount")} + " / " + ${f("excl")};
        if (${f("tenure")} !== "240" || ${f("n")} !== "240" || ${f("fixedRate")} !== "8.5" || ${f("effective")} !== "8.50%") return "tenure / rate";
        if (${f("purpose")} !== "purchase" || ${f("scheme")} !== "HL01") return "purpose / scheme";
        if (${f("collateralPrice")} !== ${money(32800000)}) return "collateral price " + ${f("collateralPrice")};
        if (${count("#lnCollGrid")} !== 1) return "collateral";
        if (${f("age")} !== "56") return "age " + ${f("age")};
        // Free Format and (HL01 allows steps) Step-Up / Step-Down are offered (SF-99)
        if (jQuery('#lnF_repayType option[value="freeFormat"]').prop("disabled") || jQuery('#lnF_repayType option[value="stepped"]').prop("disabled")) return "plan types";
        const a = jQuery('.los-app-nav a[href^="loan-details.html"]');
        if (!a.length || a.is("[data-los-soon]")) return "menu";
        return true; })()` },
    { label: "an amount above the scheme limit is refused with the limit",
      do: `(${setVal("#lnF_amount", "68000000")}, jQuery("#lnCalcBtn").trigger("click"), true)`,
      expect: `(${err("amount")} && ${errText("amount")}.includes(${money(60000000)})) || "amount " + ${errText("amount")}` },
    { label: "fortnightly doubles the instalments",
      do: `(${setVal("#lnF_amount", "27280000")}, ${setVal("#lnF_freq", "fortnightly")}, true)`,
      expect: `(${f("n")} === "520" && !${err("amount")}) || "n " + ${f("n")}` },
    { label: "a disbursement date before the start date is refused",
      do: `(${setVal("#lnF_freq", "monthly")}, ${setVal("#lnF_disbDate", "2020-01-01")}, jQuery("#lnSave").trigger("click"), true)`,
      expect: `(${err("disbDate")} && ${errText("disbDate")} === ${t("ln.err.disbBefore")}) || "disb"` },
    { label: "Bullet: interest-only instalments, the principal with the last",
      do: `(${setVal("#lnF_disbDate", "")}, ${setVal("#lnF_startDate", "2027-02-01")}, ${setVal("#lnF_repayType", "bullet")}, true)`,
      expect: `(() => {
        if (${f("disbDate")} !== "2027-02-01" || ${f("firstDate")} !== "2027-03-01") return "dates " + ${f("disbDate")} + " " + ${f("firstDate")};
        const inst = Number(${f("inst")}.replace(/,/g, "")), last = Number(${f("lastInst")}.replace(/,/g, ""));
        return (inst < 215220 && last > 24800000) || "bullet " + inst + " / " + last; })()` },
    { label: "the Repayment Schedule lists every instalment",
      do: `(${setVal("#lnF_repayType", "equated")}, jQuery("#lnScheduleBtn").trigger("click"), true)`,
      wait: `jQuery("#lnScheduleModal").hasClass("show") && !!jQuery("#lnSchedGrid").data("losDatatable")`,
      expect: `(${count("#lnSchedGrid")} === 240 && jQuery("#lnSchedPrint").length === 1 && jQuery("#lnSchedFacts").text().includes(${money(215220)})) || "schedule " + ${count("#lnSchedGrid")}` },
    { label: "a rate outside the band is refused; a valid change is saved",
      do: `(bootstrap.Modal.getInstance("#lnScheduleModal").hide(), ${setVal("#lnF_varRate", "6")}, jQuery("#lnSave").trigger("click"), true)`,
      expect: `(${err("varRate")} && ${errText("varRate")}.includes("13.50%") && LOS_LOAN.store.get("11281") === null) || "rate " + ${errText("varRate")}` },
    { label: "saved with 180 months and a 0.5 margin",
      do: `(${setVal("#lnF_varRate", "0.5")}, ${setVal("#lnF_tenure", "180")}, jQuery("#lnSave").trigger("click"), true)`,
      expect: `(() => { const r = LOS_LOAN.store.get("11281");
        return (r && r.tenure === 180 && r.varRate === 0.5 && ${f("effective")} === "9.00%") || "saved " + JSON.stringify(r); })()` },
    { label: "the Summary's terms follow Loan Details", go: "views/app-summary.html?app=11281",
      expect: `(() => { const tm = LOS_APP.terms(LOS_APP.get("11281"));
        return (tm.tenure === 180 && tm.rate === 9 && tm.amount === 24800000 && Math.round(tm.emi) === Math.round(LOS_APP.emi(24800000, 9, 180))) || "terms " + JSON.stringify(tm); })()` },
    { label: "Mark Completed", go: LD,
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `LOS_PROGRESS.isDone("11281", "loan.params", "all")`,
      expect: "true" },
    { label: "11201: the age at maturity limit", go: "views/loan-details.html?app=11201",
      do: `(jQuery("#lnCalcBtn").trigger("click"), true)`,
      expect: `(${err("tenure")} && ${errText("tenure")}.includes("71") && ${errText("tenure")}.includes("65")) || "age " + ${errText("tenure")}` },
    { label: "11249: unsecured, no collateral needed", go: "views/loan-details.html?app=11249",
      expect: `(jQuery("#lnCollAlert").text().includes(${t("ln.collNone")})) || "unsecured"` },
    { label: "Data Verification opens Loan Details", go: "views/app-stage.html?stage=verification&app=11257",
      expect: `(!!document.querySelector('#stVerDvBody a[href^="loan-details.html?app=11257"]:not([data-los-soon])')) || "dv link"` },
    { label: "Previous from Loan Details goes to Documentation", go: LD,
      do: `(jQuery(".los-card__footer [data-flow=prev]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("documentation.html")`,
      expect: "true" }
  ]
};
