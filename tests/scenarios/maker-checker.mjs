/* Verification Maker → Checker (SF-16), Data Verification (SF-17), BRD role names (SF-18).
 * (Login role labels: tests/maker-checker.test.js.)
 * App 11257 is seeded at the Checker step (Maker: Kavya Raj, Checker: Meera Iyer).
 * Run: node tests/screens.mjs tests/scenarios/maker-checker.mjs [--quick] */
const STAGE = "views/app-stage.html?app=11257&stage=verification";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("change")`;
const shown = (id) => `!!document.querySelector("#${id}.show")`;
const visible = (id) => `!document.getElementById("${id}").hidden`;
const onOverview = `(location.pathname.endsWith("app-overview.html") && document.readyState === "complete" && !!window.LOS_APP)`;
const app = `LOS_APP.get("11257")`;

export default {
  name: "maker-checker",
  steps: [
    { label: "Checker step: maker panels read-only, Data Verification, Checker actions", go: STAGE,
      expect: `(() => {
        // Loan Details plan screens only when in use (SF-100)
        if (document.querySelectorAll("#stVerDvBody tbody tr").length !== LOS_APP.verifyForms(${app}).length) return "dv rows";
        if ([...document.querySelectorAll("[data-st-maker] select, [data-st-maker] input")].some((c) => !c.disabled)) return "maker field editable";
        if (!jQuery("[name=chk_identity]").val()) return "maker values not shown";
        if (!(${visible("stSendBackBtn")} && ${visible("stRejectBtn")}) || ${visible("stReturnBtn")}) return "buttons";
        if (jQuery("#stSubmitBtn").text() !== ${t("st.approve")}) return "approve label";
        if (!document.getElementById("stAlerts").textContent.includes("Kavya Raj")) return "maker note";
        if (document.querySelector("#stVerDvBody a[data-los-soon]") || !document.querySelector('#stVerDvBody a[href^="basic-info.html?app=11257"]')) return "edit links";
        return true; })()` },

    { label: "rejected form needs remarks", do: `(jQuery("[data-st-dv-all]").trigger("click"), ${setVal("[name=dv_basic]", "reject")}, jQuery("#stSubmitBtn").trigger("click"), true)`,
      expect: `(document.querySelector("[name=dvr_basic]").closest(".los-field").classList.contains("los-field--error") && ${onOverview} === false) || "remarks not required"` },
    { label: "a rejected form blocks Approve", do: `(${setVal("[name=dvr_basic]", "Name differs from ID")}, jQuery("#stSubmitBtn").trigger("click"), true)`,
      expect: `(!${shown("stConfirmModal")} && ${app}.stage.id === "verification") || "approve not blocked"` },

    { label: "Send Back returns the case to the Maker", do: `(jQuery("#stSendBackBtn").trigger("click"), true)`,
      wait: shown("stReasonModal") },
    { label: "Send Back modal text", expect: `(jQuery("#stReasonTitle").text() === ${t("st.sendBackTitle")} && jQuery("#stReasonHint").text().includes("Kavya Raj")) || "modal text"` },
    { label: "Send Back submits", do: `(${setVal("#stReasonText", "Address proof missing")}, jQuery("#stReasonForm").trigger("submit"), true)`,
      wait: onOverview,
      expect: `(${app}.step === "maker" && ${app}.allocatedTo === "Kavya Raj") || "not with the Maker"` },

    { label: "Maker step: rework remarks, Submit to Checker, no Data Verification", go: STAGE,
      expect: `(() => {
        if (document.getElementById("stVerDvBody")) return "dv shown to Maker";
        if (!document.getElementById("stAlerts").textContent.includes("Address proof missing")) return "rework remarks";
        if (jQuery("#stSubmitBtn").text() !== ${t("st.toChecker")} || !${visible("stReturnBtn")} || ${visible("stSendBackBtn")}) return "maker buttons";
        if ([...document.querySelectorAll("[data-st-maker] select")].some((c) => c.disabled)) return "maker fields locked";
        return true; })()` },
    { label: "Maker picks a Checker", do: `(jQuery("[data-st-allpositive]").trigger("click"), ${setVal("[name=visitDate]", "2026-11-30")}, jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: shown("stCheckerModal"),
      expect: `(jQuery("#stCheckerUser option").length === LOS_APP.checkers(LOS_LEAD.currentUser()).length && jQuery("#stCheckerUser").val() === LOS_APP.checkers(LOS_LEAD.currentUser())[0]) || "checker list"` },
    { label: "hand-over to the second TL/Manager", do: `(${setVal("#stCheckerUser", "Lata Rao")}, jQuery("#stCheckerForm").trigger("submit"), true)`,
      wait: onOverview,
      expect: `(${app}.step === "checker" && ${app}.allocatedTo === "Lata Rao" && ${app}.stage.id === "verification") || "not handed over"` },

    { label: "Checker approves → Credit Assessment", go: STAGE,
      do: `(jQuery("[data-st-dv-all]").trigger("click"), jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: shown("stConfirmModal"),
      expect: `jQuery("#stConfirmTitle").text() === ${t("st.approveTitle")} || "confirm title"` },
    { label: "approved", do: `(jQuery("#stConfirmYes").trigger("click"), true)`, wait: onOverview,
      expect: `(${app}.stage.id === "creditAssessment" && ${app}.allocatedTo === "John Mathew") || "not approved"` },
    { label: "completed Verification shows the Data Verification read-only", go: STAGE,
      expect: `(() => {
        const dv = [...document.querySelectorAll("#stVerDvBody select")];
        if (!dv.length || dv.some((c) => !c.disabled || c.value !== "approve")) return "dv not read-only / approved";
        return ${visible("stSendBackBtn")} ? "checker buttons on a completed stage" : true; })()` }
  ]
};
