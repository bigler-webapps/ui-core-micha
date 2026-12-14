# UCM-DES-2 — Retain technical design references in UCM and point general guidance to the workspace

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome

Keep UCM's technical design documentation useful to standalone consumers after workspace design guidance moves to webapps. A reader following an existing DESIGN.md reference can identify its current owner and find the relevant technical contract. No package or application behaviour changes.

Existing capabilities — DESIGN.md includes both design principles and technical details. docs/TYPE-SCALE.md, docs/DARK-TOKENS.md and docs/CHART-LAYOUT.md are existing technical references. SHARED_CAPABILITIES.md describes host integration. DCM does not own this documentation. WS-GOV-265 supplies the workspace authority and reading matrix.

## Scope + non-goals

- Carried: none
- After verifying the landed workspace document, reduce UCM DESIGN.md to a durable entry point for UCM-specific technical guidance. Identify `webapps/DESIGN.md` as the current general authority with a usable repository link and a clear workspace-relative location. Preserve technical guidance when the workspace is unavailable to a standalone reader.
- Keep the entry path and map historical numbered references, especially 7, 8, 8a, 14 and 15. Preserve the meaning of existing chart code comments and previous approved references. Link to the current workspace principles and the source revision for older references. No rewriting historical WOs or comments.
- Preserve UCM-specific behaviour and links to the existing typography, theme, contrast, dark-token and chart layout documentation. Include the categorical/numeric axis distinction, unit handling, opt-in secondary axis and responsive exceptions. Keep the app/baseline ownership boundary and documented limitations. Avoid an independent copy of general principles and token tables.
- Carry forward a concise technical theme-adoption guide linked from DESIGN.md. Use the historical skill revision captured by WS-GOV-265. Cover installed version and exported APIs, version and lockfile agreement if a bump is needed, changed component defaults, classification of existing overrides including differing values, completeness assertions and effects outside the primary screen. Preserve migration-specific checks where applicable. Defer tier selection and evidence rules to the current workspace. Do not imply a mandatory bump or a DOM substitute for required visual evidence.
- Keep technical references usable when tests run in a standalone UCM clone. No live network lookup or adjacent workspace dependency in the test suite.

Explicit non-goals — No component, CSS, theme, design-token, chart behaviour, public API, dependency, version, package export, CI, app, shared workflow or workspace edits. No package publication or consumer pin change. No broad rewrite of existing technical reference sheets.

## Tier · precondition / gate

- Target repo: ui-core-micha (main)
- Tier: 3 (inside shared core)
- Effort: 2/10
- Prerequisite: WS-GOV-265 landed and its workspace source and migration history reference verified. WS-GOV-266 can proceed independently.

## Risks

Removing the old entry point can break references in code and historical WOs. A workspace-only path can leave a standalone UCM checkout without useful technical instructions. A second copy of product guidance could drift.

## Required evidence

- **UCM-DES-2-T1** — Add `tests/designReferences.test.js` to the existing Vitest suite. Verify the UCM entry point, local migration and technical destinations, historical principle mapping including 8a and 14, and the external workspace target identifier. Check existence of local paths and anchors without downloading anything. Detect a broken fixture reference. Do not pin prose or require another repo.
- Independent text assessment compares the former documentation, the adopted workspace guidance and the retained UCM technical references. Verify that each enforceable requirement has one owner, historical references resolve and the migration steps remain accurate. Record the reviewed workspace commit and the outcome.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Repository entry: DESIGN.md. Technical references: docs/TYPE-SCALE.md, docs/DARK-TOKENS.md, docs/CHART-LAYOUT.md.
- Historical references: work-orders/UCM-DES-1.md, src/components/charts/BarChart.jsx, LineChart.jsx, TimeSeriesChart.jsx and tests/BarChart.test.jsx (read-only).
- Shared theme: src/theme/, tests/themeCompleteness.test.js and tests/createAppTheme.test.js (read-only).
- Existing local test conventions: tests/packageEntries.test.js, project.yaml frontend scope and vite.config.mjs.
- External context for the Orchestrator: webapps/work-orders/WS-GOV-265.md, the landed workspace DESIGN.md and its archived adoption source.
- Environment: standalone UCM checkout with local Vitest. No browser, app stack, release or adjacent checkout required at test time.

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
> Narrate continuously: a `PLAN: <step1> | <step2> | …` line up front, then a single-line
> `PROGRESS: [<n>/<total>] <present-tense action>` before every relevant action (and `… done` on
> completion), spaced so no gap exceeds ~2 min, stdout unbuffered, plus exactly one final
> `RESULT: DONE|BLOCKED <reason>`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

After Gate #1 confirm the workspace landing first. Supply the relevant approved source excerpts and provenance in the permitted task context if the worker cannot read the adjacent workspace. Keep the worker within the UCM checkout. Coordinate any missing general rule with the workspace owner before dropping its original text. Preserve the UCM entry point.

## Review routing

Use independent Tier 3 shared-core review under the current rules. Include the reference mapping and retained technical detail in the review material. No product UI or prototype change.

## Verification

Run `python -I .claude/scripts/acceptance.py --repo ui-core-micha --wo UCM-DES-2` from the workspace with the companion frontend selector. Record the independent comparison, verified target revision, affected evidence and absence of version or package changes. No browser or visual criteria.

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-DES-2-T1 | T | pass | 2026-12-14 23:30 | .claude/scratch/acceptance-UCM-DES-2 @0c6aca8+a26eaf4c; scope frontend, 2 tests; wall 0.61s; reported test time 0.01s; files/classes: tests/designReferences.test.js 0.01s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->
2026-12-14 · Codex/GPT-6 orchestrated and refined the documentation and checks. Codex/gpt-6.1-terra (medium) implemented. Part B: accurate. No carried keys. Landing targets main, with the implementation SHA in the register. No runtime, package, version, release or consumer pin changes.

Independent text assessment by codex/gpt-6.1-terra compared UCM 0c6aca83, webapps/DESIGN.md at 89a83d9570bb4476d8bdd349c21f2089dd79b1b0 (WS-GOV-265 on master), the archived skill at 1e3924a7 and the new references. General principles belong to the workspace, technical contracts to UCM and identity overrides to apps. Historical numbers map to their sections, including #8a and #14. Migration checks cover installed APIs, conditional upgrades, override differences and effects across screens. One defect raised and accepted. Self-check verified the added array length instruction against the archive. This small text correction leaves the reviewed assumptions unchanged.

Independent codex/gpt-6.1-terra lenses (requirements, engineering, tests, sec_review) reviewed two rounds. Round 1 found weak #14 coverage, fixed by checking each section against all its IDs. Round 2 (diff e2c6081b17be55b12a9d3cf3bc37a347c088a56f3597e2f3b0bdfda67bc258ef) flagged missing assessment evidence, supplied above. Two lens defects accepted and resolved. No open findings. Final affected set and acceptance passed offline, two tests each.

- `python -I .claude/scripts/tests.py --repo ui-core-micha --wo UCM-DES-2 --scope frontend --select tests/designReferences.test.js`
- `python -I .claude/scripts/acceptance.py --repo ui-core-micha --wo UCM-DES-2`

2026-12-14 · Operator approved Codex as Orchestrator in the handover chat.

## Gate record

2026-12-14 · Operator, workspace design discussion — Move general design governance to the workspace. Retain UCM technical references, simplify theme-adoption guidance and keep the existing technical entry path.

2026-12-14 · Operator, acceptance decision — Provide appropriate test scopes and an acceptance protocol. Independent review remains required. No acceptance exemption.

Gate #1 approved by the operator 2026-12-14 (workspace chat, “Gate 1 für die drei neuen WOs festhalten und die Übergabetexte ausgeben”). Start after WS-GOV-265 lands and its workspace source and migration history reference are verified. No package release.
