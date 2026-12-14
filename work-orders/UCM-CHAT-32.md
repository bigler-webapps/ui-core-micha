# UCM-CHAT-32 — Hide thinking effort in per-reply captions

# A. Envelope

## Goal and expected outcome

Remove the repeated thinking label below each reply in every locale. The supplied screenshot shows an effort-only caption reading “Thorough” under each turn.

Render only the existing model name and valid localized token count, joined by the existing separator when both are present. If neither is present, omit the caption and its spacing. Keep the existing suppression switch, tool steps, errors, sources, retries and answer extras. Keep the model picker, effort setting, model-change dividers, stored history and outgoing selection unchanged.

## Scope + non-goals

- Target: ui-core-micha on main. Changes to linked repositories belong to their own orders.
- Existing capabilities: The shared chat kit already separates reply captions, change markers and model selection. DCM owns selection validation.
- Non-goals: No changes to reasoning, effort translations, API, charging, consumer pins or other chat layout. No new prototype per operator.
- Carried: none

## Tier and prerequisites

Tier 3 · Effort: 1/10 · shared core.

Independent of BCO billing and provider releases.

**Release role.** Contributor to the pilot release owned by UCM-BILL-13. No version bump, separate publish or consumer pin in this order. No major release is authorized. A major requires separate Operator approval naming the exact version.

## Risks

The same formatter feeds dividers. Removing its effort globally could silently change history markers. Managed turns may lack a model name.

## Required evidence

- UCM-CHAT-32-T2 (frontend) — Render two effort-only managed replies and assert no caption node, stray separator or effort text. Cover model only, tokens only including zero, both, missing and invalid usage, generating, hidden captions and translated numbers. Verify the existing divider and picker still show effort and send the selected value.

Keep the public exports and existing component contracts compatible. Exercise the named component tests with synthetic data.

## B. Implementation map

- Existing scope: `src/chat/ChatThread.jsx`.
- Evidence locations: `tests/chatReplyCost.test.jsx`, `tests/chatThread.test.jsx`, `tests/chatReviewFixes.test.jsx`, `tests/chatPicker.test.jsx`, `tests/chatWorkspace.test.jsx`.
- Environment: UCM Vitest and jsdom with the shared translation and theme setup.
- Use ChatThread with its existing turns, usageToTokens and showReplyCaption props. The screenshot is a defect example. This is a caption-only change on an existing component, with no new page or substantial state.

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

2026-12-14 — Start instruction by the operator (BCO Expertenchat, answer "Ja, beide"). Implementation starts on the Part A approved at Gate #1; no separate release for the reply caption.

Gate #1 approved by the operator 2026-12-12 (BCO planning chat, explicit reply approving the 23 pilot WOs, excluding Gemini and sciCORE). This approval covers UCM-CHAT-32 at 3e85ba3.

The operator deferred implementation. Keep this WO planned and wait for an explicit start instruction. All prerequisites and later gates remain in effect.

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-32-T2 | T | pass | 2026-12-14 14:35 | .claude/scratch/acceptance-UCM-CHAT-32 @152651f+b0018fb3; scope frontend, 75 tests; wall 6.18s; reported test time 0.14s; files/classes: tests/chatReplyCost.test.jsx 0.14s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 11.53s; reported test time 0.56s; files/classes: tests/chatThread.test.jsx 0.56s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 18.12s; reported test time 1.68s; files/classes: tests/chatReviewFixes.test.jsx 1.68s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 22.60s; reported test time 0.45s; files/classes: tests/chatPicker.test.jsx 0.45s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 31.73s; reported test time 4.71s; files/classes: tests/chatWorkspace.test.jsx 4.71s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->
Part B: accurate

- Codex/gpt-6.1-terra (medium) implemented the caption and tests. No fallback. The register warning was this order's own status change.
- Reviewed scope, security, permissions and exposure. Only caption text changed. No changes to exports, access, history, selection or release configuration. No standalone publish.
- Both review rounds used codex/gpt-6.1-terra for envelope, regression, tests, sec_review and ui_review and codex/gpt-6-luna for duplication. Round 1 found a zero-count assertion defect. The Orchestrator added an exact rendered zero assertion with the interpolating translation mock. Round 2 covered the correction.
- One closing tests nit in carried.md. The test would miss an empty wrapper. Inspection confirmed the caption is a direct Stack child and returns null when absent. No blockers.
- The five selected suites passed T2, including the divider, picker and outgoing selection. Use an interpolating translation mock for numeric assertions.
