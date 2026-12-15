# UCM-BILL-14 — Team subscription checkout and paid term display

## A. Envelope

2026-12-15 — Operator refinement for TEAM14-V2 and TEAM14-V3. Restore grouped, labeled contract rows for seats, payment, monthly credit and a single renewal or access-end instant. Use subtle dividers, responsive spacing and a clear hierarchy. Preserve cancellation and credit explanations without repeating the instant. In the contract, cancellation dialog and confirmation show a localized short zone such as MEZ or MESZ, otherwise a compact unambiguous offset. Show seconds only when relevant. Use the actual instant and viewer zone. Preserve actions, legacy plans, prices and interfaces. Renew all six views. Visual acceptance remains separate.

2026-12-15 — Point 3 clarifies TEAM14-V2 and TEAM14-V3. Display renewal, access end and the cancellation notice with localized date, precise time and unambiguous time zone using the actual contract instant. Never subtract a day. This supersedes the prototype examples for time display only. Test day boundaries and daylight saving transitions and renew all six captures. No changes to interfaces or prices.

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

### Operator decisions (2026-12-15)

2026-12-15 operator exception: the current UCM Orchestrator implements the remaining integration, views, synthetic harness and tests directly as author. No additional initial implementer. All review and acceptance gates remain.

2026-12-15 operator decision (WS-GOV-94): retain the display draft and authorize one High implementation dispatch for API integration against DCM-BILL-22's Recurring team API. No implementation retry on BLOCKED. Show the selected annual offer with renewal and token expiry, and make term-end cancellation explicit.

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

2026-12-15 — Operator approved the grouped contract display and short local zone, direct implementation by the existing Orchestrator as author and a further independent full review including UI and security (BCO coordination 01a27611-4c49-7390-baa4-22ba243ca1c5, call_78918de98aa34d55bf201ffba8b22df9).

2026-12-15 — Operator approved point 3, direct implementation by the existing Orchestrator as author and a new independent review round including UI and security (BCO coordination 01a27611-4c49-7390-baa4-22ba243ca1c5, direct reply accepting the other three recommendations in the numbered overview, points 1, 3 and 4). TEAM14-V2 and TEAM14-V3 use the exact contractual instant. Visual operator acceptance remains separate.

2026-12-15 — WS-GOV-94, BCO coordination 01a27611-4c49-7390-baa4-22ba243ca1c5, Operator reply (call_bb8d2eb3a34c4333af08aaf2a820c8b7) explicitly authorized direct implementation by the existing Orchestrator after the High blockage. Author is Codex/gpt-6.3-astra. Independent UI, general and security review required.

2026-12-15 — BCO coordination 01a27611-4c49-7390-baa4-22ba243ca1c5, Operator reply (call_0db8f83aae1a46e5bfd11af10df9aaa7) approved retaining the display and one High API implementation dispatch. The first medium worker returned BLOCKED without edits because API fields were unspecified. The Orchestrator prematurely started a separate medium display worker before receiving this exception. It returned DONE. The subsequent operator decision retains its work. No further implementation retry if blocked.

Gate #1 approved by the operator 2026-12-15 (BCO coordination chat 01a27611-4c49-7390-baa4-22ba243ca1c5, reply to call_8d30b7d0d0b849048aa07900d677d740). Implement DCM-BILL-22 at 293e1ce, UCM-BILL-14 at 84e3331 with prototype 441ab49, and the BCO-AI-6 amendment at 965190d in parallel using the same synthetic contract. Only the previously approved single High retry applies to BCO-AI-6 part 1c. No release, app pin, live payment, activation or promotion.

2026-12-15 — Operator requested preparation of recurring team subscriptions with monthly credits in the BCO coordination chat 01a27611-4c49-7390-baa4-22ba243ca1c5 (call_63b10c61e760481ea11920f9b68baa5b). The operator selected prototype authoring in this chat (call_de7f8e836a3b43069e657803a76fc86f). Gate #1 pending.

## Completion

2026-12-15 — Final acceptance. Micha Bigler approved all six updated views in BCO coordination 01a27611-4c49-7390-baa4-22ba243ca1c5 (call_e7914fd750574fb79570c40469ddf3c2). The three acceptance.py operator confirmations cover TEAM14-V1, TEAM14-V2 and TEAM14-V3 at both 375 and 1280 px. The approved product commit is 72b53fb. Only the register changed before confirmation at f030af9+da39a3ee. The runner returned PASS, including UCM-BILL-14-T1. This closes all earlier pending visual decisions. No criteria were waived.

Delivery: 9e0db74 introduced the verified team flow, e293a20 localized contract instants and 72b53fb grouped the details and shortened local zone labels. Final evidence covers 205 affected tests and 105 acceptance tests, with no outstanding review findings. No product changes followed the approved captures. No release, consumer pin or activation. Part B: accurate.

### Lessons learned

Agree the app-facing eligibility and contract fields before dispatching integration work. Require a new operator decision after a blocked dispatch. Exercise existing personal and one-time controls alongside recurring plans. Check the repeated daylight-saving hour with both offsets and inspect the rendered labels and values together at both widths.

2026-12-15 — Operator-approved grouped UI and short zone amendment. The existing Orchestrator implemented it directly. Review through round 4: codex/gpt-6.1-terra · lenses: requirements, engineering, tests, sec_review, ui_review · 21 raised · 14 accepted · worst accepted: defect · carried: 0 · operator-approved amendments: round 3 precise times, round 4 grouped UI and short zones. Part B: accurate.

Round 4: security clean. Three defects accepted and fixed. Self-check after round 4: limited to reviewed date presentation and row assertions. Fallback uses the same contractual period end if renewalDate is absent. Preserve significant fractional seconds and assert all row values. No changes to actions, authority or pricing. Reran all six views, 105 acceptance tests and 205 affected tests. The claim that the ending view omits continued credits was contradicted by the localized TEAM_NO_RENEWAL copy and both rendered views. The requirements reviewer flagged missing operator judgement. The six renewed pairs exist and the operator explicitly reserved the verdict, so this blocks done only.

Evidence: tests.py affected set 16/16 files, 205 passed (04f6997+fbb00d23). Acceptance T1 passed 105 tests, covering MEZ/MESZ, the repeated hour, fractional offsets and seconds. TEAM14-V1, TEAM14-V2, TEAM14-V3 at 375 and 1280 px: .claude/scratch/acceptance-UCM-BILL-14/comparison.html (04f6997+4ec68415). Inspected all six images. Four separated rows in each contract, one local instant, clear mobile wrapping and all actions visible. Visual verdicts pending.

2026-12-15 — Operator-approved point 3 amendment. The existing Orchestrator implemented the display change directly. Renewal, access end and cancellation use the server instant in the viewer's local time zone, including seconds and the numeric offset at that instant. No changes to prices or API contracts. Part B: accurate.

Review through round 3: codex/gpt-6.1-terra · lenses: requirements, engineering, tests, sec_review, ui_review · 16 raised · 11 accepted · worst accepted: defect · carried: 0 · round 3: operator-approved point 3 time display amendment. The operator explicitly approved round 3 for this amendment. Engineering, UI and security reported no findings. The requirements reviewer correctly noted pending visual judgement. Its inference that captures were missing was rejected after checking all twelve images. The decision remains a prerequisite for done. The test finding was accepted. WS-GOV-194 self-check: only an additional success-message test and its translation mock followed review, covering the returned effective_at timestamp with no product changes.

Final tests.py affected set 199 passed, 16 files, no skips (1dff4a0+e0ae6f16). Acceptance T1 99 passed, including the Zurich day boundary, spring gap, both instances of the repeated autumn hour and the cancellation confirmation. Renewed TEAM14-V1, TEAM14-V2 and TEAM14-V3 at 375 and 1280 px with prototype pairs in .claude/scratch/acceptance-UCM-BILL-14/comparison.html (capture run 1dff4a0+7ca68976). The harness shows 1 January 2028 at 01:00:00 GMT+01:00 for the midnight UTC boundary. Manual visual approval remains open.

Final review: codex/gpt-6.1-terra · lenses: requirements, engineering, tests, sec_review, ui_review · 14 raised · 10 accepted · worst accepted: defect · carried: 0.

Round 2: requirements catalogue finding and associated test gap accepted, engineering and UI duplicates. WS-GOV-194 self-check: The reviewed picker guard now uses the legacy catalogue precedence me.plans then plans. One guard and its regression test only. No changes to authorization, payment or redirects. Inspected both inputs. Final tests.py 193 passed in 16 files, acceptance T1 93 passed. Synthetic scenes use neither input and are unaffected. The previous PlanPicker only initiates catalogue refresh for supplied published plans, so no new implicit fetch was introduced. The reload concern assumes an eligible response during a pending payment. DCM-BILL-22 published_checkout reserves the team claim before checkout, team_state reports pending and the UI requests it again on mount and preflight. A browser flag cannot override that authority. Both security reviews were clean. No open carried defects. Operator judgement of all three V rows is still required before done.

2026-12-15 — Direct implementation resumed under call_bb8d2eb3a34c4333af08aaf2a820c8b7. The prior blockage below is historical. The Orchestrator also implemented the review corrections under the same exception. Opt in with teamSubscriptions, an explicit app-scoped api, recurringTeamScope (app and team_uuid), teamName and the signed-in AuthContext. Existing teamScope still selects one-time team billing. No consumer change or activation. The three harness routes use synthetic API responses with the actual components. The synthetic server period end is 1 January 2028 UTC for both renewal and effective cancellation, displayed directly per DCM rather than inferring a previous date.

Round 1: Codex/gpt-6.1-terra, requirements, engineering, tests, sec_review, ui_review. Eight defects addressed: preserve legacy controls, stable checkout retry identity, pending latch, retry selection, available interval fallback, cancellation error evidence, changed contract evidence and valid currency selection. The ninth finding concerns missing operator judgement. The WO explicitly leaves that decision open when no verified synthetic seed is available. It blocks done, with no exception claimed. Security reported no findings.

After corrections: tests.py affected set 16/16 files, 192 passed, no skips (402caf7+591b4e4d). Acceptance T1 passed 92 tests. TEAM14-V1, TEAM14-V2 and TEAM14-V3 each captured at 375 and 1280 px, including prototype pairs. Operator comparison: .claude/scratch/acceptance-UCM-BILL-14/comparison.html (402caf7+e809509b). No synthetic seed authorization, all three visual verdicts pending. Part B: accurate.

2026-12-15 — BLOCKED. The single authorized Codex/gpt-6.1-terra High dispatch read the integration brief and returned BLOCKED without edits or tests. No retry. The display-only teamView callbacks lack verified server, team and account binding. The dev harness still uses display props. V1 lacks the selected offer, renewal and monthly token expiry terms. V2 cancellation needs explicit term-end wording. The worker reported anchor_not_found in generated design context, although the pinned HTML is unchanged and the runner captured every pair. Evidence below covers the draft only. Integration, independent reviews, final scoped tests, all six updated captures and operator judgement remain open. No landing.


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-14-T1 | T | pass | 2026-12-15 08:54 | .claude/scratch/acceptance-UCM-BILL-14 @04f6997+65234e39; scope frontend, 105 tests; wall 4.85s; reported test time 1.35s; files/classes: tests/billingPlanPicker.test.jsx 1.35s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 8.93s; reported test time 0.99s; files/classes: tests/billingPurchases.test.jsx 0.99s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 14.30s; reported test time 1.46s; files/classes: tests/billingSubscriptionSection.test.jsx 1.46s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 14.96s; reported test time 0.02s; files/classes: tests/billingApi.test.js 0.02s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 15.56s; reported test time 0.01s; files/classes: tests/billingCheckoutContext.test.js 0.01s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 32.16s; reported test time 0.72s; files/classes: tests/billingContracts.test.jsx 0.72s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| TEAM14-V1 | V | pass | 2026-12-15T07:56:38.312836+00:00 | operator Micha Bigler; 2026-12-15 BCO 01a27611-4c49-7390-baa4-22ba243ca1c5 call_e7914fd750574fb79570c40469ddf3c2, 72b53fb, 375 and 1280 px; @f030af9+da39a3ee |  |
| TEAM14-V2 | V | pass | 2026-12-15T07:56:39.712393+00:00 | operator Micha Bigler; 2026-12-15 BCO 01a27611-4c49-7390-baa4-22ba243ca1c5 call_e7914fd750574fb79570c40469ddf3c2, 72b53fb, 375 and 1280 px; @f030af9+da39a3ee |  |
| TEAM14-V3 | V | pass | 2026-12-15T07:56:41.042428+00:00 | operator Micha Bigler; 2026-12-15 BCO 01a27611-4c49-7390-baa4-22ba243ca1c5 call_e7914fd750574fb79570c40469ddf3c2, 72b53fb, 375 and 1280 px; @f030af9+da39a3ee |  |
<!-- acceptance:end -->
Initial dispatch validation rejected a duplicate preamble before model startup. Both medium runs used Codex/gpt-6.1-terra. The Orchestrator corrected the three harness routes after the display run.
