/* =============================================================================
 * PAGE — Address Details (views/address-details.html?app=…&c=…)
 * BRD §15.4.2 · SF-36 (screen), SF-37 (contact), SF-38 (Town Master),
 * SF-39 (rules)
 * -----------------------------------------------------------------------------
 * Every address of each customer of the open application (companies too) and
 * one contact block per customer. Customer Type picks the customer (c = index
 * in LOS_APP.summary().applicants). Exactly one address is the Current Mailing
 * Address (OQ-55). Town/City comes from the Town Master and gives the
 * province. Rules and masters: LOS_ADDRESS (address-data.js).
 * Data: LOS_APP.summary().applicants[c] (addresses, contact: saved record or
 * lead / demo data) → LOS_ADDRESS.store.
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/addresses.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, AD = window.LOS_ADDRESS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  // Contact block: record field ↔ control id
  var CONTACT = { email: "adEmail", workEmail: "adWorkEmail", mobileCc: "adMobileCc", mobile: "adMobile",
    altCc: "adAltCc", alt: "adAlt", workCc: "adWorkCc", workPhone: "adWorkPhone", remarks: "adRemarks" };

  var v, applicants, idx = 0, rec, editing = null, sub, dt, flow;

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function customer() { return applicants[idx]; }
  function list() { return rec.addresses; }
  function find(id) { return list().filter(function (r) { return String(r.id) === String(id); })[0] || null; }
  function townName(code) { var tw = AD.town(code); return tw ? tw.name : ""; }
  function provinceLabel(code) { var tw = AD.town(code); return tw ? t("addr.prov." + tw.province) : ""; }

  /* ------------------------------------------------------------ Options */
  function options($sel, codes, label, withBlank) {
    var cur = $sel.val();
    $sel.html((withBlank ? '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" : "") + codes.map(function (c) {
      var l = label(c);
      return '<option value="' + esc(c) + '"' + (l.key ? ' data-i18n="' + l.key + '"' : "") + ">" + esc(l.text) + "</option>";
    }).join(""));
    if (cur) $sel.val(cur);
  }
  var keyed = function (prefix) { return function (c) { return { key: prefix + c, text: t(prefix + c) }; }; };
  var plain = function (c) { return { text: c }; };

  function fillLists() {
    var r = AD.region();
    options($("#adType"), AD.TYPES, keyed("addr.type."), true);
    options($("#adResidence"), AD.RESIDENCE, keyed("addr.res."), true);
    options($("#adCountry"), r.countries, keyed("addr.country."), true);
    // Town names are proper nouns (not translated)
    var town = $("#adTown").val() || "";
    $("#adTown").html('<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" + r.towns.map(function (x) {
      return '<option value="' + esc(x.code) + '">' + esc(x.name) + "</option>";
    }).join("")).val(town);
    $("#adMobileCc, #adAltCc, #adWorkCc").each(function () { options($(this), r.dialCodes, plain, false); });
  }

  function fillCustomers() {
    $("#adCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  /* ------------------------------------------------------------- Editor */
  function syncType() {
    LOS.toggleFields($("[data-ad-residence]"), AD.needsResidence($("#adType").val()));
  }
  function syncTown() {
    $("#adProvince").val(provinceLabel($("#adTown").val()));
  }
  /** Editor defaults: the first address is the mailing address; the pack's country */
  function defaults() {
    $("#adMailing").val(list().length ? "no" : "yes");
    $("#adCountry").val(AD.region().country);
    syncType();
    syncTown();
  }

  function setEditing(r) {
    editing = r ? r.id : null;
    $("#adForm [data-subform-update]").prop("disabled", !r);
    $("#adEditing").prop("hidden", !r).text(r ? t("fin.editing").replace("{n}", list().indexOf(r) + 1) : "");
  }
  function resetEditor() { setEditing(null); defaults(); }

  /** Editor values → address; rule errors shown on the fields */
  function record(values, id) {
    var r = {
      id: id, type: values.type, mailing: values.mailing === "yes",
      residence: AD.needsResidence(values.type) ? values.residence || "" : "",
      line1: values.line1, line2: values.line2, line3: values.line3, street: values.street,
      town: values.town, country: values.country, postal: values.postal, latLng: values.latLng
    };
    var e = AD.checkAddress(r, list());
    LOS.fieldError($("#adType"), e.type === "addr.duplicate" ? e.type : "");
    if (e.type === "addr.duplicate") { $("#adType").trigger("focus"); return null; }
    return Object.keys(e).length ? null : r;
  }

  /** After add / update / delete: exactly one mailing address (OQ-55) */
  function placeMailing(r, keepId) {
    if (r && r.mailing) AD.setMailing(list(), r.id);
    else if (r && keepId !== undefined && String(keepId) === String(r.id)) {
      // The mailing address was switched off: the next address takes over
      var other = list().filter(function (x) { return String(x.id) !== String(r.id); })[0];
      if (other) AD.setMailing(list(), other.id); else r.mailing = true;
    }
    AD.ensureMailing(list());
  }

  /* --------------------------------------------------------------- List */
  function rows() {
    return list().map(function (r, i) {
      return { sr: i + 1, id: r.id, type: r.type, mailing: !!r.mailing, address: AD.format(Object.assign({}, r, { town: "" })),
        town: townName(r.town), province: provinceLabel(r.town), residence: r.residence || "" };
    });
  }
  function refresh() { dt.setData(rows()); }

  /* ------------------------------------------------------ In-grid edit */
  // Same rules as the editor (LOS_ADDRESS.checkAddress): the changed field's error,
  // else any error the change brings in
  function gridCheck(row, key, val) {
    var cur = find(row.id);
    if (!cur) return "wiz.required";
    var next = Object.assign({}, cur), before = AD.checkAddress(cur, list());
    next[key] = val;
    var e = AD.checkAddress(next, list());
    return e[key] || Object.keys(e).filter(function (k) { return !before[k]; }).map(function (k) { return e[k]; })[0] || null;
  }
  /** Grid edit → the customer's record, as Update does (kept by the page's Save) */
  function gridEdit(row, key, val) {
    var cur = find(row.id);
    if (!cur) return false;
    cur[key] = val;
    // The same address open in the editor shows the new value too
    if (String(editing) === String(cur.id) && key === "residence") $("#adResidence").val(val);
    window.setTimeout(refresh, 0);
  }

  function view(r) {
    LOS.recordModals.view([
      ["addr.type", t("addr.type." + r.type)],
      ["addr.mailing", t(r.mailing ? "fm.yes" : "fm.no")],
      ["addr.residence", r.residence ? t("addr.res." + r.residence) : DASH],
      ["addr.line1", r.line1 || DASH], ["addr.line2", r.line2 || DASH], ["addr.line3", r.line3 || DASH],
      ["addr.street", r.street || DASH], ["addr.town", townName(r.town) || DASH],
      ["addr.province", provinceLabel(r.town) || DASH], ["addr.country", r.country ? t("addr.country." + r.country) : DASH],
      ["addr.postal", r.postal || DASH], ["bi.latLng", r.latLng || DASH]
    ]);
  }

  /* ------------------------------------------------------------ Contact */
  function readContact() {
    var c = {};
    Object.keys(CONTACT).forEach(function (k) { c[k] = String($("#" + CONTACT[k]).val() || "").trim(); });
    return c;
  }
  function showContact(c) {
    Object.keys(CONTACT).forEach(function (k) {
      var $c = $("#" + CONTACT[k]);
      $c.val(c[k] || ($c.is("select") ? AD.region().dialCode : ""));
      LOS.fieldError($c, "");
    });
    // Companies have a company email rather than a personal one
    var key = customer().category === "individual" ? "addr.email" : "addr.companyEmail";
    $("label[for=adEmail] [data-i18n]").attr("data-i18n", key).text(t(key));
  }
  /** Rule errors on the contact fields; true when fine */
  function contactOk() {
    var e = AD.checkContact(readContact());
    ["email", "workEmail", "mobile", "alt", "workPhone"].forEach(function (k) { LOS.fieldError($("#" + CONTACT[k]), e[k] || ""); });
    var first = ["email", "workEmail", "mobile", "alt", "workPhone"].filter(function (k) { return e[k]; })[0];
    if (first) { LOS.formSections.reveal($("#adPageForm")); $("#" + CONTACT[first]).trigger("focus"); }
    return !first;
  }

  /* ------------------------------------------------------------ Customer */
  function loadCustomer(i) {
    idx = i;
    var a = customer();
    $("#adCustomer").val(String(i));
    $("#adCustomerName").val(a.name);
    rec = JSON.parse(JSON.stringify({ addresses: a.addresses || [], contact: a.contact || AD.blank().contact }));
    sub.clear();
    resetEditor();
    refresh();
    showContact(rec.contact);
    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#adBack").attr("href", "identification-details.html" + q);
    if (window.history.replaceState) window.history.replaceState(null, "", "address-details.html" + q);
    if (flow) flow.refresh();
  }

  /* ----------------------------------------------------------------- Save */
  // opts.draft: keep what was entered without the checks (Save as Draft) ·
  // opts.complete: Mark Completed (address + mailing + contact) · opts.quiet: no toast
  function save(opts) {
    opts = opts || {};
    var a = customer();
    rec.contact = readContact();
    if (!opts.draft && !contactOk()) {
      LOS.toast({ type: "error", title: t("addr.title"), message: t("pd.fixErrors") });
      return false;
    }
    if (opts.complete) {
      var errs = AD.completeErrors(rec);
      if (errs.length) { LOS.toast({ type: "error", title: t("addr.title"), message: t(errs[0]) }); return false; }
    }
    AD.store.save(v.appId, idx, rec);
    a.addresses = JSON.parse(JSON.stringify(rec.addresses));
    a.contact = JSON.parse(JSON.stringify(rec.contact));
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("addr.title"), message: t("addr.saved").replace("{name}", a.name) });
    return true;
  }

  function locate(e) {
    e.preventDefault();
    if (!navigator.geolocation) { LOS.toast({ type: "error", title: t("bi.latLng"), message: t("bi.locationError") }); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      $("#adLatLng").val(pos.coords.latitude.toFixed(6) + ", " + pos.coords.longitude.toFixed(6)).trigger("change");
    }, function () {
      LOS.toast({ type: "error", title: t("bi.latLng"), message: t("bi.locationError") });
    }, { timeout: 10000 });
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#adPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#adAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    fillLists();
    fillCustomers();

    sub = LOS.formSections.subform($("#adForm"), {
      onAdd: function (values) {
        var id = list().reduce(function (m, r) { return Math.max(m, r.id || 0); }, 0) + 1;
        var r = record(values, id);
        if (!r) return false;
        list().push(r);
        placeMailing(r);
        refresh();
        LOS.toast({ type: "success", title: t("addr.title"), message: t("fm.added") });
        window.setTimeout(resetEditor, 0);
      },
      onUpdate: function (values) {
        var cur = find(editing);
        if (!cur) return false;
        var r = record(values, cur.id);
        if (!r) return false;
        var wasMailing = cur.mailing;
        list()[list().indexOf(cur)] = r;
        placeMailing(r, wasMailing && !r.mailing ? r.id : undefined);
        refresh();
        LOS.toast({ type: "success", title: t("addr.title"), message: t("fin.updated") });
        window.setTimeout(resetEditor, 0);
      },
      onClear: function () { window.setTimeout(resetEditor, 0); }
    });

    dt = $("#adTable").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "type", titleKey: "addr.type", format: function (c) { return t("addr.type." + c); } },
        { key: "mailing", titleKey: "addr.mailingCol", format: function (m) { return m ? t("fm.yes") : ""; },
          render: function (m) { return m ? '<span class="los-status los-status--success">' + esc(t("addr.mailingCol")) + "</span>" : ""; } },
        { key: "address", titleKey: "addr.address" },
        { key: "town", titleKey: "addr.town" },
        { key: "province", titleKey: "addr.province" },
        // In-grid edit: Status of Residence, on the types that ask it (OQ-56). Type (drives the
        // residence), Town (drives the province), the one-line address (built from several
        // fields), mailing, province and Sr No stay read-only: change those in the editor.
        { key: "residence", titleKey: "addr.residence", format: function (c) { return c ? t("addr.res." + c) : DASH; },
          edit: { type: "select", required: true, options: AD.RESIDENCE,
            when: function (row) { return AD.needsResidence(row.type); },
            validate: function (val, row) { return gridCheck(row, "residence", val); } } },
        { key: "id", titleKey: "fin.actions", sortable: false, cellClass: function () { return "fin-grid__row-actions"; },
          render: function (id) { return LOS.recordModals.actions(id); } }
      ],
      data: [], toolbar: false, collapsible: false, pageSize: 50, tableClass: "los-table--compact", exportName: "addresses",
      // No rowKey: line ids repeat per customer, so rows must get new ids on a customer change
      onEdit: gridEdit
    }).data("losDatatable");

    loadCustomer(idx);

    // Previous / Next, Mark Completed and Save as Draft (SF-34, SF-35): per customer, companies too
    flow = LOS.sectionFlow({
      section: "customer.address", top: $("#adSaveTop"), bottom: $("#adSave"), complete: true,
      save: save, state: function () { return { a: rec.addresses, c: readContact() }; },
      customer: function () { return idx; }, customers: function () { return applicants.length; },
      picker: $("#adCustomer")
    });

    $("#adCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $("#adType").on("change", syncType);
    $("#adTown").on("change", function () {
      syncTown();
      if (this.value) $("#adCountry").val(AD.region().country);
    });
    $("#adLocate").on("click", locate);
    // Phone numbers: digits only, removed as you type
    $("#adMobile, #adAlt, #adWorkPhone").on("input", function () {
      var d = this.value.replace(/\D/g, "");
      if (d !== this.value) this.value = d;
    });

    $("#adTable").on("click", "[data-fin-act]", function () {
      var r = find($(this).data("id"));
      if (!r) return;
      var act = $(this).data("fin-act");
      if (act === "edit") {
        sub.fill({ type: r.type, mailing: r.mailing ? "yes" : "no", residence: r.residence, line1: r.line1, line2: r.line2, line3: r.line3,
          street: r.street, town: r.town, country: r.country, postal: r.postal, latLng: r.latLng });
        syncType();
        $("#adResidence").val(r.residence || "");
        syncTown();
        setEditing(r);
        $("#adLine1").trigger("focus");
      } else if (act === "view") {
        view(r);
      } else {
        LOS.recordModals.confirmDelete(function () {
          list().splice(list().indexOf(r), 1);
          AD.ensureMailing(list());
          if (String(editing) === String(r.id)) { sub.clear(); resetEditor(); }
          refresh();
          LOS.toast({ type: "success", title: t("addr.title"), message: t("fin.deleted") });
        });
      }
    });

    $("#adPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      fillLists();
      fillCustomers();
      if (flow) flow.render();
      syncTown();
      refresh();
      showContact(readContact());
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
