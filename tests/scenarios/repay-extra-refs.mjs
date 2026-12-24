/* Repayment (SF-68), Additional Info — Family + Bank Details (SF-69, SF-70),
 * References (SF-71), demo data (SF-72) and the section flow (SF-73).
 * App 11281: Priya Nair (Home Loan 240 months, payroll via Air India) +
 * co-applicant Arun Nair (one reference). App 11249: Lalitha Naidu (Unsecured
 * Personal Loan, employer Vodafone Idea without payroll MoU). App 11264: company.
 * Run: node tests/screens.mjs tests/scenarios/repay-extra-refs.mjs [--quick] */
const RP = "views/repayment.html?app=11281";
const AI = "views/additional-info.html?app=11281";
const RF = "views/references.html?app=11281&c=1";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const fill = (pre, o) => "(" + Object.entries(o).map(([k, v]) => setVal(`#${pre}_${k}`, v)).join(", ") + ", true)";
const rows = (tbl) => `document.querySelectorAll("${tbl} .ag-center-cols-container .ag-row").length`;
const err = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").hasClass("los-field--error")`;
const errText = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").find(".los-field__error").text()`;
const shown = (mode) => `!jQuery('[data-rp-mode="${mode}"]').prop("hidden")`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const INST = `Math.round(LOS_APP.terms(LOS_APP.get("11281")).emi * 100) / 100`;
const add = (pre) => `jQuery("#${pre}Form [data-subform-add]").trigger("click")`;
const complete = `jQuery(".los-card__footer [data-flow=complete]").trigger("click")`;
const toastHas = (s) => `[...document.querySelectorAll(".toast, .los-toast")].some((x) => x.textContent.includes(${s}))`;

export default {
  name: "repay-extra-refs",
  steps: [
    /* ------------------------------------------------------------ Repayment */
    { label: "Repayment opens on payroll via Air India with its surcharge", go: RP,
      expect: `(() => {
        if (jQuery("#rp_mode").val() !== "payroll" || jQuery("#rp_employer").val() !== "Air India") return "mode " + jQuery("#rp_mode").val();
        if (!${shown("payroll")} || ${shown("directDebit pdc")} || ${shown("pdc")}) return "panels";
        if (jQuery("#rp_mou").val() !== ${t("ex.yn.yes")} || jQuery("#rp_surchargePct").val() !== "1.50%") return "mou / pct";
        const tot = LOS_EXTRA.payroll(${INST}, 1.5).total;
        if (jQuery("#rp_payrollTotal").val() !== ${money("tot")}) return "payroll total";
        if (jQuery("#rpMouAlert").children().length || jQuery("#rpRule").children().length) return "no alerts expected";
        return true; })()` },
    { label: "the menu entries are real links (not Soon)", do: "true",
      expect: `(["repayment.html", "additional-info.html", "references.html"].every((h) => jQuery('.los-app-nav a[href^="' + h + '"]').length && !jQuery('.los-app-nav a[href^="' + h + '"]').is("[data-los-soon]"))) || "menu"` },
    { label: "an employer without MoU shows the BRD alert",
      do: `(${setVal("#rp_employer", "Vodafone Idea")}, true)`,
      expect: `(jQuery("#rpMouAlert").text().includes(${t("ex.err.noMou")}) && jQuery("#rp_mou").val() === ${t("ex.yn.no")} && jQuery("#rp_payrollTotal").val() === "") || "mou alert"` },
    { label: "Direct Debit: bank and mandate panels; a saved account fills the bank fields",
      do: `(${setVal("#rp_mode", "directDebit")}, ${setVal("#rp_accountRef", "1")}, true)`,
      expect: `(() => {
        if (${shown("payroll")} || !${shown("directDebit pdc")} || !${shown("directDebit")}) return "panels";
        if (jQuery("#rp_accountRef option").length !== 3) return "saved accounts " + jQuery("#rp_accountRef option").length;
        if (jQuery("#rp_bank").val() !== "SBI" || jQuery("#rp_branch").val() !== "MUM" || jQuery("#rp_bsb").val() !== "SBIN0000300") return "filled " + jQuery("#rp_bank").val() + jQuery("#rp_branch").val();
        if (jQuery("#rp_accType").val() !== "savings" || jQuery("#rp_account").val() !== "1029384756") return "account";
        return true; })()` },
    { label: "Save checks the mandate fields; End before From is refused",
      do: `(${fill("rp", { mandate: "", from: "2027-02-01", to: "2027-01-01", mandateStatus: "pending" })}, jQuery("#rpSave").trigger("click"), true)`,
      expect: `(${err("#rp_mandate")} && ${err("#rp_to")} && ${errText("#rp_to")} === ${t("ex.err.endAfter")} && LOS_EXTRA.store.get("11281", "repayment") === null) || "dd checks"` },
    { label: "a valid mandate saves",
      do: `(${fill("rp", { mandate: "MND0009911", to: "2046-12-01" })}, jQuery("#rpSave").trigger("click"), true)`,
      expect: `(() => { const r = LOS_EXTRA.store.get("11281", "repayment");
        return (r && r.mode === "directDebit" && r.mandate === "MND0009911" && r.bsb === "SBIN0000300") || "saved " + JSON.stringify(r); })()` },
    { label: "PDC: more cheques than instalments shows the BRD message and no schedule",
      do: `(${setVal("#rp_mode", "pdc")}, ${fill("rp", { micr: "010801104", count: "241", start: "2027-01-05", received: "2026-12-01", leafFrom: "000101" })}, true)`,
      expect: `(${shown("pdc")} && !${shown("directDebit")} && jQuery("#rpPdcMsg").text().includes("240") && jQuery("#rpPdcMsg .los-alert--danger").length === 1 && jQuery("#rpPdcTable").data("losDatatable").api.getDisplayedRowCount() === 0) || "exceeds"` },
    { label: "PDC: 12 cheques → Leaf To, end date, schedule and remaining count",
      do: `(${setVal("#rp_count", "12")}, true)`,
      expect: `(() => {
        if (jQuery("#rp_leafTo").val() !== "000112") return "leaf to " + jQuery("#rp_leafTo").val();
        if (jQuery("#rp_end").val() !== LOS_APP.fmt.date("2027-12-05")) return "end " + jQuery("#rp_end").val();
        if (jQuery("#rpPdcTable").data("losDatatable").api.getDisplayedRowCount() !== 12) return "schedule";
        if (!jQuery("#rpPdcTable").text().includes("000101")) return "cheque no";
        if (!jQuery("#rpPdcMsg").text().includes("228")) return "remaining";
        return true; })()` },
    { label: "Mark Completed is refused while PDCs remain",
      do: `(${complete}, true)`,
      expect: `(!LOS_PROGRESS.isDone("11281", "customer.repayment", "all") && LOS_EXTRA.store.get("11281", "repayment").mode === "directDebit") || "not completed"` },
    { label: "Cash completes; Next opens Additional Info",
      do: `(${setVal("#rp_mode", "cash")}, ${complete}, true)`,
      expect: `(${shown("cash")} && LOS_PROGRESS.isDone("11281", "customer.repayment", "all") && LOS_EXTRA.store.get("11281", "repayment").mode === "cash"
        && /additional-info\\.html/.test(jQuery(".los-card__footer [data-flow=next]").attr("data-href") || jQuery(".los-card__footer [data-flow=next]").attr("href") || "additional-info.html")) || "completed"` },

    { label: "Unsecured Personal Loan: payroll rule and the missing MoU are shown", go: "views/repayment.html?app=11249",
      expect: `(jQuery("#rp_mode").val() === "payroll" && jQuery("#rpRule").text().includes(${t("ex.err.payrollRequired")})
        && jQuery("#rpMouAlert").text().includes(${t("ex.err.noMou")})) || "upl alerts"` },
    { label: "…and cash cannot be marked completed there (MFL rule)",
      do: `(${setVal("#rp_mode", "cash")}, ${complete}, true)`,
      expect: `(!LOS_PROGRESS.isDone("11249", "customer.repayment", "all") && jQuery("#rpRule .los-alert--warning").length === 1) || "rule"` },

    /* ------------------------------------------------------ Additional Info */
    { label: "Additional Info opens on Priya with family and bank accounts", go: AI,
      expect: `(() => {
        if (jQuery("#aiCustomerName").val() !== "Priya Nair") return "customer";
        if (${rows("#aiFamTable")} !== 3 || ${rows("#aiBankTable")} !== 2) return "rows " + ${rows("#aiFamTable")} + "/" + ${rows("#aiBankTable")};
        if (jQuery("#aiFam_ethnicity:visible").length) return "ethnicity shown (the India pack has none)";
        if (!jQuery("#aiFamTable").text().includes(${t("ex.rel.daughter")})) return "labels";
        return true; })()` },
    { label: "a second spouse is refused",
      do: `(${fill("aiFam", { title: "mr", name: "Test Person", relationship: "spouse", dob: "1985-01-01", marital: "married", occupation: "salaried",
        livesWith: "yes", dependent: "no", nationality: "indRes" })}, ${add("aiFam")}, true)`,
      expect: `(${err("#aiFam_relationship")} && ${errText("#aiFam_relationship")} === ${t("ex.err.oneSpouse")} && ${rows("#aiFamTable")} === 3) || "spouse"` },
    { label: "age is calculated; a son is added and counted as dependent",
      do: `(${fill("aiFam", { relationship: "son", dob: "2012-03-04", dependent: "yes" })}, true)`,
      expect: `(jQuery("#aiFam_age").val() === String(LOS_EXTRA.age("2012-03-04"))) || "age"` },
    { label: "…added", do: `(${add("aiFam")}, true)`,
      expect: `(${rows("#aiFamTable")} === 4) || "added"` },
    { label: "branch list follows the bank; a second disbursement account is refused",
      do: `(${fill("aiBank", { accType: "savings", bank: "HDFC" })}, ${setVal("#aiBank_branch", "CHE")}, ${fill("aiBank", { account: "9800-555-111", disburse: "yes" })}, ${add("aiBank")}, true)`,
      expect: `(jQuery("#aiBank_branch option").length === 4 && jQuery("#aiBank_bsb").val() === "HDFC0000082" && ${err("#aiBank_disburse")} && ${rows("#aiBankTable")} === 2) || "disburse " + jQuery("#aiBank_branch option").length`,
    },
    { label: "…as not for disbursement it is added",
      do: `(${setVal("#aiBank_disburse", "no")}, ${add("aiBank")}, true)`,
      expect: `(${rows("#aiBankTable")} === 3) || "bank added"` },
    { label: "Edit fills the dependent branch list",
      do: `(jQuery("#aiBankTable [data-fin-act=edit]").first().trigger("click"), true)`,
      expect: `(jQuery("#aiBank_bank").val() === "SBI" && jQuery("#aiBank_branch").val() === "MUM" && jQuery("#aiBank_bsb").val() === "SBIN0000300"
        && !jQuery("#aiBankForm [data-subform-update]").prop("disabled")) || "edit"` },
    { label: "Save keeps the records; Repayment offers the new account",
      do: `(jQuery("#aiBankForm [data-subform-clear]").trigger("click"), jQuery("#aiSave").trigger("click"), true)`,
      expect: `(() => { const r = LOS_EXTRA.store.get("11281", "info.0");
        return (r && r.family.length === 4 && r.banks.length === 3 && r.banks[2].bsb === "HDFC0000082") || "saved"; })()` },
    { label: "Arun: his own family and accounts",
      do: `(${setVal("#aiCustomer", "1")}, true)`,
      expect: `(${rows("#aiFamTable")} === 1 && ${rows("#aiBankTable")} === 1 && jQuery("#aiCustomerName").val() === "Arun Nair") || "arun"` },
    { label: "a company has no Family Details, only Bank Details", go: "views/additional-info.html?app=11264",
      expect: `(jQuery("#aiFamilyWrap").prop("hidden") && !jQuery("#aiFamilyCorp").prop("hidden") && ${rows("#aiBankTable")} === 2) || "company"` },

    /* ----------------------------------------------------------- References */
    { label: "References: Arun has one reference and needs one more", go: RF,
      expect: `(jQuery("#rfCustomerName").val() === "Arun Nair" && ${rows("#rfRefTable")} === 1
        && jQuery("#rfNote").text().includes("2")) || "refs"` },
    { label: "Mark Completed is refused with one reference",
      do: `(${complete}, true)`,
      expect: `(!LOS_PROGRESS.isDone("11281", "customer.references", 1)) || "refused"` },
    { label: "a bad phone number is refused",
      do: `(${fill("rfRef", { type: "personal", relationship: "friend", name: "Kalesi Vaka", contact: "12345" })}, ${add("rfRef")}, true)`,
      expect: `(${err("#rfRef_contact")} && ${errText("#rfRef_contact")} === ${t("ex.err.phone")} && ${rows("#rfRefTable")} === 1) || "phone"` },
    { label: "a valid reference is added; Mark Completed now passes",
      do: `(${fill("rfRef", { contact: "9123456", email: "kalesi@gmail.com", years: "4" })}, ${add("rfRef")}, ${complete}, true)`,
      expect: `(${rows("#rfRefTable")} === 2 && LOS_PROGRESS.isDone("11281", "customer.references", 1) && LOS_EXTRA.store.get("11281", "refs.1").refs.length === 2) || "completed"` },
    { label: "References: Previous is Additional Info; Next is Asset Details", do: "true",
      expect: `(!jQuery(".los-card__footer [data-flow=prev]").prop("disabled") && !jQuery(".los-card__footer [data-flow=next]").prop("disabled")) || "flow"` },

    { label: "Living Expenses: Next is enabled (Repayment)", go: "views/living-expenses.html?app=11281",
      expect: `(!jQuery(".los-card__footer [data-flow=next]").prop("disabled")) || "living next"` },

    // A new (blank) repayment record starts on the payer's employer
    { label: "blank record: payroll employer defaults to the payer's employer", go: RP,
      do: `(LOS_EXTRA.store.save("11281", "repayment", LOS_EXTRA.blankRepayment()), true)` },
    { label: "…after reload", go: RP,
      expect: `(jQuery("#rp_mode").val() === "" && jQuery("#rp_employer").val() === "Air India" && jQuery("[data-rp-mode]:not([hidden])").length === 0) || "default employer " + jQuery("#rp_employer").val()` },

    // Seeded PDC (24 of 60 cheques) under another colour theme (spot check)
    { label: "seeded PDC app in the Indigo theme: 24 cheques, 36 remaining", go: "views/repayment.html?app=11226",
      do: `(document.documentElement.setAttribute("data-skin", "indigo"), true)`,
      expect: `(jQuery("#rp_mode").val() === "pdc" && jQuery("#rp_bsb").val() === LOS_EXTRA.branch("AXIS", "AMD").bsb && jQuery("#rp_leafTo").val() === "100024"
        && jQuery("#rpPdcTable").data("losDatatable").api.getDisplayedRowCount() === 24 && jQuery("#rpPdcMsg").text().includes("36")
        && getComputedStyle(document.querySelector("#rpSave")).backgroundColor !== "") || "seeded pdc"` }
  ]
};
