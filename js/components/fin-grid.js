/* =============================================================================
 * LOS — FINANCIAL LINES GRID (income / deduction / expense records)
 * BRD §15.4.3, §15.5.1, §15.5.2
 * -----------------------------------------------------------------------------
 * Editor + list for income or deduction lines, as the BRD draws it:
 * Type · Amount · % Consideration (100 by default) · Considered (read only),
 * buttons Reset / Update / Add, and a list with Sr No, Edit, View, Delete.
 * Built from the add-row sub-form (form-sections.js) and the datatable.
 *
 *   var grid = LOS.finGrid($("#empIncome"), {
 *     id: "empInc",                 // prefix for element ids
 *     kind: "income" | "deduction" | "expense",
 *     types: ["basicSalary", …],    // codes offered in the Type list
 *     payrollTypes: [...],          // expense: Type list when editing a payroll
 *                                   // deduction (a line without src "exp")
 *     lines: rec.incomes,           // array, changed in place
 *     show: function (line) {…},    // lines this grid lists and totals (default all)
 *     src: "emp" | "inc",           // src given to new income lines
 *     sourceColumn: true,           // income: "From Employment" / "Income" column;
 *                                   // expense: "From Employment" / "Living Expenses"
 *     title: "i18n.key",            // toast title
 *     onChange: function () {…}     // after add / update / delete
 *   });
 *   grid.setLines(arr) · grid.visible() · grid.refresh()
 *
 * Shared with other record lists (e.g. Identification Details):
 *   LOS.recordModals.view([[labelKey, text], …])  View modal
 *   LOS.recordModals.confirmDelete(fn)            Delete confirmation → fn()
 *   LOS.recordModals.actions(id, { noDelete })    Edit / View / Delete buttons
 *                                                 ([data-fin-act=edit|view|delete])
 *
 * Expense grids list living expenses (src "exp", labels fin.exp.<code>) and
 * the payroll deductions from Employment (fin.ded.<code>) together (SF-42).
 * Calculations: LOS_INCOME (js/pages/income-data.js). Labels:
 *   fin.inc.<code> / fin.ded.<code> / fin.exp.<code>
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = function (s) { return LOS.util.escapeHtml(s); };
  var money = function (n) { return window.LOS_APP.fmt.money(n); };

  var modalsReady = false;
  var pending = null; // function to run once the delete is confirmed

  /* --------------------------------------------- Shared View / Delete modals */
  function ensureModals() {
    if (modalsReady) return;
    modalsReady = true;
    $("body").append(
      '<div class="modal fade" id="finViewModal" tabindex="-1" aria-labelledby="finViewTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-dialog-centered"><div class="modal-content">' +
          '<div class="modal-header"><h2 class="modal-title" id="finViewTitle" data-i18n="fin.viewTitle">' + esc(t("fin.viewTitle")) + "</h2>" +
          '<button type="button" class="btn-close" data-bs-dismiss="modal" data-i18n-attr="aria-label:wiz.cancel" aria-label="' + esc(t("wiz.cancel")) + '"></button></div>' +
          '<div class="modal-body"><dl class="app-facts" id="finViewBody"></dl></div>' +
          '<div class="modal-footer"><div class="los-btn-group los-btn-group--end">' +
            '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-bs-dismiss="modal" data-i18n="fin.close">' + esc(t("fin.close")) + "</button>" +
          "</div></div>" +
        "</div></div></div>" +
      '<div class="modal fade" id="finDeleteModal" tabindex="-1" aria-labelledby="finDeleteTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-sm modal-dialog-centered"><div class="modal-content"><div class="modal-body text-center p-4">' +
          LOS.icon("error", { size: "feature", tone: "danger", cls: "mb-2" }) +
          '<h2 class="modal-title mb-2" id="finDeleteTitle" data-i18n="sm.deleteTitle">' + esc(t("sm.deleteTitle")) + "</h2>" +
          '<p class="small text-body-secondary mb-4" data-i18n="fin.deleteMsg">' + esc(t("fin.deleteMsg")) + "</p>" +
          '<div class="los-btn-group los-btn-group--center">' +
            '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-bs-dismiss="modal" data-i18n="fm.no">' + esc(t("fm.no")) + "</button>" +
            '<button type="button" class="los-btn los-btn--danger los-btn--sm" data-bs-dismiss="modal" id="finDeleteYes" data-i18n="fm.yes">' + esc(t("fm.yes")) + "</button>" +
          "</div></div></div></div></div>"
    );
    $("#finDeleteYes").on("click", function () {
      var fn = pending;
      pending = null;
      if (fn) fn();
    });
  }

  // Column / field labels per kind
  var KEYS = {
    income: { type: "fin.incomeType", amount: "fin.amount", cons: "fin.considered" },
    deduction: { type: "fin.dedType", amount: "fin.dedAmount", cons: "fin.dedConsidered" },
    expense: { type: "fin.expType", amount: "fin.expAmount", cons: "fin.expConsidered" }
  };
  /** Label prefix of a line: expense grids mix living expenses and payroll deductions */
  function prefixOf(o, line) {
    if (o.kind === "income") return "fin.inc.";
    if (o.kind === "expense" && line && line.src === "exp") return "fin.exp.";
    return o.kind === "expense" && !line ? "fin.exp." : "fin.ded.";
  }
  /** Source of a line for the Source column */
  function srcOf(o, line) {
    if (o.kind === "expense") return line.src === "exp" ? "exp" : "emp";
    return line.src || "";
  }
  function typeOptions(types, prefix) {
    return '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" + types.map(function (c) {
      var k = prefix + c;
      return '<option value="' + esc(c) + '" data-i18n="' + k + '">' + esc(t(k)) + "</option>";
    }).join("");
  }

  /* ------------------------------------------------------------- Markup */
  function field(col, id, labelKey, control, req, meta) {
    return '<div class="' + col + '"><div class="los-field">' +
      '<label class="los-field__label" for="' + id + '"><span data-i18n="' + labelKey + '">' + esc(t(labelKey)) + "</span>" +
      (req ? '<span class="los-field__req">*</span>' : "") + "</label>" + control +
      '<div class="los-field__meta">' + (meta || "") +
      (req ? '<span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span>" : "") + "</div>" +
      "</div></div>";
  }

  function editorHtml(o) {
    var p = o.id, K = KEYS[o.kind];
    var typeKey = K.type, amtKey = K.amount, consKey = K.cons;
    var opts = typeOptions(o.types, o.labelPrefix);
    return '<div class="fin-grid__editor" id="' + p + 'Form" data-los-subform>' +
      '<div class="row gx-3">' +
        field("col-sm-6 col-xl-3", p + "Type", typeKey, '<select class="los-field__control" id="' + p + 'Type" name="type" required>' + opts + "</select>", true) +
        field("col-sm-6 col-xl-3", p + "Amount", amtKey,
          '<input class="los-field__control" id="' + p + 'Amount" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" required autocomplete="off" data-los-ph="' + amtKey + '">', true) +
        field("col-sm-6 col-xl-2", p + "Pct", "fin.pct",
          '<input class="los-field__control" id="' + p + 'Pct" name="pct" type="number" min="0" max="100" step="0.01" inputmode="decimal" required value="100">', true,
          '<span class="los-field__helper" data-i18n="fin.pctHelp">' + esc(t("fin.pctHelp")) + "</span>") +
        field("col-sm-6 col-xl-2", p + "Cons", consKey, '<input class="los-field__control" id="' + p + 'Cons" readonly tabindex="-1">', false) +
        '<div class="col-xl-2 fin-grid__actions">' +
          '<div class="los-btn-group los-btn-group--end">' +
            '<button type="button" class="los-btn los-btn--tertiary los-btn--sm" data-subform-clear data-i18n="fin.reset">' + esc(t("fin.reset")) + "</button>" +
            '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-subform-update disabled data-i18n="fin.update">' + esc(t("fin.update")) + "</button>" +
            '<button type="button" class="los-btn los-btn--primary los-btn--sm" data-subform-add data-i18n="fin.add">' + esc(t("fin.add")) + "</button>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<p class="fin-grid__editing small mb-2" id="' + p + 'Editing" hidden></p>' +
    "</div>" +
    '<div id="' + p + 'Table"></div>';
  }

  function actionBtn(act, icon, key, id, disabled) {
    return '<button type="button" class="los-btn los-btn--tertiary los-btn--icon los-btn--sm" data-fin-act="' + act + '" data-id="' + id + '"' + (disabled ? " disabled" : "") +
      ' title="' + esc(t(key)) + '" aria-label="' + esc(t(key)) + '">' + LOS.icon(icon, { cls: "los-btn__icon" }) + "</button>";
  }

  /* -------------------------------------------------------------- Grid */
  function FinGrid($root, o) {
    var IC = window.LOS_INCOME;
    var self = this;
    o.labelPrefix = prefixOf(o, null);
    var K = KEYS[o.kind];
    o.show = o.show || function () { return true; };
    this.o = o;
    this.lines = o.lines || [];
    this.editing = null;
    ensureModals();

    $root.addClass("fin-grid").html(editorHtml(o));
    if (LOS.formSections) LOS.formSections.applyPlaceholders($root);
    var p = o.id;
    var $amt = $("#" + p + "Amount"), $pct = $("#" + p + "Pct"), $cons = $("#" + p + "Cons");
    var $form = $("#" + p + "Form");

    function calc() {
      var a = $amt.val(), c = a === "" ? "" : money(IC.considered(a, $pct.val() === "" ? 0 : $pct.val()));
      $cons.val(c);
    }
    $form.on("input change", "#" + p + "Amount, #" + p + "Pct", calc);

    // BRD rules beyond "required": amount > 0, 0 ≤ % ≤ 100
    function rulesOk(v) {
      var key = IC.checkLine({ type: v.type, amount: v.amount, pct: v.pct });
      LOS.fieldError($amt, key === "fin.amountMin" ? key : "");
      LOS.fieldError($pct, key === "fin.pctRange" ? key : "");
      if (key === "fin.amountMin") $amt.trigger("focus");
      else if (key === "fin.pctRange") $pct.trigger("focus");
      return !key || key === "wiz.required";
    }

    // Expense grids: the Type list follows the line being edited (living
    // expense types, or deduction types for a payroll deduction)
    var listMode = "own";
    function useTypes(line) {
      if (o.kind !== "expense" || !o.payrollTypes) return;
      var mode = line && line.src !== "exp" ? "payroll" : "own";
      if (mode === listMode) return;
      listMode = mode;
      $("#" + p + "Type").html(mode === "payroll" ? typeOptions(o.payrollTypes, "fin.ded.") : typeOptions(o.types, o.labelPrefix));
    }

    function setEditing(line) {
      useTypes(line);
      self.editing = line ? line.id : null;
      $form.find("[data-subform-update]").prop("disabled", !line);
      var n = line ? self.visible().indexOf(line) + 1 : 0;
      $("#" + p + "Editing").prop("hidden", !line).text(line ? t("fin.editing").replace("{n}", n) : "");
    }
    this.setEditing = setEditing;

    var sub = LOS.formSections.subform($form, {
      onAdd: function (v) {
        if (!rulesOk(v)) return false;
        var id = self.lines.reduce(function (m, l) { return Math.max(m, l.id || 0); }, 0) + 1;
        var line = { id: id, type: v.type, amount: Number(v.amount), pct: Number(v.pct) };
        if (o.kind === "income") line.src = o.src || "inc";
        if (o.kind === "expense") line.src = "exp";
        self.lines.push(line);
        setEditing(null);
        self.refresh(true);
        LOS.toast({ type: "success", title: t(o.title), message: t("fm.added") });
        $pct.val(100);
      },
      onUpdate: function (v) {
        if (!rulesOk(v)) return false;
        var line = self.find(self.editing);
        if (!line) return false;
        line.type = v.type; line.amount = Number(v.amount); line.pct = Number(v.pct);
        setEditing(null);
        self.refresh(true);
        LOS.toast({ type: "success", title: t(o.title), message: t("fin.updated") });
        $pct.val(100);
      },
      onClear: function () { setEditing(null); $pct.val(100); calc(); }
    });
    this.sub = sub;

    /* In-grid edit: Type, Amount and % Consideration, with the editor's rules
     * (LOS_INCOME.checkLine: amount > 0, 0 ≤ % ≤ 100) and the editor's Type list.
     * Saved the way Update saves (line changed in place, refresh + onChange for
     * the totals). Considered (calculated), source, Sr No stay read-only. */
    // Type codes the editor offers for this line (row type = label prefix + code)
    function typeCodes(row) {
      var line = self.find(row.id);
      var payroll = o.kind === "expense" && o.payrollTypes && line && line.src !== "exp";
      var pre = prefixOf(o, line);
      return (payroll ? o.payrollTypes : o.types).map(function (c) { return pre + c; });
    }
    function lineValue(row, key, val) {
      if (key !== "type") return val;
      var pre = prefixOf(o, self.find(row.id));
      return String(val).indexOf(pre) === 0 ? String(val).slice(pre.length) : val;
    }
    function gridCheck(row, key, val) {
      var line = self.find(row.id);
      if (!line) return "wiz.required";
      var next = { type: line.type, amount: line.amount, pct: line.pct };
      next[key] = lineValue(row, key, val);
      return IC.checkLine(next) || null;
    }
    function gridEdit(row, key, val) {
      var line = self.find(row.id);
      if (!line) return false;
      line[key] = key === "type" ? lineValue(row, key, val) : Number(val);
      // The same line open in the editor shows the new value too
      if (String(self.editing) === String(line.id)) { sub.fill({ type: line.type, amount: line.amount, pct: line.pct }); calc(); }
      window.setTimeout(function () { self.refresh(true); }, 0);
    }

    var cols = [
      { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
      { key: "type", titleKey: K.type, format: function (v) { return t(v); },
        edit: { type: "select", required: true, options: typeCodes, validate: function (v, row) { return gridCheck(row, "type", v); } } },
      { key: "amount", titleKey: K.amount, num: true, format: money,
        edit: { type: "number", required: true, precision: 2, validate: function (v, row) { return gridCheck(row, "amount", v); } } },
      { key: "pct", titleKey: "fin.pct", num: true, format: function (v) { return Number(v).toFixed(2) + "%"; },
        edit: { type: "number", required: true, min: 0, max: 100, precision: 2, validate: function (v, row) { return gridCheck(row, "pct", v); } } },
      { key: "cons", titleKey: K.cons, num: true, format: money }
    ];
    if (o.sourceColumn) {
      cols.push({ key: "src", titleKey: "fin.source", format: function (v) { return t("fin.src." + v); },
        render: function (v) { return '<span class="los-status los-status--plain los-status--' + (v === "emp" ? "info" : "success") + '">' + esc(t("fin.src." + v)) + "</span>"; } });
    }
    cols.push({ key: "id", titleKey: "fin.actions", sortable: false, cellClass: function () { return "fin-grid__row-actions"; },
      render: function (id) { return actions(id); } });

    // No rowKey: line ids repeat per customer, so rows must get new ids on setLines
    var $table = $("#" + p + "Table").losDatatable({
      columns: cols, data: this.rows(), toolbar: false, collapsible: false, pageSize: 50,
      tableClass: "los-table--compact", exportName: p, onEdit: gridEdit
    });
    this.dt = $table.data("losDatatable");

    $root.on("click", "[data-fin-act]", function () {
      var line = self.find($(this).data("id"));
      if (!line) return;
      var act = $(this).data("fin-act");
      if (act === "edit") {
        useTypes(line);
        sub.fill({ type: line.type, amount: line.amount, pct: line.pct });
        setEditing(line);
        calc();
        $("#" + p + "Amount").trigger("focus");
      } else if (act === "view") {
        self.view(line);
      } else {
        confirmDelete(function () { self.remove(line.id); });
      }
    });

    $(document).on("los:languagechange", function () { self.refresh(); calc(); });
  }

  FinGrid.prototype = {
    find: function (id) { return this.lines.filter(function (l) { return String(l.id) === String(id); })[0] || null; },
    visible: function () { return this.lines.filter(this.o.show); },
    rows: function () {
      var IC = window.LOS_INCOME, o = this.o;
      return this.visible().map(function (l, i) {
        return { sr: i + 1, id: l.id, type: prefixOf(o, l) + l.type, amount: l.amount, pct: l.pct, cons: IC.considered(l.amount, l.pct), src: srcOf(o, l) };
      });
    },
    totals: function () { return window.LOS_INCOME.totals(this.visible()); },
    setLines: function (arr) {
      this.lines = arr;
      this.sub.clear();
      $("#" + this.o.id + "Pct").val(100);
      $("#" + this.o.id + "Cons").val("");
      this.setEditing(null);
      this.refresh();
    },
    refresh: function (changed) {
      this.dt.setData(this.rows());
      if (changed && this.o.onChange) this.o.onChange();
    },
    remove: function (id) {
      var i = this.lines.indexOf(this.find(id));
      if (i < 0) return;
      this.lines.splice(i, 1);
      if (String(this.editing) === String(id)) { this.sub.clear(); this.setEditing(null); }
      this.refresh(true);
      LOS.toast({ type: "success", title: t(this.o.title), message: t("fin.deleted") });
    },
    view: function (line) {
      var o = this.o, IC = window.LOS_INCOME, K = KEYS[o.kind], src = srcOf(o, line);
      var items = [
        [K.type, t(prefixOf(o, line) + line.type)],
        [K.amount, money(line.amount)],
        ["fin.pct", Number(line.pct).toFixed(2) + "%"],
        [K.cons, money(IC.considered(line.amount, line.pct))]
      ];
      if (src) items.push(["fin.source", t("fin.src." + src)]);
      showView(items);
    }
  };

  /* ------------------------------------------ Shared with other record lists */
  function actions(id, opts) {
    return '<span class="fin-grid__btns">' + actionBtn("edit", "edit", "fin.edit", id) + actionBtn("view", "visibility", "fin.view", id) +
      actionBtn("delete", "delete", "fm.delete", id, opts && opts.noDelete) + "</span>";
  }
  function showView(items) {
    ensureModals();
    $("#finViewBody").html(items.map(function (it) {
      return '<div class="app-facts__item"><dt>' + esc(t(it[0])) + "</dt><dd>" + esc(it[1]) + "</dd></div>";
    }).join(""));
    window.bootstrap.Modal.getOrCreateInstance("#finViewModal").show();
  }
  function confirmDelete(fn) {
    ensureModals();
    pending = fn;
    window.bootstrap.Modal.getOrCreateInstance("#finDeleteModal").show();
  }
  LOS.recordModals = { view: showView, confirmDelete: confirmDelete, actions: actions };

  LOS.finGrid = function ($root, options) { return new FinGrid($($root), options); };
})(window.jQuery, window);
