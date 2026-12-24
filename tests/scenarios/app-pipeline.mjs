/* Application summary on the other application screens: Progress opens the same segmented
 * bar + stage detail card as Basic Details (done / current filled to its % / returned red /
 * later grey). Over-TAT and declined states; phones show the "Stage n of 6" caption and
 * the page never shifts sideways. PROGRESS §145, §159, §160.
 * Run: node tests/screens.mjs tests/scenarios/app-pipeline.mjs [--quick] */
const open = `(document.querySelector(".los-app-summary__toggle").click(), await new Promise((r) => setTimeout(r, 600)), true)`;
const bar = (appId, idx) => `(() => {
  const t = (k) => LOS.I18n.t(k), l = document.querySelector("ol.los-app-pipeline");
  if (!l || !l.classList.contains("los-app-pipeline--bar")) return "not a bar";
  const st = [...l.children];
  if (st.length !== 6) return "steps " + st.length;
  for (let i = 0; i < ${idx}; i++) if (!st[i].classList.contains("is-complete")) return "complete " + i;
  const a = st[${idx}];
  if (!a.classList.contains("is-active") || a.getAttribute("aria-current") !== "step") return "active";
  if (a.getAttribute("aria-selected") !== "true") return "current stage not chosen first";
  for (let i = ${idx} + 1; i < 6; i++) {
    const back = LOS_APP.get("${appId}").timeline.rows[i].status === "return";
    if (back !== st[i].classList.contains("is-stopped")) return "returned segment " + i;
  }
  const seg = getComputedStyle(a, "::before"); if (parseFloat(seg.height) > 10) return "segment height " + seg.height;
  const card = document.querySelector(".los-stage-detail");
  if (!card || !card.offsetHeight) return "no card";
  if (card.querySelector(".los-stage-detail__name").textContent !== t(LOS_APPLICATION.stages[${idx}].key)) return "card stage";
  if (document.querySelector("[data-los-current-stage]")) return "old footer line still shown";
  if (!document.querySelector(".los-app-summary__foot").textContent.includes(t("app.eta"))) return "eta";
  const cap = document.querySelector(".los-stage-cap");
  if (innerWidth < 576 && !cap.textContent.includes(t("app.stageOf").replace("{n}", ${idx} + 1).replace("{total}", 6))) return "phone caption: " + cap.textContent;
  return true; })()`;
const noShift = `(() => { const h = document.documentElement; return h.scrollLeft === 0 && h.scrollWidth <= h.clientWidth || "page shifted " + h.scrollLeft + " / " + h.scrollWidth; })()`;

// Phones: avatar + name, then App No. | Product | Req. Amount in one row (short labels) and the
// full-width Progress button under them (current stage, Stage n of 6, %, track bar). Wider: unchanged.
const phoneHead = `(() => {
  const t = (k) => LOS.I18n.t(k), q = (s) => document.querySelector(s), R = (el) => el.getBoundingClientRect();
  const facts = [...document.querySelectorAll(".los-app-summary__fact:not(.los-app-summary__fact--hero)")];
  const tg = q(".los-app-summary__toggle"), now = q(".los-app-summary__now"), track = q(".los-app-summary__track");
  if (innerWidth >= 576) return (!now.offsetWidth && !track.offsetWidth && !q(".los-app-summary__short").offsetWidth) || "phone parts shown on wide screens";
  if (new Set(facts.map((f) => Math.round(R(f).top))).size !== 1) return "facts not on one row";
  if (q(".los-app-summary__long").offsetWidth || q(".los-app-summary__short").textContent !== t("app.appNo.short")) return "short labels";
  const hero = R(q(".los-app-summary__fact--hero")), bar = R(q(".los-app-summary__bar"));
  if (!(hero.bottom <= R(facts[0]).top + 1 && R(facts[0]).bottom <= R(tg).top + 1)) return "order: name, facts, button";
  if (R(tg).width < bar.width - 40) return "button not full width " + R(tg).width;
  const a = LOS_APPLICATION.stages.findIndex((s) => s.state === "active");
  if (!now.textContent.includes(t(LOS_APPLICATION.stages[a].key)) || !now.textContent.includes(t("app.stageOf").replace("{n}", a + 1).replace("{total}", 6))) return "now: " + now.textContent;
  const w = R(track.firstElementChild).width / R(track).width * 100;
  return Math.abs(w - LOS_APPLICATION.pct) < 2 || "track " + w; })()`;

export default {
  name: "Application summary – segmented bar on other application screens",
  steps: [
    { label: "phone header: facts in one box row, Progress button with the current stage under them", go: "views/personal-info.html?app=11238", expect: phoneHead },
    { label: "personal info, pre-disbursement: 4 done, 1 current, returned Disbursement red", go: "views/personal-info.html?app=11238", do: open, expect: bar("11238", 4) },
    { label: "current segment filled to its stage %",
      expect: `(() => { const a = document.querySelector(".los-app-pipeline__step.is-active"), p = LOS_APPLICATION.stages[4].detail.pct;
        return a.style.getPropertyValue("--los-seg-pct").trim() === String(p) || "fill " + a.style.getPropertyValue("--los-seg-pct"); })()` },
    { label: "over TAT: day n of N in red on the card", go: "views/address-details.html?app=11264", do: open,
      expect: `(() => { const s = ${bar("11264", 2)}; if (s !== true) return s;
        return !!document.querySelector(".los-stage-detail .is-over") || "over"; })()` },
    { label: "over TAT: the page does not shift sideways (AR phones)", expect: noShift },
    { label: "declined: current segment red, card says Declined", go: "views/app-summary.html?app=11273", do: open,
      expect: `(() => { const a = document.querySelector(".los-app-pipeline__step.is-active");
        if (!a.classList.contains("is-stopped")) return "not red";
        const c = getComputedStyle(a, "::before"); if (c.backgroundImage !== "none" || c.backgroundColor !== "rgb(185, 28, 28)") return "declined colour " + c.backgroundImage + " " + c.backgroundColor;
        const e = document.querySelector(".los-stage-detail__eyebrow").textContent;
        return e === LOS.I18n.t("app.sd.declined") || "eyebrow " + e; })()` },
    { label: "stage screen: bar + card", go: "views/app-stage.html?app=11238", do: open, expect: bar("11238", 4) },
    { label: "stage screen: no sideways shift", expect: noShift }
  ]
};
