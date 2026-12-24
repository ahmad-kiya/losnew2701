/* Header: the Kiya.ai logo and the Home icon both open the main dashboard (views/dashboard.html);
 * no square Dashboard icon.
 * Run: node tests/screens.mjs tests/scenarios/header-home.mjs */
export default {
  name: "Header Home links",
  steps: [
    { label: "logo and Home icon open the dashboard", go: "views/inbox.html",
      expect: `(() => {
        if (!document.querySelector(".app-header__logo[href$='dashboard.html']")) return "logo link";
        if (!document.querySelector(".app-header__quick .header-icon-btn[href$='dashboard.html'] .los-icon[data-icon='home']")) return "home icon link";
        if (document.querySelector(".app-header__quick .los-icon[data-icon='dashboard']")) return "square dashboard icon";
        return true; })()` },
    // Phones: Home sits on the right, flush beside the Kiya AI button (not centred in the bar)
    { label: "phone: Home beside the AI button", go: "views/inbox.html",
      expect: `(() => {
        if (innerWidth >= 992) return true;
        const h = document.querySelector(".app-header__quick .header-icon-btn").getBoundingClientRect();
        const a = document.getElementById("globalSearchToggle").getBoundingClientRect();
        const gap = document.dir === "rtl" ? h.left - a.right : a.left - h.right;
        return (gap >= -1 && gap <= 4) || "home-to-AI gap " + gap.toFixed(1) + "px"; })()` },
    { label: "logo click lands on the dashboard", do: `(document.querySelector(".app-header__logo").click(), true)`,
      wait: `location.pathname.endsWith("/dashboard.html")`, expect: `location.pathname.endsWith("/dashboard.html") || location.pathname` }
  ]
};
