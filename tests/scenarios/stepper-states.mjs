/* Application Overview stage track: the shared segmented bar with a status line under each
 * stage name (P§35, P§45, P§146, bar since P§161).
 * Done = green with finish date and time taken, current = amber (filled to its stage %) with time used vs TAT,
 * a later stage that sent the application back = red with "Return", later = Not Started.
 * 11201 is at Offering (3 done); 11238 at Pre-Disbursement, sent back from Disbursement;
 * 11273 declined at Credit Assessment. Run: node tests/screens.mjs tests/scenarios/stepper-states.mjs */
const track = (appId) => `(() => {
  const t = (k) => LOS.I18n.t(k), v = LOS_APP.get("${appId}");
  const st = [...document.querySelectorAll("#ovTrack.los-app-pipeline > .los-app-pipeline__step")];
  if (st.length !== 6) return "steps " + st.length;
  const meta = (i) => st[i].querySelector(".los-app-pipeline__meta").textContent.trim();
  const l = document.getElementById("ovTrack");
  if (!l.classList.contains("los-app-pipeline--bar")) return "not a bar";
  // Segment colour (::before); the current one is a gradient filled to the stage %
  const bg = (el) => { const c = getComputedStyle(el, "::before"); return c.backgroundImage !== "none" ? c.backgroundImage : c.backgroundColor; };
  for (const [i, r] of v.timeline.rows.entries()) {
    const s = st[i];
    if (r.status === "completed") {
      if (!s.classList.contains("is-complete") || !/^\\d{2}-\\d{2}-\\d{4} · \\S/.test(meta(i))) return "done " + i + ": " + meta(i);
      if (bg(s) !== "rgb(22, 163, 74)") return "done colour " + bg(s);
    } else if (r.status === "inProgress") {
      if (!s.classList.contains("is-active") || s.getAttribute("aria-current") !== "step") return "current " + i;
      if (!/gradient/.test(bg(s)) || !bg(s).includes("rgb(180, 83, 9)")) return "current colour " + bg(s);
      const p = Math.round(Math.min(1, v.lead.stageProgress || 0) * 100);
      if (s.style.getPropertyValue("--los-seg-pct").trim() !== String(p)) return "current fill " + s.style.getPropertyValue("--los-seg-pct");
      if (!meta(i) || /[{}]/.test(meta(i))) return "current meta " + meta(i);
    } else if (r.status === "declined") {
      if (!s.classList.contains("is-stopped") || meta(i) !== t("appStatus.declined")) return "declined " + i + ": " + meta(i);
      if (bg(s) !== "rgb(185, 28, 28)") return "declined colour " + bg(s);
    } else if (r.status === "return") {
      if (!s.classList.contains("is-stopped") || !meta(i).endsWith(t("appStatus.return"))) return "returned " + i + ": " + meta(i);
      if (bg(s) !== "rgb(185, 28, 28)") return "returned colour " + bg(s);
    } else if (meta(i) !== t("appStatus.notStarted")) return "pending " + i + ": " + meta(i);
  }
  if (document.querySelector("#ovTrack .los-stepper__step")) return "old stepper markup";
  // Tracker stage names are plain text (the stage opens from Open Application)
  if (document.querySelector("#ovTracker th a")) return "tracker stage is a link";
  // The bar fits its row at every width (no sideways scroll); names + status lines on wide screens
  if (l.scrollWidth > l.clientWidth + 1) return "bar scrolls";
  const m = st[0].querySelector(".los-app-pipeline__meta").getBoundingClientRect().width;
  if (innerWidth >= 576 ? m < 2 : m > 1) return "status line " + (innerWidth >= 576 ? "hidden" : "shown on phone");
  return true; })()`;
export default {
  name: "Overview stage track – segmented bar",
  steps: [
    { label: "overview 11201 (Offering)", go: "views/app-overview.html?app=11201", expect: track("11201") },
    { label: "overview 11238 (sent back from Disbursement)", go: "views/app-overview.html?app=11238", expect: track("11238") },
    { label: "overview 11273 (declined)", go: "views/app-overview.html?app=11273", expect: track("11273") }
  ]
};
