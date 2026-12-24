/* Lead → application via Lead Basic Info (SF-47–50).
 * New customer: Create Lead saves the lead and opens lead-basic-info.html (read-only except Title, Surname, First Name, Mobile, Gender (SF-65); Submit at the end).
 * Submit asks to convert: Cancel keeps the page; Yes converts (allocated to the converting user) and opens the
 * Inbox with a message and the new row highlighted. Save (SF-135) keeps the edits on the lead without converting.
 * Clicking the new row opens its Basic Details directly (SF-136).
 * Run: node tests/screens.mjs tests/scenarios/lead-to-app.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const NEW_ID = `sessionStorage.getItem("t.lbiId")`;
// Every required Lead Creation field with a valid value, then a no-match dedupe search
const fillAndSearch = `(async () => {
  const first = (id) => { const e = jQuery("#" + id); const o = e.find("option").filter((i, x) => x.value)[0]; e.val(o && o.value).trigger("change"); };
  ["lcAppType", "lcBranch", "lcNationality", "lcProduct", "lcSubProduct", "lcScheme"].forEach(first);
  const sch = LOS_LEAD.scheme(jQuery("#lcProduct").val(), jQuery("#lcSubProduct").val(), jQuery("#lcScheme").val());
  jQuery("#lcAmount").val(sch.amount[0]).trigger("input");
  jQuery("#lcTenure").val(sch.tenure[0]).trigger("input");
  document.querySelectorAll("#lcForm > .los-panel:first-of-type select[required]:enabled").forEach((e) => { if (!e.value) { const o = [...e.options].find((x) => x.value); if (o) jQuery(e).val(o.value).trigger("change"); } });
  document.querySelectorAll("#lcForm > .los-panel:first-of-type input[required]:enabled").forEach((e) => { if (!e.value) jQuery(e).val(e.id === "lcTin" || e.id === "lcIdNumber" ? "ABCDE1234F" : "Test").trigger("input"); });
  jQuery("#lcIdType").val("PASSPORT").trigger("change");
  jQuery("#lcIdNumber").val("ZZ5544332").trigger("input");
  jQuery("#lcMobile").val("9988771").trigger("input");
  document.getElementById("lcSearch").click();
  ${sleep(700)};
  return true; })()`;
const modalShown = `document.getElementById("lbiConfirmModal").classList.contains("show")`;

export default {
  name: "Lead to application",
  steps: [
    { label: "Create Lead opens read-only Basic Info", go: "views/lead-creation.html",
      do: `(async () => { await ${fillAndSearch}; document.getElementById("lcCreateLead").click(); return true; })()`,
      wait: `/lead-basic-info\\.html/.test(location.pathname) && document.readyState === "complete"`,
      expect: `(() => {
        const id = new URLSearchParams(location.search).get("lead");
        sessionStorage.setItem("t.lbiId", id);
        const lead = LOS_LEAD.store.get(id);
        if (!lead || lead.status !== "active") return "lead not saved as active";
        const panels = [...document.querySelectorAll("#lbiPanels .los-panel")].map((p) => p.querySelector(".los-panel__title").id).join();
        if (panels !== "lbiLeadTitle,lbiCustomerTitle") return "panels: " + panels;
        const inputs = [...document.querySelectorAll("#lbiPanels input, #lbiPanels select, #lbiPanels textarea")].map((e) => e.id).sort().join();
        if (inputs !== "lbiFirstName,lbiGender,lbiMobile,lbiMobileCc,lbiSurname,lbiTitle") return "editable fields: " + inputs;
        if (document.getElementById("lbiMobile").value !== "9988771") return "mobile from the dedupe search not prefilled";
        if (document.getElementById("lbiSubmit").hidden) return "Submit hidden";
        if (document.getElementById("lbiSave").hidden) return "Save hidden on an open lead";
        if (!document.getElementById("lbiAlert").hidden) return "alert shown on an open lead";
        if (document.getElementById("lbiLeadIdChip").hidden) return "Lead ID chip hidden";
        return true; })()` },

    { label: "Save keeps the edits without converting", do: `(async () => {
        jQuery("#lbiFirstName").val("").trigger("input");
        document.getElementById("lbiSave").click(); ${sleep(300)};
        if (!document.querySelector("#lbiFirstName[aria-invalid=true]")) throw new Error("empty name not flagged");
        jQuery("#lbiFirstName").val("Savedname").trigger("input");
        jQuery("#lbiSurname").val("Tuilagi").trigger("input");
        jQuery("#lbiTitle").val("ms").trigger("change");
        jQuery("#lbiGender").val("female").trigger("change");
        document.getElementById("lbiSave").click(); ${sleep(300)};
        return true; })()`,
      expect: `(() => {
        const lead = LOS_LEAD.store.get(${NEW_ID});
        if (lead.status !== "active") return "Save converted the lead";
        if (lead.firstName !== "Savedname") return "first name not saved";
        if (!/lead-basic-info\\.html/.test(location.pathname)) return "Save left the page";
        if (${modalShown}) return "Save opened the convert popup";
        const toast = document.querySelector(".los-toast");
        if (!toast || !toast.textContent.includes(${NEW_ID})) return "no saved message";
        return true; })()` },

    { label: "Cancel keeps the page", do: `(async () => {
        // New customer: Lead Creation hides Customer Details, so the names are entered here
        jQuery("#lbiFirstName").val("Mere").trigger("input");
        jQuery("#lbiSurname").val("Tuilagi").trigger("input");
        jQuery("#lbiTitle").val("ms").trigger("change");
        jQuery("#lbiGender").val("female").trigger("change");
        document.getElementById("lbiSubmit").click(); ${sleep(500)};
        if (!${modalShown}) throw new Error("confirm not shown");
        document.querySelector("#lbiConfirmModal [data-bs-dismiss=modal]").click(); ${sleep(500)};
        return true; })()`,
      expect: `(!${modalShown} && /lead-basic-info\\.html/.test(location.pathname) && LOS_LEAD.store.get(${NEW_ID}).status === "active") || "Cancel did not keep the page / lead"` },

    { label: "Yes converts and opens the Inbox", do: `(async () => {
        document.getElementById("lbiSubmit").click(); ${sleep(500)};
        document.getElementById("lbiConfirmYes").click();
        return true; })()`,
      wait: `/inbox\\.html/.test(location.pathname) && document.readyState === "complete" && !!document.querySelector(".los-toast")`,
      expect: `(() => {
        const lead = LOS_LEAD.store.get(${NEW_ID});
        if (lead.status !== "converted" || !lead.appId) return "lead not converted";
        if (lead.firstName !== "Mere" || lead.surname !== "Tuilagi" || lead.title !== "ms" || lead.gender !== "female") return "fields entered on Basic Info not saved";
        sessionStorage.setItem("t.lbiApp", lead.appId);
        if (lead.allocatedTo !== LOS_LEAD.currentUser()) return "not allocated to the converting user";
        if (!document.querySelector(".los-toast").textContent.includes(lead.appId)) return "message does not name the application";
        if (sessionStorage.getItem("los.inbox.flash")) return "message not cleared";
        const row = document.querySelector("#inboxTable .ag-row.is-selected");
        if (!row || !row.textContent.includes(lead.appId)) return "new row not highlighted";
        return true; })()` },

    { label: "new row opens Basic Details", do: `(document.querySelector("#inboxTable .ag-row.is-selected .ag-cell:not([col-id=appId]):not([col-id=ag-Grid-SelectionColumn])").click(), true)`,
      wait: `/basic-info\\.html/.test(location.pathname) && !/lead-basic-info/.test(location.pathname)`,
      expect: `(new URLSearchParams(location.search).get("app") === sessionStorage.getItem("t.lbiApp")) || "wrong application opened"` },

    { label: "Inbox links point to Basic Details", go: "views/inbox.html",
      expect: `(!document.querySelector('#inboxTable a[href*="app-overview"]') && !!document.querySelector('#inboxTable a[href*="basic-info.html?app="]')) || "Inbox still links to Overview"` },

    { label: "converted lead: no Submit, link to application", go: "views/lead-basic-info.html",
      do: `(location.search = "?lead=" + ${NEW_ID}, true)`,
      wait: `/[?&]lead=\\d+/.test(location.search) && document.readyState === "complete" && !document.getElementById("lbiAlert").hidden`,
      expect: `(document.getElementById("lbiSubmit").hidden && !!document.querySelector('#lbiAlertMsg a[href*="basic-info.html?app="]')) || "converted lead still offers Submit"` },

    { label: "corporate lead shows Business Details", go: "views/lead-basic-info.html?lead=305",
      expect: `(() => {
        if (!document.getElementById("lbiBusinessTitle")) return "no Business Details";
        if (document.getElementById("lbiCustomerTitle")) return "Customer Details on a corporate lead";
        return true; })()` },

    { label: "unknown lead", go: "views/lead-basic-info.html?lead=99999",
      expect: `(!document.getElementById("lbiAlert").hidden && document.getElementById("lbiSubmit").hidden && !document.querySelector("#lbiPanels .los-panel")) || "unknown lead not handled"` }
  ]
};
