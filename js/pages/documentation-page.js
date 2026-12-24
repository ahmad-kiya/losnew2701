/* =============================================================================
 * PAGE — Documentation (views/documentation.html?app=…)
 * BRD §15.7.1 Document Checklist · SF-79 (screen), SF-80 (upload), SF-82 (rules)
 * -----------------------------------------------------------------------------
 * Every document each customer must give up to the current stage (OQ-95),
 * from the checklist rules (region pack + client overlay, LOS_DOCS). Upload on
 * a row, or Add New Document for one outside the checklist: OSV, number and
 * expiry when the checklist asks, expiry alert, file (PDF / JPG / PNG ≤ 5 MB),
 * latitude / longitude, or Defer Stage + Remarks. Files under 1 MB are kept for
 * the session (View / Download, OQ-96). Mark Completed needs every mandatory
 * document uploaded or deferred. Scan is not built (Soon).
 * Data: LOS_APP.docs(v) (saved record, else demo data) → LOS_DOCS.store.
 * Replace with GET /api/applications/{appNo}/documents,
 * POST …/documents (multipart), DELETE …/documents/{id}.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, D = window.LOS_DOCS, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };

  var v, ctx, rec, rows = [], dt, flow, editing = null, pendingFile = null, keptFile = null, viewing = null;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function user() { return (window.LOS_LEAD && window.LOS_LEAD.currentUser && window.LOS_LEAD.currentUser()) || ""; }
  function yn(b) { return t(b ? "ex.yn.yes" : "ex.yn.no"); }
  function date(d) { return d ? A.fmt.date(d) : DASH; }
  function size(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function roleText(r) { return ROLE_KEY[r] ? t(ROLE_KEY[r]) : r; }
  function customer(i) { return ctx.customers.filter(function (c) { return c.idx === Number(i); })[0] || null; }

  /* ----------------------------------------------------------- Checklist */
  function load() { rows = D.checklist(ctx, rec.uploads); }
  function shown() {
    var f = $("#dcFilter").val();
    return f === "" || f === undefined || f === null ? rows : rows.filter(function (r) { return String(r.cust) === String(f); });
  }
  function statusPill(r) {
    var tone = r.status === "uploaded" ? "success" : r.status === "deferred" ? "info" : r.mandatory ? "danger" : "warning";
    var text = t("doc.status." + r.status) + (r.status === "deferred" && r.upload ? " → " + t("appStage." + r.upload.deferStage) : "");
    var f = D.flag(r, today());
    return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>" +
      (f ? ' <span class="los-status los-status--' + (f === "expired" ? "danger" : "warning") + '" data-dc-flag="' + f + '">' + esc(t("doc.flag." + f)) + "</span>" : "");
  }
  function btn(act, icon, key, r, disabled) {
    return '<button type="button" class="los-btn los-btn--tertiary los-btn--icon los-btn--sm" data-dc-act="' + act + '" data-key="' + esc(r.key) + '"' +
      (act === "scan" ? " data-los-soon" : "") + (disabled ? " disabled" : "") +
      ' title="' + esc(t(key)) + '" aria-label="' + esc(t(key)) + '">' + LOS.icon(icon, { cls: "los-btn__icon" }) + "</button>";
  }
  function actions(r) {
    var u = r.upload, file = u && u.file;
    return '<span class="fin-grid__btns">' + btn("upload", "upload_file", "doc.act.upload", r) + btn("scan", "photo_camera", "doc.act.scan", r) +
      btn("view", "visibility", "doc.act.view", r, !u) + btn("download", "download", "doc.act.download", r, !(file && file.data)) +
      btn("delete", "delete", "doc.act.delete", r, !u) + "</span>";
  }
  function gridRows() {
    return shown().map(function (r, i) {
      return { sr: i + 1, key: r.key, role: r.role, name: r.name, group: r.group, doc: r.doc, mandatory: r.mandatory, expiryApplicable: r.expiryApplicable,
        status: r.status, verification: r.verification, row: r };
    });
  }
  function render() {
    load();
    dt.setData(gridRows());
    totals();
  }
  function totals() {
    var c = D.counts(rows, today());
    ["required", "uploaded", "pending", "deferred"].forEach(function (k) { $("[data-dc-total=" + k + "]").text(String(c[k])); });
    var exp = rows.filter(function (r) { return D.flag(r, today()); });
    $("#dcFlags").html(exp.length ? '<div class="los-alert los-alert--warning mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(t("doc.flag.msg")) + " " + exp.map(function (r) {
        return esc(t("doc.type." + r.doc)) + " (" + esc(r.name) + ", " + esc(t("doc.flag." + D.flag(r, today()))) + " " + esc(date(r.upload.expiry)) + ")";
      }).join(", ") + "</span></div></div>" : "");
  }
  function fillFilter() {
    var cur = $("#dcFilter").val() || "";
    $("#dcFilter").html('<option value="" data-i18n="doc.allCustomers">' + esc(t("doc.allCustomers")) + "</option>" +
      ctx.customers.map(function (c) { return '<option value="' + c.idx + '">' + esc(roleText(c.role) + " · " + c.name) + "</option>"; }).join("")).val(cur);
  }

  /* ---------------------------------------------------------- Upload form */
  function laterStages() { var i = D.stageIdx(ctx.stage); return D.STAGES.filter(function (s, k) { return k > i; }); }
  var FIELDS = [
    { name: "custType", key: "doc.custType", type: "select", req: true, codes: function () {
      var out = []; ctx.customers.forEach(function (c) { if (out.indexOf(c.role) < 0) out.push(c.role); }); return out; }, text: roleText },
    { name: "cust", key: "doc.custName", type: "select", req: true, dependsOn: "custType",
      codes: function (x) { return ctx.customers.filter(function (c) { return c.role === x.custType; }).map(function (c) { return String(c.idx); }); },
      text: function (i) { var c = customer(i); return c ? c.name : ""; } },
    { name: "group", key: "doc.group", type: "select", req: true, codes: D.GROUPS, prefix: "doc.group." },
    { name: "doc", key: "doc.docType", type: "select", req: true, dependsOn: "group", codes: function (x) { return D.TYPES[x.group] || []; }, prefix: "doc.type." },
    { name: "custodian", key: "doc.custodian", type: "ro" },
    { name: "number", key: "doc.number", type: "text", max: 50 },
    { name: "expiry", key: "doc.expiry", type: "date" },
    { name: "alert", key: "doc.alert", type: "select", codes: D.YES_NO, prefix: "ex.yn.", noBlank: true },
    { name: "alertDate", key: "doc.alertDate", type: "date" },
    { name: "lat", key: "doc.lat", type: "text", max: 12 },
    { name: "lng", key: "doc.lng", type: "text", max: 13 },
    { name: "deferStage", key: "doc.deferStage", type: "select", codes: laterStages, prefix: "appStage.", help: "doc.deferHelp" },
    { name: "remarks", key: "doc.remarks", type: "text", max: D.MAX_REMARKS, col: "col-xl-6" }
  ];
  function $u(name) { return $("#dcU_" + name); }
  function field(name) { return FIELDS.filter(function (f) { return f.name === name; })[0]; }
  function vals() {
    var o = {};
    FIELDS.forEach(function (f) { if (f.type !== "ro") o[f.name] = String($u(f.name).val() || "").trim(); });
    o.osv = $u("osv").prop("checked") ? "yes" : "";
    return o;
  }
  function buildForm() {
    var html = '<div class="col-12 mb-2"><label class="los-check"><input type="checkbox" class="los-check__input" id="dcU_osv" name="osv" value="yes">' +
      '<span data-i18n="doc.osv">' + esc(t("doc.osv")) + "</span></label></div>" +
      FIELDS.slice(0, 9).map(function (f) { return RE.fieldHtml(f, "dcU"); }).join("") +
      // File (Choose Document) and its details
      '<div class="col-sm-12 col-xl-6" data-field="file"><div class="los-field">' +
        '<label class="los-field__label" for="dcU_file"><span data-i18n="doc.file">' + esc(t("doc.file")) + '</span><span class="los-field__req" data-dc-req="file">*</span></label>' +
        '<input class="los-field__control" type="file" id="dcU_file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">' +
        '<div class="los-field__meta"><span class="los-field__helper" id="dcFileInfo"></span><span class="los-field__error"></span></div></div></div>' +
      FIELDS.slice(9, 11).map(function (f) { return RE.fieldHtml(f, "dcU"); }).join("") +
      '<div class="col-sm-12 col-xl-3 d-flex align-items-start pt-xl-4 mb-3"><button type="button" class="los-btn los-btn--tertiary los-btn--sm" id="dcLocate" data-i18n="doc.locate">' + esc(t("doc.locate")) + "</button></div>" +
      FIELDS.slice(11).map(function (f) { return RE.fieldHtml(f, "dcU"); }).join("");
    $("#dcUploadFields").html(html);
    $u("lat").attr("inputmode", "decimal"); $u("lng").attr("inputmode", "decimal");
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#dcUploadFields"));
  }
  function refill(changed) {
    var x = vals();
    FIELDS.forEach(function (f) {
      if (f.dependsOn && (!changed || f.dependsOn === changed)) {
        var $c = $u(f.name), cur = $c.val();
        $c.html(RE.optionsHtml(f, x)).val(cur);
        if ($c.val() === null) $c.val("");
      }
    });
    rules();
  }
  function setReq(name, on) {
    var $c = name === "file" ? $u("file") : $u(name);
    $c.prop("required", !!on);
    var $l = $c.closest(".los-field").find(".los-field__label");
    $l.find(".los-field__req").remove();
    if (on) $l.append('<span class="los-field__req">*</span>');
  }
  function rule() { var x = vals(); return x.cust && x.doc ? D.ruleFor(ctx, x.cust, x.doc) : null; }
  // Required marks follow the checklist rule; a deferral needs no file but a reason
  function rules() {
    var x = vals(), r = rule() || {}, deferred = !!x.deferStage;
    setReq("number", r.numberReq && !deferred);
    setReq("expiry", r.expiry && !deferred);
    setReq("file", !deferred && !keptFile);
    setReq("remarks", deferred);
    var alertOn = x.alert === "yes";
    $("#dcUploadFields [data-field=alertDate]").prop("hidden", !alertOn);
    $u("alertDate").prop("disabled", !alertOn);
    setReq("alertDate", alertOn);
  }
  function clearErrors() {
    FIELDS.concat([{ name: "file" }]).forEach(function (f) { LOS.fieldError($u(f.name), ""); });
  }
  function fileInfo() {
    var f = pendingFile || keptFile;
    $("#dcFileInfo").text(f ? f.name + " · " + size(f.size) + (pendingFile ? "" : " · " + t("doc.fileKept")) : "");
  }

  /** row: a checklist row (Upload) or null (Add New Document) */
  function openUpload(row) {
    editing = row;
    pendingFile = null;
    var u = row && row.upload;
    keptFile = u && (u.file || u.sample) ? (u.file || { name: "", size: 0 }) : null;
    $("#dcUploadForm")[0].reset();
    clearErrors();
    var c = row ? customer(row.cust) : null;
    $u("custType").val(c ? c.role : ""); refill("custType");
    $u("cust").val(c ? String(c.idx) : "");
    $u("group").val(row ? row.group : ""); refill("group");
    $u("doc").val(row ? row.doc : "");
    $u("custodian").val(user());
    ["number", "expiry", "alertDate", "lat", "lng", "remarks", "deferStage"].forEach(function (k) { $u(k).val(u && u[k] ? u[k] : ""); });
    $u("alert").val(u && u.alert === "yes" ? "yes" : "no");
    $u("osv").prop("checked", !!(u && u.osv === "yes"));
    // A checklist row fixes the customer and the document (BRD: non-editable on Upload)
    ["custType", "cust", "group", "doc"].forEach(function (k) { $u(k).prop("disabled", !!row); });
    $("#dcUploadTitle").text(t(row ? "doc.upload.title" : "doc.addNew"));
    rules(); fileInfo();
    showModal("#dcUploadModal");
  }

  function readFile(input) {
    var f = input.files && input.files[0];
    pendingFile = null;
    LOS.fieldError($u("file"), "");
    if (!f) { fileInfo(); return; }
    var e = D.checkFile({ name: f.name, size: f.size });
    if (e.file) { LOS.fieldError($u("file"), e.file); input.value = ""; fileInfo(); return; }
    pendingFile = { name: f.name, size: f.size, type: f.type };
    fileInfo();
    // Small files are kept for the session so View / Download work (OQ-96)
    if (f.size <= D.FILE.keepBytes && window.FileReader) {
      var p = pendingFile, rd = new window.FileReader();
      rd.onload = function () { if (pendingFile === p) p.data = rd.result; };
      rd.readAsDataURL(f);
    }
  }

  function saveUpload() {
    var x = vals();
    var u = Object.assign({}, x, { file: pendingFile, hasFile: !!keptFile && !pendingFile });
    var e = D.checkUpload(u, { stage: ctx.stage, rule: rule(), today: today() });
    clearErrors();
    var first = null;
    Object.keys(e).forEach(function (k) { LOS.fieldError($u(k), e[k]); if (!first) first = k; });
    if (first) { $u(first).trigger("focus"); return; }
    var deferred = !!x.deferStage;
    var prev = editing && editing.upload;
    var next = rec.uploads.reduce(function (m, r) { return Math.max(m, r.id || 0); }, 0) + 1;
    var up = {
      id: next, cust: Number(x.cust), group: x.group, doc: x.doc, osv: x.osv, number: x.number, expiry: x.expiry, alert: x.alert,
      alertDate: x.alert === "yes" ? x.alertDate : "", lat: x.lat, lng: x.lng, deferStage: x.deferStage, remarks: x.remarks,
      file: deferred ? null : (pendingFile || (prev && prev.file) || null), sample: !deferred && !pendingFile && !!(prev && prev.sample),
      custodian: user(), by: user(), at: today(), verification: deferred ? "" : "pending"
    };
    rec.uploads.push(up);
    if (!D.store.save(v.appId, rec)) {
      // Browser storage full: keep the details and the file name only
      if (up.file) delete up.file.data;
      D.store.save(v.appId, rec);
      LOS.toast({ type: "warning", title: t("doc.title"), message: t("doc.notKept") });
    }
    hideModal("#dcUploadModal");
    render();
    if (flow) flow.clean();
    LOS.toast({ type: "success", title: t("doc.title"), message: t(deferred ? "doc.deferred" : "doc.uploaded").replace("{doc}", t("doc.type." + up.doc)) });
  }

  // Bootstrap ignores hide() / show() while a modal is still opening / closing:
  // wait for the transition to end
  function showModal(sel) {
    var $m = $(sel), m = window.bootstrap.Modal.getOrCreateInstance(sel);
    if ($m.data("dcClosing")) $m.one("hidden.bs.modal", function () { m.show(); }); else m.show();
  }
  function hideModal(sel) {
    var $m = $(sel), m = window.bootstrap.Modal.getOrCreateInstance(sel);
    if ($m.data("dcOpening")) $m.one("shown.bs.modal", function () { m.hide(); }); else m.hide();
  }

  /* ---------------------------------------------------- View / Download */
  function find(key) { return rows.filter(function (r) { return r.key === key; })[0] || null; }
  function view(r) {
    var u = r.upload;
    if (!u) return;
    viewing = r;
    var f = u.file;
    var facts = [
      ["doc.custType", roleText(r.role)], ["doc.custName", r.name], ["doc.group", t("doc.group." + r.group)], ["doc.docType", t("doc.type." + r.doc)],
      ["doc.colStatus", t("doc.status." + r.status)], ["doc.number", u.number || DASH], ["doc.expiry", date(u.expiry)],
      ["doc.alertDate", u.alert === "yes" ? date(u.alertDate) : DASH], ["doc.osvShort", yn(u.osv === "yes")], ["doc.custodian", u.custodian || DASH],
      ["doc.uploadedBy", (u.by || DASH) + " · " + date(u.at)], ["doc.colVerification", r.verification ? t("doc.ver." + r.verification) : DASH],
      ["doc.deferStage", u.deferStage ? t("appStage." + u.deferStage) : DASH], ["doc.location", u.lat && u.lng ? u.lat + ", " + u.lng : DASH],
      ["doc.remarks", u.remarks || DASH], ["doc.file", f ? f.name + " · " + size(f.size) : DASH]
    ];
    var preview = "";
    if (f && f.data && /^data:image\//.test(f.data)) preview = '<img class="img-fluid border rounded" src="' + esc(f.data) + '" alt="' + esc(f.name) + '">';
    else if (f && f.data && /^data:application\/pdf/.test(f.data)) preview = '<iframe class="w-100 border rounded" style="height:60vh" data-dc-src="' + esc(f.data) + '" title="' + esc(f.name) + '"></iframe>';
    else if (u.sample) preview = '<p class="los-alert los-alert--info mb-0" role="status" data-dc-sample>' + esc(t("doc.view.sample")) + "</p>";
    else if (f) preview = '<p class="los-alert los-alert--info mb-0" role="status">' + esc(t("doc.view.notKept")) + "</p>";
    $("#dcViewBody").html('<dl class="app-facts">' + facts.map(function (it) {
      return '<div class="app-facts__item"><dt>' + esc(t(it[0])) + "</dt><dd>" + esc(it[1]) + "</dd></div>";
    }).join("") + "</dl>" + (preview ? '<div class="mt-3" data-dc-preview>' + preview + "</div>" : ""));
    $("#dcViewDownload").prop("disabled", !(f && f.data));
    showModal("#dcViewModal");
  }
  function download(r) {
    var f = r && r.upload && r.upload.file;
    if (!f || !f.data) return;
    var a = document.createElement("a");
    a.href = f.data; a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function remove(r) {
    LOS.recordModals.confirmDelete(function () {
      // Removes the document (and its earlier versions): the row is Pending again
      rec.uploads = rec.uploads.filter(function (u) {
        return r.inChecklist ? !(Number(u.cust) === r.cust && u.doc === r.doc) : u.id !== r.upload.id;
      });
      D.store.save(v.appId, rec);
      render();
      LOS.toast({ type: "success", title: t("doc.title"), message: t("fin.deleted") });
    });
  }

  /* ----------------------------------------------------------------- Save */
  // Uploads are kept when saved in the popup; Mark Completed needs every
  // mandatory document uploaded or deferred (SF-82)
  function save(opts) {
    opts = opts || {};
    if (opts.complete) {
      var issues = D.completionIssues(rows);
      if (issues.length) {
        LOS.toast({ type: "error", title: t("doc.title"), message: t("doc.err.pending").replace("{list}", issues.map(function (r) {
          return t("doc.type." + r.doc) + " (" + r.name + ")";
        }).join(", ")) });
        return false;
      }
    }
    D.store.save(v.appId, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("doc.title"), message: t("doc.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#dcPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#dcAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    ctx = A.docContext(v);
    rec = A.docs(v) || { uploads: [] };
    $("#dcBack").attr("href", "follow-up.html?app=" + encodeURIComponent(v.appId));

    fillFilter();
    dt = $("#dcGrid").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "role", titleKey: "doc.custType", format: roleText },
        { key: "name", titleKey: "doc.custName" },
        { key: "group", titleKey: "doc.group", format: function (g) { return g ? t("doc.group." + g) : DASH; } },
        { key: "doc", titleKey: "doc.docType", format: function (d) { return t("doc.type." + d); } },
        { key: "mandatory", titleKey: "doc.colMandatory", format: yn },
        { key: "expiryApplicable", titleKey: "doc.colExpiry", format: yn },
        { key: "status", titleKey: "doc.colStatus", render: function (s, row) { return statusPill(row.row); } },
        { key: "verification", titleKey: "doc.colVerification", format: function (x) { return x ? t("doc.ver." + x) : DASH; } },
        { key: "key", titleKey: "fin.actions", sortable: false, filter: false, cellClass: function () { return "fin-grid__row-actions"; },
          render: function (k, row) { return actions(row.row); } }
      ],
      data: [], toolbar: true, searchable: true, exports: ["csv", "xls"], exportName: "document-checklist",
      collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact"
    }).data("losDatatable");
    render();

    $("#dcFilter").on("change", function () { dt.setData(gridRows()); });
    $("#dcGrid").on("click", "[data-dc-act]", function () {
      var r = find($(this).attr("data-key")), act = $(this).attr("data-dc-act");
      if (!r || act === "scan") return;          // Scan: Soon toast (shell.js)
      if (act === "upload") openUpload(r);
      else if (act === "view") view(r);
      else if (act === "download") download(r);
      else if (act === "delete") remove(r);
    });
    $("#dcAddBtn").on("click", function () { openUpload(null); });

    $("#dcUploadModal, #dcViewModal").on("show.bs.modal", function () { $(this).data("dcOpening", true); })
      .on("shown.bs.modal", function () {
        $(this).data("dcOpening", false);
        // The PDF preview loads once the modal is open (it would slow the opening)
        $(this).find("iframe[data-dc-src]").each(function () { this.src = this.getAttribute("data-dc-src"); this.removeAttribute("data-dc-src"); });
      })
      .on("hide.bs.modal", function () { $(this).data("dcClosing", true); })
      .on("hidden.bs.modal", function () { $(this).data("dcClosing", false); });

    buildForm();
    $("#dcUploadFields").on("change", "#dcU_custType", function () { refill("custType"); });
    $("#dcUploadFields").on("change", "#dcU_group", function () { refill("group"); });
    $("#dcUploadFields").on("change", "#dcU_cust, #dcU_doc, #dcU_deferStage, #dcU_alert", rules);
    $("#dcUploadFields").on("change", "#dcU_file", function () { readFile(this); });
    $("#dcUploadFields").on("input change", ".los-field__control", function () {
      if (this.id !== "dcU_file" && String($(this).val() || "") !== "") LOS.fieldError($(this), "");
    });
    $("#dcUploadFields").on("click", "#dcLocate", function () {
      // OQ-97: typed, or taken from the browser's location
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(function (p) {
        $u("lat").val(p.coords.latitude.toFixed(6)); $u("lng").val(p.coords.longitude.toFixed(6));
      }, function () { LOS.toast({ type: "warning", title: t("doc.locate"), message: t("doc.locateFailed") }); });
    });
    $("#dcUploadReset").on("click", function () { openUpload(editing); });
    $("#dcUploadSave").on("click", saveUpload);
    $("#dcViewDownload").on("click", function () { download(viewing); });

    // Previous / Next and Mark Completed (SF-82): one checklist per application
    flow = LOS.sectionFlow({
      section: "documentation", top: $("#dcSaveTop"), bottom: $("#dcSave"), complete: true,
      save: save, state: function () { return rec.uploads; }
    });
    $("#dcPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var keep = vals();
      fillFilter();
      buildForm();
      FIELDS.forEach(function (f) { if (f.type !== "ro") $u(f.name).val(keep[f.name]); });
      refill(); $u("cust").val(keep.cust); $u("doc").val(keep.doc); $u("custodian").val(user());
      $u("osv").prop("checked", keep.osv === "yes");
      if (editing) ["custType", "cust", "group", "doc"].forEach(function (k) { $u(k).prop("disabled", true); });
      rules(); fileInfo();
      render();
      if (flow) flow.render();
    });
  });

})(window.jQuery, window);
