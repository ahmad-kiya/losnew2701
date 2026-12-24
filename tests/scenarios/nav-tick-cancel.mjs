/* Section menu tick badge and required (*) submenu items; Lead Basic Info
 * Cancel at the start of the footer (PROGRESS: nav tick / required / Cancel).
 * App 11238 has Basic Details, Asset Details and Documentation completed in the
 * demo seed (js/pages/section-progress.js).
 * Run: node tests/screens.mjs tests/scenarios/nav-tick-cancel.mjs [--quick] */
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (id, v) => `jQuery("#${id}").val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const navReady = `document.readyState === "complete" && !!document.querySelector(".los-app-nav__list")`;
const lbiReady = `/lead-basic-info\\.html/.test(location.pathname) && document.readyState === "complete" && !!document.getElementById("lbiFirstName")`;
const atList = `/lead-list\\.html/.test(location.pathname) && document.readyState === "complete"`;
const shown = (id) => `(!!document.querySelector("#${id}.show") && !bootstrap.Modal.getInstance("#${id}")._isTransitioning)`;
const gone = (id) => `!document.querySelector("#${id}.show, #${id}.showing") && !document.querySelector(".modal-backdrop")`;
const LEAD = `sessionStorage.getItem("t.navTickLead")`;

export default {
  name: "nav-tick-cancel",
  steps: [
    { label: "seeded sections show a filled green tick badge; others none", go: "views/basic-info.html?app=11238", wait: navReady,
      expect: `(() => {
        const tick = (href) => document.querySelector('.los-app-nav a[href^="' + href + '"] .los-app-nav__done');
        for (const h of ["basic-info.html", "asset-details.html", "documentation.html"]) {
          const el = tick(h);
          if (!el) return "no tick on " + h;
          const i = el.querySelector(".los-icon");
          if (!i || i.dataset.icon !== "check_circle" || !i.classList.contains("los-icon--filled")) return "tick icon on " + h;
        }
        if (tick("charges.html")) return "tick on Charges";
        const s = getComputedStyle(tick("basic-info.html"));
        if (s.borderRadius !== "50%") return "badge shape";
        return true; })()` },
    { label: "Income and Employment carry a red * (with hidden 'Required'); other items none",
      expect: `(() => {
        const item = (href) => document.querySelector('.los-app-nav .dropdown-item[href^="' + href + '"]');
        for (const h of ["income-details.html", "employment-details.html"]) {
          const r = item(h) && item(h).querySelector(".los-app-nav__req");
          if (!r || r.textContent !== "*") return "no * on " + h;
          if (!item(h).textContent.includes(${t("app.nav.required")})) return "no hidden Required text on " + h;
        }
        for (const h of ["personal-info.html", "address-details.html", "debt-details.html"]) if (item(h).querySelector(".los-app-nav__req")) return "* on " + h;
        return true; })()` },

    { label: "open new lead: Cancel at the start of the footer, no bottom Back", go: "views/lead-basic-info.html",
      do: `(() => { const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", branch: "1", idType: "PASSPORT", idNumber: "ZZ1122334", mobileCc: "+91", mobile: "9988711" });
        sessionStorage.setItem("t.navTickLead", l.id); location.search = "?lead=" + l.id; return true; })()`,
      wait: lbiReady,
      expect: `(() => {
        const c = document.getElementById("lbiCancel");
        if (!c || c.hidden) return "Cancel hidden";
        if (c.textContent.trim() !== ${t("lead.cancel")}) return "Cancel label";
        if (!document.getElementById("lbiBackBottom").hidden) return "bottom Back shown";
        if (document.getElementById("lbiSave").hidden || document.getElementById("lbiSubmit").hidden) return "Save / Submit hidden";
        const r = (el) => el.getBoundingClientRect(), rtl = document.dir === "rtl";
        const f = r(document.getElementById("lbiFooter")), b = r(c), sb = r(document.getElementById("lbiSubmit"));
        if ((rtl ? f.right - b.right : b.left - f.left) > 40) return "Cancel not at the start";
        if (Math.abs(sb.top - b.top) < 4 && (rtl ? sb.right > b.left - 40 : sb.left < b.right + 40)) return "Cancel not apart from Submit";
        if (!document.querySelector(".page-header__back")) return "top Back chevron gone";
        return true; })()` },
    { label: "Cancel with nothing edited goes straight to the Lead List", do: `(document.getElementById("lbiCancel").click(), true)`, wait: atList,
      expect: `true` },
    { label: "Cancel after an edit asks first", do: `(location.href = "lead-basic-info.html?lead=" + ${LEAD}, true)`, wait: lbiReady,
      expect: `true` },
    { label: "…the Discard changes? dialog shows", do: `(${setVal("lbiFirstName", "Anita")}, document.getElementById("lbiCancel").click(), true)`, wait: shown("lbiCancelModal"),
      expect: `(document.getElementById("lbiCancelModal").textContent.includes(${t("lbi.cancelMsg")}) && /lead-basic-info/.test(location.pathname)) || "dialog"` },
    { label: "Keep Editing stays on the page with the edit", do: `(document.querySelector("#lbiCancelModal [data-bs-dismiss]").click(), true)`, wait: gone("lbiCancelModal"),
      expect: `(document.getElementById("lbiFirstName").value === "Anita" && /lead-basic-info/.test(location.pathname)) || "left the page"` },
    { label: "Discard leaves for the Lead List without saving", do: `(document.getElementById("lbiCancel").click(), true)`, wait: shown("lbiCancelModal") },
    { label: "…", do: `(document.getElementById("lbiCancelYes").click(), true)`, wait: atList,
      expect: `(LOS_LEAD.store.get(+${LEAD}) || LOS_LEAD.store.get(${LEAD})).firstName !== "Anita" || "edit was saved"` },

    { label: "customer view (?app=): bottom Back, no Cancel", go: "views/lead-basic-info.html?app=11238",
      wait: `document.readyState === "complete" && !!document.getElementById("lbiCustomerBody")`,
      expect: `(document.getElementById("lbiCancel").hidden && !document.getElementById("lbiBackBottom").hidden) || "buttons"` }
  ]
};
