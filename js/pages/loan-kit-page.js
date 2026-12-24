/* =============================================================================
 * PAGE — Loan Kit (views/loan-kit.html?app=…)
 * BRD §17.2.3 · SF-121, SF-122 · OQ-122
 * -----------------------------------------------------------------------------
 * The application's loan kit documents (LOS_OFFER.kit: core sample templates,
 * security deed for secured sub products, insurance declaration when insured)
 * with Sr No, Document Name, last sent and two actions:
 *   View Report       the document filled from the application (approved
 *                     terms, customer, account) in a viewer with Print
 *   Send to Customer  mock e-mail to the customer's registered e-mail; the
 *                     date and address are kept
 * Signed copies are uploaded on Documentation (Document Checklist).
 * Data: LOS_APP.offer(v).kit → LOS_OFFER.store.
 * Replace with the template service (GET /api/templates/loan-kit/{code}/render)
 * and the e-mail service.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, O = window.LOS_OFFER;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };
  var DASH = "—";

  var v, rec, dt, flow, email, docs = [], viewing = "";

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function alertHtml(tone, icon, html) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body">' + html + "</div></div>";
  }
  function docName(code) { return t(O.LABEL.KIT + code); }

  /* ------------------------------------------------------------- Grid */
  function rows() {
    return docs.map(function (d) { return { id: d.code, sr: d.sr, code: d.code, sent: (rec.kit.sent || {})[d.code] || null }; });
  }
  function columns() {
    return [
      { key: "sr", titleKey: "fin.srNo", num: true },
      { key: "code", titleKey: "kit.docName", format: docName },
      { key: "sent", titleKey: "kit.lastSent", sortable: false, filter: false,
        render: function (s) { return esc(s ? A.fmt.date(s.on) + " · " + s.to : t("kit.notSent")); } },
      { key: "actions", titleKey: "kit.actions", sortable: false, filter: false,
        render: function (_, r) {
          return '<div class="los-btn-group">' +
            '<button type="button" class="los-btn los-btn--tertiary los-btn--sm" data-lk-view="' + esc(r.code) + '">' + esc(t("kit.view")) + "</button>" +
            '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-lk-send="' + esc(r.code) + '">' + esc(t("kit.send")) + "</button></div>";
        } }
    ];
  }

  /* --------------------------------------------------------- Document */
  function factsHtml(items) {
    return '<dl class="app-facts">' + items.map(function (f) {
      return '<div class="app-facts__item' + (f[2] ? " app-facts__item--wide" : "") + '"><dt>' + esc(t(f[0])) + "</dt><dd>" + esc(f[1] === "" || f[1] === null || f[1] === undefined ? DASH : String(f[1])) + "</dd></div>";
    }).join("") + "</dl>";
  }
  function schedule(tm) {
    var LC = LOS.loanCalc, lr = A.loanDetails(v);
    if (!LC || !tm.amount || !tm.tenure) return "";
    var first = lr && lr.firstDate ? lr.firstDate : today();
    var sim = LC.simulate(tm.amount, tm.tenure, tm.freq || "monthly", tm.rate, "standard", first, "reducing");
    var list = sim.rows.slice(0, 12);
    return '<div class="los-table-wrap mt-2" data-collapsible="false"><table class="los-table los-table--compact"><thead><tr>' +
      ["kit.sch.no", "kit.sch.due", "kit.sch.amount", "kit.sch.principal", "kit.sch.interest", "kit.sch.balance"].map(function (k) {
        return '<th scope="col">' + esc(t(k)) + "</th>";
      }).join("") + "</tr></thead><tbody>" +
      list.map(function (r) {
        return "<tr><td>" + r.no + "</td><td>" + esc(A.fmt.date(r.due)) + "</td><td>" + esc(money(r.amount)) + "</td><td>" + esc(money(r.principal)) + "</td><td>" +
          esc(money(r.interest)) + "</td><td>" + esc(money(r.balance)) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      (sim.rows.length > list.length ? '<p class="small text-body-secondary mt-1 mb-0">' + esc(t("kit.sch.more").replace("{n}", list.length).replace("{total}", sim.rows.length)) + "</p>" : "");
  }
  function documentHtml(code) {
    var tm = A.terms(v), fig = O.figures(tm), off = rec.offer;
    var head = [["ov.appNo", v.appId], ["app.customer", v.name], ["lead.product", v.productName + " · " + v.subProductName], ["kit.date", A.fmt.date(new Date())]];
    var terms = [["off.amount", money(tm.amount)], ["off.rate", Number(tm.rate).toFixed(2) + "%"], ["off.tenure", String(tm.tenure)],
      ["st.off.emi", money(tm.emi) + " · " + t("ln.freq." + (tm.freq || "monthly"))]];
    var body;
    if (code === "offerLetter") body = factsHtml(terms.concat([["st.off.charges", money(tm.charges.total)], ["st.off.net", money(tm.net)],
      ["st.off.validUntil", v.timeline.rows[3].start ? A.fmt.date(new Date(v.timeline.rows[3].start.getTime() + 30 * 864e5)) : DASH], ["st.ca.conditions", tm.conditions, true]]));
    else if (code === "kfs") body = factsHtml(terms.concat([["off.interest", money(fig.interest)], ["off.exposure", money(fig.exposure)],
      ["kit.instalments", String(fig.n)], ["st.off.charges", money(tm.charges.total)]]));
    else if (code === "agreement") body = factsHtml([["off.cif", off.cif], ["st.db.loanAccount", off.account]].concat(terms).concat([["off.date", off.date ? A.fmt.date(off.date) : DASH]]));
    else if (code === "schedule") body = factsHtml(terms) + schedule(tm);
    else if (code === "ddMandate") {
      var rp = A.summary(v).repayment || {};
      body = factsHtml([["ex.rp.mode", rp.mode ? t("ex.mode." + rp.mode) : DASH], ["ex.bank.account", rp.account], ["st.off.emi", money(tm.emi)]]);
    } else if (code === "securityDeed") body = factsHtml(A.assets(v).map(function (a, i) { return ["kit.security", (i + 1) + ". " + (a.regNo || a.title || a.account || a.subType || a.type) + " · " + money(Number(a.value) || 0), true]; }));
    else body = factsHtml(A.insurance(v).policies.map(function (p) { return ["kit.policy", p.policyNo + " · " + t("ins.type." + p.insType), true]; }));
    return '<div class="lk-doc">' + factsHtml(head) + '<hr class="my-2">' + '<p class="small text-body-secondary">' + esc(t("kit.body." + code)) + "</p>" + body +
      '<p class="small text-body-secondary mt-3 mb-0">' + esc(t("kit.signature")) + "</p></div>";
  }
  function view(code) {
    viewing = code;
    $("#lkDocTitle").text(docName(code));
    $("#lkDocBody").html(documentHtml(code));
    window.bootstrap.Modal.getOrCreateInstance("#lkDocModal").show();
  }
  function send(code) {
    var r = O.send(rec.kit, code, email, today());
    if (r.error) { LOS.toast({ type: "error", title: t("kit.send"), message: t(r.error) }); return; }
    rec.kit = r.rec;
    rec = O.store.save(v.appId, rec);
    dt.setData(rows());
    LOS.toast({ type: "success", title: t("kit.send"), message: t("kit.sentMsg").replace("{doc}", docName(code)).replace("{email}", email) });
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#lkPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#lkAlerts").html(alertHtml("danger", "error", '<strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a>"));
      return;
    }
    A.remember(v.appId);
    $("#lkBack").attr("href", "down-payment.html?app=" + encodeURIComponent(v.appId));
    rec = A.offer(v);
    email = v.lead.email || "";
    docs = O.kit({ secured: !!A.loanContext(v).secured, insured: A.insurance(v).policies.length > 0 });
    $("#lkEmail").html(email ? esc(t("kit.emailTo").replace("{email}", email)) : alertHtml("warning", "warning", "<span>" + esc(t("kit.err.noEmail")) + "</span>"));

    dt = $("#lkGrid").losDatatable({
      columns: columns(), data: rows(), rowKey: "id", toolbar: false, collapsible: false, searchable: false, pageSize: 25, tableClass: "los-table--compact"
    }).data("losDatatable");
    $("#lkGrid").on("click", "[data-lk-view]", function () { view($(this).attr("data-lk-view")); });
    $("#lkGrid").on("click", "[data-lk-send]", function () { send($(this).attr("data-lk-send")); });
    $("#lkPrint").on("click", function () { window.print(); });

    // Nothing to fill here: Save keeps the record; Mark Completed needs the
    // offer letter and the agreement sent
    flow = LOS.sectionFlow({
      section: "offering.loanKit", top: $("#lkSaveTop"), bottom: $("#lkSave"), complete: true, draft: false,
      save: function (o) {
        o = o || {};
        var sent = rec.kit.sent || {};
        if (o.complete && !(sent.offerLetter && sent.agreement)) {
          LOS.toast({ type: "error", title: t("app.nav.loanKit"), message: t("kit.err.complete") });
          return false;
        }
        rec = O.store.save(v.appId, rec);
        if (!o.quiet) LOS.toast({ type: "success", title: t("app.nav.loanKit"), message: t("kit.saved") });
        return true;
      },
      state: function () { return rec.kit; }
    });
    $("#lkPageForm").on("submit", function (e) {
      e.preventDefault();
      rec = O.store.save(v.appId, rec);
      LOS.toast({ type: "success", title: t("app.nav.loanKit"), message: t("kit.saved") });
    });

    $(document).on("los:languagechange", function () {
      dt.setData(rows());
      if (viewing && $("#lkDocModal").hasClass("show")) view(viewing);
      if (flow) flow.render();
    });
  });

})(window.jQuery, window);
