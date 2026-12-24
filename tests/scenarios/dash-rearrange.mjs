/* SF-61: rearrange the Dashboard chart cards (Rearrange mode: drag, arrow keys on a grip;
 * Customize dialog Move up / down), saved per user, Reset layout, Escape ends the mode.
 * The runner signs in as loginId "maker", so the order is saved in "los.dashOrder.maker".
 * Run: node tests/screens.mjs tests/scenarios/dash-rearrange.mjs */
const ORDER = `[...document.querySelectorAll("#dashChartGrid > [data-widget]")].map((c) => c.dataset.widget).join()`;
const SAVED = `(localStorage.getItem("los.dashOrder.maker") || "")`;
const DEFAULT = "task,status,product,region";
const grip = (id) => `document.querySelector("#dashChartGrid > [data-widget='${id}'] [data-grip]")`;
const key = (id, k) => `${grip(id)}.dispatchEvent(new KeyboardEvent("keydown", { key: "${k}", bubbles: true }))`;

export default {
  name: "Dashboard rearrange",
  steps: [
    { label: "clean start", go: "views/dashboard.html",
      do: `(localStorage.removeItem("los.dashOrder.maker"), localStorage.removeItem("los.dashHidden.maker"), true)` },

    { label: "default order, mode off", go: "views/dashboard.html", wait: `window.agCharts && document.querySelector("#dashChartGrid canvas")`,
      expect: `(() => {
        if (${ORDER} !== "${DEFAULT}") return "default order wrong: " + ${ORDER};
        if ([...document.querySelectorAll("[data-grip]")].some((g) => !g.hidden)) return "grip shown before Rearrange";
        if (document.querySelector("#dashChartGrid [draggable='true']")) return "cards draggable before Rearrange";
        if (!document.getElementById("dashArrangeReset").hidden) return "Reset layout shown before Rearrange";
        return true; })()` },

    { label: "Rearrange on", do: `document.getElementById("dashArrangeBtn").click()`,
      expect: `(() => {
        const b = document.getElementById("dashArrangeBtn");
        if (b.getAttribute("aria-pressed") !== "true") return "aria-pressed not true";
        if (!/\\S/.test(b.textContent) || b.textContent.includes("dash.")) return "button text wrong";
        const grips = [...document.querySelectorAll("#dashChartGrid [data-grip]")];
        if (grips.length !== 4 || grips.some((g) => g.hidden || !g.offsetParent)) return "grips not all visible";
        if (grips.some((g) => !g.getAttribute("aria-label") || g.getAttribute("aria-label").includes("{name}"))) return "grip label missing";
        if (document.querySelectorAll("#dashChartGrid > [draggable='true']").length !== 4) return "cards not draggable";
        if (document.getElementById("dashArrangeHint").hidden || document.getElementById("dashArrangeReset").hidden) return "hint / reset hidden";
        if (document.activeElement !== document.querySelector("#dashBlocks > [data-block] [data-grip]")) return "focus not on the first section grip";
        const g = ${grip("task")}.getBoundingClientRect(), t = document.querySelector("[data-widget='task'] .los-chart-card__title").getBoundingClientRect();
        const card = document.querySelector("[data-widget='task']").getBoundingClientRect();
        const rtl = document.documentElement.dir === "rtl";
        if (rtl ? g.right < card.right - 20 : g.left > card.left + 20) return "grip not at the start corner";
        return true; })()` },

    { label: "End key moves Task Completion last", do: key("task", "End"),
      expect: `(() => {
        if (${ORDER} !== "status,product,region,task") return "order after End: " + ${ORDER};
        if (${SAVED} !== "status,product,region,task") return "not saved: " + ${SAVED};
        if (document.activeElement !== ${grip("task")}) return "focus lost after the move";
        const live = document.getElementById("dashArrangeLive").textContent;
        if (!/4/.test(live) || /[{}]/.test(live)) return "live message wrong: " + live;
        return true; })()` },

    { label: "arrow key back one place (reading direction)", do: key("task", "ArrowUp"),
      expect: `${ORDER} === "status,product,task,region" || "order after ArrowUp: " + ${ORDER}` },

    { label: "drag Region before Status", do: `(() => {
        const dt = new DataTransfer();
        const src = document.querySelector("[data-widget='region']"), dst = document.querySelector("[data-widget='status']");
        src.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
        const r = dst.getBoundingClientRect(), rtl = document.documentElement.dir === "rtl";
        const x = rtl ? r.right - 5 : r.left + 5;
        dst.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: r.top + 5 }));
        dst.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
        src.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
        return true; })()`,
      expect: `(() => {
        if (${ORDER} !== "region,status,product,task") return "order after drag: " + ${ORDER};
        if (${SAVED} !== "region,status,product,task") return "drag not saved: " + ${SAVED};
        if (document.querySelector(".is-dragging")) return "is-dragging left on a card";
        return true; })()` },

    { label: "Escape ends the mode", do: `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
      expect: `(() => {
        if (document.getElementById("dashArrangeBtn").getAttribute("aria-pressed") !== "false") return "still arranging";
        if ([...document.querySelectorAll("[data-grip]")].some((g) => !g.hidden)) return "grips still shown";
        return true; })()` },

    { label: "order kept after reload", go: "views/dashboard.html", wait: `document.querySelector("#dashChartGrid canvas")`,
      expect: `(() => {
        if (${ORDER} !== "region,status,product,task") return "order not restored: " + ${ORDER};
        const rows = [...document.querySelectorAll("#dashCustomizeList > [data-order-row]")].map((r) => r.dataset.orderRow).join();
        if (rows !== ${ORDER}) return "Customize list not in card order: " + rows;
        return true; })()` },

    { label: "Customize: Move up / down", do: `(async () => {
        bootstrap.Modal.getOrCreateInstance("#dashCustomizeModal").show();
        await new Promise((r) => setTimeout(r, 400));
        document.querySelector("[data-order-row='task'] [data-move='up']").click();
        return true; })()`,
      expect: `(() => {
        if (${ORDER} !== "region,status,task,product") return "order after Move up: " + ${ORDER};
        const first = document.querySelector("#dashCustomizeList > [data-order-row]");
        if (!first.querySelector("[data-move='up']").disabled) return "first row Move up enabled";
        const b = document.querySelector("[data-order-row='task'] [data-move='up']");
        if (!b.getAttribute("aria-label") || /dash\\./.test(b.getAttribute("aria-label"))) return "move button label missing";
        if (document.activeElement !== b) return "focus not kept on Move up";
        return true; })()` },

    { label: "Reset layout restores the default", do: `(async () => {
        bootstrap.Modal.getInstance("#dashCustomizeModal").hide();
        await new Promise((r) => setTimeout(r, 400));
        document.querySelector("[data-widget-toggle='region']").click();   // hide one first
        document.getElementById("dashArrangeBtn").click();
        document.getElementById("dashArrangeReset").click();
        return true; })()`,
      expect: `(() => {
        if (${ORDER} !== "${DEFAULT}") return "order after reset: " + ${ORDER};
        if (${SAVED} !== "") return "saved order not cleared";
        if (document.querySelector("[data-widget='region']").hidden) return "hidden widget not shown again";
        return true; })()` },
  ],
};
