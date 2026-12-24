/* Section flow (SF-34, SF-35): Previous / Next in section-menu order with the
 * unsaved-changes dialog, Mark Completed per customer, section-menu tick,
 * Reopen. App 11281 has two individual customers; 11257 is Motor Vehicle
 * Finance (Driving License required).
 * Run: node tests/screens.mjs tests/scenarios/section-flow.mjs [--quick] */
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const at = (page) => `(location.pathname.endsWith(${JSON.stringify("/" + page)}) && document.readyState === "complete" && !!window.jQuery && !!document.querySelector(".los-flow"))`;
const top = (act) => `jQuery(".los-flow--top [data-flow=${act}]")`;
const bottom = (act) => `jQuery(".los-card__footer [data-flow=${act}]")`;
const shown = (id) => `(!!document.querySelector("#${id}.show") && !bootstrap.Modal.getInstance("#${id}")._isTransitioning)`;
const gone = (id) => `!document.querySelector("#${id}.show, #${id}.showing") && !document.querySelector(".modal-backdrop")`;
const addRental = `(${setVal("#incLineType", "rental")}, ${setVal("#incLineAmount", "1000")}, jQuery("#incLineForm [data-subform-add]").trigger("click"), true)`;
const navTick = (href) => `!!document.querySelector('.los-app-nav a[href^="${href}"] .los-app-nav__done')`;
const P = "LOS_PROGRESS";

export default {
  name: "section-flow",
  steps: [
    { label: "Basic Details: Previous / Next / Mark Completed at the top and bottom", go: "views/basic-info.html?app=11281",
      expect: `(() => {
        if (${top("prev")}.length !== 1 || ${top("next")}.length !== 1 || ${top("complete")}.length !== 1) return "top buttons";
        if (${top("prev")}.attr("data-bs-title") !== ${t("flow.prev")} || ${top("next")}.attr("data-bs-title") !== ${t("flow.next")}) return "tooltips";
        if (!jQuery(".los-flow--top").next().is("#biSaveTop")) return "top order";
        if (${top("draft")}.attr("data-bs-title") !== ${t("flow.saveDraft")} || !${top("draft")}.is(".los-flow--top > :last-child")) return "top draft";
        if (${bottom("prev")}.text() !== ${t("flow.prev")} || !${bottom("complete")}.next().is(${bottom("draft")}) || !${bottom("draft")}.next().is("#biSave")) return "bottom";
        if (${bottom("draft")}.text() !== ${t("flow.saveDraft")}) return "draft label";
        { // Previous / Next at the start of the footer, the rest at the end (mirrored in RTL)
          const r = (el) => el[0].getBoundingClientRect(), rtl = document.dir === "rtl";
          const f = r(jQuery(".los-card__footer").first()), p = r(${bottom("prev")}), n = r(${bottom("next")}), sv = r(jQuery("#biSave"));
          const startGap = rtl ? f.right - p.right : p.left - f.left;
          if (startGap > 40) return "Previous not at the start";
          // same row only (on phones the end group wraps to its own line)
          if (Math.abs(sv.top - n.top) < 4 && (rtl ? !(sv.right < n.left - 40) : !(sv.left > n.right + 40))) return "Next not apart from Save";
          if (Math.abs(sv.top - n.top) >= 4 && sv.top < n.top) return "Save above Next";
        }
        if (jQuery(".los-card__footer a.los-btn").length) return "bottom Back still there";
        if (document.dir === "rtl" && getComputedStyle(${top("next")}.find(".los-icon")[0]).transform === "none") return "arrow not mirrored";
        return true; })()` },
    { label: "Save as Draft keeps an incomplete form, without the required check",
      do: `(${setVal("#biEducation", "")}, ${setVal("#biPurpose", "Construction")}, ${top("draft")}.trigger("click"), true)`,
      expect: `(() => { const d = LOS_PROGRESS.draft.get("11281", "basic");
        if (!d || d.purpose !== "Construction") return "draft not saved";
        if (jQuery("#biEducation").closest(".los-field").hasClass("los-field--error")) return "required check ran";
        return true; })()` },
    { label: "Basic Details: partly filled (a required field empty), Next asks first",
      do: `(${setVal("#biEducation", "")}, ${setVal("#biPurpose", "Renovation")}, ${bottom("next")}.trigger("click"), true)`, wait: shown("flowUnsavedModal"),
      expect: `jQuery("#flowUnsavedModal").text().includes(${t("flow.unsavedMsg")}) || "message"` },
    { label: "Save keeps it as a draft (no required check) and moves on", do: `(jQuery("#flowSave").trigger("click"), true)`, wait: at("personal-info.html"),
      expect: `(() => { const d = LOS_PROGRESS.draft.get("11281", "basic");
        if (!d || d.purpose !== "Renovation" || d.education !== "") return "draft not saved";
        return !!document.querySelector(".toast, .los-toast") || "no draft toast"; })()` },
    { label: "back on Basic Details the draft is shown", go: "views/basic-info.html?app=11281",
      expect: `(jQuery("#biPurpose").val() === "Renovation" && jQuery("#biEducation").val() === "") || jQuery("#biPurpose").val()` },
    { label: "Mark Completed still checks required fields", do: `(${top("complete")}.trigger("click"), true)`,
      expect: `(!LOS_PROGRESS.isDone("11281", "basic", "all") && jQuery("#biEducation").closest(".los-field").hasClass("los-field--error")) || "completed with a required field empty"` },
    { label: "Next with no changes goes to Personal Info", do: `(${bottom("next")}.trigger("click"), true)`, wait: at("personal-info.html"),
      expect: `(${top("complete")}.length === 0 && ${top("prev")}.length === 1) || "personal info buttons"` },
    { label: "Personal Info → Income", do: `(${top("next")}.trigger("click"), true)`, wait: at("income-details.html"),
      expect: `location.search.includes("app=11281") || location.search` },

    { label: "a change, then Next asks first", do: `(${addRental}, ${top("next")}.trigger("click"), true)`, wait: shown("flowUnsavedModal") },
    { label: "Cancel stays on Income", do: `(jQuery("#flowCancel").trigger("click"), true)`, wait: gone("flowUnsavedModal"),
      expect: `(location.pathname.endsWith("/income-details.html") && !LOS_INCOME.store.get("11281", 0)) || "left the page"` },
    { label: "Next again → Discard", do: `(${bottom("next")}.trigger("click"), true)`, wait: shown("flowUnsavedModal") },
    { label: "Discard moves on without saving", do: `(jQuery("#flowDiscard").trigger("click"), true)`, wait: at("employment-details.html"),
      expect: `(!LOS_INCOME.store.get("11281", 0) && location.search.includes("c=0")) || "discard"` },
    { label: "Previous (no changes) goes back to Income", do: `(${top("prev")}.trigger("click"), true)`, wait: at("income-details.html") },
    { label: "a change, then Next → Save", do: `(${addRental}, ${top("next")}.trigger("click"), true)`, wait: shown("flowUnsavedModal") },
    { label: "Save saves, then moves on", do: `(jQuery("#flowSave").trigger("click"), true)`, wait: at("employment-details.html"),
      expect: `(() => { const r = LOS_INCOME.store.get("11281", 0); return (r && r.incomes.some((l) => l.type === "rental")) || "not saved"; })()` },

    { label: "Mark Completed for the primary applicant", do: `(${top("complete")}.trigger("click"), true)`,
      expect: `(() => {
        if (!${P}.isDone("11281", "customer.employment", 0) || ${P}.sectionDone("11281", "customer.employment")) return "state";
        if (!jQuery("#empCustomer option").eq(0).text().includes(${t("flow.completed")})) return "picker";
        if (${top("complete")}.attr("aria-pressed") !== "true" || ${bottom("complete")}.text() !== ${t("flow.completed")}) return "button";
        return !${navTick("employment-details.html")} || "tick too early"; })()` },
    { label: "co-applicant completed too → section tick in the menu",
      do: `(${setVal("#empCustomer", "1")}, ${bottom("complete")}.trigger("click"), true)`,
      expect: `(${P}.sectionDone("11281", "customer.employment") && ${navTick("employment-details.html")}) || "no tick"` },
    { label: "clicking Completed asks to reopen", do: `(${bottom("complete")}.trigger("click"), true)`, wait: shown("flowReopenModal") },
    { label: "Reopen removes the tick", do: `(jQuery("#flowReopenYes").trigger("click"), true)`, wait: gone("flowReopenModal"),
      expect: `(!${P}.isDone("11281", "customer.employment", 1) && !${navTick("employment-details.html")} && ${top("complete")}.attr("aria-pressed") === "false") || "reopen"` },

    { label: "Living Expenses: Next now leads to Repayment (SF-73)", go: "views/living-expenses.html?app=11257",
      expect: `(!${top("next")}.prop("disabled") && !${bottom("next")}.prop("disabled") && !${top("prev")}.prop("disabled")) || "next disabled"` },
    { label: "Address: Next now leads to Debt", go: "views/address-details.html?app=11257",
      expect: `(!${bottom("next")}.prop("disabled")) || "next disabled"` },
    { label: "Identification: Next now leads to Address", go: "views/identification-details.html?app=11257",
      expect: `(!${bottom("next")}.prop("disabled")) || "next disabled"` },
    { label: "a missing required ID blocks Mark Completed",
      do: `(LOS_ID.store.save("11257", 0, { ids: LOS_APP.summary(LOS_APP.get("11257")).applicants[0].ids.filter((r) => r.type !== "DL") }), true)`,
      expect: "true" },
    { label: "refused while the Driving License is missing", go: "views/identification-details.html?app=11257", do: `(${top("complete")}.trigger("click"), true)`,
      expect: `(!${P}.isDone("11257", "customer.identification", 0) && !!document.querySelector(".toast, .los-toast")) || "completed anyway"` }
  ]
};
