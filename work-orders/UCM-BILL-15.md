# UCM-BILL-15 — Subscription page, team components and group column on the simplified billing contract; legacy billing UI removed; joint ucm major

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: ui-core-micha ships the shared billing UI of the simplified billing design: one subscription page, the team management of the payer, the team and invitation sections, the paying-source display for an app's projects and the group column in the user list. The legacy billing UI goes. This WO is the last of the ucm series and sets the joint ucm major.
- Expected outcome:
  - **Subscription page** (`SubscriptionPage`), as drawn in the prototype pages `abo` (SUB rows):
    - for `user`: Guthaben with the token balance and the Monatsdeckel meter in USD; Testphase (available, active until a date with remaining tokens, already used); Angebote with the monthly personal and team subscriptions and the token packages, each with its price in the chosen currency; the currency selector CHF, USD, EUR;
    - Abonnieren and Kaufen open a confirmation dialog and start the checkout of that product in the chosen currency; Abonnieren is disabled while a subscription is active or scheduled for cancellation;
    - the subscription card with Abo kündigen (one confirmation), Gekündigt per with Kündigung zurücknehmen, Beendet, Erstattet and the line Rückerstattung über Stripe/Link; the user never leaves the app to cancel;
    - for `privileged` and `operator`: Nutzung with the USD consumption against the cap, no tokens, no offers, no trial and no token chip;
    - an app without offers shows Nutzung and Keine Angebote verfügbar;
    - Tokenpreise from the price card (display only) and the legal footer.
  - **Team** (TEAM and INV rows): the payer's Team-Verwaltung (`TeamManagement`) with the pool, members against `max_members`, invitation by typed e-mail without suggestions, autocomplete or user lookup, Zurückziehen and Entfernen in one click, and the project bindings in one click; the Team section of a member with Team verlassen; the invitation of the invited person with Annehmen and Ablehnen.
  - **Paying source** for an app's projects: a badge and an Abrechnung section the app places in its project list and project screen, reading `team/sources/`, with Ans Team binden and Vom Team lösen for the payer. When the team pool cannot cover a call the member pays with own tokens and the section says so (DCM-BILL-29).
  - **Group column** (USR rows): `UserListComponent` shows superusers a Gruppe column with a selector `User` / `Privilegiert`; superusers read `Operator` without a selector; it saves at once; other readers see no column. An exported group select and hook serve apps with their own user list (hram, jg-ferien).
  - **States:** loading, empty and the per-action error states with retry as drawn.
  - **Translations** for the new texts in de, en, fr and sw; the removed keys go.
  - **Dev harness** entries render the subscription page, the team management, the invitation and the user list with synthetic data in the maana theme.
  - **Removed** (Replaces / removes list of the prototype): `PlanPicker`, `SubscriptionSection`, `WithdrawalSection`, `WithdrawalDialog`, `FreeAccessSwitch`, `BillingAccessCell`, `useBillingUsersColumn`, `ContractSummary`, `CancellationDialog`, `DeclarationForm`, `DeclarationConfirm`, `TeamBillingSection`, `TeamCheckout`, `TeamSubscription`, `TeamSubscriptionView`, `TokenOriginTable`, `publishedOffers`, the AccountPage props `billingUsers` and `billingOperator`, the Free access tile line of `OperatorOverview`, their kit sx entries and translation keys.
  - **Kept** (Deliberately keeps list): `TokenBalanceBadge`, `TokenCostPreview`, `AccessEndedBanner`, `CheckoutStatus`, `OperatorOverview` without the free-access line, the user list's search, sorting, role, login and delete columns and pagination.
  - **API client** (`billing/api.js`, `useBilling`) on the core's app API: `me/`, `checkout/`, `trial/`, `purchases/<id>/cancel|resume/`, `team/...`, `groups/` (DCM-BILL-27, -28, -29).
- Existing capabilities: `src/billing/` (api client, `useBilling`, `CheckoutStatus`, the token badge and cost preview), `UserListComponent` (`extraColumns`), `AccountPage` tabs, the dev harness `dev/entries.jsx`, `billingTranslations`.

## Scope + non-goals
- In scope: everything under Expected outcome, the major version bump, `CHANGELOG.md` with the removed exports and the new contract.
- Decided (operator decisions 2026-12-21): products are only monthly personal and team subscriptions and token packages; the trial is free, without card, once per account; withdrawal and refunds go through Stripe/Link; cancellation is in the app; prices per currency CHF, USD, EUR; member removal and invitation withdrawal need no confirmation; a member can leave; the Gruppe column replaces the access column; the expiry of single grants is no longer shown; group names User, Privilegiert, Operator.
- Explicit non-goals / do-not-touch: any backend; any consuming app (each app's adoption WO); an app's project pages beyond the exported source badge and Abrechnung section; the chat components (UCM-CHAT-36); theme tokens.
- Carried: none

## Tier · precondition / gate
- Tier: 3 (shared core breaking removals released as a new major; billing; superuser-only group control).
- Effort: 7/10.
- Precondition: the app API of DCM-BILL-27, -28 and -29 is on django-core-micha `main`; UCM-CHAT-36 has landed on ui-core-micha `main`.
- Release gate: the major version this WO sets needs the operator's explicit approval naming the version.

## Mandatory prototype acceptance criteria
Prototype: `maana/work-orders/assets/app-prototype.html@bf2c469`, pages `?page=abo`, `?page=team`, `?page=benutzer`; checklist `?page=coverage`.
- Visual and UX parity with the pinned prototype at 375 and 1280 px; token deltas: none (drawn from the theme).
- Adopted IDs, binding: SUB-V1 to SUB-V29, TEAM-V1 to TEAM-V8, INV-V1, INV-V2, USR-V1 to USR-V3, with SUB-T1 to SUB-T7, TEAM-T1 to TEAM-T4, INV-T1, USR-T1 and USR-T2.
- Where each is proven: the T rows here as component tests with a mocked API client. The error-state rows SUB-V7, SUB-V19, SUB-V23, SUB-V26, SUB-V28, SUB-V29, TEAM-V5 to TEAM-V8, INV-V2 and USR-V3 need an injected server failure, which the running app cannot produce: they are proven here by UCM-BILL-15-T1 and the harness side-by-side. Every other V row is verified in Maana's running app by MAANA-AI-23.

## Risks
- **A consumer still imports a removed export.** Maana is the only consumer of the removed billing exports (checked 2026-12-21 across all app frontends); the other apps adopt the major without billing UI changes besides the group column.
- **Group control visible to a non-superuser.** The column renders only for a superuser reader; the core refuses the write anyway (403).

## Required evidence
- SUB-T1 to SUB-T7, TEAM-T1 to TEAM-T4, INV-T1, USR-T1, USR-T2: component tests with a mocked API client, one per row, each asserting the row's behaviour.
- UCM-BILL-15-T1: each error-state row named above renders its message and keeps its retry control when the mocked request fails, and the retry succeeds.
- UCM-BILL-15-T2: the package entry and export tests list the new exports and no removed one; the translation aggregate has the new keys in de, en, fr and sw and no removed key.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Billing UI: `src/billing/` (all files), exports `src/index.js:76`-`:94`, translations `src/i18n/billingTranslations.ts`
- Account page props: `src/pages/AccountPage.jsx:39`-`:40`, `:81`-`:130`, `:430`
- User list: `src/components/UserListComponent.jsx:55`-`:57`, `:190`, `:311`-`:391`
- Kit sx entries: `src/theme/kitSxRegistry.js`
- Dev harness: `dev/entries.jsx:8`-`:13`, `dev/fixtures.js`, `dev/mockTransport.jsx`
- Core contract: `django-core-micha/work-orders/DCM-BILL-27.md` (groups), `DCM-BILL-28.md` (App API), `DCM-BILL-29.md` (App API, paying source)
- Prototype: `maana/work-orders/assets/app-prototype.html@bf2c469`
- Version and changelog: `package.json:3`, `CHANGELOG.md`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-15 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently.

## Verification

Run `tests.py --repo ui-core-micha --scope frontend --wo UCM-BILL-15` once after the last fix, and the rendered two-width side-by-side of the harness entries against the pinned prototype pages.

## Register + commit

Register through `wo.py`; land on ucm `main`. The version bump to the major lands only after the operator approved that version.

## Gate record

## Completion
