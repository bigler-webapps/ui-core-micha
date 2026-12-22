# UCM-BILL-16 — Paid price, refund date, invitation end date, pool expiry, speech prices and team name in the billing UI

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: the billing pages of UCM-BILL-15 show the details of the prototype that the core did not deliver before DCM-BILL-33, and the payer can name the team.
- Expected outcome (every new field is optional: without it the line is absent and the page stays as it is today):
  - **Subscription card.** The line Preis reads the paid price per month, for example `CHF 9.00 / Monat`, from the purchase row (`currency`, `amount_minor` in hundredths), never from the current catalogue price (SUB-V5, SUB-V13). A refunded subscription reads Erstattet am with `refunded_at` (SUB-V10).
  - **Received invitation.** The section shows the end date of the inviting team's period (`invitations[].period_end`): Team <name> · bis <date>. When the catalogue in `me/` holds exactly one team product, its name stands before the date: Team <name> · <product> bis <date> (INV-V1).
  - **Team pool.** Below the balance stands davon <n> Token verfallen am <date> with the whole pool balance and `team.period_end`; the line is absent for an empty pool (TEAM-V11, TEAM-V12, SUB-T10). The renewal or cancellation line of the pool card stays.
  - **Speech prices.** Tokenpreise also lists each route of `price_card_audio` with its price for 30 minutes in tokens, for example `60 Token` (SUB-V20). The labels come from the same app-supplied map as the other prices.
  - **Team name.** On the team page the payer renames the team in place: Umbenennen next to the heading opens the field Teamname with the current own name, Speichern and Abbrechen. An empty field returns to the product name. An invalid name (400 `invalid_name`, or more than 80 characters) shows a field error; any other failure shows the error notice and keeps the entry; after saving the new name is shown without a page reload.
  - **Focus.** After a successful cancel, accept, decline, remove or rename the keyboard focus moves to a sensible element of the page and is not lost.
  - New texts in the locales of `billingTranslations.ts`; the dev harness fixtures carry the new fields.
- Existing capabilities: `format.js` (`formatMoney`, `formatDate`, `formatCount`), `billingState.js`, the client `createBillingApi`, `BillingCard`/`BillingLine`/`BillingNotice`, the expiry line of `BalanceSection`.

## Scope + non-goals
- In scope: the outcomes above with their tests, `CHANGELOG.md` and the README lines of the changed components.
- Decided (operator decisions 2026-12-22): the missing details are added before ucm 5.0.0; the payer can give the team a name of its own.
- Explicit non-goals / do-not-touch: any backend; the checkout and its price; a price per assistant request (the prototype's "ab 3 Token" stays the price per million tokens as built); the version bump; theme tokens.
- Left out although carried for a file in scope: 234f33a7 and 54c48685 (UCM-BILL-15).
- Carried: 4ca6c5f6 (UCM-BILL-15)

## Tier · precondition / gate
- Tier: 2 (display of delivered values and one text field; no payment, price or entitlement decision).
- Effort: 4/10.
- Precondition: UCM-BILL-15 has landed on `main`. The contract is Part A of `django-core-micha/work-orders/DCM-BILL-33.md`; its code may land later.

## Mandatory prototype acceptance criteria
Prototype: `maana/work-orders/assets/app-prototype.html@0f5823f`, pages `?page=abo` and `?page=team`; checklist `?page=coverage`.
- Visual and UX parity with the pinned prototype at 375 and 1280 px; token deltas: none (drawn from the theme). The rename control is not drawn there; it follows the invitation form of the same page.
- Adopted IDs, binding: SUB-V5, SUB-V10, SUB-V13, SUB-V20, SUB-T10, TEAM-V1, TEAM-V11, TEAM-V12, INV-V1. They are proven here by component tests and the harness side-by-side; in the running app MAANA-AI-23 verifies them.

## Risks
- **Wrong amount.** `amount_minor` is in hundredths, catalogue prices are in major units.
- **Old core.** Against a core without the new fields the pages render as today, without an empty line or `Invalid Date`.

## Required evidence
- UCM-BILL-16-T1: subscription card and speech prices: paid price differs from the catalogue price, refund date, both without the fields; speech route priced for 30 minutes.
- UCM-BILL-16-T2: invitation date with none, one and two team products in the catalogue, and without the date.
- UCM-BILL-16-T3: team page: pool expiry with and without balance; rename, return to the product name, field error, failure with retry; focus after remove and rename.
- UCM-BILL-16-T4: focus after cancel, accept and decline on the subscription page.
- UCM-BILL-16-T5: every new text exists in all locales.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Subscription card and prices: `src/billing/subscription/SubscriptionCard.jsx`, `TokenPricesSection.jsx`, `BalanceSection.jsx` (expiry line), selectors `src/billing/billingState.js` (`subscriptionOf`, `expiringOf`, `priceCardRows`)
- Invitation: `src/billing/InvitationSection.jsx`, used by `src/billing/SubscriptionPage.jsx`
- Team page: `src/billing/TeamManagement.jsx`
- Client and codes: `src/billing/api.js`, `src/billing/wire.js` (`billingApiUrls`), `src/billing/errors.js`
- Texts: `src/i18n/billingTranslations.ts`
- Dev harness: `dev/billingEntries.jsx`, `dev/fixtures.js`
- Core contract, read only: `django-core-micha/work-orders/DCM-BILL-33.md` (Part A)
- Tests: `tests/billingSubscriptionStates.test.jsx`, `billingSubscriptionPage.test.jsx`, `billingTeamManagement.test.jsx`, `billingTeamMember.test.jsx`, `billingState.test.js`, `billingApiContract.test.js`, `billingTranslationKeys.test.js`, fixtures `billingTestKit.jsx`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-16 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 2: general lenses and `ui_review`, concurrently. The review also covers 4eba184 (pool card addition of UCM-BILL-15, landed with a self-check only).

## Verification

`tests.py --wo UCM-BILL-16 --select` once after the last fix; acceptance through `acceptance.py`; the rendered two-width side-by-side of the harness entries against the pinned prototype pages.

## Register + commit

Register through `wo.py`; land on ucm `main`. No version bump in this WO: ucm 5.0.0 is approved by the operator, but it is published only on the BCO Expertenchat's signal.

## Gate record

Gate #1 approved by the operator 2026-12-22 (BCO Expertenchat, answer "Freigeben, starten (Empfohlen)" to the handover question for UCM-BILL-16; start after the acceptance of UCM-BILL-15)

## Completion

- Implementer: claude/sonnet (implementation and the round 1 fix pass); Orchestrator edits: `PURCHASE_STATUSES.CANCEL_SCHEDULED` in `TeamManagement.jsx` and two test titles, all before round 2.
- Review: two rounds, base `4eba184~1`, so both cover the landed pool card addition of UCM-BILL-15; no blocker. Lenses on claude/haiku.
- Side-by-side (harness against the prototype at `maana@0f5823f`): team page, invitation and paid subscription card compared; refunded card, empty pool and rename form checked in the harness; 375 and 1280 px sampled across these views, not every view at both widths. Differences: at 375 px a long speech price label puts its value on the next line (shared `BillingLine` behaviour); the prototype's pool card order (plan in the header, renewal below the balance) is that of the landed UCM-BILL-15 card. SUB-V5, SUB-V10, SUB-V13, SUB-V20, SUB-T10, TEAM-V1, TEAM-V11, TEAM-V12 and INV-V1 are covered by the component tests; MAANA-AI-23 verifies them in the running app.
- 4ca6c5f6 (UCM-BILL-15) resolved: after cancel, accept, decline, remove and rename the focus moves to a heading, and the cancel dialog waits for the reload.


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-16-T1 | T | pass | 2026-12-22 08:58 | .claude/scratch/acceptance-UCM-BILL-16 @0933d52+24baa732; scope frontend, 2 tests, batched x5; shared batch wall 8.27s; reported test time 10.71s; files/classes: tests/billingApiContract.test.js 0.01s, tests/billingState.test.js 0.03s, tests/billingSubscriptionPage.test.jsx 4.40s, tests/billingSubscriptionStates.test.jsx 2.30s, tests/billingTeamManagement.test.jsx 3.00s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.02s, tests/billingTranslations.test.js 0.02s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-16-T2 | T | pass | 2026-12-22 08:58 | .claude/scratch/acceptance-UCM-BILL-16 @0933d52+24baa732; scope frontend, 2 tests, batched x5; shared batch wall 8.27s; reported test time 10.71s; files/classes: tests/billingApiContract.test.js 0.01s, tests/billingState.test.js 0.03s, tests/billingSubscriptionPage.test.jsx 4.40s, tests/billingSubscriptionStates.test.jsx 2.30s, tests/billingTeamManagement.test.jsx 3.00s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.02s, tests/billingTranslations.test.js 0.02s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-16-T3 | T | pass | 2026-12-22 08:58 | .claude/scratch/acceptance-UCM-BILL-16 @0933d52+24baa732; scope frontend, 2 tests, batched x5; shared batch wall 8.27s; reported test time 10.71s; files/classes: tests/billingApiContract.test.js 0.01s, tests/billingState.test.js 0.03s, tests/billingSubscriptionPage.test.jsx 4.40s, tests/billingSubscriptionStates.test.jsx 2.30s, tests/billingTeamManagement.test.jsx 3.00s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.02s, tests/billingTranslations.test.js 0.02s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-16-T4 | T | pass | 2026-12-22 08:58 | .claude/scratch/acceptance-UCM-BILL-16 @0933d52+24baa732; scope frontend, 1 tests, batched x5; shared batch wall 8.27s; reported test time 10.71s; files/classes: tests/billingApiContract.test.js 0.01s, tests/billingState.test.js 0.03s, tests/billingSubscriptionPage.test.jsx 4.40s, tests/billingSubscriptionStates.test.jsx 2.30s, tests/billingTeamManagement.test.jsx 3.00s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.02s, tests/billingTranslations.test.js 0.02s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-16-T5 | T | pass | 2026-12-22 08:58 | .claude/scratch/acceptance-UCM-BILL-16 @0933d52+24baa732; scope frontend, 2 tests, batched x5; shared batch wall 8.27s; reported test time 10.71s; files/classes: tests/billingApiContract.test.js 0.01s, tests/billingState.test.js 0.03s, tests/billingSubscriptionPage.test.jsx 4.40s, tests/billingSubscriptionStates.test.jsx 2.30s, tests/billingTeamManagement.test.jsx 3.00s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.02s, tests/billingTranslations.test.js 0.02s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 9 green 9 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-16/frontend.json)
- Acceptance: 5 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-16.md, acceptance block)
- Review: claude/haiku · lenses: requirements, engineering, tests, ui_review · 51 raised · 12 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-16-r1/collected.json, .claude/scratch/review-UCM-BILL-16-r2/collected.json)
- Findings not accepted: 6f9287a6 defect incorrect; edc25dce defect out_of_scope; 5d91ffd3 defect by_design; ca1e6987 defect incorrect; e798d16d defect by_design; 8395e720 nit incorrect; 9546be7b defect incorrect; 7e335309 nit out_of_scope; 0352348b nit incorrect; 3d37858d defect by_design; f24e8093 defect by_design; 48a77674 defect incorrect; 9cc8108c defect incorrect; 365bdcd0 nit incorrect; 7316eb9e nit by_design; 44ec09de defect incorrect; fc9a6b68 defect incorrect; ac7b80a6 nit other; c962392a nit incorrect; 06e249ca defect incorrect; a0f78ea3 defect incorrect; eaee329d nit other; 229ab5b5 nit other; 5759bc70 nit other; d5ad669c defect out_of_scope; 667edb95 defect out_of_scope; edcf8b91 defect incorrect; 789fed5a defect incorrect; a03976eb defect incorrect; 3ccea7bb defect by_design; d41ff37e defect incorrect; c8c91945 defect incorrect; 91c2c4f1 defect incorrect; e32219d4 nit other; 5ced3406 nit other; dabb96f8 unknown incorrect; a9afdf22 unknown incorrect; d7a7ffaf unknown by_design; 64ec8697 unknown other Reasons: the translation keys named as missing already exist in all locales; `formatMoney` returns nothing without a currency; `run` already takes `onFailure`; MUI is v7, so `slotProps` applies; the product-name rule and the pool card lines are the approved Part A or the landed UCM-BILL-15 addition.
- Carried: opened a4618314, 146fc395, b7a5d780, 1939b6cf; resolved 4ca6c5f6 (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: claude/haiku
- Part B: accurate
- Lessons learned: a review that includes an already landed commit (`--base`) reports that commit's lines as additions beyond this Part A; the review-quality ledger could not parse the `tests` lens of round 2 and the `ui_review` lens of round 1, so the counts above leave them out.
<!-- closeout:end -->