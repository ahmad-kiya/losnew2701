# LOS 2026 – Stakeholder demo script

About 45 minutes (about 35 if you skip sections 9 and 10). Everything runs in the browser from `views/login.html`; no server is needed. All data is sample data.

## Before you start

1. Open `views/login.html` in Edge or Chrome and sign in as **maker / Maker@123** (Sara Ahmed, Lending Officer).
2. User menu (top right) → **Reset demo data** → OK. Every lead and application goes back to the starting data. Do this again before each rehearsal and before the real demo.
   - Section 5 needs a Driving Licence expiry date about three weeks after the demo day. Work it out beforehand.
3. Close the Preferences panel if it opens (it opens once per user).

Other logins: **checker / Checker@123** (Meera Iyer, TL / Manager, the Verification Checker), **credit / Credit@123** (John Mathew, Credit Manager, owns Credit Assessment), **admin / Admin@123** (sees all, has no applications of their own). Roles are shown, not enforced: any login can act on any step.

A user can hold several roles: **Sara Ahmed** is a Lending Officer and also a TL / Manager; **John Mathew** is a Credit Manager and also a Settlement Officer.

## 1. Dashboard (2 min)

- Header, left to right: **Tenant** (the lending company; rarely changed) · **Module** · **Branch**. Branch opens on Sara's home branch, Mumbai Fort Branch (HO). A changed tenant or branch is kept while you move between pages; it does not filter the figures yet.
- Every figure comes from the same data as the Inbox and lead lists, so it changes as you work.
- The whole dashboard fits one screen. At the top: the greeting (name, date and time) with the page actions and Quick launch beside it, then four work-queue tiles (Assigned Cases, Critical Priority, TAT / SLA at Risk, Within SLA). Left 60%: four charts. Right 40%: **Today's Insights** (new, returned and escalated cases; the week strip; today's agenda), **AI Insights** (what to focus on before noon, then three short bullets: the most overdue case, the one due next and the busiest stage), **Key Alerts** and **Company Broadcast** (the three newest messages, title and date). Every card has an arrow to fold it: fold Task Completion and Product-Wise Status grows into its space. **Collapse All / Expand All** does all eight cards at once (the tiles stay).
- **Kiya AI search.** Hover the Kiya AI logo in the corner of the AI Insights card: it lifts and says "Ask AI". Click it: the page dims and a search pill opens in the middle.
  - Click the **Total in Credit Assessment** chip (or type "pending applications", "rejected leads", "leads this week", "disbursed loans"): the answer is shown in place, a count or total with the first matching records.
  - Type `112`: the best match is shown large at the top and a preview card beside the list shows the application (product, status, amount, mobile, officer). **Open** or Enter goes to its Overview; ↑ / ↓ move through the results.
  - Type "Product Master": the row reads **Go to Product Master › Maker** and opens that screen.
  - The same search opens from the **search bar** in the header (on the right, before the language and notification icons; on phones only the Kiya AI logo), **Ctrl K** or **/** on every page. The first time each day, and on every Dashboard visit, the bar types a few sample searches (a lead name, an application number, two questions) and then settles on its placeholder. Clicking it at any point opens the search. Esc closes it. The answers come from fixed demo rules, not a real AI (OQ-124).
- Each chart has its own period list: set **Application Status** to **Daily** and it shows only what moved in the last 24 hours; the other charts stay on Yearly.
- **Team Viewer → My Applications** shows Sara's own work; **My Team** shows everything.
- **Rearrange** (greeting row) lets Sara lay out her own dashboard: drag **Key Alerts** by its bar onto Today's Insights, drag a chart, e.g. Region-Wise Product Sales, to the front, drag the Charts bar to the right side, then choose **Done**. The tiles go to the top or the bottom, the charts to the left or the right; the other four swap places. Reload: the order is kept for Sara only. **Reset layout** puts it back. Keyboard users press the arrow keys on a grip; on a tablet, use **Move up / Move down** in Customize Dashboard.
- Click another day in Today's Insights: the agenda follows the chosen day.

## 2. Lead creation and dedupe (5 min)

Sales → Lead → **Lead Creation** (first in the Lead menu). Only the Lead Creation panel shows; there is no Customer / Business Details panel (only read-only leads show it). There is no Save or Convert To App button. Product, Sub Product, Scheme and Nearest Branch are optional. **Reset** (beside Search) clears the whole page back to the start without going through the menu; once something is entered or searched it asks "Clear this page?" first. On an opened lead it goes back to the lead's saved values. After the **Search** (dedupe), Search is greyed out until an ID, mobile or email changes, and the result shows as one large banner in the page (green **No duplicates found**, amber **Existing records found** or red **Hard alert raised**, with one line per reason), its next step at the right end: **+ Create Lead** when nothing matches (no results table), or **Populate** when a match is found (fills the lead from the selected record). Both save the lead and open its **Basic Info**: the lead's details and its **Customer Details** (or Business Details) with **Submit** at the end; identification, product and loan, and lead source are not shown here. In **Customer Details**, **Name Title**, **Surname / Last Name**, **First Name**, **Mobile Number** and **Gender** are editable and required: blank for a new customer (**+ Create Lead**; the mobile from the search is filled in). Submit checks them first. After **Populate** (an existing customer) the Customer Details are read-only, like the lead details, and an **Employment Details** panel shows the customer's employment from the customer master (e.g. PAN `PSFPY8237Z` → Populate the LMS customer 61037: Infosys Limited, Senior Engineer).

**Lead to application.** Type a new ID (e.g. Passport `ZZ5544332`, Contact No `9988771100`) → Search → **+ Create Lead** → Basic Info. Fill **Name Title**, **Surname / Last Name**, **First Name** and **Gender** in Customer Details; the Mobile Number is already there (Submit with them blank shows "This field is required"; a 3-digit mobile shows the 7 – 10 digits message). **Submit** asks "Do you want to convert this lead to App?". **Save** keeps what you entered on the lead without converting it ("Lead … saved."; you stay on the page). **Cancel** in the dialog leaves you on the page. The footer's own **Cancel** (bottom left, in place of Back) leaves for the Lead List without saving; after an edit it first asks "Discard changes?". **Yes** converts it: the **Inbox** opens with a message naming the new application and the user it is allocated to (whoever converted it), and its row is highlighted. Click the row (or its Application No.): it opens the new application's **Basic Details**, which has the same greeting row and Quick launch as the Dashboard (every inside page has them; the AI Insights is a card on the Dashboard only). Beside the help (?) icon of each application screen, a small bar shows how much of the application is marked completed; **Mark Completed** at the bottom moves it. Each completed section gets a small green tick badge in the section menu (open **11238**: Basic Details, Asset Details and Documentation are already ticked). In the **Customer** dropdown, **Income** and **Employment** carry a red * (required sections).

**Inbox tabs, Flag and Priority.** Above the table card, four summary cards show Loan Originated Value, Value of Loan Denied, Percentage Denied and Average Loan Value, each with its change vs. yesterday. The Inbox opens on **All**, in Grid View. The other tabs are **My Queue** (the applications allocated to Sara), **Return** (sent back from a later stage, e.g. 11249, 11238, 11219), **Within TAT** and **Beyond TAT**. The **Priority** column shows High / Medium / Low; sort it from its ⋮ menu. Click the **flag** in the first column to mark an application for follow-up: the row does not open, and the flag is still there after a reload. The **Role** column shows who works each step (e.g. the Verification **Checker**, TL / Manager, on 11257). The grid is read-only: a click opens the application. Sara is never offered as the Checker of her own hand-over. Switch to **Tile View** (top left of the card) to see the same applications as cards in High / Medium / Low priority lanes, with the amount and the time left (or how far beyond TAT); the tabs and search still apply, and **Grid View** switches back.

| Type this | What happens |
|---|---|
| Contact No `9877458128` → Dedupe Search | Active lead 246 exists → **Populate** stops at the hard alert; no conversion |
| PAN `WAPPK9216R` | Previously rejected lead 134 → warning; **Populate** fills the whole lead |
| PAN `DEKPP1078G` | Existing LMS customer CIF 31824 → **View Exposure** (3 facilities), Populate (4 documents) |
| Contact No `2424376078` | Blacklisted customer → hard alert. Its row is tinted red and has no Select or Populate |


**Working with the tables (every list).** On the **Lead List**: the **⋮** on any column header sorts, pins, hides, autosizes or filters it (**Filter…**); **Reset columns** undoes it. Drag a header to move a column; drag the handle in the first column to move a row (only while the list is not sorted or filtered). Tick several rows with the checkboxes. Lists whose rows open a record (Lead List, Inbox, Personal Details) are read-only: change a lead on Lead Creation. On form tables (Income, Debt, ID lines) double-click a cell to edit it; totals update at once.

## 3. Convert a lead into an application (2 min)

Sales → Lead → **Lead List** → tick **Madhuri Patil** (Lead 299) → **Convert To App** → Yes.
It becomes application **11282**, allocated to Sara at Preliminary, and the Overview opens. (From Lead Creation, conversion goes through Basic Info and the Inbox instead; see section 2.)

## 4. Capture employment and income on 11282 (5 min)

Long pages (Basic Details, Employment, Application Summary, Sub Product and Scheme Definition) open with only the first section open; **Expand All** opens the rest, and Mark Completed opens every section that has an error.

**Customer photo.** On Basic Details the photo sits in a circle on a blurred copy of itself; the same photo shows in the blue summary bar (sample photos by gender: a man for male applicants, a woman for female; a company shows initials and the person icon). Click the photo: it opens large, and the magnifier (or a click on the photo) zooms in. Upload a photo with the gallery button: the summary bar changes too.

**Stage detail.** On Basic Details (e.g. **11238**, Pre-Disbursement) click **Progress** in the blue bar (the same panel opens on every application screen). A thin six-part bar shows the whole journey (the amber Pre-Disbursement segment is filled to how much of the stage is done). Under it a card shows the current stage: started date and *Day n of N*, owner and next stage, its processing steps (done, in progress, not started), a ring with how much of the stage is done, and its due date. Click any segment to see that stage: a done stage shows when it finished, a later one when it is expected, and the red Disbursement segment shows when it sent the application back. On a phone the blue bar shows App No. | Product | Req. Amount in one box with the Progress button under them (Pre-Disbursement · Stage 5 of 6, 75% and a track bar); in the panel the bar keeps only the segments, a caption names the chosen stage, and the card stacks in one column.

**Manage Notes.** In the same Progress panel click **Manage Notes** (bottom left, next to the Estimated Completion Date; on every application screen). The **Notes** tab lists the application's notes, newest first (on **11281**: two notes). Open **Add Note**: pick **Note Code** and **Note SubCode** with the search icon, type the **Note Details** (the date is today and cannot be changed) and click **Save**: the modal goes back to Notes with the new note on top. A long note shows its first 3 lines; hover over it to read the whole note. The same note shows on the **Follow Up** screen.

**View Workflow.** Next to Manage Notes click **View Workflow**: the application number and customer name, then every processing stage the application has passed, oldest first, from the lead conversion to the open step (highlighted, no end time yet), with status, role, staff, start and end times and duration.

A new application has no employment or income yet: the Application Summary shows figures generated from the loan size (Total Income 16,52,000.00). This section replaces them with real details, and the change carries through to Credit Assessment.

**Employment Details.** In the application's section menu (the blue bar): **Customer → Employment**.

1. **Customer Type** is already *Primary Applicant · Madhuri Patil*. Applications with a co-applicant or guarantor list them here too.
2. **Nature of Employment** → **Self-Employed**. The employer fields disappear, and so does **UAN (EPF)** under *Country Details · India* (it is asked for salaried customers only). Switch to **Retired**: only a note pointing to the Income screen is left. Switch back to **Salaried**.
3. **Primary Source of Income** → Yes.
4. **Employer Name**: start typing `NTPC` and pick **NTPC Limited** from the list. The green badge *Payroll MoU · surcharge 1.25%* comes from the Employer Master. Sector, Employer Industry, Employer Address, Phone and Email are filled in from it.
5. **Position** `Senior Engineer` · **Employment Type** Permanent · **Date of Employment** 01-04-2015. **Experience** is calculated (about 11.7 years).
6. **Occupation** → Professional · **UAN (EPF)** `100912345678`.
7. **Income** table (monthly amounts):
   - Basic Salary · `1280000` · 100 → **Add**.
   - Allowance · `240000` · `50` → **Add**. Considered Income shows 1,20,000.00 before you click.
   - Show the rule: Amount `0` → **Add** → "Must be greater than zero".
   - Show editing: click **Edit** (pencil) on a row, change the amount → **Update**. **View** shows the record. **Delete** asks first.
8. **Deductions** table: Insurance Premium · `32000` · 100 → **Add**.
9. Each line's considered amount follows its percentage.
10. Show the date rule: set **Date of Retirement** to a date before 2015 → **Save** → "Must be after the Date of Employment". Clear it.
11. **Save** (icon at the top, or bottom right) → "Employment details of Madhuri Patil saved."

**Income Details.** Menu: **Customer → Income**.

1. The two salary lines are already there, tagged **From Employment**. Nature of Employment shows *Salaried*, with a link back to Employment.
2. Add other income: Rental Income · `160000` · `50` → **Add**. Its Source is *Income*.
3. **Total Gross Income Considered** = 14,80,000.00. Net Considered Income = 14,48,000.00.
4. **Save**.

**Where it shows.** Menu: **Application Summary**. Total Income is now **16,80,000.00**, the Employment panel shows *Salaried · NTPC Limited · Senior Engineer*, and the Financials panel shows Considered Income **14,80,000.00**. Later, at Credit Assessment (section 7, step 3), the debt burden ratio for 36,00,000 / 24 months is **12.1%** with the captured income (10.9% with the generated figures). The ratio counts debt only (existing loan instalments + the new instalment); the 32,000 deduction is an expense, not debt. Section 6a adds a loan and moves it.

Point out: the same two screens work in Arabic (right to left) and in every theme and density. The UAN field comes from the India region pack, so a UAE or Spain setup would not show it.

## 5. Capture identification on 11282 (3 min)

The lead captured one ID (the PAN). The Identification screen holds every ID of each customer, with issue and expiry dates.

Menu: **Customer → Employment**, then click **Next** at the bottom (or the → icon at the top, tooltip *Next*) to reach **Identification**. Next and Previous follow the section menu order. If you changed something without saving, a dialog asks **Save / Discard / Cancel**: show it once by adding a line and clicking Next, then **Cancel**. **Save** there keeps whatever was entered as a draft (even with required fields still empty) and moves on; the page's own Save and Mark Completed still check everything. **Save as Draft** (bottom, or the draft icon at the top) does the same draft save without leaving the page.

1. PAN `ZUMPZ7510J` is already listed, tagged **From Lead**: click **Edit** and show that its type and number are locked (its Delete button is greyed out). Give it an **Issue Date** of 01-02-2016 → **Update**. **Required IDs** at the top reads *PAN · Provided*.
2. Show the PAN rule: **ID Type** → PAN (help text *Format ABCDE1234F*), type `zumpz-7510j` into ID Number: it becomes `ZUMPZ7510J` (capitals and digits only). Type `ZUMPZ751` → **Add** → "Check the format of this number". Complete it to `ZUMPZ7510J` → **Add** → "This customer already has this ID type". **Reset**. (Aadhaar keeps digits only, 12 of them.)
3. Add a passport: **ID Type** Passport · **ID Number** `N0458821` · **Issue Date** 10-03-2022 · **Expiry Date** 09-03-2032. **Validity (days)** is calculated. Keep **Alert for Renew** ticked → **Add**. Status: *Valid*.
4. Show the date rules: put an Expiry Date before the Issue Date, or an Issue Date in the future → **Add** is refused with the reason.
5. Add a driving licence that is about to expire: **ID Type** Driving Licence · `MH01201600772031` · Issue 15-01-2022 · **Expiry: a date about three weeks from today** → **Add**. Its status is *Expiring soon*, and a **Renewal alert** banner appears above the form.
6. **Save** → "Identification details of Madhuri Patil saved."
7. **Mark Completed** (bottom, or the ✓ icon at the top). The button turns into *Completed*, the customer picker shows "· Completed", and **Identification** gets a green tick in the section menu (Customer → Identification). Click **Completed** again to show **Reopen**, then mark it completed again.
8. Click **Previous** (back to Employment) → **Mark Completed**; **Previous** again (Income) → **Mark Completed**. Nothing was changed, so Previous moves without asking.

**Where it shows.** Menu: **Application Summary**. The KYC panel shows Driving Licence `MH01201600772031` and the **ID Renewal** column says *Driving Licence expires in N days*. **Basic Details** shows the PAN's issue date.

Point out: the ID types (PAN, Aadhaar, Passport, Driving Licence, Voter ID) and the PAN format come from the India region pack; "Driving Licence required for Motor Vehicle Finance" comes from the MFL overlay. Open application **11257** (Motor Vehicle Finance) → Identification: **Required IDs** lists PAN and Driving Licence. Delete the licence and Save: it is kept, with a warning that the Driving Licence is missing.

## 6. Capture address and contacts on 11282 (3 min)

From Identification, click **Next** (or menu **Customer → Address**). Customer Type is *Primary Applicant · Madhuri Patil*. The lead had no address, so the list is empty; the **Contact Details** below already hold the lead's email and mobile (+91 9877458123).

1. Add the home address: **Address Type** Residential · **Status of Residence** Owned · **Address Line 1** `Plot 7` · **Line 2** `Anna Salai` · **Town/City** Chennai. **State** shows *Tamil Nadu* and **Country** *India* from the Town Master. **Current Mailing Address** is already *Yes* (first address) → **Add**. The row is tagged *Mailing*.
2. Show the rules: Address Type Residential again → **Add** → "This customer already has an address of this type". Pick **Postal**: Status of Residence disappears (it is asked for Residential and Permanent only). **Reset**.
3. Add a postal address and make it the mailing address: **Postal** · `PO Box 4410` · Town Mumbai · **Current Mailing Address** Yes → **Add**. The *Mailing* tag moves to it; only one address can be the mailing address.
4. Contacts: **Work Email** `madhuri@ntpc.co.in` · **Work Phone** `2224360100`. Type letters into **Alternate No**: only digits stay. Put a bad email (`madhuri@`) and **Save** → "Enter a valid email address"; fix it.
5. **Save** → "Address details of Madhuri Patil saved." Then **Mark Completed**: Address gets a green tick in the section menu.

**Where it shows.** **Application Summary** → Address & Contact shows *PO Box 4410, Mumbai* and the contacts. Point out: Basic Details no longer has its own Contact panel; address and contacts are kept in one place. The towns and states come from the India region pack.

## 6a. Debt and living expenses on 11282 (3 min)

From Address, click **Next** (or menu **Customer → Debt**). Madhuri Patil is an existing MFL customer (CIF 40219), so her MFL personal loan is already listed, tagged **From LMS**, status *Closed*. It does not count in the totals.

1. Click **Edit** on the LMS loan: every field is locked except **Annual Performance Review** (required for MFL's own loans). **Reset**.
2. Add a loan with another bank: **Institution** `HDFC Bank` · **Account No** `CC-1188` · **Facility Type** Credit Card · **Status** Up to date (current) · **Opening Date** any past date · **Days Past Due** `0` · **Outstanding** `128000` · **Instalment** `16000` → **Add**.
3. Show the rules: set **Opening Date** in the future → "Cannot be a future date". Add the same account again → "This account is already listed for this institution". **Reset**.
4. One open facility, with a monthly instalment of 16,000.00. Type *MFL* as the institution: Annual Performance Review becomes required. **Reset**, then **Save**.
5. **Next** → **Living Expenses**. The 32,000 insurance deduction from Employment is listed as **From Employment**. Add **Rent** · `60000` → **Add**. **Save**.
6. **Mark Completed**, then **Previous** → Debt → **Mark Completed**. Income, Employment, Identification, Address, Debt and Living Expenses are now completed. **Customer** in the section menu gets its tick once Repayment, Additional Info and References are completed too (section 6b).

**Where it shows.** **Application Summary** → Financials shows Debt Instalments 16,000.00 and Total Debt Deductions 1,28,000.00. At Credit Assessment the debt burden ratio for 36,00,000 / 24 months is now **13.2%** ((16,000 + 1,79,727) ÷ 14,80,000); the rent lowers net income but is not debt. Loan repayments are captured on Debt, not as expenses, so nothing is counted twice.

## 6b. Repayment, family, bank accounts and references on 11282 (4 min)

From Living Expenses, click **Next** → **Repayment** (one record for the whole application).

1. **Mode of Payment** → **Payroll Deduction**. The employer comes from Employment (*NTPC Limited*): Payroll MoU **Yes**, Surcharge **1.25%**, and the Payroll Deduction Instalment is the instalment plus the surcharge.
2. Pick **Vodafone Idea** as employer: the BRD alert "Payroll MoU is not available, please choose different mode of payment." Put NTPC Limited back.
3. Switch to **PDC**, enter **Number of PDCs** above the number of instalments: the BRD message "The entered PDC exceeds the total number of instalments…". Enter `12`, a start date and Cheque Leaf From `100001`: Leaf To **100012**, the end date and a 12-row cheque schedule appear, with the count still to collect. **Mark Completed** is refused until every instalment has a cheque.
4. Back to **Payroll Deduction** → **Mark Completed** → **Next** → **Additional Info**.
5. **Family Details**: add the spouse (Title, Name, Relationship *Spouse*, Date of Birth: **Age** fills in, Marital Status, Occupation, Lives With / Dependent, Nationality). Add a second spouse: "A spouse is already listed". Point out that there is no Ethnicity field: the India region pack does not ask for it.
6. **Bank Details**: Bank **State Bank of India** → the Branch list shows SBI's branches; picking one fills the **IFSC Code** (e.g. Mumbai Main Branch → `SBIN0000300`). Account `1029384756`, **Use for Disbursement** Yes → **Add**. A second disbursement account is refused. **Mark Completed** → **Next** → **References**.
7. Add one reference (Contact Type, Relationship, Name, country code + number). **Mark Completed** is refused: an individual needs 2 active references. Add a second → **Mark Completed**. **Customer** in the section menu now gets its tick.

**Other demo data.** Every seeded application has these screens filled in: **11281** payroll via Air India, three family members, two accounts; **11226** 24 of 60 post-dated cheques (36 still to collect); **11264** and **11219** direct debit from a company account (no Family Details for a company); **11249** is an Unsecured Personal Loan whose employer has no payroll MoU, so the MFL rule ("Payroll Deduction is mandatory for Unsecured Personal Loan") and the MoU alert both show.

## 6c. Collateral and follow-up on 11282 (4 min)

From References, click **Next** → **Asset Details** (one collateral list for the whole application).

1. **Coverage** checks the collateral against the minimum for the sub product (e.g. Home Loan 130 %, Motor Vehicle Finance 115 %; none for an unsecured loan) and shows a message when it is below.
2. **Collateral Type** → **Vehicle**: the form shows the vehicle fields (make, model, chassis, condition, registry number labelled **CERSAI Registration No.** by the India region pack). Pick **Real Estate**: the fields switch to title, land type (Freehold / Leasehold / Government land) and town. Condition **Used** without a valuation is refused.
3. **Search Collateral** → Type **Vehicle**, ID `CERSAI-2024-003391` → **Select**: refused, the vehicle is fully used on another loan. Search `FS1ELKA-11520` instead: the Ashok Leyland truck is linked to another loan at 40 %, so **Select** fills the form with **60 %** coverage left. Try 70 %: refused. Keep 60 % → **Add**.
4. **Mark Completed** → **Next** → **Follow Up**. Add a **Comment** (Internal): it is stored at once with the stage, date and your name, and cannot be changed. Add a task (**Call**, due in 3 days, assignee) → **Save**.
5. The floating actions button → **Comments** opens this screen from any application page.

**Other demo data.** **11281** Follow Up has an overdue call (red **Overdue**). **11226** (Motor Vehicle Finance, used Hilux) shows the warning: coverage 111.54 % is below the 115 % minimum. **11264** (company) shares a warehouse at 60 % with another loan; in Credit Assessment its **loan-to-value** comes from this collateral.

## 6d. Documents on 11282 (3 min)

From Follow Up, click **Next** → **Documentation**. The checklist lists every document each customer must give up to the current stage. It comes from the checklist rules: India identity documents (PAN, Aadhaar and so on) from the region pack, product documents from the MFL overlay, collateral documents by the Asset Details collateral types.

1. Point out the columns (Customer Type, Name, Document Group, Document Type, Is Mandatory, Expiry Applicable, Status, Verification Status) and the keyword search.
2. **Mark Completed**: refused, the message lists the mandatory documents still pending.
3. **Upload** on the PAN row: customer and document are fixed. Tick **OSV**, enter the Document Number, choose a small PDF or photo → **Save**. The row turns **Uploaded**, Verification Status **Pending Verification**. **View** shows the details and a preview; **Download** returns the file.
4. **Upload** on the bank statement row → **Defer Stage** *Verification* without remarks: refused. Add remarks → **Save**. The row shows **Deferred → Verification** (it counts as pending again once the application reaches Verification).
5. **Add New Document** → a passport with an expiry date in the past: "The document has expired." Use a future date → **Save**: it appears as an extra row.
6. Upload or defer the rest → **Mark Completed**.

**Other demo data.** **11226** has an expired driving licence and a motor insurance policy at its expiry alert date (both flagged, with a warning). **11264** has a guarantor's audited accounts deferred to Pre-Disbursement. **11281** is missing Arun's bank statement. Scan is shown as Soon; Document Verification is a later build.

## 6e. Loan Details on 11282 (4 min)

From Documentation, click **Next** → **Loan Details › Loan Parameters** (one record for the application).

1. Everything is filled in from the lead and the scheme: product, sub product, scheme and its rate, required amount (loan amount + down payment), down payment, amount financed, tenure, start, disbursement and first instalment dates.
2. Change the **Required Amount** above the scheme limit → **Calculate EMI**: refused, the message gives the scheme's range. Put it back.
3. **Frequency** → *Fortnightly*: the number of instalments doubles and the instalment drops. **Repayment Type** → *Bullet*: interest-only instalments, the principal with the last one. *Step-Up / Step-Down* and *Free Format* take their instalments from the plan screens (6e-2). Back to *Monthly* / *Equated Instalment*.
4. Add a **Variable Rate** of 6: "The effective rate must be between …" (the MFL band around the scheme rate). Use 0.5: Effective Rate and IRR follow.
5. **Repayment Schedule**: every instalment with principal, interest, balance and the cumulative columns; **Print**.
6. **Save** → **Mark Completed**. Open the Application Summary: the loan terms now come from Loan Details. Credit Assessment can still change them later.

**Other demo data.** **11201**: the customer would be 71 at maturity, above the limit of 65 (**Calculate EMI** shows it). **11249** is unsecured: "No collateral is required". **11264** is on a Flexi rate (the scheme's variable rate shows as the rate after the fixed period).

## 6e-2. Step-Up & Step-Down and Free-Format (4 min)

**Step-Up & Step-Down on 11238** (Land Loan). Open **Loan Details › Step-Up & Step-Down**.

1. Three bands are seeded: 36 instalments level, then 36 at +15 %, then 48 at another +15 %. The first band's instalment is worked out so the loan is repaid at the effective rate. The line under the note gives the scheme's limits (3 step changes, −50 % to +100 % each). The chart shows the instalments rising in steps, with the interest share shrinking.
2. Double-click **No. of Instalments** on band 2 and type 30: "The bands cover 114 instalments; the loan has 120." **Save** is refused. Try a step of 150 %: the grid refuses it.
3. **Reset Plan** (two bands, level then +10 %) → **Add Row** splits the last band. Put a large step (e.g. +100 %) on a band: a warning says an early instalment is below the interest, so the balance grows.
4. **Repayment Schedule** → **Save** → **Mark Completed**. **Next** skips Free-Format (not used by this loan) and opens **Insurance Quotation**.

**Free-Format on 11219** (Working Capital, hardware retailer). Open **Loan Details › Free-Format**.

1. Eight quarterly lines are seeded, with larger repayments after the festive season. Interest is worked out for the actual days between dates (365-day year from the India region pack). Total Principal = 48,00,000 and Balance Not Repaid = 0.
2. Change the last line's principal from 8,00,000 to 4,00,000: the difference is flagged, and Balance Not Repaid shows 4,00,000. **Put Remainder on Last Line** fixes it.
3. **Generate from Equated** replaces the lines with the 24 equated ones, to edit from there. **Save**.

**On a loan with another Repayment Type** (e.g. **11281**, Equated): the plan screen says so and offers **Use Step-Up / Step-Down** (or **Use Free Format**). On a scheme without steps (**11249**) it gives the reason instead. After switching, Loan Parameters shows a note linking to the plan, and the Summary's instalment follows it.

## 6e-3. Insurance on 11282 (4 min)

From Loan Parameters, click **Next** → **Insurance Quotation**.

1. The form starts on the application's customer, **General** cover, **Comprehensive** on the Ashok Leyland truck (the collateral from section 6c), one year, sum insured = the collateral value. Switch to **Life**: the collateral field goes and the sum insured becomes the loan amount. Back to **General**.
2. **Get Quotes**: the insurers in the India region pack (LIC, HDFC ERGO, ICICI Lombard, Bajaj Allianz) that offer that cover quote side by side, with premium, rate and the date the quote is valid until; the cheapest is marked. (Sample rate table; a live insurer connection is a later mock adapter.) The set is kept under **Quote History**.
3. **Select** on one quote → **Insurance Info** opens with a new record filled in from it. Type a **Policy Number**, set **Payment Status** to *Received* → **Add**. Expiry follows the start date and the years.
4. Show the checks: a discount above the premium, an insurance amount above the sum insured, or the same policy number at the same insurer is refused. Pick **Life** as the Insurance Type: General Insurance Type, Coverage and Collateral disappear.
5. **Coverage** lists each collateral that needs insurance: *Covered*, *Under-insured*, *Expiring* (≤ 30 days), *Expired* or *Not insured*. Double-click **Payment Status** in the grid to change it.
6. **Save** → **Mark Completed** (refused while a collateral is not insured).

**Other demo data.** **11226**: the Bajaj Allianz motor policy expires in 19 days, so Insurance Info and the Application Summary both show the expiry alert. **11201** is at Offering with an Upfront premium not received: Offering shows a warning with **Open Insurance Info**, and **Submit** is refused until the status is *Received*. **11238** (Land Loan) has life cover only (land needs no General cover) and a saved quote set.

## 6f. Charges on 11282 (3 min)

From Insurance Info, click **Next** → **Charges**.

1. The standard charges come from the Charges Master and the amount financed. Examples: Processing Fee at 1 % (minimum 10,000, maximum 2,00,000), Document and Insurance Charges by product, a Valuation Fee for secured loans, Stamp Duty for home and land loans. A warning lists the Pay Upfront charges still unpaid.
2. Double-click **Waived Amount** on Insurance Charges: refused, the charge isn't waivable. On Document Charges, try more than 25 %: refused. Waive 25 % without remarks: the charge is listed in red above the grid, and **Save** is refused until you type the **Waiver Remarks**.
3. Double-click **Mode of Payment** to move a charge between Amortize, Pay Upfront and Deduct from Disbursement; the split under the Charges Summary follows.
4. Tick the Pay Upfront charges → **Send for Payment**: they become *Requested for Pay Upfront* and can no longer be changed. **Refresh Status**: the (mock) LMS returns them *Paid*.
5. **Ad Hoc Charges**: add a *Courier Charges* of 1,400 → it joins the grid.
6. **Mark Completed**.

**Other demo data.** **11201** is at Offering with its Processing Fee unpaid: Offering shows a warning with **Open Charges**, and **Submit** is refused until the fee is paid. **11281** has a part-waived Document Charge and a paid Processing Fee.

## 6g. Policy Review on 11282 (5 min)

From Charges, click **Next** → **Policy Review → Credit Bureau Response**.

1. **Fetch from Bureau** (India pack: CIBIL, a mock adapter). The score, grade, enquiries and the facilities come back; the HDFC card from section 6a is among them. Lines can be edited or added (source *Manual*). **Save**.
2. **Next** → **Affordability (FOIR)** (the India name for Affordability). Income, living expenses and commitments are pre-filled from Income, Living Expenses and Debt. **Check Serviceability**: the limits (India sample FOIR ≤ 45 %; the MFL regulatory cap is 50 %) and the result as per the calculated FOIR (Fixed Obligation to Income Ratio) appear under the button. Change the three stress scenarios (for example income −10 %, expenses +20 %) and watch each result. **Save**.
3. **Next** → **Credit Score**. **Generate Score**: each parameter (FOIR, surplus, bureau score, arrears, years employed, age, LTV, relationship) is scored with the product's weights. The **Customer Risk Rating** tab rates customer type, geography, product and channel.
4. **Next** → **Policy Check** → **Run Policy Check**. Each rule shows its criteria, the actual value and Pass / Fail / NA. If a rule fails (for example a bureau score below 650), tick it → **Deviate** → type a reason: it becomes *Fail-Deviated* and an exception is raised.
5. **Next** → **Policy Exception**. The deviated rule is listed *Pending* with its Level of Authority. **Decide** → *Approved* with remarks (as Sara you are below the level: a warning says so, roles are shown, not enforced). You can also raise a manual exception from the rule list.

**Where it shows.** The Application Summary's **Submit** (section 7.1) runs the policy check first and is refused while a rule fails without a deviation. Credit Assessment shows a **Policy Review** panel (policy result, score, rating, affordability) and refuses **Submit** while an exception is Pending. Pre-Disbursement's **Deviations** follows the exceptions.

**Other demo data.**
- **11249** (Preliminary): the bureau returns a written-off Bajaj Finance Ltd hire purchase. Policy Check fails the knock-out rule *Written-off account*: a red banner, no Deviate, only **Decline Application** (with remarks). Submit on the Summary is refused.
- **11281** (Preliminary): with the co-applicant's income, FOIR is about 47 %: Affordability fails (the deviable rule P04). Deviate it; the Summary's Submit then asks to confirm with the open exception noted.
- **11264** (Credit Assessment, corporate): Credit Score shows the **Corporate Credit Rating Scoresheet**; Policy Exception has a Pending group-exposure exception, so Credit Assessment's **Submit** is refused until it is decided (Decline is still allowed).
- **11201** and **11226**: their exceptions are already Approved. **11238** at Pre-Disbursement shows Deviations *None*.

## 7. Take 11282 from Preliminary to Disbursed (10 min)

On the Overview, **Open Application** always goes to the screen for the current stage. The Inbox now opens an application on Basic Details; to reach the Overview from there, use the floating actions button → **Workflow**.

1. **Preliminary** (Application Summary): **Submit** → Verification. Submit runs the policy check first (section 6g); a failed rule must be deviated, a knock-out can only be declined.
2. **Verification, Maker step:** **Set all to Positive**, pick today as Visit Date → **Submit to Checker** → keep Meera Iyer (TL / Manager) → submit. It stays in Verification, now at the Checker step.
   **Verification, Checker step:** open it again. The Maker's checks are read-only, with a note of who captured them. In **Data Verification**, **Approve all** → **Approve**. It goes to John Mathew in Credit Assessment.
3. **Credit Assessment:** change the amount and tenure and watch the debt burden ratio and loan-to-value move (the loan-to-value uses the collateral from Asset Details, section 6c). Try 36,00,00,000 to show the scheme-limit check. Use 36,00,000 / 24 months → **Approve with Conditions** → type a condition and remarks → **Submit**.
4. **Offering:** the offer shows the approved terms, instalment and frequency, each charge with its mode, the charges added to the loan, the insurance premiums and the net disbursal amount. The **Customer Acceptance** panel is read-only here: the decision is recorded on the Offering menu (section 7a). Do section 7a, then come back and **Submit**. If something is missing, Submit says what: the Pay Upfront charges (**Open Charges** → tick → **Send for Payment** → **Refresh Status**), the insurance policy (**Open Insurance Info**), the down payment, or the customer and loan account. The Overview now shows a Loan Agreement No.
5. **Pre-Disbursement:** pick a bank, account `9877665544`, tick all documents (the insurance line is not a tick box: it shows whether the Insurance screen is in order). **Deviations** follows Policy Exception (*None* or *Approved*; *Pending* refuses Submit) → **Submit**.
6. **Disbursement:** enter a transaction reference, tick **Documents archived** → **Submit**.

Show the result:

- The Overview says **Loan disbursed** and shows the loan account `LN-2026-011282`: the account created on Offer Details in section 7a, now activated. The App Tracker shows who did each stage and when.
- The application has left the **Inbox**.
- **Customer 360** shows the new loan as an active facility.
- The **Dashboard** has moved: Approved +1.

### 7a. Offering menu on 11282 (4 min)

When 11282 reaches Offering, open it (floating actions → **Workflow** → **Open Application**, or the section menu) → **Offering → Offer Details**.

1. **Approved Offer** (read-only): product, sub product, Offered Amount, Final Rate of Interest, Tenure, Instalment Amount, **Total Interest** and **Total Exposure** (offered amount + interest), offer date and validity.
2. **Customer Decision**: **Accepted**, the acceptance date (not later than today) → **Save**. The note under it says what Submit at the stage will do. *Declined* and *Appeal* need comments.
3. **Payment Status**: Down Payment, Charges and Insurance, each read from its own screen with a link. While one is *Pending*, a warning lists it and **Create Customer / Account** stays disabled.
4. **Next** → **Down Payment**: the amount and who receives it come from Loan Details. Set **Received**, the receipt date and number (a down payment paid to the dealer also needs the dealer's receipt) → **Save**. With no down payment the status is *Not Applicable*.
5. **Previous** → **Offer Details**: everything is *Received* or *Not Applicable*. **Create Customer / Account** (mock core banking): the CIF (the existing one for a known customer) and the Loan Account No. `LN-2026-011282` appear, and the decision is locked. **Interfacing Status** lists the customer, loan account and LMS schedule requests with their responses.
6. **Next** → **Down Payment** → **Next** → **Loan Kit**: Offer Letter, Key Facts Statement, Loan Agreement, Repayment Schedule, Direct Debit Mandate, plus the Security / Mortgage Deed (secured) and Insurance Declaration (insured). **View Report** shows the document filled from the application, with **Print**. **Send to Customer** e-mails it (mock) and records the date and address. **Mark Completed** needs the offer letter and the agreement sent.

**Appeal.** On an application at Offering, choose **Appeal** with a comment on Offer Details: the stage button becomes **Send for Appeal**, and Submit returns the application to Credit Assessment with the reason. The App Tracker shows it as a return.

**Other demo data.** **11201** (Offering, accepted): down payment received, but the processing fee and the Upfront premium are not paid, so Create Customer / Account is disabled. **11238** and **11226** (later stages) already have their loan accounts. Before Offering (e.g. **11281**) Offer Details is read-only with a note.

## 8. Exceptions (3 min)

- **Checker rejects a form:** Inbox → **11257** (opens Basic Details) → floating actions → **Workflow** → Open Application. It waits at the Verification **Checker** step (Kavya Raj handed it to Meera Iyer). In Data Verification set **Basic Details** to **Reject**: Approve asks for remarks, then refuses while a form is rejected. **Send Back** with remarks: it returns to Kavya Raj at the Maker step, and the remarks show at the top.
- **Return:** on 11257 at the Maker step → **Return** → Preliminary, with a reason. The Overview shows the reason, and the tracker marks Verification as Return.
- **Decline:** **11264** (Coromandel Logistics Pvt Ltd, debt burden ratio about 40%; menu **Customer → Debt** shows an ICICI Bank overdraft of 5,00,00,000 that is 62 days in arrears) → Credit Assessment → decision **Decline**, remarks → **Decline Application**.

## 9. Customer views (2 min)

Overview of **11201** (Amjad Ali):

- **Group Exposure:** the guarantor Hassan Ali has his own loans (one overdue) plus a 1,80,00,000 guarantee.
- **Link Analysis:** the guarantor at the same address. On **11257**, the applicant links to LMS customer CIF 31824 by PAN, mobile and email.
- **Loan Agreement No.:** agreement terms and security, printable.

## 10. Reports (4 min)

Menu → **Reports → All Reports**: ready-to-use MIS reports grouped by area; Scheduled Reports, Custom Report Builder and Regulatory Reports are marked **Soon**.

- **Daily Pipeline** (Run): today's open leads and applications by stage. The sample exception rule "more than 5 days in stage" is already applied: flagged rows are tinted red; click the **Exceptions** chip to see only those.
- Change **Period** to Monthly, then Quarterly → **Generate**. Try **Ad hoc** with a From / To range.
- **Disbursement Summary** → Yearly: monthly bars by product. Export the table as **Text** or **XML**, and the chart as an **Image** (icon next to the chart title).
- **Exception rules:** Clear, then Add Rule → Disbursed Amount · between · 40,00,000 and 1,20,00,000 → **Apply Rules**; save it as "Mid-size loans". It is listed under Saved Rule Sets for next time.
- **TAT by Stage:** average hours against each stage's TAT; **Beyond TAT** chip.
- **Audit Trail:** filter User = John Mathew → his approvals and declines, with old / new values and IP address.
- Leads you created or converted earlier in the demo are counted too (e.g. Daily Pipeline, Lead Conversion).

## 11. Finish (1 min)

User menu → **Preferences**: switch the colour theme (Ledger Green / Indigo Modern), Dark mode, font size; language **AR** shows the right-to-left layout.

## If someone asks

- **"Is this connected to real systems?"** No. Data is sample data held in the browser; LMS, Core and the workflow engine are shown with realistic sample records.
- **"Who can work a stage?"** Allocation is shown (e.g. "allocated to John Mathew"), but the prototype lets anyone complete it.
- **"What about Security, Workflow …?"** Entries marked **Soon** are planned screens that are not in this prototype.
- **"Where do the report figures come from?"** About 320 sample leads and applications over the last 12 months, plus the leads created in the demo. The final report list and the client's prescribed formats are open questions (OQ-30, OQ-31); SSRS as the engine is OQ-32.
- **"Are incomes monthly? Why is a pension not on Employment?"** Amounts are monthly (OQ-44). Unemployed, Retired, Student and Homemaker hide the employer fields (OQ-43), so their income goes on the Income screen. Employment and Income edit the same income list (OQ-45). Deductions are optional (OQ-46). All four are open questions for MFL in `docs/gaps.md`.
- **"Why doesn't a PAN have an expiry date? Can a customer have two passports?"** PAN, Aadhaar, Voter ID and company registrations (CIN, GSTIN) do not expire (OQ-50). One record per ID type per customer: a renewed ID updates its record (OQ-48). "Expiring soon" means 30 days or less (OQ-47). The Driving Licence is required from the primary applicant only (OQ-51). All open questions for MFL in `docs/gaps.md`.
- **"Does Mark Completed stop me submitting?"** Not yet. Completion is tracked per section (per customer on Income, Employment and Identification), but Submit does not check it (OQ-53). Changing a completed section keeps it completed until you Reopen it (OQ-52).
- **"Can a customer have two business addresses, or two mailing addresses?"** One address per type (OQ-54) and exactly one mailing address (OQ-55). Status of Residence is asked for Residential and Permanent addresses only (OQ-56). Phone numbers allow up to 10 digits (OQ-57).
- **"Why isn't rent in the debt burden ratio? Which debt total counts?"** The ratio counts loan instalments only (existing + new); living expenses lower the disposable income instead (OQ-60). Both the total outstanding and the total monthly instalments of open facilities are shown; the ratio uses the instalments (OQ-58). Loan repayments go on Debt only, so nothing is counted twice (OQ-59). Living expense lines are optional (OQ-61).
- **Assumptions to confirm** (stage fields, debt burden ratio and loan-to-value, score and grade bands, TATs, offer validity): see the open questions (OQ-xx) in `docs/gaps.md` §7.

**If something goes wrong:** user menu → Reset demo data, then start the section again.
