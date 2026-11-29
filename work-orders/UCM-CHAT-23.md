# UCM-CHAT-23 — Managed model change divider

## A. Envelope

### Goal and outcome
In managed mode, the model-change divider compares provider, family and effort consistently for pending and stored turns. Sending the same selection does not flash a divider; changing family at the same effort displays one after completion.

### Scope and exclusions
Change the shared chat UI and focused regression tests. Preserve legacy-mode comparison and existing selection display behavior. No backend, API, dependency, permission, layout or unrelated behavior changes.

### Tier, prerequisites and risks
Tier 3: implementation is inside ui-core-micha. No prototype; operator declined it. Existing managed catalogue entries expose provider and family; DCM turn payload provides the same identity when available. Historical turns without a resolvable identity require careful handling. Existing chat components and tests provide the relevant capability.

### Required tests to write
Cover an unchanged managed selection during pending generation and a real family change at the same effort after completion. Preserve legacy comparison coverage; cover provider and effort changes and missing identity where appropriate.

## B. Implementation map

- `src/chat/ChatWorkspace.jsx`: managed catalogue selection and pending turn creation.
- `src/chat/ChatThread.jsx`: selection comparison and divider rendering.
- `tests/chatThread.test.jsx` and `tests/chatWorkspace.test.jsx`: existing thread and workspace coverage.
- DCM `assistant/turns.py` `turn_payload` supplies managed `provider`, `family`, and `effort`.
- Vitest and React Testing Library are present in ui-core-micha.

## Preamble

You are the dispatched implementer, not the Orchestrator. Never delegate, run codex, review, edit the register or work order, write to git, or touch dependencies, lockfiles, auth, permissions, schema or CI. Your first tool action is the exact command `codex-hook-canary-ws-gov-60`; its expected denial confirms hooks, otherwise report unverified coverage. Read nearest instructions and frontend-engineering for conventions. Edit only the assigned source and test paths, preserving others' work. Write the required focused tests and run only those new tests once; if the sandbox prevents the run, report it. Leave changes uncommitted and report RESULT: DONE or BLOCKED.

## C. Orchestrator only

> **If you are the implementer reading this work order as your own specification: STOP at this line. Everything below belongs to the Orchestrator.**

Implementer: configured route; independent review and scoped tests follow. Part B accuracy, results and landing evidence belong in Completion.

## Gate record

Gate #1 approved by the operator 2026-11-29 for the plan in chat, without prototype.

## Completion

Pending.
