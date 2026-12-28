/* Lead: SF-04 (re-initiate → new linked lead), SF-06 (Group title).
 * Convert saves the linked lead and opens Lead Conversion; OTP, Submit + Yes convert it (SF-138…140).
 * Run: node tests/screens.mjs tests/scenarios/lead-reinit-custtype-group.mjs */
const hasCell = (id) => `[...document.querySelectorAll("td, .ag-cell")].some((td) => td.textContent.trim() === String(${id}))`;
const NEW_ID = `sessionStorage.getItem("t.newId")`;

export default {
  name: "Lead SF-04/06",
  steps: [
    { label: "134 on Rejected Lead List", go: "views/rejected-lead-list.html", expect: `${hasCell(134)} || "lead 134 missing"` },

    { label: "re-initiate form", go: "views/lead-creation.html?reinit=134", expect: `(() => {
        if (!document.getElementById("lcLeadIdChip").hidden) return "Lead ID chip shown before Convert";
        if (document.getElementById("lcModeAlert").hidden) return "re-initiate alert missing";
        if (!document.getElementById("lcCustPanel").hidden) return "details shown on a re-initiated lead";
        return document.getElementById("lcFirstName").value === "Amjad Ali Mohammad" || "values not filled in"; })()` },

    { label: "Convert saves a new linked lead", do: `(document.getElementById("lcConvert").click(), true)`,
      wait: `/lead-conversion\\.html/.test(location.pathname) && /[?&]lead=\\d+/.test(location.search) && document.readyState === "complete"`,
      expect: `(() => {
        const id = new URLSearchParams(location.search).get("lead");
        sessionStorage.setItem("t.newId", id);
        if (id === "134") return "saved over lead 134";
        const lead = LOS_LEAD.store.get(id);
        if (!lead || String(lead.reinitFrom) !== "134") return "new lead not linked to 134";
        if (lead.status !== "active") return "new lead not saved as active (" + lead.status + ")";
        return true; })()` },

    { label: "Submit + Yes converts once the numbers are verified", do: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        for (const what of ["mobile", "id"]) {
          document.querySelector('[data-cv-otp="' + what + '"]').click(); await wait(500);
          jQuery("#losOtpCode").val("123456").trigger("input"); document.getElementById("losOtpSubmit").click(); await wait(900);
        }
        document.getElementById("cvDedupe").click(); await wait(600);
        if (document.getElementById("cvRecords").hidden && document.getElementById("cvVerdict").hidden) throw new Error("no Dedupe Check result");
        if ([...document.querySelectorAll("#cvTable [col-id=relation]")].some((c) => c.textContent.trim() === LOS.I18n.t("lcv.rel.rejectedLead"))) throw new Error("source lead 134 listed as a match");
        document.getElementById("cvSubmit").click(); await wait(600);
        if (!document.querySelector("#cvConfirmModal.show")) throw new Error("no confirm");
        document.getElementById("cvConfirmYes").click();
        return true; })()`,
      wait: `/inbox\\.html/.test(location.pathname) && document.readyState === "complete"`,
      expect: `(LOS_LEAD.store.get(${NEW_ID}).status === "converted") || "new lead not converted"` },

    { label: "134 gone from Rejected Lead List", go: "views/rejected-lead-list.html", expect: `!${hasCell(134)} || "lead 134 still listed"` },

    { label: "134 links to new lead", go: "views/lead-creation.html?id=134", expect: `(() => {
        if (!document.querySelector('#lcModeMsg a[href*="id=' + ${NEW_ID} + '"]')) return "no link to the new lead";
        if (!document.getElementById("lcReinitiate").hidden) return "Re-Initiate still offered";
        return true; })()` },

    { label: "second re-initiate refused", go: "views/lead-creation.html?reinit=134", expect: `(() => {
        if (!document.getElementById("lcCategory").disabled) return "form editable";
        if (!document.getElementById("lcReinitiate").hidden) return "Re-Initiate still offered";
        return true; })()` },

    { label: "new lead opens read-only as converted", go: `views/lead-creation.html`, do: `(location.search = "?id=" + ${NEW_ID}, true)`,
      wait: `/[?&]id=\\d+/.test(location.search) && document.readyState === "complete" && !document.getElementById("lcModeAlert").hidden`,
      expect: `(document.getElementById("lcCategory").disabled && !document.getElementById("lcOpenApp").hidden) || "not read-only / no View Application"` },

    { label: "Group title", go: "views/lead-creation.html",
      do: `(jQuery("#lcCategory").val("group").trigger("change"), document.getElementById("lcCustPanel").hidden = false, true)`, expect: `(() => {
        const title = document.getElementById("lcCustTitle").textContent.trim();
        if (title !== LOS.I18n.t("lc.groupDetails")) return "title is " + title;
        if (!document.getElementById("lcCompanyName").offsetParent) return "Corporate fields hidden";
        jQuery("#lcCategory").val("corporate").trigger("change");
        if (document.getElementById("lcCustTitle").textContent.trim() !== LOS.I18n.t("lc.bizDetails")) return "Corporate title wrong";
        return true; })()` }
  ]
};
