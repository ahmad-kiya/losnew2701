/* Login brand panel: network map drawn and animated (desktop), legend and copyright in the foot,
 * panel hidden on phones / tablets, no dark-mode switch on the page.
 * Login is reached from another page (it does not load user preferences), as in login-dashboard.mjs.
 * Run: node tests/screens.mjs tests/scenarios/login-map.mjs */
export default {
  name: "Login network map",
  steps: [
    { label: "open login", go: "views/inbox.html", do: `(location.href = "login.html", true)` },
    { label: "login ready", wait: `!!document.getElementById("loginSubmit") && !!document.querySelector("#loginDemoList li")`, expect: "true" },
    { label: "no theme switch", expect: `!document.getElementById("themeSwitch") || "theme switch still on the login page"` },
    { label: "map drawn or panel hidden",
      wait: `(() => { const c = document.getElementById("loginMap"); if (innerWidth < 992) return true;
        if (!c || !c.width) return false; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; return n > 1000; })()`,
      expect: `(() => { const b = document.querySelector(".login-brand"), c = document.getElementById("loginMap");
        if (innerWidth < 992) return getComputedStyle(b).display === "none" || "brand panel shown below 992px";
        const r = c.getBoundingClientRect(), p = b.getBoundingClientRect();
        if (r.height < 200) return "map only " + Math.round(r.height) + "px tall";
        if (r.left < p.left - 1 || r.right > p.right + 1) return "map outside the panel";
        const f = document.querySelector(".login-brand__foot").getBoundingClientRect();
        if (r.bottom > f.top) return "map overlaps the foot";
        if (p.height > Math.max(innerHeight, document.querySelector(".login-main").scrollHeight) + 1) return "brand panel taller than needed";
        return document.querySelectorAll(".login-brand__legend li").length === 2 || "legend missing"; })()` },
    { label: "map animates",
      do: `(window.__m = document.getElementById("loginMap").toDataURL(), true)`,
      wait: `innerWidth < 992 || matchMedia("(prefers-reduced-motion: reduce)").matches || document.getElementById("loginMap").toDataURL() !== window.__m`,
      expect: "true" }
  ]
};
