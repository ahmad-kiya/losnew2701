/* Team / BA meeting 2026-12-10 (build 18):
 *   SF-51 header context Tenant · Module · Branch, Branch on the home branch, choices kept for the session
 *   SF-52 Inbox across the user's roles: Role column (My Roles filter removed by SF-63) (Sara Ahmed = Lending Officer + TL / Manager)
 *   SF-53 Lead Creation Reset beside Search (asks first when something was entered; an opened lead keeps its values)
 *   SF-54 long pages open with only the first panel open; an error still opens its panel
 * Run: node tests/screens.mjs tests/scenarios/meeting-1210.mjs [--quick] */
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const shown = (id) => `(!!document.querySelector("#${id}.show") && !bootstrap.Modal.getInstance("#${id}")._isTransitioning)`;
const modalOpen = (id) => `!!document.querySelector("#${id}.show, #${id}.showing")`;
const ready = `(document.readyState === "complete" && !!window.jQuery)`;
const search = (idType, idNo, mobile) => `(async () => {
  jQuery("#lcIdType").val(${JSON.stringify(idType)}).trigger("change");
  jQuery("#lcIdNumber").val(${JSON.stringify(idNo)}).trigger("input");
  jQuery("#lcMobile").val(${JSON.stringify(mobile)}).trigger("input");
  document.getElementById("lcSearch").click();
  ${sleep(700)};
  const yes = document.getElementById("lcMatchYes");
  if (yes && yes.offsetParent) { yes.click(); ${sleep(500)}; }
  return true; })()`;
// Collapsible panels of a page: [id, open]
const panels = `[...document.querySelectorAll(".los-panel > .collapse")].filter((c) => document.querySelector('.los-panel__toggle[data-bs-target="#' + c.id + '"]') && !c.closest("[hidden]")).map((c) => [c.id, c.classList.contains("show")])`;

export default {
  name: "meeting-1210",
  steps: [
    /* ---- SF-51 */
    { label: "header: Tenant, Module, Branch; Branch on the home branch", go: "views/dashboard.html",
      expect: `(() => {
        const ids = [...document.querySelectorAll(".app-header__context select")].map((s) => s.id).join();
        if (ids !== "ctxTenant,ctxModule,ctxBranch") return "order " + ids;
        if (document.getElementById("ctxTenant").getAttribute("aria-label") !== ${t("context.tenant")}) return "tenant label";
        const b = document.getElementById("ctxBranch");
        if (b.value !== "dxb" || [...b.options].some((o) => !o.value)) return "branch default " + b.value;
        return true; })()` },
    { label: "header: tenant and branch kept for the session",
      do: `(() => { const pick = (id, v) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); };
        pick("ctxBranch", "auh"); pick("ctxTenant", "infrasoft"); return true; })()` },
    { label: "header: choices shown on the next page", go: "views/lead-list.html",
      expect: `(jQuery("#ctxBranch").val() === "auh" && jQuery("#ctxTenant").val() === "infrasoft") || "not kept"`,
      do: `(sessionStorage.removeItem("los.ctx.branch"), sessionStorage.removeItem("los.ctx.tenant"), true)` },

    /* ---- SF-52 */
    { label: "sign in as Sara Ahmed (Lending Officer + TL / Manager)", go: "views/dashboard.html",
      do: `(sessionStorage.setItem("los.session", JSON.stringify({ loginId: "maker", name: "Sara Ahmed", role: "lendingOfficer" })), true)` },
    // My Roles tab removed (SF-63); the Role column stays
    { label: "Inbox: Role column, no My Roles tab", go: "views/inbox.html",
      expect: `(() => {
        const heads = [...document.querySelectorAll("#inboxTable .ag-header-cell")].map((th) => th.textContent.trim());
        if (heads.indexOf(${t("inbox.col.role")}) < 0) return "no Role column";
        return document.querySelectorAll("#inboxTable .los-dt__stat").length === 5 || "tabs " + document.querySelectorAll("#inboxTable .los-dt__stat").length; })()` },
    { label: "Inbox: All lists several roles",
      do: `(document.querySelectorAll("#inboxTable .los-dt__stat")[0].click(), true)`,
      expect: `(() => {
        const heads = [...document.querySelectorAll("#inboxTable .ag-header-cell")].map((th) => th.textContent.trim());
        const col = heads.indexOf(${t("inbox.col.role")});
        const cells = new Set([...document.querySelectorAll("#inboxTable .ag-center-cols-container .ag-row")].map((r) => r.querySelector(".ag-cell[col-id=role]").textContent.trim()));
        return cells.size > 1 || "only one role under All"; })()` },
    { label: "four eyes: Sara is not in her own Checker list",
      expect: `(!LOS_APP.checkers("Sara Ahmed").includes("Sara Ahmed") && LOS_APP.checkers().includes("Sara Ahmed")) || "checker list"`,
      do: `(sessionStorage.removeItem("los.session"), true)` },

    /* ---- SF-53 */
    { label: "Lead Creation: Reset · Search (Calculate EMI removed 2026-12-10)", go: "views/lead-creation.html",
      expect: `(() => {
        const ids = [...document.querySelectorAll("#lcSearch")[0].parentElement.querySelectorAll("button")].map((b) => b.id).join();
        if (ids !== "lcReset,lcSearch") return "order " + ids;
        return jQuery("#lcReset").text() === ${t("lead.reset")} || "label"; })()` },
    { label: "Reset on an untouched page clears without asking",
      do: `(async () => { document.getElementById("lcReset").click(); ${sleep(400)}; return true; })()`,
      expect: `!${modalOpen("lcResetModal")} || "asked on a clean page"` },
    { label: "after a search, Reset asks first", do: search("PASSPORT", "ZX9081726", "9990001"),
      expect: `(document.getElementById("lcSearch").disabled && !document.getElementById("lcDedupePanel").hidden) || "search not done"` },
    { label: "Reset opens the confirm", do: `(document.getElementById("lcReset").click(), true)`, wait: shown("lcResetModal"),
      expect: `jQuery("#lcResetTitle").text() === ${t("lc.resetTitle")} || "title"` },
    { label: "No keeps everything", do: `(async () => { jQuery("#lcResetModal [data-bs-dismiss]").first().trigger("click"); ${sleep(500)}; return true; })()`,
      expect: `(jQuery("#lcIdNumber").val() === "ZX9081726" && document.getElementById("lcSearch").disabled) || "cleared on No"` },
    { label: "Yes clears the page back to the start",
      do: `(async () => { document.getElementById("lcReset").click(); ${sleep(500)}; document.getElementById("lcResetYes").click(); ${sleep(500)}; return true; })()`,
      expect: `(() => {
        if (jQuery("#lcIdNumber").val() || jQuery("#lcMobile").val()) return "fields kept";
        if (document.getElementById("lcSearch").disabled) return "Search still locked";
        if (!document.getElementById("lcDedupePanel").hidden) return "result still shown";
        if (document.getElementById("lcDedupeChip").getAttribute("data-i18n") !== "dd.pending") return "chip";
        return true; })()` },
    { label: "opened lead: Reset goes back to its saved values", go: "views/lead-creation.html?id=299",
      do: `(async () => { jQuery("#lcIdNumber").val("999").trigger("input"); jQuery("#lcAmount").val("1").trigger("input");
        document.getElementById("lcReset").click(); ${sleep(500)}; document.getElementById("lcResetYes").click(); ${sleep(500)}; return true; })()`,
      expect: `(jQuery("#lcIdNumber").val() === "ZUMPZ7510J" && Number(jQuery("#lcAmount").val()) === 4000000) || (jQuery("#lcIdNumber").val() + " / " + jQuery("#lcAmount").val())` },

    /* ---- SF-54 */
    { label: "Basic Details opens with only the first panel open", go: "views/basic-info.html?app=11281",
      wait: `${ready} && (${panels}).length > 0`,
      expect: `(() => { const p = ${panels};
        if (p.length < 4) return "only " + p.length + " panels";
        if (!p[0][1] || p.slice(1).some((x) => x[1])) return JSON.stringify(p);
        return document.querySelector('[data-bs-target="#' + p[1][0] + '"]').getAttribute("aria-expanded") === "false" || "toggle state"; })()` },
    { label: "Mark Completed with an error in a collapsed panel opens it",
      do: `(${setVal("#biDesignation", "")}, jQuery(".los-flow--top [data-flow=complete]").trigger("click"), true)`,
      wait: `!!document.querySelector("#biEmploymentBody.show")`,
      expect: `jQuery("#biDesignation").closest(".los-field").hasClass("los-field--error") || "no error shown"` },
    { label: "Basic Details reloads collapsed", go: "views/basic-info.html?app=11281",
      wait: `${ready} && (${panels}).filter((x) => !x[1]).length > 0` },
    { label: "Expand All opens every panel",
      do: `(async () => { document.querySelector("[data-los-panels-toggle]").click(); ${sleep(600)}; return true; })()`,
      expect: `(${panels}).every((x) => x[1]) || JSON.stringify(${panels})` },
    { label: "Employment: customer picker stays open and the main panel opens", go: "views/employment-details.html?app=11281",
      wait: `${ready} && !!document.querySelector("#empCustBody")`,
      expect: `(() => { const p = ${panels}; const m = new Map(p);
        if (!m.get("empCustBody") || !m.get("empMainBody")) return JSON.stringify(p);
        const rest = p.filter((x) => x[0] !== "empCustBody" && x[0] !== "empMainBody");
        return rest.length === 0 || rest.every((x) => !x[1]) || JSON.stringify(p); })()` },
    { label: "Application Summary opens with only the first panel open", go: "views/app-summary.html?app=11281",
      wait: `${ready} && (${panels}).length > 0`,
      expect: `(() => { const p = ${panels}; return (p.length >= 4 && p[0][1] && p.slice(1).every((x) => !x[1])) || JSON.stringify(p); })()` },
    { label: "Scheme Definition: first panel of the active tab open", go: "views/scheme-definition.html",
      wait: `${ready} && !!document.querySelector(".tab-pane.active")`,
      expect: `(() => { const c = [...document.querySelectorAll(".tab-pane.active .los-panel > .collapse")].filter((c) => !c.closest("[hidden]"));
        if (c.length < 4) return true;
        return (c[0].classList.contains("show") && c.slice(1).every((x) => !x.classList.contains("show"))) || c.map((x) => x.classList.contains("show")).join(); })()` },
    { label: "Address Details (3 panels) is not collapsed", go: "views/address-details.html?app=11281",
      wait: `${ready} && (${panels}).length > 0`,
      expect: `(${panels}).every((x) => x[1]) || JSON.stringify(${panels})` }
  ]
};
