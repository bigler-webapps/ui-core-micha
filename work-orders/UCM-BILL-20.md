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

## Completion
