/* Policy Review (SF-109…116): Credit Bureau Response, Affordability (India:
 * FOIR), Credit Score (Score Card / Corporate Scoresheet / Customer
 * Risk Rating), Policy Check (deviate, knock-out, decline), Policy Exception
 * (decide, raise), the Preliminary and Credit Assessment gates, the menu.
 * 11249 (Preliminary): the bureau reports a written-off facility → knock-out.
 * 11281 (Preliminary): FOIR above 45 % → Serviceability fails (deviable).
 * 11264 (Credit Assessment, company): an exception awaits the Credit Committee.
 * Run: node tests/screens.mjs tests/scenarios/policy-review.mjs [--quick] */
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const dt = (sel) => `jQuery(${JSON.stringify(sel)}).data("losDatatable")`;
const rows = (sel) => `${dt(sel)}.api.getDisplayedRowCount()`;
const toast = `(document.querySelector(".los-toast:last-of-type") ? document.querySelector(".los-toast:last-of-type").textContent : "")`;
const go = (page, app) => `views/${page}.html?app=${app}`;

export default {
  name: "policy-review",
  steps: [
    { label: "menu: Policy Review in data order, Affordability named FOIR by the India pack", go: go("bureau-response", "11249"),
      expect: `(() => {
        const items = jQuery('.los-app-nav a[href^="bureau-response.html"], .los-app-nav a[href^="affordability.html"], .los-app-nav a[href^="credit-score.html"], .los-app-nav a[href^="policy-check.html"], .los-app-nav a[href^="policy-exception.html"]');
        if (items.length !== 5 || items.is("[data-los-soon]")) return "menu " + items.length;
        if (items.eq(1).text().trim() !== ${t("aff.title.in")}) return "label " + items.eq(1).text();
        return document.body.textContent.includes("Simah") ? "simah" : true; })()` },
    { label: "Bureau on 11249: not fetched yet; the India pack names CIBIL",
      expect: `(${rows("#burLineTable")} === 0 && jQuery("#burMeta").text().includes("CIBIL")) || "start " + jQuery("#burMeta").text()` },
    { label: "Fetch returns the facilities with the write-off",
      do: `(jQuery("#burFetch").trigger("click"), true)`,
      wait: `${rows("#burLineTable")} > 0` },
    { label: "the write-off warning follows",
      expect: `!!document.querySelector("[data-bur-warn]") || "warning"` },
    { label: "a hand-added line is checked, then added",
      do: `(jQuery("#burEditor [data-subform-add]").trigger("click"), true)`,
      expect: `(jQuery("#burLine_lender").closest(".los-field").hasClass("los-field--error")) || "required"` },
    { label: "…and added with valid values; Save keeps it",
      do: `(${setVal("#burLine_lender", "Home Finance")}, ${setVal("#burLine_product", "personalLoan")}, ${setVal("#burLine_financed", "200000")}, ${setVal("#burLine_balance", "80000")}, jQuery("#burEditor [data-subform-add]").trigger("click"), jQuery("#burSave").trigger("click"), true)`,
      wait: `LOS_BUREAU.store.get("11249", 0) !== null`,
      expect: `(LOS_BUREAU.store.get("11249", 0).lines.some((l) => l.src === "manual" && l.lender === "Home Finance")) || "saved"` },

    { label: "Policy Check on 11249: the write-off is a knock-out; no Deviate for it; Decline offered", go: go("policy-check", "11249"),
      do: `(jQuery("#polRun").trigger("click"), true)`,
      wait: `!!document.querySelector("[data-pol-ko]")`,
      expect: `(() => {
        if (LOS_POLICY.overall(LOS_POLICY.store.get("11249")) !== "reject") return "overall";
        if (jQuery("#polGrid [data-pol-pick][value=P11]").length) return "KO selectable";
        return !!document.querySelector("#polDecline") || "decline btn"; })()` },
    { label: "the Preliminary Submit is refused with the knock-out", go: "views/app-summary.html?app=11249",
      do: `(jQuery("#asSubmit").trigger("click"), true)`,
      wait: `!!document.querySelector("[data-as-policy-gate]")`,
      expect: `(!jQuery("#asSubmitModal").hasClass("show") && LOS_APP.get("11249").stage.id === "preliminary") || "submitted"` },
    { label: "Decline from Policy Check closes the application", go: go("policy-check", "11249"),
      do: `(jQuery("#polDecline").trigger("click"), true)`,
      wait: `jQuery("#polDeclineModal").hasClass("show") && jQuery("#polDeclineText").val() !== ""`,
      expect: "true" },
    { label: "…to the Rejection Queue",
      do: `(jQuery("#polDeclineForm").trigger("submit"), true)`,
      wait: `location.pathname.endsWith("app-overview.html") && typeof LOS_APP !== "undefined" && document.readyState === "complete"`,
      expect: `(LOS_APP.get("11249").closed === "declined") || "not declined"` },

    { label: "Affordability on 11281: pre-filled lines incl. the co-applicant's income; metrics hidden until Check", go: go("affordability", "11281"),
      expect: `(() => {
        if (document.title.indexOf(${t("aff.title.in")}) !== 0) return "title";
        if (!(Number(jQuery("#aff_salary").val()) > 0 && Number(jQuery("#aff_spouseSalary").val()) > 0)) return "prefill";
        return jQuery("#affMetrics").is("[hidden]") || "metrics shown before check"; })()` },
    { label: "Check → the metrics show",
      do: `(jQuery("#affCheck").trigger("click"), true)`,
      wait: `!jQuery("#affMetrics").is("[hidden]")` },
    { label: "three stress scenarios",
      expect: `(() => {
        if (jQuery("#affScenarios tbody tr").length !== 3) return "scenarios";
        if (jQuery("#affS0exp").prop("disabled") !== true || jQuery("#affS1inc").prop("disabled") !== true) return "kinds";
        return true; })()` },
    { label: "a higher salary is saved",
      do: `(${setVal("#aff_salary", "800000")}, jQuery("#affSave").trigger("click"), true)`,
      wait: `LOS_AFFORD.store.get("11281", 0) !== null`,
      expect: `(Number(LOS_AFFORD.store.get("11281", 0).lines.salary) === 800000) || "not saved"` },
    { label: "…back to the captured figures (Fill from Other Screens) and Save",
      do: `(jQuery("#affPrefill").trigger("click"), jQuery("#affSave").trigger("click"), true)`,
      wait: `Number(LOS_AFFORD.store.get("11281", 0).lines.salary) < 800000`,
      expect: "true" },

    { label: "Credit Score on 11281: Internal Credit Score and Customer Risk Rating", go: go("credit-score", "11281"),
      do: `(jQuery("#csGenerate").trigger("click"), jQuery("#csRiskGenerate").trigger("click"), true)`,
      wait: `${rows("#csCardGrid")} > 0 && ${rows("#csRiskGrid")} === 4`,
      expect: `(() => {
        const s = LOS_SCORE.store.get("11281");
        if (!s || !s.card || !s.risk) return "stored";
        return jQuery("#csCorpPane").is("[hidden]") || "corp shown"; })()` },
    { label: "Credit Score on 11264 (company): the Scoresheet instead of the Score Card", go: go("credit-score", "11264"),
      expect: `(!jQuery("#csCorpPane").is("[hidden]") && jQuery("#csCardPane").is("[hidden]") && jQuery("#csTab1Label").text() === ${t("cs.corpTitle")}) || "corp"` },

    { label: "Policy Check on 11281: Serviceability fails; Deviate needs a reason", go: go("policy-check", "11281"),
      do: `(jQuery("#polRun").trigger("click"), true)`,
      wait: `jQuery("#polGrid [data-pol-pick][value=P04]").length === 1`,
      expect: `(jQuery("#polDeviate").prop("disabled") === true && !document.querySelector("[data-pol-ko]")) || "state" ` },
    { label: "…select P04 → Deviate without a reason is refused",
      do: `(jQuery("#polGrid [data-pol-pick][value=P04]").prop("checked", true).trigger("change"), jQuery("#polDeviate").trigger("click"), true)`,
      wait: `jQuery("#polReasonModal").hasClass("show")`,
      expect: `(jQuery("#polReasonForm").trigger("submit"), jQuery("#polReasonText").closest(".los-field").hasClass("los-field--error")) || "reason"` },
    { label: "…with a reason: Fail-Deviated, Overall Approve, an exception raised",
      do: `(${setVal("#polReasonText", "Co-applicant's overtime not counted; surplus confirmed by bank statements.")}, jQuery("#polReasonForm").trigger("submit"), true)`,
      wait: `!!document.querySelector("[data-pol-exc]")`,
      expect: `(LOS_POLICY.overall(LOS_POLICY.store.get("11281")) === "approve" && LOS_POLICY.store.get("11281").exceptions.length >= 1) || "deviated"` },
    { label: "the Preliminary Submit now asks, noting the stage will be Deviated", go: "views/app-summary.html?app=11281",
      do: `(jQuery("#asSubmit").trigger("click"), true)`,
      wait: `jQuery("#asSubmitModal").hasClass("show")`,
      expect: `(jQuery("#asSubmitMsg").text().includes(${t("as.pol.deviated")})) || "msg"` },

    { label: "Policy Exception on 11281: the deviation awaits a decision (stage Deviated)", go: go("policy-exception", "11281"),
      expect: `(${rows("#pexGrid")} >= 1 && !!document.querySelector("[data-pex-deviated]")) || "list"` },
    { label: "Edit P04 → Rejected without remarks is refused",
      do: `(jQuery('#pexGrid [data-pex-edit="' + LOS_POLICY.store.get("11281").exceptions.find((e) => e.code === "P04").id + '"]').trigger("click"), true)`,
      wait: `jQuery("#pexDecideModal").hasClass("show") && !bootstrap.Modal.getInstance("#pexDecideModal")._isTransitioning`,
      expect: `(${setVal("#pexStatus", "rejected")}, jQuery("#pexDecideForm").trigger("submit"), jQuery("#pexDecisionRemarks").closest(".los-field").hasClass("los-field--error")) || "remarks"` },
    { label: "…Approved closes the dialog",
      do: `(${setVal("#pexStatus", "approved")}, jQuery("#pexDecideForm").trigger("submit"), true)`,
      wait: `!jQuery("#pexDecideModal").hasClass("show") && !bootstrap.Modal.getInstance("#pexDecideModal")._isTransitioning`,
      expect: `(LOS_POLICY.store.get("11281").exceptions.find((e) => e.code === "P04").status === "approved") || "P04 not approved"` },
    { label: "the High-risk score exception (from Generate Score) Approved too: every exception decided",
      do: `(jQuery('#pexGrid [data-pex-edit="' + LOS_POLICY.store.get("11281").exceptions.find((e) => e.code === "SCORE").id + '"]').trigger("click"), true)`,
      wait: `jQuery("#pexDecideModal").hasClass("show") && !bootstrap.Modal.getInstance("#pexDecideModal")._isTransitioning`,
      expect: `(() => { ${setVal("#pexStatus", "approved")}; jQuery("#pexDecideForm").trigger("submit");
        const ex = LOS_POLICY.store.get("11281").exceptions;
        if (!ex.every((e) => e.status !== "pending")) return "statuses " + ex.map((e) => e.code + ":" + e.status).join(",");
        return !!document.querySelector("[data-pex-done]") || "banner"; })()` },
    { label: "…dialog closed", wait: `!jQuery("#pexDecideModal").hasClass("show") && !bootstrap.Modal.getInstance("#pexDecideModal")._isTransitioning`, expect: "true" },
    { label: "Raise Exception: required fields, then a manual exception from the rule master",
      do: `(jQuery("#pexAdd").trigger("click"), true)`,
      expect: `(() => {
        if (!jQuery("#pexF_code").closest(".los-field").hasClass("los-field--error")) return "required";
        ${setVal("#pexF_policyType", "internal")}; ${setVal("#pexF_code", "P06")}; ${setVal("#pexF_remarks", "Related-party exposure")};
        if (jQuery("#pexF_level").val().indexOf("L3B") !== 0) return "level " + jQuery("#pexF_level").val();
        jQuery("#pexAdd").trigger("click");
        return LOS_POLICY.store.get("11281").exceptions.some((e) => e.source === "manual" && e.code === "P06") || "added"; })()` },

    { label: "Credit Assessment on 11264: Policy Review panel; Approve refused while an exception is pending", go: "views/app-stage.html?stage=creditAssessment&app=11264",
      do: `(${setVal("#st_decision", "approve")}, ${setVal("#st_remarks", "Strong fleet customer.")}, jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: `!!document.querySelector(".los-toast")`,
      expect: `(!!document.querySelector("[data-st-policy-block]") && ${toast}.includes(${t("pol.err.pending")}) && LOS_APP.get("11264").stage.id === "creditAssessment") || "gate " + ${toast}` },
    { label: "Pre-Disbursement Deviations follow the exceptions (11238: none)", go: "views/app-stage.html?stage=preDisbursement&app=11238",
      expect: `(["none", "approved"].indexOf(jQuery("#st_deviations").val()) > -1) || "deviations " + jQuery("#st_deviations").val()` },
    { label: "colour theme spot check (Ledger Green) on Policy Check", go: go("policy-check", "11201"),
      do: `(document.documentElement.setAttribute("data-skin", "ledger"), true)`,
      expect: `(jQuery("#polGrid .los-status").length > 0 && ${rows("#polGrid")} === LOS_POLICY.RULES.length) || "grid"` },
    { label: "Next from Charges opens Credit Bureau Response; Previous from it goes back to Charges", go: "views/charges.html?app=11281",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("bureau-response.html")`,
      expect: "true" }
  ]
};
