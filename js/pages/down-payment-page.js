/* =============================================================================
 * PAGE — Down Payment (views/down-payment.html?app=…)
 * BRD §17.2.2 Deposit Payment Status, §15.6.3 Total Deposit / Deposit Paid To
 * SF-119, SF-122 · OQ-120
 * -----------------------------------------------------------------------------
 * The deposit amount and who it is paid to come from Loan Details (read-only).
 * Payment Status Pending / Received (Not Applicable only without a deposit);
 * Received needs the receipt date and number, and a dealer receipt (mock
 * upload: the file name is kept) when the deposit is paid to the dealer.
 * Offer Details shows the status; the offer cannot be accepted until it is
 * Received. Editable until the application leaves Offering.
 * Data: LOS_APP.offer(v).deposit → LOS_OFFER.store.
 * Replace with GET / PUT /api/applications/{appNo}/down-payment and the
 * document service for the receipt.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, O = window.LOS_OFFER, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };
  var DASH = "—";

  var v, rec, dep, flow, editable = false;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function $f(name) { return $("#dp_" + name); }
  function alertHtml(tone, icon, html) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body">' + html + "</div></div>";
  }

  /* -------------------------------------------------------------- Fields */
  var FROM_LOAN = [
    { name: "amount", key: "ln.deposit", type: "ro", compute: function () { return money(dep.amount); } },
    { name: "paidTo", key: "ln.depositToLabel", type: "ro", compute: function () { return dep.paidTo ? t("ln.depositTo." + dep.paidTo) : DASH; } },
    { name: "finance", key: "ln.excl", type: "ro", compute: function () { return money(A.terms(v).amount); } }
  ];
  var PAYMENT = [
    { name: "status", key: "dp.status", type: "select", req: true, codes: O.PAY_STATUS, prefix: O.LABEL.PAY },
    { name: "receiptDate", key: "dp.receiptDate", type: "date", req: true, past: true, group: "receipt" },
    { name: "receiptNo", key: "dp.receiptNo", type: "text", req: true, max: 30, group: "receipt" },
    { name: "remarks", key: "dp.remarks", type: "text", max: 200 }
  ];

  function fileField() {
    return '<div class="col-sm-6 col-xl-3" data-field="receiptFile" data-dp-dealer hidden><div class="los-field">' +
      '<label class="los-field__label" for="dp_receiptFile"><span data-i18n="dp.receiptFile">' + esc(t("dp.receiptFile")) + '</span><span class="los-field__req">*</span></label>' +
      '<input class="los-field__control" type="file" id="dp_receiptFile" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">' +
      '<div class="los-field__meta"><span class="los-field__helper" id="dpFileInfo"></span><span class="los-field__error"></span></div></div></div>';
  }

  function render() {
    $("#dpLoanFields").html(FROM_LOAN.map(function (f) { return RE.fieldHtml(f, "dp"); }).join(""));
    $("#dpPayFields").html(PAYMENT.map(function (f) { return RE.fieldHtml(f, "dp"); }).join("") + fileField());
    PAYMENT.forEach(function (f) { if (f.group) $f(f.name).closest("[data-field]").attr("data-dp-receipt", ""); });
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#dpPageForm"));
  }

  /* ---------------------------------------------------------------- Sync */
  function read() {
    return Object.assign({}, rec.deposit, {
      status: String($f("status").val() || ""), receiptDate: String($f("receiptDate").val() || ""),
      receiptNo: String($f("receiptNo").val() || "").trim(), remarks: String($f("remarks").val() || "").trim()
    });
  }
  function fill(d) {
    $f("status").val(dep.amount > 0 ? d.status || "pending" : "na");
    $f("receiptDate").val(d.receiptDate || "");
    $f("receiptNo").val(d.receiptNo || "");
    $f("remarks").val(d.remarks || "");
  }
  function sync() {
    var x = read(), none = dep.amount <= 0, received = x.status === "received";
    FROM_LOAN.forEach(function (f) { $f(f.name).val(f.compute()); });
    $("[data-dp-receipt]").prop("hidden", !received);
    $("[data-dp-dealer]").prop("hidden", !(received && dep.paidTo === "dealer"));
    $("#dpFileInfo").text(rec.deposit.receiptFile ? t("dp.fileSaved").replace("{file}", rec.deposit.receiptFile) : "");
    // Not Applicable only without a deposit; with none, nothing to capture
    $f("status").find('option[value="na"]').prop("disabled", !none);
    $("#dpPayFields").find("select, input").prop("disabled", !editable || none);
    $f("status").prop("disabled", !editable || none);
    var st = O.depositStatus(Object.assign({ amount: dep.amount }, x));
    $("[data-dp-total=amount]").text(money(dep.amount));
    $("[data-dp-total=status]").text(t(O.LABEL.PAY + st)).attr("data-dp-status", st);
    $("#dpNote").html(none ? alertHtml("info", "info", '<span data-i18n="dp.noDeposit">' + esc(t("dp.noDeposit")) + "</span>") : "");
  }

  /* ----------------------------------------------------------------- Save */
  function check() {
    var x = Object.assign(read(), { amount: dep.amount, paidTo: dep.paidTo }), e = O.checkDeposit(x, today()), first = null;
    ["status", "receiptDate", "receiptNo", "receiptFile"].forEach(function (k) {
      LOS.fieldError($f(k), e[k] || "");
      if (e[k] && !first) first = k;
    });
    if (first && LOS.formSections) LOS.formSections.reveal($("#dpPageForm"));
    return !first;
  }
  function save(opts) {
    opts = opts || {};
    if (!editable) { LOS.toast({ type: "info", title: t("dp.title"), message: t("dp.readOnly") }); return false; }
    if (!opts.draft) {
      if (!check()) {
        if (!opts.quiet || opts.complete) LOS.toast({ type: "error", title: t("dp.title"), message: t("pd.fixErrors") });
        return false;
      }
      if (opts.complete && O.depositStatus(Object.assign({ amount: dep.amount }, read())) === "pending") {
        LOS.toast({ type: "error", title: t("dp.title"), message: t("off.err.depositPending") });
        return false;
      }
    }
    var x = read();
    if (dep.amount <= 0) x.status = "na";
    if (x.status !== "received") { x.receiptDate = ""; x.receiptNo = ""; }
    rec.deposit = x;
    rec = O.store.save(v.appId, rec);
    if (flow) flow.clean();
    sync();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("dp.title"), message: t("dp.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#dpPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#dpAlerts").html(alertHtml("danger", "error", '<strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a>"));
      return;
    }
    A.remember(v.appId);
    $("#dpBack").attr("href", "offer-details.html?app=" + encodeURIComponent(v.appId));
    $("#dpLoanLink").attr("href", "loan-details.html?app=" + encodeURIComponent(v.appId));
    rec = A.offer(v);
    dep = A.depositOf(v);
    editable = v.open && v.stageIndex <= 3;

    render();
    fill(rec.deposit);
    sync();
    if (!editable) $("#dpAlerts").html(alertHtml("info", "info", '<span data-i18n="dp.readOnly">' + esc(t("dp.readOnly")) + "</span>"));

    $("#dpPageForm").on("input change", ".los-field__control", function () {
      if ($(this).closest(".los-field").hasClass("los-field--error") && String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      sync();
    });
    // Mock upload: only the file name is kept
    $("#dpPageForm").on("change", "#dp_receiptFile", function () {
      var f = this.files && this.files[0];
      if (!f) return;
      rec.deposit.receiptFile = f.name;
      LOS.fieldError($f("receiptFile"), "");
      sync();
    });

    flow = LOS.sectionFlow({
      section: "offering.downPayment", top: $("#dpSaveTop"), bottom: $("#dpSave"), complete: true,
      save: save, state: function () { return Object.assign(read(), { receiptFile: rec.deposit.receiptFile }); }
    });
    $("#dpPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var cur = $f("status").val();
      $f("status").html(RE.optionsHtml(PAYMENT[0])).val(cur);
      if (flow) flow.render();
      sync();
    });
  });

})(window.jQuery, window);
