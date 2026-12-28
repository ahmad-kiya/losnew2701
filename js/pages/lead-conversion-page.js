/* =============================================================================
 * PAGE — Lead Conversion (views/lead-conversion.html) · SF-139, SF-140
 * -----------------------------------------------------------------------------
 *   lead-conversion.html?lead=ID   opened by Convert on Lead Creation and Lead List
 *
 * Verification (SF-139): Mobile Number and ID Number are confirmed by OTP
 * (js/components/otp-verify.js). A verified field is locked and the result is
 * stored on the lead at once (lead.verified). Dedupe Check and Submit need
 * both verified.
 * Dedupe Check (SF-141): searches LOS, LMS and core banking and is stored on the lead
 * (lead.dedupe). Changing mobile, email or ID makes it due again. Submit stays disabled
 * until the check is done. The check needs a verified mobile and ID number; its
 * button is always enabled and shows what is missing (LOS_LEAD.readyToCheck / readyToConvert).
 * Populate Selected fills the customer from a record, never over a verified field.
 * A blacklisted customer, another open lead or an application for the same product
 * category stops Submit.
 * Save stores the page without converting. Submit asks first, then creates the
 * application (allocated to the converting user, OQ-63) and opens the Inbox.
 * Converted, rejected or unknown leads: message, read-only, no actions.
 * Field rules: js/pages/lead-form.js. Data: js/pages/lead-data.js (LOS_LEAD).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS, LD = window.LOS_LEAD, LF = window.LOS_LEAD_FORM, RG = window.LOS_REGION, ID = window.LOS_ID;
  var t = function (k) { return LOS.I18n.t(k); };
  var tf = LF.tf;
  var esc = LOS.util.escapeHtml;

  // One-time message for the Inbox after a conversion (read by inbox-page.js)
  var FLASH_KEY = "los.inbox.flash";
  // Save needs only these; Submit needs every required field
  var SAVE_REQUIRED = "[name=firstName], [name=surname], [name=companyName]";
  // Fields each OTP confirms
  var VERIFY = { mobile: ["mobileCc", "mobile"], id: ["idType", "idNumber"] };

  var $form, F, lead = null, saved = {}, extra = {}, rows = [], selectedKey = null, detailsRow = null, table, expTable, expRows = [], leaveTo = "";

  function modal(id) { return window.bootstrap.Modal.getOrCreateInstance(document.getElementById(id)); }
  function fmtDate(iso) { return iso ? RG.fmt.date(iso) : ""; }
  function money(n) { return RG.fmt.money(n || 0); }
  function productName(code) { var p = LD.product(code); return p ? p.name : ""; }
  // "PAN (Permanent Account Number)" → "PAN"
  function idTypeShort(code) { return t("lead.idType." + code).replace(/\s*\(.*\)\s*$/, ""); }
  function factsHtml(list) {
    return list.filter(function (f) { return f[1]; }).map(function (f) {
      return '<div class="app-facts__item"><dt>' + esc(t(f[0])) + "</dt><dd>" + esc(String(f[1])) + "</dd></div>";
    }).join("");
  }
  function isOpen() { return !!lead && lead.status === "active"; }

  /* -------------------------------------------------------- Verification */
  // The lead as it stands on the page (verified values stored on the lead)
  function current() { return $.extend({}, lead, extra, F.collect()); }

  function renderVerify() {
    var done = LD.verification(current()), type = F.$n("idType").val();
    $("[data-cv-verify]").each(function () {
      var what = this.getAttribute("data-cv-verify"), $box = $(this);
      var empty = what === "mobile" ? !F.$n("mobile").val() : !type || !F.idNumber();
      var html = "";
      if (done[what]) {
        html = '<span class="los-status los-status--plain los-status--success" tabindex="-1">' + esc(t("lcv.verified")) + "</span>";
      } else if (!empty && isOpen()) {
        html = '<span class="los-status los-status--plain los-status--warning">' + esc(t("lcv.notVerified")) + "</span>" +
          '<button type="button" class="los-field__action los-verify__btn" data-cv-otp="' + what + '">' +
          esc(what === "mobile" ? t("lcv.verify") : tf("lcv.verifyType", { type: idTypeShort(type) })) + "</button>";
      }
      if ($box.data("html") !== html) $box.data("html", html).html(html);
      $box.closest(".los-field").toggleClass("los-field--verified", done[what]);
      if (done[what]) VERIFY[what].forEach(function (n) { F.$n(n).prop("disabled", true).attr("data-lf-locked", ""); });
    });
    syncSubmit();
  }

  function syncSubmit() {
    if (!isOpen()) return;
    var ready = LD.readyToConvert(current());
    $("#cvSubmit").prop("disabled", !ready);
    $("#cvSubmitHint").prop("hidden", ready);
  }

  function askOtp(what) {
    var $scope = F.$n(VERIFY[what][1]).closest(".los-field").parent();
    if (what === "id") $scope = $scope.add(F.$n("idType").closest(".los-field").parent());
    F.resetErrorTexts($scope);
    $scope.find(".los-field--error").each(function () { F.clearError($(this).find(".los-field__control").first()); });
    if (!F.checkCustom($scope)) { F.$n(VERIFY[what][1]).trigger("focus"); return; }
    var label = what === "mobile" ? t("lbi.mobileNumber") : idTypeShort(F.$n("idType").val());
    LOS.otpDialog({
      what: label,
      message: what === "mobile"
        ? tf("otp.sentMobile", { n: LOS.otp.CONFIG.length, to: LOS.otp.maskPhone(F.$n("mobileCc").val(), F.$n("mobile").val()) })
        : tf("otp.sentId", { n: LOS.otp.CONFIG.length, type: label }),
      onVerified: function () {
        // Stored at once: the check stays valid if the user leaves without Save
        var now = F.collect(), patch = { id: lead.id };
        VERIFY[what].concat(what === "id" ? ["tin"] : []).forEach(function (k) { if (now[k] !== undefined) patch[k] = saved[k] = now[k]; });
        patch.verified = LD.verifyStamp($.extend({}, lead, patch), what);
        lead = LD.store.save(patch);
        if (what === "id") F.maskId();
        renderVerify();
        $('[data-cv-verify="' + what + '"] .los-status').trigger("focus");
        LOS.toast({ type: "success", title: t("lcv.title"), message: tf("otp.done", { what: label }) });
      }
    });
  }

  /* ------------------------------------------------------ Customer search */
  function blacklisted(r) { return r.custStatus === "Blacklisted"; }
  function rowByKey(key) { return rows.filter(function (r) { return r.key === key; })[0]; }

  function runSearch() {
    var c = current();
    rows = LD.customerSearch({ tin: LD.leadTin(c), mobile: c.mobile, email: c.email, idType: c.idType, idNumber: c.idNumber }, lead.id)
      // The rejected lead this one was re-initiated from is not a duplicate
      .filter(function (r) { return !lead.reinitFrom || String(r.leadId) !== String(lead.reinitFrom); });
    var pick = rowByKey(selectedKey);
    if (!pick || blacklisted(pick)) {
      // First choice: the LMS customer
      var free = rows.filter(function (r) { return !blacklisted(r); });
      pick = free.filter(function (r) { return r.origin === "LMS"; })[0] || free[0];
    }
    selectedKey = pick ? pick.key : null;
    renderSearch();
  }

  // Search and store the check at once, like a verification
  function runCheck() {
    lead = LD.store.save({ id: lead.id, dedupe: LD.dedupeStamp(current()) });
    runSearch();
    syncSubmit();
  }

  function dedupeCheck() {
    var $scope = $form.find("[name=mobile], [name=email], [name=idType], [name=idNumber]").closest(".los-field").parent();
    if (!F.validate($scope, checkVerified)) {
      // Name what is missing; the fields show it too
      var done = LD.verification(current());
      var key = done.mobile ? (done.id ? "pd.fixErrors" : "lcv.verifyId") : done.id ? "lcv.verifyMobile" : "lcv.verifyBoth";
      LOS.toast({ type: "error", title: t("lcv.dedupeCheck"), message: t(key) });
      return;
    }
    runCheck();
    document.getElementById("cvVerdict").scrollIntoView({ block: "center", behavior: "smooth" });
  }

  // A searched number changed: the old result no longer applies
  function syncDedupe() {
    var done = LD.dedupeDone(current());
    if (done && $("#cvSearchHint").prop("hidden") === false) runSearch();
    if (!done) { rows = []; $("#cvVerdict, #cvRecords, #cvCustChip").prop("hidden", true); $("#cvSearchPanel").prop("hidden", false); }
    $("#cvSearchHint").prop("hidden", done);
    syncSubmit();
  }

  function reason(tone, title, msg) {
    return '<li class="los-verdict__reason los-verdict__reason--' + tone + '"><span class="los-icon los-verdict__reason-icon" aria-hidden="true"></span>' +
      "<span>" + (title ? "<strong>" + esc(title) + "</strong> " : "") + esc(msg) + "</span></li>";
  }

  function renderVerdict() {
    var prod = F.$n("product").val(), html = "", hard = t("dd.hardAlert");
    function leadIds(kind) { return rows.filter(function (r) { return r.kind === kind; }).map(function (r) { return r.leadId; }).join(", "); }
    var lms = rows.filter(function (r) { return r.origin === "LMS"; });
    lms.filter(blacklisted).forEach(function (r) { html += reason("danger", hard, tf("dd.alert.blacklisted", { cif: r.cif })); });
    if (leadIds("activeLead")) html += reason("danger", hard, t("dd.alert.activeLead") + " " + tf("dd.leadIds", { ids: leadIds("activeLead") }));
    rows.filter(function (r) { return r.kind === "application"; }).forEach(function (r) {
      var v = { app: r.appId, product: productName(r.product), stage: r.stage };
      html += r.product === prod ? reason("danger", hard, t("dd.alert.sameProduct") + " " + tf("dd.appRef", v)) : reason("info", "", tf("dd.alert.otherApp", v));
    });
    if (leadIds("rejectedLead")) html += reason("warning", "", tf("dd.alert.rejected", { ids: leadIds("rejectedLead") }));
    lms.filter(function (r) { return !blacklisted(r); }).forEach(function (r) { html += reason("info", "", tf("dd.alert.customer", { cif: r.cif })); });

    var tone = !rows.length ? "success" : LD.hardAlert(rows, prod) ? "danger" : "warning";
    var key = { success: "clear", danger: "blocked", warning: "match" }[tone];
    $("#cvVerdict").prop("hidden", false).html('<div class="los-verdict los-verdict--' + tone + '" role="status">' +
      '<span class="los-verdict__badge"><span class="los-icon" aria-hidden="true"></span></span>' +
      '<div class="los-verdict__text"><p class="los-verdict__title">' + esc(t("dd.v." + key)) + "</p>" +
      '<p class="los-verdict__sub">' + esc(t(key === "clear" ? "lcv.noMatch" : "dd.v." + key + ".sub")) + "</p></div>" +
      (html ? '<ul class="los-verdict__reasons">' + html + "</ul>" : "") + "</div>");

    var existing = rows.some(function (r) { return r.kind === "customer"; });
    $("#cvCustChip").prop("hidden", false).text(t(existing ? "lcv.existing" : "lcv.new"))
      .toggleClass("los-status--success", existing).toggleClass("los-status--info", !existing);
  }

  function renderSearch() {
    renderVerdict();
    $("#cvSearchHint").prop("hidden", true);
    // No match: the banner says it all
    $("#cvRecords").prop("hidden", !rows.length);
    $("#cvSearchPanel").prop("hidden", !rows.length);
    if (rows.length) {
      if (!table) table = buildTable();
      table.setData(rows);
    }
    $("#cvPopulate").prop("disabled", !selectedKey);
  }

  function buildTable() {
    return $("#cvTable").losDatatable({
      selectable: false, rowDrag: false, // one customer is picked with the radio
      columns: [
        { key: "key", titleKey: "dd.col.select", sortable: false, format: function () { return ""; },
          render: function (v, r) {
            if (blacklisted(r)) return "";   // cannot be picked
            return '<label class="los-check los-check--radio"><input type="radio" class="los-check__input" name="cvPick" value="' + esc(v) + '"' +
              (selectedKey === v ? " checked" : "") + ' aria-label="' + esc(t("dt.selectRow")) + '"></label>';
          } },
        { key: "origin", titleKey: "lcv.col.source", format: function (v) { return t("lcv.src." + v); } },
        { key: "cif", titleKey: "lcv.col.cif", format: function (v, r) { return cifText(r || {}, v); }, render: function (v, r) { return esc(cifText(r, v)); } },
        { key: "name", titleKey: "ll.col.name" },
        { key: "idNumber", titleKey: "lead.idNumber", render: function (v, r) { return esc(ID.mask(r.idType, v)); } },
        { key: "mobile", titleKey: "dd.col.mobile" },
        { key: "relation", titleKey: "lcv.col.relation", format: function (v) { return v ? t("lcv.rel." + v) : ""; } },
        { key: "exposure", titleKey: "dd.col.actions", sortable: false, format: function () { return ""; },
          render: function (v, r) {
            return '<button type="button" class="los-btn los-btn--link los-btn--sm" data-cv-details="' + esc(r.key) + '">' + esc(t("lcv.viewDetails")) + "</button>";
          } }
      ],
      data: [], pageSize: 5, toolbar: false, collapsible: false, tableClass: "los-table--compact",
      rowClass: function (r) { return blacklisted(r) ? "is-exception" : ""; }
    }).data("losDatatable");
  }
  // LOS records without a CIF: show the lead or application number instead
  function cifText(r, v) { return v ? "CIF-" + v : r.appId ? "APP-" + r.appId : r.leadId ? "LEAD-" + r.leadId : ""; }

  /* ------------------------------------------------------------ Populate */
  var CUSTOMER_KEYS = ["title", "firstName", "middleName", "surname", "gender", "mobileCc", "mobile", "email", "idType", "idNumber"];
  var HIDDEN_KEYS = ["dob", "tin", "alias", "risk", "riskReason", "nationality"];   // stored with the lead, not on this page

  function populate(r) {
    var c = r.customer, src = c ? $.extend({ idType: c.idType, idNumber: c.idNumber, email: c.email, mobile: c.mobile, mobileCc: c.mobileCc }, c.fill) : r.lead;
    var keep = LD.verification(current()), data = {};
    CUSTOMER_KEYS.concat("companyName").forEach(function (k) { if (src[k]) data[k] = src[k]; });
    // The names belong together: no middle name on the record clears the old one
    if (data.firstName) data.middleName = src.middleName || "";
    Object.keys(VERIFY).forEach(function (what) { if (keep[what]) VERIFY[what].forEach(function (k) { delete data[k]; }); });
    extra = { populatedFrom: c ? "cif" : "lead", cif: c ? c.cif : r.lead.cif || "", sourceLead: c ? "" : r.leadId };
    HIDDEN_KEYS.forEach(function (k) { if (src[k]) extra[k] = src[k]; });
    // A rejected lead also gives the loan request, when none is entered yet
    if (r.kind === "rejectedLead" && !F.$n("product").val()) {
      ["product", "subProduct", "scheme", "amount", "currency", "tenure", "tenureValue", "tenureUnit"].forEach(function (k) { if (src[k]) data[k] = src[k]; });
    }
    F.fill(data);
    F.maskId();
    renderVerify();
    runCheck();   // the record may bring other numbers
    LOS.toast({ type: "success", title: t("lead.populate"), message: tf("lcv.populated", { source: t("lcv.src." + r.origin), ref: cifText(r, r.cif) }) });
  }

  /* ---------------------------------------------- Details and exposure */
  function openDetails(r) {
    var l = r.lead || {};
    detailsRow = r;
    $("#cvViewExposure").prop("hidden", r.origin !== "LMS");
    $("#cvDetails").html(factsHtml([
      ["lcv.col.source", t("lcv.src." + r.origin)],
      ["lcv.col.cif", cifText(r, r.cif)],
      ["rep.col.appId", r.appId],
      ["ll.col.name", r.name],
      ["lead.idType", r.idType ? t("lead.idType." + r.idType) : ""],
      ["lead.idNumber", ID.mask(r.idType, r.idNumber)],
      ["dd.col.mobile", r.mobile],
      ["lead.email", r.email],
      ["lead.branch", r.branch],
      ["lcv.col.relation", t("lcv.rel." + r.relation)],
      ["dd.col.stage", r.kind === "application" ? r.stage : ""],
      ["lead.prodCategory", productName(l.product)],
      ["lead.amount", l.amount ? RG.fmt.money(l.amount, true) : ""]
    ]));
    modal("cvDetailsModal").show();
  }

  var EXP_VARIANT = { disbursed: "success", closed: "", inProcess: "warning", rejected: "danger" };
  function renderExposure() {
    var st = $("#cvExpStatus").val();
    expTable.setData(st === "all" ? expRows : expRows.filter(function (r) { return r.status === st; }));
  }
  function openExposure(row) {
    expRows = LD.exposure(row);
    if (!expTable) {
      expTable = $("#cvExposureTable").losDatatable({
        columns: [
          { key: "ref", titleKey: "exp.col.ref" },
          { key: "product", titleKey: "lead.product" },
          { key: "subProduct", titleKey: "lead.subProduct" },
          { key: "sanctioned", titleKey: "exp.col.sanctioned", num: true, format: money },
          { key: "disbursed", titleKey: "exp.col.disbursed", num: true, format: money },
          { key: "outstanding", titleKey: "exp.col.outstanding", num: true, format: money },
          { key: "overdue", titleKey: "exp.col.overdue", num: true, format: money, cellClass: function (r) { return r.overdue > 0 ? "is-alert" : ""; } },
          { key: "status", titleKey: "exp.col.status", format: function (v) { return t("exp.st." + v); },
            render: function (v) { return '<span class="los-status los-status--plain' + (EXP_VARIANT[v] ? " los-status--" + EXP_VARIANT[v] : "") + '">' + esc(t("exp.st." + v)) + "</span>"; } },
          { key: "stage", titleKey: "exp.col.stage" }
        ],
        data: [], pageSize: 5, exportName: "customer-exposure", collapsible: false, tableClass: "los-table--compact"
      }).data("losDatatable");
    }
    function sum(k) { return expRows.reduce(function (s, r) { return s + (r[k] || 0); }, 0); }
    $("#cvExpName").val(row.name);
    $("#cvExpStatus").val("all");
    $("#cvExpTotals").html(
      "<dt>" + esc(t("exp.totalFacilities")) + "</dt><dd>" + expRows.length + "</dd>" +
      "<dt>" + esc(t("exp.totalOutstanding")) + "</dt><dd>" + RG.fmt.money(sum("outstanding"), true) + "</dd>" +
      "<dt>" + esc(t("exp.totalOverdue")) + "</dt><dd>" + RG.fmt.money(sum("overdue"), true) + "</dd>");
    renderExposure();
    modal("cvExposureModal").show();
  }

  /* ------------------------------------------------------ Save + Submit */
  function dirty() {
    if (!isOpen()) return false;
    var now = F.collect();
    return Object.keys(now).some(function (k) { return String(now[k]) !== String(saved[k] === undefined ? "" : saved[k]); });
  }

  function storeLead() {
    lead = LD.store.save($.extend({}, F.collect(), extra, { id: lead.id }));
    saved = F.collect();
    extra = {};
  }

  function invalid() { LOS.toast({ type: "error", title: t("lcv.title"), message: t("pd.fixErrors") }); }

  function save() {
    var $optional = $form.find("[required]").not(SAVE_REQUIRED).prop("required", false);
    var ok = F.validate($form);
    $optional.prop("required", true);
    if (!ok) { invalid(); return; }
    storeLead();
    LOS.toast({ type: "success", title: t("pd.save"), message: tf("lbi.saved", { id: lead.id }) });
  }

  // Dedupe Check and Submit: mobile and ID verified (an empty one is reported as required)
  function checkVerified() {
    var c = current(), done = LD.verification(c), ok = true;
    if (c.mobile && !done.mobile && !F.$n("mobile").closest(".los-field").hasClass("los-field--error")) { F.setError(F.$n("mobile"), t("lcv.verifyMobile")); ok = false; }
    if (c.idNumber && !done.id && !F.$n("idNumber").closest(".los-field").hasClass("los-field--error")) { F.setError(F.$n("idNumber"), t("lcv.verifyId")); ok = false; }
    return ok;
  }

  function submit() {
    if (!F.validate($form, checkVerified)) { invalid(); return; }
    runSearch();
    var key = LD.hardAlert(rows, F.$n("product").val());
    if (key) {
      $("#cvAlertBoxMsg").text(t(key));
      modal("cvAlertBoxModal").show();
      return;
    }
    modal("cvConfirmModal").show();
  }

  function convert() {
    modal("cvConfirmModal").hide();
    if (!isOpen() || !LD.readyToConvert(current())) return;
    storeLead();
    var done = LD.store.convert([lead.id])[0];
    if (!done) return;
    try {
      window.sessionStorage.setItem(FLASH_KEY, JSON.stringify({ lead: lead.id, app: done.appId, officer: done.officer }));
    } catch (e) { /* private mode */ }
    window.location.href = "inbox.html";
  }

  /* ------------------------------------------------------------- Render */
  function syncCategory() {
    var ind = !lead || lead.category === "individual";
    LOS.toggleFields($form.find("[data-lc-ind]"), ind);
    LOS.toggleFields($form.find("[data-lc-biz]"), !ind);
    if (!ind) $("#cvCustTitle").attr("data-i18n", "lbi.sec.business").text(t("lbi.sec.business"));
  }

  function renderTexts() {
    if (!lead) return;
    $("#cvLeadIdChip").prop("hidden", false).text(tf("lc.leadIdChip", { id: lead.id }));
    $("#cvLeadFacts").html(factsHtml([
      ["lead.category", t("lead.category." + lead.category)],
      ["ll.col.createdBy", lead.createdBy],
      ["ll.col.createdOn", fmtDate(lead.createdOn)]
    ]));
  }

  function renderAlert() {
    if (isOpen()) return;
    var html;
    if (!lead) html = esc(tf("lbi.notFound", { id: new URLSearchParams(window.location.search).get("lead") || "\u2014" }));
    else if (lead.status === "converted") {
      html = esc(tf("lbi.alreadyConverted", { app: "\u0000" }))
        .replace("\u0000", '<a href="basic-info.html?app=' + encodeURIComponent(lead.appId) + '">' + esc(String(lead.appId)) + "</a>");
    } else html = esc(tf("lbi.notOpen", { id: lead.id }));
    $("#cvAlertMsg").html(html);
    $("#cvAlert").prop("hidden", false);
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    $form = $("#cvForm");
    F = LF.create($form, { idOptional: true });
    var id = new URLSearchParams(window.location.search).get("lead");
    lead = id ? LD.store.get(id) : null;
    F.syncSubProducts();
    renderAlert();
    if (!lead) { $form.prop("hidden", true); $("[data-los-panels-toggle]").prop("hidden", true); return; }

    $("[data-cv-back]").attr("href", "lead-creation.html?id=" + encodeURIComponent(lead.id));
    syncCategory();
    F.fill(lead);
    if (!lead.branch && lead.nearestBranch) { F.$n("branch").val(lead.nearestBranch); F.refreshCombos(); }
    if (!F.$n("appType").val()) F.$n("appType").val("new");
    if (isOpen() && lead.category === "individual" && !lead.idType) { F.$n("idType").val(ID.leadType()); F.syncIdType(); }
    F.maskId();
    saved = F.collect();
    renderTexts();
    renderVerify();
    if (!isOpen()) {
      $form.find("input, select").prop("disabled", true);
      F.refreshCombos();
      $("#cvSearchPanel, #cvSave, #cvDedupe, #cvSubmit, #cvSubmitHint").prop("hidden", true);
      return;
    }
    syncDedupe();

    /* ---- ID number: shown in full only while it is edited */
    F.$n("idNumber").on("focus", F.unmaskId).on("blur", F.maskId);
    /* ---- Verification and Dedupe Check follow the numbers */
    $form.on("input change", "[name=mobile], [name=mobileCc], [name=idType], [name=idNumber]", renderVerify);
    $form.on("input change", "[name=mobile], [name=email], [name=idType], [name=idNumber]", syncDedupe);
    $form.on("change", "[name=product]", function () { if (LD.dedupeDone(current())) renderVerdict(); });
    $form.on("click", "[data-cv-otp]", function () { askOtp(this.getAttribute("data-cv-otp")); });

    $("#cvDedupe").on("click", dedupeCheck);
    $("#cvTable")
      .on("change", "input[name=cvPick]", function () { selectedKey = this.value; $("#cvPopulate").prop("disabled", false); })
      .on("click", "[data-cv-details]", function () { openDetails(rowByKey(this.getAttribute("data-cv-details"))); });
    // One modal at a time: the exposure opens once the details are closed
    $("#cvViewExposure").on("click", function () {
      $("#cvDetailsModal").one("hidden.bs.modal", function () { openExposure(detailsRow); });
      modal("cvDetailsModal").hide();
    });
    $("#cvExpStatus").on("change", renderExposure);
    $("#cvPopulate").on("click", function () { var r = rowByKey(selectedKey); if (r) populate(r); });

    /* ---- Actions */
    $("#cvSave").on("click", save);
    $form.on("submit", function (e) { e.preventDefault(); submit(); });
    $("#cvConfirmYes").on("click", convert);
    $("[data-cv-back]").on("click", function (e) {
      if (!dirty()) return;
      e.preventDefault();
      leaveTo = this.href;
      modal("cvCancelModal").show();
    });
    $("#cvCancelYes").on("click", function () { window.location.href = leaveTo; });

    $(document).on("los:languagechange", function () { renderTexts(); renderVerify(); if (isOpen() && LD.dedupeDone(current())) renderVerdict(); F.syncLimits(); });
  });
})(window.jQuery, window);
