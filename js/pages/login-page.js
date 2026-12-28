/* =============================================================================
 * PAGE — LOGIN
 * -----------------------------------------------------------------------------
 * Front-end only demo login. Validates against SAMPLE_USERS below, stores the
 * signed-in user in sessionStorage ("los.session") and redirects to the
 * dashboard. Replace `authenticate()` with the real auth API call.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (key) { return LOS.I18n.t(key); };

  // Demo credentials (DO NOT ship to production). role → role.* locale keys;
  // the BRD roles (§7) match the User Master in js/pages/lead-data.js (SF-18).
  var SAMPLE_USERS = [
    { loginId: "admin",   password: "Admin@123",   name: "Tony Smith",   role: "administrator" },
    { loginId: "maker",   password: "Maker@123",   name: "Sara Ahmed",   role: "lendingOfficer" },
    { loginId: "checker", password: "Checker@123", name: "Meera Iyer", role: "tlManager" },
    { loginId: "credit",  password: "Credit@123",  name: "John Mathew",  role: "creditManager" }
  ];

  // Hub names on the brand panel's map (login.city.* keys; positions in js/components/network-map.js)
  var MAP_HUBS = ["calgary", "newJersey", "london", "dubai", "mumbai", "singapore", "sydney", "capeTown", "saoPaulo"];

  var SESSION_KEY = "los.session";
  var REDIRECT_TO = "dashboard.html";

  function authenticate(loginId, password) {
    var id = loginId.trim().toLowerCase();
    for (var i = 0; i < SAMPLE_USERS.length; i++) {
      var u = SAMPLE_USERS[i];
      if (u.loginId === id && u.password === password) return u;
    }
    return null;
  }

  function setFieldError($input, hasError) {
    $input.closest(".los-field").toggleClass("los-field--error", hasError);
    $input.attr("aria-invalid", hasError ? "true" : null);
  }

  function renderDemoList() {
    var esc = LOS.util.escapeHtml;
    $("#loginDemoList").html(SAMPLE_USERS.map(function (u) {
      return '<li><button type="button" class="login-demo__item" data-id="' + esc(u.loginId) + '">' +
        "<span><code>" + esc(u.loginId) + "</code> / <code>" + esc(u.password) + "</code></span>" +
        '<span class="login-demo__role" data-i18n="role.' + esc(u.role) + '">' + esc(t("role." + u.role)) + "</span></button></li>";
    }).join(""));
  }

  $(function () {
    var $form = $("#loginForm");
    var $id = $("#loginId");
    var $pwd = $("#loginPassword");
    var $error = $("#loginError");
    var $submit = $("#loginSubmit");

    // Password reset is not part of the prototype
    $("#loginReset").on("click", function (e) { e.preventDefault(); $("#loginResetNote").prop("hidden", false); });

    // Restore remembered login ID
    var remembered = LOS.Store.get("rememberId", "");
    if (remembered) {
      $id.val(remembered);
      $("#rememberMe").prop("checked", true);
      $pwd.trigger("focus");
    }

    renderDemoList();

    // Brand panel: network map with translated hub names (hidden with the panel below 992px)
    var map = document.getElementById("loginMap");
    if (map && LOS.networkMap) {
      var labels = {};
      MAP_HUBS.forEach(function (k) { labels[k] = t("login.city." + k); });
      LOS.networkMap(map, { labels: labels });
    }

    // Click a sample credential to fill the form
    $("#loginDemoList").on("click", ".login-demo__item", function () {
      var id = $(this).data("id");
      var user = SAMPLE_USERS.filter(function (u) { return u.loginId === id; })[0];
      $id.val(user.loginId);
      $pwd.val(user.password);
      setFieldError($id, false);
      setFieldError($pwd, false);
      $error.addClass("d-none");
      $submit.trigger("focus");
    });

    // Show / hide password
    $("#togglePassword").on("click", function () {
      var show = $pwd.attr("type") === "password";
      $pwd.attr("type", show ? "text" : "password");
      $(this).attr("aria-pressed", String(show))
        .attr("data-i18n-attr", show ? "title:login.hidePassword;aria-label:login.hidePassword"
                                     : "title:login.showPassword;aria-label:login.showPassword")
        .find(".los-icon").attr("data-icon", show ? "visibility_off" : "visibility");
      LOS.I18n.apply(this);
    });

    // Clear errors while typing
    $form.on("input", ".los-field__control", function () {
      if (this.value.trim()) setFieldError($(this), false);
      $error.addClass("d-none");
    });

    $form.on("submit", function (e) {
      e.preventDefault();
      var idVal = $id.val();
      var pwdVal = $pwd.val();

      setFieldError($id, !idVal.trim());
      setFieldError($pwd, !pwdVal);
      if (!idVal.trim()) { $id.trigger("focus"); return; }
      if (!pwdVal) { $pwd.trigger("focus"); return; }

      var user = authenticate(idVal, pwdVal);
      if (!user) {
        $error.removeClass("d-none");
        $pwd.val("").trigger("focus");
        return;
      }

      LOS.Store.set("rememberId", $("#rememberMe").is(":checked") ? user.loginId : "");
      try {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          loginId: user.loginId, name: user.name, role: user.role, at: new Date().toISOString()
        }));
      } catch (err) { /* private mode */ }

      $submit.prop("disabled", true)
        .html('<span class="los-spinner los-spinner--sm" aria-hidden="true"></span><span>' +
          LOS.util.escapeHtml(t("login.signingIn")) + "</span>");
      window.setTimeout(function () { window.location.href = REDIRECT_TO; }, 400);
    });
  });

})(window.jQuery, window);
