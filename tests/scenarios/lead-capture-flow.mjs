/* SF-67 / SF-136: a converted application opens Basic Details from the Inbox, with the title row.
 * Full UI path (Lead Creation → Lead Conversion → Inbox): lead-conversion.mjs.
 * Run: node tests/screens.mjs tests/scenarios/lead-capture-flow.mjs [--quick] */
const APP = `sessionStorage.getItem("t.lcfApp")`;
const rowFor = (app) => `[...document.querySelectorAll("#inboxTable .ag-center-cols-container .ag-row")].find((r) => r.textContent.includes(${app}))`;

export default {
  name: "Lead capture flow",
  steps: [
    { label: "seeded applications link to Basic Details", go: "views/inbox.html",
      wait: `document.querySelector('#inboxTable a[href*="?app="]')`,
      expect: `(!document.querySelector('#inboxTable a[href*="lead-conversion"]')) || "a seeded application links to the customer view"` },

    { label: "converted app links to Basic Details", do: `(() => {
        const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", branch: "1", idType: "PASSPORT", idNumber: "ZZ1122334",
          title: "mr", firstName: "Jone", surname: "Rabuka", gender: "male", mobileCc: "+91", mobile: "9912345", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 5000, tenure: 12 });
        const done = LOS_LEAD.store.convert([l.id])[0];
        sessionStorage.setItem("t.lcfApp", done.appId);
        location.reload(); return true; })()`,
      wait: `document.readyState === "complete" && !!${rowFor(APP)}`,
      expect: `(() => {
        if (document.querySelector('#inboxTable a[href*="lead-conversion"]')) return "links to the customer view";
        const a = ${rowFor(APP)}.querySelector("a");
        return (a && a.getAttribute("href") === "basic-info.html?app=" + ${APP}) || "wrong link: " + (a && a.getAttribute("href")); })()` },

    { label: "Basic Details opens with the title row", do: `(location.href = "basic-info.html?app=" + ${APP}, true)`,
      wait: `/\\/basic-info\\.html/.test(location.pathname) && document.readyState === "complete" && document.querySelector(".dash-greeting h1")`,
      expect: `(() => {
        if (document.querySelectorAll(".dash-greeting nav.dash-quick .dash-quick__item").length !== 5) return "quick launch missing";
        const g = document.querySelector(".dash-greeting"), s = document.querySelector(".los-app-summary");
        if (!(g.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING)) return "greeting not above the summary bar";
        return true; })()` }
  ]
};
