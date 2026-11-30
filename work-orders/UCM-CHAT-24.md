# UCM-CHAT-24 — Display protected assistant responses in the existing chat

## A. Envelope

**Tier 3.** Shared chat changes cover delivery of permission-sensitive content.

### Goal and outcome

The existing shared chat renders the DCM-authorised display response for live, reloaded and reconnected turns. The release interaction and chat layout stay as they are. The operator chose to use the existing chat, with no separate prototype (2026-11-30).

### Scope and exclusions

- Integrate the DCM-PRIV-4 delivery contract in the existing REST and socket paths. Render the server's authorised display text without client-side reconstruction. Use the existing chat error presentation for a stopped protected request.
- The browser receives no mapping or sensitive value solely for the purpose of restoring a placeholder. Reconcile displayed data with the current server response when reloading, reconnecting or receiving an applicable authorization change. Never prefer an earlier restored response over a new masked response.
- Preserve the current model picker, normal streaming and unmanaged clients. No new controls, screen, design or app-specific masking logic.

### Existing capabilities and prerequisites

UCM already renders assistant responses and operational errors through ChatWorkspace and ChatThread. DCM-PRIV-4 owns masking, authorization and the delivery DTO. Agree that contract before implementation; released cores precede MAANA-AI-2.

### Required tests to write

- Streaming, reconnect and history render the authorised response, including placeholders where restoration is unavailable. A newer masked response replaces visible cached restored text.
- Protected rejection uses the existing error treatment. Verify unmanaged response shapes and the current model picker and streaming contracts remain compatible.

## B. Implementation map

- Chat surface: `src/chat/ChatWorkspace.jsx`, `src/chat/ChatThread.jsx`, `src/chat/useChatSocket.js` and adjacent chat API/state files.
- Focused tests: `tests/chatWorkspace.test.jsx`, `tests/chatThread.test.jsx`; release packaging `package.json`, `CHANGELOG.md`.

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

## C. Orchestrator only

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

- Collect focused component and client contract evidence and the required independent reviews. Verify the released npm package before the Maana pin.

## Completion

- Checked the response contract with DCM-PRIV-4 before implementation. The shared chat renders `assistant_text`, reconciles turns marked `protected_response`, and uses the existing failed-turn presentation for `protected_content_unavailable`. Apps can change the optional `authorizationVersion` prop to invalidate protected display text. Conflicting protected snapshots stay hidden until a fresh server read resolves them.
- Part B: accurate. The new focused cases are in `tests/chatProtectedDisplay.test.jsx` beside the existing workspace and thread tests.
- Frontend gate passed for all 190 listed files. The final `tests.py --repo ui-core-micha --scope frontend --wo UCM-CHAT-24 --select tests/chat` run passed 276 tests and refreshed 32 files, including protected delivery, authorization changes, reconnect, failures, unmanaged streaming and model selection. The initial full run exposed a first-page call signature regression, corrected in the closing fix. The two package-test retries passed and their repeat failures are tracked under UCM-TEST-3.
- Both independent rounds completed using configured OpenAI Codex routes. The envelope, regression, tests, security and UI lenses ran on `gpt-6.1-terra` and duplication ran on `gpt-6-luna`. Round 1 produced three distinct accepted defects. Round 2 produced four findings. The disclosure conflict was treated as a blocker and corrected with the closing test delta. The socket-history duplication finding is carried for custom transports that deliver another history snapshot during a local send. DCM sends initial history before processing sends. The delta finding was declined because the protected wire contract permits only masked deltas.
- Release version 4.45.0 is a minor update for the optional prop and protected response support. The operator selected the existing chat surface, so the UI evidence is the existing and new component coverage.

## Gate record

Gate #1 approved by the operator 2026-11-30 (approved the complete masking work-order package and the existing chat surface without an additional prototype).
