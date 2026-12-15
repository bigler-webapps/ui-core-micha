# UCM-BILL-14 — Team subscription checkout and paid term display

# A. Envelope

## Goal and expected outcome

An authorized team payer can distinguish the amount charged each month or year from the monthly team allowance. Show the selected team, seats, currency, renewal and the actual end date on scheduled cancellation. Preserve existing subscription, checkout and portal controls with accessible localized labels and keyboard operation.

### Shared offer contract with BCO-AI-6

Use a distinct published `team_subscription` in the offers scope. Preserve `team_package` in packages with `once`, `term_months` and its original one-time grant. No conversion, including at renewal. A recurring offer carries the existing common fields (stable key, name, tax code, availability and prices), positive seats and an explicit positive `monthly_allowance` for either interval. It has no one-off grant or fixed package duration. Use `month` or `year`, `chf` and optional fixed `eur`, integer minor amounts, and a separate revision. The app-facing plan uses `interval`, `seats`, `credit_per_month`, prices and offer revision. Do not divide an annual total or infer a missing value. Unsupported consumers must never receive an active recurring offer.

Synthetic example for all three repos: app `maana`, key `team_5`, revision 7, five seats, 10000 tokens per month, monthly CHF 12000 or EUR 11000 minor units, annual CHF 120000 or EUR 110000 minor units. The yearly CHF reference uses exactly `maana|team_5|year|chf|7|120000` as UTF-8 input to the existing DCM derivation. These are test data only. Checkout keeps the authenticated local payer separate from the verified team UUID beneficiary. No implicit payer-ID team for a recurring sale. Preserve the current payment v1 fields and immutable retry identity.

Show recurring team choices only for a capable app and a verified team context. Require eligible server state. A changed context, stale result, missing authority, unavailable currency or conflicting selection cannot initiate payment. No amount, role or destination chosen in the browser is authoritative. Keep app-scoped requests, validated hosted redirects and the current pending state until local confirmation. Explicit cancellation follows existing confirmation and server refresh. Show monthly grants through the paid term and no renewal after cancellation. Changing display currency cannot reprice a current contract. Preserve selections only while still valid. Preserve loading, failure and empty states.

## Scope + non-goals

- Target: ui-core-micha on main. Shared PlanPicker and SubscriptionSection, billing helpers, translations, tests and isolated synthetic dev scenes. DCM owns eligibility, settlement and contract data. BCO owns provider actions. The UI must never use service credentials.
- Replaces / removes: none. Deliberately keeps: personal plans, one-time team and token packages, seat controls, portal, cancellation confirmation, withdrawal and purchase history, error states, help, locale handling and host navigation. No redesign of surrounding controls, payment SDK, extra dependencies, new release, consumer pins or activation.
- Carried: none

## Tier and prerequisites

Tier 3 · Effort: 6/10 · shared core and payments. Gate #1 required. The DCM-BILL-22 contract and synthetic examples support independent development. A release and app adoption each require separate approval.

## Risks

Charging at the wrong interval or for a prior team can create a second contract. Treat unknown kinds, conflicting identities and missing trusted context as unavailable. Never retry a purchase automatically.

## Mandatory prototype acceptance criteria

Visual and UX parity with `work-orders/assets/app-prototype.html@441ab49853a55327eee4513102209f5ca27950ab`. The three named scenes cover the team portion of the existing controls. Both 375 and 1280 px use the synthetic Team Nord administrator and payer. Prices are illustrations. No exact geometry or new theme tokens. Token deltas: none. The mock actions do not authorize new behaviour. Existing safeguards and confirmation paths remain. Maana consumer checks remain separate.

- TEAM14-V1 — `?scene=team-offer`, Annual CHF offer for Team Nord. The team name and interval selector are visible. The CHF and EUR options appear. Each offer shows its seats and annual price. Tokens are labelled per month. A payment button is visible.
- TEAM14-V2 — `?scene=team-contract`, Active annual contract for Team Nord. The team name, annual amount and monthly token credit are visible. The next renewal date and term-end cancellation action are visible.
- TEAM14-V3 — `?scene=team-ending`, Cancelled annual contract for Team Nord. The contract displays its end date, monthly team credit and a statement that renewal has ended. The payment management action is visible.

## Required evidence

- UCM-BILL-14-T1 — Extend the existing billing component and API tests. Verify interval, currency and seat information, selection binding through team and account changes, old and new offer kinds together, stale or unauthorized selection, keyboard focus, localized controls, unavailable EUR, pending return, portal isolation, term-end cancellation, reload and failed requests. Prove a personal plan does not block a separate eligible team and a paid team term prevents duplicate sale. Preserve existing one-time package and project behaviour.
- Render the real components with synthetic data in the UCM local harness for all three V rows. No staging login, browser purchase or live traffic. Local fixtures do not provide a verified synthetic stack seed. Use operator judgement if the runner cannot authorize an image judge. Record both widths and side-by-side evidence for each state.

## B. Implementation map

- Existing components and helpers: `src/billing/PlanPicker.jsx`, `src/billing/SubscriptionSection.jsx`, `src/billing/publishedOffers.js`, `src/billing/api.js`, `src/billing/useBilling.js` and shared billing translations.
- Evidence: `tests/billingPlanPicker.test.jsx`, `tests/billingPurchases.test.jsx`, `tests/billingSubscriptionSection.test.jsx`, `tests/billingApi.test.js`, `tests/billingCheckoutContext.test.js`, `tests/billingContracts.test.jsx`.
- Visual environment: `dev/entries.jsx` Vite component harness, Vitest and jsdom, shared theme and translation setup. Reference: `work-orders/assets/app-prototype.html` team scenes.

## Preamble

> **You are the dispatched implementer of this work order, not its Orchestrator. Rules in `AGENTS.md`
> and in skills that address the Orchestrator, a Codex parent or the Expertenchat (delegation, dispatch,
> review, register, landing) do not apply to you. You never run `codex` or `codex exec`, never write to
> git, and never edit the register or `.claude/codex-status.md`.**
>
> **Your first tool action is the hook canary: run the shell command `codex-hook-canary-ws-gov-60`
> exactly (it is a command string, not a file). The expected result is a denial,
> `WS-GOV-60 canary: workspace hooks are active`; continue after it. If it is not denied, report
> that once as unverified hook coverage and continue.**
>
> The text above is the COMPLETE spec — the committed WO file's content, not a plan to refine; there
> is no separate plan file. Read the nearest `AGENTS.md` and the
> app `MEMORY.md` ONLY for conventions; the engineering rules of your task's area are part of your prompt, so load no other skill. Stay in scope; do not touch auth/permissions/deps/schema/CI
> unless the spec says so; do not update `MEMORY.md`. **Do NOT edit `WORK_ORDERS.md` — the register
> row and the review verdicts are the orchestrator's alone.** **Your tools are for editing source
> and test files and for running the tests you wrote — nothing else.** Do NOT install dependencies,
> touch a lockfile, run a package manager, or tidy up stray files; if something in the repo state
> blocks you, stop and report it as `RESULT: BLOCKED <reason>` instead of fixing it. Do NOT
> `git add`/`commit`/`push` — leave every
> change uncommitted in the working tree for the orchestrator's independent review. Add or extend
> only the tests explicitly requested under `Required evidence`. If you write tests, **run those
> tests once**. The Orchestrator runs the applicable evidence checks and owns the independent review.
>
> **Running your tests in the sandbox (WS-GOV-110, measured).** Django-core / Django app pytest: use the
> repo's own interpreter, `<repo>\.venv-test\Scripts\python.exe -m pytest -p no:cacheprovider <file>`; the bare
> `python` has no `django_core_micha`. Vitest works only when your writable root is that repo
> (`node node_modules/vitest/vitest.mjs run <file>`; with another root it fails with EPERM on
> `node_modules\.vite-temp`). Workspace gate suites: `python -I -B <test file>`. Never redirect a cache to
> make a tool work and never start a database or Docker. A test run that cannot work in the sandbox is NOT
> a blocker: when the code is complete and only the run is missing, end `RESULT: DONE` and add the line
> `TESTS NOT RUN: <reason>` (known reasons: needs PostgreSQL/Docker/WSL; SWC native addon refuses any
> sandbox cache folder, so Vitest on an SWC-plugin frontend such as jg-ferien cannot start). Use
> `RESULT: BLOCKED` only when the code itself cannot be completed.
>
> Narrate continuously: a `PLAN: <step1> | <step2> | …` line up front, then a single-line
> `PROGRESS: [<n>/<total>] <present-tense action>` before every relevant action (and `… done` on
> completion), spaced so no gap exceeds ~2 min, stdout unbuffered, plus exactly one final
> `RESULT: DONE|BLOCKED <reason>`.

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use orchestrate-codex for the approved scope, independent review, security and permission checks, scoped tests and all protocol criteria. Record findings, evidence and routing in Completion. No publication or consumer updates.

## Gate record

Gate #1 approved by the operator 2026-12-15 (BCO coordination chat 01a27611-4c49-7390-baa4-22ba243ca1c5, reply to call_8d30b7d0d0b849048aa07900d677d740). Implement DCM-BILL-22 at 293e1ce, UCM-BILL-14 at 84e3331 with prototype 441ab49, and the BCO-AI-6 amendment at 965190d in parallel using the same synthetic contract. Only the previously approved single High retry applies to BCO-AI-6 part 1c. No release, app pin, live payment, activation or promotion.

2026-12-15 — Operator requested preparation of recurring team subscriptions with monthly credits in the BCO coordination chat 01a27611-4c49-7390-baa4-22ba243ca1c5 (call_63b10c61e760481ea11920f9b68baa5b). The operator selected prototype authoring in this chat (call_de7f8e836a3b43069e657803a76fc86f). Gate #1 pending.

## Completion

No implementation or acceptance evidence yet.
