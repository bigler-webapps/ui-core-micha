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

2026-12-14 — Operator amendment (BCO Expertenchat 01a27611-4c49-7390-baa4-22ba243ca1c5, call_da181a952ddd42348d4ee0c62ce09e8b, “Ja, UCM-Minor veröffentlichen, ohne App-Pins”). Supersedes the implementation hold below. Resume Part A release role now for one minor, 4.50.0, via main after DCM 3.72.0. Verify the published artifact and clean install. No major or app pins.

2026-12-14 — Operator amendment (Codex handoff for UCM-BILL-13). Part A release role stops after landing on main and reporting back. Hold npm for DCM-BILL-21 on PyPI and separate release instructions. No major or consumer pin. Test against c6f64d2 under UCM-BILL-13-T2, including the dedicated team suites.

2026-12-13 — Operator decision in the BCO planning chat (“Stripe zentral über BCO”): BCO alone handles Stripe for participating apps. DCM handles app authorization and local fulfillment. This amendment supersedes earlier direct payment assumptions. Gate #1 pending for the revised scope. Planning only, no new implementation, deployment or live payment approval.

2026-12-13 — Operator amendment in the BCO planning chat. Operator decisions 5A and 5B and explicit approval of the simplified billing scope. Purchased tokens survive cancellation in the original app. No automatic top-up. Follow the pilot limits in Part A and bigler-consult/WORK_ORDERS.md. Planning only. No new implementation, handover or promotion approval.

Gate #1 approved by the operator 2026-12-12 (BCO planning chat, explicit reply approving the 23 pilot WOs, excluding Gemini and sciCORE). This approval covers UCM-BILL-13 at 3e85ba3.

The operator deferred implementation. Keep this WO planned and wait for an explicit start instruction. All prerequisites and later gates remain in effect.

Gate #1 approved by the operator 2026-12-14 (BCO Expertenchat: "Freigeben, Übergabe"). It covers the revised scope of the 2026-12-13 amendments recorded above and ends the deferral; implementation may start. UCM-CHAT-33 and UCM-BILL-12 have landed; DCM-BILL-21 has landed at c6f64d2 and supplies the tested team responses. This WO owns the UCM pilot release, which follows the DCM publish by DCM-BILL-21. Release, major version and promotion gates stay in effect.

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-13-T2 | T | pass | 2026-12-14 20:46 | .claude/scratch/acceptance-UCM-BILL-13 @3cbbb62+f7c99752; scope frontend, 58 tests; wall 4.26s; reported test time 1.41s; files/classes: tests/billingTeamContext.test.jsx 1.41s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 7.99s; reported test time 0.48s; files/classes: tests/billingTeamCheckout.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 11.54s; reported test time 0.63s; files/classes: tests/billingSeats.test.jsx 0.63s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 15.68s; reported test time 0.95s; files/classes: tests/billingSubscriptionSection.test.jsx 0.95s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 16.19s; reported test time 0.01s; files/classes: tests/billingApi.test.js 0.01s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 16.73s; reported test time 0.01s; files/classes: tests/billingCheckoutContext.test.js 0.01s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->
Implementation landed before the release. No dependency, workflow or consumer change. No live payments or consumer browser runs.

### Operator-approved minor release, 2026-12-14

The Orchestrator prepared release metadata only. Reviewed the accumulated changes since npm 4.49.2 at d896dd2 (same sources as 52fd332). The seven source commits cover UCM-CHAT-32 through UCM-CHAT-35, UCM-BILL-12, UCM-BILL-13 and the combined theme correction. Verified the changelog, unchanged public entry points, dependency ranges, lockfile, workflow and build configuration. No new authorization or exposure surface in this release diff.

DCM 3.72.0 prerequisite verified against the two non-yanked PyPI hashes in b7770af and [successful workflow 49364178765](https://github.com/bigler-webapps/django-core-micha/actions/runs/49364178765). Billing sources at 516c67f match c6f64d2. DCM compatibility passed 41 tests with the DCM test environment first on PATH. UCM 4.50.0 passed 1655 frontend tests in 200 files and 58 T2 tests. Local build produced 187 dist files. R4 is the separate operator-approved release review. No findings.

    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo django-core-micha --scope backend --select src/django_core_micha/billing/tests/test_team_billing.py --select src/django_core_micha/billing/tests/test_payment_delivery_team.py --select src/django_core_micha/billing/tests/test_me_details.py --select src/django_core_micha/assistant/tests/test_completion.py
    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo ui-core-micha --wo UCM-BILL-13 --scope frontend --full shared-core
    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/acceptance.py" --repo ui-core-micha --wo UCM-BILL-13 --ids UCM-BILL-13-T2
    pnpm --dir ui-core-micha run build --outDir "C:/Users/Micha Bigler/Documents/webapps/.claude/scratch/UCM-BILL-13-4500/dist" --newLine lf

### Published pair for MAANA-AI-7 and BCO-AI-9

Verified [@micha.bigler/ui-core-micha 4.50.0](https://www.npmjs.com/package/@micha.bigler/ui-core-micha/v/4.50.0) and [django-core-micha 3.72.0](https://pypi.org/project/django-core-micha/3.72.0/). No consumer pins. Release commit 366ab8664ff4fb8f4a3be64098b7438480328ab8, npm gitHead bc3b6a2fa3d6c1a9d8c4751a20682b5802da35d0. [Main workflow 49376717898](https://github.com/bigler-webapps/ui-core-micha/actions/runs/49376717898/job/151963990796) built, tested and published once using trusted publishing with [signed provenance](https://search.sigstore.dev/?logIndex=4405771401).

The registry initially served the previous metadata and then a tarball 404. After propagation, latest resolved to 4.50.0 and an exact-version install in a new directory succeeded. Verified the registry tarball against the workflow SHA-1 and registry SHA-512, checked the installed lock integrity and compared every installed package file byte-for-byte with the archive. Its 187 compiled files and three metadata files matched the local build and checkout after line-ending normalization. All five export targets exist.

- SHA-1 `dfa298560e681ed362398292f3d4526841dcfca6`
- Integrity `sha512-JjjHUCQjUUZknTdvIEhS7BMn1q8OhgWztwtn+46lEo4BoZR+qFuo5BpVItPLdrmfR1m7sxlCQ5TG/LyDQ3vwwA==`

Verification commands (local scratch):

    npm install --prefix .claude/scratch/UCM-BILL-13-4500/installed --registry=https://registry.npmjs.org --cache .claude/scratch/UCM-BILL-13-4500/cache --ignore-scripts --no-audit --no-fund --save-exact "@micha.bigler/ui-core-micha@4.50.0" --prefer-online
    npm ls --prefix .claude/scratch/UCM-BILL-13-4500/installed --depth=0
    python -I .claude/scratch/UCM-BILL-13-4500/verify.py bc3b6a2fa3d6c1a9d8c4751a20682b5802da35d0 installed

Part B: errors: Orchestrator added the translation and DCM contract paths. Two internal team components and two dedicated regression files keep existing public exports. T2 includes both new suites.

RAN: codex/gpt-6.1-terra effort medium level medium. STEP-DOWN: implementation -> level medium. First run stopped on missing upstream metadata. Second run produced the preview and seats. Scoped checkout and restore assignments completed the diff. Both fix_blocker assignments ran on codex/gpt-6.1-terra high. Claude writing skipped for unverified hooks. The Orchestrator narrowed outage handling to clear rejected authorization and extended its test. Worker foreign notices were this WO's files, including the runner's flake log.

Gate #2. codex/gpt-6.1-terra · lenses: envelope, regression, tests, sec_review, duplication (codex/gpt-6-luna), ui_review (R1–3) · R1 10/8, R2 9/8, deltas 4/1, R3 added release tests 1/0, R4 operator release 0/0 · 24 raised · 17 accepted · worst accepted: blocker

2026-12-14 combined release follow-up requested by DCM-BILL-21. R3 covers added release test scope after the full frontend run failed themeCompleteness.test.js:359 on five inline styles. RAN: codex/gpt-6.1-terra effort high level high. STEP-DOWN: fix_blocker -> level high. Registered the existing styles in billing and chat, including both new-chat alignment variants. No test, permission, checkout, workflow, dependency, pin or version change. The Orchestrator checked each value, focus and hover rules, and confirmed no new data exposure. The scope finding is rejected because four of five release failures are chat controls covered by the shared-core release role and mandatory red-test rule. No additional carried findings.

Full frontend passed 1655 tests across 200 files with zero skips. T2 passed all 58 tests on the same 5861a23+4c345fd5 tree. Commands:

    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo ui-core-micha --wo UCM-BILL-13 --scope frontend --full shared-core
    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/acceptance.py" --repo ui-core-micha --wo UCM-BILL-13 --ids UCM-BILL-13-T2

- R1 fixed denied checkout, outages, legacy renewal and request ordering. Added purchase, wrong-package, mutation and mounted expiry checks. Terminal attempts allow status refresh only. Only a new authorized host purchase may restart checkout.
- R2 restored the exact original separate subscriber picker, decoupled seats from spending limits, fixed HTTP outage handling and error visibility, and strengthened denial and displayed amount checks. One carried defect in carried.md covers duplicated seat UI. Keeping legacy management separate avoids changing authorization assumptions here.
- Both rounds questioned equal versions. DCM test_context_only_response_and_limits changes holds and seat access without changing binding or term versions. Reject older requests, lower versions and conflicting package or term identities. A fresh server response can legitimately reauthorize the same binding. An upstream replay identical to fresh authorization cannot be distinguished by the client.
- Delta 1 found 401/403 data retention. Corrected and tested 403 after 503. Delta 2 security clear. Both free picker findings compare against the intermediate patch. The final subscriptionPlans and picker match HEAD. URL-only checkout remains supported for legacy callers. A scoped team redirect requires a matched attempt.
- Security pass covered subject isolation, revocation, seat endpoint authorization, rollover, payment redirect and private data. Hosts provide teamScope (app and team_uuid), scoped endpoints, optional teamName and teamSeatCeiling, and teamPurchase with matching identity, permission, offer, context and optional scoped attempt. The host must attest attempt identity and package. Raw DCM preview and bare denials require no checkout metadata. Capacity is enforced by the server even without a displayed ceiling.
- DCM billing sources match c6f64d2. With .venv-test/Scripts first on PATH, 22 backend checks passed after the global pytest loaded an old install. UCM gate passed 328 chat/account checks and 238 billing checks across 66 files. The runner recorded one seat assertion flake before synchronous invalidation was fixed. Final T2 passed 58 tests. Commands from workspace root:

    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo django-core-micha --scope backend --select src/django_core_micha/billing/tests/test_team_billing.py --select src/django_core_micha/billing/tests/test_payment_delivery_team.py
    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo ui-core-micha --wo UCM-BILL-13 --scope frontend --select tests/accountPageBillingOperator.test.jsx --select tests/chatActiveChat.test.jsx --select tests/chatApi.test.js --select tests/chatCompactComposer.test.jsx --select tests/chatComposeStartCatalogue.test.jsx --select tests/chatComposerDraft.test.jsx --select tests/chatDriverNames.test.jsx --select tests/chatEmptyChats.test.jsx --select tests/chatExports.test.js --select tests/chatExtensions.test.jsx --select tests/chatGeneratedTitle.test.jsx --select tests/chatGrantLocaleRefresh.test.jsx --select tests/chatGroupGrants.test.jsx --select tests/chatGroupReauthorization.test.jsx --select tests/chatHostInput.test.jsx --select tests/chatLayoutIsolation.test.jsx --select tests/chatLimitLinksSteps.test.jsx --select tests/chatList.test.jsx --select tests/chatManagedFamilies.test.jsx --select tests/chatObjectScope.test.jsx --select tests/chatParallelStart.test.jsx --select tests/chatPicker.test.jsx --select tests/chatPickerCompact.test.jsx --select tests/chatPickerLevels.test.jsx --select tests/chatProtectedDisplay.test.jsx --select tests/chatReplyCaptionWorkspace.test.jsx --select tests/chatReplyCost.test.jsx --select tests/chatReviewFixes.test.jsx --select tests/chatSendContext.test.jsx --select tests/chatSocket.test.jsx --select tests/chatSourcesPanel.test.jsx --select tests/chatSummary.test.jsx --select tests/chatThread.test.jsx --select tests/chatTranslations.test.js --select tests/chatTurnError.test.jsx --select tests/chatWorkspace.test.jsx
    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo ui-core-micha --wo UCM-BILL-13 --scope frontend --select tests/billingAbo.test.jsx --select tests/billingAccessColumn.test.jsx --select tests/billingApi.test.js --select tests/billingCheckoutContext.test.js --select tests/billingChoosePlan.test.jsx --select tests/billingComponents.test.jsx --select tests/billingContracts.test.jsx --select tests/billingDeclarations.test.jsx --select tests/billingExports.test.js --select tests/billingHardening.test.jsx --select tests/billingInformal.test.js --select tests/billingOperator.test.jsx --select tests/billingOperatorAccountPage.test.jsx --select tests/billingOperatorApi.test.js --select tests/billingOperatorReview.test.jsx --select tests/billingOperatorReview2.test.jsx --select tests/billingOperatorTranslations.test.js --select tests/billingOrigins.test.jsx --select tests/billingOriginsTable.test.jsx --select tests/billingOriginsTranslations.test.js --select tests/billingPlanPicker.test.jsx --select tests/billingPublicExports.test.js --select tests/billingPurchases.test.jsx --select tests/billingSeats.test.jsx --select tests/billingSubscriptionSection.test.jsx --select tests/billingTranslations.test.js --select tests/billingWithdrawal.test.jsx --select tests/billingWithdrawalReview.test.jsx --select tests/billingTeamContext.test.jsx --select tests/billingTeamCheckout.test.jsx
    python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/acceptance.py" --repo ui-core-micha --wo UCM-BILL-13 --ids UCM-BILL-13-T2
