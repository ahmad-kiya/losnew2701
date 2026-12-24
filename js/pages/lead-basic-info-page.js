/* =============================================================================
 * PAGE — Lead Basic Info · SF-48, SF-49, SF-65, SF-66, SF-134, SF-135
 * -----------------------------------------------------------------------------
 *   lead-basic-info.html?lead=ID   summary of a saved lead, opened by Create Lead /
 *                                  Populate on Lead Creation (SF-47)
 *   lead-basic-info.html?app=ID    read-only customer view of a converted
 *                                  application (SF-66; no longer opened from the
 *                                  Inbox, which goes to Basic Details, SF-136)
 *
 * ?lead= on an open Individual lead of a new customer (Create Lead): Customer
 * Details has editable Name Title, Surname / Last Name, First Name, Mobile Number
 * (code + number) and Gender (SF-65), prefilled from the lead, required and
 * checked on Submit, saved to the lead just before it converts.
 * Existing customer (lead filled by Populate, SF-134): Customer Details are
 * read-only like Lead Details, and a read-only Employment Details panel shows
 * the customer's employment from the customer master (LOS_LEAD.employmentOf).
 * Save (open, editable leads only; SF-135): checks and saves the edited
 * customer fields to the lead, shows a message, and stays on the page.
 * Submit asks "Do you want to convert this lead to App?": Cancel keeps the page;
 * Yes converts the lead (allocated to the converting user, OQ-63) and opens the
 * Inbox, which shows the new application; its link opens Basic Details (SF-50, SF-136).
 * Converted, rejected or unknown leads show a message and no Submit.
 * Cancel (open lead, in place of the bottom Back): at the start of the footer;
 * leaves for the Lead List without saving, asking "Discard changes?" first when
 * a customer field was edited and not saved.
 *
 * ?app=: every field read-only; Back → Inbox; Submit clears reviewPending
 * (OQ-80) and opens the application's Basic Details (basic-info.html).
 * Data: js/pages/lead-data.js (LOS_LEAD).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  // One-time message for the Inbox after a conversion (read by inbox-page.js)
  var FLASH_KEY = "los.inbox.flash";

  function tf(key, vars) {
    return t(key).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function fmtDate(iso) { return iso ? window.LOS_REGION.fmt.date(iso) : ""; }   // DD-MM-YYYY (region pack)
  function name(list, code) {
    var x = (list || []).filter(function (o) { return o.code === code; })[0];
    return x ? x.name : "";
  }
  // Coded value → translated description ("" when empty)
  function coded(prefix, v) { return v ? t(prefix + v) : ""; }
  function phone(cc, no) { return no ? [cc, no].filter(Boolean).join(" ") : ""; }

  var lead = null;
  var params = new URLSearchParams(window.location.search);
  var appMode = params.has("app");          // read-only customer view (SF-66)
  // Edits not yet saved; kept across a language change (render rebuilds the panels)
  var draft = {};

  // SF-65: editable on an open Individual lead of a new customer; an existing
  // (populated) customer is read-only (SF-134)
  function editable(l) { return !appMode && l.status === "active" && l.category === "individual" && !LD.isPopulated(l); }
  // { k: lead property, id, label key, type, options() → [[value, text]] }
  function coded2(prefix, list) { return function () { return list.map(function (c) { return [c, t(prefix + c)]; }); }; }
  var FIELDS = [
    { k: "title", id: "lbiTitle", label: "lead.nameTitle", type: "select", options: coded2("lead.title.", LD.TITLES) },
    { k: "surname", id: "lbiSurname", label: "lead.surname", type: "alpha" },
    { k: "firstName", id: "lbiFirstName", label: "lead.firstName", type: "alpha" },
    { k: "mobile", id: "lbiMobile", label: "lbi.mobileNumber", type: "phone", cc: "mobileCc", ccId: "lbiMobileCc" },
    { k: "gender", id: "lbiGender", label: "lead.gender", type: "select", options: coded2("lead.gender.", LD.GENDERS) }
  ];
  var ALPHA = /^[\p{L}][\p{L} .'\-]*$/u;   // same rule as Lead Creation (data-lc-alpha)
  var PHONE = /^\d{7,10}$/;                 // same rule as Lead Creation (data-lc-phone)

  /* ------------------------------------------------------------ Sections */
  // Lead + Customer / Business Details only: Identification & Contact, Product & Loan
  // and Lead Source panels removed on request (2026-12-11); the mobile shows in the
  // Customer / Business panel instead. Date of Birth and Nationality not shown either.
  // [labelKey, value]; empty values are left out
  function sections(l) {
    var ind = l.category === "individual", edit = editable(l);
    var list = [
      { id: "Lead", titleKey: "lbi.sec.lead", facts: [
        ["lead.appType", coded("lead.appType.", l.appType)],
        ["lead.branch", LD.branchName(l.branch)],
        ["lead.category", coded("lead.category.", l.category)],
        ["lead.custType", coded("lead.custType.", l.customerType)],
        ["lead.leadType", coded("lead.type.", l.leadType)],
        ["ll.col.createdBy", l.createdBy],
        ["ll.col.createdOn", fmtDate(l.createdOn)]
      ] },
      ind
        ? { id: "Customer", titleKey: "lbi.sec.customer", facts: [
          ["lead.nameTitle", edit ? "" : coded("lead.title.", l.title)],
          ["lead.surname", edit ? "" : l.surname],
          ["lead.firstName", edit ? "" : l.firstName],
          ["lead.otherName", l.otherName],
          ["lead.alias", l.alias],
          ["lbi.mobileNumber", edit ? "" : phone(l.mobileCc, l.mobile)],
          ["lead.gender", edit ? "" : coded("lead.gender.", l.gender)]
        ], fields: edit ? FIELDS : null }
        : { id: "Business", titleKey: "lbi.sec.business", facts: [
          ["lead.companyName", l.companyName],
          ["lead.companyType", name(LD.COMPANY_TYPES, l.companyType)],
          ["lead.businessType", name(LD.BUSINESS_TYPES, l.businessType)],
          ["lead.regDate", fmtDate(l.regDate)],
          ["lead.regCountry", l.regCountry],
          ["lead.regNo", l.regNo],
          ["lbi.mobileNumber", phone(l.mobileCc, l.mobile)],
          ["lead.risk", coded("lead.risk.", l.risk)],
          ["lead.riskReason", l.riskReason]
        ] }
    ];
    // Existing customer: employment from the customer master, read-only (SF-134)
    if (ind && LD.isPopulated(l)) list.push(employmentSection(LD.employmentOf(l)));
    return list;
  }

  function employmentSection(e) {
    var exp = e && e.doj ? window.LOS_INCOME.experience(e.doj) : null;
    return { id: "Employment", titleKey: "bi.sec.employment", note: e ? "" : "inc.noEmployment", facts: e ? [
      ["bi.empNature", coded("bi.emp.", e.nature)],
      ["bi.employer", e.employer],
      ["emp.position", e.position],
      ["emp.type", coded("emp.type.", e.empType)],
      ["emp.doj", fmtDate(e.doj)],
      ["emp.experience", exp === null ? "" : window.LOS_REGION.fmt.number(exp)],
      ["bi.income", e.income ? window.LOS_REGION.fmt.money(e.income, true) : ""]
    ] : [] };
  }

  // Editable customer inputs (Customer Details, SF-65)
  function val(k) { return draft[k] !== undefined ? draft[k] : (lead[k] || ""); }
  function optionsHtml(list, v) {
    return list.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");
  }
  function controlHtml(f) {
    var v = String(val(f.k)), common = ' id="' + f.id + '" name="' + f.k + '" data-lbi-field="' + f.k + '" required';
    if (f.type === "select") {
      return '<select class="los-field__control"' + common + ">" +
        '<option value="">' + esc(t("pd.select")) + "</option>" + optionsHtml(f.options(), v) + "</select>";
    }
    if (f.type === "phone") {
      var cc = String(val(f.cc) || LD.PHONE_CODES[0]);
      return '<div class="los-field__group">' +
        '<select class="los-field__control flex-grow-0 flex-shrink-0 w-25" id="' + f.ccId + '" name="' + f.cc + '" data-lbi-field="' + f.cc + '"' +
          ' aria-label="' + esc(t("lead.countryCode")) + '">' + optionsHtml(LD.PHONE_CODES.map(function (c) { return [c, c]; }), cc) + "</select>" +
        '<input class="los-field__control"' + common + ' type="tel" inputmode="numeric" maxlength="10" autocomplete="off"' +
          ' placeholder="' + esc(t(f.label)) + '" value="' + esc(v) + '">' +
        "</div>";
    }
    return '<input class="los-field__control"' + common + ' maxlength="100" autocomplete="off"' +
      ' placeholder="' + esc(t(f.label)) + '" value="' + esc(v) + '">';
  }
  function fieldsHtml(fields) {
    return '<div class="row g-3 mb-2">' + fields.map(function (f) {
      return '<div class="col-sm-6 col-xl-3"><div class="los-field">' +
        '<label class="los-field__label" for="' + f.id + '"><span>' + esc(t(f.label)) + '</span><span class="los-field__req">*</span></label>' +
        controlHtml(f) +
        '<div class="los-field__meta"><span class="los-field__error"></span></div>' +
      "</div></div>";
    }).join("") + "</div>";
  }

  function panelHtml(sec) {
    var items = sec.facts.filter(function (f) { return f[1] !== undefined && f[1] !== null && f[1] !== ""; });
    if (!items.length && !sec.fields && !sec.note) return "";
    var body = "lbi" + sec.id + "Body", title = "lbi" + sec.id + "Title";
    return '<section class="los-panel los-panel--tinted mb-2" aria-labelledby="' + title + '">' +
      '<header class="los-panel__head">' +
        '<h2 class="los-panel__title" id="' + title + '">' + esc(t(sec.titleKey)) + "</h2>" +
        '<button type="button" class="los-panel__toggle" data-bs-toggle="collapse" data-bs-target="#' + body + '" aria-expanded="true" aria-controls="' + body + '">' +
          '<span data-i18n="pd.hide">' + esc(t("pd.hide")) + "</span>" +
          LOS.icon("expand_more", { cls: "los-panel__chevron" }) +
        "</button>" +
      "</header>" +
      '<div class="collapse show" id="' + body + '"><div class="los-panel__body">' +
        (sec.fields ? fieldsHtml(sec.fields) : "") +
        (sec.note ? '<p class="small text-body-secondary mb-0">' + esc(t(sec.note)) + "</p>" : "") +
        (items.length ? '<dl class="app-facts mb-0">' + items.map(function (f) {
          return '<div class="app-facts__item"><dt>' + esc(t(f[0])) + "</dt><dd>" + esc(String(f[1])) + "</dd></div>";
        }).join("") + "</dl>" : "") +
      "</div></div></section>";
  }

  function render() {
    if (!lead) return;
    // Keep the open / closed state of each panel across a language change
    var closed = $("#lbiPanels .collapse").not(".show").map(function () { return this.id; }).get();
    $("#lbiPanels").html(sections(lead).map(panelHtml).join(""));
    closed.forEach(function (id) {
      $("#" + id).removeClass("show");
      $('[data-bs-target="#' + id + '"]').attr("aria-expanded", "false").addClass("collapsed")
        .find("[data-i18n]").attr("data-i18n", "pd.showAll").text(t("pd.showAll"));
    });
    $("#lbiLeadIdChip").prop("hidden", false).text(tf("lc.leadIdChip", { id: lead.id }));
  }

  /* ---------------------------------------------------------- Messages */
  function showAlert(html) {
    $("#lbiAlertMsg").html(html);
    $("#lbiAlert").prop("hidden", false);
    $("#lbiSubmit").prop("hidden", true);
  }
  function syncAlert() {
    if (appMode) {
      if (!lead) showAlert(esc(tf("lbi.appNotFound", { id: params.get("app") || "\u2014" })));
      return;
    }
    if (!lead) { showAlert(esc(tf("lbi.notFound", { id: params.get("lead") || "\u2014" }))); return; }
    if (lead.status === "converted") {
      var link = '<a href="basic-info.html?app=' + encodeURIComponent(lead.appId) + '">' + esc(String(lead.appId)) + "</a>";
      showAlert(esc(tf("lbi.alreadyConverted", { app: "\u0000" })).replace("\u0000", link));
    } else if (lead.status !== "active") {
      showAlert(esc(tf("lbi.notOpen", { id: lead.id })));
    }
  }

  /* ------------------------------------------------------ Field checks */
  function setError(input, key) {
    $(input).attr("aria-invalid", "true").closest(".los-field").addClass("los-field--error")
      .find(".los-field__error").text(t(key));
  }
  function clearError(input) {
    $(input).removeAttr("aria-invalid").closest(".los-field").removeClass("los-field--error");
  }
  /** Error key for one field value, or "" (plain rule, no DOM) */
  function fieldError(f, v) {
    if (!v) return "wiz.required";
    if (f.type === "alpha" && !ALPHA.test(v)) return "lead.err.alpha";
    if (f.type === "phone" && !PHONE.test(v)) return "lead.err.mobile";
    return "";
  }
  /** Marks the fields; returns true when all are valid */
  function validateFields() {
    var $first = null;
    FIELDS.forEach(function (f) {
      var el = document.getElementById(f.id);
      if (!el) return;
      var key = fieldError(f, String(el.value).trim());
      clearError(el);
      if (!key) return;
      setError(el, key);
      if (!$first) $first = $(el);
    });
    if (!$first) return true;
    var $c = $first.closest(".collapse");
    if ($c.length && !$c.hasClass("show")) window.bootstrap.Collapse.getOrCreateInstance($c[0], { toggle: false }).show();
    $first.trigger("focus");
    return false;
  }

  /* ------------------------------------------------------------ Convert */
  // Writes the edited customer fields to the lead (Save, and before a conversion)
  function saveFields() {
    var patch = { id: lead.id }, changed = false;
    $("[data-lbi-field]").each(function () {
      var k = this.getAttribute("data-lbi-field"), v = String(this.value).trim();
      patch[k] = v;
      if (v !== (lead[k] || "")) changed = true;
    });
    if (changed) lead = LD.store.save(patch);
    draft = {};
  }

  // Save button: keeps the edits on the open lead and stays on the page (no conversion)
  function save() {
    if (!validateFields()) return;
    saveFields();
    LOS.toast({ type: "success", title: t("pd.save"), message: tf("lbi.saved", { id: lead.id }) });
  }

  // Cancel: an edited, unsaved field asks first
  var LIST = "lead-list.html";
  function dirty() {
    return Object.keys(draft).some(function (k) { return String(draft[k]).trim() !== (lead[k] || ""); });
  }
  function cancel() {
    if (lead && dirty()) window.bootstrap.Modal.getOrCreateInstance($("#lbiCancelModal")[0]).show();
    else window.location.href = LIST;
  }

  function convert() {
    // Save edited customer fields first, so the application and the lists show them
    saveFields();
    var done = LD.store.convert([lead.id])[0];
    window.bootstrap.Modal.getOrCreateInstance($("#lbiConfirmModal")[0]).hide();
    if (!done) return;
    try {
      window.sessionStorage.setItem(FLASH_KEY, JSON.stringify({ lead: lead.id, app: done.appId, officer: done.officer }));
    } catch (e) { /* private mode */ }
    window.location.href = "inbox.html";
  }

  /* ------------------------------------------------- Read-only app view */
  // SF-66: breadcrumb Sales › Inbox › Customer Details; Back → Inbox
  function initAppView() {
    $("[data-lbi-back]").attr("href", "inbox.html");
    $("#lbiCrumbs").html(
      '<li class="breadcrumb-item" data-i18n="nav.sales">' + esc(t("nav.sales")) + "</li>" +
      '<li class="breadcrumb-item"><a href="inbox.html" data-i18n="nav.sales.inbox">' + esc(t("nav.sales.inbox")) + "</a></li>" +
      '<li class="breadcrumb-item active" aria-current="page" data-i18n="lc.custDetails">' + esc(t("lc.custDetails")) + "</li>");
    $("#lbiH1").attr("data-i18n", "lc.custDetails").text(t("lc.custDetails"));
    $("#lbiAppChip").prop("hidden", !lead).text(lead ? tf("lbi.appChip", { app: lead.appId }) : "");
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    lead = appMode ? LD.store.byApp(params.get("app")) : (params.get("lead") ? LD.store.get(params.get("lead")) : null);
    if (appMode) initAppView();
    else if (lead) $("[data-lbi-back]").attr("href", "lead-creation.html?id=" + encodeURIComponent(lead.id));
    render();
    syncAlert();
    $("#lbiSave").prop("hidden", !(lead && editable(lead)));
    // Lead creation (open lead): Cancel at the start instead of the bottom Back
    var creating = !appMode && !!lead && lead.status === "active";
    $("#lbiCancel").prop("hidden", !creating);
    $("#lbiBackBottom").prop("hidden", creating);

    $("#lbiPanels").on("input change", "[data-lbi-field]", function () {
      draft[this.getAttribute("data-lbi-field")] = this.value;
      if (String(this.value).trim()) clearError(this);
    });
    // Mobile: digits only
    $("#lbiPanels").on("input", "#lbiMobile", function () {
      var clean = this.value.replace(/\D/g, "");
      if (clean !== this.value) { this.value = clean; draft.mobile = clean; }
    });
    $("#lbiSubmit").on("click", function () {
      if (appMode) {
        LD.store.markReviewed(lead.appId);
        window.location.href = "basic-info.html?app=" + encodeURIComponent(lead.appId);
        return;
      }
      if (!validateFields()) return;
      window.bootstrap.Modal.getOrCreateInstance($("#lbiConfirmModal")[0]).show();
    });
    $("#lbiSave").on("click", save);
    $("#lbiConfirmYes").on("click", convert);
    $("#lbiCancel").on("click", cancel);
    $("#lbiCancelYes").on("click", function () { window.location.href = LIST; });
    $(document).on("los:languagechange", function () {
      render();
      syncAlert();
      if (appMode) initAppView();
    });
  });

})(window.jQuery, window);
