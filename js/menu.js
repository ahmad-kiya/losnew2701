/* =============================================================================
 * LOS — NAVIGATION CONFIG + MOCK DATA
 * -----------------------------------------------------------------------------
 * The sidebar is rendered from LOS_MENU so the same structure can later be
 * fed to a React/Angular <SideNav> component or fetched from an API
 * (role-based menus).
 *
 *   id     unique, stable identifier (used for active state + search)
 *   key    i18n key from locales.js
 *   icon   file in assets/images/svg (level 1 only)
 *   href   target page (leaf items only)
 *   children  nested items — max depth 3
 * ========================================================================== */
window.LOS_MENU = [
  {
    id: "sales", key: "nav.sales", icon: "storefront",
    children: [
      {
        id: "sales.general", key: "nav.sales.general",
        children: [
          { id: "sales.general.inbox", key: "nav.sales.inbox", href: "inbox.html" }
        ]
      },
      {
        id: "sales.lead", key: "nav.sales.lead",
        children: [
          { id: "sales.lead.creation", key: "nav.sales.leadCreation", href: "lead-creation.html" },
          { id: "sales.lead.list", key: "nav.sales.leadList", href: "lead-list.html" },
          { id: "sales.lead.rejected", key: "nav.sales.rejectedLeads", href: "rejected-lead-list.html" }
        ]
      }
    ]
  },
  {
    id: "products", key: "nav.products", icon: "inventory_2",
    children: [
      {
        id: "products.product", key: "nav.products.productMaster",
        children: [{ id: "products.product.maker", key: "nav.maker", href: "product-master.html" }]
      },
      {
        id: "products.subProduct", key: "nav.products.subProductMaster",
        children: [{ id: "products.subProduct.maker", key: "nav.maker", href: "sub-productmaster.html" }]
      },
      {
        id: "products.scheme", key: "nav.products.schemeMaster",
        children: [{ id: "products.scheme.maker", key: "nav.maker", href: "scheme-master.html" }]
      }
    ]
  },
  {
    id: "security", key: "nav.security", icon: "admin_panel_settings",
    children: [
      {
        id: "security.one", key: "nav.security.one",
        children: [{ id: "security.one.maker", key: "nav.maker", href: "#" }]
      },
      {
        id: "security.two", key: "nav.security.two",
        children: [{ id: "security.two.maker", key: "nav.maker", href: "#" }]
      }
    ]
  },
  {
    id: "employees", key: "nav.employees", icon: "badge",
    children: [
      { id: "employees.option1", key: "nav.employees.option1", href: "#" }
    ]
  },
  {
    id: "workflow", key: "nav.workflow", icon: "account_tree",
    children: [
      { id: "workflow.inbox", key: "nav.workflow.inbox", href: "#" },
      { id: "workflow.designer", key: "nav.workflow.designer", href: "#" }
    ]
  },
  {
    id: "reports", key: "nav.reports", icon: "analytics",
    children: [
      // Reports catalogue + shared viewer (BRD §21.11): report-view.html?r=<report id>
      { id: "reports.all", key: "nav.reports.all", href: "reports.html" },
      {
        id: "reports.mis", key: "nav.reports.mis",
        children: [
          { id: "reports.daily", key: "nav.reports.daily", href: "report-view.html?r=pipeline" },
          { id: "reports.disbursed", key: "nav.reports.disbursed", href: "report-view.html?r=disbursement" },
          { id: "reports.conversion", key: "nav.reports.conversion", href: "report-view.html?r=conversion" },
          { id: "reports.tat", key: "nav.reports.tat", href: "report-view.html?r=tat" },
          { id: "reports.audit", key: "nav.reports.audit", href: "report-view.html?r=audit" }
        ]
      },
      // Client's prescribed / regulatory formats not supplied yet (OQ-31)
      { id: "reports.regulatory", key: "nav.reports.regulatory", href: "#" }
    ]
  },
  {
    id: "misc", key: "nav.misc", icon: "widgets",
    children: [
      { id: "misc.holidays", key: "nav.misc.holidays", href: "#" },
      { id: "misc.params", key: "nav.misc.params", href: "#" },
      { id: "misc.prioritization", key: "nav.misc.prioritization", href: "#" },
      { id: "misc.customer360", key: "nav.misc.customer360", href: "customer-360.html" },
      { id: "misc.dashboardConfig", key: "nav.misc.dashboardConfig", href: "dashboard-configuration.html" },
      { id: "misc.components", key: "nav.misc.components", href: "components.html" }
    ]
  }
];

/* The global search reads applications and leads from the lead store
 * (js/pages/lead-data.js + js/pages/app-data.js), see LOS.SearchCore.records() in js/components/search-core.js. */
