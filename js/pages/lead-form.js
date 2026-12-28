/* =============================================================================
 * LEAD FORM — rules shared by Lead Creation and Lead Conversion
 * -----------------------------------------------------------------------------
 *   var F = LOS_LEAD_FORM.create($form, { idOptional })
 *     idOptional: an ID type without a number counts as no ID (it is only a preselection)
 *
 * Works on control names, so both pages can use their own ids. Covers the
 * product → sub product → scheme cascade with its limits, ID number formats,
 * phone / name / amount / tenure checks, and form ↔ lead conversion.
 *   F.validate($scope)  required fields + formats; opens and focuses the first error
 *   F.fill(lead) / F.collect()
 *   F.idNumber()        the real ID number, also while the field shows it masked
 *   F.maskId()          show a complete ID number masked (region pack: Aadhaar)
 *
 * [data-lc-phone]   phone number (value "required" = must be filled)
 * [data-lc-alpha]   letters only
 * [data-lf-locked]  disabled because it is verified: still collected
 * [data-lf-help]    "amount" | "tenure": scheme limits
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS, LD = window.LOS_LEAD, RG = window.LOS_REGION, ID = window.LOS_ID;
  var esc = LOS.util.escapeHtml;
  function t(k) { return LOS.I18n.t(k); }
  function tf(key, vars) {
    return t(key).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function parseIso(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ageOn(dobIso, todayIso) {
    var d = parseIso(dobIso), n = parseIso(todayIso);
    var age = n.getFullYear() - d.getFullYear();
    if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) age--;
    return age;
  }

  /** Amount / tenure against the scheme limits → error message or "" */
  function amountError(v, sch) {
    if (!(v > 0)) return t("lead.err.amountZero");
    if (sch && (v < sch.amount[0] || v > sch.amount[1])) return tf("lead.err.amountRange", { min: RG.fmt.whole(sch.amount[0], true), max: RG.fmt.whole(sch.amount[1], true) });
    return "";
  }
  // v in the chosen unit (days / months / years); scheme limits are in months
  function tenureError(v, sch, unit) {
    if (!(v > 0) || Math.floor(v) !== v) return t("lead.err.tenureZero");
    var m = LD.tenureMonths(v, unit);
    if (sch && (m < sch.tenure[0] || m > sch.tenure[1])) return tf("lead.err.tenureRange", { min: sch.tenure[0], max: sch.tenure[1] });
    return "";
  }

  function create($form, opts) {
    var idOptional = !!(opts && opts.idOptional);
    var filling = false;
    function $n(name) { return $form.find('[name="' + name + '"]'); }

    /* ---------------------------------------------------------- Errors */
    // Error text: the span's data-i18n key by default; custom rules set their own text
    function resetErrorTexts($scope) {
      $scope.find(".los-field__error").each(function () {
        var key = this.getAttribute("data-i18n");
        $(this).text(key ? t(key) : "");
      });
    }
    function setError(control, message) {
      var $c = $(control), $f = $c.closest(".los-field");
      $f.addClass("los-field--error");
      $c.attr("aria-invalid", "true");
      $f.find(".los-field__error").text(message);
    }
    function clearError(control) {
      $(control).closest(".los-field").removeClass("los-field--error").find("[aria-invalid]").removeAttr("aria-invalid");
    }
    function clearErrors() {
      resetErrorTexts($form);
      $form.find(".los-field--error").removeClass("los-field--error").find("[aria-invalid]").removeAttr("aria-invalid");
    }
    /** Open the panel holding the first error and focus the invalid control */
    function reveal($scope) {
      var $f = $scope.find(".los-field--error").first();
      if (!$f.length) return;
      var $collapse = $f.closest(".collapse");
      if ($collapse.length && !$collapse.hasClass("show")) {
        window.bootstrap.Collapse.getOrCreateInstance($collapse[0], { toggle: false }).show();
      }
      setTimeout(function () {
        var $c = $f.find("[aria-invalid=true]").first();
        if (!$c.length) $c = $f.find(".los-field__control").first();
        if (!$c.length) return;
        $c[0].scrollIntoView({ block: "center", behavior: "smooth" });
        $c.trigger("focus");
      }, 350);
    }

    /* ------------------------------------------------------- ID number */
    function taxType() { return $n("idType").val() === RG.pack().taxId.code; }
    function idNumber() {
      var $id = $n("idNumber"), raw = $id.data("lfRaw");
      return String(raw !== undefined ? raw : $id.val() || "").trim();
    }
    function unmaskId() {
      var $id = $n("idNumber"), raw = $id.data("lfRaw");
      if (raw === undefined) return;
      $id.removeData("lfRaw").attr("maxlength", $id.data("lfMax")).val(raw);
    }
    function maskId() {
      var $id = $n("idNumber"), type = $n("idType").val();
      if ($id.data("lfRaw") !== undefined || idError()) return;
      var v = String($id.val() || ""), masked = ID.mask(type, v);
      if (masked === v) return;
      $id.data("lfRaw", v).data("lfMax", $id.attr("maxlength")).removeAttr("maxlength").val(masked);
    }
    // Format error of the ID number ("" = fine or empty)
    function idError() {
      var type = $n("idType").val(), value = idNumber();
      if (!type || !value) return "";
      if (taxType()) return RG.taxIdOk(value) ? "" : t("lead.err.tin");
      var err = ID.formatError(type, value);
      if (!err) return "";
      var help = ID.helpKey(type);
      return help ? tf("lead.err.idFormat", { type: t("lead.idType." + type), format: t(help) }) : t(err);
    }
    // ID Type = the pack's tax ID (India: PAN): its format, copied into the tax ID field.
    // Other types: the pack's ID number format (LOS_ID), e.g. Aadhaar = 12 digits.
    function syncIdType() {
      unmaskId();
      var tin = taxType(), tx = RG.pack().taxId, type = $n("idType").val(), other = !tin && type;
      var $id = $n("idNumber").attr({
        maxlength: tin ? tx.max : other ? ID.maxLength(type) : 30,
        inputmode: (tin && !tx.alpha) || (other && ID.digitsOnly(type)) ? "numeric" : null
      });
      if (tin) $id.val(RG.cleanTaxId($id.val()));
      else if (other && !filling) $id.val(ID.clean(type, $id.val()));
      // A number already shown in error: re-check it against the new type
      var $f = $id.closest(".los-field");
      if ($f.hasClass("los-field--error")) {
        resetErrorTexts($f);
        clearError($id);
        if ($id.val()) checkCustom($f.parent());
      }
      $n("tin").prop("readonly", tin);
      if (tin) $n("tin").val($id.val());
    }

    /* ---------------------------------------------------------- Checks */
    function currentScheme() { return LD.scheme($n("product").val(), $n("subProduct").val(), $n("scheme").val()); }

    // Rules LOS.validate doesn't cover (formats, ranges, phone fields). Only
    // checks enabled controls inside $scope. Returns true when all pass.
    function checkCustom($scope) {
      var ok = true, sch = currentScheme();
      function fail(c, msg) { setError(c, msg); ok = false; }
      function each(sel, fn) { $scope.find(sel).filter(":enabled").each(fn); }

      each("[data-lc-phone]", function () {
        var v = String(this.value).trim();
        if (!v) { if (this.getAttribute("data-lc-phone") === "required") fail(this, t("wiz.required")); }
        else if (!/^\d{7,10}$/.test(v)) fail(this, t("lead.err.mobile"));
      });
      // ID Type and ID Number go together
      each("[name=idType]", function () { if (!this.value && idNumber()) fail(this, t("lead.err.idTypeMissing")); });
      each("[name=idNumber]", function () {
        if (!idOptional && $n("idType").val() && !idNumber()) { fail(this, t("lead.err.idNumberMissing")); return; }
        var msg = idError();
        if (msg) fail(this, msg);
      });
      each("[name=tin]", function () { if (this.value && !RG.taxIdOk(this.value)) fail(this, t("lead.err.tin")); });
      each("[data-lc-alpha]", function () {
        if (String(this.value).trim() && !/^[\p{L}][\p{L} .'\-]*$/u.test(String(this.value).trim())) fail(this, t("lead.err.alpha"));
      });
      each("[name=amount]", function () {
        var msg = this.value === "" ? "" : amountError(parseFloat(this.value), sch);
        if (msg) fail(this, msg);
      });
      each("[name=tenure]", function () {
        var msg = this.value === "" ? "" : tenureError(parseFloat(this.value), sch, $n("tenureUnit").val());
        if (msg) fail(this, msg);
      });
      each("[name=dob]", function () {
        if (!this.value) return;
        var age = ageOn(this.value, LD.today());
        if (age < 18 || age > 70) fail(this, t("lead.err.age"));
      });
      each("[name=regDate]", function () { if (this.value && this.value > LD.today()) fail(this, t("lead.err.futureDate")); });
      return ok;
    }

    /** extra($scope) → page checks run with the others; returns true when all pass */
    function validate($scope, extra) {
      resetErrorTexts($scope);
      $scope.find(".los-field--error").each(function () { clearError($(this).find(".los-field__control").first()); });
      // Spaces only is not a value
      $scope.find("input[required]").each(function () { if (!String(this.value).trim()) this.value = ""; });
      var ok = LOS.validate($scope);
      ok = checkCustom($scope) && ok;
      if (extra) ok = extra() && ok;
      if (!ok) reveal($scope);
      return ok;
    }

    /* -------------------------------------------------------- Cascades */
    function options(list) {
      return '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" +
        list.map(function (x) { return '<option value="' + esc(x.code) + '">' + esc(x.name) + "</option>"; }).join("");
    }
    function syncSubProducts() {
      var p = LD.product($n("product").val());
      $n("subProduct").html(options(p ? p.subs : []));
      syncSchemes();
    }
    function syncSchemes() {
      var s = LD.subProduct($n("product").val(), $n("subProduct").val());
      $n("scheme").html(options(s ? s.schemes : []));
      syncLimits();
    }
    // Scheme limits shown under Required Amount / Tenure
    function syncLimits() {
      var sch = currentScheme();
      $form.find("[data-lf-help=amount]").text(sch ? tf("lead.amountHelp", { min: RG.fmt.whole(sch.amount[0], true), max: RG.fmt.whole(sch.amount[1], true) }) : "");
      $form.find("[data-lf-help=tenure]").text(sch ? tf("lead.tenureHelp", { min: sch.tenure[0], max: sch.tenure[1] }) : "");
    }
    function refreshCombos() {
      if (LOS.selectSearch) $form.find("[data-los-select-search]").each(function () { LOS.selectSearch.refresh(this); });
    }

    /* -------------------------------------------------- Fill / collect */
    /** Set form values from a lead-shaped object (only the keys it has).
     *  onCascade(d, v): page cascades that must run before the other fields */
    function fill(d, onCascade) {
      filling = true;
      unmaskId();
      function v(k) { return d[k] === null || d[k] === undefined ? "" : d[k]; }
      var skip = ["product", "subProduct", "scheme"];
      if (onCascade) skip = skip.concat(onCascade(d, v) || []);
      if ("product" in d) {
        $n("product").val(v("product")); syncSubProducts();
        $n("subProduct").val(v("subProduct")); syncSchemes();
        $n("scheme").val(v("scheme")); syncLimits();
      }
      $form.find("[name]").each(function () {
        if (!(this.name in d) || skip.indexOf(this.name) > -1) return;
        $(this).val(v(this.name));
      });
      // Tenure: the form shows what was entered (value + unit); leads saved before
      // the unit existed hold months only. 0 = not entered.
      if ("tenure" in d) {
        $n("tenureUnit").val(d.tenureUnit || "months");
        $n("tenure").val(d.tenureValue || d.tenure || "");
      }
      if ("amount" in d) {
        $n("amount").val(d.amount || "");
        if (!d.currency) $n("currency").val(LD.CURRENCIES[0]);
      }
      if ("mobileCc" in d && !d.mobileCc) $n("mobileCc").val(LD.PHONE_CODES[0]);
      syncIdType();
      refreshCombos();
      clearErrors();
      filling = false;
    }

    /** Enabled named controls → lead object (hidden / disabled fields cleared) */
    function collect() {
      var o = {};
      $form.find("[name]").each(function () {
        var val = $(this).val();
        var off = this.disabled && !this.hasAttribute("data-lf-locked");
        o[this.name] = off ? "" : String(val === null || val === undefined ? "" : val).trim();
      });
      if ("idNumber" in o) o.idNumber = idNumber();
      if (idOptional && !o.idNumber) o.idType = "";
      if (taxType()) o.tin = o.idNumber;
      o.amount = parseFloat(o.amount) || 0;
      // lead.tenure stays in whole months (scheme limits, EMI, application); the
      // entered value + unit are kept so the form can show them again
      o.tenureValue = parseInt(o.tenure, 10) || 0;
      o.tenure = Math.round(LD.tenureMonths(o.tenureValue, o.tenureUnit));
      return o;
    }

    /* ---------------------------------------------------------- Events */
    $n("currency").html(LD.CURRENCIES.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + "</option>"; }).join(""));
    $n("product").on("change", syncSubProducts);
    $n("subProduct").on("change", syncSchemes);
    $n("scheme").on("change", syncLimits);
    $n("idType").on("change", function () { clearError(this); syncIdType(); });
    // Tenure unit: re-check a tenure already shown in error
    $n("tenureUnit").on("change", function () {
      var $scope = $n("tenure").closest(".los-field").parent();
      if (!$scope.find(".los-field--error").length) return;
      resetErrorTexts($scope);
      clearError($n("tenure"));
      LOS.validate($scope);
      checkCustom($scope);
    });
    $form.on("input", "[data-lc-phone]", function () {
      var clean = this.value.replace(/\D/g, "");
      if (clean !== this.value) this.value = clean;
      // The shared required-error clearing looks at the group's first control
      if (this.value) clearError(this);
    });
    $form.on("input", "[name=idNumber]", function () {
      var type = $n("idType").val(), clean = taxType() ? RG.cleanTaxId(this.value) : type ? ID.clean(type, this.value) : this.value;
      if (clean !== this.value) this.value = clean;
      if (taxType()) $n("tin").val(clean);
      if (this.value) clearError(this);
    });

    return {
      $n: $n, resetErrorTexts: resetErrorTexts, setError: setError, clearError: clearError, clearErrors: clearErrors,
      validate: validate, checkCustom: checkCustom, currentScheme: currentScheme,
      syncSubProducts: syncSubProducts, syncSchemes: syncSchemes, syncLimits: syncLimits, syncIdType: syncIdType,
      refreshCombos: refreshCombos, fill: fill, collect: collect,
      idNumber: idNumber, idError: idError, maskId: maskId, unmaskId: unmaskId
    };
  }

  window.LOS_LEAD_FORM = { create: create, tf: tf, ageOn: ageOn, amountError: amountError, tenureError: tenureError };
})(window.jQuery, window);
