/* =============================================================================
 * LOS — RECORD EDITOR: add-row form + datatable for a list of records
 * (Family Details, Bank Details, References) · SF-69…71
 * -----------------------------------------------------------------------------
 * The Debt screen pattern as one component: the fields are built from a list,
 * Add / Update / Reset (form-sections.js subform), the list in a datatable with
 * Edit / View / Delete (LOS.recordModals), rule errors on the fields.
 *
 *   var ed = LOS.recordEditor($host, {
 *     id: "aiFam",                    // control ids: <id>_<field>; table: <id>Table
 *     title: "ex.fam.title",          // toast title
 *     fields: [ FIELD, … ],
 *     columns: [ datatable column, … ],   // Sr No and Actions are added
 *     row: function (rec) { return {…}; },// record → table row (id kept)
 *     check: function (rec, list) { return { field: errorKey }; },
 *     blank: { … },                    // defaults of a new record
 *     exportName: "family-details",
 *     onChange: function (list) {},    // after add / update / delete
 *     canDelete: function (rec) {}     // error key when the record may not be deleted
 *   });
 *   Columns with edit: { type, options, … } (datatable.js) are edited in the grid;
 *   the change goes through check() on the record (refused with its message),
 *   then onChange runs (e.g. Payment Status on Insurance Info, SF-104).
 *   ed.setList(records)  ·  ed.list  ·  ed.relabel()  (language change)
 *
 * FIELD: { name, key, type: "text" | "select" | "date" | "int" | "num" | "email" | "ro",
 *          req, max, col ("col-sm-6 col-xl-3"), help (i18n key), past (date ≤ today),
 *          codes: [..] | function (values) → codes     (select)
 *          prefix: "ex.rel." | text: function (code) → text   (option labels)
 *          dependsOn: "bank"   refill the options when that field changes
 *          pickOnly: true      choose the option when it is the only one
 *          compute: function (values) → text            (type "ro", shown only)
 *          store: true          keep a "ro" value in the record (e.g. BSB)
 *          when: function (values) → shown; hidden fields are disabled (skipped by
 *                LOS.validate) and saved as ""  (e.g. per Collateral Type)
 *          step: "0.01"         "num": decimal amount / percentage (stored as a number) }
 * LOS.recordEditor.fieldHtml(f, id) / optionsHtml(f, values) are shared with
 * pages that build a single form (Repayment).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = function (s) { return LOS.util.escapeHtml(s); };
  var DASH = "—";

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function codesOf(f, values) { return typeof f.codes === "function" ? f.codes(values || {}) : f.codes || []; }
  function textOf(f, code) { return f.text ? f.text(code) : t(f.prefix + code); }

  /** Option list of a select (keyed labels follow the language) */
  function optionsHtml(f, values) {
    return (f.noBlank ? "" : '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>") +
      codesOf(f, values).map(function (c) {
        var i18n = f.text ? "" : ' data-i18n="' + esc(f.prefix + c) + '"';
        return '<option value="' + esc(c) + '"' + i18n + ">" + esc(textOf(f, c)) + "</option>";
      }).join("");
  }

  /** One field in a .los-field wrapper; id = <prefix>_<name> */
  function fieldHtml(f, prefix) {
    var id = prefix + "_" + f.name, req = f.req ? " required" : "", ctl;
    var ph = ' data-los-ph="' + f.key + '"';
    if (f.type === "select") ctl = '<select class="los-field__control" id="' + id + '" name="' + f.name + '"' + req + ">" + optionsHtml(f) + "</select>";
    else if (f.type === "date") ctl = '<input class="los-field__control" type="date" id="' + id + '" name="' + f.name + '"' + req + (f.past ? ' max="' + today() + '"' : "") + ">";
    else if (f.type === "num") ctl = '<input class="los-field__control" type="number" min="0"' + (f.maxVal ? ' max="' + f.maxVal + '"' : "") + ' step="' + (f.step || "0.01") + '" inputmode="decimal" autocomplete="off" id="' + id + '" name="' + f.name + '"' + req + ph + ">";
    else if (f.type === "int") ctl = '<input class="los-field__control" type="number" min="0" step="1" inputmode="numeric" autocomplete="off" id="' + id + '" name="' + f.name + '"' + req + ph + ">";
    else if (f.type === "ro") ctl = '<input class="los-field__control" id="' + id + '"' + (f.store ? ' name="' + f.name + '"' : "") + " readonly tabindex=\"-1\">";
    else ctl = '<input class="los-field__control"' + (f.type === "email" ? ' type="email"' : "") + ' id="' + id + '" name="' + f.name + '" maxlength="' + (f.max || 100) + '" autocomplete="off"' + req + ph + ">";
    return '<div class="' + (f.col || "col-sm-6 col-xl-3") + '" data-field="' + f.name + '"><div class="los-field">' +
      '<label class="los-field__label" for="' + id + '"><span data-i18n="' + f.key + '">' + esc(t(f.key)) + "</span>" +
      (f.req ? '<span class="los-field__req">*</span>' : "") + "</label>" + ctl +
      '<div class="los-field__meta">' +
        (f.help ? '<span class="los-field__helper" data-i18n="' + f.help + '">' + esc(t(f.help)) + "</span>" : "") +
        '<span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div>" +
      "</div></div>";
  }

  /** Record value → display text (View modal, read-only screens) */
  function display(f, rec) {
    if (f.type === "ro") { var c = f.store ? rec[f.name] : f.compute(rec); return c === "" || c === null || c === undefined ? DASH : String(c); }
    var x = rec[f.name];
    if (x === "" || x === null || x === undefined) return DASH;
    if (f.format) return f.format(x, rec);
    if (f.type === "select") return textOf(f, x);
    if (f.type === "date") return window.LOS_APP && window.LOS_APP.fmt ? window.LOS_APP.fmt.date(x) : x;
    return String(x);
  }

  function Editor($host, o) {
    this.o = o;
    this.list = [];
    this.editing = null;
    var self = this, id = o.id;
    this.$host = $host = $($host);
    $host.html(
      '<div class="fin-grid" id="' + id + 'Form" data-los-subform>' +
        '<div class="row gx-3">' + o.fields.map(function (f) { return fieldHtml(f, id); }).join("") + "</div>" +
        '<div class="row gx-3"><div class="col-12 fin-grid__actions"><div class="los-btn-group los-btn-group--end">' +
          '<button type="button" class="los-btn los-btn--tertiary los-btn--sm" data-subform-clear data-i18n="fin.reset">' + esc(t("fin.reset")) + "</button>" +
          '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-subform-update disabled data-i18n="fin.update">' + esc(t("fin.update")) + "</button>" +
          '<button type="button" class="los-btn los-btn--primary los-btn--sm" data-subform-add data-i18n="fin.add">' + esc(t("fin.add")) + "</button>" +
        "</div></div></div>" +
        '<p class="fin-grid__editing small mb-2" hidden></p>' +
      "</div>" +
      '<div id="' + id + 'Table"></div>');
    this.$form = $host.find("#" + id + "Form");
    if (LOS.formSections) LOS.formSections.applyPlaceholders(this.$form);

    this.sub = LOS.formSections.subform(this.$form, {
      onAdd: function (values) {
        var next = self.list.reduce(function (m, r) { return Math.max(m, r.id || 0); }, 0) + 1;
        var r = self.record(values, { id: next });
        if (!r) return false;
        self.list.push(r);
        self.changed("fm.added");
        window.setTimeout(function () { self.reset(); }, 0);
      },
      onUpdate: function (values) {
        var cur = self.find(self.editing);
        if (!cur) return false;
        var r = self.record(values, cur);
        if (!r) return false;
        self.list[self.list.indexOf(cur)] = r;
        self.changed("fin.updated");
        window.setTimeout(function () { self.reset(); }, 0);
      },
      onClear: function () { window.setTimeout(function () { self.reset(); }, 0); }
    });

    var cols = [{ key: "sr", titleKey: "fin.srNo", num: true, sortable: false }].concat(o.columns || []).concat([
      { key: "id", titleKey: "fin.actions", sortable: false, cellClass: function () { return "fin-grid__row-actions"; },
        render: function (rid) { return LOS.recordModals.actions(rid); } }
    ]);
    this.dt = $host.find("#" + id + "Table").losDatatable({
      columns: cols, data: [], toolbar: false, collapsible: false, pageSize: 50,
      tableClass: "los-table--compact", exportName: o.exportName || id,
      // No rowKey: record ids repeat per customer
      onEdit: function (row, key, value) {
        var r = self.find(row.id);
        if (!r) return false;
        var cand = Object.assign({}, r);
        cand[key] = value;
        var e = o.check ? o.check(cand, self.list) : {};
        if (e[key]) return e[key];
        r[key] = value;
        return undefined;
      }
    }).data("losDatatable");
    $host.find("#" + id + "Table").on("los:dt:edit", function () { window.setTimeout(function () { self.changed(); }, 0); });

    // Dependent lists and calculated fields follow the form
    this.$form.on("input change", ".los-field__control", function () {
      var name = this.name || "";
      if ($(this).closest(".los-field").hasClass("los-field--error") && String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      self.sync(name);
    });

    $host.on("click", "[data-fin-act]", function () {
      var r = self.find($(this).data("id"));
      if (!r) return;
      var act = $(this).data("fin-act");
      if (act === "edit") self.edit(r);
      else if (act === "view") LOS.recordModals.view(o.fields.filter(function (f) { return !f.when || f.when(r); }).map(function (f) { return [f.key, display(f, r)]; }));
      else if (o.canDelete && o.canDelete(r)) LOS.toast({ type: "warning", title: t(o.title), message: t(o.canDelete(r)) });
      else LOS.recordModals.confirmDelete(function () {
        self.list.splice(self.list.indexOf(r), 1);
        if (String(self.editing) === String(r.id)) { self.sub.clear(); self.reset(); }
        self.changed("fin.deleted");
      });
    });
    this.reset();
  }

  Editor.prototype = {
    $f: function (name) { return this.$form.find("#" + this.o.id + "_" + name); },
    find: function (rid) { return this.list.filter(function (r) { return String(r.id) === String(rid); })[0] || null; },
    values: function () {
      var v = {}, self = this;
      this.o.fields.forEach(function (f) { if (f.type !== "ro" || f.store) v[f.name] = String(self.$f(f.name).val() || "").trim(); });
      return v;
    },
    /** Refill lists that depend on a changed field; recompute read-only fields */
    sync: function (changed) {
      var self = this, v = this.values();
      this.o.fields.forEach(function (f) {
        if (f.dependsOn && (!changed || f.dependsOn === changed)) {
          var $c = self.$f(f.name), cur = $c.val();
          $c.html(optionsHtml(f, v));
          var cs = codesOf(f, v);
          $c.val(cs.indexOf(cur) > -1 ? cur : (f.pickOnly && cs.length === 1 ? cs[0] : ""));
          v[f.name] = $c.val() || "";
        }
      });
      this.o.fields.forEach(function (f) { if (f.type === "ro") self.$f(f.name).val(f.compute(v)); });
      // Fields that follow other fields (e.g. the Collateral Type)
      this.o.fields.forEach(function (f) {
        if (!f.when) return;
        var on = !!f.when(v);
        self.$form.find('[data-field="' + f.name + '"]').prop("hidden", !on);
        self.$f(f.name).prop("disabled", !on);
      });
    },
    reset: function () {
      var self = this;
      this.setEditing(null);
      Object.keys(this.o.blank || {}).forEach(function (k) { self.$f(k).val(self.o.blank[k]); });
      this.sync();
      this.o.fields.forEach(function (f) { LOS.fieldError(self.$f(f.name), ""); });
    },
    setEditing: function (r) {
      this.editing = r ? r.id : null;
      this.$form.find("[data-subform-update]").prop("disabled", !r);
      this.$form.find(".fin-grid__editing").prop("hidden", !r).text(r ? t("fin.editing").replace("{n}", this.list.indexOf(r) + 1) : "");
    },
    edit: function (r) {
      var self = this;
      // dependent lists need their parent first: fill, sync, fill again
      this.sub.fill(r);
      this.sync();
      this.o.fields.forEach(function (f) { if (f.type !== "ro" || f.store) self.$f(f.name).val(r[f.name] === undefined ? "" : r[f.name]); });
      this.sync("-");
      this.o.fields.forEach(function (f) { LOS.fieldError(self.$f(f.name), ""); });
      this.setEditing(r);
      this.$f(this.o.fields[0].name).trigger("focus");
    },
    /** Fill the form as a new record (e.g. from a search); Add saves it */
    prefill: function (values) {
      var self = this;
      this.sub.clear();
      this.reset();
      Object.keys(values || {}).forEach(function (k) { self.$f(k).val(values[k] === undefined || values[k] === null ? "" : String(values[k])); });
      this.sync();
      Object.keys(values || {}).forEach(function (k) { self.$f(k).val(values[k] === undefined || values[k] === null ? "" : String(values[k])); });
      this.sync("-");
    },
    /** Form values → record; rule errors shown on the fields (null when any) */
    record: function (values, base) {
      var self = this, r = Object.assign({}, this.o.blank || {}, base || {});
      this.o.fields.forEach(function (f) {
        if (f.type === "ro" && !f.store) return;
        var x = values[f.name];
        x = x === undefined || x === null ? "" : String(x).trim();
        if (f.when && !f.when(values)) x = "";
        r[f.name] = (f.type === "int" || f.type === "num") && x !== "" ? Number(x) : x;
      });
      var e = this.o.check ? this.o.check(r, this.list) : {}, first = null;
      this.o.fields.forEach(function (f) {
        LOS.fieldError(self.$f(f.name), e[f.name] || "");
        if (e[f.name] && !first) first = f.name;
      });
      if (first) { this.$f(first).trigger("focus"); return null; }
      return r;
    },
    rows: function () {
      var o = this.o;
      return this.list.map(function (r, i) { return Object.assign({ sr: i + 1 }, o.row ? o.row(r) : r, { id: r.id }); });
    },
    refresh: function () { this.dt.setData(this.rows()); },
    changed: function (msgKey) {
      this.refresh();
      if (msgKey) LOS.toast({ type: "success", title: t(this.o.title), message: t(msgKey) });
      if (this.o.onChange) this.o.onChange(this.list);
    },
    setList: function (list) {
      this.list = JSON.parse(JSON.stringify(list || []));
      this.sub.clear();
      this.reset();
      this.refresh();
    },
    /** Language change: refill the lists keeping the selections */
    relabel: function () {
      var self = this, v = this.values();
      this.o.fields.forEach(function (f) {
        if (f.type !== "select") return;
        var $c = self.$f(f.name), cur = $c.val();
        $c.html(optionsHtml(f, v)).val(cur || "");
      });
      this.sync("-");
      this.refresh();
    }
  };

  LOS.recordEditor = function ($host, o) { return new Editor($host, o); };
  LOS.recordEditor.fieldHtml = fieldHtml;
  LOS.recordEditor.optionsHtml = optionsHtml;
  LOS.recordEditor.display = display;

})(window.jQuery, window);
