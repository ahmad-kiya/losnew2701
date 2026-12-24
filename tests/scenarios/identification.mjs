/* Identification Details (SF-29…32) and the link to the Application Summary /
 * Basic Details (SF-33). App 11281: Priya Nair (PAN from the lead, Aadhaar,
 * Driving License expiring in 21 days) + co-applicant Arun Nair; 11257 is
 * Motor Vehicle Finance (Driving License required); 11264 is a company.
 * Run: node tests/screens.mjs tests/scenarios/identification.mjs [--quick] */
const ID = "views/identification-details.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const rows = `document.querySelectorAll("#idTable .ag-center-cols-container .ag-row").length`;
const err = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").hasClass("los-field--error")`;
const errText = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").find(".los-field__error").text()`;
const add = `jQuery("#idForm [data-subform-add]").trigger("click")`;
const reset = `jQuery("#idForm [data-subform-clear]").trigger("click")`;
const expiresIn = (n) => `${t("id.expiresIn")}.replace("{type}", ${t("lead.idType.DL")}).replace("{n}", ${n})`;
// open and done animating (Bootstrap ignores hide() during the show transition)
const shown = (id) => `(!!document.querySelector("#${id}.show") && !bootstrap.Modal.getInstance("#${id}")._isTransitioning)`;
const gone = (id) => `!document.querySelector("#${id}.show, #${id}.showing") && !document.querySelector(".modal-backdrop")`;
const row = (type) => `[...document.querySelectorAll("#idTable .ag-center-cols-container .ag-row")].find((tr) => tr.textContent.includes(${t("lead.idType." + type)}))`;
const rowBtn = (type, act) => `${row(type)}.querySelector("[data-fin-act=${act}]")`;

export default {
  name: "identification",
  steps: [
    { label: "Summary KYC shows the Driving License renewal alert", go: "views/app-summary.html?app=11281",
      expect: `jQuery("[data-as-table=kyc]").text().includes(${expiresIn(21)}) || "no renewal alert"` },

    { label: "Identification opens with the primary applicant's IDs", go: ID,
      expect: `(() => {
        if (jQuery("#idCustomer option").length !== 2 || jQuery("#idCustomerName").val() !== "Priya Nair") return "customer";
        if (${rows} !== 3) return "rows " + ${rows};
        if (!${row("PAN")}.querySelector(".los-status--info")) return "PAN not From Lead";
        if (!${rowBtn("PAN", "delete")}.disabled) return "lead ID deletable";
        if (!jQuery("#idAlerts .los-alert--warning").text().includes(${expiresIn(21)})) return "alert banner";
        if (jQuery("#idRequired .los-status--success").length !== 1 || jQuery("#idRequired .los-status--danger").length) return "required";
        return true; })()` },

    { label: "PAN keeps capitals and digits only; a second PAN is refused",
      do: `(${setVal("#idType", "PAN")}, ${setVal("#idNumber", "ab-cde1234f")}, ${setVal("#idIssue", "2020-01-01")}, ${add}, true)`,
      expect: `(jQuery("#idNumber").val() === "ABCDE1234F" && jQuery("#idExpiry").prop("disabled") && ${err("#idType")} && ${errText("#idType")} === ${t("id.duplicate")} && ${rows} === 3) || "PAN rules"` },
    { label: "Reset clears the editor", do: `(${reset}, true)`,
      expect: `(jQuery("#idType").val() === "" && !${err("#idType")} && !jQuery("#idExpiry").prop("disabled") && jQuery("#idAlert").prop("checked")) || "reset"` },
    { label: "a future issue date is refused",
      do: `(${setVal("#idType", "VOTER")}, ${setVal("#idNumber", "V-1")}, ${setVal("#idIssue", "2099-01-01")}, ${setVal("#idExpiry", "2100-01-01")}, ${add}, true)`,
      expect: `(${err("#idIssue")} && ${errText("#idIssue")} === ${t("id.issueFuture")} && ${rows} === 3) || "future issue"` },
    { label: "a passport needs an expiry after the issue date",
      do: `(${reset}, ${setVal("#idType", "PASSPORT")}, ${setVal("#idNumber", "Z7781245")}, ${setVal("#idIssue", "2020-01-01")}, ${setVal("#idExpiry", "2019-01-01")}, ${add}, true)`,
      expect: `(${err("#idExpiry")} && ${errText("#idExpiry")} === ${t("bi.expiryAfterIssue")} && ${rows} === 3) || "expiry rule"` },
    { label: "add the passport: validity in days, Added",
      do: `(${setVal("#idExpiry", "2030-01-01")}, ${add}, true)`,
      expect: `(${rows} === 4 && ${row("PASSPORT")}.textContent.includes(String(LOS_ID.validity("2030-01-01"))) && !!${row("PASSPORT")}.querySelector(".los-status--success")) || "passport"` },

    { label: "editing the lead ID locks type and number",
      do: `(${rowBtn("PAN", "edit")}.click(), true)`,
      expect: `(jQuery("#idType").prop("disabled") && jQuery("#idNumber").prop("readonly") && !jQuery("#idForm [data-subform-update]").prop("disabled")) || "not locked"` },
    { label: "Update changes the lead ID's issue date",
      do: `(${setVal("#idIssue", "2014-05-05")}, jQuery("#idForm [data-subform-update]").trigger("click"), true)`,
      expect: `(${rows} === 4 && ${row("PAN")}.textContent.includes("05-05-2014") && !jQuery("#idType").prop("disabled")) || "lead update"` },
    { label: "renewing the Driving License clears the alert",
      do: `(${rowBtn("DL", "edit")}.click(), ${setVal("#idRenewal", "yes")}, ${setVal("#idExpiry", "2031-01-01")}, jQuery("#idForm [data-subform-update]").trigger("click"), true)`,
      expect: `(!jQuery("#idAlerts").text().trim() && !!${row("DL")}.querySelector(".los-status--success")) || "alert still shown"` },

    { label: "View shows the record", do: `(${rowBtn("PASSPORT", "view")}.click(), true)`, wait: shown("finViewModal"),
      expect: `(jQuery("#finViewBody").text().includes("Z7781245") && jQuery("#finViewBody").text().includes("01-01-2030")) || "view"` },
    { label: "close View", do: `(bootstrap.Modal.getInstance("#finViewModal").hide(), true)`, wait: gone("finViewModal") },
    { label: "Delete asks first", do: `(${rowBtn("PASSPORT", "delete")}.click(), true)`, wait: shown("finDeleteModal") },
    { label: "Delete removes the passport", do: `(jQuery("#finDeleteYes").trigger("click"), true)`, wait: gone("finDeleteModal"),
      expect: `${rows} === 3 || "not deleted"` },
    { label: "Save keeps the records",
      do: `(jQuery("#idPageForm").trigger("submit"), true)`,
      expect: `(() => { const r = LOS_ID.store.get("11281", 0);
        return (r && r.ids.length === 3 && r.ids.find((x) => x.type === "DL").renewal === "yes" && r.ids.find((x) => x.type === "PAN").issue === "2014-05-05") || "not saved"; })()` },
    { label: "co-applicant switch loads Arun Nair", do: setVal("#idCustomer", "1"),
      expect: `(jQuery("#idCustomerName").val() === "Arun Nair" && ${rows} === 2 && location.search.includes("c=1") && !document.querySelector("#idTable .los-status--info")) || "switch"` },

    { label: "Summary KYC: alert gone after renewal", go: "views/app-summary.html?app=11281",
      expect: `(!jQuery("[data-as-table=kyc]").text().includes(${expiresIn(21)}) && jQuery("[data-as-table=kyc]").text().includes("MH01201600448120")) || "kyc"` },
    { label: "Basic Details shows the lead ID's issue date", go: "views/basic-info.html?app=11281",
      expect: `jQuery("#biIdIssue").val() === "2014-05-05" || jQuery("#biIdIssue").val()` },

    { label: "Motor Vehicle Finance requires a Driving License", go: "views/identification-details.html?app=11257",
      expect: `(jQuery("#idRequired li").length === 2 && jQuery("#idRequired .los-status--success").length === 2) || "required list"` },
    { label: "delete the Driving License", do: `(${rowBtn("DL", "delete")}.click(), true)`, wait: shown("finDeleteModal") },
    { label: "the checklist shows it missing", do: `(jQuery("#finDeleteYes").trigger("click"), true)`, wait: gone("finDeleteModal"),
      expect: `(jQuery("#idRequired .los-status--danger").text().includes(${t("lead.idType.DL")})) || "not missing"` },
    { label: "Save warns but keeps the record",
      do: `(jQuery("#idPageForm").trigger("submit"), true)`,
      expect: `(() => { const r = LOS_ID.store.get("11257", 0);
        return (r && !r.ids.some((x) => x.type === "DL") && !!document.querySelector(".los-alert--warning, .toast .los-alert--warning, [class*=warning]")) || "save"; })()` },

    { label: "a company is offered company ID types", go: "views/identification-details.html?app=11264",
      expect: `(() => {
        const codes = [...document.querySelectorAll("#idType option")].map((o) => o.value).filter(Boolean).join();
        if (codes !== "PAN,CIN,GSTIN") return codes;
        return (${rows} === 2 && !!${row("CIN")}.querySelector(".los-status--info")) || "company rows"; })()` },

    { label: "menu and Data Verification link to the screen",
      expect: `(!!document.querySelector('.los-app-nav a[href^="identification-details.html"]:not([data-los-soon])')
        && !!LOS_APP.VERIFY_FORMS.find((f) => f.id === "identification").href) || "links"` }
  ]
};
