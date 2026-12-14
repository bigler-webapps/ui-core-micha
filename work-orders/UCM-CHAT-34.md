# UCM-CHAT-34 — Show the generated chat title without reload

# A. Envelope

## Goal and expected outcome

- Goal: the chat list and the chat's top bar pick up the title DCM-CHAT-42 generates after the first answer, without a reload.
- Expected outcome:
  - While the first answer of a new chat is written, list and top bar show "New chat" as today.
  - When the chat's socket delivers `{"type": "chat", "chat": {...}}` (DCM-CHAT-42), the chat with that id takes the delivered title in the active list, the archived list and the top bar. Other chats and the open thread are unchanged.
  - A frame for a chat the user has renamed locally after the frame was produced does not undo the rename: a delivered chat with `title_source == "automatic"` never replaces a local title whose `title_source` is `"user"`.
  - A chat no longer open when its title arrives shows the new title at the next list load.
  - Prototype: `ui-core-micha/work-orders/assets/app-prototype.html@d5e6fa5`, criterion UCM-CHAT-LIST-5 (title behaviour only; the rest of that prototype is a separate proposal and not in scope).
- Existing capabilities: the socket frame handler in `src/chat/ChatWorkspace.jsx:498`; the list and current-chat state with `updateChat` in `src/chat/ChatWorkspace.jsx:664`.

## Scope + non-goals

- In scope: handling the `chat` frame in the workspace state.
- Non-goals: any other change from the prototype proposal (composer, model control, chat list layout, sources panel); animation of the title change; new copy.
- Carried: none

## Tier and prerequisites

Tier 3 · Effort: 2/10 · shared core. Requires DCM-CHAT-42 landed (frame contract). No version bump in this WO.

## Risks

- A stale frame overwriting a user rename; covered by the `title_source` rule.

## Required evidence

- UCM-CHAT-34-T1 (frontend) — Workspace tests with a mocked socket: a `chat` frame updates the title in list and top bar; it does not replace a local user title; a frame for another chat id changes only that chat; the thread and draft are untouched. Existing `tests/chatSocket.test.jsx` and `tests/chatList.test.jsx` stay green.

## B. Implementation map

- Existing scope: `src/chat/ChatWorkspace.jsx:498` (frame handling), `:664` (chat updates), `:808` (top bar title).
- Evidence locations: `tests/chatSocket.test.jsx`, `tests/chatList.test.jsx`, new `tests/chatGeneratedTitle.test.jsx`.
- Environment: UCM Vitest and jsdom with the shared translation and theme setup.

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

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the native or CLI adapter in `orchestrate-codex`. Start only after DCM-CHAT-42 has landed; check the frame shape in its completion record first.

## Gate record

2026-12-14 — Operator request in the BCO Expertenchat: set the chat title automatically after the first turn.

## Completion
