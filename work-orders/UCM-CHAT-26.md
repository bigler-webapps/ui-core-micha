# UCM-CHAT-26 Publish UCM-CHAT-25 as 4.46.0

## A. Envelope

**Target:** `ui-core-micha` on `main`. **Tier 1** (version metadata only).

### Goal and outcome

UCM-CHAT-25 (`6eee3ad`) landed the external AI consent and connection components and added the `## 4.46.0 - UCM-CHAT-25` entry to `CHANGELOG.md`, but left `package.json` at `4.45.0`. The publish workflow only publishes when the `package.json` version is higher than the published npm version, so nothing was released. Consumers such as Cinevia cannot adopt the consent screen until it is published.

The expected outcome is `@micha.bigler/ui-core-micha` 4.46.0 on npm, containing the UCM-CHAT-25 code already on `main`.

### Scope

- Set `version` in `package.json` to `4.46.0`, matching the existing changelog entry.

### Non-goals

- No source, test, dependency or lockfile change. No change to the existing changelog text. No change to the publish workflow.

### Existing capabilities

`.github/workflows/publish.yml` publishes on a push to `main` when the `package.json` version exceeds the npm version. Previous feature commits (for example `80f1e25`, 4.45.0) bumped the version in the same commit.

### Risks

None beyond a release of code that already passed its gate and review in UCM-CHAT-25.

### Required tests to write

None. The change is version metadata.

## B. Implementation map

- Affected file: `package.json` (`version` field).
- Reference: `CHANGELOG.md` top entry `## 4.46.0 - UCM-CHAT-25`.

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
> change uncommitted in the working tree for the orchestrator's independent review. WRITE the tests
> the `Required tests` section calls for AND **RUN the tests you just wrote** to confirm they execute
> and pass — that is the ONLY test run you do (NOT the app's affected/full suite, NOT any review).
> The orchestrator re-runs the authoritative set + does the independent review after you finish —
> those are the gate; your own run does not count as the gate.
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

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Luna implements (operator standing rule). Tier 1: no independent review, the Orchestrator reads the diff. No test run is needed for a version-only change; state that in the completion.

## Verification

After the push, wait for the "publish" workflow run on `main` with a background `gh run watch` and confirm 4.46.0 is published. Report version, commit and run id to the coordination session.

## Register + commit

Register row, completion, single-line commit, push to `main`.

## Gate record

Gate #1 approved by the operator 2026-12-02 (chat in the coordination session: "Ja, 4.46.0" on publishing UCM-CHAT-25 as ucm 4.46.0 through a WO with Luna).
## Completion

No change made. 0d9aea9 (UCM-CHAT-25: release 4.46.0, pushed 2026-12-01 23:09 UTC, before this WO was dispatched) already carries package.json 4.46.0; its diff against 6eee3ad is CHANGELOG, package.json and register only. Publish run 46767087177 on 0d9aea9 succeeded and npm lists @micha.bigler/ui-core-micha 4.46.0. The implementer (codex/gpt-6.1-terra, medium) found the version already set and made no edit. Tier 1: diff read, no tests needed. Part B: accurate except that the bump had already landed.
