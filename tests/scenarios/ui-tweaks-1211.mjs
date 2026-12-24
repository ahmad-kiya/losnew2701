/* 2026-12-11 tweaks: grid search placeholder (no label), Inbox greeting row + Quick launch,
 * Lead Creation: no Lead Type, currency select on Required Amount, tenure unit select.
 * Run: node tests/screens.mjs tests/scenarios/ui-tweaks-1211.mjs */
export default {
  name: "UI tweaks 2026-12-11",
  steps: [
    { label: "grid search: placeholder, no label text", go: "views/lead-list.html",
      wait: `document.querySelector(".los-dt__search input")`,
      expect: `(() => {
        const lab = document.querySelector(".los-dt__search"), inp = lab.querySelector("input");
        if (lab.textContent.trim()) return "label text still shown: " + lab.textContent.trim();
        if (!inp.placeholder) return "no placeholder";
        if (inp.getAttribute("aria-label") !== inp.placeholder) return "aria-label differs from placeholder";
        return true; })()` },
    { label: "inbox page name + quick launch", go: "views/inbox.html",
      wait: `document.querySelectorAll("nav.dash-quick .dash-quick__item").length === 5 && document.querySelector("#inboxTable .ag-root")`,
      expect: `(() => {
        if (!document.querySelector(".dash-greeting h1").textContent.trim()) return "no page name";
        const links = document.querySelectorAll(".dash-greeting nav.dash-quick .dash-quick__item");
        if (links.length !== 5) return "quick launch items: " + links.length;
        if (document.getElementById("dashAiBrief")) return "AI button on the Inbox";
        if (!document.querySelector("#inboxTable .ag-root")) return "grid missing";
        return true; })()` },
    { label: "lead creation: no Lead Type, currency + tenure unit", go: "views/lead-creation.html",
      expect: `(() => {
        if (document.getElementById("lcLeadType")) return "Lead Type still on the page";
        const cur = document.getElementById("lcCurrency");
        if (!cur || cur.tagName !== "SELECT") return "currency select missing";
        if (cur.value !== "INR" || cur.options.length < 2) return "currency options: " + cur.options.length + " / " + cur.value;
        const u = document.getElementById("lcTenureUnit");
        if (!u || u.value !== "months" || u.options.length !== 3) return "tenure unit select wrong";
        const lab = document.querySelector('label[for="lcTenure"]').textContent;
        if (/\\(/.test(lab)) return "tenure label still has a unit: " + lab;
        return true; })()` },
    { label: "tenure in years validated against scheme months",
      do: `(() => {
        const $ = jQuery;
        $("#lcProduct").val("PF").trigger("change");
        $("#lcSubProduct").val("UPL").trigger("change");
        $("#lcScheme").val("UP01").trigger("change");
        // Mark the field as in error so the unit change re-checks it (the page validates on Save)
        $("#lcTenure").val("40").closest(".los-field").addClass("los-field--error");
        $("#lcTenureUnit").val("years").trigger("change");
        return true; })()`,
      expect: `(() => {
        const f = document.getElementById("lcTenure").closest(".los-field");
        if (!f.classList.contains("los-field--error")) return "40 years not flagged";
        jQuery("#lcTenure").val("2"); jQuery("#lcTenureUnit").val("years").trigger("change");
        if (f.classList.contains("los-field--error")) return "2 years still flagged: " + f.textContent;
        return true; })()` },
  ],
};
