/* Debt (SF-43, SF-44), Living Expenses (SF-41, SF-42), the feed to the
 * Application Summary (SF-45) and the section flow (SF-46).
 * App 11281: Priya Nair (Westpac credit card, 150 / month) + co-applicant
 * Arun Nair (MFL vehicle loan from LMS, 32,496 / month).
 * Run: node tests/screens.mjs tests/scenarios/debt-living.mjs [--quick] */
const DEBT = "views/debt-details.html?app=11281";
const LIVING = "views/living-expenses.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const rows = (tbl) => `document.querySelectorAll("${tbl} .ag-center-cols-container .ag-row").length`;
const err = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").hasClass("los-field--error")`;
const errText = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").find(".los-field__error").text()`;
const add = `jQuery("#dbForm [data-subform-add]").trigger("click")`;
const reset = `jQuery("#dbForm [data-subform-clear]").trigger("click")`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const fill = (o) => "(" + Object.entries(o).map(([k, v]) => setVal("#db_" + k, v)).join(", ") + ", true)";
const ANZ = { institution: "State Bank of India", account: "PL-55", facility: "personalLoan", status: "open", opened: "2024-02-01", dpd: "0", outstanding: "160000", instalment: "24000", freq: "quarterly" };

export default {
  name: "debt-living",
  steps: [
    { label: "Debt opens on Priya with the HDFC card and its totals", go: DEBT,
      expect: `(() => {
        if (jQuery("#dbCustomer option").length !== 2 || jQuery("#dbCustomerName").val() !== "Priya Nair") return "customer";
        if (${rows("#dbTable")} !== 1 || !jQuery("#dbTable .ag-center-cols-container").text().includes("HDFC Bank")) return "rows";
        if (jQuery("#db_freq").val() !== "monthly" || !jQuery("[data-db-apr] .los-field__req").prop("hidden")) return "editor defaults";
        return true; })()` },

    { label: "Arun: the MFL loan comes from LMS and cannot be deleted",
      do: `(${setVal("#dbCustomer", "1")}, true)`,
      expect: `(() => {
        if (${rows("#dbTable")} !== 1) return "rows";
        const tr = document.querySelector("#dbTable .ag-center-cols-container .ag-row");
        if (!tr.textContent.includes(${t("debt.src.lms")})) return "source";
        if (!tr.querySelector("[data-fin-act=delete]").disabled) return "delete enabled";
        return true; })()` },
    { label: "editing the LMS loan locks everything except Annual Performance Review",
      do: `(jQuery("#dbTable [data-fin-act=edit]").first().trigger("click"), true)`,
      expect: `(jQuery("#db_institution").prop("disabled") && jQuery("#db_instalment").prop("disabled") && !jQuery("#db_apr").prop("disabled")
        && jQuery("#dbForm [data-subform-add]").prop("disabled") && !jQuery("#dbForm [data-subform-update]").prop("disabled")
        && !jQuery("[data-db-apr] .los-field__req").prop("hidden") && jQuery("#db_institution").val() === "MFL") || "lock"` },
    { label: "Reset unlocks the editor",
      do: `(${reset}, true)`,
      expect: `(!jQuery("#db_institution").prop("disabled") && !jQuery("#dbForm [data-subform-add]").prop("disabled") && jQuery("#db_institution").val() === "") || "unlock"` },

    { label: "back on Priya: required fields block Add", do: `(${setVal("#dbCustomer", "0")}, ${add}, true)`,
      expect: `(${err("#db_institution")} && ${err("#db_opened")} && ${rows("#dbTable")} === 1) || "required"` },
    { label: "a future opening date is refused",
      do: `(${fill(Object.assign({}, ANZ, { opened: "2099-01-01" }))}, ${add}, true)`,
      expect: `(${err("#db_opened")} && ${errText("#db_opened")} === ${t("debt.err.future")} && ${rows("#dbTable")} === 1) || "future"` },
    { label: "first payment before disbursement is refused",
      do: `(${fill(Object.assign({}, ANZ, { disbursed: "2024-02-01", firstDate: "2024-01-15" }))}, ${add}, true)`,
      expect: `(${err("#db_firstDate")} && ${errText("#db_firstDate")} === ${t("debt.err.firstPay")} && ${rows("#dbTable")} === 1) || "first pay"` },
    { label: "a valid loan is added; quarterly instalment counts as monthly",
      do: `(${reset}, ${fill(ANZ)}, ${add}, true)`,
      expect: `(${rows("#dbTable")} === 2) || "added"` },
    { label: "the same account again is refused",
      do: `(${fill(ANZ)}, ${add}, true)`,
      expect: `(${err("#db_account")} && ${errText("#db_account")} === ${t("debt.err.duplicate")} && ${rows("#dbTable")} === 2) || "duplicate"` },
    { label: "MFL as institution makes Annual Performance Review required",
      do: `(${reset}, ${setVal("#db_institution", "MFL")}, true)`,
      expect: `(!jQuery("[data-db-apr] .los-field__req").prop("hidden") && jQuery("#db_apr").prop("required")) || "apr"` },
    { label: "Save keeps the loans for the application",
      do: `(${reset}, jQuery("#dbSave").trigger("click"), true)`,
      expect: `(LOS_DEBT.store.get("11281", 0).facilities.length === 2 && LOS_APP.summary(LOS_APP.get("11281")).debtInstalments === 14000 + 32496) || "saved"` },
    { label: "Debt: Previous is Address, Next is Living Expenses", do: "true",
      expect: `(!jQuery(".los-card__footer [data-flow=prev]").prop("disabled") && !jQuery(".los-card__footer [data-flow=next]").prop("disabled")) || "flow"` },

    { label: "Living Expenses opens with the seeded living costs", go: LIVING,
      expect: `(() => {
        if (jQuery("#lxCustomerName").val() !== "Priya Nair") return "customer";
        if (${rows("#lxLineTable")} !== 3) return "rows " + ${rows("#lxLineTable")};
        if (!jQuery("#lxLineTable .ag-center-cols-container").text().includes(${t("fin.exp.household")})) return "labels";
        if (jQuery("#lxLineType option[value=rent]").length !== 1 || jQuery("#lxLineType option[value=personalLoan]").length) return "types";
        return true; })()` },
    { label: "adding Rent raises the living expenses",
      do: `(${setVal("#lxLineType", "rent")}, ${setVal("#lxLineAmount", "24000")}, jQuery("#lxLineForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${rows("#lxLineTable")} === 4) || "rent"` },
    { label: "Save keeps the line in the income record",
      do: `(jQuery("#lxSave").trigger("click"), true)`,
      expect: `(LOS_INCOME.store.get("11281", 0).deductions.filter((l) => l.src === "exp").length === 4) || "saved"` },
    { label: "a payroll deduction from Employment shows here too",
      do: `(() => { const r = LOS_INCOME.store.get("11281", 0); r.deductions.push({ id: 9, type: "insurance", amount: 8000, pct: 100 }); LOS_INCOME.store.save("11281", 0, r); return true; })()`,
      expect: "true" },
    { label: "listed as From Employment, with the deduction types when edited", go: LIVING,
      do: `(jQuery("#lxLineTable [data-fin-act=edit]").last().trigger("click"), true)`,
      expect: `(() => {
        if (${rows("#lxLineTable")} !== 5) return "rows";
        if (!jQuery("#lxLineTable .ag-center-cols-container .ag-row").last().text().includes(${t("fin.src.emp")})) return "source";
        if (jQuery("#lxLineType option[value=personalLoan]").length !== 1 || jQuery("#lxLineType").val() !== "insurance") return "deduction types";
        return true; })()` },
    { label: "Reset brings back the living-cost types",
      do: `(jQuery("#lxLineForm [data-subform-clear]").trigger("click"), true)`,
      expect: `(jQuery("#lxLineType option[value=rent]").length === 1 && !jQuery("#lxLineType option[value=personalLoan]").length) || "types"` },
    { label: "Employment lists the payroll deduction only",
      go: "views/employment-details.html?app=11281",
      expect: `(${rows("#empDedTable")} === 1) || "employment rows " + ${rows("#empDedTable")}` },

    { label: "Application Summary shows the debt figures", go: "views/app-summary.html?app=11281",
      expect: `(() => {
        const txt = jQuery("#asFin").text();
        if (!txt.includes(${t("as.debtInstalments")}) || !txt.includes(${money(46496)})) return "instalments";
        if (!txt.includes(${t("as.debtOutstanding")})) return "outstanding";
        return true; })()` },
    { label: "Credit Assessment: debt instalments shown",
      go: "views/app-stage.html?stage=creditAssessment&app=11281",
      expect: `(() => {
        if (!jQuery("#st_amount").length) return "no assessment form";
        if (!document.body.textContent.includes(${t("st.ca.debtInst")}) || !document.body.textContent.includes(${money(46496)})) return "debt fact";
        return true; })()` },
    { label: "Debt in another colour theme (Ledger Green)", go: DEBT,
      do: `(document.documentElement.setAttribute("data-skin", "ledger"), true)`,
      expect: `(getComputedStyle(document.querySelector("#dbSave")).backgroundColor !== "" && ${rows("#dbTable")} === 2) || "ledger"` },
    { label: "Living Expenses: company customers get a note", go: "views/living-expenses.html?app=11264",
      expect: `(jQuery("#lxBody").prop("hidden") && !jQuery("#lxCorporate").prop("hidden")) || "company"` },
    { label: "Debt works for companies (Axis fleet loan quarterly + ICICI overdraft in arrears)", go: "views/debt-details.html?app=11264",
      expect: `(${rows("#dbTable")} === 2) || "company debt"` }
  ]
};
