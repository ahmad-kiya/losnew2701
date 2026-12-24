/* =============================================================================
 * PAGE — Debt (views/debt-details.html?app=…&c=…)
 * BRD §15.5.5 Existing Loan Details · SF-43 (screen), SF-44 (LMS loans)
 * -----------------------------------------------------------------------------
 * Existing credit facilities of each customer of the open application
 * (companies too). Customer Type picks the customer (c = index in
 * LOS_APP.summary().applicants). The customer's loans with the lender come
 * from LMS: their fields are locked except Annual Performance Review, and
 * they cannot be deleted. Other institutions' loans are added here.
 * Totals count open facilities (Open, Up to date, Arrears, Litigation):
 * Total Debt Deductions = outstanding, Total Monthly Instalments feeds the
 * Debt Burden Ratio (OQ-58, OQ-60). Rules and masters: LOS_DEBT (debt-data.js).
 * Data: LOS_APP.summary().applicants[c].debt (saved record, else LMS + demo)
 * → LOS_DEBT.store.
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/existing-loans.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, DB = window.LOS_DEBT;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };

  // Facility fields in BRD order. type: text | select | date | money | int
  //   list: master (LOS_DEBT) for a select · req: required · past: not after today
  var FIELDS = [
    { name: "institution", key: "debt.institution", type: "text", req: true, max: 200 },
    { name: "account", key: "debt.account", type: "text", req: true, max: 50 },
    { name: "facility", key: "debt.facility", type: "select", list: "FACILITY", req: true },
    { name: "status", key: "debt.status", type: "select", list: "STATUS", req: true },
    { name: "opened", key: "debt.opened", type: "date", req: true, past: true },
    { name: "dpd", key: "debt.dpd", type: "int", req: true },
    { name: "outstanding", key: "debt.outstanding", type: "money" },
    { name: "classification", key: "debt.classification", type: "select", list: "CLASSIFICATION" },
    { name: "unpaid", key: "debt.unpaid", type: "int" },
    { name: "instalment", key: "debt.instalment", type: "money" },
    { name: "freq", key: "debt.freq", type: "select", list: "FREQUENCY", noBlank: true },
    { name: "firstDate", key: "debt.firstDate", type: "date" },
    { name: "firstAmount", key: "debt.firstAmount", type: "money" },
    { name: "disbursed", key: "debt.disbursed", type: "date", past: true },
    { name: "tenure", key: "debt.tenure", type: "int" },
    { name: "limit", key: "debt.limit", type: "money" },
    { name: "collateral", key: "debt.collateral", type: "select", list: "COLLATERAL" },
    { name: "lastDate", key: "debt.lastDate", type: "date", past: true },
    { name: "lastAmount", key: "debt.lastAmount", type: "money" },
    { name: "overdue", key: "debt.overdue", type: "money" },
    { name: "closing", key: "debt.closing", type: "date" },
    { name: "apr", key: "debt.apr", type: "select", list: "APR" }
  ];
  var LIST_PREFIX = { FACILITY: "debt.facility.", STATUS: "debt.status.", CLASSIFICATION: "debt.class.", COLLATERAL: "debt.coll.", FREQUENCY: "debt.freq.", APR: "debt.aprStatus." };
  var STATUS_TONE = { open: "success", upToDate: "success", arrears: "warning", litigation: "danger", writeOff: "danger", inquiry: "info", closed: "plain" };

  var v, applicants, idx = 0, rec, editing = null, sub, dt, flow;

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function customer() { return applicants[idx]; }
  function list() { return rec.facilities; }
  function find(id) { return list().filter(function (r) { return String(r.id) === String(id); })[0] || null; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function label(list, code) { return code ? t(LIST_PREFIX[list] + code) : DASH; }
  function $f(name) { return $("#db_" + name); }

  /* ------------------------------------------------------------- Markup */
  function optionsHtml(f) {
    return (f.noBlank ? "" : '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>") +
      DB[f.list].map(function (c) {
        var k = LIST_PREFIX[f.list] + c;
        return '<option value="' + esc(c) + '" data-i18n="' + k + '">' + esc(t(k)) + "</option>";
      }).join("");
  }

  function fieldHtml(f) {
    var id = "db_" + f.name, ctl;
    var ph = ' data-los-ph="' + f.key + '"';
    if (f.type === "select") ctl = '<select class="los-field__control" id="' + id + '" name="' + f.name + '"' + (f.req ? " required" : "") + ">" + optionsHtml(f) + "</select>";
    else if (f.type === "date") ctl = '<input class="los-field__control" type="date" id="' + id + '" name="' + f.name + '"' + (f.req ? " required" : "") + (f.past ? ' max="' + today() + '"' : "") + ">";
    else if (f.type === "money") ctl = '<input class="los-field__control" type="number" min="0" step="0.01" inputmode="decimal" autocomplete="off" id="' + id + '" name="' + f.name + '"' + ph + ">";
    else if (f.type === "int") ctl = '<input class="los-field__control" type="number" min="0" step="1" inputmode="numeric" autocomplete="off" id="' + id + '" name="' + f.name + '"' + (f.req ? " required" : "") + ph + ">";
    else ctl = '<input class="los-field__control" id="' + id + '" name="' + f.name + '" maxlength="' + f.max + '" autocomplete="off"' + (f.req ? " required" : "") + ph + ">";
    var req = f.req || f.name === "apr";
    return '<div class="col-sm-6 col-xl-3"' + (f.name === "apr" ? " data-db-apr" : "") + '><div class="los-field">' +
      '<label class="los-field__label" for="' + id + '"><span data-i18n="' + f.key + '">' + esc(t(f.key)) + "</span>" +
      (req ? '<span class="los-field__req"' + (f.name === "apr" ? " hidden" : "") + ">*</span>" : "") + "</label>" + ctl +
      '<div class="los-field__meta">' +
        (f.name === "apr" ? '<span class="los-field__helper" data-i18n="debt.aprHelp">' + esc(t("debt.aprHelp")) + "</span>" : "") +
        '<span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div>" +
      "</div></div>";
  }

  function renderFields() {
    $("#dbFields").html(FIELDS.map(fieldHtml).join(""));
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#dbForm"));
  }
  /** Language change: refill the lists, keeping the selections */
  function relabelLists() {
    FIELDS.forEach(function (f) {
      if (f.type !== "select") return;
      var $c = $f(f.name), cur = $c.val();
      $c.html(optionsHtml(f)).val(cur || (f.noBlank ? DB[f.list][0] : ""));
    });
  }

  function fillCustomers() {
    $("#dbCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  /* ------------------------------------------------------------- Editor */
  // Annual Performance Review is required for the lender's own loans only
  function syncApr() {
    var on = DB.isLender($f("institution").val());
    $("[data-db-apr] .los-field__req").prop("hidden", !on);
    $f("apr").prop("required", on);
    if (!on) LOS.fieldError($f("apr"), "");
  }

  /** LMS rows: every field locked except Annual Performance Review */
  function lock(on) {
    FIELDS.forEach(function (f) { if (f.name !== "apr") $f(f.name).prop("disabled", on); });
    $("#dbForm [data-subform-add]").prop("disabled", on);
  }

  function setEditing(r) {
    editing = r ? r.id : null;
    lock(!!r && r.src === "lms");
    $("#dbForm [data-subform-update]").prop("disabled", !r);
    $("#dbEditing").prop("hidden", !r).text(r ? t("fin.editing").replace("{n}", list().indexOf(r) + 1) : "");
  }
  function resetEditor() {
    setEditing(null);
    $f("freq").val("monthly");
    FIELDS.forEach(function (f) { LOS.fieldError($f(f.name), ""); });
    syncApr();
  }

  /** Editor values → facility; rule errors shown on the fields */
  function record(values, base) {
    var r = Object.assign({}, base || { src: "debt" });
    FIELDS.forEach(function (f) {
      var x = values[f.name];
      x = x === undefined || x === null ? "" : String(x).trim();
      r[f.name] = (f.type === "money" || f.type === "int") && x !== "" ? Number(x) : x;
    });
    var e = DB.checkFacility(r, list(), today());
    var first = null;
    FIELDS.forEach(function (f) {
      LOS.fieldError($f(f.name), e[f.name] || "");
      if (e[f.name] && !first) first = f.name;
    });
    if (first) { $f(first).trigger("focus"); return null; }
    return r;
  }

  /* --------------------------------------------------------------- List */
  function rows() {
    return list().map(function (r, i) {
      return { sr: i + 1, id: r.id, institution: r.institution, account: r.account, facility: r.facility, status: r.status,
        src: r.src, instalment: r.instalment === "" ? null : DB.monthly(r.instalment, r.freq), outstanding: r.outstanding === "" ? null : r.outstanding };
    });
  }
  function totals() {
    var tt = DB.totals(list());
    $("[data-db-total=open]").text(String(tt.open));
    $("[data-db-total=outstanding]").text(money(tt.outstanding));
    $("[data-db-total=instalments]").text(money(tt.instalments));
  }
  function refresh() { dt.setData(rows()); totals(); }

  /* ------------------------------------------------------ In-grid edit */
  function notLms(row) { return row.src !== "lms"; }
  // Grid value → facility value (a cleared amount is "" as in the editor)
  function stored(key, val) { return key === "outstanding" && (val === null || val === undefined) ? "" : val; }
  // Same rules as the editor (LOS_DEBT.checkFacility): the changed field's error, else
  // any error the change brings in (duplicate account; a lender's own loan needs APR)
  function gridCheck(row, key, val) {
    var cur = find(row.id);
    if (!cur || cur.src === "lms") return "wiz.required";
    var next = Object.assign({}, cur), before = DB.checkFacility(cur, list(), today());
    next[key] = stored(key, val);
    var e = DB.checkFacility(next, list(), today());
    if (e[key]) return e[key];
    var added = Object.keys(e).filter(function (k) { return !before[k]; })[0];
    return added ? (added === "apr" ? "debt.aprHelp" : e[added]) : null;
  }
  /** Grid edit → the customer's record, as Update does (kept by the page's Save) */
  function gridEdit(row, key, val) {
    var cur = find(row.id);
    if (!cur || cur.src === "lms") return false;
    cur[key] = stored(key, val);
    // The same facility open in the editor shows the new value too
    if (String(editing) === String(cur.id)) { $f(key).val(cur[key]); syncApr(); }
    // Totals follow
    window.setTimeout(refresh, 0);
  }

  function view(r) {
    var val = function (f) {
      var x = r[f.name];
      if (x === "" || x === null || x === undefined) return DASH;
      if (f.type === "select") return label(f.list, x);
      if (f.type === "money") return money(x);
      if (f.type === "date") return A.fmt.date ? A.fmt.date(x) : x;
      return String(x);
    };
    LOS.recordModals.view(FIELDS.map(function (f) { return [f.key, val(f)]; })
      .concat([["debt.source", t("debt.src." + r.src)], ["debt.monthly", money(DB.monthly(r.instalment, r.freq))]]));
  }

  /* ------------------------------------------------------------ Customer */
  function loadCustomer(i) {
    idx = i;
    var a = customer(), d = a.debt || { remarks: "", facilities: [] };
    $("#dbCustomer").val(String(i));
    $("#dbCustomerName").val(a.name);
    rec = JSON.parse(JSON.stringify({ remarks: d.remarks || "", facilities: d.facilities || [] }));
    $("#dbRemarks").val(rec.remarks);
    sub.clear();
    resetEditor();
    refresh();
    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#dbBack").attr("href", "address-details.html" + q);
    if (window.history.replaceState) window.history.replaceState(null, "", "debt-details.html" + q);
    if (flow) flow.refresh();
  }

  /* ----------------------------------------------------------------- Save */
  // No facility is required: a customer may have no debt. A draft saves the
  // same way. opts.quiet: no toast · returns true when saved
  function save(opts) {
    opts = opts || {};
    var a = customer();
    rec.remarks = String($("#dbRemarks").val() || "").trim();
    DB.store.save(v.appId, idx, rec);
    a.debt = { remarks: rec.remarks, facilities: JSON.parse(JSON.stringify(rec.facilities)), totals: DB.totals(rec.facilities) };
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("debt.title"), message: t("debt.saved").replace("{name}", a.name) });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#dbForm, #dbPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#dbAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    renderFields();
    fillCustomers();

    sub = LOS.formSections.subform($("#dbForm"), {
      onAdd: function (values) {
        var id = list().reduce(function (m, r) { return Math.max(m, r.id || 0); }, 0) + 1;
        var r = record(values, { id: id, src: "debt" });
        if (!r) return false;
        list().push(r);
        refresh();
        LOS.toast({ type: "success", title: t("debt.title"), message: t("fm.added") });
        window.setTimeout(resetEditor, 0);
      },
      onUpdate: function (values) {
        var cur = find(editing);
        if (!cur) return false;
        var r;
        if (cur.src === "lms") {
          // LMS loan: only Annual Performance Review changes
          r = Object.assign({}, cur, { apr: values.apr || "" });
          if (!r.apr) { LOS.fieldError($f("apr"), "wiz.required"); $f("apr").trigger("focus"); return false; }
        } else {
          r = record(values, cur);
          if (!r) return false;
        }
        list()[list().indexOf(cur)] = r;
        refresh();
        LOS.toast({ type: "success", title: t("debt.title"), message: t("fin.updated") });
        window.setTimeout(resetEditor, 0);
      },
      onClear: function () { window.setTimeout(resetEditor, 0); }
    });

    dt = $("#dbTable").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        // In-grid edit (same rules as the editor, LOS_DEBT.checkFacility), not on LMS loans
        // (locked as in the editor): institution, account, facility type, outstanding.
        // Status (pill, drives the totals' open count), source, the monthly instalment
        // (calculated from amount + frequency) and Sr No stay read-only.
        { key: "institution", titleKey: "debt.institution",
          edit: { type: "text", required: true, maxLength: 200, when: notLms,
            validate: function (val, row) { return gridCheck(row, "institution", val); } } },
        { key: "account", titleKey: "debt.account",
          edit: { type: "text", required: true, maxLength: 50, when: notLms,
            validate: function (val, row) { return gridCheck(row, "account", val); } } },
        { key: "facility", titleKey: "debt.facility", format: function (c) { return label("FACILITY", c); },
          edit: { type: "select", required: true, options: DB.FACILITY, when: notLms,
            validate: function (val, row) { return gridCheck(row, "facility", val); } } },
        { key: "status", titleKey: "debt.status", format: function (c) { return label("STATUS", c); },
          render: function (c) { return '<span class="los-status los-status--' + (STATUS_TONE[c] || "plain") + '">' + esc(label("STATUS", c)) + "</span>"; } },
        { key: "src", titleKey: "debt.source", format: function (s) { return t("debt.src." + s); },
          render: function (s) { return '<span class="los-status los-status--plain los-status--' + (s === "lms" ? "info" : "success") + '">' + esc(t("debt.src." + s)) + "</span>"; } },
        { key: "instalment", titleKey: "debt.monthly", num: true, format: function (n) { return n === null ? DASH : money(n); } },
        { key: "outstanding", titleKey: "debt.outstanding", num: true, format: function (n) { return n === null ? DASH : money(n); },
          edit: { type: "number", min: 0, precision: 2, when: notLms,
            validate: function (val, row) { return gridCheck(row, "outstanding", val); } } },
        { key: "id", titleKey: "fin.actions", sortable: false, cellClass: function () { return "fin-grid__row-actions"; },
          render: function (id) { var r = find(id); return LOS.recordModals.actions(id, { noDelete: r && r.src === "lms" }); } }
      ],
      data: [], toolbar: false, collapsible: false, pageSize: 50, tableClass: "los-table--compact", exportName: "existing-loans",
      // No rowKey: line ids repeat per customer, so rows must get new ids on a customer change
      onEdit: gridEdit
    }).data("losDatatable");

    loadCustomer(idx);

    // Previous / Next, Mark Completed and Save as Draft (SF-46): per customer, companies too
    flow = LOS.sectionFlow({
      section: "customer.debt", top: $("#dbSaveTop"), bottom: $("#dbSave"), complete: true,
      save: save, state: function () { return { f: rec.facilities, r: String($("#dbRemarks").val() || "").trim() }; },
      customer: function () { return idx; }, customers: function () { return applicants.length; },
      picker: $("#dbCustomer")
    });

    $("#dbCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $("#dbForm").on("input change", "#db_institution", syncApr);
    // A corrected field drops its rule message
    $("#dbForm").on("input change", ".los-field__control", function () {
      if ($(this).closest(".los-field").hasClass("los-field--error") && String($(this).val() || "") !== "") LOS.fieldError($(this), "");
    });

    $("#dbTable").on("click", "[data-fin-act]", function () {
      var r = find($(this).data("id"));
      if (!r) return;
      var act = $(this).data("fin-act");
      if (act === "edit") {
        var vals = {};
        FIELDS.forEach(function (f) { vals[f.name] = r[f.name]; });
        sub.fill(vals);
        FIELDS.forEach(function (f) { LOS.fieldError($f(f.name), ""); });
        syncApr();
        setEditing(r);
        $f(r.src === "lms" ? "apr" : "institution").trigger("focus");
      } else if (act === "view") {
        view(r);
      } else if (r.src !== "lms") {
        LOS.recordModals.confirmDelete(function () {
          list().splice(list().indexOf(r), 1);
          if (String(editing) === String(r.id)) { sub.clear(); resetEditor(); }
          refresh();
          LOS.toast({ type: "success", title: t("debt.title"), message: t("fin.deleted") });
        });
      }
    });

    $("#dbPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      relabelLists();
      fillCustomers();
      if (flow) flow.render();
      refresh();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
