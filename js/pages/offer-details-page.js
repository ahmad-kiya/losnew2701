/* =============================================================================
 * PAGE — Offer Details (views/offer-details.html?app=…)
 * BRD §17.2.2 · SF-117 (screen), SF-118 (Appeal), SF-120 (customer / account),
 * SF-122 (flow) · OQ-118…123
 * -----------------------------------------------------------------------------
 * The approved offer (read-only, LOS_APP.terms() + LOS_OFFER.figures), the
 * customer's decision (Accepted / Declined / Appeal, date, comments), the
 * deposit / charges / insurance payment statuses read from their screens, and
 * Create Customer / Account through a mock core banking adapter with an
 * Interfacing Status view. The Offering stage (app-stage-page.js) submits from
 * this record: Accepted → next stage, Declined → Rejected, Appeal → back to
 * Credit Assessment.
 * Editable while the application is at Offering; the decision is locked once
 * the account is created.
 * Data: LOS_APP.offer(v) → LOS_OFFER.store (offer part).
 * Replace with GET / PUT /api/applications/{appNo}/offer and
 * POST /api/applications/{appNo}/core-accounts.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, O = window.LOS_OFFER, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };
  var DASH = "—";

  var v, rec, tm, fig, flow, editable = false;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function $f(name) { return $("#of_" + name); }
  function link(href, key) { return '<a href="' + href + "?app=" + encodeURIComponent(v.appId) + '" data-i18n="' + key + '">' + esc(t(key)) + "</a>"; }
  function alertHtml(tone, icon, html) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body">' + html + "</div></div>";
  }

  /* -------------------------------------------------------------- Fields */
  var OFFER = [
    { name: "product", key: "lead.product", type: "ro", compute: function () { return v.productName; } },
    { name: "subProduct", key: "lead.subProduct", type: "ro", compute: function () { return v.subProductName; } },
    { name: "amount", key: "off.amount", type: "ro", compute: function () { return money(tm.amount); } },
    { name: "rate", key: "off.rate", type: "ro", compute: function () { return Number(tm.rate).toFixed(2) + "%"; } },
    { name: "tenure", key: "off.tenure", type: "ro", compute: function () { return String(tm.tenure); } },
    { name: "emi", key: "st.off.emi", type: "ro", compute: function () { return money(tm.emi) + " · " + t("ln.freq." + (tm.freq || "monthly")); } },
    { name: "interest", key: "off.interest", type: "ro", help: "off.interestHelp", compute: function () { return money(fig.interest); } },
    { name: "exposure", key: "off.exposure", type: "ro", help: "off.exposureHelp", compute: function () { return money(fig.exposure); } },
    { name: "offerDate", key: "st.off.offerDate", type: "ro", compute: function () { var s = v.timeline.rows[3].start; return s ? A.fmt.date(s) : DASH; } },
    { name: "validUntil", key: "st.off.validUntil", type: "ro", compute: function () { var s = v.timeline.rows[3].start; return s ? A.fmt.date(addDays(s, 30)) : DASH; } }
  ];
  var DECISION = [
    { name: "decision", key: "off.decision", type: "select", req: true, codes: O.STATUS, prefix: O.LABEL.STATUS, col: "col-sm-6 col-xl-4" },
    { name: "date", key: "off.date", type: "date", req: true, past: true, col: "col-sm-6 col-xl-4" }
  ];
  var ACCOUNT = [
    { name: "cif", key: "off.cif", type: "ro", compute: function () { return rec.offer.cif ? rec.offer.cif + (rec.offer.cifExisting ? " · " + t("off.cifExisting") : "") : DASH; } },
    { name: "account", key: "st.db.loanAccount", type: "ro", compute: function () { return rec.offer.account || DASH; } },
    { name: "createdOn", key: "off.createdOn", type: "ro", compute: function () { return rec.offer.createdOn ? A.fmt.dateTime(new Date(rec.offer.createdOn)) : DASH; } }
  ];
  var PAY = [
    { name: "deposit", key: "off.payDeposit", href: "down-payment.html", linkKey: "off.openDeposit" },
    { name: "charges", key: "off.payCharges", href: "charges.html", linkKey: "st.off.openCharges" },
    { name: "insurance", key: "off.payInsurance", href: "insurance-details.html", linkKey: "ins.openInsurance" }
  ];

  function comments() {
    return '<div class="col-12" data-field="comments"><div class="los-field">' +
      '<label class="los-field__label" for="of_comments"><span data-i18n="off.comments">' + esc(t("off.comments")) + '</span><span class="los-field__req" id="ofCommentsReq" hidden>*</span></label>' +
      '<textarea class="los-field__control" id="of_comments" name="comments" rows="2" maxlength="500"></textarea>' +
      '<div class="los-field__meta"><span class="los-field__helper" data-i18n="off.commentsHelp">' + esc(t("off.commentsHelp")) + "</span>" +
      '<span class="los-field__error"></span></div></div></div>';
  }
  function payField(p) {
    return '<div class="col-sm-6 col-xl-4" data-field="' + p.name + '"><div class="los-field">' +
      '<label class="los-field__label" for="of_pay_' + p.name + '"><span data-i18n="' + p.key + '">' + esc(t(p.key)) + "</span></label>" +
      '<input class="los-field__control" id="of_pay_' + p.name + '" readonly tabindex="-1">' +
      '<div class="los-field__meta"><span class="los-field__helper">' + link(p.href, p.linkKey) + "</span></div></div></div>";
  }

  function render() {
    $("#ofOfferFields").html(OFFER.map(function (f) { return RE.fieldHtml(f, "of"); }).join(""));
    $("#ofDecFields").html(DECISION.map(function (f) { return RE.fieldHtml(f, "of"); }).join("") + comments());
    $("#ofPayFields").html(PAY.map(payField).join(""));
    $("#ofAccFields").html(ACCOUNT.map(function (f) { return RE.fieldHtml(f, "of"); }).join(""));
  }

  /* ---------------------------------------------------------------- Sync */
  function read() {
    return Object.assign({}, rec.offer, {
      decision: String($f("decision").val() || ""), date: String($f("date").val() || ""), comments: String($f("comments").val() || "").trim()
    });
  }
  function fill(o) {
    $f("decision").val(o.decision || "");
    $f("date").val(o.date || "");
    $f("comments").val(o.comments || "");
  }
  function pays() { return A.offerPayments(v, rec); }

  function sync() {
    var x = read(), p = pays(), issues = O.acceptIssues(p);
    tm = A.terms(v);
    fig = O.figures(tm);
    OFFER.concat(ACCOUNT).forEach(function (f) { $f(f.name).val(f.compute(x)); });
    PAY.forEach(function (f) { $("#of_pay_" + f.name).val(t(O.LABEL.PAY + p[f.name])).attr("data-of-pay", p[f.name]); });
    $("#ofCommentsReq").prop("hidden", !(x.decision === "declined" || x.decision === "appeal"));

    // What Submit at the Offering stage will do with this decision
    $("#ofDecNote").text(x.decision ? t("off.next." + x.decision) : "");

    // Payments still pending, each with its screen
    var html = "";
    if (x.decision === "accepted" && issues.length) {
      html = alertHtml("warning", "warning", "<span>" + esc(issues.map(t).join(" ")) + "</span>");
    }
    $("#ofIssues").html(html);

    // Create Customer / Account: accepted and nothing pending (BRD §17.2.2)
    var can = editable && O.canCreate(x, p) && rec.offer.decision === "accepted";
    $("#ofCreateBtn").prop("disabled", !can).prop("hidden", !!rec.offer.account);
    $("#ofIfBtn").prop("disabled", !rec.offer.interfaces || !rec.offer.interfaces.length);
    var hint = rec.offer.account ? "off.hint.created" : rec.offer.decision !== "accepted" ? "off.hint.accept"
      : issues.length ? "off.hint.payments" : editable ? "off.hint.ready" : "";
    $("#ofAccHint").attr("data-i18n", hint || null).text(hint ? t(hint) : "");

    // The decision cannot change once the account exists
    var lock = !editable || !!rec.offer.account;
    $("#ofDecFields").find("select, input, textarea").prop("disabled", lock);
  }

  /* --------------------------------------------------------------- Actions */
  function check() {
    var e = O.check(read(), today()), first = null;
    ["decision", "date", "comments"].forEach(function (k) {
      LOS.fieldError($f(k), e[k] || "");
      if (e[k] && !first) first = k;
    });
    if (first && LOS.formSections) LOS.formSections.reveal($("#ofPageForm"));
    return !first;
  }

  // opts.draft: as entered · opts.complete: also the stage rule (payments, account)
  function save(opts) {
    opts = opts || {};
    if (!editable) { LOS.toast({ type: "info", title: t("app.nav.offerDetails"), message: t("off.readOnly") }); return false; }
    if (!opts.draft) {
      if (!check()) {
        if (!opts.quiet || opts.complete) LOS.toast({ type: "error", title: t("app.nav.offerDetails"), message: t("pd.fixErrors") });
        return false;
      }
      if (opts.complete) {
        var issue = O.submitIssue(read(), pays());
        if (issue) { LOS.toast({ type: "error", title: t("app.nav.offerDetails"), message: t(issue) }); return false; }
      }
    }
    rec.offer = read();
    rec = O.store.save(v.appId, rec);
    if (flow) flow.clean();
    sync();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.offerDetails"), message: t("off.saved") });
    return true;
  }

  function createAccount() {
    var x = read();
    if (!O.canCreate(x, pays())) return;
    var cif = v.cif ? v.cif.cif : "";
    rec.offer = O.create(x, { appId: v.appId, year: new Date().getFullYear(), cif: cif });
    rec = O.store.save(v.appId, rec);
    if (flow) flow.clean();
    sync();
    LOS.toast({ type: "success", title: t("off.create"), message: t("off.createdMsg").replace("{cif}", rec.offer.cif).replace("{account}", rec.offer.account) });
  }

  function showInterfaces() {
    var rows = rec.offer.interfaces || [];
    $("#ofIfBody").html('<div class="los-table-wrap" data-collapsible="false"><table class="los-table los-table--compact">' +
      '<caption class="visually-hidden" data-i18n="off.interfacing">' + esc(t("off.interfacing")) + "</caption><thead><tr>" +
      ["off.if.col.interface", "off.if.col.request", "off.if.col.response", "off.if.col.at", "off.if.col.status"].map(function (k) {
        return '<th scope="col" data-i18n="' + k + '">' + esc(t(k)) + "</th>";
      }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr><td>" + esc(t(O.LABEL.IF + r.code)) + '</td><td><code dir="ltr">' + esc(r.request) + '</code></td><td><code dir="ltr">' + esc(r.response) + "</code></td><td>" +
          esc(A.fmt.dateTime(new Date(r.at))) + '</td><td><span class="los-status los-status--' + (r.status === "success" ? "success" : "danger") + '">' + esc(t(O.LABEL.IF_STATUS + r.status)) + "</span></td></tr>";
      }).join("") + "</tbody></table></div>");
    window.bootstrap.Modal.getOrCreateInstance("#ofIfModal").show();
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#ofPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#ofAlerts").html(alertHtml("danger", "error", '<strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a>"));
      return;
    }
    A.remember(v.appId);
    $("#ofBack").attr("href", "policy-exception.html?app=" + encodeURIComponent(v.appId));
    rec = A.offer(v);
    tm = A.terms(v);
    fig = O.figures(tm);
    editable = v.open && v.stageIndex === 3;

    render();
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#ofPageForm"));
    fill(rec.offer);
    if (editable && !rec.offer.date) $f("date").val(today());
    sync();

    // Before Offering the offer is not approved yet; after it, the decision is history
    if (!editable) {
      $("#ofAlerts").html(alertHtml("info", "info", '<span data-i18n="' + (v.stageIndex < 3 && v.open ? "off.notYet" : "off.readOnly") + '">' +
        esc(t(v.stageIndex < 3 && v.open ? "off.notYet" : "off.readOnly")) + "</span>"));
    }

    $("#ofPageForm").on("input change", ".los-field__control", function () {
      if ($(this).closest(".los-field").hasClass("los-field--error") && String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      sync();
    });
    $("#ofCreateBtn").on("click", createAccount);
    $("#ofIfBtn").on("click", showInterfaces);

    flow = LOS.sectionFlow({
      section: "offering.details", top: $("#ofSaveTop"), bottom: $("#ofSave"), complete: true,
      save: save, state: read
    });
    $("#ofPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var cur = $f("decision").val();
      $f("decision").html(RE.optionsHtml(DECISION[0])).val(cur);
      if (flow) flow.render();
      sync();
    });
  });

})(window.jQuery, window);
