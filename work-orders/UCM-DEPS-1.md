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

Pending.
