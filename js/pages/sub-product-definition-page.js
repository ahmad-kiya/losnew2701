/* =============================================================================
 * PAGE — Sub Product Definition (views/sub-product-definition.html)
 * -----------------------------------------------------------------------------
 * Two tabs (Sub Product / Sub Product Parameter), each with a sticky vertical
 * section nav + collapsible field panels (see [data-los-section-nav] in
 * form-sections.js), required-field validation via LOS.validate, and the
 * "Signature" audit trail.
 * Retail / Corporate defaults from the product and can be changed; Corporate
 * shows the Corporate Details panel (Sub-Product Master (Corp) fields).
 * Replace the mock PRODUCT_SEGMENT / LOCATIONS / SIGNATURE data and the
 * toast-only Save / Submit handlers with API calls.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };

  /* ----------------------------------------------------------- Mock data */
  // Product → default Retail / Corporate
  var PRODUCT_SEGMENT = {
    PPL: "retail", EDU: "retail", CDS: "retail", CC: "retail", APL: "retail", AAL: "retail",
    WOCA: "corporate", WC: "corporate", TOD: "corporate", TL: "corporate", OD: "corporate",
    LC: "corporate", UCL: "corporate", BG: "corporate", CL: "corporate", EF: "corporate"
  };

  // Locations Available (branch / business office master)
  var LOCATIONS = [
    "New Tyre Market Nkpor", "Ukpor, Nnewi, South LGA Anambra", "Enugu/Onitsha Expressway Awka", "6th Orifite - Ogbufor Road, Nnewi",
    "Financial Centre Branch", "Ogidi Business Office", "Umuahia", "Ukwa West", "Ukwa East", "Ugwunagbo", "Osisioma", "Ohafia",
    "Obi Nwa", "Ernakulam", "Coimbatore", "Ngwa", "Owo Road Great Nigeria House", "Ikwuano", "Ikota Shoping Complex Vgc Lekki",
    "Tsambagarav Business centre", "22 EDO- EzeMewi Road, Nnewi", "State Secretariat Buildng Awka", "4, Okosisi Lane Nkpor, Anambra",
    "2, Nnamdi Azikiwe Avenue, Awka", "Ekwulobia Road, Agulu, Anambra", "Ugwuagba Obosi", "Nnamdi Azikiwe University Awka",
    "Motorcycle Spare Part, Nnewi", "Ijan Essie Road Essie Kwara", "Lokoja-Kabba Road, Odo-Ere Kogi", "Geregu Camp, Ajaokuta",
    "4 Wharf Road, Lokoja", "89C, Ayegba Omaidoko Way, Idah", "1, Old Kabba Road, Adankolo Junction Lokoja", "7A Ibb Wy Okene-Kaba Road Lokoja",
    "137 Muritala Mohammed Way, Ilorin", "123 Mur. Mohammed Way Ilorin", "Egosi", "Kabba", "43 Lokoja-Okene Road Okene",
    "Ibrahim Taiwo Road, Offa", "Ankpa College of Education", "169, Ibrahim Taiwo Road, Ilorin", "Anyigba Bo", "Obajana Business Office",
    "University of Ilorin", "145 Murtala Mohammed Road, Lokoja", "Oja Oba Ilorin", "3, Wahab Folawiyo Road, Ilorin", "28 Makama Dogo Road Nasarawa",
    "UBA Plc Ohuhu Owo Oju Lg", "Kontagora, Niger State", "UBA Plc Igumale Ado Local Govt", "UBA Katsina Ala Road Zaki Biam",
    "Paiko Road, Minna, Niger State", "Bida-Zungeru Road, Wushishi", "Kutigi, Niger State", "Lagos - Kaduna Road, Mokwa",
    "Ibrahim Taiwo Road N/Bussa Niger", "Lapai, Niger State", "28, Otukpo Road, Makurdi", "Wamba, Wamba LGC", "Jos Road, Lafia, Nasarawa",
    "Mtd8 Paiko Road, Minna, Niger", "Ogiri Oko Road opposite Cbn Makurdi", "Market Road Junct, North Bridge", "Abubakar Burga Str. Keffi",
    "Mararaba", "1, Commercial Road opposite Texaco", "14 Js Tarka Road Gboko", "39 Faskari Street Area 3 Garki Abuja",
    "2 Suleiman Barau Road Suleja", "National Hospital Garki Abuja", "18 Adetokunbo Ademola Wuse II", "1 Julius Nyerere Asokoro Abuja",
    "Koforidua BO", "Imani Estate BO", "Aminu Kano", "WAEC", "NASS Senate", "Area 8 Garki Abuja", "Head Abuja Bank 2",
    "Nawa Complex, 106/107 Ahmadu Bello Way, Kado Kuchi District", "2097 Herbert Macaulay Wy Wuse4", "Plot 1347 A. Bello Way Garki2",
    "NASS Complex 3 Arms Zone, Maitama", "52, Adetokunbo Ademola Wuse II", "32 Ekikunam Street, Utako Abj", "Ceddi Plaza",
    "Plot 701 Usuma Maitama Abuja", "Monrovia BO", "Sanni Abacha Barrack Abuja", "Gateway Plaza Zone A Abuja", "63 Old Gwagwalada Layout Abuja",
    "Ahoada", "Corporate Team 2", "EMDOS 2", "EMDOS 1", "1 Aguiyi Ironsi Street Maitama Abuja", "Lemeridien Hotel Area 8 Garki",
    "Silverbird Galleria Abuja", "NNPC Towers, Abuja", "Powa Plaza Nyanya", "Ministry of Justice", "Maitama 2",
    "Court of Appeal Complex, Abuja", "Abuja Owena House", "21A Acme Road Ogba Ikeja Lagos", "9 Oremeji Street Comp Vilage Ikeja",
    "96B Iweka Road Onitsha Anambra", "312 Ph-Aba Wy, Rumukwurushi Ph", "32 Azikiwe Road, Diobu, Port Harcourt"
  ];

  var SIGNATURE = [
    { by: "System Admin 1", on: "2024-02-12T10:05", approver: "System Admin 2", approvedOn: "2024-02-12T16:20", field: "Sub Product Code", prev: "-", curr: "AAL-STD" },
    { by: "System Admin 1", on: "2024-02-12T10:05", approver: "System Admin 2", approvedOn: "2024-02-12T16:20", field: "Sub Product Description", prev: "-", curr: "Auto Loan Standard" },
    { by: "System Admin 1", on: "2024-02-12T10:05", approver: "System Admin 2", approvedOn: "2024-02-12T16:20", field: "Facility Type", prev: "-", curr: "Loan" },
    { by: "System Admin 3", on: "2024-03-01T09:40", approver: "System Admin 2", approvedOn: "2024-03-01T14:12", field: "Max Finance Amount", prev: "5,000,000", curr: "7,500,000" },
    { by: "System Admin 3", on: "2024-03-01T09:40", approver: "System Admin 2", approvedOn: "2024-03-01T14:12", field: "Max Tenor in Months", prev: "240", curr: "300" },
    { by: "System Admin 1", on: "2024-05-18T11:22", approver: "System Admin 4", approvedOn: "2024-05-18T17:03", field: "Foreclosure Allowed?", prev: "No", curr: "Yes" },
    { by: "System Admin 1", on: "2024-05-18T11:22", approver: "System Admin 4", approvedOn: "2024-05-18T17:03", field: "Status", prev: "Inactive", curr: "Active" }
  ];

  /** "2024-02-12T10:05" → "12/02/24 10:05" */
  function fmtStamp(iso) { return window.LOS_REGION.fmt.dateTime(iso); }   // DD-MM-YYYY hh:mm AM (region pack)

  // In-grid editing (double-click a cell): names, field and values (text), kept in
  // the session by LOS.tableStore ("sub-product-definition-signature", per row
  // "sr"). Read-only: the date-time stamps (not plain dates).
  var SIG_NAME = { type: "text", required: true, maxLength: 100 };
  var SIG_VALUE = { type: "text", maxLength: 100 };
  var SIGNATURE_COLUMNS = [
    { key: "by", titleKey: "pd.col.createdBy", edit: SIG_NAME },
    { key: "on", titleKey: "pd.col.createdOn", format: fmtStamp },
    { key: "approver", titleKey: "pd.col.approvedBy", edit: SIG_NAME },
    { key: "approvedOn", titleKey: "pd.col.approvedOn", format: fmtStamp },
    { key: "field", titleKey: "pd.col.field", edit: SIG_NAME },
    { key: "prev", titleKey: "pd.col.previous", edit: SIG_VALUE },
    { key: "curr", titleKey: "pd.col.current", edit: SIG_VALUE }
  ];

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#spdForm");
    var $segment = $("#spdSegment");

    // Locations Available ← master list (sorted by name)
    var $locations = $("#spdLocations");
    LOCATIONS.slice().sort(function (a, b) { return a.localeCompare(b); }).forEach(function (name, i) {
      $locations.append($("<option>").val("loc" + (i + 1)).text(name));
    });
    LOS.transfer.refresh($locations);

    $("#spdSignatureTable").losDatatable({
      columns: SIGNATURE_COLUMNS,
      data: SIGNATURE.map(function (r, i) { return $.extend({ sr: i + 1 }, r); }), // sr: stable row key
      rowKey: "sr",
      store: "sub-product-definition-signature",
      pageSize: 3,
      toolbar: false,
      collapsible: false, // the Signature panel header already has a Hide/Show toggle
      tableClass: "los-table--compact"
    });

    // Retail / Corporate → Corporate Details panel + its section-nav link
    function syncCorporate() {
      var on = $segment.val() === "corporate";
      LOS.toggleFields($("#spdCorporateSec"), on);
      $('li[data-spd-corporate]').prop("hidden", !on);
    }
    $segment.on("change", syncCorporate);

    // Product → default Retail / Corporate (the user can still change it)
    $("#spdProduct").on("change", function () {
      $segment.val(PRODUCT_SEGMENT[this.value] || "").trigger("change");
    });
    syncCorporate();

    // Save = draft: only the identifying fields are mandatory
    $("#spdSave, [data-spd-save]").on("click", function () {
      var $scope = $form.find("#spdProduct, #spdCode, #spdDesc").closest(".los-field").parent();
      if (!LOS.validate($scope)) { LOS.formSections.reveal($scope); return; }
      LOS.toast({ type: "success", title: t("spd.title"), message: t("spd.saved") });
    });

    // Submit = full validation (both tabs), then back to the list
    $form.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($form)) {
        LOS.formSections.reveal($form);
        LOS.toast({ type: "error", title: t("spd.title"), message: t("pd.fixErrors") });
        return;
      }
      LOS.toast({ type: "success", title: t("spd.title"), message: t("spd.submitted"), delay: 1500 });
      setTimeout(function () { window.location.href = "sub-productmaster.html"; }, 1500);
    });
  });

})(window.jQuery, window);
