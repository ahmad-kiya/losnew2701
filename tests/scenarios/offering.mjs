/* Offering (SF-117…122): Offer Details (offer, decision, payment statuses,
 * Create Customer / Account, Interfacing Status), Down Payment (status,
 * receipt rules), Loan Kit (documents, View Report, Send to Customer, Mark
 * Completed), the Offering stage reading the decision (Accept → Pre-Disbursement,
 * Appeal → Credit Assessment), read-only outside Offering, menu and Next.
 * App 11201: at Offering, accepted, down payment 45,000 received, processing fee
 * and Upfront premium not paid. App 11264: moved to Offering here for the Appeal.
 * Run: node tests/screens.mjs tests/scenarios/offering.mjs [--quick] */
const OD = (a) => `views/offer-details.html?app=${a}`;
const DP = (a) => `views/down-payment.html?app=${a}`;
const LK = (a) => `views/loan-kit.html?app=${a}`;
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const rec = (a) => `LOS_OFFER.store.get(${JSON.stringify(a)})`;
const toast = `(document.querySelector(".los-toast") ? document.querySelector(".los-toast").textContent : "")`;
const kitDt = `jQuery("#lkGrid").data("losDatatable")`;

export default {
  name: "offering",
  steps: [
    { label: "Offer Details on 11201: offer figures, accepted decision, payment statuses, Create disabled", go: OD("11201"),
      expect: `(() => {
        const a = jQuery('.los-app-nav a[href^="offer-details.html"]');
        if (!a.length || a.is("[data-los-soon]") || !jQuery('.los-app-nav a[href^="loan-kit.html"]').length) return "menu";
        const tm = LOS_APP.terms(LOS_APP.get("11201")), f = LOS_OFFER.figures(tm);
        if (jQuery("#of_amount").val() !== ${money("tm.amount")} || jQuery("#of_exposure").val() !== ${money("f.exposure")}) return "figures " + jQuery("#of_amount").val();
        if (!(f.interest > 0)) return "interest";
        if (jQuery("#of_decision").val() !== "accepted") return "decision";
        if (jQuery("#of_pay_deposit").attr("data-of-pay") !== "received" || jQuery("#of_pay_charges").attr("data-of-pay") !== "pending") return "pays";
        if (!jQuery("#ofCreateBtn").prop("disabled") || !jQuery("#ofIssues .los-alert").length) return "create / alert";
        return jQuery("#ofAccHint").text() === ${t("off.hint.payments")} || "hint"; })()` },

    { label: "Down Payment on 11201: amount from Loan Details, Received with receipt", go: DP("11201"),
      expect: `(() => {
        if (jQuery("#dp_status").val() !== "received" || jQuery("#dp_receiptNo").closest("[data-field]").prop("hidden")) return "status";
        if (!jQuery("[data-dp-dealer]").prop("hidden")) return "dealer receipt shown for the lender";
        return !jQuery('#dp_status option[value="na"]').prop("disabled") ? "na allowed" : true; })()` },
    { label: "Received without a receipt number is refused",
      do: `(${setVal("#dp_receiptNo", "")}, jQuery("#dpSave").trigger("click"), true)`,
      wait: `!!document.querySelector(".los-toast")`,
      expect: `(jQuery("#dp_receiptNo").closest(".los-field").hasClass("los-field--error") && ${rec("11201")} === null) || "no error"` },
    { label: "Pending is saved and Offer Details shows it",
      do: `(${setVal("#dp_status", "pending")}, jQuery("#dpSave").trigger("click"), true)`,
      wait: `${rec("11201")} !== null`,
      expect: `(${rec("11201")}.deposit.status === "pending" && LOS_APP.offerPayments(LOS_APP.get("11201")).deposit === "pending") || "saved"` },
    { label: "Received again with a receipt",
      do: `(${setVal("#dp_status", "received")}, ${setVal("#dp_receiptDate", new Date().toISOString().slice(0, 10))}, ${setVal("#dp_receiptNo", "RC-77")}, jQuery("#dpSave").trigger("click"), true)`,
      wait: `${rec("11201")}.deposit.status === "received"`,
      expect: `(${rec("11201")}.deposit.receiptNo === "RC-77") || "receipt"` },

    { label: "Charges and premium paid: Create Customer / Account is enabled", go: OD("11201"),
      do: `(() => { const v = LOS_APP.get("11201"), r = LOS_APP.chargeRecord(v);
        r.rows.forEach((x) => { if (x.mode === "upfront") { x.status = "paid"; x.paid = LOS_CHARGES.net(x); } }); LOS_CHARGES.store.save("11201", r);
        const i = LOS_APP.insurance(v); i.policies.forEach((p) => { p.payStatus = "received"; }); LOS_INSURANCE.store.save("11201", i);
        location.reload(); return true; })()`,
      wait: `document.readyState === "complete" && !!document.querySelector("#of_pay_charges[data-of-pay=received]")`,
      expect: `(!jQuery("#ofCreateBtn").prop("disabled") && !jQuery("#ofIssues .los-alert").length) || "create " + jQuery("#of_pay_insurance").attr("data-of-pay")` },
    { label: "Create gives the CIF and loan account; Interfacing Status lists three interfaces",
      do: `(jQuery("#ofCreateBtn").trigger("click"), true)`,
      wait: `!!(${rec("11201")} && ${rec("11201")}.offer.account)`,
      expect: `(() => {
        const o = ${rec("11201")}.offer;
        if (!/^LN-\\d{4}-011201$/.test(o.account) || !o.cif) return "account " + o.account;
        if (jQuery("#of_account").val() !== o.account || !jQuery("#ofCreateBtn").prop("hidden") || !jQuery("#of_decision").prop("disabled")) return "screen";
        jQuery("#ofIfBtn").trigger("click");
        return jQuery("#ofIfBody tbody tr").length === 3 || "interfaces"; })()` },

    { label: "Offering stage shows the decision and submits to Pre-Disbursement", go: "views/app-stage.html?stage=offering&app=11201",
      do: `(jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: `jQuery("#stConfirmModal").hasClass("show")`,
      expect: `(() => {
        if (jQuery("#stOffDecision").text() !== ${t("off.status.accepted")}) return "decision " + jQuery("#stOffDecision").text();
        jQuery("#stConfirmYes").trigger("click");
        const v = LOS_APP.get("11201");
        return (v.stage.id === "preDisbursement" && v.stageData.offering.loanAccount === ${rec("11201")}.offer.account) || "stage " + v.stage.id; })()` },
    { label: "After Offering, Offer Details is read-only", go: OD("11201"),
      expect: `(jQuery("#ofAlerts .los-alert").length === 1 && jQuery("#of_decision").prop("disabled")) || "read-only"` },

    { label: "Loan Kit on 11201: documents, View Report", go: LK("11201"),
      do: `(jQuery('#lkGrid [data-lk-view="offerLetter"]').first().trigger("click"), true)`,
      wait: `jQuery("#lkDocModal").hasClass("show")`,
      expect: `(() => {
        const codes = []; ${kitDt}.api.forEachNode((n) => codes.push(n.data.code));
        if (codes.slice(0, 5).join() !== "offerLetter,kfs,agreement,schedule,ddMandate" || codes.indexOf("insuranceDecl") < 0) return "docs " + codes.join();
        if (jQuery("#lkDocTitle").text() !== ${t("kit.doc.offerLetter")}) return "title";
        return jQuery("#lkDocBody").text().includes(${money("LOS_APP.terms(LOS_APP.get('11201')).amount")}) || "body"; })()` },
    { label: "Mark Completed needs the offer letter and agreement sent",
      do: `(window.bootstrap.Modal.getOrCreateInstance("#lkDocModal").hide(), jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `!!document.querySelector(".los-toast")`,
      expect: `(${toast}.includes(${t("kit.err.complete")}) && !LOS_PROGRESS.isDone("11201", "offering.loanKit", "all")) || "complete: " + ${toast}` },
    { label: "Send to Customer records the date and e-mail; then Mark Completed",
      do: `(jQuery('#lkGrid [data-lk-send="offerLetter"]').first().trigger("click"), jQuery('#lkGrid [data-lk-send="agreement"]').first().trigger("click"), jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `LOS_PROGRESS.isDone("11201", "offering.loanKit", "all")`,
      expect: `(${rec("11201")}.kit.sent.agreement.to === LOS_APP.get("11201").lead.email) || "sent"` },

    { label: "11264 moved to Offering: Appeal needs comments", go: OD("11264"),
      do: `(() => { LOS_APP.workflow.submit("11264", { decision: "approve" }); location.reload(); return true; })()`,
      wait: `document.readyState === "complete" && LOS_APP.get("11264").stage.id === "offering" && !jQuery("#of_decision").prop("disabled")`,
      expect: `(() => {
        ${setVal("#of_decision", "appeal")}; ${setVal("#of_comments", "")}; jQuery("#ofSave").trigger("click");
        if (!jQuery("#of_comments").closest(".los-field").hasClass("los-field--error")) return "comments";
        if (jQuery("#ofCommentsReq").prop("hidden")) return "required mark";
        ${setVal("#of_comments", "Customer asks for a lower rate")}; jQuery("#ofSave").trigger("click");
        return (${rec("11264")} && ${rec("11264")}.offer.decision === "appeal") || "saved"; })()` },
    { label: "Offering stage sends the appeal back to Credit Assessment", go: "views/app-stage.html?stage=offering&app=11264",
      do: `(jQuery("#stSubmitBtn").trigger("click"), true)`,
      wait: `jQuery("#stConfirmModal").hasClass("show")`,
      expect: `(() => {
        if (jQuery("#stSubmitBtn").text() !== ${t("st.off.appealBtn")}) return "button " + jQuery("#stSubmitBtn").text();
        jQuery("#stConfirmYes").trigger("click");
        const v = LOS_APP.get("11264");
        return (v.stage.id === "creditAssessment" && v.lead.returnedFrom === "Offering" && v.lead.returnReason.includes("lower rate")) || "stage " + v.stage.id; })()` },

    { label: "Before Offering (11281) the decision cannot be recorded", go: OD("11281"),
      expect: `(jQuery("#ofAlerts").text().includes(${t("off.notYet")}) && jQuery("#of_decision").prop("disabled") && jQuery("#ofCreateBtn").prop("disabled")) || "not yet"` },
    { label: "Next from Policy Exception opens Offer Details", go: "views/policy-exception.html?app=11281",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("offer-details.html") && !!window.jQuery && jQuery(".los-card__footer [data-flow=next]").length > 0`,
      expect: "true" },
    { label: "Next from Offer Details opens Down Payment",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("down-payment.html") && !!window.jQuery && jQuery(".los-card__footer [data-flow=next]").length > 0`,
      expect: "true" },
    { label: "Next from Down Payment opens Loan Kit",
      do: `(jQuery(".los-card__footer [data-flow=next]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("loan-kit.html") && !!window.jQuery && !!jQuery("#lkGrid").data("losDatatable")`,
      expect: "true" },
    { label: "colour theme spot check (Indigo): grid buttons and panel titles keep their colours",
      do: `(document.documentElement.setAttribute("data-skin", "indigo"), true)`,
      expect: `(() => { const b = document.querySelector("#lkGrid [data-lk-send]"), h = document.querySelector(".los-panel__title");
        return (!!b && getComputedStyle(b).color !== getComputedStyle(b).backgroundColor && getComputedStyle(h).color !== "") || "indigo"; })()` }
  ]
};
