/* Address Details (SF-36…39) and the link to the Application Summary / Basic
 * Details (SF-40). App 11281: Priya Nair (Plot 12, Banjara Hills Road, Hyderabad) +
 * co-applicant Arun Nair; 11264 is a company.
 * Run: node tests/screens.mjs tests/scenarios/address.mjs [--quick] */
const AD = "views/address-details.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const rows = `document.querySelectorAll("#adTable .ag-center-cols-container .ag-row").length`;
const err = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").hasClass("los-field--error")`;
const errText = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").find(".los-field__error").text()`;
const add = `jQuery("#adForm [data-subform-add]").trigger("click")`;
const reset = `jQuery("#adForm [data-subform-clear]").trigger("click")`;
const row = (type) => `[...document.querySelectorAll("#adTable .ag-center-cols-container .ag-row")].find((tr) => tr.textContent.includes(${t("addr.type." + type)}))`;
const mailingRow = (type) => `!!${row(type)}.querySelector(".los-status--success")`;
const shown = (id) => `(!!document.querySelector("#${id}.show") && !bootstrap.Modal.getInstance("#${id}")._isTransitioning)`;
const gone = (id) => `!document.querySelector("#${id}.show, #${id}.showing") && !document.querySelector(".modal-backdrop")`;
const fillPostal = `(${setVal("#adType", "postal")}, ${setVal("#adMailing", "yes")}, ${setVal("#adLine1", "PO Box 1234")}, ${setVal("#adTown", "BLR")})`;

export default {
  name: "address",
  steps: [
    { label: "Address opens with the lead address as the mailing address and the lead contacts", go: AD,
      expect: `(() => {
        if (jQuery("#adCustomer option").length !== 2 || jQuery("#adCustomerName").val() !== "Priya Nair") return "customer";
        if (${rows} !== 1 || !${mailingRow("residential")}) return "rows";
        if (!${row("residential")}.textContent.includes("Hyderabad")) return "town";
        if (jQuery("#adMobileCc").val() !== "+91" || !/^\\d+$/.test(jQuery("#adMobile").val()) || !jQuery("#adEmail").val().includes("@")) return "contact";
        if (jQuery("#adMailing").val() !== "no" || jQuery("#adCountry").val() !== "IN") return "editor defaults";
        return true; })()` },

    { label: "town fills the province; Postal hides Status of Residence",
      do: `(${setVal("#adType", "postal")}, ${setVal("#adTown", "BLR")}, true)`,
      expect: `(jQuery("#adProvince").val() === ${t("addr.prov.ka")} && jQuery("[data-ad-residence]").prop("hidden")) || "town / residence"` },
    { label: "Residential asks for Status of Residence",
      do: `(${reset}, ${setVal("#adType", "permanent")}, ${setVal("#adLine1", "Lot 3")}, ${setVal("#adTown", "MUM")}, ${add}, true)`,
      expect: `(!jQuery("[data-ad-residence]").prop("hidden") && ${err("#adResidence")} && ${rows} === 1) || "residence rule"` },
    { label: "a second Residential address is refused",
      do: `(${reset}, ${setVal("#adType", "residential")}, ${setVal("#adResidence", "rented")}, ${setVal("#adLine1", "Lot 3")}, ${setVal("#adTown", "MUM")}, ${add}, true)`,
      expect: `(${err("#adType")} && ${errText("#adType")} === ${t("addr.duplicate")} && ${rows} === 1) || "duplicate"` },
    { label: "Address Line 1 is required", do: `(${reset}, ${setVal("#adType", "postal")}, ${setVal("#adTown", "BLR")}, ${add}, true)`,
      expect: `(${err("#adLine1")} && ${rows} === 1) || "line 1"` },
    { label: "a new mailing address moves the mailing flag", do: `(${reset}, ${fillPostal}, ${add}, true)`,
      expect: `(${rows} === 2 && ${mailingRow("postal")} && !${mailingRow("residential")} && document.querySelectorAll("#adTable .los-status--success").length === 1) || "mailing"` },

    { label: "View shows the record", do: `(${row("postal")}.querySelector("[data-fin-act=view]").click(), true)`, wait: shown("finViewModal"),
      expect: `(jQuery("#finViewBody").text().includes("PO Box 1234") && jQuery("#finViewBody").text().includes(${t("addr.prov.ka")})) || "view"` },
    { label: "close View", do: `(bootstrap.Modal.getInstance("#finViewModal").hide(), true)`, wait: gone("finViewModal") },
    { label: "deleting the mailing address", do: `(${row("postal")}.querySelector("[data-fin-act=delete]").click(), true)`, wait: shown("finDeleteModal") },
    { label: "…hands the mailing flag to the remaining address", do: `(jQuery("#finDeleteYes").trigger("click"), true)`, wait: gone("finDeleteModal"),
      expect: `(${rows} === 1 && ${mailingRow("residential")}) || "mailing lost"` },
    { label: "add the postal address back", do: `(${fillPostal}, ${add}, true)`, expect: `${rows} === 2 || "re-add"` },

    { label: "phone numbers keep digits only; a bad email blocks Save",
      do: `(${setVal("#adAlt", "98-76a5")}, ${setVal("#adEmail", "priya@")}, jQuery("#adPageForm").trigger("submit"), true)`,
      expect: `(jQuery("#adAlt").val() === "98765" && ${err("#adEmail")} && ${errText("#adEmail")} === ${t("addr.emailInvalid")} && !LOS_ADDRESS.store.get("11281", 0)) || "contact rules"` },
    { label: "Save keeps the addresses and contacts",
      do: `(${setVal("#adEmail", "priya.nair@mail.in")}, jQuery("#adPageForm").trigger("submit"), true)`,
      expect: `(() => { const r = LOS_ADDRESS.store.get("11281", 0);
        return (r && r.addresses.length === 2 && LOS_ADDRESS.mailing(r.addresses).type === "postal" && r.contact.email === "priya.nair@mail.in" && r.contact.alt === "98765") || "not saved"; })()` },
    { label: "Mark Completed for this customer", do: `(jQuery(".los-flow--top [data-flow=complete]").trigger("click"), true)`,
      expect: `LOS_PROGRESS.isDone("11281", "customer.address", 0) || "not completed"` },
    { label: "co-applicant switch loads Arun Nair", do: setVal("#adCustomer", "1"),
      expect: `(jQuery("#adCustomerName").val() === "Arun Nair" && ${rows} === 1 && location.search.includes("c=1") && jQuery("#adEmail").val() === "arun.nair@gmail.com") || "switch"` },

    { label: "Summary Address & Contact shows the mailing address and new email", go: "views/app-summary.html?app=11281",
      expect: `(jQuery("[data-as-table=contact]").text().includes("PO Box 1234, Bengaluru") && jQuery("[data-as-table=contact]").text().includes("priya.nair@mail.in")) || jQuery("[data-as-table=contact]").text()` },
    { label: "Basic Details no longer has a Contact panel", go: "views/basic-info.html?app=11281",
      expect: `(!document.getElementById("biContact") && !document.getElementById("biMobile") && !document.querySelector('a[href="#biContact"]')) || "contact panel still there"` },

    { label: "a company: business address, Email label", go: "views/address-details.html?app=11264",
      expect: `(${rows} === 1 && !!${row("business")} && jQuery("label[for=adEmail]").text().includes(${t("addr.companyEmail")}) && !jQuery("label[for=adEmail]").text().includes(${t("addr.email")})) || "company"` },
    { label: "menu and Data Verification link to the screen",
      expect: `(!!document.querySelector('.los-app-nav a[href^="address-details.html"]:not([data-los-soon])') && !!LOS_APP.VERIFY_FORMS.find((f) => f.id === "address").href) || "links"` }
  ]
};
