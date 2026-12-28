# LOS 2026 – Product model

How the prototype is organised as a **multi-region, multilingual lending product**. The MFL BRD (`requirments/`) is the requirements of the **first client**, not the definition of the product.

This file replaces the planned `domain-model.md`. Product decisions D1–D15 are in [`gaps.md`](gaps.md) §6a. Last updated: 2026-12-02.

**Status:** this is the target model. Most of the configuration layer is built in phase P0 onward (see §6). Where the prototype already does something, the "Today" notes say so.

---

## 1. Three layers

Every requirement goes into exactly one layer.

| Layer | Holds | Changes when | Example |
|---|---|---|---|
| **Core** | Generic, configurable features any lender needs: workflow, maker / checker, approval matrix, documents, scorecards, calculation engine, screens | The product gains a feature | Send Back / Reject / Withdraw actions, approval levels, document checklist |
| **Region pack** | Country rules and data: currency, locale formats, ID types and formats, name and address formats, credit bureau, regulatory limits, affordability calculator, holidays | A new country is supported | India: PAN, CIBIL, INR, FOIR ≤ 45 % · UAE: Emirates ID, AECB, AED |
| **Client overlay** | One lender's wording (glossary), products and schemes, approval levels and limits, letters, branches, users | A new client is configured | MFL: "Deposit" for Down Payment, L1–L5, Marama / Vanua flags, lender name for its own loans (`LOS_DEBT.OVERLAY`), payroll deduction required for Unsecured Personal Loan (`LOS_EXTRA.OVERLAY`) |

**Rules**
- Build core features with configuration. Never hard-code a country or client value in a page script.
- A region-specific rule lives in its region pack (e.g. the India FOIR limit, the PAN format).
- A client-specific choice lives in its overlay (e.g. MFL's action labels).
- Where the BRD is silent or unclear, the core uses the **standard default** (gaps §6a). The client's answer later changes only its overlay.

## 2. Configuration model

```
Client (tenant)                 e.g. MFL
 ├─ Glossary overrides          term → client wording, per language
 ├─ Entities → Branches         legal entity, branch list
 ├─ Region pack                 India (active: LOS_REGION, js/region.js)
 ├─ Products → Sub Products → Schemes
 │     └─ scheme parameters     amount / tenure / rate limits, interest method (flat | reducing),
 │                              repayment type, charges, campaigns
 ├─ Workflow templates          per product × application type: stages, activities,
 │     └─ stage options         maker / checker on/off, TAT hours, allocation rule, allowed actions
 ├─ Approval matrix             levels by amount, product, risk grade, group exposure; committees
 ├─ Policy rules, scorecards    pass / fail / deviate, auto-reject, weights and bands
 ├─ Roles → permissions         screen, action, field; data scope (branch / region / entity)
 ├─ Users                       one or more roles, home branch, team leader, approval level
 │                              (the Inbox gathers every role's cases, SF-52; header: Tenant · Module · Branch, SF-51)
 ├─ Document checklists         by product, stage, customer type, application type
 └─ Templates                   letters, email, SMS — per language
```

Master data has a description per language, falling back to the default language (decision D11). Codes never change with language.

## 3. Region pack contents

| Area | What the pack sets |
|---|---|
| Locale | Default language, other languages, number and date formats, time zone, optional Hijri dates. Built: `js/region.js` (SF-127, SF-128) names the active pack (India) and formats every amount, number, date and time from it, whatever the screen language (OQ-126): en-IN lakh / crore grouping, DD-MM-YYYY, 12-hour AM/PM, `LOS_REGION.fmt.*` |
| Currency | ISO code, decimals, rounding of instalments. India: INR (₹), 2 decimals |
| Party formats | Name parts (India: Surname / First / Other · Gulf: First / Second / Third / Family), address format, phone format, postal-code use |
| Identification | ID types per customer category, number formats, which ID is mandatory, IDs without expiry (India: PAN `AAAAA9999A` mandatory for every customer, Aadhaar 12 digits, Passport, Driving Licence, Voter ID; companies PAN, CIN, GSTIN; UAE: Emirates ID). Built in `id-data.js` (SF-29…33, India SF-129); the pack's tax ID rule for Lead Creation is `LOS_REGION.pack().taxId`; the MFL overlay adds Driving Licence for Motor Vehicle Finance |
| Compliance | KYC fields, PEP and sanctions checks, tax residency (FATCA / CRS), consent wording |
| Credit | Credit bureau adapter, affordability calculator and limits (DTI / DBR / DSR / FOIR), age limits. Core today: `LOS_DEBT.affordability()` (`debt-data.js`, SF-45), DBR = (debt instalments + proposed EMI) ÷ income, living expenses reduce net income (OQ-60). Policy Review (P§88): the bureau per region (`LOS_BUREAU`: India CIBIL, UAE AECB, Spain CIRBE; score grades A–D) and affordability limits per region (`LOS_AFFORD`: India FOIR ≤ 45 % (sample), no weekly-surplus test, label "Affordability (FOIR)"; UAE DBR ≤ 50 %; Spain ≤ 35 %). The Fiji pack (IDR ≤ 45 %, Net Weekly Surplus ≥ 150, "Serviceability") was replaced by India on 2026-12-18 |
| Calendar | Public holidays, working days; day-count basis for interest between uneven dates (India 365, UAE / Spain 360; `LOS_LOAN.REGIONS`, OQ-107) |
| Lists | Region lookups: nationality, ethnicity, industries, towns. Built for India: Town Master (town → state, main PIN code), country list, default country IN, +91 (`address-data.js`, SF-38, SF-129); nationality (Resident Indian, NRI, OCI …) for Family Details (`extra-data.js`, SF-69); India asks no ethnicity, so the field is hidden |
| Banks | Bank and branch master with the bank code and its label (India: IFSC Code). Built for India in `extra-data.js` (SBI, HDFC, ICICI, Axis; SF-72, SF-129); used by Bank Details and Repayment |
| Collateral | Vehicle makes, land types and the collateral registry label (India: CERSAI, freehold / leasehold / government land). Built for India in `asset-data.js` (SF-74, SF-130). The minimum coverage per sub product (MFL: Home Loan 130 %, Motor Vehicle Finance 115 %, Land 140 %, Equipment Finance 120 %, Land Sub-division 150 %) is product setup in the client overlay (OQ-90) |
| Documents | Identity documents on the checklist (India: PAN for every individual, Aadhaar optional, company PAN and GST certificate, driving licence for the Motor Vehicle Finance primary). Built for India in `doc-data.js` (SF-81, SF-130). Product documents (payslips, statements, company documents, collateral and loan documents) are the client overlay; the MFL list is sample data until the BRD sheet arrives (OQ-94) |
| Loan limits | Scheme amount and tenure limits (product setup); rate band around the scheme rate and the age limit at maturity in the client overlay (MFL sample: scheme rate − 2 to + 5 points, age ≤ 65; `LOS_LOAN.OVERLAY`, OQ-101). Step plans: Is Step-Up Allowed? and Max Step Up per scheme (MFL sample on Home, Land, Land Sub-division, Equipment and MSME schemes), each step −50 % to +100 % (overlay, OQ-108) |
| Charges | Charges Master in the client overlay (MFL sample, OQ-103): charge types, flat or % of the amount financed with min / max, products and sub products, secured-only, maximum waiver %, default mode, standard or ad hoc (`LOS_CHARGES.MASTER`). Stamp duty rates belong to the region pack once more packs are built |
| Insurance | Insurers and sample premium rates per insurance type in the region pack (India: LIC, HDFC ERGO, ICICI Lombard, Bajaj Allianz; `LOS_INSURANCE.REGIONS`). Client overlay (MFL sample): collateral types that need cover and exemptions (land), expiry alert days (30), quote validity (30 days), third-party rate factor (`LOS_INSURANCE.OVERLAY`) |
| Policy | Client overlay (MFL sample, `LOS_POLICY.OVERLAY` / `RULES`): Business Policy Rules P01–P12 with type, dimension, level of authority and knock-out flag (minimum age, IDR cap 50 %, blacklist, written-off account), max age at maturity 65, exposure limit, minimum bureau score 650, approval levels L1 / L2 / L3A / L3B / L4. Score Card weights per product and Customer Risk Rating factors (`LOS_SCORE`); Corporate Scoresheet bands (OQ-113…117) |
| Employment | Extra employment fields (India: UAN (EPF) for salaried customers; the code still supports Permit No. and Licence Carrier for packs that list them) and the Employer Master seed (payroll MoU, surcharge %) |

### Demo packs

| Pack | Client | Languages | Currency | Bureau | Notes |
|---|---|---|---|---|---|
| **India** (active) | MFL overlay (the BRD) | EN (Indian English) | INR | CIBIL | Replaced the Fiji pack on 2026-12-18 (SF-127…132); MFL products and approval levels kept (OQ-128); demo money ×40 (OQ-125) |
| **UAE** | Demo bank | AR / EN | AED | AECB | Gulf name and address format, Islamic financing concepts |
| **Spain / LatAm** | Demo bank | ES | EUR / MXN | CIRBE (sample), Equifax-style | Third language and currency |

**Today:** one implicit setup. UI text is in EN / AR / ES (`js/locales.js`); products are MFL values and branches, customers and masters are India values in `js/pages/lead-data.js`; the active pack is set once in `js/region.js` and read by every region table (`*-data.js`). Fiji data was removed (2026-12-18).

## 4. Glossary layer

Core text uses neutral words. A client overlay can override a term in each language without touching the core keys.

| Core term | MFL overlay (BRD §12) |
|---|---|
| Instalment | Repayment |
| Down Payment | Deposit |
| Loan Amount / Financing Amount | Net Amount Financed |
| Total Amount Payable | Total Repayable |
| Send Back | (MFL BRD calls rework "Decline") |

**Today:** not built. The EN locale mixes "EMI", "Instalment" and "Down Payment".

## 5. Main entities and statuses

What the prototype holds today, and what the target adds.

| Entity | Today | Target additions |
|---|---|---|
| **Lead** | `LOS_LEAD.store`. Status `active` · `rejected` · `converted`; lead type Hot / Warm / Cold; cold leads auto-reject after 30 days; Re-Initiate creates a new linked lead. `verified` keeps the mobile and ID confirmed by OTP (SF-139); it counts only while the value is unchanged. `dedupe` keeps the Dedupe Check in the same way (SF-141) | — |
| **Application** | A converted lead (`appId`). `stage` (6 BRD stages), `activity` (processing step in the stage), `allocatedTo`, `closed`: `""` · `disbursed` · `declined` | Application type with its own workflow template (D3); `rejected` · `withdrawn` end states (D1); Rejected queue with re-initiate |
| **Stage history** | `lead.history`: `{ stage, start, end, by, action }`, actions `submit` · `return` · `decline` · `handover` · `rework`; a customer Appeal at Offering is a `return` to Credit Assessment marked `appeal: true` (SF-118) | Reason code on every action; Comments & Notes; Hold (KIV) / Pull Back; Opinion; Appeal with reassignment by the Lending Officer |
| **Existing loan** | Per application and customer: `LOS_DEBT.store` (`debt-data.js`). Account Status `open` · `upToDate` · `arrears` · `litigation` (count toward the totals) · `inquiry` · `closed` · `writeOff`; source `lms` (the lender's own loans, locked) or `debt` | Live LMS / Core and credit-bureau adapters (D10) |
| **Party** | Primary applicant on the lead; other parties as sample data in `app-data.js` | Party model (D2): individual or company, several names, IDs, addresses, contacts, employments, related parties, members |
| **Facility / loan** | Loan Details record per application (`loan-data.js`, `LOS_LOAN`, SF-84…89): required amount, down payment, repayment type (Equated, Balloon, Bullet, Step-Up / Step-Down, Free Format), frequency, Reducing / Flat, dates, fixed + variable rate, Fixed / Flexi; step bands `steps: [{ count, pct }]` and free-format lines `lines: [{ due, principal }]` (SF-96…101); schedule from `LOS.loanCalc` (`simulate`, `stepped`, `freeFormat`). Saved Loan Details feed `LOS_APP.terms()`; Credit Assessment's terms win (OQ-100). Charges per application (`charges-data.js`, `LOS_CHARGES`, SF-90…95): standard charges from the Charges Master and the amount financed, waived amount and remarks, mode (Amortize / Pay Upfront / Deduct from Disbursement), status (Not Paid / Requested / Paid), ad hoc charges; net disbursal = amount financed − deducted charges. Insurance per application (`insurance-data.js`, `LOS_INSURANCE`, SF-103…108): policies (customer, Life / General, insurer, policy number, start / expiry, premium and frequency, sum insured, discount, Payment Mode Upfront / Deduct / Amortized, Payment Status Pending / Received / Not Applicable, collateral for General cover) and quote sets (status Selected / Not Selected / Expired); net disbursal also less deducted premiums | One calculation engine (D4): flat and reducing, balloon, APR; several collateral items; charges with mode and waiver |
| **Collateral** | Per application in `asset-data.js` (`LOS_ASSET`, SF-74…76): Vehicle, Real Estate, Lien on Financial Instrument, Bank Guarantee, each with its own fields; coverage % ≤ 100 % including other loans; coverage ratio against the sub product minimum; Collateral Search over sample lender data; feeds the Summary and the Credit Assessment LTV | Registration (PPSR) and valuer integration, collateral documents, exception approval for low coverage, delivery |
| **Decision** | Credit Assessment recommendation (one decision) | Policy results and deviations, scorecard, affordability, approval by level, committee, conditions, covenants. Built (P§88): bureau response per application and customer (`los.bureau`), affordability with scenarios (`los.afford`), score card / risk rating / corporate scoresheet (`los.score`), policy run with rule statuses Pass / Fail / Fail-Deviated / NA and exceptions Pending / Recommended / Approved / Rejected / Waived (`los.policy`) |
| **Offer** | Per application in `offer-data.js` (`LOS_OFFER`, SF-117…122, session store `los.offer`): decision `accepted` · `declined` · `appeal` with date and comments; deposit status `pending` · `received` · `na` with receipt; CIF and Loan Account No. `LN-<year>-<app no.>` with interface log (mock core banking); loan kit documents sent (date, e-mail). Payment statuses read from Down Payment, Charges and Insurance | Live core banking adapter; loan kit templates per product and language from a template master; e-signature |
| **User / role** | `LOS_LEAD.USERS` with BRD roles (SF-18); not enforced | Roles × permissions × data scope (D7); maker ≠ checker (D5) |
| **Master record** | Product, Sub Product, Scheme screens | Maker / checker on every master change, with audit (D6); descriptions per language (D11) |

## 6. Build phases

| Phase | Content | BRD § |
|---|---|---|
| **P0** Product foundation | Configuration layer, 3 region packs, currency / date formats, glossary, master data per language, generic Credit Bureau, Fiji branches, Home link, nationality fix, section menu in BRD order | §5–7, §12 |
| **P1** Workflow engine + actions | Workflow templates, maker / checker on any stage, Send Back / Reject / Withdraw / Re-initiate, Comments, Hold / Pull Back, Opinion, Appeal, Move To Next, Rejected queue, All Application Summary. Built: Comments & Notes and follow-up tasks on Follow Up (SF-77) | §11, §21.1, §22 |
| **P2** Roles and access | Roles × permissions × scope, menus and actions by role, Reallocation, Leave + Delegation | §5, §12, §15.1, §21.5–21.7 |
| **P3** Party model | Basic Details (individual, company) and 8 sub-screens, driven by the region pack. Built: Employment Details (SF-24, SF-25, SF-27), Identification Details (SF-29…33), Address Details (SF-36…40), Family + Bank Details on Additional Info (SF-69, SF-70), References (SF-71), Repayment Mode (SF-68, BRD §17.3.2 placed under Customer); Previous / Next and Mark Completed across the built sections (SF-34, SF-35, SF-73) | §15.4 |
| **P4** Loan and security | Financials, collateral, Loan Details on one calculation engine, charges, documents. Built: Income Details (SF-26, SF-28), Debt / Existing Loan Details (SF-43…45), Living Expenses (SF-41, SF-42), Asset Details / collateral (SF-74…76), Document Checklist (SF-79…83), Loan Details (SF-84…89), Step-Up & Step-Down and Free-Format plans (SF-96…102), Charges (SF-90…95), Insurance Info and Quotation (SF-103…108) | §15.5–15.7 |
| **P5** Credit decisions | Policy rules, scorecards, affordability calculators, credit bureau, Verification maker screens, exceptions. Built: Policy Review menu (SF-109…116, P§88) | §15.8, §15.9.3, §16.3–16.5 |
| **P6** Approval | Approval matrix, recommendation, committee, conditions, covenants | §16.2, §16.6–16.9 |
| **P7** Offer to disbursement | Offer, loan kit, insurance, repayment mode, beneficiaries, compliance, drawdown, disbursement, archive. Built: Insurance (SF-103…108, P§87), Offering menu (SF-117…122, P§89) | §17–19 |
| **P8** Servicing | Application Manager; Tranche, Top-Up, Review, Restructure templates | §20 |
| **P9** Operations | Notifications, templates, group master, Link Analysis, dashboard widgets | §6, §21.2, §21.4, §21.8–21.10 |
| **P10** Masters and administration | All masters with maker / checker, field-spec fixes, clean region data, MFL overlay flags | Field spec, §7, §23 |

P0 → P1 → P2 come first; everything later depends on them. Each phase follows the development process in `CLAUDE.md` (compare → choose → record → plan → build → sync).

## 7. Integrations

Every external system is a **mock adapter** in the prototype, with a shared **Interfacing Status** view (D10).

| Adapter | Used for | Region examples |
|---|---|---|
| Credit bureau | Score, exposure, inquiries | CIBIL (India), AECB (UAE), SIMAH (KSA), CIRBE (Spain), Equifax-style. Prototype: Credit Bureau Response fetches from a mock adapter built from the Debt screen (SF-115) |
| Core banking / LMS | Customer search, exposure, loan account creation, disbursement, servicing data. Prototype: Lead Conversion searches LMS customers and core banking accounts in the seed data (SF-140); Charges' Send for Payment marks Requested; Refresh Status returns Paid (SF-93) | — |
| eKYC / AML screening | ID check, PEP / sanctions | — |
| Documents / e-signature | Upload, archive, signed loan kit. Prototype: Documentation keeps files under 1 MB in the session (SF-80) | — |
| Insurer | Quotes, policy issue, renewals. Prototype: Insurance Quotation prices from a sample rate table in the region pack (SF-106) | — |
| Notifications | Email, SMS, in-app. Prototype: the OTP popup uses a fixed demo code and sends nothing (SF-139, OQ-132) | — |
| Search / AI assistant | Global search over applications, leads and screens; answers to questions about the user's work. Prototype: Kiya AI Spotlight with fixed demo question rules over the session data (`search-core.js`, SF-124 / SF-125); service, data access and question set open (OQ-124) | — |
