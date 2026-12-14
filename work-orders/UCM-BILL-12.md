# UCM-BILL-12 — App offers, token balances and purchase controls

# A. Envelope

## Goal and expected outcome

Render the app’s published offers, fixed CHF or EUR prices, monthly credits, isolated balance, CHF cost cap and purchase rights in shared account controls.

Use the signed-in app's public billing response. Show previews without charging. Keep costs distinct from provider token counts. Refresh stale offers before any purchase. Preserve the hosted Stripe handoff via the authenticated app API, portal, withdrawal, cancellation, translated formatting, trial state and legacy response handling. Internal accounts must not see a personal checkout.

### Offer currency and grant schedule

Each published offer has explicit CHF and optional fixed EUR prices for its applicable terms. This includes personal and team plans and token packages. The customer chooses among configured prices. Store integer minor units per currency. Missing EUR is unavailable, never zero or a converted CHF amount. Token quantities, app boundaries and CHF cost caps do not vary by sale currency. Bind checkout to the exact app, offer revision, term, currency and price identity. Preserve the contract currency on renewal and refund. No silent currency fallback.

New annual offers charge once per paid year and credit the displayed monthly allowance in twelve installments. The first is due at paid term start. Later boundaries follow the original UTC day and time plus calendar months, clamped to the last day of short months. Unused monthly credits expire at the next boundary or earlier loss of entitlement. Separately purchased tokens survive cancellation and term end. They remain usable without an active subscription wherever the app permits the feature, subject to limits. Keep them on the original account in the purchasing app. Never transfer them. Every top-up needs an explicit purchase. No automatic reload or overage payment. Agreed renewals and scheduled grants remain unchanged. Clearly distinguish amount per payment and credit per month. Changing the display currency never recalculates an agreed price. Never pass an unavailable currency through the generic USD formatting fallback. Keep the customer’s currency selection visible in offer, confirmation and purchase response.

**Restore contract (BCO-UI-35).** For published offer responses, ignore late older or conflicting responses within the same app and subject. Never derive a new revision in the browser. Keep authorization on the server.

**Pilot billing limits.** Keep the existing portal, cancellation and withdrawal paths. A different tariff, term or currency requires cancellation and explicit repurchase after expiry. Keep preview currency changes separate from a running agreement. Team plans require a separate purchase. No switch wizard, mid-term proration, pause, automatic package refund or new refund controls. At exhaustion offer a permitted manual purchase or waiting for the next applicable grant. No automatic checkout.

### Central Stripe payments

Keep the authenticated app billing API as the browser boundary. On explicit action request checkout or portal through the app and follow only its validated hosted destination. No Stripe SDK, keys, provider price IDs or BCO service credentials in the UI. Preserve existing return context and locale. Treat the browser return as pending until refreshed app status confirms local fulfillment. A closed checkout, duplicate return, network failure or unknown result cannot grant credit or open another session automatically.

Use existing translated status and retry controls for pending confirmation, cancellation, failure, expired offers and temporary BCO unavailability. A status retry reads the same attempt. Preserve confirmed local access and balances. Keep legacy response compatibility and object-bound project purchases, including the distinct permissions to buy and to open the payer portal.

## Scope + non-goals

- Target: ui-core-micha on main. Changes to linked repositories belong to their own orders.
- Existing capabilities: UCM already has the plan picker, subscription section and account APIs. DCM exposes the app API and local entitlements. BCO owns central Stripe sessions and subscription state.
- Non-goals: No charging logic, local price overrides, raw provider rates, new storefront or global balance. Consumer app controls which components are mounted.
- Carried: none
- The Orchestrator may apply the in-scope review fixes by scoped patch following the blocked worker command. Auth and hook files remain outside this order.

## Tier and prerequisites

Tier 3 · Effort: 5/10 · shared core.

After DCM-BILL-18 through DCM-BILL-20. Align with BCO-AI-4 through BCO-AI-6. Use MAANA-AI-8 as the consumer.

**Release role.** Contributor to the pilot release owned by UCM-BILL-13. No version bump, separate publish or consumer pin in this order. No major release is authorized. A major requires separate Operator approval naming the exact version.

## Risks

A stale buy button could present the wrong price or charge a restricted user.

## Required evidence

- UCM-BILL-12-T2 (frontend) — Render paid, free, internal, privileged, stale, exhausted, fractional and legacy cases. Assert matching currency and interval, disabled purchases and correct offer revision. Check keyboard controls and long labels. Verify independent EUR prices for monthly, annual and package offers, unchanged credits, missing EUR, tampered currency and an annual price clearly paired with monthly credits. Restore regression under BCO-UI-35. Deliver a stale offer after refresh. Do not reopen checkout for its old price. Verify no payment on exhaustion, refresh or retry. Only a deliberate action starts an eligible purchase. Show remaining purchased credit after term end without implying paid features remain unlocked. No mid-term switch controls. Test a forged success return, double click, pending status, BCO outage, status retry and eventual local confirmation. Verify no premature credit, untrusted redirect, automatic purchase or portal disclosure across project payers.

Keep the public exports and existing component contracts compatible. Exercise the named component tests with synthetic data.

## B. Implementation map

- Existing scope: `src/billing/PlanPicker.jsx`, `src/billing/SubscriptionSection.jsx`, `src/billing/TokenBalanceBadge.jsx`, `src/billing/TokenCostPreview.jsx`, `src/billing/useBilling.js`, `src/billing/api.js`, `src/billing/format.js`.
- Evidence locations: `tests/billingPlanPicker.test.jsx`, `tests/billingPurchases.test.jsx`, `tests/billingSubscriptionSection.test.jsx`, `tests/billingApi.test.js`, `tests/billingCheckoutContext.test.js`.
- Environment: UCM Vitest and jsdom with the shared translation and theme setup.
- Existing exported component surfaces only. Keep the existing layout. Consumer visual integration belongs to MAANA-AI-8.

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
> is no separate plan file. Read the nearest `AGENTS.md`, the relevant `.codex/skills/<role>/SKILL.md`, and the
> app `MEMORY.md` ONLY for conventions. Stay in scope; do not touch auth/permissions/deps/schema/CI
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
> **Files.** Read a file over ~400 lines by locating with `Grep -n` and reading only the needed
> range — never the whole file, never the same range twice without a change in between. Write new code
> into cohesive modules named by behaviour: a new source or test file stays under ~400 lines; code
> added to a file already over ~800 lines goes into a new module unless it is a small change to
> existing logic. Name test files by the behaviour they cover, never by the work-order ID.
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

Use the configured orchestrator workflow and independent review for this snapshot. Record actual routing, scoped tests, acceptance results per criterion and outstanding findings here. Keep every row unverified until evidence exists. The existing carried list uses bullets. The table reader reported no open table. The existing entries were checked by path.

## Gate record

2026-12-13 — Operator decision in the BCO planning chat (“Stripe zentral über BCO”): BCO alone handles Stripe for participating apps. DCM handles app authorization and local fulfillment. This amendment supersedes earlier direct payment assumptions. Gate #1 pending for the revised scope. Planning only, no new implementation, deployment or live payment approval.

2026-12-13 — Operator amendment in the BCO planning chat. Operator decisions 5A and 5B and explicit approval of the simplified billing scope. Purchased tokens survive cancellation in the original app. No automatic top-up. Follow the pilot limits in Part A and bigler-consult/WORK_ORDERS.md. Planning only. No new implementation, handover or promotion approval.

Gate #1 approved by the operator 2026-12-12 (BCO planning chat, explicit reply approving the 23 pilot WOs, excluding Gemini and sciCORE). This approval covers UCM-BILL-12 at 3e85ba3.

The operator deferred implementation. Keep this WO planned and wait for an explicit start instruction. All prerequisites and later gates remain in effect.

Gate #1 approved by the operator 2026-12-14 (BCO Expertenchat: "Freigeben, CHAT-33 zuerst"). It covers the revised scope of the 2026-12-13 amendments recorded above and ends the deferral; implementation may start. Order in this repo: UCM-CHAT-33, then UCM-BILL-12; UCM-BILL-13 owns the pilot release. The model control is the one shipped by UCM-CHAT-34 and UCM-CHAT-35. Release, major version and promotion gates stay in effect.

2026-12-14 — Operator approval (UCM-BILL-12 implementation chat, “Yes, complete the in-scope fixes by patch”). The fix worker's inline command was refused on the relative AuthContext import. The Orchestrator owns the scoped fixes within the unchanged Part A. Auth and hook files remain untouched. Review, evidence and release gates are unchanged.

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-12-T2 | T | pass | 2026-12-14 18:57 | .claude/scratch/acceptance-UCM-BILL-12 @0ff4bae+564dbdca; scope frontend, 93 tests; wall 3.98s; reported test time 0.88s; files/classes: tests/billingPlanPicker.test.jsx 0.88s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 9.45s; reported test time 0.97s; files/classes: tests/billingPurchases.test.jsx 0.97s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 13.97s; reported test time 1.09s; files/classes: tests/billingSubscriptionSection.test.jsx 1.09s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 14.58s; reported test time 0.01s; files/classes: tests/billingApi.test.js 0.01s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 15.26s; reported test time 0.01s; files/classes: tests/billingCheckoutContext.test.js 0.01s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 31.97s; reported test time 1.15s; files/classes: tests/billingWithdrawal.test.jsx 1.15s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 50.22s; reported test time 0.81s; files/classes: tests/billingContracts.test.jsx 0.81s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

Part B: accurate. The existing surfaces use two internal helpers for published offers and checkout status and the existing billing translation set. No change to public exports, dependencies, consumer pins or version 4.49.2.

Implementation ran on codex/gpt-6.1-terra at medium. Two initial blocked attempts made no edits. The bounded client, picker, balance, account integration and evidence assignments completed the initial diff. The first account run resolved codex/gpt-5.6-terra after a catalogue timeout. The account work was redispatched to codex/gpt-6.1-terra. The high-effort fix_blocker worker on codex/gpt-6.1-terra was refused before writing. The Orchestrator applied the approved scoped patches. Foreign-path notices concerned this WO's earlier chunks and register only.

Gate #2. codex/gpt-6.1-terra · lenses: envelope, regression, tests, sec_review, ui_review, duplication (codex/gpt-6-luna) · R1+R2 and regression/security delta · 16 raised · 14 accepted · worst accepted: blocker · carried: 0

- Round 1 accepted eight distinct findings. Corrected scope isolation, confirmation and selected currency, restored legacy team renewal, covered stale prices and mounted account changes, and fixed renewal availability and keyboard focus. The Orchestrator also found and fixed an in-flight checkout lock reset during an otherwise valid account refresh.
- Round 2 accepted six of seven. Losing fractional credits or keeping stale rights when the last offer disappears blocked completion. Updated both cases, identified purchased grants and project subscriptions correctly, and tightened exhausted-account and zero-cap assertions. Rejected the premature package confirmation claim because DCM payment_delivery._apply records paid together with the local credit. The UI requires a matching authenticated attempt and successful account refresh. A balance increase cannot prove a specific purchase on duplicate returns.
- Regression/security delta accepted zero of one. Balance-only responses still display the remaining balance. They cannot establish that a grant was purchased. The purchase-specific notice requires package evidence. No open carried findings.
- The affected frontend gate passed 223 tests across 29 files, with zero skips, at 0ff4bae+564dbdca. The German expired-payment wording was corrected after a translation check failed. T2 passed 93 synthetic tests on that same tree. No live payment, browser journey or consumer visual acceptance was run.
- Account scope uses the mounted API, authenticated user and optional scopeKey. Project consumers provide object_permissions and scoped API overrides. The authenticated app authorizes each operation. A contextual attempt can retain its currency label in session storage by reference. No provider identifiers, amounts or grants are taken from the return URL. UCM-BILL-13 owns release.
