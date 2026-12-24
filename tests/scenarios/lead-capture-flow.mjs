/* SF-66 / SF-67 / SF-136: a converted application opens Basic Details from the Inbox; the read-only customer
 * view (lead-basic-info.html?app=) still works by URL; the greeting row on Basic Details. Full UI path (Lead Creation → convert → Inbox): lead-to-app.mjs.
 * Run: node tests/screens.mjs tests/scenarios/lead-capture-flow.mjs [--quick] */
const APP = `sessionStorage.getItem("t.lcfApp")`;
const rowFor = (app) => `[...document.querySelectorAll("#inboxTable .ag-center-cols-container .ag-row")].find((r) => r.textContent.includes(${app}))`;

export default {
  name: "Lead capture flow",
  steps: [
    { label: "seeded applications link to Basic Details", go: "views/inbox.html",
      wait: `document.querySelector('#inboxTable a[href*="?app="]')`,
      expect: `(!document.querySelector('#inboxTable a[href*="lead-basic-info"]')) || "a seeded application links to the customer view"` },

    { label: "converted app links to Basic Details", do: `(() => {
        const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", branch: "1", idType: "PASSPORT", idNumber: "ZZ1122334",
          title: "mr", firstName: "Jone", surname: "Rabuka", gender: "male", mobileCc: "+91", mobile: "9912345", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 5000, tenure: 12 });
        const done = LOS_LEAD.store.convert([l.id])[0];
        sessionStorage.setItem("t.lcfApp", done.appId);
        location.reload(); return true; })()`,
      wait: `document.readyState === "complete" && !!${rowFor(APP)}`,
      expect: `(() => {
        if (document.querySelector('#inboxTable a[href*="lead-basic-info"]')) return "links to the customer view";
        const a = ${rowFor(APP)}.querySelector("a");
        return (a && a.getAttribute("href") === "basic-info.html?app=" + ${APP}) || "wrong link: " + (a && a.getAttribute("href")); })()` },

    { label: "customer view: read-only, Back to Inbox, Submit", do: `(location.href = "lead-basic-info.html?app=" + ${APP}, true)`,
      wait: `/lead-basic-info\\.html/.test(location.pathname) && document.readyState === "complete" && !!document.getElementById("lbiCustomerBody")`,
      expect: `(() => {
        if (document.querySelector("#lbiPanels input, #lbiPanels select, #lbiPanels textarea")) return "editable controls shown";
        const txt = document.getElementById("lbiCustomerBody").textContent;
        if (!txt.includes("Jone") || !txt.includes("Rabuka")) return "customer details missing";
        if (!txt.includes("9912345")) return "mobile missing";
        if (document.getElementById("lbiContactBody") || document.getElementById("lbiProductBody") || document.getElementById("lbiSourceBody")) return "removed panels shown";
        const backs = [...document.querySelectorAll("[data-lbi-back]")];
        if (!backs.length || backs.some((a) => a.getAttribute("href") !== "inbox.html")) return "Back does not go to the Inbox";
        const crumbs = document.getElementById("lbiCrumbs").textContent;
        if (!crumbs.includes(LOS.I18n.t("nav.sales.inbox")) || !crumbs.includes(LOS.I18n.t("lc.custDetails"))) return "breadcrumb: " + crumbs;
        const chip = document.getElementById("lbiAppChip");
        if (chip.hidden || !chip.textContent.includes(${APP})) return "application chip missing";
        if (document.getElementById("lbiSubmit").hidden) return "Submit hidden";
        if (!document.getElementById("lbiSave").hidden) return "Save shown on the read-only view";
        if (!document.getElementById("lbiAlert").hidden) return "alert shown";
        return true; })()` },

    { label: "Submit opens Basic Details with the title row", do: `(document.getElementById("lbiSubmit").click(), true)`,
      wait: `/\\/basic-info\\.html/.test(location.pathname) && document.readyState === "complete" && document.querySelector(".dash-greeting h1")`,
      expect: `(() => {
        if (new URLSearchParams(location.search).get("app") !== ${APP}) return "wrong application";
        if (LOS_LEAD.store.byApp(${APP}).reviewPending) return "still pending";
        if (document.querySelectorAll(".dash-greeting nav.dash-quick .dash-quick__item").length !== 5) return "quick launch missing";
        const g = document.querySelector(".dash-greeting"), s = document.querySelector(".los-app-summary");
        if (!(g.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING)) return "greeting not above the summary bar";
        return true; })()` },

    { label: "Inbox still opens Basic Details", go: "views/inbox.html",
      wait: `document.querySelector('#inboxTable a[href*="?app="]')`,
      expect: `(!document.querySelector('#inboxTable a[href*="lead-basic-info"]') && !!${rowFor(APP)}) || "still links to the customer view"` },

    { label: "unknown application", go: "views/lead-basic-info.html?app=99999",
      expect: `(!document.getElementById("lbiAlert").hidden && document.getElementById("lbiSubmit").hidden && !document.querySelector("#lbiPanels .los-panel")) || "unknown application not handled"` }
  ]
};
