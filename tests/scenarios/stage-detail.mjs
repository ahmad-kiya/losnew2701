/* Basic Details: Progress opens the segmented bar (one thin segment per stage, the current one
 * filled to its stage %) with the stage detail card under it (data-los-stage-detail). Current
 * stage chosen first; choosing another segment (click or arrow key) shows its card; phones hide
 * the segment names, show "Stage · Stage n of 6" under the bar and stack the card. PROGRESS (stage detail).
 * Run: node tests/screens.mjs tests/scenarios/stage-detail.mjs [--quick | --devices] */
const open = `(document.querySelector(".los-app-summary__toggle").click(), await new Promise((r) => setTimeout(r, 600)), true)`;
const card = (idx, kind) => `(() => {
  const t = (k) => LOS.I18n.t(k), st = [...document.querySelectorAll(".los-app-pipeline > .los-app-pipeline__step")];
  const p = document.querySelector(".los-stage-detail");
  if (!p || !p.offsetHeight) return "no card";
  if (document.querySelector("[data-los-current-stage]")) return "old footer line still shown";
  const sel = st.filter((s) => s.getAttribute("aria-selected") === "true");
  if (sel.length !== 1 || st.indexOf(sel[0]) !== ${idx} || !sel[0].classList.contains("is-selected")) return "selected " + st.indexOf(sel[0]);
  if (p.getAttribute("aria-labelledby") !== sel[0].querySelector(".los-app-pipeline__label").id) return "labelledby";
  const s = LOS_APPLICATION.stages[${idx}];
  if (p.querySelector(".los-stage-detail__name").textContent !== t(s.key)) return "name";
  if (p.querySelector(".los-stage-detail__eyebrow").textContent !== t("${kind}")) return "eyebrow " + p.querySelector(".los-stage-detail__eyebrow").textContent;
  const acts = p.querySelectorAll(".los-stage-detail__acts > li");
  if (acts.length !== s.detail.acts.length) return "acts " + acts.length;
  if (!p.textContent.includes(s.detail.owner)) return "owner";
  if (!p.querySelector(".los-stage-detail__donut strong").textContent.startsWith(s.detail.pct + "%")) return "pct";
  if (s.detail.dateKind && !p.querySelector(".los-stage-detail__date").textContent.includes(s.detail.date)) return "date";
  const r = p.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) return "card off screen";
  return true; })()`;

export default {
  name: "Basic Details – segmented bar + stage detail",
  steps: [
    { label: "current stage first", go: "views/basic-info.html?app=11238", do: open, expect: card(4, "app.sd.current") },
    { label: "day n of n and the due date on the current stage",
      expect: `(() => { const d = LOS_APPLICATION.stages[4].detail, x = document.querySelector(".los-stage-detail").textContent;
        return x.includes(LOS.I18n.t("app.sd.dayOf").replace("{n}", d.day).replace("{total}", d.days)) && x.includes(LOS.I18n.t("app.sd.dueBy")) || "timing"; })()` },
    { label: "segmented bar: labels on wide screens, caption on phones, current segment filled to its %",
      expect: `(() => { const l = document.querySelector(".los-app-pipeline"); if (!l.classList.contains("los-app-pipeline--bar")) return "not a bar";
        const a = l.querySelector(".is-active"), pct = LOS_APPLICATION.stages[4].detail.pct;
        if (a.style.getPropertyValue("--los-seg-pct").trim() !== String(pct)) return "fill " + a.style.getPropertyValue("--los-seg-pct");
        const seg = getComputedStyle(a, "::before"); if (parseFloat(seg.height) > 10 || !/gradient/.test(seg.backgroundImage)) return "segment " + seg.height;
        const lab = a.querySelector(".los-app-pipeline__label"), cap = document.querySelector(".los-stage-cap");
        if (innerWidth >= 576) return lab.offsetWidth > 0 && !cap.offsetHeight || "wide: labels / caption";
        if (lab.getBoundingClientRect().width > 1) return "phone: labels shown";
        return cap.offsetHeight > 0 && cap.textContent.includes(LOS.I18n.t(LOS_APPLICATION.stages[4].key)) &&
          cap.textContent.includes(LOS.I18n.t("app.stageOf").replace("{n}", 5).replace("{total}", 6)) || "phone caption: " + cap.textContent; })()` },
    { label: "click a completed stage", do: `(document.querySelectorAll(".los-app-pipeline__step")[1].click(), true)`, expect: `(() => { const c = ${card(1, "app.sd.completed")}; if (c !== true) return c;
        const cap = document.querySelector(".los-stage-cap"); return innerWidth >= 576 || cap.textContent.includes(LOS.I18n.t(LOS_APPLICATION.stages[1].key)) || "caption not updated"; })()` },
    { label: "returned later stage", do: `(document.querySelectorAll(".los-app-pipeline__step")[5].click(), true)`, expect: card(5, "app.sd.returned") },
    { label: "arrow key moves to the previous stage",
      do: `(() => { const s = document.querySelectorAll(".los-app-pipeline__step")[5]; s.focus({ preventScroll: true });
        s.dispatchEvent(new KeyboardEvent("keydown", { key: document.dir === "rtl" ? "ArrowRight" : "ArrowLeft", bubbles: true })); return true; })()`,
      expect: card(4, "app.sd.current") },
    { label: "upcoming stage on an earlier application", go: "views/basic-info.html?app=11264", do: `(${open}, document.querySelectorAll(".los-app-pipeline__step")[4].click(), true)`,
      expect: card(4, "app.sd.upcoming") },
    { label: "phone: one column (stage, steps, ring + date)",
      expect: `(() => { if (innerWidth >= 576) return true;
        const p = document.querySelector(".los-stage-detail"), h = p.querySelector(".los-stage-detail__head").getBoundingClientRect(),
          a = p.querySelector(".los-stage-detail__acts").getBoundingClientRect(), e = p.querySelector(".los-stage-detail__end").getBoundingClientRect();
        return h.bottom <= a.top + 1 && a.bottom <= e.top + 1 || "order"; })()` },
    { label: "card open: layout checks (--devices)",
      expect: `(() => { if (!window.__layout) return true; const p = window.__layout(innerWidth); return !p.length || p.join("; "); })()` }
  ]
};
