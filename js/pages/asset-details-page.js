/* =============================================================================
 * PAGE — Asset Details (views/asset-details.html?app=…)
 * BRD §15.6.2 Collateral Details · SF-74 (screen), SF-75 (coverage), SF-76 (search)
 * -----------------------------------------------------------------------------
 * The collateral of the open application (OQ-89): one list; the form follows
 * the Collateral Type (Vehicle, Real Estate, Lien on Financial Instrument,
 * Bank Guarantee). Coverage panel: allocated value ÷ loan amount against the
 * sub product minimum (OQ-90; a warning, not a block). Collateral Search finds
 * the lender's existing collateral, shows the loans it already covers and
 * fills the form with the coverage left; fully used collateral is refused.
 * Rules, masters, sample search data: LOS_ASSET (asset-data.js).
 * Data: LOS_APP.assets(v) (saved record, else demo data) → LOS_ASSET.store;
 * the Summary and Credit Assessment read it through LOS_APP.summary().collateral.
 * Replace with GET / PUT /api/applications/{appNo}/collateral and
 * GET /api/collateral?type=&idType=&id=.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, AS = window.LOS_ASSET, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };
  var DASH = "—";

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var v, applicants, loan, ed, flow, searchFields, hits = [];

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function is() { var types = [].slice.call(arguments); return function (x) { return types.indexOf(x.type) > -1; }; }
  function label(prefix) { return function (c) { return c ? t(prefix + c) : DASH; }; }
  function ownerText(i) { var a = applicants[Number(i)]; return a ? t(ROLE_KEY[a.role]) + " · " + a.name : ""; }
  function towns() { return window.LOS_ADDRESS ? window.LOS_ADDRESS.region().towns : []; }
  function townName(c) { var x = towns().filter(function (w) { return w.code === c; })[0]; return x ? x.name : c; }
  function banks() { return window.LOS_EXTRA ? window.LOS_EXTRA.region().banks : []; }
  function bankName(c) { var b = banks().filter(function (x) { return x.code === c; })[0]; return b ? b.name : c; }
  var same = function (c) { return c; };
  var pct = function (n) { return n === "" || n === null || n === undefined ? DASH : Number(n).toFixed(2) + "%"; };

  /* -------------------------------------------------------------- Fields */
  // Common fields, then the Collateral Type's own (BRD §15.6.2.2.1–4)
  function fields() {
    var R = AS.region();
    var VEH = is("vehicle"), RE_ = is("realEstate"), LIEN = is("lien"), BG = is("guarantee"), VAL = is("vehicle", "realEstate");
    return [
      { name: "type", key: "ast.collType", type: "select", codes: AS.TYPES, prefix: AS.LABEL.TYPES, req: true },
      { name: "subType", key: "ast.subType", type: "select", dependsOn: "type", req: true,
        codes: function (x) { return AS.SUB_TYPES[x.type] || []; }, prefix: AS.LABEL.SUB_TYPES },
      { name: "owner", key: "ast.owner", type: "select", req: true, noBlank: true,
        codes: function () { return applicants.map(function (a, i) { return String(i); }); }, text: ownerText, format: ownerText },
      { name: "charge", key: "ast.charge", type: "select", codes: AS.CHARGE, prefix: AS.LABEL.CHARGE, req: true },
      { name: "cover", key: "ast.cover", type: "select", codes: AS.COVER, prefix: AS.LABEL.COVER, req: true, noBlank: true },
      { name: "value", key: "ast.value", type: "num", req: true, format: money },
      { name: "coverage", key: "ast.coverage", type: "num", req: true, maxVal: 100, help: "ast.coverageHelp", format: pct },
      { name: "allocated", key: "ast.allocated", type: "ro", compute: function (x) { return x.value === "" ? "" : money(AS.allocated(x)); } },
      { name: "used", key: "ast.used", type: "ro", store: true, help: "ast.usedHelp", when: function (x) { return Number(x.used) > 0; },
        compute: function (x) { return x.used; }, format: pct },
      // Vehicle
      { name: "make", key: "ast.make", type: "select", codes: R.makes, text: same, req: true, when: VEH },
      { name: "model", key: "ast.model", type: "text", req: true, max: 100, when: VEH },
      { name: "year", key: "ast.year", type: "int", req: true, when: VEH },
      { name: "chassis", key: "ast.chassis", type: "text", req: true, max: 50, when: VEH },
      { name: "engine", key: "ast.engine", type: "text", max: 50, when: VEH },
      { name: "regNo", key: "ast.regNo", type: "text", max: 20, when: VEH },
      { name: "colour", key: "ast.colour", type: "text", max: 30, when: VEH },
      { name: "fuel", key: "ast.fuel", type: "select", codes: AS.FUEL, prefix: AS.LABEL.FUEL, when: VEH },
      { name: "usage", key: "ast.usage", type: "select", codes: AS.USAGE, prefix: AS.LABEL.USAGE, when: VEH },
      { name: "condition", key: "ast.condition", type: "select", codes: AS.CONDITION, prefix: AS.LABEL.CONDITION, req: true, when: VEH, help: "ast.conditionHelp" },
      { name: "mileage", key: "ast.mileage", type: "int", when: VEH },
      { name: "price", key: "ast.price", type: "num", when: VEH, format: money },
      { name: "dealer", key: "ast.dealer", type: "select", codes: (window.LOS_LEAD && window.LOS_LEAD.DEALERS) || [], text: same, when: VEH },
      { name: "ppsr", key: R.registryKey, type: "text", max: 30, when: VEH },
      // Real Estate
      { name: "titleNo", key: "ast.titleNo", type: "text", req: true, max: 30, when: RE_ },
      { name: "deedNo", key: "ast.deedNo", type: "text", max: 30, when: RE_ },
      { name: "landType", key: "ast.landType", type: "select", codes: R.landTypes, prefix: AS.LABEL.LAND_TYPE, req: true, when: RE_ },
      { name: "area", key: "ast.area", type: "int", when: RE_ },
      { name: "address", key: "ast.address", type: "text", req: true, max: 200, when: RE_ },
      { name: "town", key: "ast.town", type: "select", codes: function () { return towns().map(function (w) { return w.code; }); }, text: townName, req: true, when: RE_ },
      { name: "propertyAge", key: "ast.propertyAge", type: "int", when: RE_ },
      { name: "mortgagor", key: "ast.mortgagor", type: "text", max: 100, when: RE_ },
      { name: "mortgagee", key: "ast.mortgagee", type: "text", max: 100, when: RE_ },
      // Valuation (vehicles: required when used)
      { name: "valuer", key: "ast.valuer", type: "text", max: 100, when: VAL },
      { name: "valDate", key: "ast.valDate", type: "date", past: true, when: VAL },
      { name: "valAmount", key: "ast.valAmount", type: "num", when: VAL, format: money },
      // Lien on Financial Instrument
      { name: "institution", key: "ast.institution", type: "text", req: true, max: 100, when: LIEN },
      { name: "account", key: "ast.account", type: "text", req: true, max: 30, when: LIEN },
      { name: "instrument", key: "ast.instrument", type: "select", codes: AS.INSTRUMENT, prefix: AS.LABEL.INSTRUMENT, req: true, when: LIEN },
      { name: "balance", key: "ast.balance", type: "num", when: LIEN, format: money },
      { name: "maturity", key: "ast.maturity", type: "date", when: LIEN },
      { name: "lienAmount", key: "ast.lienAmount", type: "num", req: true, when: LIEN, format: money },
      { name: "lienStatus", key: "ast.lienStatus", type: "select", codes: AS.LIEN_STATUS, prefix: AS.LABEL.LIEN_STATUS, req: true, when: LIEN },
      // Bank Guarantee
      { name: "bank", key: "ast.bank", type: "select", codes: function () { return banks().map(function (b) { return b.code; }); }, text: bankName, req: true, when: BG },
      { name: "billRef", key: "ast.billRef", type: "text", req: true, max: 50, when: BG },
      { name: "created", key: "ast.created", type: "date", req: true, past: true, when: BG },
      { name: "expiry", key: "ast.expiry", type: "date", req: true, when: BG },
      { name: "amount", key: "ast.amount", type: "num", req: true, when: BG, format: money },
      { name: "remarks", key: "ast.remarks", type: "text", max: 200, col: "col-xl-6" }
    ];
  }

  /* ------------------------------------------------------------ Coverage */
  function alertHtml(tone, icon, text) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(text) + "</span></div></div>";
  }
  function coverage() {
    var c = AS.coverage(ed.list, loan, v.lead.subProduct);
    $("[data-ad-total=loan]").text(money(loan));
    $("[data-ad-total=min]").text(c.min ? c.min + "%" : DASH);
    $("[data-ad-total=allocated]").text(money(c.allocated));
    $("[data-ad-total=ratio]").text(c.ratio === null ? DASH : c.ratio.toFixed(2) + "%");
    var html;
    if (c.unsecured) html = alertHtml("info", "info", t("ast.cov.unsecured"));
    else if (!c.ok) html = alertHtml("warning", "warning", t("ast.cov.below").replace("{ratio}", c.ratio === null ? "0" : c.ratio.toFixed(2)).replace("{min}", c.min));
    else html = alertHtml("success", "success", t("ast.cov.ok").replace("{min}", c.min));
    $("#adCoverAlert").html(html);
  }

  /* ------------------------------------------------------ Collateral Search */
  var SEARCH = [
    { name: "type", key: "ast.collType", type: "select", codes: AS.TYPES, prefix: AS.LABEL.TYPES, req: true, col: "col-sm-6 col-xl-3" },
    { name: "idType", key: "ast.search.idType", type: "select", dependsOn: "type", codes: function (x) { return AS.ID_TYPES[x.type] || []; },
      text: function (c) { return c === "registry" ? t(AS.region().registryKey) : t(AS.LABEL.ID_TYPES + c); }, col: "col-sm-6 col-xl-3" },
    { name: "id", key: "ast.search.id", type: "text", max: 50, col: "col-sm-6 col-xl-3" },
    { name: "clientId", key: "ast.search.clientId", type: "text", max: 30, help: "ast.search.clientIdHelp", col: "col-sm-6 col-xl-3" }
  ];
  function $s(name) { return $("#adS_" + name); }
  function searchValues() { var o = {}; SEARCH.forEach(function (f) { o[f.name] = String($s(f.name).val() || "").trim(); }); return o; }
  function refillSearch() {
    var x = searchValues(), $c = $s("idType"), cur = $c.val();
    $c.html(RE.optionsHtml(SEARCH[1], x)).val(cur);
    if ($c.val() === null) $c.val("");
  }
  function renderSearchFields() {
    $("#adSearchFields").html(SEARCH.map(function (f) { return RE.fieldHtml(f, "adS"); }).join(""));
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#adSearchFields"));
  }

  function renderHits() {
    var $r = $("#adSearchResults");
    if (hits === null) { $r.empty(); return; }
    if (!hits.length) {
      $r.html('<p class="los-table__empty small mb-0" role="status" data-i18n="ast.search.none">' + esc(t("ast.search.none")) + "</p>");
      return;
    }
    $r.html('<div class="table-responsive"><table class="los-table los-table--compact"><thead><tr>' +
      ["ast.search.idType", "ast.search.id", "ast.owner", "ast.value", "ast.search.links", "ast.used", ""].map(function (k) {
        return '<th scope="col"' + (k === "ast.value" || k === "ast.used" ? ' class="is-num"' : "") + ">" + (k ? esc(t(k)) : '<span class="visually-hidden">' + esc(t("ast.search.select")) + "</span>") + "</th>";
      }).join("") + "</tr></thead><tbody>" +
      hits.map(function (h, i) {
        var links = h.links.length ? h.links.map(function (l) { return esc(l.account) + " · " + esc(Number(l.coverage).toFixed(2)) + "%"; }).join("<br>") : esc(t("ast.search.noLinks"));
        return "<tr><td>" + esc(SEARCH[1].text(h.idType)) + "</td><td>" + esc(h.id) + "</td><td>" + esc(h.ownerName) + '</td><td class="is-num">' + esc(money(h.value)) +
          "</td><td>" + links + '</td><td class="is-num">' + esc(h.used.toFixed(2)) + "%</td>" +
          '<td><button type="button" class="los-btn los-btn--secondary los-btn--sm" data-ad-pick="' + i + '">' + esc(t("ast.search.select")) + "</button></td></tr>";
      }).join("") + "</tbody></table></div>");
  }

  function runSearch() {
    var q = searchValues();
    LOS.fieldError($s("type"), q.type ? "" : "wiz.required");
    if (!q.type) { hits = null; renderHits(); return; }
    if (!q.id && !q.clientId) { LOS.fieldError($s("id"), "ast.search.needId"); hits = null; renderHits(); return; }
    LOS.fieldError($s("id"), "");
    hits = AS.search(q);
    renderHits();
  }

  function pick(i) {
    var h = hits[i];
    if (!h) return;
    // BRD §15.6.2.2: a fully used collateral cannot be taken for a new loan
    if (h.used >= 100) {
      $("#adSearchResults").prepend(alertHtml("danger", "error", t("ast.err.fullyUsed")));
      return;
    }
    ed.prefill(Object.assign({ owner: "0", charge: h.type === "lien" ? "lienCash" : h.type === "realEstate" ? "pariPassu" : "others" }, AS.fromSearch(h)));
    window.bootstrap.Modal.getOrCreateInstance("#adSearchModal").hide();
    LOS.toast({ type: "info", title: t("ast.search.title"), message: t("ast.search.filled").replace("{left}", (100 - h.used).toFixed(2)) });
  }

  /* ----------------------------------------------------------------- Save */
  // No collateral is required (OQ-91); Save, draft and Mark Completed save the same way
  function save(opts) {
    opts = opts || {};
    AS.store.save(v.appId, { assets: ed.list });
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("ast.title"), message: t("ast.saved") });
    return true;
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
    loan = Number(A.terms(v).amount) || 0;
    $("#adBack").attr("href", "references.html?app=" + encodeURIComponent(v.appId));

    ed = LOS.recordEditor($("#adAssets"), {
      id: "adAsset", title: "ast.sec.collateral", fields: fields(), blank: AS.BLANK, exportName: "collateral",
      check: function (r, list) { return AS.checkAsset(r, list, today()); },
      row: function (r) { return { type: r.type, subType: r.subType, collId: AS.key(r), owner: r.owner, value: Number(r.value) || 0, coverage: Number(r.coverage) || 0, allocated: AS.allocated(r) }; },
      columns: [
        { key: "type", titleKey: "ast.collType", format: label(AS.LABEL.TYPES) },
        { key: "subType", titleKey: "ast.subType", format: label(AS.LABEL.SUB_TYPES) },
        { key: "collId", titleKey: "ast.collId" },
        { key: "owner", titleKey: "ast.owner", format: function (i) { return applicants[Number(i)] ? applicants[Number(i)].name : DASH; } },
        { key: "value", titleKey: "ast.value", num: true, format: money },
        { key: "coverage", titleKey: "ast.coverage", num: true, format: pct },
        { key: "allocated", titleKey: "ast.allocated", num: true, format: money }
      ],
      onChange: coverage
    });
    ed.setList(A.assets(v));
    coverage();

    renderSearchFields();
    $("#adSearchBtn").on("click", function () {
      $s("type").val(String($("#adAsset_type").val() || "")); refillSearch();
      window.bootstrap.Modal.getOrCreateInstance("#adSearchModal").show();
    });
    $("#adSearchFields").on("change", "#adS_type", refillSearch);
    $("#adSearchFields").on("keydown", "input", function (e) { if (e.key === "Enter") { e.preventDefault(); runSearch(); } });
    $("#adSearchGo").on("click", runSearch);
    $("#adSearchReset").on("click", function () {
      SEARCH.forEach(function (f) { $s(f.name).val(""); LOS.fieldError($s(f.name), ""); });
      refillSearch(); hits = null; renderHits();
    });
    $("#adSearchResults").on("click", "[data-ad-pick]", function () { pick(Number($(this).attr("data-ad-pick"))); });

    // Previous / Next, Mark Completed and Save as Draft (SF-78): one record per application
    flow = LOS.sectionFlow({
      section: "asset", top: $("#adSaveTop"), bottom: $("#adSave"), complete: true,
      save: save, state: function () { return ed.list; }
    });

    $("#adPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      ed.relabel();
      var cur = searchValues();
      renderSearchFields();
      SEARCH.forEach(function (f) { $s(f.name).val(cur[f.name]); });
      refillSearch(); $s("idType").val(cur.idType);
      if (hits) renderHits();
      if (flow) flow.render();
      coverage();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
