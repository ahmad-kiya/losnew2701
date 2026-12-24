/* views/dashboard.html: split layout (charts 60%, other sections 40%) on one screen from 1200px.
 * A fold arrow on each of the 8 cards, Collapse All, Rearrange (keys, drag, Reset), hidden charts,
 * Company Broadcast list, and a saved layout separate from dashboard.html.
 * Run: node tests/screens.mjs tests/scenarios/dash-split.mjs */
const BODIES = ["dashTaskBody", "dashStatusBody", "dashProductBody", "dashRegionBody", "dashInsightsBody", "dashAiBody", "dashAlertsBody", "dashBroadcastBody"];
const ready = `!!document.querySelector("#chartRegion canvas") && !!document.querySelector("#dashBcList li")`;
const tick = `(await new Promise((r) => setTimeout(r, 150)), true)`;
const order = `[...document.querySelectorAll("#dashBlocks > [data-block]")].map((b) => b.dataset.block).join()`;
const rect = (sel) => `document.querySelector("${sel}").getBoundingClientRect()`;
const key = (block, k) => `(document.querySelector("[data-block='${block}'] [data-grip='block']").dispatchEvent(new KeyboardEvent("keydown", { key: "${k}", bubbles: true, cancelable: true })), ${tick})`;
const fits = `(innerWidth < 1200 || document.documentElement.scrollHeight <= innerHeight + 1 || "page scrolls: " + document.documentElement.scrollHeight)`;
const clear = `(["Hidden", "Order", "Blocks"].forEach((k) => localStorage.removeItem("los.dash01" + k + ".maker")), true)`;

export default {
  name: "Dashboard split layout",
  steps: [
    { label: "clean start", go: "views/dashboard.html", do: clear, expect: "true" },
    { label: "one screen, 60 / 40, Insights before AI", go: "views/dashboard.html", wait: ready,
      expect: `(() => {
        if (${order} !== "stats,charts,insights,ai,alerts,broadcast") return "order " + ${order};
        if (document.querySelectorAll(".dash-card__toggle").length !== 8) return "not 8 fold arrows";
        if (innerWidth < 1200) return true;
        const all = ${rect("#dashBlocks")}, c = ${rect("[data-block='charts']")}, share = c.width / all.width;
        if (share < .57 || share > .62) return "charts share " + share.toFixed(2);
        const i = ${rect("[data-block='insights']")}, a = ${rect("[data-block='ai']")};
        if (Math.abs(i.top - a.top) > 1) return "Insights and AI not side by side";
        if ((i.left < a.left) !== (document.documentElement.dir !== "rtl")) return "Insights not first";
        return ${fits}; })()` },
    { label: "gauge and product bars agree with the data", do: tick,
      expect: `(() => {
        const opt = (id) => LOS.agCharts.get(id).getOptions(), txt = (id) => document.getElementById(id).textContent;
        const g = opt("chartTask").data, real = g.filter((r) => r.id !== "_rest"), sum = real.reduce((a, r) => a + r.value, 0);
        if (g.length !== 3 || g[2].value !== sum) return "gauge is not a half ring";
        if (txt("dashTaskTotal") !== LOS_FMT(sum)) return "task total " + txt("dashTaskTotal");
        if (document.querySelectorAll("#dashTaskTiles .dash-task__tile").length !== 2 || !txt("dashTaskPct")) return "tiles";
        const p = opt("chartProduct").data, apps = p.reduce((a, r) => a + r.value, 0);
        if (txt("dashProductTotal") !== LOS_FMT(apps) || txt("dashProductCount") !== LOS_FMT(p.length)) return "product totals";
        const rows = [...document.querySelectorAll("#dashProductNames li")], shares = document.querySelectorAll("#dashProductShares li");
        if (rows.length !== p.length || shares.length !== p.length) return "rows";
        if (rows.some((r, i) => r.textContent !== p[i].label)) return "row order";
        const c = ${rect("#chartProduct")}, a = rows[0].getBoundingClientRect(), z = rows[rows.length - 1].getBoundingClientRect();
        if (Math.abs(c.top - a.top) > 2 || Math.abs(c.bottom - z.bottom) > 2) return "bars not in line with the names";
        if (document.querySelectorAll("#dashTaskBody table tbody tr").length !== 2) return "screen-reader table";
        return true; })()`.replaceAll("LOS_FMT", "new Intl.NumberFormat(LOS.I18n.lang).format") },
    { label: "status radial bars and region half rings agree with the data", do: tick,
      expect: `(() => {
        const fmt = new Intl.NumberFormat(LOS.I18n.lang).format, rtl = document.documentElement.dir === "rtl";
        const cells = (id) => [...document.querySelectorAll("#" + id + " table tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => +c.textContent));
        const share = (s) => s.data[rtl ? s.data.length - 2 : 0].v;
        const st = cells("dashStatusBody").map((r) => r[0]), names = [...document.querySelectorAll("#dashStatusNames li")];
        if (st.length !== 4 || names.some((n, i) => n.querySelector("strong").textContent !== fmt(st[i]))) return "status names";
        const bars = LOS.agCharts.get("chartStatus").getOptions().series.slice(1);
        if (bars.length !== 4 || bars.some((s) => s.type !== "donut")) return "status rings";
        const top = st.indexOf(Math.max(...st)), box = ${rect("#chartStatus")};
        if (bars.some((s, i) => st[i] && Math.abs(share(s) / share(bars[top]) - st[i] / st[top]) > .001)) return "status bar lengths";
        if (Math.abs(box.width - box.height) > 1) return "status chart not square";
        if (names.some((n) => { const r = n.getBoundingClientRect(), mid = box.left + box.width / 2; return rtl ? r.left < mid : r.right > mid; })) return "names over the bars";
        const rg = cells("dashRegionBody"), sum = rg.reduce((a, r) => a + r[r.length - 1], 0);
        if (rg.length !== 3 || rg.some((r) => r.slice(0, -1).reduce((a, b) => a + b, 0) !== r[r.length - 1])) return "region table";
        if (document.getElementById("dashRegionTotal").textContent !== fmt(sum)) return "region total";
        if (document.querySelectorAll("#dashRegionList li").length !== 3) return "region list";
        const card = ${rect("[data-widget='region']")};
        if ([...document.querySelectorAll("#dashRegionList li, .dash-region__box")].some((e) => { const r = e.getBoundingClientRect(); return r.left < card.left || r.right > card.right || r.bottom > card.bottom; })) return "region content outside the card";
        return document.querySelectorAll("#dashRegionDots span").length === rg.filter((r) => r[r.length - 1]).length || "ring ends"; })()` },
    { label: "period lists: yearly first; daily changes only its own chart", do: `(() => {
        window.sum = (id) => LOS.agCharts.get(id).getOptions().data.filter((r) => r.id !== "_rest").reduce((a, r) => a + r.value, 0);
        window.p0 = { lists: [...document.querySelectorAll(".dash-period")].map((s) => s.value).join(), task: sum("chartTask"), prod: sum("chartProduct") };
        const s = document.querySelector("[data-period-for='chartProduct']");
        s.value = "daily"; s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`,
      expect: `(() => {
        if (p0.lists !== "yearly,yearly,yearly,yearly") return "default " + p0.lists;
        if (!(sum("chartProduct") < p0.prod)) return "daily not smaller than yearly";
        if (sum("chartTask") !== p0.task) return "another chart changed";
        if (document.getElementById("dashProductTotal").textContent !== new Intl.NumberFormat(LOS.I18n.lang).format(sum("chartProduct"))) return "total not updated";
        if (document.querySelectorAll("#chartProduct canvas").length !== 1) return "old chart left behind";
        const s = document.querySelector("[data-period-for='chartProduct']");
        if (s.title !== LOS.I18n.t("dash.period.dailyHint")) return "hint";
        s.value = "yearly"; s.dispatchEvent(new Event("change", { bubbles: true }));
        return sum("chartProduct") === p0.prod || "yearly not back"; })()` },
    { label: "side cards: AI facts, three alerts and broadcast rows without spare height, trend top right, AI Powered under the title, 16px quick icons",
      expect: `(() => {
        const facts = [...document.querySelectorAll("#dashAiFacts > li")];
        if (facts.length !== 3) return "facts " + facts.length;
        if (document.querySelector("#dashAiFacts a, #dashAiFacts button, #dashAiFacts .los-icon")) return "AI bullets have a link or an icon";
        if (facts.some((li) => getComputedStyle(li, "::before").content === "none" || li.querySelector(".dash-ai-facts__text").getBoundingClientRect().height > 20)) return "AI bullet missing or not one line";
        const bgs = [...document.querySelectorAll(".dash-counter")].map((c) => getComputedStyle(c).backgroundColor);
        if (new Set(bgs).size !== 3 || bgs.includes(getComputedStyle(document.querySelector("[data-block='insights'] > .dash-card")).backgroundColor)) return "counters not tinted by tone";
        if (document.getElementById("dashWeek").getBoundingClientRect().top - document.getElementById("dashCounters").getBoundingClientRect().bottom < 10) return "no gap above the week strip";
        const agenda = [...document.querySelectorAll("#dashAgenda .dash-agenda__item")];
        if (agenda.length !== 3) return "agenda rows " + agenda.length;
        for (const li of agenda) {
          const tm = li.querySelector(".dash-agenda__time").getBoundingClientRect(), len = li.querySelector(".dash-agenda__when .dash-agenda__meta");
          if (!len || len.getBoundingClientRect().top < tm.bottom - 1) return "length not under the time";
          if (len.textContent.includes("·")) return "agenda details still there";
        }
        if (document.querySelector(".dash-ai-card__heading, #dashAiDetail")) return "AI heading or detail still there";
        if (!document.getElementById("dashAiFocus").textContent.trim()) return "AI focus line empty";
        if (document.querySelector("#dashAlerts .dash-alert__meta")) return "alert sub-text still there";
        if (document.querySelector("#dashAgenda .dash-ico, #dashAgenda .dash-icon-btn")) return "agenda icon or row link still there";
        if (document.querySelector(".dash-ai-card__icon, .dash-info")) return "bulb or info icon still there";
        if (getComputedStyle(document.querySelector(".dash-ai-card")).animationName !== "dash-ai-drift" && !matchMedia("(prefers-reduced-motion: reduce)").matches) return "AI card not animated";
        const p = getComputedStyle(document.querySelector(".dash-period"));
        if (p.borderTopWidth !== "0px" || p.borderBottomWidth !== "0px" || !p.backgroundImage.includes("gradient")) return "period list border";
        if (document.querySelectorAll("#dashAlerts li").length !== 3) return "alerts";
        for (const [list, body] of [["#dashAlerts", "#dashAlertsBody"], ["#dashBcList", "#dashBroadcastBody"]]) {
          const b = document.querySelector(body), gap = b.closest(".dash-card").getBoundingClientRect().bottom - document.querySelector(list + " li:last-child").getBoundingClientRect().bottom;
          if (gap > 20) return list + " empty space " + Math.round(gap) + "px";
          if (b.scrollHeight > b.clientHeight + 1) return list + " scrolls";
        }
        if (innerWidth >= 1200) {
          const edge = (sels, side) => new Set(sels.map((x) => Math.round(document.querySelector(x).getBoundingClientRect()[side])));
          const top = ["[data-widget='task']", "[data-widget='status']", "[data-block='insights'] > .dash-card", "[data-block='ai'] > .dash-card"];
          const low = ["[data-widget='product']", "[data-widget='region']", "[data-block='alerts'] > .dash-card", "[data-block='broadcast'] > .dash-card"];
          for (const [set, side] of [[top, "top"], [top, "bottom"], [low, "top"], [low, "bottom"]])
            { const v = [...edge(set, side)]; if (Math.max(...v) - Math.min(...v) > 1) return "cards not in line (" + side + "): " + v; }
        }
        for (const c of document.querySelectorAll(".dash-counter")) {
          const r = c.getBoundingClientRect(), tr = c.querySelector(".dash-trend").getBoundingClientRect(), v = c.querySelector(".dash-counter__value").getBoundingClientRect();
          const end = document.documentElement.dir === "rtl" ? tr.left - r.left : r.right - tr.right;
          if (end > 12 || end < 0 || tr.top - r.top > 16) return "trend not in the top corner";
          if (tr.left < v.right && v.left < tr.right) return "trend over the number";
        }
        if (document.documentElement.dataset.bsTheme === "light" && getComputedStyle(document.body).backgroundColor !== "rgb(232, 232, 232)") return "page background";
        const b = ${rect(".dash-ai-card__badge")}, h = ${rect("#dashAiCardTitle")};
        if (!b.height || b.top < h.bottom - 4) return "AI Powered not under the title";
        return innerWidth < 576 || Math.round(${rect("nav.dash-quick .dash-quick__icon .los-icon")}.width) === 16 || "quick icon size"; })()` },
    { label: "fold one chart: the card under it grows", do: `(window.h0 = ${rect("[data-widget='product']")}.height, document.querySelector("[aria-controls='dashTaskBody']").click(), await new Promise((r) => setTimeout(r, 600)), true)`,
      expect: `(() => {
        if (document.getElementById("chartTask").offsetParent) return "chart still visible";
        if (${rect("[data-widget='task']")}.height > 60) return "card not folded";
        if (innerWidth >= 1200 && ${rect("[data-widget='product']")}.height < h0 + 50) return "card below did not grow";
        return ${fits}; })()` },
    { label: "Collapse All / Expand All", do: `(document.getElementById("dashCollapseBtn").click(), await new Promise((r) => setTimeout(r, 600)), window.first = document.querySelectorAll(".dash-card__collapse.show").length, document.getElementById("dashCollapseBtn").click(), await new Promise((r) => setTimeout(r, 600)), true)`,
      expect: `(() => {
        const now = document.querySelectorAll(".dash-card__collapse.show").length;
        if (Math.abs(now - first) !== 8) return "open cards " + first + " then " + now;
        return true; })()` },
    { label: "all open", do: `(document.querySelectorAll(".dash-card__collapse.show").length === 8 || document.getElementById("dashCollapseBtn").click(), await new Promise((r) => setTimeout(r, 600)), true)`,
      expect: `${JSON.stringify(BODIES)}.every((id) => document.getElementById(id).classList.contains("show")) && document.querySelector("#chartTask canvas").getBoundingClientRect().height > 60` },
    { label: "broadcast: three rows (title + date), no open message, rows are Soon links",
      expect: `(() => {
        const rows = document.querySelectorAll("#dashBcList > li > a.dash-bc__row[data-los-soon]");
        if (rows.length !== 3) return "rows " + rows.length;
        if (document.getElementById("dashBcOpen")) return "open message still there";
        if (rows[0].querySelector(".dash-bc__name").textContent !== LOS.I18n.t("dash.bc.1.title")) return "newest not first";
        return [...rows].every((r) => r.querySelector("time.dash-bc__date")) || "date missing"; })()` },
    { label: "Rearrange: tiles jump to the bottom", do: `(document.getElementById("dashArrangeBtn").click(), ${key("stats", "ArrowDown")})`,
      expect: `(() => {
        if (${order} !== "charts,insights,ai,alerts,broadcast,stats") return ${order};
        return ${rect("[data-block='stats']")}.top >= ${rect("[data-block='charts']")}.bottom || "tiles not below"; })()` },
    { label: "charts to the other side", do: key("charts", "End"),
      expect: `${order}.indexOf("insights") < ${order}.indexOf("charts") || ${order}` },
    { label: "Reset layout", do: `(document.getElementById("dashArrangeReset").click(), ${tick})`,
      expect: `${order} === "stats,charts,insights,ai,alerts,broadcast" || ${order}` },
    { label: "drag Alerts onto Insights", do: `(() => {
        const bar = document.querySelector("[data-block='alerts'] > [data-drag-bar]"), to = document.querySelector("[data-block='insights']"), dt = new DataTransfer();
        const r = to.getBoundingClientRect(), x = document.documentElement.dir === "rtl" ? r.right - 5 : r.left + 5;
        const fire = (el, type) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: r.top + 5 }));
        fire(bar, "dragstart"); fire(to, "dragover"); fire(to, "drop"); fire(bar, "dragend"); return true; })()`,
      expect: `${order} === "stats,charts,alerts,insights,ai,broadcast" || ${order}` },
    { label: "drag the charts to the other side", do: `(() => {
        const bar = document.querySelector("[data-block='charts'] > [data-drag-bar]"), to = document.querySelector("[data-block='broadcast']"), dt = new DataTransfer();
        const r = to.getBoundingClientRect();
        const fire = (el, type) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.bottom - 5 }));
        fire(bar, "dragstart"); fire(to, "dragover"); fire(to, "dragover"); fire(to, "drop"); fire(bar, "dragend"); return true; })()`,
      expect: `${order} === "stats,alerts,insights,ai,broadcast,charts" || ${order}` },
    { label: "kept after reload; dashboard.html not affected; hidden chart leaves no hole", go: "views/dashboard.html", wait: ready,
      do: `(document.querySelector("[data-widget-toggle='status']").click(), ${tick})`,
      expect: `(() => {
        if (${order} !== "stats,alerts,insights,ai,broadcast,charts") return ${order};
        if (localStorage.getItem("los.dashBlocks.maker")) return "dashboard.html layout changed";
        if (innerWidth >= 1200 && ${rect("[data-widget='product']")}.height < ${rect("[data-widget='task']")}.height * 1.5) return "hole after hiding a chart";
        return ${fits}; })()` },
    { label: "clean up", do: clear, expect: "true" },
    { label: "main dashboard: Home icon and breadcrumb open it", go: "views/inbox.html",
      expect: `(() => {
        if (document.querySelector("a[href*='dashboard-01']")) return "link to dashboard-01";
        if (document.querySelector(".app-header__quick .los-icon[data-icon='dashboard']")) return "square dashboard icon still shown";
        return !!document.querySelector(".breadcrumb a[href='dashboard.html']") && !!document.querySelector(".header-icon-btn[href$='dashboard.html']") || "link missing"; })()` },
    { label: "Module list opens it", go: "views/dashboard-configuration.html",
      do: `(() => { const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === "cfg")); s.value = "los"; s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`,
      wait: `location.pathname.endsWith("/dashboard.html")`, expect: `location.pathname.endsWith("/dashboard.html") || location.pathname` }
  ]
};
