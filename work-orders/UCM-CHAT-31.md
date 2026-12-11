# UCM-CHAT-31 · External AI consent card keeps a fixed width

# A. Envelope

## Goal and expected outcome

- Ziel: the consent card (`ExternalAiConsent`, 4.49.0) keeps one width regardless of its content, so it no longer jumps when the project, the sections or the chips change.
- Observed on Maana staging (2026-12-11): the card has only a maximum width and shrinks or grows with the chip rows; switching projects or opening «Auswahl» changes its width.
- Expected outcome:
  - At viewports of 688 px and wider the card is exactly 640 px wide and centred, in every state: loading, unavailable alert, project switch, with or without sections, «Alle» or «Auswahl» open, any chip count.
  - Below that the card fills the available width minus the existing page margin, as today at 375 px.
  - Nothing else changes: layout inside the card, copy, form fields and behaviour stay as released in 4.49.0 (UCM-CHAT-30).
- Existing capabilities: the card wrapper in `ExternalAiConsent`, `EXTERNAL_AI_CONSENT_CARD_SX` in the sx registry checked by `themeCompleteness`, the dev harness entry `#external-ai-consent-objects`.

## Scope + non-goals

- In scope: the width rules of the consent card wrapper and card, a patch release.
- Non-goals / do-not-touch: the card contents, `ConsentControls`, the chat dialog, `ExternalAiConnections`, any consuming app.
- Carried: none.

## Tier · precondition / gate

- Tier 3: a change inside shared-core. Effort: 1/10.
- Precondition: none in code. Land after DCM-CHAT-37 in the same Orchestrator session; MAANA-MCP-6 bumps both.

## Risks

- A consuming page that places the consent page inside a narrower container would now overflow; Maana and Cinevia render it in a full-width page body.

## Required evidence

- Existing suites stay green: `tests/externalAiConsentLayout.test.jsx`, `tests/externalAiConsentObjects.test.jsx`, `tests/themeCompleteness.test.js`.
- The binding visual evidence is CONS-V1/CONS-V2 in MAANA-MCP-6 on the real page; no new test (jsdom does not lay out widths).

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Card wrapper and card: `src/externalAi/ExternalAiConsent.jsx:39` (outer `Box` with `maxWidth: 688`, padding, `mx: 'auto'`; `Paper` with `EXTERNAL_AI_CONSENT_CARD_SX`), `:7` (`EXTERNAL_AI_CONSENT_CARD_SX`).
- Inline sx registry: `src/chat/kitSxRegistry.js` (checked by `tests/themeCompleteness.test.js`).
- Dev harness: `dev/objectScopeEntries.jsx` (`ObjectConsentEntry`).
- Visual spec (width only): `maana/work-orders/assets/app-prototype.html@c6dce10` scene `ai-consent` (card max 640 px).
- Environment: Vitest; harness served by Vite.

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

Part of the DCM-CHAT-37 Orchestrator session: after DCM-CHAT-37, before the MAANA-MCP-6 follow-up. The change is small enough for the Orchestrator to implement directly if no worker is available; record the route.

## Review routing

Tier 3: envelope, regression and UI lenses on the diff.

## Verification

Run `work-orders/UCM-CHAT-31.acceptance.json`. Look at the harness entry at 1280 px in the default and the «Auswahl» state and confirm the same card width.

## Register + commit

Land on `main` with a patch version bump and publish; record the version in Completion for MAANA-MCP-6.

## Gate record

Gate #1 approved by the operator 2026-12-11 ("Gibst du mir die Übergabetexte?" on the summary of DCM-CHAT-37, UCM-CHAT-31, the MAANA-MCP-6 follow-up and MAANA-TRN-15; covers DCM-CHAT-37, UCM-CHAT-31 and the MAANA-MCP-6 follow-up in this order).

## Completion

- Released as 4.49.1 (patch). Implementer: codex/gpt-6.1-terra. Change: card wrapper `width: '100%'`, `boxSizing: 'border-box'`, `maxWidth: 688` (padding 24 px each side gives 640 px card from 688 px up).
- Gate: externalAiConsentLayout, externalAiConsentObjects, themeCompleteness green (46 tests).
- Review round 1: 1 raised (tests lens: no width test, defect), rejected: the Envelope explicitly rules out a new test (jsdom does not lay out widths); binding evidence is CONS-V1/CONS-V2 in MAANA-MCP-6. Part B: accurate.
- Version for MAANA-MCP-6: ui-core-micha 4.49.1.
