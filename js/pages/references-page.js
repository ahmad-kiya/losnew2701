/* =============================================================================
 * PAGE — References (views/references.html?app=…&c=…)
 * BRD §15.4.9 Reference Details · SF-71 (OQ-82, OQ-86)
 * -----------------------------------------------------------------------------
 * Reference contacts of each customer of the open application (companies
 * too). Email, City, Years Known and Remarks are not in the BRD (optional).
 * Mark Completed needs 2 active references for an individual, 1 for a company
 * (OQ-82); Save as Draft needs none.
 * Rules and masters: LOS_EXTRA (extra-data.js); country codes: LOS_ADDRESS.
 * Data: LOS_APP.summary().applicants[c].refs (saved record, else demo data)
 * → LOS_EXTRA.store "refs.<c>".
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/references.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, EX = window.LOS_EXTRA, AD = window.LOS_ADDRESS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var STATUS_TONE = { pending: "warning", verified: "success", inactive: "plain" };
  var v, applicants, idx = 0, ed, flow;

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function label(prefix) { return function (c) { return c ? t(prefix + c) : DASH; }; }
  function dialCodes() { return AD ? AD.region().dialCodes : ["+91"]; }

  // Reference Details (§15.4.9) + optional contact extras
  var FIELDS = [
    { name: "type", key: "ex.ref.type", type: "select", codes: EX.REF_TYPE, prefix: EX.LABEL.REF_TYPE, req: true },
    { name: "relationship", key: "ex.ref.relationship", type: "select", codes: EX.REF_REL, prefix: EX.LABEL.REF_REL, req: true },
    { name: "name", key: "ex.ref.name", type: "text", req: true, max: 100 },
    { name: "cc", key: "ex.ref.cc", type: "select", codes: dialCodes(), text: function (c) { return c; }, req: true, noBlank: true, col: "col-5 col-sm-3 col-xl-2" },
    { name: "contact", key: "ex.ref.contact", type: "text", req: true, max: 10, help: "ex.ref.contactHelp", col: "col-7 col-sm-3 col-xl-2" },
    { name: "status", key: "ex.ref.status", type: "select", codes: EX.REF_STATUS, prefix: EX.LABEL.REF_STATUS, req: true, noBlank: true },
    { name: "email", key: "ex.ref.email", type: "email", max: 100 },
    { name: "city", key: "ex.ref.city", type: "text", max: 50 },
    { name: "years", key: "ex.ref.years", type: "int" },
    { name: "remarks", key: "ex.ref.remarks", type: "text", max: 200, col: "col-xl-6" }
  ];

  function totals() {
    var a = applicants[idx], list = ed.list, need = EX.refsNeeded(a.category);
    var active = list.filter(function (r) { return r.status !== "inactive"; }).length;
    $("[data-rf-total=active]").text(String(active));
    $("[data-rf-total=verified]").text(String(list.filter(function (r) { return r.status === "verified"; }).length));
    $("[data-rf-total=needed]").text(String(Math.max(0, need - active)));
    $("#rfNote").text(t("ex.ref.note").replace("{n}", need));
  }

  function fillCustomers() {
    $("#rfCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  function loadCustomer(i) {
    idx = i;
    var a = applicants[i];
    $("#rfCustomer").val(String(i));
    $("#rfCustomerName").val(a.name);
    ed.setList(a.refs || []);
    totals();
    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#rfBack").attr("href", "additional-info.html" + q);
    if (window.history.replaceState) window.history.replaceState(null, "", "references.html" + q);
    if (flow) flow.refresh();
  }

  // opts.complete: enough active references (OQ-82) · opts.quiet: no toast
  function save(opts) {
    opts = opts || {};
    var a = applicants[idx];
    if (opts.complete) {
      var issue = EX.refsIssue(ed.list, a.category);
      if (issue) {
        LOS.toast({ type: "error", title: t("ex.rf.title"), message: t(issue.key).replace("{n}", issue.n).replace("{name}", a.name) });
        return false;
      }
    }
    EX.store.save(v.appId, "refs." + idx, { refs: ed.list });
    a.refs = JSON.parse(JSON.stringify(ed.list));
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("ex.rf.title"), message: t("ex.rf.saved").replace("{name}", a.name) });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#rfPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#rfAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    fillCustomers();

    ed = LOS.recordEditor($("#rfRefs"), {
      id: "rfRef", title: "ex.sec.refs", fields: FIELDS, blank: EX.REF_BLANK, exportName: "references",
      check: function (r, list) { return EX.checkReference(r, list); },
      row: function (r) { return { name: r.name, type: r.type, relationship: r.relationship, contact: (r.cc + " " + r.contact).trim(), status: r.status }; },
      columns: [
        { key: "name", titleKey: "ex.ref.name" },
        { key: "type", titleKey: "ex.ref.type", format: label(EX.LABEL.REF_TYPE) },
        { key: "relationship", titleKey: "ex.ref.relationship", format: label(EX.LABEL.REF_REL) },
        { key: "contact", titleKey: "ex.ref.contact" },
        { key: "status", titleKey: "ex.ref.status", format: label(EX.LABEL.REF_STATUS),
          render: function (c) { return '<span class="los-status los-status--' + (STATUS_TONE[c] || "plain") + '">' + esc(c ? t(EX.LABEL.REF_STATUS + c) : DASH) + "</span>"; } }
      ],
      onChange: totals
    });

    loadCustomer(idx);

    // Previous / Next, Mark Completed and Save as Draft (SF-73): per customer, companies too
    flow = LOS.sectionFlow({
      section: "customer.references", top: $("#rfSaveTop"), bottom: $("#rfSave"), complete: true,
      save: save, state: function () { return ed.list; },
      customer: function () { return idx; }, customers: function () { return applicants.length; },
      picker: $("#rfCustomer")
    });

    $("#rfCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    // Contact number: digits only as typed
    $("#rfRefs").on("input", "#rfRef_contact", function () { var d = this.value.replace(/\D/g, ""); if (d !== this.value) this.value = d; });
    $("#rfPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      fillCustomers();
      ed.relabel();
      if (flow) flow.render();
      totals();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
