/* =============================================================================
 * PAGE — Additional Info (views/additional-info.html?app=…&c=…)
 * BRD §15.4.5 Family Details, §15.4.8 Bank Details · SF-69, SF-70 (OQ-83)
 * -----------------------------------------------------------------------------
 * Per customer of the open application (Customer Type picks it):
 *   Family Details  individuals only (companies: Member Details, separate)
 *   Bank Details    every customer; at most one account for disbursement
 *                   (OQ-87). Repayment can pick these accounts.
 * Rules, masters and region pack: LOS_EXTRA (extra-data.js).
 * Data: LOS_APP.summary().applicants[c].info (saved record, else demo data)
 * → LOS_EXTRA.store "info.<c>".
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/family and
 * …/bank-accounts.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, EX = window.LOS_EXTRA, ID = window.LOS_ID;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var v, applicants, idx = 0, fam, banks, flow;

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function individual(i) { return !!applicants[i] && applicants[i].category === "individual"; }
  function bankName(code) { var b = EX.bank(code); return b ? b.name : code; }
  function branchName(r) { var b = EX.branch(r.bank, r.branch); return b ? b.name : r.branch || ""; }
  function label(prefix) { return function (c) { return c ? t(prefix + c) : DASH; }; }

  /* -------------------------------------------------------------- Fields */
  // Family Details in BRD order (§15.4.5). Ethnicity only where the region
  // pack asks for it (none in India). ID optional (OQ-88).
  function familyFields() {
    var R = EX.region();
    return [
      { name: "title", key: "ex.fam.titleField", type: "select", codes: EX.TITLE, prefix: EX.LABEL.TITLE, req: true },
      { name: "name", key: "ex.fam.name", type: "text", req: true, max: 100 },
      { name: "relationship", key: "ex.fam.relationship", type: "select", codes: EX.FAMILY_REL, prefix: EX.LABEL.FAMILY_REL, req: true },
      { name: "dob", key: "bi.dob", type: "date", req: true, past: true },
      { name: "age", key: "bi.age", type: "ro", help: "bi.ageHelp", compute: function (x) { var a = EX.age(x.dob, today()); return a === "" ? "" : String(a); } },
      { name: "marital", key: "bi.marital", type: "select", codes: EX.MARITAL, prefix: EX.LABEL.MARITAL, req: true },
      { name: "education", key: "ex.fam.education", type: "select", codes: EX.EDUCATION, prefix: EX.LABEL.EDUCATION },
      { name: "occupation", key: "emp.occupation", type: "select", codes: EX.OCCUPATION, prefix: EX.LABEL.OCCUPATION, req: true },
      { name: "position", key: "bi.designation", type: "text", max: 50 },
      { name: "livesWith", key: "ex.fam.livesWith", type: "select", codes: EX.YES_NO, prefix: EX.LABEL.YES_NO, req: true },
      { name: "dependent", key: "ex.fam.dependent", type: "select", codes: EX.YES_NO, prefix: EX.LABEL.YES_NO, req: true },
      { name: "nationality", key: "bi.nationality", type: "select", codes: R.nationalities, prefix: EX.LABEL.NATIONALITY, req: true }
    ].concat(R.ethnicity ? [{ name: "ethnicity", key: "ex.fam.ethnicity", type: "select", codes: R.ethnicity, prefix: EX.LABEL.ETHNICITY, req: true }] : [])
     .concat([
      { name: "idType", key: "id.type", type: "select", codes: ID ? ID.types("individual") : [], prefix: EX.LABEL.ID_TYPE },
      { name: "idNumber", key: "id.number", type: "text", max: 30 }
    ]);
  }

  // Bank Details (§15.4.8): branch list follows the bank; bank code (India: IFSC) from the branch
  var BANK_FIELDS = [
    { name: "accType", key: "ex.bank.accType", type: "select", codes: EX.ACC_TYPE, prefix: EX.LABEL.ACC_TYPE, req: true },
    { name: "bank", key: "ex.bank.bank", type: "select", codes: EX.region().banks.map(function (b) { return b.code; }), text: bankName, req: true },
    { name: "branch", key: "ex.bank.branch", type: "select", dependsOn: "bank", req: true,
      codes: function (x) { var b = EX.bank(x.bank); return b ? b.branches.map(function (r) { return r.code; }) : []; },
      text: function (c) { var b = EX.branch($("#aiBank_bank").val(), c); return b ? b.name : c; } },
    { name: "account", key: "ex.bank.account", type: "text", req: true, max: 30 },
    { name: "bsb", key: EX.region().bankCodeKey, type: "ro", store: true, help: "ex.bank.bsbHelp",
      compute: function (x) { var b = EX.branch(x.bank, x.branch); return b ? b.bsb : ""; } },
    { name: "disburse", key: "ex.bank.disburse", type: "select", codes: EX.YES_NO, prefix: EX.LABEL.YES_NO, req: true, noBlank: true }
  ];

  /* ------------------------------------------------------------ Totals */
  function totals() {
    var f = fam.list, b = banks.list, d = b.filter(function (x) { return x.disburse === "yes"; })[0];
    $("[data-ai-total=members]").text(individual(idx) ? String(f.length) : DASH);
    $("[data-ai-total=dependents]").text(individual(idx) ? String(f.filter(function (x) { return x.dependent === "yes"; }).length) : DASH);
    $("[data-ai-total=accounts]").text(String(b.length));
    // account number only (a long bank name would not fit the box); bank as the tooltip
    $("[data-ai-total=disburse]").text(d ? d.account : DASH).attr("title", d ? bankName(d.bank) + " · " + d.account : null);
  }

  function fillCustomers() {
    $("#aiCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  function loadCustomer(i) {
    idx = i;
    var a = applicants[i], info = a.info || { family: [], banks: [] }, corp = !individual(i);
    $("#aiCustomer").val(String(i));
    $("#aiCustomerName").val(a.name);
    $("#aiFamilyWrap").prop("hidden", corp);
    $("#aiFamilyCorp").prop("hidden", !corp).html(corp
      ? '<div class="los-alert los-alert--info mb-0" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(a.name) + "</strong> " +
        '<span data-i18n="ex.fam.corporateNote">' + esc(t("ex.fam.corporateNote")) + "</span></div></div>"
      : "");
    fam.setList(corp ? [] : info.family);
    banks.setList(info.banks);
    totals();
    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#aiBack").attr("href", "repayment.html?app=" + encodeURIComponent(v.appId));
    if (window.history.replaceState) window.history.replaceState(null, "", "additional-info.html" + q);
    if (flow) flow.refresh();
  }

  // Nothing is required: a draft and Mark Completed save the same way.
  // opts.quiet: no toast · returns true when saved
  function save(opts) {
    opts = opts || {};
    var a = applicants[idx];
    var rec = { family: individual(idx) ? fam.list : [], banks: banks.list };
    EX.store.save(v.appId, "info." + idx, rec);
    a.info = JSON.parse(JSON.stringify(rec));
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("ex.ai.title"), message: t("ex.ai.saved").replace("{name}", a.name) });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#aiPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#aiAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    fillCustomers();

    fam = LOS.recordEditor($("#aiFamily"), {
      id: "aiFam", title: "ex.sec.family", fields: familyFields(), blank: EX.FAMILY_BLANK, exportName: "family-details",
      check: function (r, list) { return EX.checkFamily(r, list, today()); },
      row: function (r) { return { name: r.name, relationship: r.relationship, age: EX.age(r.dob, today()), livesWith: r.livesWith, dependent: r.dependent }; },
      columns: [
        { key: "name", titleKey: "ex.fam.name" },
        { key: "relationship", titleKey: "ex.fam.relationship", format: label(EX.LABEL.FAMILY_REL) },
        { key: "age", titleKey: "bi.age", num: true, format: function (n) { return n === "" ? DASH : String(n); } },
        { key: "livesWith", titleKey: "ex.fam.livesWith", format: label(EX.LABEL.YES_NO) },
        { key: "dependent", titleKey: "ex.fam.dependent", format: label(EX.LABEL.YES_NO),
          render: function (c) { return '<span class="los-status los-status--' + (c === "yes" ? "warning" : "plain") + '">' + esc(c ? t(EX.LABEL.YES_NO + c) : DASH) + "</span>"; } }
      ],
      onChange: totals
    });

    banks = LOS.recordEditor($("#aiBanks"), {
      id: "aiBank", title: "ex.sec.banks", fields: BANK_FIELDS, blank: EX.ACCOUNT_BLANK, exportName: "bank-details",
      check: function (r, list) { return EX.checkAccount(r, list); },
      row: function (r) { return { bank: r.bank, branch: branchName(r), accType: r.accType, account: r.account, disburse: r.disburse }; },
      columns: [
        { key: "bank", titleKey: "ex.bank.bank", format: bankName },
        { key: "branch", titleKey: "ex.bank.branch" },
        { key: "accType", titleKey: "ex.bank.accType", format: label(EX.LABEL.ACC_TYPE) },
        { key: "account", titleKey: "ex.bank.account" },
        { key: "disburse", titleKey: "ex.bank.disburse", format: label(EX.LABEL.YES_NO),
          render: function (c) { return '<span class="los-status los-status--' + (c === "yes" ? "success" : "plain") + '">' + esc(c ? t(EX.LABEL.YES_NO + c) : DASH) + "</span>"; } }
      ],
      onChange: totals
    });

    loadCustomer(idx);

    // Previous / Next, Mark Completed and Save as Draft (SF-73): per customer, companies too
    flow = LOS.sectionFlow({
      section: "customer.additional", top: $("#aiSaveTop"), bottom: $("#aiSave"), complete: true,
      save: save, state: function () { return { f: fam.list, b: banks.list }; },
      customer: function () { return idx; }, customers: function () { return applicants.length; },
      picker: $("#aiCustomer")
    });

    $("#aiCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $("#aiPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      fillCustomers();
      fam.relabel();
      banks.relabel();
      if (flow) flow.render();
      totals();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
