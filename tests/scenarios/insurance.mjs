/* Insurance (SF-103…108): Insurance Info (seeded policy, coverage and expiry
 * alert, field checks, General-only fields, add / inline Payment Status /
 * duplicate, save), Quotation (Get Quotes, cheapest, Select → prefilled form),
 * the Offering gate, the Pre-Disbursement and Disbursement gates, the Summary
 * alert, Next / Previous and Mark Completed.
 * App 11226: Motor Vehicle, Comprehensive (Bajaj Allianz) expiring in 19 days.
 * App 11201: Home Loan at Offering, Upfront premium pending. App 11238: Land
 * Loan, life cover only. App 11281: Home Loan, no policy.
 * Run: node tests/screens.mjs tests/scenarios/insurance.mjs [--quick] */
const INFO = (app) => `views/insurance-details.html?app=${app}`;
const QUOTE = (app) => `views/insurance-quotation.html?app=${app}`;
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const f = (n) => `#insPol_${n}`;
const err = (n) => `jQuery("${f(n)}").closest(".los-field").hasClass("los-field--error")`;
const dt = (sel) => `jQuery(${JSON.stringify(sel)}).data("losDatatable")`;
const rows = (sel) => `${dt(sel)}.api.getDisplayedRowCount()`;
const add = `jQuery("#insEditor [data-subform-add]").trigger("click")`;
const stored = (app) => `LOS_INSURANCE.store.get(${JSON.stringify(app)})`;
const todayIso = `(() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`;
const lifeForm = (no, extra) => `(${[
  setVal(f("custType"), "primary"), setVal(f("payMode"), "deduct"), setVal(f("insType"), "life"), setVal(f("company"), "hdfcergo"),
  setVal(f("policyNo"), no), setVal(f("year"), "1"), `jQuery("${f("startDate")}").val(${todayIso}).trigger("change")`, setVal(f("alert"), "no"),
  setVal(f("premiumFreq"), "monthly"), setVal(f("premium"), "2000"), setVal(f("sumInsured"), "1840000"), setVal(f("insAmount"), "1840000"),
  setVal(f("interestNoted"), "yes"), setVal(f("discount"), extra || "0"), setVal(f("payStatus"), "na")].join(", ")}, true)`;

export default {
  name: "insurance",
  steps: [
    { label: "Insurance Info opens 11226's policy with its coverage and the expiry alert", go: INFO("11226"),
      expect: `(() => {
        if (${rows("#insPolTable")} !== 1) return "policy";
        if (${rows("#insCovGrid")} !== 1) return "coverage rows";
        let st = null; ${dt("#insCovGrid")}.api.forEachNode((n) => { st = n.data.status; });
        if (st !== "expiring") return "status " + st;
        if (!jQuery("#insCovAlerts [data-ins-expiry]").text().includes("BAJ-MV-55102")) return "expiry alert";
        const a = jQuery('.los-app-nav a[href^="insurance-details.html"]');
        if (!a.length || a.is("[data-los-soon]")) return "menu";
        return true; })()` },
    { label: "Add with an empty form is refused on the required fields",
      do: `(${add}, true)`,
      expect: `(${err("policyNo")} && ${err("insType")} && ${rows("#insPolTable")} === 1) || "required"` },
    { label: "General Insurance Type, Coverage and Collateral show only for General cover",
      do: `(${setVal(f("insType"), "life")}, true)`,
      expect: `(() => {
        if (!jQuery("#insEditor [data-field=genType]").is("[hidden]") || !jQuery("#insEditor [data-field=collateral]").is("[hidden]")) return "life shows general fields";
        ${setVal(f("insType"), "general")};
        return (!jQuery("#insEditor [data-field=genType]").is("[hidden]") && !jQuery("#insEditor [data-field=coverage]").is("[hidden]")) || "general hides"; })()` },
    { label: "a discount above the premium is refused",
      do: `(${lifeForm("LIC-9001", "2400")}, ${add}, true)`,
      expect: `(${err("discount")} && ${rows("#insPolTable")} === 1) || ("discount; errors: " + jQuery("#insEditor .los-field--error [id]").map((i, e) => e.id + "=" + e.value).get().join() + " custName=" + jQuery("${f("custName")}").val())` },
    { label: "a life policy is added; expiry follows the start",
      do: `(${setVal(f("discount"), "0")}, ${add}, true)`,
      wait: `${rows("#insPolTable")} === 2`,
      expect: "true" },
    { label: "the same policy number at the same insurer is refused",
      do: `(${lifeForm("lic-9001")}, ${add}, true)`,
      expect: `(${err("policyNo")} && ${rows("#insPolTable")} === 2) || "duplicate"` },
    { label: "Payment Status edited in the grid is kept",
      do: `(() => { let n = null; ${dt("#insPolTable")}.api.forEachNode((x) => { if (x.data.policyNo === "BAJ-MV-55102") n = x; }); n.setDataValue("payStatus", "pending"); return true; })()`,
      wait: `(() => { let p = null; ${dt("#insPolTable")}.api.forEachNode((x) => { if (x.data.policyNo === "BAJ-MV-55102") p = x.data; }); return p && p.payStatus === "pending"; })()`,
      expect: "true" },
    { label: "Save keeps the policies",
      do: `(jQuery("#insSave").trigger("click"), true)`,
      wait: `${stored("11226")} !== null`,
      expect: `(() => { const r = ${stored("11226")};
        return (r.policies.length === 2 && r.policies.find((p) => p.policyNo === "BAJ-MV-55102").payStatus === "pending" && r.policies.find((p) => p.policyNo === "LIC-9001").expiryDate > ${todayIso}) || "saved"; })()` },
    { label: "Disbursement on 11226 refuses Submit while the Upfront premium is pending", go: "views/app-stage.html?stage=disbursement&app=11226",
      do: `(${setVal("#st_reference", "EFT11226")}, jQuery("[name=archived]").prop("checked", true), jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: `!!document.querySelector(".los-toast")`,
      expect: `(jQuery("[data-st-ins-issues] a[href^='insurance-details.html?app=11226']").length === 1 && document.querySelector(".los-toast").textContent.includes(${t("ins.err.upfrontPending")}) && LOS_APP.get("11226").stage.id === "disbursement") || ("gate: stage=" + LOS_APP.get("11226").stage.id + " alert=" + jQuery("[data-st-ins-issues]").length + " toast=" + document.querySelector(".los-toast").textContent)` },
    { label: "the Summary lists the policy among the expiry alerts", go: "views/app-summary.html?app=11226",
      expect: `(jQuery("[data-as-ins-alerts]").text().includes("BAJ-MV-55102") && !!jQuery("[data-as-ins-alerts] a[href^='insurance-details.html']").length) || "summary alert"` },

    { label: "Quotation: Get Quotes compares the region's insurers for the vehicle", go: QUOTE("11226"),
      do: `(jQuery("#insqGet").trigger("click"), true)`,
      wait: `${rows("#insqGrid")} === 3`,
      expect: `(() => {
        if (jQuery("#insqF_insType").val() !== "general" || Number(jQuery("#insqF_sumInsured").val()) !== 2320000) return "defaults " + jQuery("#insqF_sumInsured").val();
        if (jQuery("#insqGrid .los-status--success").length < 1) return "cheapest";
        if (${rows("#insqHistGrid")} !== 1) return "history";
        if (!jQuery("#insqStatus").text().includes("3")) return "status line";
        return true; })()` },
    { label: "Life cover asks only the life insurers, sum insured = the loan amount",
      do: `(${setVal("#insqF_insType", "life")}, true)`,
      expect: `(jQuery("#insqFields [data-field=collateral]").is("[hidden]") && Number(jQuery("#insqF_sumInsured").val()) === LOS_APP.terms(LOS_APP.get("11226")).amount) || "life defaults"` },
    { label: "Select opens Insurance Info with the quote filled in", 
      do: `(${setVal("#insqF_insType", "general")}, jQuery("#insqGrid [data-insq-select='1']").trigger("click"), true)`,
      wait: `location.pathname.endsWith("insurance-details.html") && !!document.querySelector("[data-ins-prefill]")`,
      expect: `(() => {
        if (jQuery("${f("company")}").val() !== "icicilombard" || jQuery("${f("policyNo")}").val() !== "") return "prefill " + jQuery("${f("company")}").val();
        const s = ${stored("11226")}.quotes.at(-1).quotes.map((q) => q.status).join();
        return s === "notSelected,selected,notSelected" || s; })()` },
    { label: "the prefilled policy is added once the number is entered",
      do: `(${setVal(f("policyNo"), "ICL-MV-1200")}, ${add}, true)`,
      wait: `${rows("#insPolTable")} === 3`,
      expect: "true" },

    { label: "Offering on 11201 refuses acceptance while the Upfront premium is pending (charges paid)", go: "views/app-stage.html?stage=offering&app=11201",
      do: `(() => { const r = LOS_APP.chargeRecord(LOS_APP.get("11201")); r.rows.forEach((x) => { if (x.mode === "upfront") { x.status = "paid"; x.paid = LOS_CHARGES.net(x); } });
        LOS_CHARGES.store.save("11201", r); location.reload(); return true; })()`,
      wait: `document.readyState === "complete" && !!document.querySelector("[data-st-ins-issues]") && !document.querySelector("[data-st-charges-unpaid]")`,
      expect: `(() => {
        jQuery("#stSubmitBtn").trigger("click");
        const tx = document.querySelector(".los-toast") ? document.querySelector(".los-toast").textContent : "";
        if (!tx.includes(${t("ins.err.upfrontPending")})) return "toast " + tx;
        if (!document.body.textContent.includes(${t("st.off.insurance")})) return "premiums";
        return LOS_APP.get("11201").stage.id === "offering" || "moved"; })()` },
    { label: "Received on Insurance Info clears the Offering alert", go: INFO("11201"),
      do: `(() => { let n = null; ${dt("#insPolTable")}.api.forEachNode((x) => { n = x; }); n.setDataValue("payStatus", "received"); jQuery("#insSave").trigger("click"); return true; })()`,
      wait: `${stored("11201")} !== null && ${stored("11201")}.policies[0].payStatus === "received"`,
      expect: "true" },
    { label: "Offering no longer shows the insurance alert", go: "views/app-stage.html?stage=offering&app=11201",
      expect: `(!document.querySelector("[data-st-ins-issues]")) || "alert"` },
    { label: "Pre-Disbursement on 11238 (land, life cover) shows insurance in order", go: "views/app-stage.html?stage=preDisbursement&app=11238",
      expect: `(jQuery("[data-st-ins-doc] .los-status--success").length === 1 && !document.querySelector("[data-st-ins-issues]")) || "pd"` },

    { label: "Mark Completed on 11281 (no policy, house not insured) is refused", go: INFO("11281"),
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `!!document.querySelector(".los-toast")`,
      expect: `(document.querySelector(".los-toast").textContent.includes(${t("ins.err.noPolicy")}) && !LOS_PROGRESS.isDone("11281", "insurance.info", "all")) || ("complete: " + document.querySelector(".los-toast").textContent)` },
    { label: "colour theme spot check (Indigo): the coverage pills keep their tones",
      do: `(document.documentElement.setAttribute("data-skin", "indigo"), true)`,
      expect: `(getComputedStyle(document.querySelector("#insCovGrid .los-status--danger")).color !== "" && ${rows("#insCovGrid")} === 1) || "indigo"` },
    { label: "Next from the Quotation opens Insurance Info", go: QUOTE("11281"),
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("insurance-details.html")`,
      expect: "true" }
  ]
};
