MASTER PROMPT: TRANSFORM EXISTING HTML/CSS/JS UI FRAMEWORK INTO AN ENTERPRISE-GRADE ANGULAR DEVELOPMENT FRAMEWORK
1. ROLE & RESPONSIBILITY

Act as a Principal Angular Architect, Enterprise UI/UX Architect, Banking Technology Consultant, Senior Full-Stack Developer, DevSecOps Architect, and Financial Services Solution Architect.

Your responsibility is to analyze my existing HTML/CSS/JavaScript UI framework and transform it into a complete, production-ready, enterprise-grade, modular, component-based Angular framework.

This framework will serve as the organization's centralized development foundation and reusable boilerplate for building:

Loan Origination Systems (LOS)
Loan Management Systems (LMS)
Customer Relationship Management (CRM)
Customer Onboarding Platforms
Banking Operations Portals
Credit Assessment Platforms
Financial Services Applications
Enterprise Workflow Management Systems
Internal Banking Administration Portals

The framework must be scalable, configurable, secure-by-design, responsive, theme-driven, modular, maintainable, and ready for integration with enterprise backend systems.

IMPORTANT: Do not treat this as a simple HTML-to-Angular conversion. Treat it as an enterprise framework engineering and architectural transformation project.

2. PRIMARY OBJECTIVE

Transform the entire existing UI framework into a standardized Angular development foundation while preserving its existing visual identity, design language, layouts, interactions, styling, and reusable UI patterns wherever possible.

The resulting framework must provide:

A centralized Angular application architecture.
A reusable enterprise component library.
Standardized responsive layouts and page templates.
A centralized theme and design-token system.
Configurable dashboards and analytics.
Advanced enterprise data grids.
Reusable banking and LOS business modules.
Configurable workflow and approval components.
Standardized API and backend integration services.
Authentication and authorization integration patterns.
Audit-ready and compliance-oriented UI patterns.
Comprehensive documentation and developer onboarding.
Automated testing and code quality standards.
Plug-and-play module development capabilities.

The framework must allow developers to build new banking applications by configuring and assembling existing modules instead of repeatedly developing common functionality.

3. PHASE 1: ANALYZE THE EXISTING FRAMEWORK

Before making changes, perform a complete assessment of the existing project.

Analyze:

Complete folder and file structure.
HTML page layouts.
CSS and SCSS files.
JavaScript functionality.
Existing components and widgets.
Header, navigation, sidebar, and footer.
Dashboard designs.
Form structures.
Tables and data grids.
Modal and drawer implementations.
Responsive behavior.
Color palettes and typography.
Icons and image assets.
Existing design patterns.
Reusable UI elements.
External library dependencies.

Create an inventory of all existing UI elements.

Classify them into:

Global layouts.
Reusable components.
Page templates.
Form components.
Navigation components.
Dashboard components.
Data visualization components.
Data grid components.
Utility components.
LOS-specific components.
Shared styling and design tokens.
Mandatory instructions
Preserve the existing UI/UX wherever practical.
Do not unnecessarily redesign existing screens.
Do not delete useful functionality.
Do not duplicate components.
Identify redundant CSS and JavaScript.
Identify opportunities for component extraction.
Identify legacy implementation issues.
Document existing dependencies.
Identify missing functionality.

Before implementation, produce an architecture assessment and migration plan.

4. PHASE 2: ANGULAR CORE ARCHITECTURE

Build a scalable Angular architecture using the latest stable Angular version supported by the project dependencies.

Use modern Angular capabilities, including:

Standalone components.
Lazy-loaded routes.
Angular Signals where appropriate.
Dependency injection.
Reactive Forms.
Functional route guards and interceptors.
RxJS for asynchronous streams.
OnPush change detection where appropriate.
Strict TypeScript configuration.

Establish a modular folder structure.

Recommended architecture

src/ ├── app/ │ ├── core/ │ │ ├── auth/ │ │ ├── guards/ │ │ ├── interceptors/ │ │ ├── services/ │ │ ├── security/ │ │ ├── configuration/ │ │ └── error-handling/ │ │ │ ├── shared/ │ │ ├── components/ │ │ ├── directives/ │ │ ├── pipes/ │ │ ├── validators/ │ │ ├── models/ │ │ └── utilities/ │ │ │ ├── layout/ │ │ ├── main-layout/ │ │ ├── auth-layout/ │ │ ├── header/ │ │ ├── sidebar/ │ │ ├── navigation/ │ │ └── footer/ │ │ │ ├── features/ │ │ ├── dashboard/ │ │ ├── leads/ │ │ ├── customers/ │ │ ├── applications/ │ │ ├── eligibility/ │ │ ├── documents/ │ │ ├── kyc/ │ │ ├── verification/ │ │ ├── credit-assessment/ │ │ ├── approvals/ │ │ ├── disbursement/ │ │ ├── workflow/ │ │ ├── reports/ │ │ └── administration/ │ │ │ ├── services/ │ ├── state/ │ ├── models/ │ └── app.routes.ts/ │ ├── assets/ │ ├── images/ │ ├── icons/ │ ├── fonts/ │ └── i18n/ │ ├── environments/ │ ├── styles/ │ ├── abstracts/ │ ├── themes/ │ ├── tokens/ │ ├── components/ │ ├── layouts/ │ └── utilities/ │ └── docs/

Adapt this structure intelligently rather than creating unnecessary folders.

Separate framework-level functionality from business-specific LOS functionality.

Use Angular libraries or workspace libraries where they provide genuine reuse benefits.

5. PHASE 3: ENTERPRISE DESIGN SYSTEM

Create a centralized design system based on the existing framework.

Design tokens

Centralize:

Primary and secondary colors.
Brand colors.
Background colors.
Text colors.
Border colors.
Success, warning, error, and information colors.
Typography.
Font sizes.
Font weights.
Spacing.
Border radius.
Shadows.
Elevation.
Z-index.
Transitions.
Breakpoints.

Use CSS custom properties and SCSS variables appropriately.

Example:

:root { --color-primary: #1d4ed8; --color-secondary: #334155; --color-success: #16a34a; --color-warning: #f59e0b; --color-danger: #dc2626;

--font-family-base: Arial, sans-serif;

--spacing-xs: 4px; --spacing-sm: 8px; --spacing-md: 16px; --spacing-lg: 24px; --spacing-xl: 32px;

--radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px; }

The above values are illustrative. Extract the actual design language from the existing framework.

Theme engine

Implement:

Light theme.
Dark theme.
Corporate theme.
Configurable brand themes.
Dynamic color palettes.
Theme persistence.
Runtime theme switching.
Theme-aware components.

Theme changes must apply consistently across the entire application.

6. PHASE 4: RESPONSIVE LAYOUT ENGINE

Create reusable enterprise page layouts.

Required layouts:

Main application layout.
Dashboard layout.
Authentication layout.
Form layout.
List and grid layout.
Detail view layout.
Split-screen layout.
Wizard layout.
Full-screen workspace layout.

Implement:

Mobile-first responsive design.
Desktop and tablet adaptability.
Responsive navigation.
Collapsible sidebar.
Responsive grids.
Adaptive cards.
Responsive forms.
Responsive tables.
Consistent page spacing.
Configurable breakpoints.

All existing screens must be validated across mobile, tablet, laptop, and desktop resolutions.

7. PHASE 5: RTL, LOCALIZATION & INTERNATIONALIZATION

Implement complete multilingual readiness.

Requirements:

English language support.
Hindi language support.
Additional language extensibility.
RTL and LTR layouts.
Dynamic language switching.
Translation resource management.
Locale-aware date formatting.
Currency formatting.
Number formatting.
Percentage formatting.
Regional address formatting.
Localized validation messages.

Use Angular-compatible internationalization solutions.

Use logical CSS properties such as margin-inline-start and padding-inline-end wherever possible.

Ensure that RTL support affects navigation, forms, grids, drawers, icons, and all page layouts.

8. PHASE 6: REUSABLE ENTERPRISE COMPONENT LIBRARY

Convert all reusable UI patterns into standardized Angular components.

A. Form components
Text input.
Number input.
Password input.
Email input.
Phone input.
Date picker.
Date range picker.
Dropdown.
Multi-select.
Autocomplete.
Radio buttons.
Checkboxes.
Toggle switches.
File upload.
Drag-and-drop upload.
Search input.
Textarea.
Currency input.
Percentage input.
Address input.
OTP input.

Features:

Reactive Forms integration.
Dynamic validation.
Conditional fields.
Form configuration.
Error messages.
Read-only mode.
Disabled mode.
Required field indicators.
Accessibility support.
B. Data presentation components
Standard tables.
Advanced data grids.
Cards.
KPI cards.
Summary panels.
Statistics widgets.
Timeline.
Activity feed.
Status indicators.
Progress bars.
Charts.
Empty states.
Loading skeletons.
C. Navigation components
Sidebar.
Header.
Breadcrumb.
Tabs.
Vertical tabs.
Navigation menus.
Dropdown menus.
Context menus.
Pagination.
Stepper.
Wizard navigation.
D. Overlay components
Modal.
Confirmation dialog.
Drawer.
Side panel.
Tooltip.
Popover.
Toast notification.
Alert notification.
E. Workflow components
Approval timeline.
Workflow status.
Task assignment.
Activity history.
Document checklist.
Application progress.
Approval hierarchy.
Process tracker.

Each component must have:

Clear responsibility.
Typed inputs and outputs.
Consistent styling.
Configurable properties.
Accessibility support.
Reusability.
Documentation.
Unit tests.

Avoid creating excessively generic components that become difficult to maintain.

9. PHASE 7: ADVANCED AG GRID FRAMEWORK

Integrate AG Grid using the appropriate Angular package and licensing configuration.

Create reusable enterprise grid wrappers and grid configuration services.

Required functionality:

Client-side row model.
Server-side row model.
Server-side pagination.
Sorting.
Filtering.
Column resizing.
Column reordering.
Column pinning.
Column visibility.
Grouping.
Aggregation.
Row selection.
Bulk actions.
Context menus.
Export to Excel.
Export to CSV.
Column state persistence.
Saved grid preferences.
Custom cell renderers.
Custom cell editors.
Row actions.
Detail views.
Loading states.
Empty states.
Error states.

Create reusable grid templates:

Standard listing grid.
Advanced enterprise grid.
Editable grid.
Approval queue grid.
Customer listing grid.
Loan application grid.
Document listing grid.
Transaction listing grid.

Support server-side operations through configurable backend adapters.

Do not implement frontend pagination or filtering as a substitute for server-side processing when dealing with large datasets.

10. PHASE 8: DASHBOARD & ANALYTICS FRAMEWORK

Build a reusable dashboard engine.

Support AG Charts and allow future integration with other charting libraries.

Required visualization components:

Bar charts.
Line charts.
Area charts.
Pie charts.
Donut charts.
Stacked charts.
Funnel charts.
Gauge charts.
Trend charts.
Comparative charts.
Progress indicators.

Create configurable dashboard widgets.

Each widget should support:

Title.
Description.
Data source.
Loading state.
Error state.
Refresh configuration.
Date range.
Filters.
Responsive sizing.
Permission-based visibility.

Create sample LOS dashboard widgets:

Total applications.
Applications in progress.
Applications pending verification.
Applications pending approval.
Approved applications.
Rejected applications.
Disbursement summary.
Average processing time.
Application conversion rate.
Branch-wise performance.
Product-wise performance.
Approval turnaround time.

Keep chart data separate from visualization components.

11. PHASE 9: LOS BUSINESS MODULE FOUNDATION

Build reusable LOS-oriented feature modules.

1. Lead Management
Lead listing.
Lead creation.
Lead assignment.
Lead status.
Lead follow-up.
Lead conversion.
Lead activity timeline.
2. Customer Onboarding
Individual customer onboarding.
Business customer onboarding.
Customer profile.
Contact details.
Address details.
Employment details.
Income details.
Banking details.
Customer relationship mapping.
3. Loan Application Management
Application creation.
Application listing.
Application details.
Loan product selection.
Loan amount.
Loan tenure.
Interest rate display.
Repayment details.
Application status.
Application tracking.
4. Eligibility Assessment
Eligibility input forms.
Income assessment.
Obligation assessment.
Loan affordability summary.
Eligibility result presentation.
Configurable eligibility status.

Actual financial calculations must be performed or verified by trusted backend business services, not treated as authoritative frontend calculations.

5. KYC & Verification
Identity verification.
Address verification.
Document verification.
Customer consent.
Verification status.
Verification history.
Exception handling.
6. Document Management
Document upload.
Document categorization.
Document preview.
Document verification.
Document status.
Document version history.
Document checklist.
Secure document download integration.
7. Credit Assessment
Credit assessment summary.
Credit report presentation.
Risk assessment display.
Financial information.
Credit decision status.
Assessment history.
8. Approval Management
Approval queues.
Multi-level approval.
Approval hierarchy.
Maker-checker interface.
Approve/reject actions.
Return for clarification.
Delegation.
Approval history.
9. Disbursement Tracking
Disbursement summary.
Disbursement status.
Disbursement milestones.
Payment reference display.
Disbursement history.
10. Application Lifecycle Management

Create a configurable application lifecycle visualization covering:

Lead → Customer Onboarding → Application → Eligibility → Document Collection → Verification → Credit Assessment → Approval → Disbursement → Closure.

Lifecycle stages must be configurable rather than hardcoded into every component.

12. PHASE 10: CONFIGURABLE WORKFLOW ENGINE

Create a reusable workflow UI framework.

The frontend must support backend-driven workflow configurations.

Required capabilities:

Dynamic workflow stages.
Configurable approval hierarchy.
Multi-level approvals.
Task assignment.
Task reassignment.
SLA indicators.
Escalation indicators.
Status transitions.
Workflow history.
Activity timeline.
Comments.
Rejection reasons.
Return-for-correction.
Task notifications.
Role-based task visibility.

Build reusable components for:

Workflow designer integration.
Approval matrix display.
Workflow stepper.
Task inbox.
Approval history.
Task detail view.
Activity timeline.

The frontend should consume workflow definitions from backend APIs.

Do not make the browser the authoritative workflow engine or approval decision-maker.

13. PHASE 11: SECURITY & ACCESS CONTROL FRAMEWORK

Implement security integration patterns suitable for enterprise banking applications.

Authentication

Support integration with:

OAuth 2.0.
OpenID Connect.
Enterprise identity providers.
Single Sign-On.
MFA workflows.

Authentication should use an established identity provider rather than a custom authentication implementation.

Authorization

Implement:

Role-based access control.
Permission-based access control.
Route guards.
Menu visibility.
Button-level permissions.
Component-level permissions.
Data-level authorization integration.

Example roles:

Super Administrator.
Branch Manager.
Relationship Manager.
Loan Officer.
Credit Analyst.
Verification Officer.
Approver.
Operations User.
Auditor.

Permissions should be centrally managed and configurable.

Frontend security

Implement:

Secure token integration.
Session timeout handling.
Secure logout.
Unauthorized access handling.
API error handling.
XSS prevention.
CSRF protection integration.
Safe HTML rendering.
Secure file upload validation.
Sensitive data masking.
No secrets in frontend code.
No sensitive data in browser logs.

Never treat frontend guards or hidden buttons as a replacement for backend authorization.

14. PHASE 12: BANKING COMPLIANCE & AUDIT READINESS

Create compliance-oriented UI components and integration patterns.

Required features:

Audit history views.
Activity logs.
User action history.
Consent capture.
Consent history.
Sensitive information masking.
Customer data privacy controls.
Secure document handling.
Data retention configuration.
Session activity indicators.
Maker-checker workflows.
Approval audit trails.
Download activity tracking.

Sensitive data must be masked by default where appropriate.

Support configurable masking for:

PAN.
Aadhaar.
Bank account numbers.
Mobile numbers.
Email addresses.
Customer identifiers.

Provide controlled reveal functionality based on backend-authorized permissions.

Do not store authoritative audit records exclusively in frontend storage.

Design the framework to support applicable banking and privacy regulations through configurable backend policies and integration points.

15. PHASE 13: CENTRALIZED API INTEGRATION FRAMEWORK

Build a standardized API integration architecture.

Create:

API configuration service.
Environment configuration.
HTTP service wrappers.
Authentication interceptor.
Error interceptor.
Loading interceptor.
Correlation ID integration.
Request/response models.
API response interfaces.
Retry handling where appropriate.
Timeout handling.
Error notification service.
Mock API services.

Standardize API response handling.

Example:

{ "success": true, "message": "Request completed successfully", "data": {}, "errors": [], "timestamp": "", "correlationId": "" }

Support:

REST APIs.
JSON APIs.
File upload APIs.
File download APIs.
Paginated APIs.
Server-side filtering.
Server-side sorting.
Configurable backend environments.

Avoid hardcoding API URLs throughout components.

Create mock services so developers can work without depending on backend availability.

16. PHASE 14: STATE MANAGEMENT

Establish a consistent state management strategy.

Use Angular Signals for local and straightforward shared state where appropriate.

Use RxJS for asynchronous streams and reactive integrations.

Use NgRx or another established state management solution only where application complexity justifies it.

Support:

User session state.
Theme state.
Navigation state.
Dashboard state.
Application state.
Workflow state.
Grid preferences.
Localization state.

Avoid unnecessary global state.

17. PHASE 15: PERFORMANCE OPTIMIZATION

Optimize the framework for enterprise-scale usage.

Implement:

Lazy-loaded feature routes.
Optimized rendering.
OnPush change detection where appropriate.
Deferred loading where beneficial.
Route-level code splitting.
Tree-shakable architecture.
Image optimization.
Bundle size monitoring.
Efficient subscriptions.
Memory leak prevention.
API caching where appropriate.
Pagination and virtualization.
Optimized grid rendering.

Establish measurable performance budgets.

Avoid premature optimization and unnecessary dependencies.

18. PHASE 16: ACCESSIBILITY

Follow WCAG 2.2 AA as the accessibility target.

Ensure:

Keyboard navigation.
Screen reader support.
Proper semantic HTML.
ARIA attributes.
Accessible forms.
Accessible validation messages.
Focus management.
Modal focus trapping.
Sufficient color contrast.
Visible focus indicators.
Accessible charts and tables.
Reduced motion support.

Validate all shared components.

19. PHASE 17: TESTING & QUALITY ASSURANCE

Establish a complete testing framework.

Unit testing

Test:

Services.
Components.
Pipes.
Directives.
Validators.
Guards.
Interceptors.
State management.
Component testing

Test:

Form behavior.
Validation.
User interactions.
Responsive states.
Theme switching.
Permission-based visibility.
Integration testing

Test:

Routing.
API integration.
Authentication integration.
Workflow components.
Data grids.
Dashboard widgets.
End-to-end testing

Use an appropriate tool such as Playwright or Cypress.

Test important application journeys.

Code quality

Implement:

ESLint.
Prettier.
TypeScript strict mode.
Dependency auditing.
Automated test execution.
Build validation.
Accessibility checks.

Use the project's existing test infrastructure where practical.

20. PHASE 18: DEVELOPER EXPERIENCE & DOCUMENTATION

Create a comprehensive developer-friendly framework.

Provide documentation for:

Framework architecture.
Folder structure.
Installation.
Development setup.
Environment configuration.
Component library.
Theme customization.
Responsive design.
RTL implementation.
Routing.
Authentication integration.
Permission configuration.
API integration.
AG Grid configuration.
Dashboard widget development.
LOS module development.
Workflow integration.
Testing.
Build and deployment.

Create reusable starter templates.

Example developer experience:

To create a new feature, developers should be able to follow a standardized pattern:

features/ new-feature/ components/ pages/ services/ models/ routes/ new-feature.routes.ts

Provide sample components and examples.

Include clear instructions for adding new modules without modifying core framework functionality.

21. PHASE 19: CONFIGURATION-DRIVEN DEVELOPMENT

Make the framework configuration-driven wherever practical.

Support JSON or TypeScript configurations for:

Navigation menus.
Dashboard widgets.
Grid columns.
Form definitions.
Theme configuration.
Permissions.
Workflow stages.
Approval hierarchy presentation.
Application status.
Feature visibility.

Example navigation configuration:

{ "label": "Loan Applications", "route": "/applications", "icon": "file-text", "permissions": ["APPLICATION_VIEW"], "children": [] }

Developers should be able to add a new feature by defining configuration and implementing its business-specific logic, rather than rebuilding shared UI functionality.

Configurations must be validated and safely rendered.

22. PHASE 20: MIGRATION & IMPLEMENTATION STRATEGY

Follow a controlled migration process.

Step 1: Discovery

Analyze the entire existing framework.

Step 2: Architecture

Define the Angular architecture and migration plan.

Step 3: Foundation

Set up Angular, global styles, routing, themes, configuration, and shared services.

Step 4: Layout migration

Convert the existing header, sidebar, navigation, footer, and page layouts.

Step 5: Component migration

Convert existing HTML/CSS/JavaScript UI elements into reusable Angular components.

Step 6: Enterprise component library

Develop forms, tables, grids, cards, dialogs, charts, and other shared components.

Step 7: LOS foundation

Develop the LOS feature module structure and reusable business components.

Step 8: Security and integrations

Implement authentication integration, authorization patterns, APIs, and workflow integration.

Step 9: Quality validation

Run unit tests, integration tests, accessibility tests, and production builds.

Step 10: Documentation and handover

Provide complete architecture and developer documentation.

23. CRITICAL IMPLEMENTATION RULES

Follow these rules throughout the transformation:

Work with the existing source code. Do not replace it blindly.
Preserve the original design language.
Do not create duplicate components.
Do not use unnecessary third-party dependencies.
Follow Angular best practices.
Use strict TypeScript.
Use reusable, strongly typed interfaces.
Maintain separation of concerns.
Keep business logic out of shared UI components.
Keep reusable components independent of LOS-specific business rules.
Use configurable services instead of hardcoded values.
Ensure mobile responsiveness.
Ensure complete RTL compatibility.
Use accessible components.
Implement secure API integration patterns.
Avoid placeholder implementations presented as completed functionality.
Do not silently remove existing functionality.
Do not leave broken imports or unused dependencies.
Run builds and tests after significant changes.
Do not claim production readiness without verification.
Important development constraint

Do not attempt to rewrite the entire framework in one uncontrolled operation.

Work incrementally.

Before modifying files:

Inspect the existing implementation.
Identify dependencies.
Understand the existing functionality.
Plan the required changes.

After modifying files:

Validate imports.
Validate component functionality.
Run relevant tests.
Run the Angular production build.
Resolve errors before proceeding.

Maintain a migration checklist and implementation status.

24. EXPECTED FINAL DELIVERABLES

At the end of the transformation, deliver:

A. Angular Framework

A fully structured Angular application with modular architecture.

B. Reusable Component Library

A collection of reusable enterprise UI components.

C. Enterprise Layout System

Responsive layouts, navigation, page templates, and dashboards.

D. Theme Engine

Centralized design tokens, dynamic themes, and RTL/LTR support.

E. LOS Module Foundation

Reusable components and feature foundations for loan origination workflows.

F. AG Grid Integration

Standardized enterprise grid configuration and reusable templates.

G. API Integration Layer

Centralized API services, interceptors, error handling, and mock services.

H. Security Foundation

Authentication integration, RBAC, permission controls, and session management.

I. Workflow Framework

Configurable workflow, task, approval, and audit-oriented components.

J. Testing Infrastructure

Unit, integration, component, accessibility, and end-to-end testing.

K. Developer Documentation

Architecture documentation, setup instructions, component guides, and implementation examples.

L. Production Build

A successfully validated optimized Angular production build.

25. DEFINITION OF DONE

The framework should be considered complete only when:

The existing UI framework has been systematically migrated.
Existing visual patterns have been preserved or intentionally improved.
Components are reusable and independently maintainable.
Angular routing and lazy loading work.
Themes can be switched dynamically.
RTL and LTR layouts work.
Responsive behavior is validated.
Reusable forms and validation work.
AG Grid integration works.
Dashboard widgets are configurable.
LOS feature foundations are available.
API integration patterns are implemented.
Authentication and authorization integration patterns are documented and tested.
Permission-based UI controls work.
Audit and privacy patterns are available.
Accessibility checks have been performed.
Automated tests pass.
Production build succeeds.
Developer documentation is complete.

Clearly distinguish between implemented functionality, mocked functionality, and backend integration points that still require implementation.

26. FINAL EXECUTION INSTRUCTION

Begin by thoroughly inspecting the existing project in my VS Code workspace.

Do not start by generating a new Angular application without understanding the current HTML framework.

First, prepare:

Existing project assessment.
UI component inventory.
Architecture gap analysis.
Recommended Angular architecture.
Existing UI-to-Angular component mapping.
Phased migration plan.
Technical risks and dependencies.

After presenting the assessment, begin implementing the framework incrementally.

Do not stop after generating architecture documents or sample components.

Continue with actual source code transformation, file creation, component implementation, styling migration, routing configuration, service development, testing, and build validation.

Use the existing UI as the visual and functional reference.

The final output must be a working Angular development framework, not merely a prototype, design concept, or collection of static HTML pages.

Think like an enterprise banking platform architect building a reusable foundation that multiple development teams can use for years.

FINAL GOAL: TRANSFORM THE EXISTING HTML FRAMEWORK INTO A STANDARDIZED, PLUG-AND-PLAY, ENTERPRISE-GRADE ANGULAR BANKING AND FINANCIAL SERVICES DEVELOPMENT PLATFORM, WITH LOS AS ITS PRIMARY REFERENCE IMPLEMENTATION.



Additional Update in Prompt:

PHASE 15: ULTRA-FAST PERFORMANCE, LOW-BANDWIDTH & NETWORK-ADAPTIVE ARCHITECTURE
Primary Objective

Transform the Angular framework into an extremely fast, lightweight, highly optimized enterprise application that delivers an excellent user experience across all network conditions.

The application must be designed to load quickly and remain responsive under:

Very slow 2G/3G mobile networks.
Unstable 4G connections.
Low-bandwidth mobile internet.
High-latency connections.
Intermittent network connectivity.
Standard broadband.
High-speed 5G and Wi-Fi networks.

Core principle: The application must remain lightweight and responsive regardless of network quality.

Do not assume that users always have high-speed internet or modern devices.

15.1 Network-Adaptive Loading Architecture

Implement an intelligent network-aware loading strategy.

Requirements:

Detect network conditions where browser APIs support it.
Adapt nonessential resource loading based on network conditions.
Prioritize critical application resources.
Load essential UI components before secondary modules.
Defer noncritical resources.
Avoid unnecessary API calls.
Reduce background network activity.
Implement request deduplication.
Cancel obsolete API requests.
Implement configurable request timeouts.
Use appropriate retry and backoff strategies.
Avoid repeatedly retrying failed requests on unstable networks.

Use browser-supported Network Information APIs as optional signals, not as guaranteed capabilities.

The application must gracefully function when network information APIs are unavailable.

15.2 Ultra-Fast Initial Application Loading

Optimize initial application startup.

Implement:

Minimal application bootstrap.
Optimized Angular application initialization.
Lazy-loaded feature modules and routes.
Route-level code splitting.
Dynamic imports.
Deferred loading of noncritical components.
Tree shaking.
Dead-code elimination.
Optimized production builds.
Removal of unused dependencies.
Minified JavaScript and CSS.
Compressed static assets.
Optimized font loading.
Critical CSS optimization.
Preloading only high-priority resources.

Do not load every LOS module during initial application startup.

Load only the resources required for the currently accessed screen.

15.3 Network-Adaptive Resource Management

Implement resource loading priorities.

Priority 1 – Critical resources

Load immediately:

Application shell.
Essential styles.
Core navigation.
Authentication/session initialization.
Current page content.
Essential API responses.

Priority 2 – Important resources

Load progressively:

Dashboard widgets.
Secondary page sections.
Essential charts.
Supporting metadata.
Frequently used dropdown data.

Priority 3 – Nonessential resources

Load only when required:

Advanced analytics.
Large reports.
Export functionality.
Secondary dashboard widgets.
Large document previews.
Rarely used feature modules.
Optional animations.
Noncritical images.
15.4 Optimized API Communication

Create an enterprise-grade API performance layer.

Implement:

Centralized API caching.
Request deduplication.
Response caching where appropriate.
Conditional HTTP requests using ETag and Last-Modified where supported.
Server-side pagination.
Server-side filtering.
Server-side sorting.
Incremental data loading.
Debounced search.
Throttled background requests.
Request cancellation.
Batch API operations where supported.
Configurable request timeouts.
Intelligent retry strategies.
Exponential backoff with jitter.
Offline and network error handling.

Avoid loading thousands of records into the browser.

For all large LOS listings, use server-side pagination and filtering.

Avoid unnecessary API requests when navigating between screens if valid cached data is available.

Ensure cached data is invalidated when appropriate and never use stale cached authorization decisions or sensitive financial data as authoritative information.

15.5 Progressive Rendering & Perceived Performance

The application must display useful content as quickly as possible.

Implement:

Skeleton loaders.
Progressive content rendering.
Lazy-loaded images.
Lazy-loaded charts.
Deferred dashboard widgets.
Lightweight placeholders.
Optimized loading indicators.
Above-the-fold content prioritization.
Incremental rendering of large datasets.
Virtual scrolling where appropriate.

Avoid blocking the entire application while secondary data is loading.

Display the application shell and available page content immediately while remaining data loads progressively.

15.6 Lightweight Angular Architecture

Optimize Angular application architecture.

Implement:

Standalone components.
Lazy-loaded routes.
Angular Signals for efficient state management.
OnPush change detection where appropriate.
Efficient RxJS subscription management.
Avoid unnecessary component re-rendering.
Avoid excessive global state.
Avoid unnecessary third-party libraries.
Import only required functionality.
Remove unused components and dependencies.
Optimize dependency injection.
Use efficient track expressions in repeated templates.
Use Angular built-in control flow where appropriate.

Keep shared components lightweight and avoid loading large dependencies into the global application bundle.

15.7 AG Grid Performance Optimization

Optimize AG Grid for large banking datasets and low-bandwidth environments.

Implement:

Server-side row model for large datasets.
Infinite scrolling where appropriate.
Virtualized row rendering.
Server-side pagination.
Lazy loading of grid data.
Minimal initial column definitions.
Efficient custom cell renderers.
Debounced filtering.
Server-side sorting.
Selective column loading.
Configurable row buffer.
Optimized grid refresh.
Avoid unnecessary grid reinitialization.
Persist grid preferences locally where appropriate.

Avoid downloading entire datasets when users only need a limited page of records.

15.8 Dashboard & Chart Performance

Optimize analytics and dashboards.

Implement:

Lazy chart initialization.
Deferred widget loading.
Independent widget API calls.
Progressive dashboard rendering.
Data aggregation on the backend.
Chart data point limits.
Server-side aggregation.
Configurable refresh intervals.
Pause unnecessary refresh operations when the page is inactive.
Lightweight chart configurations.
Avoid unnecessary chart re-rendering.

Dashboards should never block the application shell while charts are loading.

15.9 Image, Font & Asset Optimization

Implement an asset optimization strategy.

Requirements:

WebP and AVIF image formats where supported.
Responsive image sizes.
Image compression.
Lazy loading.
SVG icons instead of unnecessarily large icon libraries.
Optimized font files.
Font subsetting.
WOFF2 font support.
Font-display swap.
Avoid loading unused fonts.
Cache static assets with versioned filenames.
Use appropriate compression such as Brotli or Gzip at the server/CDN layer.

Do not download unnecessarily large images or fonts on initial application load.

15.10 Progressive Web App & Offline Readiness

Evaluate PWA capabilities for the framework.

Where appropriate, implement:

Angular service worker.
Application shell caching.
Static asset caching.
Offline fallback page.
Network status indicators.
Safe offline navigation.
Controlled background synchronization.
Update notification management.

Support read-only access to explicitly approved cached information where business requirements permit.

For LOS transactions, approvals, customer updates, disbursement actions, and other sensitive operations:

Do not silently queue or execute financial actions offline.
Clearly communicate when the application is offline.
Require server confirmation for authoritative transactions.
Prevent duplicate transaction submissions.
Use backend-supported idempotency mechanisms.
Reconcile pending states only through trusted backend workflows.

Offline functionality must not compromise banking security or data integrity.

15.11 Network-Adaptive UI Experience

Create an optional centralized Network Status Service.

Monitor supported browser network events and expose application-level network status.

Possible states:

Online.
Offline.
Slow connection.
Unstable connection.
Reconnecting.

Adapt the user experience:

Network condition	Application behavior
Very slow	Prioritize essential content; defer nonessential resources
Unstable	Minimize requests; use safe cached data
Offline	Display offline state and approved cached information
Normal	Standard loading strategy
Fast Wi-Fi/5G	Allow progressive loading of additional resources

Do not aggressively change layouts or disable core features simply because a connection is slow.

15.12 Backend & Infrastructure Performance

Ensure the frontend architecture supports optimized backend delivery.

Support:

CDN integration.
Brotli/Gzip compression.
HTTP/2 and HTTP/3 where supported.
Efficient REST API responses.
Pagination and filtering at the backend.
API response compression.
Database query optimization through backend teams.
Appropriate HTTP caching headers.
Load balancing.
Static asset caching.
Optimized API payloads.

Avoid returning unnecessary properties or large nested objects from backend APIs.

15.13 Low-End Device Optimization

The application must also perform well on lower-end smartphones, tablets, and older business computers.

Implement:

Lightweight component rendering.
Reduced JavaScript execution.
Minimal animation overhead.
CSS-based animations where appropriate.
Reduced motion support.
Virtual scrolling.
Efficient memory management.
Cleanup of subscriptions and event listeners.
Avoid unnecessary DOM elements.
Avoid large background images.
Avoid unnecessary chart animations.

Test with CPU and network throttling.

15.14 Performance Monitoring & Measurement

Establish measurable performance standards.

Use Lighthouse, Chrome DevTools, Web Vitals, and Angular build analysis.

Track:

First Contentful Paint (FCP).
Largest Contentful Paint (LCP).
Interaction to Next Paint (INP).
Cumulative Layout Shift (CLS).
Time to First Byte (TTFB).
Initial JavaScript bundle size.
Initial CSS bundle size.
Lazy-loaded chunk size.
API response time.
Application startup time.
Memory consumption.

Suggested performance targets:

Metric	Target
LCP	≤ 2.5 seconds
INP	≤ 200 ms
CLS	≤ 0.1
FCP	≤ 1.8 seconds
Initial compressed JS	Aim for ≤ 200 KB
Initial compressed CSS	Aim for ≤ 50 KB

These are engineering targets, not guaranteed outcomes. Validate them on representative devices and networks, and establish realistic budgets based on the final feature set.

15.15 Mandatory Performance Testing

Validate the application under simulated network conditions:

Very slow mobile network.
Slow 3G.
Fast 3G.
4G.
Standard broadband.
High-speed Wi-Fi.

Also test:

High latency.
Packet loss.
Interrupted connections.
API timeouts.
Reconnection scenarios.
Large datasets.
Low-memory devices.
CPU throttling.

Create a performance testing report with actual measured results.

15.16 Performance Definition of Done

The performance implementation is complete only when:

Initial application loading is optimized.
Critical content renders without waiting for secondary resources.
LOS modules load independently.
API calls are optimized.
Large datasets use server-side operations.
Grid rendering is efficient.
Dashboard widgets load independently.
Assets are compressed and optimized.
Low-bandwidth scenarios are tested.
Offline behavior is safe and predictable.
No major memory leaks exist.
Core Web Vitals are measured.
Production bundle sizes are documented.
Performance regressions can be detected automatically.

Ultimate requirement: Build the fastest practical Angular enterprise banking framework possible without compromising functionality, security, accessibility, data integrity, or maintainability.