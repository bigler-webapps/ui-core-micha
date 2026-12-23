# UCM-BILL-20 — Offer prices are minor units; model names in the price list

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: the subscription page states the price a person really pays. Today it shows every offer one hundred times too high: the operator sees "CHF 1,000.00 / month" on Maana staging for a subscription that is set up at CHF 10.00.
- Cause (read in code and in the served state, 2026-12-23): the central catalogue delivers `prices` as integers in minor units (`{"chf": 1000}` is CHF 10.00) and the core passes them on unchanged. The page treats the figure as major units. The test data of this package uses major units (`chf: 9`), so the tests confirm the error.
- Expected outcome:
  - **Offers and purchase dialog.** Every price of a catalogue entry (personal, team, package) in every currency reads as its minor-unit amount divided by one hundred, with two decimals: 1000 is CHF 10.00, 850 is CHF 8.50. The paid price on the subscription card and the USD figures of the usage meter stay as they are; both are already right.
  - **Test and preview data** of the package use minor units like the real service, so that the same mistake fails a test.
  - **Model names.** In the token price list a model id without a label of the app reads as a product name: `claude-opus-5-5` as "Claude Opus 5.5", `claude-sonnet-5-5` as "Claude Sonnet 5.5", `gpt-6.1-terra` as "GPT 6.1 Terra". A label the app passes still wins.
  - **Release** as the next free patch version of ucm (UCM-CHAT-37 publishes 5.7.0 first), with a changelog entry that names the unit of `prices`.
  - **Adoption in Maana** on `develop`: the ucm pin moves from 5.1.0 to this release and Maana's synthetic catalogue uses minor units. Maana's own landing page and setup already divide by one hundred and stay as they are.
- Existing capabilities: `formatMoney` (major units) and the paid price of `SubscriptionCard`, which already divides `amount_minor`; Maana's `formatPublishedPrice`.
- Amendment 2026-12-23 (operator, see Gate record): this order lands without a new version; its changelog entry stands under "Unreleased". One common patch version for UCM-CHAT-38 and UCM-BILL-20 and the Maana pin follow after both have landed. This replaces "Release as the next free patch version" above.

## Scope + non-goals
- In scope: the outcomes above and their tests, in `ui-core-micha` and, for the adoption, `maana`.
- Explicit non-goals / do-not-touch: the data the core or BCO delivers; removed or renamed exports; the new account and administration pages of ucm 5.2.0 to 5.6.0 in Maana (MAANA-UX-14); the texts of the page; other apps' pins (jg-ferien does not use this page).
- Carried: none

## Tier · precondition / gate
- Tier: 3 (prices shown before a purchase).
- Effort: 3/10.
- Precondition: none.
- Package: one Orchestrator session implements UCM-CHAT-38 and UCM-BILL-20, one after the other, and raises Maana's pin once at the end.

## Risks
- **Another app passes major units.** Such an app would show a price one hundred times too low. Checked 2026-12-23: Maana and jg-ferien are on this major version and only Maana renders the page; the core documents and tests amounts in minor units.
- **The pin of Maana crosses 5.2.0 to 5.6.0.** The changelog calls these releases opt-in. The gate in Maana covers it.

## Required evidence
- UCM-BILL-20-T1: offers and the purchase dialog show minor-unit prices divided by one hundred, in CHF, USD and EUR, with a price that has cents; the paid price of a purchase is unchanged; an entry without a price in the chosen currency is still not offered.
- UCM-BILL-20-T2: the three model ids above read as named, and a label of the app wins.
- Maana: its scoped gate for a dependency change is green with the new pin and the minor-unit test data.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Price of an entry: `src/billing/billingState.js:40` (`priceOf`); used in `src/billing/subscription/OffersSection.jsx:58`-`:59` and `src/billing/subscription/PurchaseDialog.jsx:41`
- Money format: `src/billing/format.js:7` (`formatMoney`, major units); also used by `SubscriptionCard.jsx:32` (divides already) and `UsageSection.jsx:22` (USD, major units)
- Model names: `src/billing/subscription/TokenPricesSection.jsx:8` (`prettified`)
- Test and preview data: `tests/billingTestKit.jsx:18`, `dev/billingEntries.jsx:36`, `tests/billingPurchaseDialogUnmount.test.jsx:15`
- Tests: `tests/billingState.test.js`, `tests/billingSubscriptionPage.test.jsx`, `tests/billingSubscriptionStates.test.jsx`
- Docs and release: `README.md:134`, `CHANGELOG.md`, `package.json`
- Served contract: `django-core-micha/src/django_core_micha/billing/views.py:45`
- Maana: `frontend/package.json:9`, `backend/maana_billing/synthetic_ai_config.py:41`-`:54`, `backend/maana_billing/e2e_ai_config.json:27`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-20 --repo ui-core-micha`. Order: ucm first, publish, then Maana.

UCM-CHAT-37 is planned in the same repo: if its Orchestrator runs, agree the version number and the changelog with it.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently. The Maana adoption is a pin and test data (Tier 1).

## Verification

`tests.py --wo UCM-BILL-20 --select` once after the last fix; acceptance through `acceptance.py`. In Maana the gate for a dependency change.

## Register + commit

Register through `wo.py`; land on ucm `main`, confirm the version on npm, then land the pin on Maana `develop` and confirm the staging deploy. Never touch `maana/work-orders/MAANA-TRN-7.md` (foreign). No promotion. Report to the BCO Expertenchat, which checks the shown price on Maana staging afterwards.

## Gate record

Gate #1 approved by the operator 2026-12-23 (coordination chat "Koordination Umsetzung Aufträge": the operator pasted the table of DCM-CHAT-49, UCM-CHAT-38, UCM-BILL-20 and DCM-PRIV-16 with their start order and asked to coordinate the implementation)

Operator 2026-12-23: «releases erst nach Ende der Reihe» and «Sobald alle offenen UCM-Aufträge abgeschlossen sind» — this order lands on `main` without publishing and stays `in-review`; the common version and the Maana pin follow once UCM-CHAT-38 and UCM-BILL-20 have both landed, as the relaying session reads the second quote (source: chat «Core Expert», relayed to the Orchestrator by that session).

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-20-T1 | T | pass | 2026-12-23 10:32 | .claude/scratch/acceptance-UCM-BILL-20 @1e9f3c8+25363e35; scope frontend, 4 tests, batched x2; shared batch wall 6.95s; reported test time 5.49s; files/classes: tests/billingPriceDisplay.test.jsx 0.79s, tests/billingState.test.js 0.02s, tests/billingSubscriptionPage.test.jsx 2.99s, tests/billingSubscriptionStates.test.jsx 1.70s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-20-T2 | T | pass | 2026-12-23 10:32 | .claude/scratch/acceptance-UCM-BILL-20 @1e9f3c8+25363e35; scope frontend, 2 tests, batched x2; shared batch wall 6.95s; reported test time 5.49s; files/classes: tests/billingPriceDisplay.test.jsx 0.79s, tests/billingState.test.js 0.02s, tests/billingSubscriptionPage.test.jsx 2.99s, tests/billingSubscriptionStates.test.jsx 1.70s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 22 green 22 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-20/frontend.json)
- Acceptance: 2 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-20.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high, claude/haiku · lenses: requirements, engineering, tests, sec_review, ui_review · 34 raised · 6 accepted · worst accepted: nit (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-20-r1/collected.json, .claude/scratch/review-UCM-BILL-20-r2/collected.json)
- Findings not accepted: 1cd59eb6 unknown by_design; ddbb24c2 unknown out_of_scope; 78408d44 unknown by_design; ce550278 unknown duplicate; 81932f4b unknown incorrect; 1e78d090 unknown incorrect; d7a36b1a unknown already_handled; 39b1bfa5 unknown other; b97192eb unknown by_design; 3537881d unknown other; d026fa63 unknown incorrect; 03b70fa2 unknown by_design; 9126d8e3 nit duplicate; 72257f3c nit duplicate; 56f5e032 unknown by_design; 3d51adcd unknown duplicate; 539552eb unknown already_handled; 06c763d2 nit by_design; 0873ef64 nit by_design; 82005605 nit by_design; 7a56a32f nit duplicate; ecf76cee defect already_handled; 448fc01e defect incorrect; af01d1ee defect incorrect; 8ed37fbb nit other; 47ad6c64 nit incorrect; a13c0d39 unknown by_design; dd48072f nit duplicate [the three defects not accepted are about tests: `billingState.test.js` already asserts the division through the kit fixtures, the other fixtures were green in minor units, and the prop names are right. The rest: the contract of integer minor units in CHF, USD and EUR and lower-case model ids are intended, or duplicates and style points]
- Carried: opened 1ed7695c, 32b740f4; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high, claude/haiku
- Part B: accurate
- Lessons learned: test data for a figure from another core should carry that core's unit; fixtures in major units had confirmed the error.
<!-- closeout:end -->

- Authors: implementation claude sonnet (Claude API route; the Codex account had no credits); the fix of three small review findings by the Orchestrator. The writer had no shell, so hook coverage in it is unverified.
- `UCM-BILL-20.acceptance.json`: `tests/billingPriceDisplay.test.jsx` added to the T1 and T2 selections (strengthening).
- Landed without a new version (Gate record). Not browser-verified; the shown price is checked on Maana staging after the common release.
- Release (2026-12-23): 5.7.1 published with both changelog entries (commit b773bc7, publish run 51299676103, `npm view` shows 5.7.1). The release commit changes only the version field and the changelog heading (self-check).
- Maana adoption (2026-12-23, self-check): pin 5.1.0 to 5.7.1 and the synthetic catalogue in minor units (8cab19c), merged with MAANA-DEPS-1 as bdeaf13. CI on the merged state green (run 51307170021). Staging serves bdeaf13, healthz ok, start page 200. The shown price on Maana staging is not yet checked (BCO Expertenchat).