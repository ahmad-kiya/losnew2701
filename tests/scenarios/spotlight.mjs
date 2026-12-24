/* Kiya AI Spotlight search (SF-123 – SF-126).
 * Dashboard Kiya AI logo opens the overlay; a question shows an answer; an application number
 * shows a preview with Open; a screen shows a "Go to" row; Esc closes and returns focus;
 * Ctrl K opens it on another page; Enter on a screen navigates.
 * Run: node tests/screens.mjs tests/scenarios/spotlight.mjs */
const type = (q) => `(() => { const i = document.getElementById("spotlightInput"); i.value = ${JSON.stringify(q)};
  i.dispatchEvent(new Event("input", { bubbles: true })); })()`;
const typeExpr = (expr) => `(() => { const i = document.getElementById("spotlightInput"); i.value = ${expr};
  i.dispatchEvent(new Event("input", { bubbles: true })); })()`;
const PM = `LOS.I18n.t("nav.products.productMaster")`;
const fits = `(() => { const b = document.querySelector(".los-spotlight__box").getBoundingClientRect();
  return b.left >= -1 && b.right <= innerWidth + 1 || "overlay wider than the screen"; })()`;

export default {
  name: "Kiya AI Spotlight",
  steps: [
    { label: "logo is a button with tooltip text", go: "views/dashboard.html", wait: `window.LOS && LOS.SearchCore && document.querySelector(".dash-ai-card__logo-btn")`,
      expect: `(() => {
        const b = document.querySelector(".dash-ai-card__logo-btn");
        if (b.tagName !== "BUTTON") return "logo is not a button";
        const label = b.getAttribute("aria-label") || "";
        if (label !== LOS.I18n.t("dash.ai.ask")) return "aria-label wrong: " + label;
        if (!(b.getAttribute("title") || b.getAttribute("data-bs-original-title"))) return "no tooltip text";
        if (getComputedStyle(b).cursor !== "pointer") return "no pointer cursor";
        if (!b.querySelector("img.dash-ai-card__logo")) return "logo image missing";
        return document.getElementById("losSpotlight").hidden || "overlay open on load"; })()` },

    { label: "click opens the empty pill with focus in the field",
      do: `document.querySelector(".dash-ai-card__logo-btn").click()`,
      wait: `document.getElementById("losSpotlight").classList.contains("is-open")`,
      expect: `(() => {
        if (document.activeElement.id !== "spotlightInput") return "focus not in the field";
        if (!document.getElementById("spotlightBody").hidden) return "panel open before typing";
        return ${fits}; })()` },

    { label: "question shows an answer with a number and records",
      do: type("pending applications"),
      wait: `!document.getElementById("spotlightAnswer").hidden`,
      expect: `(() => {
        const v = document.querySelector(".los-spotlight__answer-value").textContent.trim();
        if (!/\\d/.test(v)) return "answer value has no number: " + v;
        if (!document.querySelectorAll("#spotlightList [role=option]").length) return "no records under the answer";
        if (document.querySelectorAll(".los-spotlight__chip").length < 5) return "suggestion chips missing";
        return ${fits}; })()` },

    { label: "chip runs its question",
      do: `document.querySelectorAll(".los-spotlight__chip")[3].click()`,
      wait: `/[\\d]/.test(document.querySelector(".los-spotlight__answer-value").textContent) && document.getElementById("spotlightInput").value === document.querySelectorAll(".los-spotlight__chip")[3].textContent`,
      expect: `!document.getElementById("spotlightAnswer").hidden || "chip did not answer"` },

    { label: "application number shows a preview card with Open",
      do: typeExpr(`String(LOS_APP.all()[0].appId)`),
      wait: `document.getElementById("spotlightAnswer").hidden && document.getElementById("spotlightPreview").textContent.includes(String(LOS_APP.all()[0].appId))`,
      expect: `(() => {
        const id = String(LOS_APP.all()[0].appId), pv = document.getElementById("spotlightPreview");
        if (!document.getElementById("spotlightAnswer").hidden) return "answer shown for a record search";
        const top = document.querySelector("#spotlightList [role=option]");
        if (!top.classList.contains("los-spotlight__item--top") || !top.classList.contains("is-active")) return "top match not large / active";
        if (!pv.textContent.includes(id)) return "preview does not show " + id;
        if (pv.querySelectorAll("dt").length < 4) return "preview facts missing";
        const open = pv.querySelector("[data-open]");
        if (!open || !open.getAttribute("href").includes("app-overview.html?app=" + id)) return "Open link wrong";
        const inp = document.getElementById("spotlightInput");
        if (inp.getAttribute("aria-activedescendant") !== top.id) return "aria-activedescendant not set";
        return ${fits}; })()` },

    { label: "arrow keys move the active row",
      do: `(() => { const i = document.getElementById("spotlightInput");
        i.value = "a"; i.dispatchEvent(new Event("input", { bubbles: true }));
        i.value = "11"; i.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      wait: `document.querySelectorAll("#spotlightList [role=option]").length > 1`,
      expect: `(() => {
        const i = document.getElementById("spotlightInput");
        i.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
        const opts = document.querySelectorAll("#spotlightList [role=option]");
        return opts[1].classList.contains("is-active") || "ArrowDown did not move"; })()` },

    { label: "screen name shows a Go to row",
      do: typeExpr(PM),
      wait: `document.querySelector("#spotlightList .los-spotlight__ico--screen")`,
      expect: `(() => {
        const top = document.querySelector("#spotlightList [role=option]");
        if (!top.querySelector(".los-spotlight__ico--screen")) return "top result is not a screen";
        if (!document.getElementById("spotlightPreview").hidden) return "preview shown for a screen";
        return top.querySelector(".los-spotlight__go") ? true : "no go chevron"; })()` },

    { label: "Esc closes and returns focus to the logo",
      do: `document.getElementById("spotlightInput").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
      wait: `document.getElementById("losSpotlight").hidden`,
      expect: `document.activeElement && document.activeElement.classList.contains("dash-ai-card__logo-btn") || "focus not back on the logo"` },

    { label: "Ctrl K opens it on another page", go: "views/inbox.html", wait: `window.LOS && LOS.Search && LOS.Search.$root`,
      do: `document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }))`,
      expect: `!document.getElementById("losSpotlight").hidden || "Ctrl K did not open"` },

    { label: "header Ask AI logo opens it too",
      do: `(() => { LOS.Search.hide(); document.getElementById("globalSearchToggle").click(); })()`,
      wait: `!document.getElementById("losSpotlight").hidden`,
      expect: `(() => {
        const b = document.getElementById("globalSearchToggle"), img = b.querySelector("img.dash-ai-card__logo");
        if (!b.classList.contains("search-trigger") || !img) return "header button is not the search bar with the Kiya AI logo";
        if (b.getAttribute("title") !== LOS.I18n.t("dash.ai.ask")) return "header tooltip wrong: " + b.getAttribute("title");
        if (!img || Math.round(img.getBoundingClientRect().width) !== 22) return "header logo not 22px";
        return document.activeElement.id === "spotlightInput" || "focus not in the field"; })()` },

    { label: "Enter on a screen navigates",
      do: `(() => { const i = document.getElementById("spotlightInput"); i.value = ${PM};
        i.dispatchEvent(new Event("input", { bubbles: true }));
        setTimeout(() => i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })), 300); })()`,
      wait: `location.href.includes("product-master")`,
      expect: `true` },

    { label: "Indigo Modern spot check: overlay follows the colour theme", go: "views/product-master.html",
      do: `(() => { document.documentElement.setAttribute("data-skin", "indigo"); LOS.Search.show(document.body);
        const i = document.getElementById("spotlightInput"); i.value = LOS.I18n.t("spotlight.suggest.pending");
        i.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      wait: `!document.getElementById("spotlightAnswer").hidden`,
      expect: `(() => {
        const probe = document.createElement("span"); probe.style.color = "var(--los-primary)"; document.body.appendChild(probe);
        const want = getComputedStyle(probe).color; probe.remove();
        const got = getComputedStyle(document.querySelector(".los-spotlight__answer-label")).color;
        return got === want || "answer label " + got + " is not the theme primary " + want; })()` }
  ]
};
