/* Employment Details (SF-24, SF-25, SF-27) and Income Details (SF-26), and the
 * link to the Application Summary (SF-28). App 11281: Priya Nair (salaried,
 * Air India) + co-applicant Arun Nair; 11201 has a retired guarantor;
 * 11264 is a company.
 * Run: node tests/screens.mjs tests/scenarios/income-employment.mjs [--quick] */
const EMP = "views/employment-details.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const hidden = (sel) => `!!jQuery(${JSON.stringify(sel)}).closest("[hidden]").length`;
const rows = (id) => `document.querySelectorAll("#${id}Table .ag-center-cols-container .ag-row").length`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
// open and done animating (Bootstrap ignores hide() during the show transition)
const shown = (id) => `(!!document.querySelector("#${id}.show") && !bootstrap.Modal.getInstance("#${id}")._isTransitioning)`;
const gone = (id) => `!document.querySelector("#${id}.show, #${id}.showing") && !document.querySelector(".modal-backdrop")`;

export default {
  name: "income-employment",
  steps: [
    { label: "Employment opens with the demo record of the primary applicant", go: EMP,
      expect: `(() => {
        if (jQuery("#empCustomer option").length !== 2) return "customers";
        if (jQuery("#empCustomerName").val() !== "Priya Nair") return "name";
        if (jQuery("#empNature").val() !== "salaried" || jQuery("#empEmployer").val() !== "Air India") return "employment";
        if (!jQuery("#empMou .los-status--success").length) return "MoU badge";
        if (!jQuery("#empExperience").prop("readonly") || !(Number(jQuery("#empExperience").val()) > 10)) return "experience";
        if (${rows("empInc")} !== 2) return "income rows";
        if (${hidden("#empUan")} || !${hidden("#empPermit")}) return "region fields";
        return true; })()` },

    { label: "Self-Employed hides the employer fields and shows the own-account fields (India pack: no Permit / Licence)",
      do: setVal("#empNature", "selfEmployed"),
      expect: `(() => {
        if (!${hidden("#empEmployer")} || !${hidden("#empAddress")}) return "employer shown";
        if (${hidden("#empSector")} || !${hidden("#empPermit")} || !${hidden("#empLicence")} || !${hidden("#empUan")}) return "own-account fields";
        if (!${hidden("#empDedType")}) return "deductions shown";
        if (jQuery("#empExperience").prop("readonly")) return "experience locked";
        return true; })()` },
    { label: "Retired shows the no-employer note only",
      do: setVal("#empNature", "retired"),
      expect: `(!jQuery("#empNoWork").prop("hidden") && ${hidden("#empSector")} && ${hidden("#empIncType")} && jQuery("#empRegion").prop("hidden")) || "retired layout"` },
    { label: "back to Salaried", do: setVal("#empNature", "salaried"),
      expect: `(!${hidden("#empEmployer")} && jQuery("#empNoWork").prop("hidden")) || "salaried layout"` },

    { label: "amount 0 is refused",
      do: `(${setVal("#empIncType", "bonus")}, ${setVal("#empIncAmount", "0")}, jQuery("#empIncForm [data-subform-add]").trigger("click"), true)`,
      expect: `(jQuery("#empIncAmount").closest(".los-field").hasClass("los-field--error") && ${rows("empInc")} === 2) || "zero accepted"` },
    { label: "add a Bonus line at 50 %",
      do: `(${setVal("#empIncType", "bonus")}, ${setVal("#empIncAmount", "40000")}, ${setVal("#empIncPct", "50")}, jQuery("#empIncForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${rows("empInc")} === 3 && jQuery("#empIncPct").val() === "100") || "bonus not added"` },
    { label: "edit it: Update replaces the line",
      do: `(jQuery("#empIncTable [data-fin-act=edit]").eq(2).trigger("click"), ${setVal("#empIncAmount", "24000")}, jQuery("#empIncForm [data-subform-update]").trigger("click"), true)`,
      expect: `(${rows("empInc")} === 3 && jQuery("#empIncForm [data-subform-update]").prop("disabled")) || "not updated"` },
    { label: "View shows the record", do: `(jQuery("#empIncTable [data-fin-act=view]").eq(2).trigger("click"), true)`, wait: shown("finViewModal"),
      expect: `(jQuery("#finViewBody").text().includes(${t("fin.inc.bonus")}) && jQuery("#finViewBody").text().includes(${money(24000)})) || "view"` },
    { label: "close View", do: `(bootstrap.Modal.getInstance("#finViewModal").hide(), true)`, wait: gone("finViewModal") },
    { label: "Delete asks first", do: `(jQuery("#empIncTable [data-fin-act=delete]").eq(2).trigger("click"), true)`, wait: shown("finDeleteModal") },
    { label: "Delete removes the line", do: `(jQuery("#finDeleteYes").trigger("click"), true)`, wait: gone("finDeleteModal"),
      expect: `${rows("empInc")} === 2 || "not deleted"` },

    { label: "add a payroll deduction; net income follows",
      do: `(${setVal("#empDedType", "personalLoan")}, ${setVal("#empDedAmount", "12000")}, jQuery("#empDedForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${rows("empDed")} === 1) || "deduction"` },
    { label: "retirement before employment is refused",
      do: `(${setVal("#empDor", "2010-01-01")}, jQuery("#empForm").trigger("submit"), true)`,
      expect: `(jQuery("#empDor").closest(".los-field").hasClass("los-field--error") && !LOS_INCOME.store.get("11281", 0)) || "date rule"` },
    { label: "Save keeps the record",
      do: `(${setVal("#empDor", "")}, jQuery("#empForm").trigger("submit"), true)`,
      expect: `(() => { const r = LOS_INCOME.store.get("11281", 0);
        return (r && LOS_INCOME.payroll(r.deductions).length === 1 && LOS_INCOME.living(r.deductions).length === 3 && r.incomes.length === 2 && r.employment.employer === "Air India") || "not saved"; })()` },

    { label: "Income lists the Employment lines as From Employment", go: "views/income-details.html?app=11281",
      expect: `(${rows("incLine")} === 2 && jQuery("#incLineTable .los-status--info").length === 2 && jQuery("#incNature").val() === ${t("bi.emp.salaried")}) || "income list"` },
    { label: "add rental income and save",
      do: `(${setVal("#incLineType", "rental")}, ${setVal("#incLineAmount", "40000")}, ${setVal("#incLinePct", "50")}, jQuery("#incLineForm [data-subform-add]").trigger("click"), jQuery("#incForm").trigger("submit"), true)`,
      expect: `(() => { const r = LOS_INCOME.store.get("11281", 0);
        if (${rows("incLine")} !== 3) return "rows";
        return (r && r.incomes.length === 3 && r.incomes[2].src === "inc") || "not saved"; })()` },
    { label: "co-applicant switch loads Arun Nair", do: setVal("#incCustomer", "1"),
      expect: `(jQuery("#incCustomerName").val() === "Arun Nair" && ${rows("incLine")} === 2 && location.search.includes("c=1")) || "switch" ` },

    { label: "Application Summary shows the captured income", go: "views/app-summary.html?app=11281",
      expect: `(jQuery("[data-as-table=work]").text().includes(${t("bi.emp.salaried")})) || "work"` },

    { label: "retired guarantor: no employer, pension on Income", go: "views/employment-details.html?app=11201&c=1",
      expect: `(jQuery("#empNature").val() === "retired" && !jQuery("#empNoWork").prop("hidden") && ${hidden("#empEmployer")}) || "retired"` },
    { label: "saving a retired customer keeps the pension (Income) line",
      do: `(jQuery("#empForm").trigger("submit"), true)`,
      expect: `(() => { const r = LOS_INCOME.store.get("11201", 1);
        return (r && r.employment.nature === "retired" && r.incomes.length === 1 && r.incomes[0].type === "pension") || "pension lost"; })()` },
    { label: "pension shows on Income", go: "views/income-details.html?app=11201&c=1",
      expect: `(${rows("incLine")} === 1 && jQuery("#incLineTable .los-status--success").length === 1) || "pension"` },

    { label: "a company gets the Business Details note", go: "views/employment-details.html?app=11264",
      expect: `(!jQuery("#empCorporate").prop("hidden") && jQuery("#empBody").prop("hidden") && jQuery("#empSave").prop("disabled")) || "corporate"` },

    { label: "menu and Data Verification link to the new screens", go: "views/app-summary.html?app=11281",
      expect: `(!!document.querySelector('.los-app-nav a[href="employment-details.html"]:not([data-los-soon])') && !!document.querySelector('.los-app-nav a[href="income-details.html"]:not([data-los-soon])')
        && LOS_APP.VERIFY_FORMS.filter((f) => f.id === "income" || f.id === "employment").every((f) => !!f.href)) || "links"` }
  ]
};
