# UCM-BILL-13 — Team seat and budget controls

# A. Envelope

## Goal and expected outcome

Identify the paying team, remaining team balance and the current member's allowance. Keep personal credit separate when a team runs out.

Use only response-authorized fields. Owners can manage available seats within the package ceiling. Members see their own limit and applicable remainder. Handle revoked seats, expired access and stale responses without presenting a personal fallback. Preserve accessible seat controls and translations.

### Binding a project to its payer

Maana owns the durable link from Team UUID to DCM TeamPackage ID. Project.owner_team selects that team. DCM resolves the package's TokenAccount and checks the authenticated member's current seat, term, app and limits. Membership alone cannot select a package. A personal project uses its personal account even when its creator has team seats.

One active package per team and one team per package within the app. The authorized package owner must also have verified team authority to confirm a binding. Reject concurrent conflicting claims. Preserve binding history on replacement. Only future reservations use a replacement. Settlement, retries and credits stay on the original package and member.

Pre-existing teams start unbound unless an explicit verified link exists. Do not infer ownership from overlap, names, expiry order or available funds. Missing, ambiguous, revoked or expired bindings block billable team operations until resolved. Return a distinct reason and keep personal funds out of the preview.

An unavailable or ambiguous binding shows a blocked billing state with the authorized team identity when known. No aggregate capacity across seats or accounts. Render the active team separately from other teams and personal credit.

**Restore contract (BCO-UI-35).** For team package and binding responses, ignore late older or conflicting responses within the same app and subject. Never derive a new revision in the browser. Keep authorization on the server.

**Pilot billing limits.** Present separate team purchases and team limits. No personal-to-team conversion, prorated switch, automatic reload, personal top-up prompt or balance transfer. Keep member and seat management independent of plan changes.

### Central Stripe payments

Use the shared app checkout and confirmation states for an explicitly authorized team purchase. Display the paying team and confirmed package. A pending, failed or stale BCO status cannot unlock seats, offer a private retry or change the member's balance. Preserve the last confirmed local state during outages. Verify the same shared purchase API also carries an isolated project subject without enabling team seat controls.

## Scope + non-goals

- Target: ui-core-micha on main. Changes to linked repositories belong to their own orders.
- Existing capabilities: UCM already has the plan picker, subscription section and account APIs. DCM exposes the app API and local entitlements. BCO owns central Stripe sessions and subscription state.
- Non-goals: No membership authority in the browser, unrelated account details, plan publishing or automatic personal purchase links for team work.
- Carried: none

## Tier and prerequisites

Tier 3 · Effort: 5/10 · shared core.

Requires DCM-BILL-21. Coordinate BCO-AI-7 and MAANA-AI-9.

**Release role.** Release owner. After the other ready contributions, review the accumulated diff and changelog and run combined compatibility checks against both cores. After DCM publication is verified, publish one UCM minor to npm. Verify the exact artifact and record the version and workflow evidence for MAANA-AI-7 and BCO-AI-9. No app pin here. No major release is authorized. A major requires separate Operator approval naming the exact version.

## Risks

Cached team data may leak across contexts or create an apparent personal liability.

## Required evidence

- UCM-BILL-13-T2 (frontend) — Test seat count, full team, revoked seat, exhausted individual and team allowances, rapid team changes and omitted personal fallback. Verify only authorized owners see management actions. Test missing and ambiguous bindings and separate balances for two teams. Neither personal funds nor a second team can cover a shortfall. Include the combined compatibility checks for the release and retain legacy consumer coverage. Restore regression under BCO-UI-35. Replay an older team response after a revoked seat. Keep the action disabled and the personal balance unavailable for team work. Exhaustion and seat reassignment must never start checkout, redirect to a personal plan or offer a transfer. Return to a pending team purchase after switching teams. Verify no extra seats or personal checkout and refresh only the matching team on confirmation.

Keep the public exports and existing component contracts compatible. Exercise the named component tests with synthetic data.

## B. Implementation map

- Existing scope: `src/billing/SubscriptionSection.jsx`, `src/billing/api.js`, `src/billing/useBilling.js`.
- Evidence locations: `tests/billingSeats.test.jsx`, `tests/billingSubscriptionSection.test.jsx`, `tests/billingApi.test.js`.
- Environment: UCM Vitest and jsdom with the shared translation and theme setup.
- Existing exported component surfaces only. Keep the existing layout. Consumer visual integration belongs to MAANA-AI-9.
- Release files: `package.json`, `pnpm-lock.yaml` if affected, `CHANGELOG.md`.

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

Gate #1 approved by the operator 2026-12-12 (BCO planning chat, explicit reply approving the 23 pilot WOs, excluding Gemini and sciCORE). This approval covers UCM-BILL-13 at 3e85ba3.

The operator deferred implementation. Keep this WO planned and wait for an explicit start instruction. All prerequisites and later gates remain in effect.

Gate #1 approved by the operator 2026-12-14 (BCO Expertenchat: "Freigeben, Übergabe"). It covers the revised scope of the 2026-12-13 amendments recorded above and ends the deferral; implementation may start. UCM-CHAT-33 and UCM-BILL-12 have landed; DCM-BILL-21 has landed at c6f64d2 and supplies the tested team responses. This WO owns the UCM pilot release, which follows the DCM publish by DCM-BILL-21. Release, major version and promotion gates stay in effect.

## Completion

No implementation or acceptance evidence yet.
