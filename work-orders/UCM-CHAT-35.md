# UCM-CHAT-35 — Chat surface corrections after UCM-CHAT-34

# A. Envelope

## Goal and expected outcome

- Goal: close the visible gaps between the shipped chat surface (UCM-CHAT-34) and its pinned prototype, and resolve the carried UCM-CHAT-34 findings, before a release brings the surface to the consumer apps.
- Expected outcome:
  - Thread column: at 1280 the messages, the empty-state heading and the composer share one centred column of at most 720 px, with the remaining width as margin on both sides; with the list hidden or the sources panel open the column stays centred in the space left. At 375 the column takes the full width as today.
  - List control: at 1280 with the list visible, the control that hides it sits in the list's own header, and the top bar has no list control. With the list hidden, the top bar shows the list control and "New chat", as today. At 375 the top bar menu button and the drawer stay as today.
  - "New chat": the first row of the list is a quiet left-aligned row with a plus symbol and the text "New chat", as in the prototype.
  - Composer: no divider line above the composer, in a thread and in the empty chat; the empty chat shows "How can I help?" directly above the input as one centred block.
  - Sources panel: each source shows its name and its folder; the full reference appears only on hover or focus (tooltip), not as visible text.
  - Focus: after the "…" menu closes without an action, focus returns to that chat's "…" control; after an inline rename is saved or cancelled, focus returns to that chat's row.
  - Standalone thread: `ChatThread` used without `ChatWorkspace` at 1280 shows the sources panel beside the answers, not below them.
- Existing capabilities: `ChatWorkspace`, `ChatList`, `ChatThread`, `ChatComposer`, `ChatSourcesPanel` in `src/chat`; the dev harness entry `dev/chatSurfaceEntry.jsx`.

## Scope + non-goals

- Replaces / removes: the list control in the top bar while the list is visible at 1280; the centred full-width "New chat" button style; the top border of the composer in both layouts; the visible full reference line in the sources panel.
- Deliberately keeps: everything else shipped by UCM-CHAT-34, including all host slots, the permissions control, the model control and the date groups; the 375 layout apart from the composer border.
- Non-goals: new behaviour, new copy, server changes, a version bump or publish, consumer pins.
- Carried: 6dd8308a (UCM-CHAT-34), cb405dd5 (UCM-CHAT-34), 4c5af0d7 (UCM-CHAT-34), 97ae289b (UCM-CHAT-34), 1c66ca57 (UCM-CHAT-34)
- Left out: 403ca7e1 (overlapping socket coverage, nit).

## Tier and prerequisites

Tier 3 · Effort: 3/10 · shared core. UCM-CHAT-34 landed (`5f5ca8a`).

## Risks

- A width limit on the column must not clip wide tables or code blocks; they scroll inside the column as before.
- Hosts embedding the surface in a narrow container (hram, maana side panels) must keep their current layout; the limit only takes effect when space exceeds 720 px.

## Mandatory prototype acceptance criteria

Prototype: `ui-core-micha/work-orders/assets/app-prototype.html@edbe4e2`, scene `?scene=chat-surface`, unchanged since UCM-CHAT-34. Adopted criteria: UCM-CHAT-ANS-3, UCM-CHAT-ANS-6, UCM-CHAT-LIST-1, UCM-CHAT-LIST-2, UCM-CHAT-LIST-4, with the expected results stated there, plus the visual parity of the thread column and the composer. Copy list: none. Token deltas: none, drawn from the theme.

## Required evidence

- UCM-CHAT-35-T1 (frontend) — layout and list: list control placement with the list visible and hidden; "New chat" row; composer without top border; focus return after menu dismissal and after rename save and cancel. Update `tests/chatWorkspace.test.jsx`, `tests/chatList.test.jsx`.
- UCM-CHAT-35-T2 (frontend) — sources: reference only in the tooltip; standalone `ChatThread` at desktop width renders the panel beside the answers. Update `tests/chatSourcesPanel.test.jsx`, `tests/chatThread.test.jsx`.
- UCM-CHAT-35-T3 (frontend) — carried test gaps: the pending-rename case starts from an automatic title and isolates the pending guard; the empty chat fits a short host by measured layout, not by a flex-shrink assertion alone. Update `tests/chatGeneratedTitle.test.jsx`, `tests/chatEmptyChats.test.jsx`.
- CHAT35-V1 and CHAT35-V2 in the dev harness at 375 and 1280 against the pinned scene: thread with a finished answer; empty chat.

## B. Implementation map

- Top bar and grid: `src/chat/ChatWorkspace.jsx:834` (grid), `:838` (list control), `:839` (New chat when hidden), `:153` (list visibility).
- List header and New chat row: `src/chat/ChatList.jsx:56`; menu and rename focus: `:33`, `:46`, `:48`, `:69`.
- Thread column, empty heading and standalone panel: `src/chat/ChatThread.jsx:50`, `:123`, `:148`, `:149`.
- Composer border: `src/chat/ChatComposer.jsx:15`, `:16`.
- Sources panel: `src/chat/ChatSourcesPanel.jsx:14`.
- Harness: `dev/chatSurfaceEntry.jsx`.
- Evidence: the test files named under Required evidence.
- Visual spec: `work-orders/assets/app-prototype.html` scene `chat-surface` (`.col`, `.side-head`, `.composer`, `.empty-wrap`).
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

Use the configured `implementation` entry and the native or CLI adapter in `orchestrate-codex`.

## Verification

Run `work-orders/UCM-CHAT-35.acceptance.json` (T rows through `tests.py --repo ui-core-micha --scope frontend --wo UCM-CHAT-35`, V rows in the harness at port 5140) and the rendered two-width side-by-side against `app-prototype.html@edbe4e2?scene=chat-surface`. The V rows are not judge-eligible (static Vite harness, no seeded app scope): import the verdicts after the side-by-side, as for UCM-CHAT-34.

## Gate record

2026-12-14 — Operator request in the BCO Expertenchat after the UCM-CHAT-34 acceptance ("Ja, anlegen"): a correction WO for the thread column, the list control, the "New chat" row and the empty-state divider, plus the carried UCM-CHAT-34 findings on the sources panel, focus, the standalone thread and two test gaps.
Gate #1 approved by the operator 2026-12-14 (BCO Expertenchat: "Freigeben, Übergabetext").

## Completion

Part B: accurate. The carried exclusion was split onto its own line for the landing parser without changing scope. The V1 capture uses the default finished thread because the list fixture covers the mobile answer. V2 measures the empty chat in a 320px host before the full-height capture. Both rendered pairs at 375 and 1280 were compared against the unchanged edbe4e2 scene by codex/gpt-6.1-terra. See the evidence table below.

- UCM-CHAT-ANS-3 and 6dd8308a — T2 covers the standalone desktop panel beside the thread. T3 covers host panel restoration.
- cb405dd5 — T2 checks the source name, folder and focusable tooltip without an inline reference.
- UCM-CHAT-ANS-6 and 1c66ca57 — T3 covers empty layout constraints. CHAT35-V2 checks measured heading and composer fit in the browser.
- UCM-CHAT-LIST-1 — T1 covers date groups, selection and creation. T3 covers the compact drawer. CHAT35-V1 shows the desktop row.
- UCM-CHAT-LIST-2 and 4c5af0d7 — T1 covers row actions and focus after menu dismissal and rename save or cancellation.
- UCM-CHAT-LIST-4 — T1 and T3 cover sidebar collapse and restoration. T1 checks focus on both controls.
- 97ae289b — T3 starts with an automatic title and injects an automatic frame while the rename is pending.

Implementation ran on codex/gpt-6.1-terra medium. Claude writing hooks were unverified, no fallback used. The Orchestrator corrected layout, focus, harness and tests. No permission, authentication, network or persistence change. Source references remain available only on demand as approved, with the resulting touch and copy tradeoff.

review: rounds 1 and 2 · codex/gpt-6.1-terra · lenses: envelope, regression, tests, sec_review, ui_review · codex/gpt-6-luna · lenses: duplication · 9 raised · 8 accepted · worst accepted: defect. Six addressed, two non-blocking items in carried.md, one rejected because tooltip-only display is explicit. No blockers.

Compared the final diff with round 2. Only the mobile padding override was removed, the harness clears its fit marker before each measurement, and the source test checks tab order and focus. These narrow corrections preserve the reviewed layout and access boundaries. Repeated all five criteria and 251 affected tests successfully.

Final affected set command from the workspace root

`python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo ui-core-micha --scope frontend --wo UCM-CHAT-35 --select tests/chatCompactComposer.test.jsx --select tests/chatActiveChat.test.jsx --select tests/chatEmptyChats.test.jsx --select tests/chatComposeStartCatalogue.test.jsx --select tests/chatComposerDraft.test.jsx --select tests/chatExports.test.js --select tests/chatExtensions.test.jsx --select tests/chatGeneratedTitle.test.jsx --select tests/chatGroupGrants.test.jsx --select tests/chatHostInput.test.jsx --select tests/chatLimitLinksSteps.test.jsx --select tests/chatLayoutIsolation.test.jsx --select tests/chatList.test.jsx --select tests/chatParallelStart.test.jsx --select tests/chatReplyCaptionWorkspace.test.jsx --select tests/chatReplyCost.test.jsx --select tests/chatReviewFixes.test.jsx --select tests/chatProtectedDisplay.test.jsx --select tests/chatSendContext.test.jsx --select tests/chatSummary.test.jsx --select tests/chatSourcesPanel.test.jsx --select tests/chatThread.test.jsx --select tests/chatTurnError.test.jsx --select tests/chatWorkspace.test.jsx --select tests/packageEntries.test.js`


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-35-T1 | T | pass | 2026-12-14 17:42 | .claude/scratch/acceptance-UCM-CHAT-35 @b422e81+4f96d69c; scope frontend, 2 tests, batched x3; shared batch wall 13.30s; reported test time 13.89s; files/classes: tests/chatEmptyChats.test.jsx 1.92s, tests/chatGeneratedTitle.test.jsx 2.25s, tests/chatList.test.jsx 2.34s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 0.82s, tests/chatWorkspace.test.jsx 5.91s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-35-T2 | T | pass | 2026-12-14 17:42 | .claude/scratch/acceptance-UCM-CHAT-35 @b422e81+4f96d69c; scope frontend, 2 tests, batched x3; shared batch wall 13.30s; reported test time 13.89s; files/classes: tests/chatEmptyChats.test.jsx 1.92s, tests/chatGeneratedTitle.test.jsx 2.25s, tests/chatList.test.jsx 2.34s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 0.82s, tests/chatWorkspace.test.jsx 5.91s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-35-T3 | T | pass | 2026-12-14 17:42 | .claude/scratch/acceptance-UCM-CHAT-35 @b422e81+4f96d69c; scope frontend, 2 tests, batched x3; shared batch wall 13.30s; reported test time 13.89s; files/classes: tests/chatEmptyChats.test.jsx 1.92s, tests/chatGeneratedTitle.test.jsx 2.25s, tests/chatList.test.jsx 2.34s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 0.82s, tests/chatWorkspace.test.jsx 5.91s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| CHAT35-V1 | V | pass | 2026-12-14 17:42 | .claude/scratch/acceptance-UCM-CHAT-35 | Analysis: At both widths, the question, answer and input sit within a centred column, with no separating line above the input. |
| CHAT35-V2 | V | pass | 2026-12-14 17:42 | .claude/scratch/acceptance-UCM-CHAT-35 | At both widths, the heading and input form a centred block without a divider between them. |
<!-- acceptance:end -->
