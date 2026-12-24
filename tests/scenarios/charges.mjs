/* Charges Details (SF-90…95): standard charges from the master and the amount
 * financed, waiver rules in the grid, mode change, Send for Payment / Refresh
 * Status (mock LMS), ad hoc charges, Mark Completed, the Offering gate and links.
 * App 11281: Home Loan, 2,48,00,000 financed → processing 2,00,000 (max, paid),
 * documents 2,40,000 (60,000 waived), insurance 50,000, valuation 18,000 (upfront, not
 * paid), stamp duty 1,24,000. App 11201: at Offering, processing fee not paid.
 * Run: node tests/screens.mjs tests/scenarios/charges.mjs [--quick] */
const CHP = "views/charges.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const dt = `jQuery("#chGrid").data("losDatatable")`;
const node = (id) => `${dt}.api.getRowNode(${JSON.stringify("k" + id)})`;
const row = (id) => `${node(id)}.data`;
const count = `${dt}.api.getDisplayedRowCount()`;

export default {
  name: "charges",
  steps: [
    { label: "Charges opens with the standard charges, the seeded waiver", go: CHP,
      expect: `(() => {
        if (${count} !== 5) return "rows " + ${count};
        if (${row("s12")}.amount !== 200000 || ${row("s12")}.status !== "paid") return "processing";
        if (${row("s3")}.waived !== 60000 || ${row("s40")}.amount !== 124000 || ${row("s31")}.mode !== "upfront") return "rows";
        if (!jQuery("[data-ch-unpaid]").length || jQuery("[data-ch-issues]").length) return "alerts";
        const a = jQuery('.los-app-nav a[href^="charges.html"]');
        if (!a.length || a.is("[data-los-soon]")) return "menu";
        return true; })()` },
    { label: "a charge that is not waivable refuses a waiver; above the limit is refused",
      do: `(${node("s27")}.setDataValue("waived", 4000), ${node("s3")}.setDataValue("waived", 80000), true)`,
      expect: `(${row("s27")}.waived === 0 && ${row("s3")}.waived === 60000) || "waived " + ${row("s27")}.waived + " / " + ${row("s3")}.waived` },
    { label: "a waiver without remarks is flagged and blocks Save",
      do: `(${node("s3")}.setDataValue("waiverRemarks", ""), jQuery("#chSave").trigger("click"), true)`,
      expect: `(!!jQuery("[data-ch-issues]").length && jQuery("[data-ch-issues]").text().includes(${t("chg.err.waiverRemarks")})) || "issues"` },
    { label: "remarks back; stamp duty moved to Pay Upfront",
      do: `(${node("s3")}.setDataValue("waiverRemarks", "Relationship pricing"), ${node("s40")}.setDataValue("mode", "upfront"), true)`,
      expect: `(!jQuery("[data-ch-issues]").length && ${row("s40")}.mode === "upfront") || "upfront"` },
    { label: "Send for Payment needs a selection",
      do: `(jQuery("#chSendBtn").trigger("click"), true)`,
      expect: `(${row("s31")}.status === "notPaid" && jQuery("#chRefreshBtn").prop("disabled")) || "nothing sent"` },
    { label: "the selected Pay Upfront charges are requested; deduct ones are not sent",
      do: `(${node("s31")}.setSelected(true), ${node("s40")}.setSelected(true), ${node("s3")}.setSelected(true), jQuery("#chSendBtn").trigger("click"), true)`,
      expect: `(() => {
        if (${row("s31")}.status !== "requested" || ${row("s40")}.status !== "requested" || ${row("s3")}.status !== "notPaid") return "status";
        if (jQuery("#chRefreshBtn").prop("disabled")) return "refresh";
        const r = LOS_CHARGES.store.get("11281");
        return (r && r.rows.filter((x) => x.status === "requested").length === 2) || "stored"; })()` },
    { label: "a requested charge cannot be edited",
      do: `(${node("s40")}.setDataValue("mode", "deduct"), true)`,
      expect: `(${row("s40")}.mode === "upfront") || "locked"` },
    { label: "Refresh Status brings back Paid; nothing upfront is unpaid",
      do: `(jQuery("#chRefreshBtn").trigger("click"), true)`,
      expect: `(${row("s31")}.status === "paid" && ${row("s40")}.paid === 124000 && !jQuery("[data-ch-unpaid]").length) || "paid"` },
    { label: "an ad hoc waiver needs remarks",
      do: `(${setVal("#chAdhoc_code", "51")}, ${setVal("#chAdhoc_amount", "1400")}, ${setVal("#chAdhoc_waived", "400")}, jQuery("#chAdhoc [data-subform-add]").trigger("click"), true)`,
      expect: `(jQuery("#chAdhoc_waiverRemarks").closest(".los-field").hasClass("los-field--error") && ${count} === 5) || "adhoc remarks"` },
    { label: "the ad hoc charge is added to the grid",
      do: `(${setVal("#chAdhoc_waiverRemarks", "Courier shared with another file")}, jQuery("#chAdhoc [data-subform-add]").trigger("click"), true)`,
      wait: `${count} === 6`,
      expect: `(${row("a1")}.code === "51") || "adhoc"` },
    { label: "Mark Completed saves the charges",
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `LOS_PROGRESS.isDone("11281", "charges", "all")`,
      expect: `(() => { const r = LOS_CHARGES.store.get("11281");
        return (r && r.rows.length === 6 && r.rows.some((x) => x.id === "a1" && x.waived === 400)) || "saved"; })()` },
    { label: "the terms carry the net charges and deduct them from the disbursal", go: "views/app-summary.html?app=11281",
      expect: `(() => { const tm = LOS_APP.terms(LOS_APP.get("11281"));
        return (tm.charges.total === 573000 && tm.charges.deduct === 180000 && tm.net === 24800000 - 180000 && tm.charges.amortize === 50000) || "terms " + JSON.stringify(tm.charges); })()` },
    { label: "Offering shows the modes and refuses Submit while the processing fee is unpaid", go: "views/app-stage.html?stage=offering&app=11201",
      do: `(jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: `!!document.querySelector(".los-toast")`,
      expect: `(() => {
        if (!jQuery("[data-st-charges-unpaid] a[href^='charges.html?app=11201']").length) return "alert";
        if (!jQuery("#stOffDetailsBody, #stOffDetails").length && !document.body.textContent.includes(${t("chg.mode.upfront")})) return "modes";
        if (!document.querySelector(".los-toast").textContent.includes(${t("st.off.chargesUnpaid")})) return "toast " + document.querySelector(".los-toast").textContent;
        return LOS_APP.get("11201").stage.id === "offering" || "stage moved"; })()` },
    { label: "Data Verification opens Charges", go: "views/app-stage.html?stage=verification&app=11257",
      expect: `(!!document.querySelector('#stVerDvBody a[href^="charges.html?app=11257"]:not([data-los-soon])')) || "dv link"` },
    { label: "Next from Insurance Info opens Charges", go: "views/insurance-details.html?app=11281",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("charges.html")`,
      expect: "true" },
    { label: "Previous from Charges goes to Insurance Info", go: CHP,
      do: `(jQuery(".los-card__footer [data-flow=prev]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("insurance-details.html")`,
      expect: "true" }
  ]
};
