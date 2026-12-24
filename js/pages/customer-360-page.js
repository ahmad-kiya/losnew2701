/* =============================================================================
 * PAGE — Customer 360 (views/customer-360.html) · BRD §21.3
 * -----------------------------------------------------------------------------
 *   customer-360.html?app=11257   the customer of an application (Overview /
 *                                 Application Summary link; Back returns there)
 *   customer-360.html?cif=31824   an LMS customer
 *   customer-360.html             pick a customer
 *
 * Profile, headline exposure, and tabs for loans & facilities (LMS + LOS
 * applications in process), deposit accounts, a 12-month repayment grid,
 * collateral and guarantors / related parties. The BRD says the screen and
 * its fields will match what is agreed for LMS / Core; this layout is a
 * proposal. Data: js/pages/app-data.js (LOS_APP.c360) — replace with the
 * Core Banking / LMS customer APIs.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var fmt = A.fmt;
  var DASH = "—";

  var FAC_VARIANT = { disbursed: "success", closed: "", inProcess: "info", rejected: "danger" };
  var COLL_VARIANT = { charged: "success", proposed: "info" };

  function val(v) { return v === null || v === undefined || v === "" ? DASH : String(v); }
  function pill(variant, text) { return '<span class="los-status' + (variant ? " los-status--" + variant : "") + '">' + esc(text) + "</span>"; }
  function param(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]+)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }

  /** cols: [{ key, num?, cell: fn(row) → html }] — cell output is trusted HTML */
  function table(cols, rows, emptyKey) {
    return '<table class="los-table los-table--compact"><thead><tr>' + cols.map(function (c) {
      return "<th scope=\"col\"" + (c.num ? ' class="is-num"' : "") + ">" + esc(t(c.key)) + "</th>";
    }).join("") + "</tr></thead><tbody>" + (rows.length ? rows.map(function (r) {
      return "<tr>" + cols.map(function (c) { return "<td" + (c.num ? ' class="is-num"' : "") + ">" + c.cell(r) + "</td>"; }).join("") + "</tr>";
    }).join("") : '<tr><td class="los-table__empty" colspan="' + cols.length + '">' + esc(t(emptyKey)) + "</td></tr>") + "</tbody></table>";
  }

  function text(fn) { return function (r) { return esc(val(fn(r))); }; }
  function money(k) { return function (r) { return esc(fmt.money(r[k])); }; }

  // Last 12 months, oldest first (labels in the current language)
  function monthLabels() {
    var out = [], d = new Date(), lang = document.documentElement.lang || "en";
    d.setDate(1);
    for (var i = 12; i >= 1; i--) {
      var m = new Date(d.getFullYear(), d.getMonth() - i, 1);
      out.push(m.toLocaleDateString(lang, { month: "short" }) + " " + String(m.getFullYear()).slice(2));
    }
    return out;
  }

  /* -------------------------------------------------------------- Render */
  function render(data) {
    var p = data.profile;

    /* ---- Profile */
    $("#c3Initials").text(p.name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join(""));
    $("#c3Name").text(p.name);
    $("#c3Badges").html(
      (p.existing ? pill("info", t("c360.existing") + " · " + p.code) : pill("", t("c360.newToMfl"))) + " " +
      pill(p.status === "blacklisted" ? "danger" : p.status === "active" ? "success" : "warning", t("c360.status." + p.status)) +
      (p.risk ? " " + pill(p.risk === "high" ? "danger" : p.risk === "medium" ? "warning" : "success", t("c360.risk").replace("{risk}", t("c360.risk." + p.risk))) : "")
    );
    var facts = [
      ["c360.code", p.code || DASH],
      ["lead.category", t("lead.category." + p.category)],
      ["as.newTin", val(p.tin)],
      ["ov.customerId", (p.idType ? t("lead.idType." + p.idType) + " " : "") + val(p.idNumber)],
      ["as.mobile", val(p.mobile)],
      ["lead.email", val(p.email)],
      ["lead.branch", val(p.branch)],
      ["c360.since", p.since ? fmt.date(p.since) : DASH],
      ["c360.segment", val(p.segment)],
      ["c360.nationality", val(p.nationality)]
    ];
    $("#c3Facts").html(facts.map(function (f) {
      return '<div class="app-facts__item"><dt>' + esc(t(f[0])) + "</dt><dd>" + esc(f[1]) + "</dd></div>";
    }).join(""));

    /* ---- Headline figures */
    var tot = data.totals;
    $("[data-c3-kpi=active]").text(String(tot.active).padStart(2, "0"));
    $("[data-c3-kpi=sanctioned]").text(fmt.money(tot.sanctioned));
    $("[data-c3-kpi=outstanding]").text(fmt.money(tot.outstanding));
    $("[data-c3-kpi=overdue]").text(fmt.money(tot.overdue));
    $("[data-c3-kpi=deposits]").text(fmt.money(tot.deposits));

    /* ---- Tab counts */
    $("[data-c3-count=facilities]").text(String(data.facilities.length).padStart(2, "0"));
    $("[data-c3-count=deposits]").text(String(data.deposits.length).padStart(2, "0"));
    $("[data-c3-count=collateral]").text(String(data.collateral.length).padStart(2, "0"));
    $("[data-c3-count=parties]").text(String(data.parties.length).padStart(2, "0"));

    /* ---- Loans & facilities (LOS applications link to their Overview) */
    $("[data-c3-table=facilities]").html(table([
      { key: "exp.col.ref", cell: function (r) {
        return r.appId ? '<a href="app-overview.html?app=' + encodeURIComponent(r.appId) + '">' + esc(r.ref) + "</a>" : esc(r.ref);
      } },
      { key: "c360.col.source", cell: function (r) { return esc(r.origin); } },
      { key: "lead.product", cell: text(function (r) { return r.product; }) },
      { key: "lead.subProduct", cell: text(function (r) { return r.subProduct; }) },
      { key: "exp.col.sanctioned", num: true, cell: money("sanctioned") },
      { key: "exp.col.disbursed", num: true, cell: money("disbursed") },
      { key: "exp.col.outstanding", num: true, cell: money("outstanding") },
      { key: "exp.col.overdue", num: true, cell: function (r) { return '<span class="' + (r.overdue > 0 ? "app-tat is-beyond" : "") + '">' + esc(fmt.money(r.overdue)) + "</span>"; } },
      { key: "c360.col.dpd", num: true, cell: function (r) { return esc(String(r.dpd)); } },
      { key: "exp.col.status", cell: function (r) {
        // Stage only when it adds to the status (LOS stage, Written Off, Declined …)
        var stage = r.stageId ? t("appStage." + r.stageId) : r.stage === "Active" || r.stage === "Closed" ? "" : r.stage;
        return pill(FAC_VARIANT[r.status], t("exp.st." + r.status)) + (stage ? ' <small class="text-body-secondary">' + esc(stage) + "</small>" : "");
      } }
    ], data.facilities, "c360.none.facilities"));

    /* ---- Deposits */
    $("[data-c3-table=deposits]").html(table([
      { key: "c360.col.account", cell: text(function (r) { return r.acc; }) },
      { key: "c360.col.type", cell: function (r) { return esc(t("c360.dep." + r.type)); } },
      { key: "c360.col.opened", cell: text(function (r) { return fmt.date(r.opened); }) },
      { key: "c360.col.rate", num: true, cell: function (r) { return esc(r.rate.toFixed(2)) + "%"; } },
      { key: "c360.col.maturity", cell: text(function (r) { return fmt.date(r.maturity); }) },
      { key: "c360.col.balance", num: true, cell: money("balance") },
      { key: "exp.col.status", cell: function (r) { return pill(r.status === "active" ? "success" : "danger", t("c360.status." + r.status)); } }
    ], data.deposits, "c360.none.deposits"));

    /* ---- Repayment history (12-month grid per active facility) */
    var months = monthLabels();
    $("[data-c3-table=history]").html(data.history.length
      ? '<table class="los-table los-table--compact c360-grid"><thead><tr><th scope="col">' + esc(t("exp.col.ref")) + "</th>" +
        months.map(function (m) { return '<th scope="col">' + esc(m) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        data.history.map(function (h) {
          return '<tr><th scope="row">' + esc(h.ref) + "<small>" + esc(h.subProduct) + "</small></th>" + h.cells.map(function (c, i) {
            var label = months[i] + ": " + t("c360.pay." + c);
            return '<td><i class="c360-dot c360-dot--' + c + '" role="img" aria-label="' + esc(label) + '" title="' + esc(label) + '"></i></td>';
          }).join("") + "</tr>";
        }).join("") + "</tbody></table>"
      : table([{ key: "exp.col.ref", cell: function () { return ""; } }], [], "c360.none.history"));
    $(".c360-legend").prop("hidden", !data.history.length);

    /* ---- Collateral */
    $("[data-c3-table=collateral]").html(table([
      { key: "exp.col.ref", cell: text(function (r) { return r.ref; }) },
      { key: "as.collType", cell: text(function (r) { return r.typeCode ? t("ast.type." + r.typeCode) : r.type; }) },
      { key: "as.collSubType", cell: text(function (r) { return r.subTypeCode ? t("ast.sub." + r.subTypeCode) : r.subType; }) },
      { key: "c360.col.value", num: true, cell: money("value") },
      { key: "as.lien", num: true, cell: function (r) { return esc(r.lien.toFixed(2)) + "%"; } },
      { key: "exp.col.status", cell: function (r) { return pill(COLL_VARIANT[r.status], t("c360.coll." + r.status)); } }
    ], data.collateral, "c360.none.collateral"));

    /* ---- Guarantors / related parties */
    $("[data-c3-table=parties]").html(table([
      { key: "c360.col.name", cell: text(function (r) { return r.name; }) },
      { key: "as.newTin", cell: text(function (r) { return r.tin; }) },
      { key: "c360.col.relation", cell: function (r) {
        return esc(t("c360.rel." + r.relation)) + (r.appId ? ' <small class="text-body-secondary">APP ' + esc(r.appId) + "</small>" : "");
      } },
      { key: "as.mobile", cell: text(function (r) { return r.mobile; }) },
      { key: "c360.nationality", cell: text(function (r) { return r.nationality; }) }
    ], data.parties, "c360.none.parties"));
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var $select = $("#c3Customer");
    A.customers().forEach(function (c) { $select.append($("<option>").val(c.key).text(c.label)); });

    // Initial customer: ?app= (its customer) or ?cif=
    var appId = param("app"), cif = param("cif"), key = "";
    if (appId) {
      var v = A.get(appId);
      if (v) {
        key = A.customerKey(v);
        $("#c3Back").prop("hidden", false).attr("href", "app-overview.html?app=" + encodeURIComponent(appId));
      }
    } else if (cif) key = "C:" + cif;

    var current = null;
    function show(k) {
      current = k ? A.c360(k) : null;
      $("#c3Content").prop("hidden", !current);
      $("#c3Empty").prop("hidden", !!current);
      if (current) render(current);
    }

    if (key && $select.find('option[value="' + key.replace(/"/g, "") + '"]').length) $select.val(key);
    $select.on("change", function () { show(this.value); });
    show($select.val());

    $(document).on("los:languagechange", function () { if (current) render(current); });
  });

})(window.jQuery, window);
