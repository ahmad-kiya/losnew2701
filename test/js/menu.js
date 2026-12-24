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
    id: "products", key: "nav.products", icon: "product-management.svg",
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
    id: "security", key: "nav.security", icon: "security-master.svg",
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
    id: "employees", key: "nav.employees", icon: "employee-management.svg",
    children: [
      { id: "employees.option1", key: "nav.employees.option1", href: "#" }
    ]
  },
  {
    id: "workflow", key: "nav.workflow", icon: "workflow.svg",
    children: [
      { id: "workflow.inbox", key: "nav.workflow.inbox", href: "#" },
      { id: "workflow.designer", key: "nav.workflow.designer", href: "#" }
    ]
  },
  {
    id: "reports", key: "nav.reports", icon: "report-manager.svg",
    children: [
      {
        id: "reports.mis", key: "nav.reports.mis",
        children: [
          { id: "reports.daily", key: "nav.reports.daily", href: "#" },
          { id: "reports.disbursed", key: "nav.reports.disbursed", href: "#" }
        ]
      },
      { id: "reports.regulatory", key: "nav.reports.regulatory", href: "#" }
    ]
  },
  {
    id: "misc", key: "nav.misc", icon: "miscellaneous.svg",
    children: [
      { id: "misc.holidays", key: "nav.misc.holidays", href: "#" },
      { id: "misc.params", key: "nav.misc.params", href: "#" },
      { id: "misc.prioritization", key: "nav.misc.prioritization", href: "#" },
      { id: "misc.components", key: "nav.misc.components", href: "components.html" }
    ]
  }
];

/* Mock loan applications used by the global search (replace with API call) */
window.LOS_MOCK_LOANS = [
  { id: "LN-2026-00125", applicant: "Ahmed Al Mansouri", type: "home",     amount: 1250000 },
  { id: "LN-2026-00124", applicant: "Maria Gonzalez",    type: "personal", amount: 45000 },
  { id: "LN-2026-00119", applicant: "Rahul Sharma",      type: "auto",     amount: 98000 },
  { id: "LN-2026-00112", applicant: "Fatima Hassan",     type: "home",     amount: 2100000 },
  { id: "LN-2026-00107", applicant: "John Carter",       type: "auto",     amount: 76500 },
  { id: "LN-2026-00098", applicant: "Layla Ibrahim",     type: "personal", amount: 30000 },
  { id: "LN-2026-00091", applicant: "Carlos Mendoza",    type: "home",     amount: 1680000 },
  { id: "LN-2026-00086", applicant: "Priya Nair",        type: "personal", amount: 52000 }
];
