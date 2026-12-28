/* =============================================================================
 * PAGE — Lead Creation (views/lead-creation.html) · BRD §13.2
 * -----------------------------------------------------------------------------
 *   lead-creation.html            new lead
 *   lead-creation.html?id=299     open a lead from the Lead List (values filled in);
 *                                 rejected / converted leads open read-only
 *   lead-creation.html?reinit=158 re-initiate a rejected lead (Rejected Lead List)
 *
 * Customer Category drives the Customer (Individual) / Business (Corporate,
 * Group) fields; Lead Source drives Dealer / Referral / Campaign fields;
 * Product → Sub Product → Scheme (amount + tenure validated against the scheme).
 * Required Amount carries a currency (LOS_LEAD.CURRENCIES); Tenure is entered in
 * days / months / years and stored as lead.tenure in months (plus the entered
 * value + unit). Lead Type is not captured on this page (removed 2026-12-11).
 * Dedupe Search (TIN / mobile / email) is mandatory before the lead is converted.
 * The Customer / Business Details panel shows only on read-only leads; new, opened and re-initiated leads
 * never show it. Search is disabled once it has a result (SF-22). The result message carries the next step:
 * no match → Create Lead (no results table); a match → Populate from the selected record. Both save
 * the lead and open its Basic Info (lead-basic-info.html: customer fields editable, SF-65), whose Submit converts it (SF-47–49).
 * The results also allow View Exposure. Calculate EMI opens the loan
 * simulator. Data: js/pages/lead-data.js (LOS_LEAD).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /** t() with {placeholders} */
  function tf(key, vars) {
    return t(key).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }

  /* ------------------------------------------------------------- Helpers */
  var RG = window.LOS_REGION;
  function fmtDate(iso) { return iso ? RG.fmt.date(iso) : ""; }
  function money(n) { return RG.fmt.money(n || 0); }
  function taxType() { return $("#lcIdType").val() === RG.pack().taxId.code; }
  // Other ID types: number format from the region pack (LOS_ID, e.g. India Aadhaar = 12 digits)
  var ID = window.LOS_ID;
  function idFormatError(value) {
    var type = $("#lcIdType").val();
    if (!ID || !type || taxType()) return "";
    var err = ID.formatError(type, value);
    if (!err) return "";
    var help = ID.helpKey(type);
    return help ? tf("lead.err.idFormat", { type: t("lead.idType." + type), format: t(help) }) : t(err);
  }
  function parseIso(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }

  // Loan maths lives in js/components/loan-calc.js (plain functions, unit tested)
  var LC = LOS.loanCalc;
  var addPeriods = LC.addPeriods;

  function ageOn(dobIso, todayIso) {
    var d = parseIso(dobIso), n = parseIso(todayIso);
    var age = n.getFullYear() - d.getFullYear();
    if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) age--;
    return age;
  }

  /* --------------------------------------------------------------- State */
  var state = {
    mode: "new",          // new | edit | reinit | view
    leadId: null,         // lead being edited (excluded from its own dedupe)
    reinitFrom: null,     // rejected lead being re-initiated (SF-04: Convert creates a new linked lead)
    searched: false,      // dedupe search done for the current TIN / mobile / email
    matches: [],
    pending: [],          // matches waiting for the "Record already present" Yes
    selectedKey: null,    // radio-selected dedupe row (footer Populate)
    populating: false,    // filling by script: don't invalidate the search
    // Where the customer came from, saved with the lead. Lead Basic Info: populated
    // = existing customer → read-only Customer Details + Employment (SF-134)
    source: null          // { populatedFrom: "cif" | "lead" | "", cif, sourceLead }
  };

  var $form, dedupeDt, exposureDt, scheduleDt, expRows = [], lastSim = null, emiSplit = null, emiChartMode;

  /* ------------------------------------------------------------ Errors */
  // Error text: the span's data-i18n key by default; custom rules set their own text
  function resetErrorTexts($scope) {
    $scope.find(".los-field__error").each(function () {
      var key = this.getAttribute("data-i18n");
      $(this).text(key ? t(key) : "");
    });
  }

  function setError(control, message) {
    var $c = $(control), $f = $c.closest(".los-field");
    $f.addClass("los-field--error");
    $c.attr("aria-invalid", "true");
    $f.find(".los-field__error").text(message);
  }

  /** Open the panel holding the first error and focus the invalid control */
  function reveal($scope) {
    var $f = $scope.find(".los-field--error").first();
    if (!$f.length) return;
    var $collapse = $f.closest(".collapse");
    if ($collapse.length && !$collapse.hasClass("show")) {
      window.bootstrap.Collapse.getOrCreateInstance($collapse[0], { toggle: false }).show();
    }
    setTimeout(function () {
      var $c = $f.find("[aria-invalid=true]").first();
      if (!$c.length) $c = $f.find(".los-field__control").first();
      $c[0].scrollIntoView({ block: "center", behavior: "smooth" });
      $c.trigger("focus");
    }, 350);
  }

  function currentScheme() { return LD.scheme($("#lcProduct").val(), $("#lcSubProduct").val(), $("#lcScheme").val()); }

  /** Amount / tenure against the scheme limits → error message or "" */
  function amountError(v, sch) {
    if (!(v > 0)) return t("lead.err.amountZero");
    if (sch && (v < sch.amount[0] || v > sch.amount[1])) return tf("lead.err.amountRange", { min: RG.fmt.whole(sch.amount[0], true), max: RG.fmt.whole(sch.amount[1], true) });
    return "";
  }
  // v in the chosen unit (days / months / years); scheme limits are in months
  function tenureError(v, sch, unit) {
    if (!(v > 0) || Math.floor(v) !== v) return t("lead.err.tenureZero");
    var m = LD.tenureMonths(v, unit);
    if (sch && (m < sch.tenure[0] || m > sch.tenure[1])) return tf("lead.err.tenureRange", { min: sch.tenure[0], max: sch.tenure[1] });
    return "";
  }

  // Rules LOS.validate doesn't cover (formats, ranges, phone fields). Only
  // checks enabled controls inside $scope. Returns true when all pass.
  function checkCustom($scope) {
    var ok = true;
    function fail(c, msg) { setError(c, msg); ok = false; }
    function inScope(sel) { return $scope.find(sel).filter(":enabled"); }

    inScope("[data-lc-phone]").each(function () {
      var v = String(this.value).trim();
      if (!v) { if (this.getAttribute("data-lc-phone") === "required") fail(this, t("wiz.required")); }
      else if (!/^\d{7,10}$/.test(v)) fail(this, t("lead.err.mobile"));
    });
    inScope("#lcIdNumber").each(function () {
      if (taxType() && !RG.taxIdOk(this.value)) fail(this, t("lead.err.tin"));
      var msg = idFormatError(this.value);
      if (msg) fail(this, msg);
    });
    inScope("#lcTin").each(function () {
      if (!RG.taxIdOk(this.value)) fail(this, t("lead.err.tin"));
    });
    inScope("[data-lc-alpha]").each(function () {
      if (this.value && !/^[\p{L}][\p{L} .'\-]*$/u.test(String(this.value).trim())) fail(this, t("lead.err.alpha"));
    });
    var sch = currentScheme();
    inScope("#lcAmount").each(function () {
      if (this.value === "") return;
      var msg = amountError(parseFloat(this.value), sch);
      if (msg) fail(this, msg);
    });
    inScope("#lcTenure").each(function () {
      if (this.value === "") return;
      var msg = tenureError(parseFloat(this.value), sch, $("#lcTenureUnit").val());
      if (msg) fail(this, msg);
    });
    inScope("#lcDob").each(function () {
      if (!this.value) return;
      var age = ageOn(this.value, LD.today());
      if (age < 18 || age > 70) fail(this, t("lead.err.age"));
    });
    inScope("#lcRegDate").each(function () {
      if (this.value && this.value > LD.today()) fail(this, t("lead.err.futureDate"));
    });
    return ok;
  }

  function validate($scope) {
    resetErrorTexts($scope);
    var ok = LOS.validate($scope);
    ok = checkCustom($scope) && ok;
    if (!ok) reveal($scope);
    return ok;
  }

  /* --------------------------------------------------- Cascades / syncs */
  function selectOptions(list) {
    return '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" +
      list.map(function (x) { return '<option value="' + esc(x.code) + '">' + esc(x.name) + "</option>"; }).join("");
  }

  function syncSubProducts() {
    var p = LD.product($("#lcProduct").val());
    $("#lcSubProduct").html(selectOptions(p ? p.subs : []));
    syncSchemes();
  }

  function syncSchemes() {
    var s = LD.subProduct($("#lcProduct").val(), $("#lcSubProduct").val());
    $("#lcScheme").html(selectOptions(s ? s.schemes : []));
    syncLimits();
  }

  // Scheme limits shown under Required Amount / Tenure
  function syncLimits() {
    var sch = currentScheme();
    $("#lcAmountHelp").text(sch ? tf("lead.amountHelp", { min: RG.fmt.whole(sch.amount[0], true), max: RG.fmt.whole(sch.amount[1], true) }) : "");
    $("#lcTenureHelp").text(sch ? tf("lead.tenureHelp", { min: sch.tenure[0], max: sch.tenure[1] }) : "");
  }

  function syncCategory() {
    var cat = $("#lcCategory").val(), ind = cat === "individual";
    // Group uses the Corporate form under its own title (gaps SF-06 / OQ-25)
    var titleKey = ind ? "lc.custDetails" : cat === "group" ? "lc.groupDetails" : "lc.bizDetails";
    LOS.toggleFields($("[data-lc-ind]"), ind);
    LOS.toggleFields($("[data-lc-biz]"), !ind);
    $("#lcAge").prop("disabled", true); // always system-derived
    $("#lcCustTitle").attr("data-i18n", titleKey).text(t(titleKey));
    refreshCombos();
  }

  function syncSource() {
    var src = $("#lcSource").val();
    $("[data-lc-src]").each(function () { LOS.toggleFields($(this), this.getAttribute("data-lc-src") === src); });
    syncReferral();
  }

  function syncReferral() {
    var by = $("#lcSource").val() === "referral" ? $("#lcReferralBy").val() : "";
    $("[data-lc-ref]").each(function () { LOS.toggleFields($(this), this.getAttribute("data-lc-ref") === by); });
  }

  // ID Type = the pack's tax ID (India: PAN): its format, copied into the tax ID field.
  // Other types: the pack's ID number format (LOS_ID), e.g. Aadhaar = 12 digits.
  function syncIdType() {
    var tin = taxType(), tx = RG.pack().taxId, type = $("#lcIdType").val();
    var other = !tin && ID && type;
    var $id = $("#lcIdNumber").attr({
      maxlength: tin ? tx.max : other ? ID.maxLength(type) : 30,
      inputmode: (tin && !tx.alpha) || (other && ID.digitsOnly(type)) ? "numeric" : null
    });
    if (tin) $id.val(RG.cleanTaxId($id.val()));
    else if (other && !state.populating) $id.val(ID.clean(type, $id.val()));
    // A number already shown in error: re-check it against the new type
    var $f = $id.closest(".los-field");
    if ($f.hasClass("los-field--error") && $id.val()) {
      resetErrorTexts($f);
      $f.removeClass("los-field--error");
      $id.removeAttr("aria-invalid");
      checkCustom($f.parent());
    }
    $("#lcTin").prop("readonly", tin);
    if (tin) $("#lcTin").val($id.val());
  }

  function calcAge() {
    var dob = $("#lcDob").val();
    $("#lcAge").val(dob && dob <= LD.today() ? ageOn(dob, LD.today()) : "");
  }

  function refreshCombos() {
    if (!LOS.selectSearch) return;
    $form.find("[data-los-select-search]").each(function () { LOS.selectSearch.refresh(this); });
  }

  function syncAll() {
    syncCategory();
    syncSource();
    syncIdType();
    syncLimits();
    calcAge();
    refreshCombos();
  }

  /* ------------------------------------------------------ Fill / collect */
  var CASCADE = ["category", "product", "subProduct", "scheme", "source", "referralBy"];
  var CUSTOMER_KEYS = ["category", "idType", "idNumber", "nationality", "mobileCc", "mobile", "email", "title", "surname", "firstName",
    "otherName", "alias", "gender", "dob", "altCc", "altNo", "tin", "risk", "riskReason", "companyType", "businessType",
    "companyName", "regDate", "regCountry", "regNo"];

  function pick(obj, keys) {
    var out = {};
    keys.forEach(function (k) { if (obj[k] !== undefined) out[k] = obj[k]; });
    return out;
  }

  /** Set form values from a lead-shaped object (only the keys it has) */
  function fill(d) {
    state.populating = true;
    function v(k) { return d[k] === null || d[k] === undefined ? "" : d[k]; }
    if ("category" in d) { $("#lcCategory").val(v("category")); syncCategory(); }
    if ("product" in d) {
      $("#lcProduct").val(v("product")); syncSubProducts();
      $("#lcSubProduct").val(v("subProduct")); syncSchemes();
      $("#lcScheme").val(v("scheme")); syncLimits();
    }
    if ("source" in d) { $("#lcSource").val(v("source")); syncSource(); }
    if ("referralBy" in d) { $("#lcReferralBy").val(v("referralBy")); syncReferral(); }
    $form.find("[name]").each(function () {
      if (!(this.name in d) || CASCADE.indexOf(this.name) > -1) return;
      $(this).val(v(this.name));
    });
    // Tenure: the form shows what was entered (value + unit); leads saved before
    // the unit existed hold months only. No currency yet → region default.
    if ("tenure" in d) {
      $("#lcTenureUnit").val(d.tenureUnit || "months");
      if (d.tenureValue) $("#lcTenure").val(d.tenureValue);
    }
    if (!d.currency && "amount" in d) $("#lcCurrency").val(LD.CURRENCIES[0]);
    syncIdType();
    calcAge();
    refreshCombos();
    $form.find(".los-field--error").removeClass("los-field--error").find("[aria-invalid]").removeAttr("aria-invalid");
    state.populating = false;
  }

  /** Enabled named controls → lead object (hidden / disabled fields cleared) */
  function collect() {
    var o = {};
    $form.find("[name]").each(function () {
      var val = $(this).val();
      o[this.name] = this.disabled ? "" : (typeof val === "string" ? String(val).trim() : val);
    });
    o.amount = parseFloat(o.amount) || 0;
    // lead.tenure stays in whole months (scheme limits, EMI, application); the
    // entered value + unit are kept so the form can show them again
    o.tenureValue = parseInt(o.tenure, 10) || 0;
    o.tenure = Math.round(LD.tenureMonths(o.tenureValue, o.tenureUnit));
    return o;
  }

  /* ---------------------------------------------------- Dedupe search */
  function setSearched(on) {
    state.searched = on;
    // Result in: Search is disabled until an identity field changes or Reset
    $("#lcSearch").prop("disabled", on);
    $("#lcDedupeChip")
      .attr("class", "los-status los-status--plain los-status--" + (on ? "success" : "warning"))
      .attr("data-i18n", on ? "dd.done" : "dd.pending")
      .text(t(on ? "dd.done" : "dd.pending"));
    syncDedupeUi();
  }

  // Customer / Business Details panel: read-only leads only. New, opened and re-initiated leads never show it,
  // before or after the search (its values still travel with the lead: opened values, Populate).
  // The next step (New Lead / Populate) sits in the dedupe result message; the footer holds only the
  // read-only leads' own buttons.
  function syncDedupeUi() {
    $("#lcCustPanel").prop("hidden", state.mode !== "view");
    var $footer = $("#lcFooter");
    $footer.prop("hidden", !$footer.find(".los-btn").filter(function () { return !this.hidden; }).length);
  }

  // Identity fields changed after a search → the search must be repeated
  function invalidateSearch() {
    if (state.populating || !state.searched) return;
    setSearched(false);
    state.matches = [];
    state.selectedKey = null;
    $("#lcDedupePanel").prop("hidden", true);
  }

  function dedupeQuery() {
    var tinType = taxType();
    return {
      tin: tinType ? $("#lcIdNumber").val() : $("#lcTin").val(),
      mobile: $("#lcMobile").val(),
      email: $("#lcEmail").val()
    };
  }

  function isBlacklisted(r) { return !!r && r.kind === "customer" && r.custStatus === "Blacklisted"; }

  function productName(code) { var p = LD.product(code); return p ? p.name : ""; }

  // One reason line in the verdict banner; the tone picks the glyph (.los-verdict__reason--<tone>)
  function reasonHtml(variant, title, msg) {
    return '<li class="los-verdict__reason los-verdict__reason--' + variant + '">' +
      '<span class="los-icon los-verdict__reason-icon" aria-hidden="true"></span>' +
      "<span>" + (title ? "<strong>" + esc(title) + "</strong> " : "") + esc(msg) + "</span></li>";
  }

  // The result's next step, at the end of the verdict banner: no match → New Lead; a match that can be
  // picked → Populate (both save the lead and open its Basic Info). Only blacklisted matches → no button.
  function dedupeActionHtml() {
    var cls = "los-btn los-btn--primary";
    if (!state.matches.length) {
      return '<button type="button" class="' + cls + '" id="lcCreateLead">' + LOS.icon("add", { cls: "los-btn__icon" }) +
        '<span data-i18n="lc.createLead">' + esc(t("lc.createLead")) + "</span></button>";
    }
    if (!state.matches.some(function (r) { return !isBlacklisted(r); })) return "";
    return '<button type="button" class="' + cls + '" id="lcPopulate" data-i18n="lead.populate">' + esc(t("lead.populate")) + "</button>";
  }

  function renderDedupeAlerts() {
    var m = state.matches, prod = $("#lcProduct").val(), html = "";
    function ids(kind, field) {
      return m.filter(function (r) { return r.kind === kind; }).map(function (r) { return r[field]; }).join(", ");
    }
    m.forEach(function (r) {
      if (r.kind === "customer" && r.custStatus === "Blacklisted") html += reasonHtml("danger", t("dd.hardAlert"), tf("dd.alert.blacklisted", { cif: r.cif }));
    });
    if (ids("activeLead", "leadId")) html += reasonHtml("danger", t("dd.hardAlert"), t("dd.alert.activeLead") + " " + tf("dd.leadIds", { ids: ids("activeLead", "leadId") }));
    m.filter(function (r) { return r.kind === "application"; }).forEach(function (r) {
      html += r.product === prod
        ? reasonHtml("danger", t("dd.hardAlert"), t("dd.alert.sameProduct") + " " + tf("dd.appRef", { app: r.appId, product: productName(r.product), stage: r.stage }))
        : reasonHtml("info", "", tf("dd.alert.otherApp", { app: r.appId, product: productName(r.product), stage: r.stage }));
    });
    if (ids("rejectedLead", "leadId")) html += reasonHtml("warning", "", tf("dd.alert.rejected", { ids: ids("rejectedLead", "leadId") }));
    m.forEach(function (r) {
      if (r.kind === "customer" && r.custStatus !== "Blacklisted") html += reasonHtml("info", "", tf("dd.alert.customer", { cif: r.cif }));
    });
    // Verdict: any hard alert → blocked; other matches → review; none → clear
    var tone = !m.length ? "success" : html.indexOf("los-verdict__reason--danger") >= 0 ? "danger" : "warning";
    var key = { success: "clear", danger: "blocked", warning: "match" }[tone];
    $("#lcDedupeAlerts").html(
      '<div class="los-verdict los-verdict--' + tone + '" role="status">' +
        '<span class="los-verdict__badge"><span class="los-icon" aria-hidden="true"></span></span>' +
        '<div class="los-verdict__text">' +
          '<h2 class="los-verdict__kicker" id="lcDedupeTitle" data-i18n="dd.title">' + esc(t("dd.title")) + "</h2>" +
          '<p class="los-verdict__title" data-i18n="dd.v.' + key + '">' + esc(t("dd.v." + key)) + "</p>" +
          '<p class="los-verdict__sub" data-i18n="' + (key === "clear" ? "dd.noMatch" : "dd.v." + key + ".sub") + '">' +
            esc(t(key === "clear" ? "dd.noMatch" : "dd.v." + key + ".sub")) + "</p>" +
        "</div>" +
        '<div class="los-verdict__action">' + dedupeActionHtml() + "</div>" +
        (html ? '<ul class="los-verdict__reasons">' + html + "</ul>" : "") +
      "</div>");
  }

  function renderDedupe() {
    renderDedupeAlerts();
    dedupeDt.setData(state.matches);
    // New customer: no results table, just the message with New Lead
    $("#lcDedupeRecords").prop("hidden", !state.matches.length);
    $("#lcDedupeCount").text(RG.fmt.whole(state.matches.length));
    $("#lcDedupePanel").prop("hidden", false);
    $("#lcDedupePanel")[0].scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function runSearch() {
    var $scope = $("#lcIdType, #lcIdNumber, #lcMobile, #lcEmail, #lcTin").closest(".los-field").parent();
    if (!validate($scope)) return;
    var rows = LD.dedupe(dedupeQuery(), state.leadId || state.reinitFrom);
    if (!rows.length) {
      state.matches = [];
      state.selectedKey = null;
      setSearched(true);
      renderDedupe();
      LOS.toast({ type: "info", title: t("dd.title"), message: t("dd.noMatch") });
      return;
    }
    state.pending = rows;
    window.bootstrap.Modal.getOrCreateInstance($("#lcMatchModal")[0]).show();
  }

  // Hard alerts at Convert To App → i18n key, or null when clear
  function hardAlertKey() {
    if (!state.searched) return "dd.alert.notPerformed";
    var m = state.matches, prod = $("#lcProduct").val();
    if (m.some(function (r) { return r.kind === "customer" && r.custStatus === "Blacklisted"; })) return "dd.alert.blacklistedShort";
    if (m.some(function (r) { return r.kind === "activeLead"; })) return "dd.alert.activeLead";
    if (m.some(function (r) { return r.kind === "application" && r.product === prod; })) return "dd.alert.sameProduct";
    return null;
  }

  function hardAlert(key) {
    $("#lcAlertMsg").text(t(key));
    window.bootstrap.Modal.getOrCreateInstance($("#lcAlertModal")[0]).show();
  }

  /* ----------------------------------------------------------- Populate */
  function populate(row) {
    if (!row) return;
    var data, msg;
    if (row.customer) {
      var c = row.customer;
      data = $.extend({ category: "individual", idType: c.idType, idNumber: c.idNumber, email: c.email }, c.fill);
      if (c.mobile) { data.mobile = c.mobile; data.mobileCc = c.mobileCc; }
      delete data.docs;
      state.source = { populatedFrom: "cif", cif: c.cif, sourceLead: "" };
      msg = tf("dd.populatedCif", { cif: c.cif, docs: c.fill.docs || 0 });
    } else {
      // Rejected lead: everything captured originally; other leads: customer details only
      data = row.kind === "rejectedLead" ? $.extend({}, row.lead) : pick(row.lead, CUSTOMER_KEYS);
      ["id", "status", "createdBy", "createdOn", "lastActivity", "rejectedOn", "rejectReason", "autoClosed", "appId", "stage", "officer", "online"].forEach(function (k) { delete data[k]; });
      // An earlier lead of an LMS customer keeps its CIF (employment comes from it)
      state.source = { populatedFrom: "lead", cif: row.lead.cif || "", sourceLead: row.leadId };
      msg = tf("dd.populatedLead", { id: row.leadId });
    }
    fill(data);
    LOS.toast({ type: "success", title: t("lead.populate"), message: msg });
  }

  function rowByKey(key) { return state.matches.filter(function (r) { return r.key === key; })[0]; }

  // Existing customer: fill the lead from the selected match, then save + convert (OQ-62)
  function populateAndOpen() {
    var row = rowByKey(state.selectedKey);
    if (!row) { LOS.toast({ type: "warning", title: t("lead.populate"), message: t("lc.populateSelect") }); return; }
    populate(row);
    saveAndOpen();
  }

  /* ----------------------------------------------------------- Exposure */
  var EXP_VARIANT = { disbursed: "success", closed: "", inProcess: "warning", rejected: "danger" };

  function renderExposure() {
    var st = $("#lcExpStatus").val();
    exposureDt.setData(st === "all" ? expRows : expRows.filter(function (r) { return r.status === st; }));
  }

  function openExposure(row) {
    expRows = LD.exposure(row);
    if (!exposureDt) {
      exposureDt = $("#lcExposureTable").losDatatable({
        columns: [
          { key: "ref", titleKey: "exp.col.ref" },
          { key: "product", titleKey: "lead.product" },
          { key: "subProduct", titleKey: "lead.subProduct" },
          { key: "sanctioned", titleKey: "exp.col.sanctioned", num: true, format: money },
          { key: "disbursed", titleKey: "exp.col.disbursed", num: true, format: money },
          { key: "outstanding", titleKey: "exp.col.outstanding", num: true, format: money },
          { key: "overdue", titleKey: "exp.col.overdue", num: true, format: money,
            cellClass: function (r) { return r.overdue > 0 ? "is-alert" : ""; } },
          { key: "status", titleKey: "exp.col.status", format: function (v) { return t("exp.st." + v); },
            render: function (v) { return '<span class="los-status los-status--plain' + (EXP_VARIANT[v] ? " los-status--" + EXP_VARIANT[v] : "") + '">' + esc(t("exp.st." + v)) + "</span>"; } },
          { key: "stage", titleKey: "exp.col.stage" }
        ],
        data: [],
        pageSize: 5,
        exportName: "customer-exposure",
        collapsible: false,
        tableClass: "los-table--compact"
      }).data("losDatatable");
    }
    function sum(k) { return expRows.reduce(function (s, r) { return s + (r[k] || 0); }, 0); }
    $("#lcExpName").val(row.name);
    $("#lcExpStatus").val("all");
    $("#lcExpTotals").html(
      "<dt>" + esc(t("exp.totalFacilities")) + "</dt><dd>" + expRows.length + "</dd>" +
      "<dt>" + esc(t("exp.totalOutstanding")) + "</dt><dd>" + RG.fmt.money(sum("outstanding"), true) + "</dd>" +
      "<dt>" + esc(t("exp.totalOverdue")) + "</dt><dd>" + RG.fmt.money(sum("overdue"), true) + "</dd>"
    );
    renderExposure();
    window.bootstrap.Modal.getOrCreateInstance($("#lcExposureModal")[0]).show();
  }

  /* ------------------------------------------------- Loan simulator (EMI) */
  // Schedule maths: LOS.loanCalc.simulate (Standard / Balloon / Flexi rules there).

  function emiScheme() { return currentScheme(); }

  function openEmi() {
    // Product, sub product, scheme, amount and tenure must be valid first
    var $scope = $("#lcProduct, #lcSubProduct, #lcScheme, #lcAmount, #lcTenure").closest(".los-field").parent();
    if (!validate($scope)) return;
    var sch = emiScheme();
    var ind = $("#lcCategory").val() === "individual";
    var name = ind ? [$("#lcFirstName").val(), $("#lcSurname").val()].join(" ").trim() : $("#lcCompanyName").val();
    var start = LD.today();
    $("#emiName").val(name);
    $("#emiMobile").val($("#lcMobile").val() ? $("#lcMobileCc").val() + " " + $("#lcMobile").val() : "");
    $("#emiProduct").val(productName($("#lcProduct").val()));
    $("#emiSubProduct").val($("#lcSubProduct option:selected").text());
    $("#emiScheme").val($("#lcScheme option:selected").text());
    $("#emiAmount").val($("#lcAmount").val());
    $("#emiTenure").val(Math.round(LD.tenureMonths($("#lcTenure").val(), $("#lcTenureUnit").val())) || "");
    $("#emiAmountHelp").text($("#lcAmountHelp").text());
    $("#emiTenureHelp").text($("#lcTenureHelp").text());
    $("#emiFixedRate").val(sch.rate.toFixed(4));
    $("#emiVarRate").val(sch.varRate.toFixed(4));
    $("#emiStart").val(start);
    $("#emiFirstDate").val(addPeriods(start, $("#emiFreq").val(), 1));
    $("#emiResults").prop("hidden", true);
    $("#emiPrint").prop("disabled", true);
    lastSim = null;
    resetErrorTexts($("#lcEmiForm"));
    $("#lcEmiForm .los-field--error").removeClass("los-field--error");
    syncRepayHelp();
    setupSliders(sch);
    window.bootstrap.Modal.getOrCreateInstance($("#lcEmiModal")[0]).show();
    runSimulation(true);   // live from the moment the popup opens (SF-09)
  }

  /* ---- Simulator sliders (SF-09): Amount / Tenure mirror the boxes; Rate is a what-if (OQ-29) */
  function setupSliders(sch) {
    var band = LC.rateBand(sch.rate);
    $("#emiAmountRange").attr({ min: sch.amount[0], max: sch.amount[1], step: LC.sliderStep(sch.amount[0], sch.amount[1]) });
    $("#emiTenureRange").attr({ min: sch.tenure[0], max: sch.tenure[1], step: 1 });
    $("#emiRateRange").attr({ min: band.min, max: band.max, step: band.step }).val(sch.rate);
    syncSliders();
  }

  function simRate() { return parseFloat($("#emiRateRange").val()); }
  function rateDiffers() { var sch = emiScheme(); return !!sch && Math.abs(simRate() - sch.rate) > 1e-9; }
  function rateText() {
    var txt = simRate().toFixed(2);
    return rateDiffers() ? txt + " " + tf("emi.rateDiffers", { rate: emiScheme().rate.toFixed(2) }) : txt;
  }

  // Filled track + readout + spoken value for one slider
  function paintSlider(el, text) {
    var min = +el.min, max = +el.max, v = +el.value;
    var pct = max > min ? (v - min) / (max - min) * 100 : 0;
    el.style.setProperty("--los-range-fill", pct + "%");
    el.setAttribute("aria-valuetext", text);
    $("#" + el.id.replace("Range", "Out")).text(text);
  }

  /** Boxes -> sliders (the box is the source of truth; the slider clamps to the scheme range) */
  function syncSliders() {
    var sch = emiScheme();
    if (!sch) return;
    var amt = parseFloat($("#emiAmount").val()), ten = parseFloat($("#emiTenure").val());
    if (amt > 0) $("#emiAmountRange").val(amt);
    if (ten > 0) $("#emiTenureRange").val(ten);
    paintSlider($("#emiAmountRange")[0], RG.fmt.money(amt > 0 ? amt : 0, true));
    paintSlider($("#emiTenureRange")[0], (ten > 0 ? ten : 0) + " " + t("bi.months"));
    paintSlider($("#emiRateRange")[0], simRate().toFixed(2) + "%");
    $("#emiRateBase").text(tf("emi.schemeRate", { rate: sch.rate.toFixed(2) }));
    $("#emiRateReset").prop("hidden", !rateDiffers());
  }

  function syncRepayHelp() {
    $("#emiRepayHelp").text(t("emi.repayHelp." + $("#emiRepayType").val()));
  }

  // live = re-run while editing (after the first Calculate EMI). An invalid
  // value keeps the last valid results on screen but disables Print.
  function runSimulation(live) {
    var $f = $("#lcEmiForm");
    resetErrorTexts($f);
    var ok = LOS.validate($f);
    var sch = emiScheme();
    var P = parseFloat($("#emiAmount").val()), months = parseFloat($("#emiTenure").val());
    var aMsg = $("#emiAmount").val() !== "" ? amountError(P, sch) : "";
    var tMsg = $("#emiTenure").val() !== "" ? tenureError(months, sch) : "";
    if (aMsg) { setError("#emiAmount", aMsg); ok = false; }
    if (tMsg) { setError("#emiTenure", tMsg); ok = false; }
    if ($("#emiFirstDate").val() && $("#emiStart").val() && $("#emiFirstDate").val() <= $("#emiStart").val()) {
      setError("#emiFirstDate", t("emi.err.firstDate")); ok = false;
    }
    if (!ok) { if (live) $("#emiPrint").prop("disabled", true); return; }

    var freq = $("#emiFreq").val(), type = $("#emiRepayType").val();
    var sim = LC.simulate(P, months, freq, simRate(), type, $("#emiFirstDate").val());
    var rows = sim.rows;
    var total = rows.reduce(function (s, r) { return s + r.amount; }, 0);
    var charges = LD.CHARGES[$("#lcProduct").val()] || [];
    var chargesTotal = charges.reduce(function (s, c) { return s + c.amount; }, 0);

    // Charges
    $("#emiChargesBody").html(charges.map(function (c) {
      return "<tr><td>" + esc(c.type) + '</td><td class="is-num">' + money(c.amount) + "</td></tr>";
    }).join(""));
    $("#emiChargesTotal").text(money(chargesTotal));

    // Simulated details (read-only fields)
    var details = [
      ["emi.financeAmount", money(P)],
      ["emi.instAmount", money(rows[0].amount)],
      ["emi.lastInstAmount", money(rows[rows.length - 1].amount)],
      ["emi.totalPaid", money(total)],
      ["emi.totalInterest", money(rows[rows.length - 1].cumInterest)],
      ["emi.firstDate", fmtDate(rows[0].due)],
      ["emi.lastDate", fmtDate(rows[rows.length - 1].due)],
      ["emi.noInst", String(sim.n)],
      ["emi.irr", (sim.irr * 100).toFixed(6)],
      ["emi.lifeIns", money(0)],
      ["emi.effRate", ((Math.pow(1 + sim.irr, sim.ppy) - 1) * 100).toFixed(4)],
      ["emi.simRate", rateText()]
    ];
    $("#emiSimFields").html(details.map(function (d, i) {
      return '<div class="col-sm-6 col-xl-3"><div class="los-field">' +
        '<label class="los-field__label" for="emiOut' + i + '" data-i18n="' + d[0] + '">' + esc(t(d[0])) + "</label>" +
        '<input class="los-field__control" id="emiOut' + i + '" readonly value="' + esc(d[1]) + '"></div></div>';
    }).join(""));

    // Schedule
    if (!scheduleDt) {
      scheduleDt = $("#emiScheduleTable").losDatatable({
        columns: [
          { key: "no", titleKey: "emi.col.no", num: true },
          { key: "due", titleKey: "emi.col.due", format: fmtDate },
          { key: "amount", titleKey: "emi.col.amount", num: true, format: money },
          { key: "principal", titleKey: "emi.col.principal", num: true, format: money },
          { key: "interest", titleKey: "emi.col.interest", num: true, format: money },
          { key: "balance", titleKey: "emi.col.balance", num: true, format: money },
          { key: "cumPrincipal", titleKey: "emi.col.cumPrincipal", num: true, format: money },
          { key: "cumInterest", titleKey: "emi.col.cumInterest", num: true, format: money }
        ],
        data: [],
        pageSize: 25,
        exportName: "repayment-schedule",
        collapsible: false,
        tableClass: "los-table--compact"
      }).data("losDatatable");
    }
    scheduleDt.setData(rows);

    lastSim = { rows: rows, details: details, charges: charges, chargesTotal: chargesTotal };
    $("#emiResults").prop("hidden", false);
    $("#emiPrint").prop("disabled", false);
    renderBreakdown(LC.breakdown(rows));
    if (!live) $("#emiResults")[0].scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // Loan breakdown: summary list + Principal vs Interest doughnut (LOS.charts)
  function renderBreakdown(b) {
    emiSplit = b;
    $("#emiBreakdownList").html([
      ["emi.instAmount", b.firstInstalment],
      ["emi.col.principal", b.principal],
      ["emi.totalInterest", b.interest],
      ["emi.totalPaid", b.total]
    ].map(function (d) {
      return '<dt data-i18n="' + d[0] + '">' + esc(t(d[0])) + '</dt><dd class="is-num">' + money(d[1]) + "</dd>";
    }).join(""));
    if (!LOS.charts) return;   // Chart.js CDN unavailable: the summary still shows the figures
    // While dragging a slider: no animation, so the chart keeps up with the thumb
    if (LOS.charts.get("emiSplitChart")) LOS.charts.update("emiSplitChart", emiChartMode);
    else LOS.charts.create("emiSplitChart", splitChartConfig);
  }

  function splitChartConfig(ctx) {
    var b = emiSplit || { principal: 0, interest: 0, total: 0 };
    return {
      type: "doughnut",
      data: {
        labels: [ctx.t("emi.col.principal"), ctx.t("emi.col.interest")],
        datasets: [{
          data: [b.principal, b.interest],
          backgroundColor: [ctx.color("blue"), ctx.color("amber")],
          borderColor: ctx.tokens.surface,
          borderWidth: 2,
          hoverOffset: 4
        }]
      },
      options: {
        cutout: "62%",
        plugins: {
          tooltip: {
            callbacks: {
              label: function (item) {
                var tot = emiSplit ? emiSplit.total : 0;   // live value (update() keeps options)
                var pct = tot > 0 ? (item.raw / tot * 100).toFixed(1) : "0.0";
                return " " + item.label + ": " + money(item.raw) + " (" + pct + "%)";
              }
            }
          }
        }
      }
    };
  }

  // Print the simulation + full schedule (browser print / Save as PDF)
  function printSimulation() {
    if (!lastSim) return;
    // Purpose is needed only for the printed simulation (SF-09)
    if (!$("#emiPurpose").val()) {
      setError("#emiPurpose", t("wiz.required"));
      $("#emiPurpose").trigger("focus");
      return;
    }
    function table(head, body) {
      return "<table><thead><tr>" + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        body.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
    }
    var inputs = [
      [t("exp.customerName"), $("#emiName").val()], [t("emi.mobile"), $("#emiMobile").val()],
      [t("lead.product"), $("#emiProduct").val()], [t("lead.subProduct"), $("#emiSubProduct").val()], [t("lead.scheme"), $("#emiScheme").val()],
      [t("emi.purpose"), $("#emiPurpose option:selected").text()], [t("lead.amount"), money($("#emiAmount").val())],
      [t("lead.tenureShort"), $("#emiTenure").val() + " " + t("bi.months")], [t("emi.repayType"), $("#emiRepayType option:selected").text()],
      [t("emi.freq"), $("#emiFreq option:selected").text()], [t("emi.startDate"), fmtDate($("#emiStart").val())],
      [t("emi.fixedRate"), $("#emiFixedRate").val()], [t("emi.varRate"), $("#emiVarRate").val()],
      [t("emi.simRate"), rateText()]
    ];
    var w = window.open("", "_blank");
    if (!w) return;
    w.document.write("<!DOCTYPE html><html dir='" + document.documentElement.dir + "'><head><meta charset='utf-8'><title>" + esc(t("emi.title")) +
      "</title><style>body{font:12px Inter,Arial,sans-serif;margin:24px}h3{margin:18px 0 6px}table{border-collapse:collapse;width:100%}" +
      "th,td{border:1px solid #ccc;padding:5px 8px;text-align:start}th{background:#f1f1f1}</style></head><body>" +
      "<h2>" + esc(t("emi.title")) + "</h2>" +
      table([t("emi.parameter"), t("emi.value")], inputs) +
      "<h3>" + esc(t("emi.charges")) + "</h3>" +
      table([t("emi.chargeType"), t("emi.chargeAmount")], lastSim.charges.map(function (c) { return [c.type, money(c.amount)]; }).concat([[t("emi.total"), money(lastSim.chargesTotal)]])) +
      "<h3>" + esc(t("emi.simulated")) + "</h3>" +
      table([t("emi.parameter"), t("emi.value")], lastSim.details.map(function (d) { return [t(d[0]), d[1]]; })) +
      "<h3>" + esc(t("emi.schedule")) + "</h3>" +
      table(["emi.col.no", "emi.col.due", "emi.col.amount", "emi.col.principal", "emi.col.interest", "emi.col.balance", "emi.col.cumPrincipal", "emi.col.cumInterest"].map(t),
        lastSim.rows.map(function (r) {
          return [r.no, fmtDate(r.due), money(r.amount), money(r.principal), money(r.interest), money(r.balance), money(r.cumPrincipal), money(r.cumInterest)];
        })) +
      "</body></html>");
    w.document.close();
    w.focus();
    w.print();
  }

  /* ------------------------------------------------- Save + convert (one action) */
  function showLeadId(id) {
    $("#lcLeadIdChip").prop("hidden", !id).text(id ? tf("lc.leadIdChip", { id: id }) : "");
  }

  // Save the lead, then open its Basic Info; conversion happens there on Submit (SF-47)
  function saveAndOpen() {
    if (!state.searched) { hardAlert("dd.alert.notPerformed"); return; }
    // The hidden Customer / Business Details panel is not validated
    if (!validate($form.children().not("#lcCustPanel"))) {
      LOS.toast({ type: "error", title: t("nav.sales.leadCreation"), message: t("pd.fixErrors") });
      return;
    }
    var key = hardAlertKey();
    if (key) { hardAlert(key); return; }

    var data = collect();
    if (state.source) $.extend(data, state.source);
    data.id = state.leadId || null;
    if (!state.leadId) data.createdBy = LD.currentUser();
    var lead;
    if (state.mode === "reinit") {
      lead = LD.store.reinitiate(state.reinitFrom, data);
      if (!lead) { LOS.toast({ type: "error", title: t("nav.sales.leadCreation"), message: tf("lc.notFound", { id: state.reinitFrom }) }); return; }
    } else {
      lead = LD.store.save(data);
    }
    state.leadId = lead.id;
    state.mode = "edit";
    // Back from Basic Info returns to this lead
    window.history.replaceState(null, "", "lead-creation.html?id=" + lead.id);
    window.location.href = "lead-basic-info.html?lead=" + encodeURIComponent(lead.id);
  }

  /* ---------------------------------------------------------------- Modes */
  // Link to another lead on this screen (re-initiated pairs, SF-04)
  function leadLink(id) {
    return '<a href="lead-creation.html?id=' + encodeURIComponent(id) + '">' + esc(String(id)) + "</a>";
  }
  // tf() result with {link} replaced by a lead link (everything else escaped)
  function msgWithLink(key, vars, id) {
    return esc(tf(key, $.extend({}, vars, { link: "\u0000" }))).replace("\u0000", leadLink(id));
  }
  function showReinitFrom(lead) {
    modeAlert("info", "lc.reinitFromTitle", null, msgWithLink("lc.reinitFromMsg", {}, lead.reinitFrom));
  }

  function modeAlert(variant, titleKey, msg, html) {
    // The alert icon follows the tone class (_feedback.scss)
    $("#lcModeAlert").attr("class", "los-alert los-alert--" + variant + " mb-3").prop("hidden", false);
    $("#lcModeTitle").attr("data-i18n", titleKey).text(t(titleKey));
    if (html) $("#lcModeMsg").html(" " + html); else $("#lcModeMsg").text(" " + msg);
  }

  // Rejected / converted leads: everything read-only
  function setViewMode(lead) {
    state.mode = "view";
    $form.find("input, select, textarea, .los-field__search").prop("disabled", true);
    refreshCombos();
    $("[data-lc-edit]").prop("hidden", true);
    $("[data-los-panels-toggle]").prop("hidden", false);
    showLeadId(lead.id);
    if (lead.status === "rejected" && lead.reinitTo) {
      // Already re-initiated: point to the new lead, no second Re-Initiate
      modeAlert("warning", "lc.viewRejected", null,
        msgWithLink("lc.viewReinitMsg", { date: fmtDate(lead.rejectedOn), reason: lead.rejectReason }, lead.reinitTo));
      $("[data-lc-back]").attr("href", "rejected-lead-list.html");
    } else if (lead.status === "rejected") {
      modeAlert("warning", "lc.viewRejected", tf("lc.viewRejectedMsg", { date: fmtDate(lead.rejectedOn), reason: lead.rejectReason }));
      $("#lcReinitiate").prop("hidden", false).attr("href", "lead-creation.html?reinit=" + encodeURIComponent(lead.id));
      $("[data-lc-back]").attr("href", "rejected-lead-list.html");
    } else {
      modeAlert("info", "lc.viewConverted", tf("lc.viewConvertedMsg", { app: lead.appId, stage: lead.stage }));
      $("#lcOpenApp").prop("hidden", false).attr("href", "app-overview.html?app=" + encodeURIComponent(lead.appId));
    }
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    $form = $("#lcForm");
    var today = LD.today();
    $("#lcDob, #lcRegDate").attr("max", today);

    // Required Amount currency: region-pack list, first = default
    var $cur = $("#lcCurrency").empty();
    LD.CURRENCIES.forEach(function (c, i) { $cur.append(new Option(c, c, i === 0, i === 0)); });

    // Dedupe results table (radio = record for the footer Populate)
    dedupeDt = $("#lcDedupeTable").losDatatable({
      selectable: false, rowDrag: false, // one customer is picked with the radio
      columns: [
        { key: "key", titleKey: "dd.col.select", sortable: false, format: function () { return ""; },
          render: function (v, row) {
            if (isBlacklisted(row)) return "";   // blacklisted customer: cannot be picked
            return '<label class="los-check los-check--radio"><input type="radio" class="los-check__input" name="lcDedupeSel" value="' + esc(v) + '"' +
              (state.selectedKey === v ? " checked" : "") + ' aria-label="' + esc(t("dt.selectRow")) + '"></label>';
          } },
        { key: "leadId", titleKey: "ll.col.leadId" },
        { key: "appId", titleKey: "dd.col.appId" },
        { key: "cif", titleKey: "dd.col.cif" },
        { key: "name", titleKey: "dd.col.name" },
        { key: "idType", titleKey: "lead.idType", format: function (v) { return v ? t("lead.idType." + v) : ""; } },
        { key: "idNumber", titleKey: "lead.idNumber" },
        { key: "mobile", titleKey: "dd.col.mobile" },
        { key: "email", titleKey: "lead.email" },
        { key: "stage", titleKey: "dd.col.stage",
          render: function (v) {
            if (!v) return "";
            var bad = v === "Rejected" || v === "Declined";
            return bad ? '<span class="los-status los-status--plain los-status--danger">' + esc(t("dd.stage.rejected")) + "</span>"
              : v === "Lead" ? esc(t("dd.stage.lead")) : esc(v);
          },
          format: function (v) { return v === "Rejected" ? t("dd.stage.rejected") : v === "Lead" ? t("dd.stage.lead") : v; } },
        { key: "custStatus", titleKey: "dd.col.custStatus",
          render: function (v) {
            return v ? '<span class="los-status los-status--plain los-status--' + (v === "Active" ? "success" : "danger") + '">' + esc(v) + "</span>" : "";
          } },
        { key: "branch", titleKey: "lead.branch" },
        { key: "origin", titleKey: "dd.col.origin" },
        { key: "exposure", titleKey: "dd.col.actions", sortable: false, format: function () { return ""; },
          render: function (v, row) {
            return '<span class="los-table__actions">' +
              '<button type="button" class="los-btn los-btn--link los-btn--sm" data-lc-exposure="' + esc(row.key) + '">' + esc(t("dd.exposureLink")) + "</button>" +
              (isBlacklisted(row) ? "" : '<button type="button" class="los-btn los-btn--link los-btn--sm" data-lc-populate="' + esc(row.key) + '">' + esc(t("lead.populate")) + "</button>") + "</span>";
          } }
      ],
      data: [],
      pageSize: 5,
      toolbar: false,
      collapsible: false,
      tableClass: "los-table--compact",
      rowClass: function (row) { return isBlacklisted(row) ? "is-exception" : ""; }
    }).data("losDatatable");

    $("#lcDedupeTable")
      .on("change", "input[name=lcDedupeSel]", function () { state.selectedKey = this.value; })
      .on("click", "[data-lc-exposure]", function () { openExposure(rowByKey(this.getAttribute("data-lc-exposure"))); })
      .on("click", "[data-lc-populate]", function () {
        // Row Populate = pick this row, then the same flow as the message's Populate
        state.selectedKey = this.getAttribute("data-lc-populate");
        $("#lcDedupeTable input[name=lcDedupeSel]").each(function () { this.checked = this.value === state.selectedKey; });
        populateAndOpen();
      });

    /* ---- Cascades + field behaviour */
    $("#lcCategory").on("change", syncCategory);
    $("#lcProduct").on("change", function () { syncSubProducts(); if (state.searched) renderDedupeAlerts(); });
    $("#lcSubProduct").on("change", syncSchemes);
    $("#lcScheme").on("change", syncLimits);
    $("#lcSource").on("change", syncSource);
    $("#lcReferralBy").on("change", syncReferral);
    $("#lcIdType").on("change", syncIdType);
    // Tenure unit: re-check a tenure already shown in error
    $("#lcTenureUnit").on("change", function () {
      var $scope = $("#lcTenure").closest(".los-field").parent();
      if (!$scope.find(".los-field--error").length) return;
      resetErrorTexts($scope);
      LOS.validate($scope);
      checkCustom($scope);
    });
    $("#lcDob").on("change input", calcAge);

    // Numbers only: phones, TIN No, ID Number when the ID Type is TIN
    $form.on("input", "[data-lc-phone]", function () {
      var clean = this.value.replace(/\D/g, "");
      if (clean !== this.value) this.value = clean;
    });
    $form.on("input", "#lcTin", function () {
      var clean = RG.cleanTaxId(this.value);
      if (clean !== this.value) this.value = clean;
    });
    $("#lcIdNumber").on("input", function () {
      if (!taxType()) {
        // Region-pack format: drop characters the type doesn't allow (Aadhaar: digits only)
        var type = $("#lcIdType").val();
        if (ID && type) { var c = ID.clean(type, this.value); if (c !== this.value) this.value = c; }
        return;
      }
      var clean = RG.cleanTaxId(this.value);
      if (clean !== this.value) this.value = clean;
      $("#lcTin").val(clean);
    });
    // Phone fields: the shared required-error clearing looks at the group's first control
    $form.on("input", "[data-lc-phone]", function () {
      if (this.value) $(this).removeAttr("aria-invalid").closest(".los-field").removeClass("los-field--error");
    });

    $form.on("input change", "[data-lc-dedupe]", invalidateSearch);

    /* ---- Actions */
    $("#lcSearch").on("click", runSearch);
    $("#lcMatchYes").on("click", function () {
      state.matches = state.pending;
      // First selectable record pre-selected (Populate default; a radio group needs
      // one checked). Blacklisted customers have no radio.
      var first = state.matches.filter(function (r) { return !isBlacklisted(r); })[0];
      state.selectedKey = first ? first.key : null;
      setSearched(true);
      renderDedupe();
    });
    // Calculate EMI button removed from the page (2026-12-10): openEmi() is kept for the Loan Simulator modal
    // Dedupe result message: Create Lead (no match) / Populate (selected match), then save + open Basic Info
    $("#lcDedupeAlerts")
      // Create Lead = new customer: no longer populated from a match
      .on("click", "#lcCreateLead", function () { state.source = { populatedFrom: "", cif: "", sourceLead: "" }; saveAndOpen(); })
      .on("click", "#lcPopulate", populateAndOpen);

    /* ---- Exposure + simulator */
    $("#lcExpStatus").on("change", renderExposure);
    $("#emiRepayType").on("change", syncRepayHelp);
    $("#emiStart, #emiFreq").on("change", function () {
      if ($("#emiStart").val()) $("#emiFirstDate").val(addPeriods($("#emiStart").val(), $("#emiFreq").val(), 1));
    });
    // Enter in a field just recalculates (results are live; there is no Calculate button)
    $("#lcEmiForm").on("submit", function (e) { e.preventDefault(); runSimulation(true); });
    // Typing / selecting: recalculate after a short pause, with the chart animating
    var liveSim = LOS.util.debounce(function () { emiChartMode = undefined; runSimulation(true); }, 300);
    $("#emiAmount, #emiTenure, #emiRepayType, #emiFreq, #emiStart, #emiFirstDate").on("input change", liveSim);
    $("#emiAmount, #emiTenure").on("input change", syncSliders);
    // Dragging: recalculate almost at once, chart without animation
    var dragSim = LOS.util.debounce(function () { emiChartMode = "none"; runSimulation(true); }, 60);
    $("#emiAmountRange").on("input", function () { $("#emiAmount").val(this.value); syncSliders(); dragSim(); });
    $("#emiTenureRange").on("input", function () { $("#emiTenure").val(this.value); syncSliders(); dragSim(); });
    $("#emiRateRange").on("input", function () { syncSliders(); dragSim(); });
    $("#emiRateReset").on("click", function () {
      $("#emiRateRange").val(emiScheme().rate);
      syncSliders();
      emiChartMode = undefined;
      runSimulation(true);
    });
    $("#emiPurpose").on("change", function () {
      if (this.value) $(this).removeAttr("aria-invalid").closest(".los-field").removeClass("los-field--error");
    });
    $(document).on("los:languagechange", function () { if ($("#lcEmiModal").hasClass("show")) syncSliders(); });
    $("#emiPrint").on("click", printSimulation);

    /* ---- Open mode (?id= / ?reinit=) */
    var params = new URLSearchParams(window.location.search);
    var id = params.get("id"), reinit = params.get("reinit");
    var lead = LD.store.get(reinit || id);
    syncSubProducts();
    syncAll();
    setSearched(false);

    if (lead && reinit && lead.status === "rejected" && !lead.reinitTo) {
      // No Lead ID yet: Convert To App creates a new lead linked to this one (SF-04)
      state.mode = "reinit";
      state.reinitFrom = lead.id;
      fill(lead);
      modeAlert("info", "lc.reinitTitle", tf("lc.reinitMsg", { id: lead.id }));
      $("[data-lc-back]").attr("href", "rejected-lead-list.html");
    } else if (lead) {
      fill(lead);
      if (lead.status === "active") {
        state.mode = "edit";
        state.leadId = lead.id;
        showLeadId(lead.id);
        if (lead.reinitFrom) showReinitFrom(lead);
      } else {
        setViewMode(lead);
      }
    } else if (id || reinit) {
      LOS.toast({ type: "warning", title: t("nav.sales.leadCreation"), message: tf("lc.notFound", { id: id || reinit }) });
    }
    syncDedupeUi();

    /* ---- Reset (SF-53): back to the start without the menu. A new lead goes blank;
     *      an opened or re-initiated lead goes back to its saved values (OQ-66).
     *      Asks first when something was entered or searched. */
    var baseline = $form.serialize();
    function resetPage() {
      state.populating = true;
      $form[0].reset();
      syncSubProducts();
      syncAll();
      state.populating = false;
      if (lead && (state.mode === "edit" || state.mode === "reinit")) fill(lead);
      resetErrorTexts($form);
      $form.find(".los-field--error").removeClass("los-field--error").find("[aria-invalid]").removeAttr("aria-invalid");
      state.matches = [];
      state.pending = [];
      state.selectedKey = null;
      setSearched(false);
      $("#lcDedupePanel").prop("hidden", true);
      window.scrollTo(0, 0);
      $("#lcIdType").trigger("focus");
    }
    $("#lcReset").on("click", function () {
      if (state.searched || $form.serialize() !== baseline) window.bootstrap.Modal.getOrCreateInstance($("#lcResetModal")[0]).show();
      else resetPage();
    });
    $("#lcResetYes").on("click", resetPage);
  });

})(window.jQuery, window);
