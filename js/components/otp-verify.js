/* =============================================================================
 * COMPONENT — OTP verification popup (SF-139)
 * -----------------------------------------------------------------------------
 *   LOS.otpDialog({ what, message, onVerified })  opens the popup; onVerified()
 *                                                 runs once, after the right code
 *
 * Rules (plain functions, no DOM: unit tested in tests/otp-rules.test.js):
 *   LOS.otp.start(now)                 new session: code, expiry, attempts left
 *   LOS.otp.check(session, code, now)  "ok" | "short" | "wrong" | "expired" | "locked"
 *                                      (a wrong code uses up one attempt)
 *   LOS.otp.resendIn(session, now)     seconds until Resend is allowed (0 = now)
 *   LOS.otp.maskPhone(cc, number)      "+91 ••••••5345"
 *
 * PROTOTYPE: no SMS is sent. Every session uses CONFIG.demoCode and the popup
 * says so. A real build replaces start() / check() with server calls.
 * ========================================================================== */
(function (window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};

  // Configurable (core defaults)
  var CONFIG = { length: 6, validMinutes: 5, attempts: 3, resendSeconds: 30, demoCode: "123456" };

  function start(now) {
    return { code: CONFIG.demoCode, sentAt: now, expiresAt: now + CONFIG.validMinutes * 6e4, left: CONFIG.attempts };
  }
  function check(session, code, now) {
    var c = String(code || "").replace(/\D/g, "");
    if (session.left <= 0) return "locked";
    if (now > session.expiresAt) return "expired";
    if (c.length !== CONFIG.length) return "short";
    if (c === session.code) return "ok";
    session.left -= 1;
    return session.left > 0 ? "wrong" : "locked";
  }
  function resendIn(session, now) {
    return Math.max(0, Math.ceil((session.sentAt + CONFIG.resendSeconds * 1e3 - now) / 1e3));
  }
  function maskPhone(cc, number) {
    var n = String(number || "");
    return [cc, n.slice(0, -4).replace(/./g, "\u2022") + n.slice(-4)].filter(Boolean).join(" ");
  }

  LOS.otp = { CONFIG: CONFIG, start: start, check: check, resendIn: resendIn, maskPhone: maskPhone };

  /* -------------------------------------------------------------- Popup */
  var $ = window.jQuery;
  if (!$) return;   // unit tests load the rules only

  var $modal = null, session = null, opts = null, timer = null, verified = false;
  function t(k) { return LOS.I18n.t(k); }
  function tf(k, v) { return t(k).replace(/\{(\w+)\}/g, function (m, x) { return v[x] !== undefined ? v[x] : m; }); }

  function build() {
    $modal = $(
      '<div class="modal fade" id="losOtpModal" tabindex="-1" aria-labelledby="losOtpTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-sm modal-dialog-centered"><div class="modal-content">' +
          '<form class="modal-body text-center p-4" novalidate>' +
            LOS.icon("verified_user", { size: "feature", tone: "primary", cls: "mb-2" }) +
            '<h2 class="modal-title mb-2" id="losOtpTitle"></h2>' +
            '<p class="small text-body-secondary mb-3" id="losOtpMsg"></p>' +
            '<div class="los-field text-start">' +
              '<label class="los-field__label" for="losOtpCode"><span id="losOtpLabel"></span><span class="los-field__req">*</span></label>' +
              '<input class="los-field__control los-otp__code" id="losOtpCode" type="text" inputmode="numeric" dir="ltr"' +
                ' autocomplete="one-time-code" aria-describedby="losOtpError" maxlength="' + CONFIG.length + '">' +
            "</div>" +
            '<p class="los-otp__error" id="losOtpError" role="alert"></p>' +
            '<p class="small text-body-secondary mb-3" id="losOtpDemo"></p>' +
            '<button type="button" class="los-btn los-btn--link los-btn--sm mb-3" id="losOtpResend"></button>' +
            '<div class="los-btn-group los-btn-group--center">' +
              '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-bs-dismiss="modal" id="losOtpCancel"></button>' +
              '<button type="submit" class="los-btn los-btn--primary los-btn--sm" id="losOtpSubmit"></button>' +
            "</div>" +
          "</form>" +
        "</div></div></div>").appendTo("body");

    $modal.find("form").on("submit", function (e) { e.preventDefault(); submit(); });
    $("#losOtpCode").on("input", function () {
      var clean = this.value.replace(/\D/g, "").slice(0, CONFIG.length);
      if (clean !== this.value) this.value = clean;
      if (session.left > 0) showError("");
    });
    $("#losOtpResend").on("click", function () {
      session = start(Date.now());
      $("#losOtpCode").val("").prop("disabled", false).trigger("focus");
      $("#losOtpSubmit").prop("disabled", false);
      showError("");
      tick();
      LOS.toast({ type: "info", title: opts.what, message: t("otp.resent") });
    });
    $modal.on("shown.bs.modal", function () { $("#losOtpCode").trigger("focus"); });
    $modal.on("hidden.bs.modal", function () {
      window.clearInterval(timer);
      // Run after the popup is gone, so the page can take the focus back
      if (verified && opts.onVerified) opts.onVerified();
    });
  }

  function showError(msg) {
    $("#losOtpError").text(msg);
    $("#losOtpCode").attr("aria-invalid", msg ? "true" : null).closest(".los-field").toggleClass("los-field--error", !!msg);
  }

  function tick() {
    var s = resendIn(session, Date.now());
    $("#losOtpResend").prop("disabled", s > 0).text(s > 0 ? tf("otp.resendIn", { s: s }) : t("otp.resend"));
  }

  function submit() {
    if (verified) return;
    var r = check(session, $("#losOtpCode").val(), Date.now());
    if (r === "ok") {
      verified = true;
      window.bootstrap.Modal.getOrCreateInstance($modal[0]).hide();
      return;
    }
    showError(tf("otp." + r, { n: r === "short" ? CONFIG.length : session.left }));
    if (r === "locked" || r === "expired") {
      // Only a new code helps now: allow Resend straight away
      session.sentAt = 0;
      $("#losOtpCode, #losOtpSubmit").prop("disabled", true);
      tick();
      $("#losOtpResend").trigger("focus");
    } else {
      $("#losOtpCode").trigger("focus").trigger("select");
    }
  }

  LOS.otpDialog = function (o) {
    if (!$modal) build();
    opts = o;
    verified = false;
    session = start(Date.now());
    $("#losOtpTitle").text(tf("otp.title", { what: o.what }));
    $("#losOtpMsg").text(o.message);
    $("#losOtpLabel").text(t("otp.code"));
    $("#losOtpDemo").text(tf("otp.demo", { code: CONFIG.demoCode }));
    $("#losOtpCancel").text(t("lead.cancel"));
    $("#losOtpSubmit").text(t("lcv.verify")).prop("disabled", false);
    $("#losOtpCode").val("").prop("disabled", false);
    showError("");
    window.clearInterval(timer);
    timer = window.setInterval(tick, 1000);
    tick();
    window.bootstrap.Modal.getOrCreateInstance($modal[0]).show();
  };
})(window);
