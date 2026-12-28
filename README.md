# Tallyward

**Every hour accounted for.** A local-first financial review tool for independent English homecare agencies — Phase 1 prototype, synthetic data only.

Tallyward takes the CSV exports an agency already has (funding orders, visits, invoice lines, payments), checks the care it delivered against what it invoiced and what it was paid, and shows the money questions that need a person to look at them. Everything runs in the browser: no API keys, no cloud account, no database, no network calls, and nothing leaves the machine after `npm install`.

> Tallyward never deploys anything, sends correspondence, or connects to live care systems. Every name, person reference, rate and amount in the built-in datasets is fictional. The rules are demo rules, not real contract terms.

---

## Quick start

**Requirements:** Node.js **22.12 or newer** (or 24 LTS). Vite itself accepts Node 20.19+, but the test runner (Vitest 5) needs 22.12+.

### Windows (PowerShell or Command Prompt)

```powershell
cd path\to\tallyward
npm install
npm run dev
```

Open the address printed in the terminal (normally <http://localhost:5173>). Stop with `Ctrl+C`.

### Linux / macOS

```bash
cd /path/to/tallyward
npm install
npm run dev
```

Open the printed address (normally <http://localhost:5173>). Stop with `Ctrl+C`.

### Static build without the dev server

```bash
npm run build          # type-checks, then writes dist/
npm run preview        # serves dist/ locally (Vite's preview server)
# or any static file server, e.g.
npx serve dist
```

**Tallyward needs a local HTTP server.** The production build is plain static files (`dist/index.html`, `dist/assets/*`, `dist/fonts/*`), but it loads JavaScript modules and fonts over HTTP. Double-clicking `dist/index.html` (`file://`) will not work in most browsers. `npm run dev` and `npm run preview` are the simplest options; `npx serve dist` is only needed if you want a separate static server (it downloads `serve` on first use).

### Phone access on your own network (optional)

`npm run dev -- --host` prints a "Network" address. Opening it on a phone works only when the phone and computer are on the same network and the computer's firewall allows the port. This path was not tested in this workspace — see [Verification](#verification-what-was-actually-run).

---

## What is in the app

Five primary destinations only. Unfinished features are not shown.

| Destination | What it is for |
| --- | --- |
| **Overview** | The amount requiring review for the selected period, broken into three categories, then the flow **Commissioned → Delivered → Invoiced → Received**. Bar heights follow the amounts, so only the first three stages and the received total are drawn to scale. Amber chips mark unresolved differences (underbilling and overdue balances); coral chips mark overbilling exposure. Focus or hover a stage for the exact arithmetic, and click or press Enter to open the matching issues. A "Table equivalent of the flow" sits underneath, with a legend and the reconciliation check. Unused authorised hours are never drawn as a loss. |
| **Discrepancies** | Every issue in the period: search, filter by category, sort by value, age or reference, export to CSV. Opening a row shows the investigation drawer. |
| **Funding** | Orders that have ended without a replacement (funding gaps) and orders expiring within 7, 8–14, 15–30 and 31–60 days. One reminder per order; recording a renewal request updates it rather than creating another. |
| **Recoveries** | Confirmed recoveries (separate from the review total), cash dated within the period that is not new recovery, and every recorded settlement with its evidence reference. |
| **Import** | Download sample CSVs, load a synthetic dataset into the workspace, or import your own CSV files through column mapping, preview and validation. Also lists which engine checks could and could not run. |

A toolbar holds the **period selector**, **commissioner filter**, a **demo-data badge** and **Reset demo**. The investigation drawer opens on the right on desktop and full-screen on phones.

### The investigation drawer

Every issue carries: its value (or "Unknown value"), facts, a plain-language summary, the **exact calculation** (working and result on every line), the **source rows**, the **rule version used** (id, version, source, effective dates, approval state), the uncertainty, and a recommended administrative action. From there a reviewer can:

- set a **status** (in review, confirmed, evidence prepared, submitted, awaiting response, disputed, closed without recovery, or dismissed with a reason);
- **record a settlement** — amount, date received and a required evidence reference;
- record a **renewal request** (expiry issues only) with a follow-up date;
- edit the **request for clarification**, save it with the issue, and download a CSV breakdown;
- **prepare a printable evidence report** — an on-screen sheet with a three-converging-lines mark, then Print → *Save as PDF*. Only the sheet is printed.

Nothing is ever sent. The draft text states what the records show and does not assert a legal obligation.

### Keyboard and accessibility

- Skip link, visible focus outlines, logical headings, labelled controls and 40px minimum control height.
- The drawer is a labelled modal dialog: focus moves into it on open, Tab is kept inside it, Escape closes it, and focus returns to the control that opened it.
- Flow stages and branches are keyboard-operable (`Tab`, then `Enter` or `Space`); the focused stage's detail is announced through a polite live region.
- Every colour is paired with text (amber/coral chips and dots always carry a label). Amber and coral used as text on light surfaces use darker derived inks (`#7A4E10`, `#8E332C`) so contrast meets WCAG 2.2 AA; the palette tokens themselves are unchanged.
- Transitions run 180–280 ms and are reduced to near-zero under `prefers-reduced-motion`.
- Phone widths (tested at 390 × 844): compact menu in a slide-in sidebar with a scrim, stacked tiles, the ledger becomes stacked cards, and the drawer is full-screen. The flow diagram keeps a minimum width and scrolls sideways inside its panel rather than shrinking text into illegibility.

---

## Worked acceptance fixture

The Import page has a button **"Load acceptance fixture + £6 receipt"**, and the same numbers are asserted in the calculation tests. The fixture is one authorised week for person `P-AC01` at **£24.00/hour** with a 40-hour weekly limit, complete exports, and both the billing cutoff and due date passed. Payments are treated as received and the review date is **27 December 2026**.

| Visit | Day (Nov 2026) | Delivered | Supported | Billed | What it shows |
| --- | --- | --- | --- | --- | --- |
| V01 | Mon 16th | 60 min | £24.00 | £24.00 | Matched |
| V02 | Tue 17th | 45 min | £18.00 | — | On no invoice → potential underbilling **£18.00** |
| V03 | Wed 18th | 60 min | £24.00 | £22.00 | Billed short → rate variance **£2.00** |
| V04 | Thu 19th | 60 min | £24.00 | £24.00 | Matched at invoice level; the invoice is only partly paid |
| V05 | Fri 20th | 30 min | £12.00 | £15.00 | Billed above supported delivery → overbilling exposure **£3.00** |
| V06 | Wed 18th | 60 min | excluded | — | No funding order (`P-AC02`) → excluded from authorised money totals, shown with **unknown value** |
| | **Authorised week** | **4 h 15 min** | **£102.00** | **£85.00** | |

| Invoice | Billed | Paid | Outstanding | Treatment |
| --- | --- | --- | --- | --- |
| INV-ACC-01 (V01) | £24.00 | £24.00 | — | Fully paid |
| INV-ACC-03 (V03) | £22.00 | £22.00 | — | Fully paid |
| INV-ACC-04 (V04) | £24.00 | £14.00 | **£10.00** | Overdue unpaid balance, counted once at invoice level |
| INV-ACC-05 (V05) | £15.00 | £15.00 | — | Fully paid |

**Expected results**

| Measure | Value |
| --- | --- |
| Supported (authorised care delivered, at agreed rates) | **£102.00** |
| Billed | **£85.00** |
| Received | **£75.00** |
| Potential underbilling (V02 £18.00 + V03 £2.00) | **£20.00** |
| Overdue unpaid balances (INV-ACC-04) | **£10.00** |
| Overbilling exposure (V05) | **£3.00** |
| Amount requiring review (£20 + £10 + £3) | **£33.00** |
| Reconciliation | £102 − £20 + £3 = **£85** ✓ |

Other fixture checks:

- The £10 unpaid balance is counted **once**, under overdue balances. It is not added again to underbilling even though V04 sits on the same invoice.
- **V06** is excluded from authorised totals because it has no order; it appears as an issue with no reliable value rather than being guessed.
- Adding the **£6 receipt** (`PAY-ACC-06`, 8 December 2026, against INV-ACC-04) leaves **£4.00** outstanding. Re-importing the same payments file reports 5 unchanged rows and the balance is **still £4.00**. In that state the flow reads: delivered £102.00, invoiced £85.00, received £81.00, underbilling £20.00, overdue £4.00, overbilling £3.00, requiring review **£27.00**.
- A 60-minute visit with no order is excluded; nothing is valued without a covering order.

---

## Demo dataset

The built-in demo (fictional **Willowbridge Homecare**, south London) covers **June–November 2026**: 85 service references, 40 carers, three commissioner configurations and roughly 4,400 visits. It loads instantly from code and needs no files.

| Commissioner | Agreed rate | Default weekly limit | Payment terms | Billing cutoff |
| --- | --- | --- | --- | --- |
| Croyford (CRY) | £24.80/h | 900 min | 14 days | 5 days after month end |
| Suthend (SUT) | £23.60/h | 720 min | 14 days | 7 days after month end |
| Mersham (MER) | £25.20/h | 600 min | 21 days | 5 days after month end |

Visit rates and weekly limits come from the funding order covering each visit date. Seeded situations include: visits delivered but never invoiced; invoices billed 10% short; a line billed 25% above the agreed rate; a visit billed twice; invoices 60% paid and never paid; orders that ended without a replacement; visits with no order; overlapping orders; a week above its authorised limit; a double-up visit; a duplicated visit row; cancelled and missed visits; and orders ending at 7, 14, 30 and 60 days from the review date. The demo date is **today in Europe/London**, so the "end of September" and "end of December" dates used by seeded orders move with the real calendar.

The demo runs on **fictional rules** (`DEMO-RATE-2026`, `DEMO-WEEK-2026`, `DEMO-CUTOFF-2026` and related rule ids in `src/domain/rules.ts`), each labelled *"Demo only — synthetic rule, not approved for live use"*. They are not any real commissioner's contract terms.

---

## Money rules as implemented

- **Integer pence everywhere.** No floating-point arithmetic in totals. Supported charge per visit = hourly rate × delivered minutes ÷ 60, rounded to the nearest penny, half up, using integer maths.
- **Only delivered minutes count**, for visits with status `completed` and a covering order. Cancelled, missed and scheduled visits never enter the calculation and produce no issues by themselves. A completed visit with no delivered minutes, or with a carer count other than one, is flagged as "unsupported" (unknown value, excluded from authorised totals) rather than guessed or valued.
- **Overbilling exposure** is the amount by which an invoice line exceeds the supported charge for that visit. It is exposure to confirm or correct, not a liability.
- **Potential underbilling** is the sum of supported charges not on any invoice and shortfalls on invoice lines, for visits past the billing cutoff. Visits inside the cutoff window (month end + the commissioner's cutoff days) are not flagged as unbilled yet.
- **Billing cutoff and due date gating.** An unbilled visit is only raised once the review date is past its cutoff. An invoice is only "unpaid past due" once the review date is past the invoice's due date and recorded payments are below the invoice total. A missing payments export reports "not run"; it is never treated as non-payment.
- **Unpaid balances are invoice-level and allocated to no visit.** They are counted once, in overdue balances, and are excluded from the reconciliation so they are never double-counted with underbilling. Payments are never allocated across invoices; each payment counts only against the invoice it names.
- **Reconciliation**: supported − underbilling + overbilling = billed for authorised visits. The Overview shows a warning instead of hiding a mismatch.
- **Weekly limit.** Delivered minutes against the covering order's limit for the Monday–Sunday week. An excess raises a review issue but is not valued automatically; supported totals keep showing visits at the agreed rate until the excess is resolved.
- **Order coverage.** A visit needs exactly one order in force on its date. No order → excluded from authorised totals with a missing-order issue. More than one → conflict issue, excluded until resolved. Order ended with no replacement → expired-order issue, excluded from supported totals. An order is not flagged for expiry if another order for the same person and commissioner covers its end or starts within 60 days of it.
- **Duplicates.** A second row with the same visit ID is reported as a duplicate visit and excluded from delivery totals; a visit on more than one invoice line is duplicate invoice lines with the extra lines treated as overbilling exposure. Nothing is silently deduplicated.
- **Expiry buckets.** 7, 14, 30 or 60 days ahead, or "ended — no renewal on file" when delivery sits in a gap. One issue per order.
- **Recoveries.** Underbilling settled by cash received after the period month end counts as a new recovery. Cash dated on or before month end is "cash received earlier" (status updates, confirmed recoveries do not). Payments against overdue invoices count as confirmed recoveries. A settlement needs an amount, a date and an evidence reference, cannot exceed the open balance, and sets the issue to *Partially recovered* or *Recovered* from the total settled. Recording a settlement never edits the imported files.

---

## Import rules

- **Phase 1 imports CSV only.** Up to four files at a time, 8 MB each. Files are read in the browser with `File.text()` and saved to this browser's `localStorage`. Nothing is uploaded.
- **Four tables**, identified by their headings (with friendly aliases): `orders.csv`, `visits.csv`, `invoices.csv` (one row per invoice line), `payments.csv`. Exact columns are listed on the Import page and in `src/domain/fixtures.ts` (`TABLE_COLUMNS`).
- **Headers looking like sensitive personal or financial data** — NHS or national insurance numbers, dates of birth, diagnoses or medical fields, addresses, postcodes, phone, email, bank details, card numbers, passwords and similar — cause the file to be **rejected before any row is read** in demo mode. IDs are never expected to be real person identifiers.
- **Mapping and preview.** Every target column must be mapped before import. A preview shows the first five rows as they will be read. IDs stay text, so leading zeros survive.
- **Row-level validation blocks the whole file.** Problems include impossible dates, dates out of order, duplicate IDs, non-integer or zero amounts, unknown visit statuses, missing ID fields, completed visits without delivered minutes, and unknown rule IDs. Errors are listed with CSV row numbers (the first data row is row 2), column, problem and value. Nothing from an invalid file is imported.
- **Reference checks run against what is already in the workspace.** An invoice line must point to an imported visit for the same person and commissioner; a payment must point to an imported invoice; commissioners must be CRY, SUT or MER. If the referenced file has not been imported yet, the check is reported as not run rather than as passed.
- **Formulas are never evaluated.** Cells beginning with `=`, `+` or `@` in ID fields are rejected on import; exports prefix cells beginning with `=`, `+`, `-`, `@`, tab or carriage return with an apostrophe so spreadsheets treat them as text.
- **Idempotent re-import.** Rows are matched by ID (`order_id`; `visit_id`; `invoice_id` + `line_id`; `payment_id`). Identical rows are reported unchanged, a changed row with the same ID updates in place, and new rows are added. Import history keeps the latest 30 entries with a short fingerprint of each file.

Sample CSVs are not stored as static files: the Import page generates **"Download demo CSVs"**, **"Download acceptance fixture CSVs"** and **"Download extra £6 receipt"** from the same fixtures the tests use, so samples and tests cannot drift apart.

---

## Where your data lives, and resetting

- Workspace state is saved in this browser under the `localStorage` key `tallyward.v1`: imported rows, issue statuses, settlements, renewal requests, saved request text, decision history, period and commissioner selection.
- **Reset demo** clears that state and returns to the built-in demo dataset. It does not touch any file you downloaded.
- If the browser blocks or fills storage, a banner says so and changes last until the tab closes.
- Clearing site data for the page, using a different browser, or a private window starts from empty. There is no account and no sync.

---

## Tests

```bash
npm test             # Vitest: calculation, CSV and store tests
npm run typecheck    # tsc --noEmit
npm run test:e2e     # Playwright (needs browsers installed first; see below)
```

The unit suite has **81 tests in three files**:

| File | Tests | Covers |
| --- | --- | --- |
| `src/domain/engine.test.ts` | 35 | Worked acceptance fixture totals, reconciliation, per-visit classification, invoice-level unpaid balances, V06 exclusion, the £6 receipt leaving £4, duplicate visit rows and duplicate invoice lines, cutoff and due-date gating, missing files reported as "not run", rounding, DST-safe UK dates, conflicting orders, weekly limits, unsupported double-ups, demo determinism, expiry buckets and one-reminder-per-order |
| `src/domain/csv.test.ts` | 26 | CSV parsing (quotes, escaped quotes, CRLF, BOM, blank lines, leading zeros), header normalisation, sensitive and duplicate headings, table detection and alias mapping, row validation for all four tables, formula rejection, formula-safe export, round-trip of the acceptance sheets |
| `src/lib/store.test.ts` | 20 | Idempotent import and in-place updates, import log cap, fingerprints, the acceptance fixture through the real import path, re-import leaving £4, settlement classification and partial/full recovery, evidence requirements, renewal history, editable request text |

**Result of the last run in this workspace:** `tsc --noEmit` clean; **81 passed, 0 failed** (Vitest 5.1.2, Node 24.24.0); `npm run build` succeeds (343 kB JavaScript / 102 kB gzipped, 30 kB CSS / 7 kB gzipped, plus bundled fonts).

### End-to-end tests

`playwright.config.ts` and `tests/e2e/tallyward.spec.ts` script six tests in Chromium covering the flows that were also checked by hand: overview totals, the flow diagram, legend and table equivalent; a branch opened from the keyboard; the acceptance fixture loaded through Import (£27.00 requiring review, £102 / £85 / £81 flow); a partial settlement with an evidence reference and the effect on Recoveries; the printable report sheet; the drawer's Tab trap, Escape close and focus return; Funding and Import pages; Reset demo; and the phone layout at 390 × 844 (menu, card ledger, full-screen drawer).

**They were not executed in this workspace** because Playwright browsers are not installed here. What was checked: both files type-check under `tsc --strict`, and `npx playwright test --list` collects all six tests. To run them on your machine (this downloads a Chromium build):

```bash
npx playwright install chromium
npm run test:e2e
```

The config starts `npm run dev -- --host 127.0.0.1 --port 5173` automatically and reuses a server already running on port 5173. The tests that assert exact fixture figures expect the machine's date to be after 30 November 2026 (the fixture's due date).

---

## Verification: what was actually run

Checked in a headless Chromium preview (1365 × 860) and at phone size (390 × 844), with no console or page errors:

- Overview: review total £651.49 for November 2026 demo data, three category tiles, flow stages (Commissioned £39,319.80, Delivered £29,609.70, Invoiced £29,565.27, Received £29,114.87) with branches (−£81.46 underbilling, +£37.03 overbilling, −£533.00 overdue), legend, detail line and table equivalent; the focus detail text updates on hover or focus in source (pointer and keyboard focus both call the same handler).
- Branch click → Discrepancies filtered to overbilling (2 issues); a row opens the drawer.
- Underbilling tile → 9 issues → first issue → recorded £6.00 with evidence reference → status "Partially recovered" → "Prepare printable report" showed the evidence sheet with the updated status.
- Funding, Recoveries and Import pages render; "Load acceptance fixture + £6 receipt" loaded the workspace and the Overview showed £27.00 requiring review, Delivered £102.00, Invoiced £85.00, Received £81.00 and the "imported CSVs" badge.
- Phone (390 × 844): no horizontal page overflow; the menu button opens the sidebar, the Discrepancies ledger shows as cards, and the drawer opens full-screen with readable calculations.
- Drawer keyboard handling: pressing Enter on a focused ledger row opened the drawer; Tab and then Shift+Tab kept focus inside the drawer; Escape closed it and the visible focus ring returned to the row button that opened it. The section headings, legend labels, tile notes and reconciliation wording asserted in the end-to-end spec were read from the rendered preview, but the spec itself was not run here.

**Not exercised in the browser here** (so not claimed as verified end to end):

- Choosing files from the file picker (the preview browser cannot upload files). File parsing, mapping, validation and import are covered by unit tests; the "Load acceptance fixture" path exercises import, dataset conversion and recalculation without a picker.
- File downloads (sample CSVs, ledger export, CSV breakdown) and the browser's Print / Save-as-PDF dialog. `window.print()` and print CSS are present in source; the printed page itself was not inspected.
- Drag-and-drop is not offered; files are added with the file input.
- Safari, Firefox, Edge, physical phones and screen-reader announcements. The phone checks used Chromium at a 390px viewport, not a real device on your network.
- The Playwright suite in `tests/e2e` (not run here).

---

## Architecture notes

```
src/
  main.tsx                 React entry
  App.tsx                  All views: shell, Overview, Ledger, Funding, Recoveries, Drawer + report, Import
  styles.css               Design tokens, layout, components, responsive and print CSS
  domain/
    money.ts               Integer-pence maths, GBP formatting, parse helpers
    dates.ts               ISO dates, Europe/London parts, UK formatting, week and month helpers
    rules.ts               Versioned demo rules, commissioner configs, statuses and labels
    types.ts               Shared types (Dataset, Issue, IssueState, EngineResult, …)
    engine.ts              Pure calculation engine: runEngine, periodOptionsFor
    fixtures.ts            Acceptance fixture, extra receipt, demo dataset generator, column order
    csv.ts                 CSV parse, header detection and mapping, row validation, safe export
    engine.test.ts, csv.test.ts
  lib/
    store.ts               localStorage persistence, idempotent import, settlements, recovery summary, request text
    store.test.ts
```

- **Pure engine, thin UI.** `runEngine({ dataset, period, commissionerId, asOf })` has no I/O and no React. It returns visit rows, issues, expiry issues, totals, flow branches, reconciliation, and the list of checks with their run status. The UI only renders that result and records decisions.
- **Decisions never rewrite the numbers.** Statuses, settlements, renewals and saved text live beside the imported rows, keyed by issue id. The review total, flow and reconciliation are recomputed from the data alone; confirmed recoveries are tracked separately in the store.
- **Imported sheets are stored as canonical string rows**, converted to typed records only when the engine runs. Invoices keep their natural key `invoice_id` + `line_id`.
- **No runtime dependencies beyond React.** The flow diagram is hand-built SVG; CSV parsing, validation, formatting and state persistence are small local modules. No chart, table, CSV, schema or date library. Fonts (Instrument Serif, Manrope, IBM Plex Mono — all SIL Open Font License 1.1) are bundled under `public/fonts/`.
- **Hosting.** `wrangler.jsonc` only declares static assets from `./dist`; there is no Worker script, no database binding and no server-side code. Any static host will do.
- **Build note.** `npm run build` runs `tsc --noEmit` first, then `vite build --base=./`.

---

## Known limitations (Phase 1)

- **CSV only.** No Excel workbooks, PDFs, system exports or API connections. Real care systems are not connected, by design.
- **Rules are demo rules.** Rates, weekly limits, payment terms, cutoffs and thresholds come from `src/domain/rules.ts` and are fictional. Real contracts would need their own versioned rules and evidence before any figure could be relied on.
- **No sending and no legal claims.** Clarification text is an editable draft saved locally; Tallyward does not email, post or transmit it, and it does not decide whether a payment is legally due. Every value is labelled as a review amount, a potential underbilling, or exposure to confirm.
- **Reference checks only see what has been imported.** Invoice lines are checked against imported visits, and payments against imported invoices. Importing the four files in any order works, but a file imported first cannot be checked until its companion is present; the Import page says which checks did not run.
- **Import file limits.** Four files per selection, 8 MB per file, CSV only. A row with an error blocks its whole file (fix and re-add). The error list on screen shows the first 60 rows.
- **Sensitive headings are rejected by name pattern**, not by content inspection. Columns with innocent names that contain sensitive values will pass the check — export only the columns listed on the Import page.
- **Single-browser storage.** State lives in one browser profile's `localStorage` (roughly 5 MB, which comfortably holds the demo and acceptance data but not years of large exports). There is no multi-user access, no audit trail beyond the local decision history, and no backup. Clearing site data loses decisions; imported CSVs can simply be re-imported.
- **Income tax, VAT, payroll, carers' pay and employment status are out of scope.** Tallyward reconciles funding to cash; it is not an accounting ledger.
- **Acceptance fixture is reached through Import.** There is no toolbar switch for the fixture; use "Load acceptance fixture + £6 receipt" (or the three download buttons) on the Import page. The stored state has a `base: 'acceptance'` value that the UI does not set directly.
- **Weekly-limit excess, order conflicts, missing and expired orders are flagged, not valued.** They appear in totals as zero-valued or "unknown value" issues until someone resolves them with the commissioner.
- **Deleted rows are not detected.** Re-importing a corrected file adds and updates rows by ID but never removes rows that disappeared from the export. "Reset demo" starts over.
- **Phone navigation.** On narrow screens the sidebar is off-canvas; data tables other than the ledger scroll sideways inside their panel, and the flow diagram has a minimum width with its own horizontal scroll.
- **Browser support.** Built and checked in current Chromium only. Other current evergreen browsers are expected to work (the app targets ES2022 and uses standard CSS grid, flexbox and custom properties) but were not tested here.
- **Print output** depends on the browser's print dialog settings; use A4, default margins and "Background graphics" if you want the rules and tints. The printed page was not inspected in this workspace.

---

## Licence and fonts

Project code is provided for the Phase 1 prototype as found in this repository. Bundled fonts are Instrument Serif, Manrope and IBM Plex Mono, each under the SIL Open Font License 1.1.
