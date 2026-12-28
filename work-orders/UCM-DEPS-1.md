# UCM-DEPS-1 — Weekly dependency updates 2026-W53: 12 approved updates

WO-Format: 2

# A. Envelope — authored by the weekly-dependencies skill from the operator's round answers

## Goal & expected outcome

- Goal: bring the approved dependency updates of ISO week 2026-W53 onto `main` in one change and release them: the version is raised in the same change so that the landing push publishes ui-core-micha.
- Expected outcome: the approved versions are in the manifests and lockfiles of `main` together with the raised version; the affected test scopes are green; CI on `main` for the landing commit is green and the publish run for the new version succeeded (agent-run L1); the covered Renovate PRs are closed by the operator and none is merged; the consuming apps adopt the release in their own orders.
- Existing capabilities: the Renovate Dependency Dashboard and the open PRs list the exact versions; the dependency changelogs are read by the Orchestrator session before the change.

## Scope + non-goals

- In scope, approved updates (exact targets; a newer patch offered later is not part of this order):
  non-major:
  - @mui/x-charts ^8.29.3 to ^8.29.7 in package.json
  - @vitejs/plugin-react ^6.3.1 to ^6.4.0 in package.json
  - i18next ^27.2.11 to ^27.2.16 in package.json
  - react-i18next ^18.0.3 to ^18.0.4 in package.json
  - typescript ^7.0.2 to ^7.1.2 in package.json
  - vite ^8.4.2 to ^8.4.6 in package.json
  majors, each approved by name:
  - @fontsource/dm-sans ^5.3.0 to ^5.3.0 || ^6.0.0 in package.json
  - jsdom ^30.1.3 to ^31.3.0 in package.json (PR #32)
  infrastructure and CI:
  - node 26.13.1 to 26.15.1 in .github/workflows/ci.yml
  - pnpm 12.24.0 to 12.31.0 in .github/workflows/ci.yml
  - node 26.13.1 to 26.15.1 in .github/workflows/publish.yml
  - pnpm 12.24.0 to 12.31.0 in .github/workflows/publish.yml
- In scope, release (operator "Mit Release pro WO", an exception to the batch release of core WOs): raise `version` in `package.json` (today 5.21.1) to 5.21.2 as a patch release in the same change, so that the push to `main` publishes through the core's `publish.yml`. The core's own dependency ranges follow the `library` preset (`widen`): widen a range to take in the target, never narrow or pin it.
- A major release (`X.0.0`) is never part of this order and needs the operator's explicit approval naming the version: stop and ask. An approved major of a dependency of the core does not make the release a major.
- Coupled groups: i18next + react-i18next (move together).
- Open Renovate PRs covered by this order (not merged by it; the operator closes them after acceptance, deferred ones stay open): #32.
- Related open work orders naming the same packages (context only): UCM-PRIV-4.
- Non-goals: no other dependency, no version raise beyond the targets (the release version of this repository is the one raise in scope), no change to `renovate.json` or the shared presets, no merge, close or rebase of Renovate PRs, no dashboard checkbox.
- Carried: none

## Tier · precondition / gate

- Tier 3: carries a major or a change to something already in use.
- Precondition: none. This repository has no `develop` and no staging: the WO is committed and pushed to `main`; the landing push raises the version and therefore publishes it (operator "Mit Release pro WO"), so the Orchestrator lands only after the independent review and green scopes. A major release (`X.0.0`) needs the operator's explicit approval naming the version: stop and ask.

## Risks

- A changed default or removed API in an updated library; the changelogs between the pinned and target versions are read first.
- Until the operator closes them, the open Renovate PRs remain a parallel path; the work continues from the current `main`.

## Required evidence

- **UCM-DEPS-1-T1** — scope `frontend`, run on the affected set: green.
- **UCM-DEPS-1-L1** — agent-run CI and publish check by the Orchestrator, no operator confirmation; no test is written for this row: after the landing push to `main`, the core's CI run(s) for the landing commit conclude green and the `publish.yml` run for the new version succeeded, read in that run's job log (`gh run view --log`), not from a registry query. Run URLs and conclusions are recorded in Completion.

# B. Implementation map — written by the weekly-dependencies skill — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Manifests and pins touched by the approved updates: .github/workflows/ci.yml, .github/workflows/publish.yml, package.json.
- Old pinned value of node 26.13.1 also in: .github/workflows/publish.yml:30, work-orders/UCM-DEP-6.md:63 (contract tests included).
- Old pinned value of pnpm 12.24.0 also in: .github/workflows/publish.yml:102, work-orders/UCM-DEP-6.md:63 (contract tests included).
- Old pinned value of node 26.13.1 also in: .github/workflows/ci.yml:25, work-orders/UCM-DEP-6.md:63 (contract tests included).
- Old pinned value of pnpm 12.24.0 also in: .github/workflows/ci.yml:30, work-orders/UCM-DEP-6.md:63 (contract tests included).
- Test scope `frontend` needs: no separate stack.
- Release: `package.json` (version) is 5.21.1 today; the order raises it to 5.21.2 (patch) so that the landing push publishes (`.github/workflows/publish.yml`; `ci.yml` is the CI check).
- Existing capabilities: Renovate Dependency Dashboard issue #4 and the open Renovate PRs list exact versions.
- Environment: local stack via run-dev; lockfiles regenerated with the pinned package manager.

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it - no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Dispatch through `orchestrate-codex` (`run-worker.py --wo <ID> --repo <core>`); read each changelog; regenerate lockfiles with the pinned package manager; raise the version in the same change as described in scope. Landing on `main` publishes: stop and ask the operator if the release would be a major.

## Review routing

Tier 3: independent review per `AGENTS.md` before landing.

## Verification

Run the T rows through `tests.py` and `acceptance.py`. The Orchestrator runs L1 itself after the landing push to `main` and records the result in Completion; no row waits for the operator. The WO is done only when the new version is published: the consuming apps' orders wait for that.

## Gate record

Gate #1 approved by the operator 2026-12-28 (weekly round chat 2026-W53: the operator answered the round message with named changes (gurobipy 14 approved, shared cores are always raised where possible, Cinevia core move gets its own order); the other items stand as recommended in that message: updates as listed in Part A, week 2026-W53).

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-DEPS-1-T1 | T | pass | 2026-12-28 12:01 | .claude/scratch/acceptance-UCM-DEPS-1 @1a5fe69+f5fde887; scope frontend, 341 tests; wall 2.98s; reported test time 0.34s; files/classes: tests/AccountPage.test.jsx 0.34s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 5.91s; reported test time 0.08s; files/classes: tests/BarChart.test.jsx 0.08s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 8.66s; reported test time 0.20s; files/classes: tests/ChartFrame.test.jsx 0.20s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 11.36s; reported test time 0.07s; files/classes: tests/LineChart.test.jsx 0.07s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 24.80s; reported test time 0.15s; files/classes: tests/MobileBottomNav.test.jsx 0.15s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 38.08s; reported test time 0.09s; files/classes: tests/ScatterChart.test.jsx 0.09s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 51.69s; reported test time 0.70s; files/classes: tests/SectionNav.test.jsx 0.70s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 65.55s; reported test time 0.27s; files/classes: tests/SoftChip.test.jsx 0.27s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 78.81s; reported test time 0.06s; files/classes: tests/StatTile.test.jsx 0.06s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 83.33s; reported test time 1.70s; files/classes: tests/activityOverview.test.jsx 1.70s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 97.55s; reported test time 0.53s; files/classes: tests/chatCompactComposer.test.jsx 0.53s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 101.31s; reported test time 0.62s; files/classes: tests/chatEmptyChats.test.jsx 0.62s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 117.34s; reported test time 2.55s; files/classes: tests/chatPlainWindow.test.jsx 2.55s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 123.53s; reported test time 3.18s; files/classes: tests/chatWorkspace.test.jsx 3.18s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 136.78s; reported test time 0.00s; files/classes: tests/createAppThemeTypography.test.js 0.00s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 138.34s; reported test time 0.12s; files/classes: tests/exportChart.test.js 0.12s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 141.25s; reported test time 0.21s; files/classes: tests/messagingMsg6i.test.jsx 0.21s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 144.36s; reported test time 0.34s; files/classes: tests/messagingReadTicksTooltip.test.jsx 0.34s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 147.31s; reported test time 0.29s; files/classes: tests/receiptsReviewParity.test.jsx 0.29s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate auth_translations: GREEN listed 1 green 1 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-DEPS-1/auth_translations.json); gate frontend: affected set GREEN listed 19 green 19 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-DEPS-1/frontend.json); gate managed_picker: GREEN listed 5 green 5 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-DEPS-1/managed_picker.json)
- Acceptance: 1 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-DEPS-1.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 8 raised · 4 accepted · worst accepted: nit (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-DEPS-1-r1/collected.json)
- Findings not accepted: 76d46de8 none-for-rejected by_design; 42804ebc none-for-rejected by_design; b27b0d5a none-for-rejected by_design; f4fd13d9 none-for-rejected by_design [Judgement: add per-finding reason text]
- Carried: opened d47ccfef; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: errors: the version raise 5.21.1 to 5.21.2 was outdated, UCM-AUTH-29 had released 5.21.2 (found by the Orchestrator).
- Lessons learned: a jsdom major changes computed-style forms and can break the test runner's Blob support; a lockfile update needs temporary exact pins to stay at the approved targets; this core order was handed over without an acceptance protocol.
<!-- closeout:end -->

- Version: 5.21.3 instead of the 5.21.2 named in Part A and B. UCM-AUTH-29 released 5.21.2 first; the handover (2026-12-28) orders the next patch.
- Test adaptations for jsdom 31.3: assertions in five test files follow its computed forms (`minmax(0px, 1fr)`, line height `14.4px`, unquoted font family, flex item `display: block`). New `tests/setupBlobUrl.js` (listed in `vite.config.mjs`): Vitest 5.1.2 cannot read a jsdom 31.3 Blob (vitest-dev/vitest#12288, fix merged upstream, not released). Test environment only; no product code changed.
- Lockfile resolves the approved targets exactly. i18next 27.2.17 (a further security fix, dev dependency here) and react-i18next 18.0.5 were available and are outside this order.
- Acceptance protocol: authored by the Orchestrator; T1 names the 19 files of the gate.
- Further checks: `pnpm run build` (TypeScript 7.1.2) passed; diagnosis runs, not gate evidence: messagingMsg6h and receiptsOverlayPlacement 9 of 9, 20 screen-size dependent files 474 tests passed. One of the 20 gate selectors named a test file that does not exist.
- Self-check after review: unique placeholder URL, `error?.message`, assertions narrowed to the jsdom 31 form (findings 445f858d, d6d121c2, d2dcc09c, 6c35e40d). Small and within those findings; reran the affected gate files, the two diagnosis files, the build and T1.
- First publish run of the landing (52281244664, commit 3362acc): failed in the test step, 1 of 246 files (`tests/fieldLabelPosition.test.jsx`, jsdom 31 serialises `translate(0px, ...)`), nothing published. The file was outside the gate selection. Fixed by the one assertion.
- Self-check for that fix: one expected string in one test, same jsdom 31 serialisation as the reviewed adaptations; ran the file (47 tests passed). A test-only push does not match the publish paths, so the run is started by manual dispatch.
- L1: pass. Publish run https://github.com/bigler-webapps/ui-core-micha/actions/runs/52282299651 (manual dispatch on commit 0119b08) succeeded; its job log shows 246 test files and 3301 tests passed and `+ @micha.bigler/ui-core-micha@5.21.3`. `ci.yml` runs only on pull requests and manual dispatch, so no separate CI run belongs to the landing commit.
