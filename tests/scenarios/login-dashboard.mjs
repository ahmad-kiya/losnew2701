/* Login opens the main dashboard (views/dashboard.html).
 * Login is reached from another page: it does not load user preferences, so the generic "go" check would fail.
 * Run: node tests/screens.mjs tests/scenarios/login-dashboard.mjs */
export default {
  name: "Login opens the main dashboard",
  steps: [
    { label: "open login", go: "views/inbox.html", do: `(location.href = "login.html", true)` },
    { label: "login ready", wait: `!!document.getElementById("loginSubmit") && !!document.querySelector("#loginDemoList li")`, expect: "true" },
    { label: "sign in", do: `(jQuery("#loginId").val("maker").trigger("input"), jQuery("#loginPassword").val("Maker@123").trigger("input"), document.getElementById("loginSubmit").click(), true)` },
    { label: "dashboard shown", wait: `location.pathname.endsWith("/dashboard.html") && !!document.querySelector("#chartRegion canvas")`,
      expect: `location.pathname.endsWith("/dashboard.html") || location.pathname` }
  ]
};
