/* =============================================================================
 * PAGE — Identification Details (views/identification-details.html?app=…&c=…)
 * BRD §15.4.4 · SF-29 (screen), SF-30 (entry checks), SF-31 (required IDs),
 * SF-32 (expiry alerts)
 * -----------------------------------------------------------------------------
 * Every ID document of each customer of the open application (companies too).
 * Customer Type picks the customer (c = index in LOS_APP.summary().applicants).
 * The ID captured on the lead is listed as "From Lead": type and number
 * locked, cannot be deleted. Rules, types and dates: LOS_ID (id-data.js).
 * Data: LOS_APP.summary().applicants[c].ids (saved record or lead / demo
 * data) → LOS_ID.store.
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/identities.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, ID = window.LOS_ID;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var STATUS_PILL = { valid: "success", expiring: "warning", expired: "danger", noExpiry: "plain" };

  var v, applicants, idx = 0, list = [], editing = null, sub, dt, flow;
  var $type, $number, $issue, $expiry, $alert;

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function typeLabel(c) { return t("lead.idType." + c); }
  function customer() { return applicants[idx]; }
  /** Helper text under ID Number (i18n key, or "" for none) */
  function numberHelp(key) {
    var $h = $("#idNumberHelp");
    if (key) $h.attr("data-i18n", key).text(t(key)); else $h.removeAttr("data-i18n").text("");
  }
  function find(id) { return list.filter(function (r) { return String(r.id) === String(id); })[0] || null; }

  /* ------------------------------------------------------------ Options */
  function fillCustomers() {
    $("#idCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  function fillTypes() {
    var cur = $type.val();
    $type.html('<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" + ID.types(customer().category).map(function (c) {
      return '<option value="' + esc(c) + '" data-i18n="lead.idType.' + esc(c) + '">' + esc(typeLabel(c)) + "</option>";
    }).join(""));
    if (cur) $type.val(cur);
  }

  /* ------------------------------------------- Editor: rules per ID type */
  function syncType() {
    var type = $type.val(), exp = !type || ID.needsExpiry(type);
    $number.attr("maxlength", type ? ID.maxLength(type) : 30);
    numberHelp(ID.helpKey(type));
    if (type) $number.val(ID.clean(type, $number.val()));
    // IDs that never expire (OQ-50): no expiry date, no renewal alert
    $expiry.prop({ disabled: !exp, required: exp });
    if (!exp) { $expiry.val(""); LOS.fieldError($expiry, ""); $alert.prop("checked", false); }
    $("#idExpiryReq").prop("hidden", !exp);
    $("#idExpiryHelp").prop("hidden", exp);
    $alert.prop("disabled", !exp);
    syncValidity();
  }

  function syncValidity() {
    var d = ID.validity($expiry.val());
    $("#idValidity").val(d === null ? "" : String(d));
  }

  /** Lead ID being edited: type and number locked */
  function lock(on) {
    $type.prop("disabled", on);
    $number.prop("readonly", on);
    if (on) numberHelp("id.leadLocked");
  }

  function setEditing(rec) {
    editing = rec ? rec.id : null;
    $("#idForm [data-subform-update]").prop("disabled", !rec);
    var n = rec ? list.indexOf(rec) + 1 : 0;
    $("#idEditing").prop("hidden", !rec).text(rec ? t("fin.editing").replace("{n}", n) : "");
    lock(!!(rec && rec.src === "lead"));
  }

  function resetEditor() {
    setEditing(null);
    $alert.prop("disabled", false);
    $expiry.prop({ disabled: false, required: true });
    $("#idExpiryReq").prop("hidden", false);
    $("#idExpiryHelp").prop("hidden", true);
    numberHelp("");
    $("#idValidity").val("");
  }

  /** Values of the editor → record; rule errors shown on the fields */
  function record(values, id, src) {
    var type = $type.val();
    var rec = {
      id: id, type: type, number: String(values.number || "").trim(), issue: values.issue,
      expiry: ID.needsExpiry(type) ? values.expiry : "", renewal: values.renewal || "no",
      alert: ID.needsExpiry(type) && [].concat(values.alert || []).length > 0, src: src || ""
    };
    var e = ID.check(rec, list);
    [["type", $type], ["number", $number], ["issue", $issue], ["expiry", $expiry]].forEach(function (p) {
      LOS.fieldError(p[1], e[p[0]] && e[p[0]] !== "wiz.required" ? e[p[0]] : "");
    });
    var first = ["type", "number", "issue", "expiry"].filter(function (k) { return e[k]; })[0];
    if (first) { ({ type: $type, number: $number, issue: $issue, expiry: $expiry })[first].trigger("focus"); return null; }
    return rec;
  }

  /* --------------------------------------------------------------- List */
  function rows() {
    return list.map(function (r, i) {
      var exp = ID.needsExpiry(r.type);
      return { sr: i + 1, id: r.id, type: r.type, number: r.number, issue: r.issue, expiry: exp ? r.expiry : "",
        validity: exp ? ID.validity(r.expiry) : null, status: ID.status(r), src: r.src || "added" };
    });
  }

  function statusPill(s) {
    return '<span class="los-status los-status--' + STATUS_PILL[s] + '">' + esc(t("id.status." + s)) + "</span>";
  }

  function refresh() {
    dt.setData(rows());
    renderRequired();
    renderAlerts();
  }

  function renderRequired() {
    var a = customer(), opts = { subProduct: v.lead.subProduct };
    var miss = ID.missing(list, a, opts);
    $("#idRequired").html(ID.required(a, opts).map(function (r) {
      var ok = miss.indexOf(r.type) < 0;
      return '<li class="list-inline-item mb-1"><span class="los-status los-status--' + (ok ? "success" : "danger") + '">' +
        esc(typeLabel(r.type) + " · " + t(ok ? "id.reqDone" : "id.reqMissing")) + "</span> " +
        '<small class="text-body-secondary">' + esc(t(r.reasonKey)) + "</small></li>";
    }).join(""));
  }

  /* ------------------------------------------------------ In-grid edit */
  // Same rules as the editor (LOS_ID.check): the changed field's error, else any
  // error the change brings in (e.g. an issue date after the expiry date)
  function gridCheck(row, key, val) {
    var cur = find(row.id);
    if (!cur) return "wiz.required";
    var next = Object.assign({}, cur), before = ID.check(cur, list);
    next[key] = val;
    var e = ID.check(next, list);
    return e[key] || Object.keys(e).filter(function (k) { return !before[k]; }).map(function (k) { return e[k]; })[0] || null;
  }
  /** Grid edit → the customer's list, as Update does (kept by the page's Save) */
  function gridEdit(row, key, val) {
    var cur = find(row.id);
    if (!cur) return false;
    cur[key] = val;
    // The same ID open in the editor shows the new value too
    if (String(editing) === String(cur.id)) {
      ({ number: $number, issue: $issue, expiry: $expiry })[key].val(val);
      syncValidity();
    }
    // Validity, status, required IDs and renewal alerts follow
    window.setTimeout(refresh, 0);
  }

  function alertText(r) {
    var d = ID.validity(r.expiry);
    return d < 0 ? t("id.expiredAgo").replace("{type}", typeLabel(r.type)).replace("{n}", -d)
      : t("id.expiresIn").replace("{type}", typeLabel(r.type)).replace("{n}", d);
  }

  function renderAlerts() {
    var al = ID.alerts(list);
    $("#idAlerts").html(al.length
      ? '<div class="los-alert los-alert--warning mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("id.alertTitle")) + "</strong> " +
        esc(al.map(alertText).join(" · ")) + "</div></div>"
      : "");
  }

  function view(r) {
    var exp = ID.needsExpiry(r.type), d = ID.validity(r.expiry);
    LOS.recordModals.view([
      ["id.type", typeLabel(r.type)],
      ["id.number", r.number],
      ["id.issue", A.fmt.date(r.issue) || DASH],
      ["id.expiry", exp ? A.fmt.date(r.expiry) || DASH : t("id.status.noExpiry")],
      ["id.validity", exp && d !== null ? String(d) : DASH],
      ["id.renewal", t(r.renewal === "yes" ? "fm.yes" : "fm.no")],
      ["id.alert", t(r.alert ? "fm.yes" : "fm.no")],
      ["id.statusCol", t("id.status." + ID.status(r))],
      ["fin.source", t("id.src." + (r.src || "added"))]
    ]);
  }

  /* ------------------------------------------------------------ Customer */
  function loadCustomer(i) {
    idx = i;
    var a = customer();
    $("#idCustomer").val(String(i));
    $("#idCustomerName").val(a.name);
    list = JSON.parse(JSON.stringify(a.ids || []));
    fillTypes();
    sub.clear();
    resetEditor();
    refresh();
    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    // Back: the previous screen of the section menu (Employment; companies have none yet)
    var back = a.category === "individual" ? "employment-details.html" + q : "basic-info.html?app=" + encodeURIComponent(v.appId);
    $("#idBack").attr("href", back);
    if (window.history.replaceState) window.history.replaceState(null, "", "identification-details.html" + q);
    if (flow) flow.refresh();
  }

  /* ----------------------------------------------------------------- Save */
  // opts.complete (Mark Completed): every required ID must be there · opts.quiet: no toast
  function save(opts) {
    opts = opts || {};
    var a = customer();
    var miss = ID.missing(list, a, { subProduct: v.lead.subProduct });
    if (opts.complete && miss.length) {
      LOS.toast({ type: "error", title: t("id.title"), message: t("id.missingBlock").replace("{name}", a.name).replace("{list}", miss.map(typeLabel).join(", ")) });
      return false;
    }
    ID.store.save(v.appId, idx, { ids: list });
    a.ids = JSON.parse(JSON.stringify(list));
    if (flow) flow.clean();
    if (opts.quiet) return true;
    if (miss.length) {
      LOS.toast({ type: "warning", title: t("id.title"), message: t("id.missingWarn").replace("{name}", a.name).replace("{list}", miss.map(typeLabel).join(", ")) });
    } else {
      LOS.toast({ type: "success", title: t("id.title"), message: t("id.saved").replace("{name}", a.name) });
    }
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#idPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#idAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);

    $type = $("#idType"); $number = $("#idNumber"); $issue = $("#idIssue"); $expiry = $("#idExpiry"); $alert = $("#idAlert");
    $issue.attr("max", ID.today());
    fillCustomers();

    sub = LOS.formSections.subform($("#idForm"), {
      onAdd: function (values) {
        var id = list.reduce(function (m, r) { return Math.max(m, r.id || 0); }, 0) + 1;
        var rec = record(values, id, "");
        if (!rec) return false;
        list.push(rec);
        resetEditor();
        refresh();
        LOS.toast({ type: "success", title: t("id.title"), message: t("fm.added") });
      },
      onUpdate: function (values) {
        var cur = find(editing);
        if (!cur) return false;
        var rec = record(values, cur.id, cur.src);
        if (!rec) return false;
        list[list.indexOf(cur)] = rec;
        resetEditor();
        refresh();
        LOS.toast({ type: "success", title: t("id.title"), message: t("fin.updated") });
      },
      onClear: resetEditor
    });

    dt = $("#idTable").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "type", titleKey: "id.type", format: typeLabel },
        // In-grid edit (same rules as the editor, LOS_ID.check): ID Number (not on the lead's
        // ID, locked as in the editor), Issue Date, Expiry Date (IDs that expire). Type
        // (drives expiry), validity, status, source and Sr No stay read-only.
        { key: "number", titleKey: "id.number",
          edit: { type: "text", required: true, maxLength: 30,
            when: function (row) { return row.src !== "lead"; },
            validate: function (val, row) { return gridCheck(row, "number", val); } } },
        { key: "issue", titleKey: "id.issue", format: function (x) { return x ? A.fmt.date(x) : DASH; },
          edit: { type: "date", required: true, validate: function (val, row) { return gridCheck(row, "issue", val); } } },
        { key: "expiry", titleKey: "id.expiry", format: function (x) { return x ? A.fmt.date(x) : DASH; },
          edit: { type: "date", required: true,
            when: function (row) { return ID.needsExpiry(row.type); },
            validate: function (val, row) { return gridCheck(row, "expiry", val); } } },
        { key: "validity", titleKey: "id.validity", num: true, format: function (x) { return x === null ? DASH : String(x); } },
        { key: "status", titleKey: "id.statusCol", format: function (s) { return t("id.status." + s); }, render: statusPill },
        { key: "src", titleKey: "fin.source", format: function (s) { return t("id.src." + s); },
          render: function (s) { return '<span class="los-status los-status--plain los-status--' + (s === "lead" ? "info" : "success") + '">' + esc(t("id.src." + s)) + "</span>"; } },
        { key: "id", titleKey: "fin.actions", sortable: false, cellClass: function () { return "fin-grid__row-actions"; },
          render: function (id, row) { return LOS.recordModals.actions(id, { noDelete: row.src === "lead" }); } }
      ],
      data: [], toolbar: false, collapsible: false, pageSize: 50, tableClass: "los-table--compact", exportName: "identification",
      // No rowKey: line ids repeat per customer, so rows must get new ids on a customer change
      onEdit: gridEdit
    }).data("losDatatable");

    loadCustomer(idx);

    // Previous / Next and Mark Completed (SF-34, SF-35): one per customer, companies too
    flow = LOS.sectionFlow({
      section: "customer.identification", top: $("#idSaveTop"), bottom: $("#idSave"), complete: true,
      save: save, state: function () { return list; },
      customer: function () { return idx; }, customers: function () { return applicants.length; },
      picker: $("#idCustomer")
    });

    $("#idCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $type.on("change", syncType);
    // TIN: digits only, removed as you type (SF-30)
    $number.on("input", function () {
      var type = $type.val();
      if (type && ID.clean(type, this.value) !== this.value) this.value = ID.clean(type, this.value);
    });
    $issue.on("change input", function () { $expiry.attr("min", this.value || null); });
    $expiry.on("change input", syncValidity);

    $("#idTable").on("click", "[data-fin-act]", function () {
      var r = find($(this).data("id"));
      if (!r) return;
      var act = $(this).data("fin-act");
      if (act === "edit") {
        sub.fill({ type: r.type, number: r.number, issue: r.issue, expiry: r.expiry, renewal: r.renewal || "no", alert: r.alert ? "yes" : [] });
        syncType();
        $alert.prop("checked", !!r.alert && ID.needsExpiry(r.type));
        setEditing(r);
        (r.src === "lead" ? $issue : $number).trigger("focus");
      } else if (act === "view") {
        view(r);
      } else if (r.src !== "lead") {
        LOS.recordModals.confirmDelete(function () {
          list.splice(list.indexOf(r), 1);
          if (String(editing) === String(r.id)) { sub.clear(); resetEditor(); }
          refresh();
          LOS.toast({ type: "success", title: t("id.title"), message: t("fin.deleted") });
        });
      }
    });

    $("#idPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      fillCustomers();
      if (flow) flow.render();
      fillTypes();
      if (editing) setEditing(find(editing)); else syncType();
      refresh();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
