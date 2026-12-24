/* =============================================================================
 * PAGE — Repayment (views/repayment.html?app=…)
 * BRD §17.3.2 Repayment Mode Details · SF-68 (OQ-81, OQ-84, OQ-85)
 * -----------------------------------------------------------------------------
 * One repayment record per application (OQ-81): Customer = who pays, Mode of
 * Payment = Cash · Payroll Deduction · Direct Debit · PDC; each mode shows its
 * own panels.
 *   Payroll      Employer (Employer Master; no payroll MoU → BRD alert),
 *                Surcharge % / Amount, Payroll Deduction Instalment
 *   Direct Debit bank account + mandate (End Date after From Date)
 *   PDC          bank account + cheques: Number of PDCs against the number of
 *                instalments, Leaf To and the schedule calculated
 * Direct Debit / PDC can pick one of the payer's Bank Details accounts.
 * Instalment and number of instalments: LOS_APP.terms() (Credit Assessment
 * terms, else the requested loan). Mark Completed also needs the MFL rule
 * (payroll for Unsecured Personal Loan, OQ-84) and every PDC (OQ-85).
 * Rules: LOS_EXTRA (extra-data.js). Data: LOS_APP.summary().repayment
 * → LOS_EXTRA.store "repayment".
 * Replace with GET / PUT /api/applications/{appNo}/repayment-mode.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, EX = window.LOS_EXTRA, IC = window.LOS_INCOME, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var v, applicants, terms, inst = 0, count = 0, flow, dt;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function bankName(code) { var b = EX.bank(code); return b ? b.name : code; }
  function $f(name) { return $("#rp_" + name); }
  function employerRow(name) { return IC && name ? IC.employer(name) : null; }
  function payerAccounts(x) { var a = applicants[Number(x.payer) || 0]; return a && a.info ? a.info.banks : []; }
  function yn(b) { return t(EX.LABEL.YES_NO + (b ? "yes" : "no")); }

  /* -------------------------------------------------------------- Fields */
  var GROUPS = {
    mode: [
      { name: "payer", key: "ex.rp.payer", type: "select", req: true, noBlank: true, col: "col-sm-6 col-xl-4",
        codes: function () { return applicants.map(function (a, i) { return String(i); }); },
        text: function (i) { var a = applicants[i]; return a ? t(ROLE_KEY[a.role]) + " · " + a.name : i; } },
      { name: "payerName", key: "fin.customerName", type: "ro", col: "col-sm-6 col-xl-4",
        compute: function (x) { var a = applicants[Number(x.payer) || 0]; return a ? a.name : ""; } },
      { name: "mode", key: "ex.rp.mode", type: "select", codes: EX.MODE, prefix: EX.LABEL.MODE, req: true, col: "col-sm-6 col-xl-4" }
    ],
    payroll: [
      { name: "employer", key: "ex.rp.employer", type: "select", req: true, col: "col-sm-6 col-xl-4",
        codes: function (x) {
          var names = IC ? IC.region().employers.map(function (e) { return e.name; }) : [];
          return x.employer && names.indexOf(x.employer) < 0 ? names.concat([x.employer]) : names;
        },
        text: function (n) { return n; } },
      { name: "mou", key: "ex.rp.mou", type: "ro", col: "col-sm-6 col-xl-2", compute: function (x) { var e = employerRow(x.employer); return x.employer ? yn(e && e.mou) : ""; } },
      { name: "surchargePct", key: "ex.rp.surchargePct", type: "ro", col: "col-sm-6 col-xl-2",
        compute: function (x) { var e = employerRow(x.employer); return e && e.mou ? Number(e.surcharge).toFixed(2) + "%" : ""; } },
      { name: "surcharge", key: "ex.rp.surcharge", type: "ro", col: "col-sm-6 col-xl-2",
        compute: function (x) { var e = employerRow(x.employer); return e && e.mou ? money(EX.payroll(inst, e.surcharge).surcharge) : ""; } },
      { name: "payrollTotal", key: "ex.rp.payrollTotal", type: "ro", col: "col-sm-6 col-xl-2", help: "ex.rp.payrollTotalHelp",
        compute: function (x) { var e = employerRow(x.employer); return e && e.mou ? money(EX.payroll(inst, e.surcharge).total) : ""; } }
    ],
    bank: [
      { name: "accountRef", key: "ex.rp.savedAccount", type: "select", col: "col-sm-6 col-xl-4", help: "ex.rp.savedAccountHelp",
        codes: function (x) { return payerAccounts(x).map(function (b) { return String(b.id); }); },
        text: function (id) {
          var b = payerAccounts(read()).filter(function (r) { return String(r.id) === String(id); })[0];
          return b ? bankName(b.bank) + " · " + b.account + (b.disburse === "yes" ? " · " + t("ex.bank.disburse") : "") : id;
        } },
      { name: "bank", key: "ex.bank.bank", type: "select", req: true, codes: EX.region().banks.map(function (b) { return b.code; }), text: bankName },
      { name: "branch", key: "ex.bank.branch", type: "select", req: true, dependsOn: "bank",
        codes: function (x) { var b = EX.bank(x.bank); return b ? b.branches.map(function (r) { return r.code; }) : []; },
        text: function (c) { var b = EX.branch($f("bank").val(), c); return b ? b.name : c; } },
      { name: "accType", key: "ex.bank.accType", type: "select", req: true, codes: EX.ACC_TYPE, prefix: EX.LABEL.ACC_TYPE },
      { name: "account", key: "ex.bank.account", type: "text", req: true, max: 30 },
      { name: "bsb", key: EX.region().bankCodeKey, type: "ro", store: true, help: "ex.bank.bsbHelp",
        compute: function (x) { var b = EX.branch(x.bank, x.branch); return b ? b.bsb : ""; } }
    ],
    mandate: [
      { name: "mandate", key: "ex.rp.mandate", type: "text", req: true, max: 50 },
      { name: "ddInstalment", key: "ex.rp.instalment", type: "ro", compute: function () { return money(inst); } },
      { name: "from", key: "ex.rp.from", type: "date", req: true },
      { name: "to", key: "ex.rp.to", type: "date", req: true },
      { name: "mandateStatus", key: "ex.rp.mandateStatus", type: "select", req: true, codes: EX.MANDATE_STATUS, prefix: EX.LABEL.MANDATE_STATUS }
    ],
    pdc: [
      { name: "micr", key: "ex.rp.micr", type: "text", req: true, max: 15 },
      { name: "count", key: "ex.rp.count", type: "int", req: true },
      { name: "start", key: "ex.rp.start", type: "date", req: true },
      { name: "end", key: "ex.rp.end", type: "ro", help: "ex.rp.endHelp", compute: function (x) { var e = EX.pdcEnd(x.start, x.count); return e ? A.fmt.date(e) : ""; } },
      { name: "pdcInstalment", key: "ex.rp.instalment", type: "ro", compute: function () { return money(inst); } },
      { name: "received", key: "ex.rp.received", type: "date", req: true, past: true },
      { name: "leafFrom", key: "ex.rp.leafFrom", type: "text", req: true, max: 20 },
      { name: "leafTo", key: "ex.rp.leafTo", type: "ro", compute: function (x) { return EX.leafTo(x.leafFrom, x.count); } }
    ]
  };
  var HOST = { mode: "#rpModeFields", payroll: "#rpPayrollFields", bank: "#rpBankFields", mandate: "#rpMandateFields", pdc: "#rpPdcFields" };
  var ALL = [].concat(GROUPS.mode, GROUPS.payroll, GROUPS.bank, GROUPS.mandate, GROUPS.pdc);
  var STORED = ALL.filter(function (f) { return f.type !== "ro" || f.store; });

  function render() {
    Object.keys(GROUPS).forEach(function (g) {
      $(HOST[g]).html(GROUPS[g].map(function (f) { return RE.fieldHtml(f, "rp"); }).join(""));
    });
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#rpPageForm"));
  }

  /** Form → record (strings; payer as a number) */
  function read() {
    var r = EX.blankRepayment();
    STORED.forEach(function (f) { var $c = $f(f.name); if ($c.length) r[f.name] = String($c.val() || "").trim(); });
    r.payer = Number(r.payer) || 0;
    return r;
  }
  function fill(r) {
    // lists first (payer, bank decide the dependent options), then the values
    $f("payer").val(String(r.payer || 0));
    refillLists(r);
    STORED.forEach(function (f) { var x = r[f.name]; $f(f.name).val(x === undefined || x === null ? "" : String(x)); });
    refillLists(read());
    STORED.forEach(function (f) { if (f.type === "select") { var x = r[f.name]; $f(f.name).val(x === undefined || x === null ? "" : String(x)); } });
  }
  /** Options that depend on other fields (payer's accounts, employers, branches) */
  function refillLists(x) {
    ALL.forEach(function (f) {
      if (f.type !== "select" || typeof f.codes !== "function") return;
      var $c = $f(f.name), cur = $c.val();
      $c.html(RE.optionsHtml(f, x));
      if (cur !== null && cur !== undefined) $c.val(cur);
      if ($c.val() === null) $c.val(f.noBlank ? $c.find("option").first().val() : "");
    });
  }

  /* ---------------------------------------------------------------- Sync */
  function alertHtml(tone, icon, key, text) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span' + (key ? ' data-i18n="' + key + '"' : "") + ">" + esc(text) + "</span></div></div>";
  }

  function sync() {
    var x = read(), mode = x.mode;
    ALL.forEach(function (f) { if (f.type === "ro") $f(f.name).val(f.compute(x)); });

    // Panels of the chosen mode
    $("[data-rp-mode]").each(function () { $(this).prop("hidden", String($(this).attr("data-rp-mode")).split(" ").indexOf(mode) < 0); });

    // MFL overlay: payroll required for the sub product (OQ-84)
    var rule = EX.OVERLAY.payrollRequired.indexOf(v.lead.subProduct) > -1;
    $("#rpRule").html(rule ? alertHtml(mode === "payroll" ? "info" : "warning", mode === "payroll" ? "info" : "warning", "ex.err.payrollRequired", t("ex.err.payrollRequired")) : "");

    // Payroll MoU (BRD alert)
    var e = employerRow(x.employer);
    $("#rpMouAlert").html(mode === "payroll" && x.employer && !(e && e.mou) ? alertHtml("danger", "error", "ex.err.noMou", t("ex.err.noMou")) : "");

    // PDCs against the number of instalments (OQ-85)
    var n = parseInt(x.count, 10), msg = "";
    if (mode === "pdc" && n > 0 && count > 0) {
      if (n > count) msg = alertHtml("danger", "error", "", t("ex.rp.pdcExceedsMsg").replace("{n}", count).replace("{left}", count));
      else if (n < count) msg = alertHtml("info", "info", "", t("ex.pdcRemaining").replace("{n}", count).replace("{left}", count - n));
      else msg = alertHtml("success", "success", "ex.rp.pdcAll", t("ex.rp.pdcAll"));
    }
    $("#rpPdcMsg").html(msg);
    if (dt) dt.setData(mode === "pdc" && !(n > count && count > 0)
      ? EX.pdcSchedule({ count: x.count, start: x.start, leafFrom: x.leafFrom, amount: inst, bank: bankName(x.bank), account: x.account })
      : []);

    // Totals
    $("[data-rp-total=instalment]").text(money(inst));
    $("[data-rp-total=count]").text(count ? String(count) : DASH);
    $("[data-rp-total=collected]").text(money(mode === "payroll" && e && e.mou ? EX.payroll(inst, e.surcharge).total : inst));
  }

  /** Saved account picked: fill the bank fields */
  function useAccount(id) {
    var b = payerAccounts(read()).filter(function (r) { return String(r.id) === String(id); })[0];
    if (!b) return;
    $f("bank").val(b.bank);
    refillLists(read());
    $f("branch").val(b.branch);
    $f("accType").val(b.accType);
    $f("account").val(b.account);
    ["bank", "branch", "accType", "account"].forEach(function (k) { LOS.fieldError($f(k), ""); });
  }

  /** Payer changed: their employer for payroll, their accounts for the bank fields */
  function payerChanged() {
    var x = read();
    $f("accountRef").val("");
    refillLists(x);
    var cap = A.capture(v, x.payer), emp = cap && cap.employment ? cap.employment.employer : "";
    if (emp) { refillLists(Object.assign(read(), { employer: emp })); $f("employer").val(emp); }
  }

  /* ----------------------------------------------------------------- Save */
  function ctx() { return { today: today(), instalments: count, employer: employerRow($f("employer").val()), subProduct: v.lead.subProduct }; }

  /** Rule errors on the fields; true when there are none */
  function check() {
    var e = EX.checkRepayment(read(), ctx()), first = null;
    STORED.forEach(function (f) {
      LOS.fieldError($f(f.name), e[f.name] || "");
      if (e[f.name] && !first) first = f.name;
    });
    // reveal: opens a collapsed panel and focuses the first field in error
    if (first && LOS.formSections) LOS.formSections.reveal($("#rpPageForm"));
    return !first;
  }

  // opts.draft: as entered, no checks · opts.complete: also the MFL rule and
  // every PDC (OQ-84, OQ-85) · opts.quiet: no toast · returns true when saved
  function save(opts) {
    opts = opts || {};
    var r = read();
    if (!opts.draft) {
      if (!check()) {
        if (!opts.quiet || opts.complete) LOS.toast({ type: "error", title: t("ex.rp.title"), message: t("ex.rp.fix") });
        return false;
      }
      if (opts.complete) {
        var issues = EX.repaymentIssues(r, ctx());
        if (issues.length) {
          LOS.toast({ type: "error", title: t("ex.rp.title"), message: issues.map(function (i) {
            return t(i.key).replace("{n}", i.n).replace("{left}", i.left);
          }).join(" ") });
          return false;
        }
      }
    }
    if (/^\d+$/.test(r.count)) r.count = Number(r.count);
    EX.store.save(v.appId, "repayment", r);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("ex.rp.title"), message: t("ex.rp.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#rpPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#rpAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    var sm = A.summary(v);
    applicants = sm.applicants;
    terms = A.terms(v);
    inst = Math.round((terms.emi || 0) * 100) / 100;
    count = Number(terms.tenure) || 0;
    $("#rpBack").attr("href", "living-expenses.html?app=" + encodeURIComponent(v.appId));

    render();
    dt = $("#rpPdcTable").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true },
        { key: "cheque", titleKey: "ex.rp.chequeNo" },
        { key: "date", titleKey: "ex.rp.pdcDate", format: function (d) { return A.fmt.date(d); } },
        { key: "amount", titleKey: "ex.rp.pdcAmount", num: true, format: money },
        { key: "bank", titleKey: "ex.bank.bank" },
        { key: "account", titleKey: "ex.bank.account" }
      ],
      data: [], toolbar: false, collapsible: false, pageSize: 12, tableClass: "los-table--compact", exportName: "pdc-schedule"
    }).data("losDatatable");

    var rec = sm.repayment || EX.blankRepayment();
    fill(rec);
    // A new record starts on the payer's employer
    if (!rec.mode) payerChanged();
    sync();

    $("#rpPageForm").on("input change", ".los-field__control", function () {
      var name = this.name || this.id.replace(/^rp_/, "");
      if ($(this).closest(".los-field").hasClass("los-field--error") && String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      if (name === "payer") payerChanged();
      else if (name === "bank") { refillLists(read()); $f("accountRef").val(""); }
      else if (name === "accountRef") useAccount(this.value);
      else if (["branch", "accType", "account"].indexOf(name) > -1) $f("accountRef").val("");
      else if (name === "mode") STORED.forEach(function (f) { LOS.fieldError($f(f.name), ""); });
      sync();
    });

    // Previous / Next, Mark Completed and Save as Draft (SF-73): one record per application
    flow = LOS.sectionFlow({
      section: "customer.repayment", top: $("#rpSaveTop"), bottom: $("#rpSave"), complete: true,
      save: save, state: read
    });

    $("#rpPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var x = read();
      ALL.forEach(function (f) { if (f.type === "select") { var cur = $f(f.name).val(); $f(f.name).html(RE.optionsHtml(f, x)).val(cur); } });
      if (flow) flow.render();
      sync();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
