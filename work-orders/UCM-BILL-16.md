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
