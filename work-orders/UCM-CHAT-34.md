# UCM-CHAT-34 — Chat surface redesign and generated titles

# A. Envelope

## Goal and expected outcome

- Goal: the shared chat surface follows the pinned prototype: a quiet thread without per-answer model lines, one place for an answer's sources and tools, one send/stop button with the model control below the input, a remodelled chat list, and the title DCM-CHAT-42 generates after the first answer, shown without reload.
- Expected outcome, at 375 and 1280 px, in both composer layouts:
  - Thread: no reply caption, no model-change divider. Below a finished answer with sources or tool steps sits one quiet trigger with counts; it opens a "Sources and tools" panel at the right edge (1280) or a bottom sheet (375) with the answer's sources (name, folder, full reference on hover) and tool steps in order. One answer at a time; Close or another trigger changes it. With a host side panel, the sources panel takes that column while open. The running tool status stays inside the answer while it is written.
  - Composer: one round button at the right of the input. It sends, is disabled for an empty input, an archived chat, a lost connection or a reached limit, and becomes Stop while an answer runs. The model control (the existing `ModelPicker`, its content unchanged) sits below the input on the right. On the left of the same row sit, in this order, the host context (compact layout) and the chat permissions control: one icon with the number of permission groups switched on, shown only where the app supports chat permissions, opening the shipped "Chat permissions" dialog (`ChatGroupGrants`, content and saving unchanged); the count follows a save. Usage meter and notices stay above the input.
  - Empty chat: the heading "How can I help?" with the composer centred below it.
  - Chat list: a quiet "New chat" row at the top; active chats grouped by `updated_at` under "Today", "Yesterday", "Previous 7 days" and "Older" in the user's time zone; one line per chat; the "…" menu appears on hover or focus at 1280 and always at 375. Rename edits in place (Enter saves, Escape cancels, empty keeps the old title). Archive, Restore and the shipped delete confirmation as today. "Archived" with its count opens a separate archived list with a back control. At 1280 the list can be hidden and shown again; while hidden, the list button and "New chat" sit in the top bar. At 375 the list opens as a drawer from a menu button in the top bar and closes on selection.
  - Archived chat: read-only thread, and in place of the composer a bar with the "Archived" chip and Restore.
  - Generated title: on the `{"type": "chat", "chat": {...}}` socket frame (DCM-CHAT-42) the chat with that id takes the delivered title in list, archived list and top bar. A delivered automatic title never replaces a local user title. A chat not open when its title arrives shows it at the next list load.
  - Dev harness entries render the V states below with synthetic data in the prototype's theme.
- Existing capabilities: `ChatWorkspace`, `ChatList`, `ChatThread`, `ChatComposer`, `ModelPicker` in `src/chat`; translations in `src/i18n/chatTranslations.ts` (reuse `Chat.sources`, `Chat.toolSteps`, `Chat.emptyTitle`, `Chat.deleteConfirm`); the dev harness in `dev/entries.jsx`; chat `updated_at` and `title_source` from the DCM chat API.

## Scope + non-goals

- Replaces / removes: the reply caption under answers and the `showReplyCaption` behaviour (the prop is accepted and ignored); the model-change divider; source chips and tool-step chips under answers; the outlined Stop plus Send pair of the standard composer; the model control inside the input row or the context row; the chat permissions button in the top bar (it moves below the input); the filled "New chat" button; the collapsible archived section; the rename dialog; the archived caption under the thread and the Archived chip and Restore button in the top bar; translation keys used only by these.
- Deliberately keeps: the model picker's content and behaviour; the delete confirmation; usage meter, composer notice and long-chat notice; the chat permissions dialog with its object selection, policy captions, reauthorize hint, states and revision-checked save (UCM-CHAT-28); the Reconnecting chip in the top bar; load older, load more; summary toggle; `renderAnswerExtra`, `renderTurnError`, `renderComposerExtra`, `renderComposerContext`, `sidePanel`; interrupted chip with Retry; error and limit notices; the states without a selected chat, without a model and unavailable.
- Non-goals: server changes (DCM-CHAT-42); title generation; new picker content; animation; changes in consumer apps. No exported name is removed. No version bump in this WO.
- Carried: none

## Tier and prerequisites

Tier 3 · Effort: 7/10 · shared core, visible in every consumer app (cockpit, hram, maana, jg-ferien, survey_app, Cinevia). The generated-title part needs DCM-CHAT-42 landed; everything else does not.

## Risks

- Consumers with the compact layout and host context (hram, maana) see the model control move below the input.
- A stale title frame overwriting a user rename; covered by the `title_source` rule.
- Date grouping across midnight and time zones.

## Mandatory prototype acceptance criteria

Prototype: `ui-core-micha/work-orders/assets/app-prototype.html@edbe4e2`, scene `?scene=chat-surface`, checklist "Acceptance checklist · chat surface". Everything inside the two frames is screen text; the "Show app slots" outlines and their labels are a review layer showing where host apps add content, not screen content.
Covered screens: chat list (sidebar, drawer, archived view), thread (finished, streaming, interrupted answers, sources panel and sheet), composer (idle, sending, running; model control; chat permissions entry and dialog), empty chat, archived chat, generated title.
Adopted criteria: UCM-CHAT-ANS-1 to ANS-6, UCM-CHAT-CMP-1 to CMP-3, UCM-CHAT-LIST-1 to LIST-5, with the expected results stated there. Copy list: as in the prototype; new keys only for "Sources and tools", the trigger counts, "Today", "Yesterday", "Previous 7 days" and "Older". Token deltas: none, drawn from the theme.

## Required evidence

- UCM-CHAT-34-T1 (frontend) — thread: no caption or divider whatever `showReplyCaption` says; trigger counts and absence; panel and sheet content, single selection, Close; host side panel covered and restored; running tool status. Update `tests/chatThread.test.jsx`, `tests/chatReplyCost.test.jsx`, `tests/chatReplyCaptionWorkspace.test.jsx`; new `tests/chatSourcesPanel.test.jsx`.
- UCM-CHAT-34-T2 (frontend) — composer in both layouts: one action button with send, disabled and stop states; Enter and Shift+Enter; model control below the input, host context and chat permissions control beside it; the permissions control is absent where unsupported, opens the dialog and shows the saved count. Update `tests/chatCompactComposer.test.jsx`, `tests/chatComposerDraft.test.jsx`, `tests/chatGroupGrants.test.jsx`.
- UCM-CHAT-34-T3 (frontend) — list: date groups at day boundaries, inline rename (save, cancel, empty), archive and restore, archived view, delete confirmation, hide and show at 1280, drawer at 375. Update `tests/chatList.test.jsx`, `tests/chatEmptyChats.test.jsx`, `tests/chatActiveChat.test.jsx`.
- UCM-CHAT-34-T4 (frontend) — generated title: the `chat` frame updates list and top bar, keeps a user title, touches only its chat; new `tests/chatGeneratedTitle.test.jsx`, plus `tests/chatSocket.test.jsx`.
- UCM-CHAT-34-T5 (frontend) — translations and exports: `tests/chatTranslations.test.js`, `tests/chatExports.test.js`, `tests/packageEntries.test.js`.
- CHAT-V1 to CHAT-V3 in the dev harness at 375 and 1280 against the pinned scene: answer with sources panel or sheet open; chat list with date groups (drawer at 375); empty chat.

## B. Implementation map

- Thread: `src/chat/ChatThread.jsx:30` (source chips), `:44` (answer, caption at `:69`, tool steps at `:65`), `:158` (empty title), `:168` (divider).
- Composer: `src/chat/ChatComposer.jsx:71` (both layouts), `:110` (compact), `:134` (standard).
- List: `src/chat/ChatList.jsx:13`.
- Workspace: `src/chat/ChatWorkspace.jsx:498` (socket frames), `:664` (chat updates), `:765` (list wiring), `:802` (grid, top bar, side panel, drawers).
- Picker anchor only: `src/chat/ModelPicker.jsx`.
- Permissions entry point only: `src/chat/ChatGroupGrants.jsx` (trigger and its placement; dialog unchanged).
- Translations: `src/i18n/chatTranslations.ts`.
- Harness: `dev/entries.jsx:950` (fixture switch), `dev/mockTransport.jsx`, `dev/fixtures.js`.
- Evidence: the test files named under Required evidence.
- Visual spec: `work-orders/assets/app-prototype.html` scene `chat-surface`.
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

Use the configured `implementation` entry and the native or CLI adapter in `orchestrate-codex`. The generated-title part (T4, LIST-5) waits for DCM-CHAT-42; check the frame shape in its completion record. The rest may land before it.

## Verification

Run `work-orders/UCM-CHAT-34.acceptance.json` (T rows through `tests.py --repo ui-core-micha --scope frontend --wo UCM-CHAT-34`, V rows in the harness at port 5140) and the rendered two-width side-by-side against `app-prototype.html@edbe4e2?scene=chat-surface`. The scene loads only through `?scene=chat-surface`. The V rows are not judge-eligible (static Vite harness, no seeded app scope): import the verdicts manually after the side-by-side, as for UCM-CHAT-28.

## Gate record

2026-12-14 — Operator request in the BCO Expertenchat: set the chat title automatically after the first turn.
2026-12-14 — Scope widened by the operator in the BCO Expertenchat ("Gut, machst du mir auch das UCM-WO für den neuen Prototyp und den neuen Titel fertig"): the chat surface redesign of the prototype scene `chat-surface` joins this WO. Earlier operator directions in the same chat: no model or token line under answers, no model-change divider, no model line in an empty chat, a dedicated place for tools and sources, one send/stop button, orientation on the Claude desktop app, a remodelled chat list, an operable prototype ("Ja, viel besser").
2026-12-14 — Operator decisions in the BCO Expertenchat: sources and tools in a side panel, chosen from three drawn variants ("A · Seitenpanel"); chat permissions integrated into the chat surface ("Und kannst du auch die erlaubten Werkzeuge in den Protoyp integrieren?"), entry point below the input, dialog as shipped.
Gate #1 approved by the operator 2026-12-14 (BCO Expertenchat: "Freigeben, Übergabetext").

## Completion

2026-12-14. Part B: accurate. The harness entry delegates to dev/chatSurfaceEntry.jsx. DCM-CHAT-42 landed on django-core-micha main at 2e72f92 and confirmed a chat frame containing one list result. No release, dependency or consumer edits.

- Codex gpt-6.1-terra medium returned a partial diff. Same-WO continuation at high for incomplete work and the high fix_blocker pass also left gaps. The Orchestrator completed fixture data, translation cleanup, day grouping and test coverage after the one fix dispatch. Worker reports of an open register referred to this WO's own status change.
- Both independent rounds ran envelope, regression, tests, sec_review and ui_review on codex/gpt-6.1-terra and duplication on codex/gpt-6-luna. R1 had 12 reports, 10 accepted before deduplication. Fixed standalone access, touch rename, reference access, date, rename and title coverage. R2 had 8 reports, 6 accepted and recorded in carried.md. Both rounds rejected two regression reports about expressly removed captions and dividers. No blockers. Security and duplication reported no findings. The Orchestrator checked source selection against current chat and turns, title-only frame application, user-title protection and unchanged revision-checked grant saving.
- ANS-1 to ANS-5 map to T1 and V1, ANS-6 to T2 and V3. CMP-1 to CMP-3 map to T2, V3 and the affected picker, limit and grant tests. LIST-1 to LIST-4 map to T3, V2 and the layout checks in chatGeneratedTitle.test.jsx. LIST-5 maps to T4 including the archived view. T5 covers translations and exports.
- Compared the synthetic workspace on port 5140 against edbe4e2 scene chat-surface at 375 and 1280. V2 setup selects the only visible Chats button in the pinned scene. Read-only codex/gpt-6.1-terra judged the six pairs and the verdicts were imported. All eight rows passed. Final affected set on 31a560d+a8471f03 passed 303 tests across 36 files.

Evidence commands from webapps

```text
python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/tests.py" --repo ui-core-micha --scope frontend --wo UCM-CHAT-34 --select tests/chatActiveChat.test.jsx --select tests/chatApi.test.js --select tests/chatCompactComposer.test.jsx --select tests/chatComposerDraft.test.jsx --select tests/chatComposeStartCatalogue.test.jsx --select tests/chatDriverNames.test.jsx --select tests/chatEmptyChats.test.jsx --select tests/chatExports.test.js --select tests/chatExtensions.test.jsx --select tests/chatGeneratedTitle.test.jsx --select tests/chatGrantLocaleRefresh.test.jsx --select tests/chatGroupGrants.test.jsx --select tests/chatGroupReauthorization.test.jsx --select tests/chatHostInput.test.jsx --select tests/chatLayoutIsolation.test.jsx --select tests/chatLimitLinksSteps.test.jsx --select tests/chatList.test.jsx --select tests/chatManagedFamilies.test.jsx --select tests/chatObjectScope.test.jsx --select tests/chatParallelStart.test.jsx --select tests/chatPicker.test.jsx --select tests/chatPickerCompact.test.jsx --select tests/chatPickerLevels.test.jsx --select tests/chatProtectedDisplay.test.jsx --select tests/chatReplyCaptionWorkspace.test.jsx --select tests/chatReplyCost.test.jsx --select tests/chatReviewFixes.test.jsx --select tests/chatSendContext.test.jsx --select tests/chatSocket.test.jsx --select tests/chatSourcesPanel.test.jsx --select tests/chatSummary.test.jsx --select tests/chatThread.test.jsx --select tests/chatTranslations.test.js --select tests/chatTurnError.test.jsx --select tests/chatWorkspace.test.jsx --select tests/packageEntries.test.js
python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/acceptance.py" --repo ui-core-micha --wo UCM-CHAT-34 --ids CHAT-V1 CHAT-V2 CHAT-V3
python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/acceptance.py" --repo ui-core-micha --wo UCM-CHAT-34 --record-verdicts .claude/scratch/ucm34-verdicts.txt
python -I "C:/Users/Micha Bigler/Documents/webapps/.claude/scripts/acceptance.py" --repo ui-core-micha --wo UCM-CHAT-34 --ids UCM-CHAT-34-T1 UCM-CHAT-34-T2 UCM-CHAT-34-T3 UCM-CHAT-34-T4 UCM-CHAT-34-T5
```


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-34-T1 | T | pass | 2026-12-14 16:57 | .claude/scratch/acceptance-UCM-CHAT-34 @31a560d+a8471f03; scope frontend, 4 tests, batched x5; shared batch wall 48.18s; reported test time 68.18s; files/classes: tests/chatActiveChat.test.jsx 3.30s, tests/chatCompactComposer.test.jsx 1.93s, tests/chatComposerDraft.test.jsx 2.77s, tests/chatEmptyChats.test.jsx 2.72s, tests/chatExports.test.js 0.00s, tests/chatGeneratedTitle.test.jsx 2.98s, tests/chatGroupGrants.test.jsx 3.75s, tests/chatList.test.jsx 2.93s, tests/chatReplyCaptionWorkspace.test.jsx 1.16s, tests/chatReplyCost.test.jsx 0.39s, tests/chatSocket.test.jsx 0.08s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 1.11s, tests/chatTranslations.test.js 0.05s, tests/packageEntries.test.js 44.39s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-34-T2 | T | pass | 2026-12-14 16:57 | .claude/scratch/acceptance-UCM-CHAT-34 @31a560d+a8471f03; scope frontend, 3 tests, batched x5; shared batch wall 48.18s; reported test time 68.18s; files/classes: tests/chatActiveChat.test.jsx 3.30s, tests/chatCompactComposer.test.jsx 1.93s, tests/chatComposerDraft.test.jsx 2.77s, tests/chatEmptyChats.test.jsx 2.72s, tests/chatExports.test.js 0.00s, tests/chatGeneratedTitle.test.jsx 2.98s, tests/chatGroupGrants.test.jsx 3.75s, tests/chatList.test.jsx 2.93s, tests/chatReplyCaptionWorkspace.test.jsx 1.16s, tests/chatReplyCost.test.jsx 0.39s, tests/chatSocket.test.jsx 0.08s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 1.11s, tests/chatTranslations.test.js 0.05s, tests/packageEntries.test.js 44.39s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-34-T3 | T | pass | 2026-12-14 16:57 | .claude/scratch/acceptance-UCM-CHAT-34 @31a560d+a8471f03; scope frontend, 3 tests, batched x5; shared batch wall 48.18s; reported test time 68.18s; files/classes: tests/chatActiveChat.test.jsx 3.30s, tests/chatCompactComposer.test.jsx 1.93s, tests/chatComposerDraft.test.jsx 2.77s, tests/chatEmptyChats.test.jsx 2.72s, tests/chatExports.test.js 0.00s, tests/chatGeneratedTitle.test.jsx 2.98s, tests/chatGroupGrants.test.jsx 3.75s, tests/chatList.test.jsx 2.93s, tests/chatReplyCaptionWorkspace.test.jsx 1.16s, tests/chatReplyCost.test.jsx 0.39s, tests/chatSocket.test.jsx 0.08s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 1.11s, tests/chatTranslations.test.js 0.05s, tests/packageEntries.test.js 44.39s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-34-T4 | T | pass | 2026-12-14 16:57 | .claude/scratch/acceptance-UCM-CHAT-34 @31a560d+a8471f03; scope frontend, 2 tests, batched x5; shared batch wall 48.18s; reported test time 68.18s; files/classes: tests/chatActiveChat.test.jsx 3.30s, tests/chatCompactComposer.test.jsx 1.93s, tests/chatComposerDraft.test.jsx 2.77s, tests/chatEmptyChats.test.jsx 2.72s, tests/chatExports.test.js 0.00s, tests/chatGeneratedTitle.test.jsx 2.98s, tests/chatGroupGrants.test.jsx 3.75s, tests/chatList.test.jsx 2.93s, tests/chatReplyCaptionWorkspace.test.jsx 1.16s, tests/chatReplyCost.test.jsx 0.39s, tests/chatSocket.test.jsx 0.08s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 1.11s, tests/chatTranslations.test.js 0.05s, tests/packageEntries.test.js 44.39s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-34-T5 | T | pass | 2026-12-14 16:57 | .claude/scratch/acceptance-UCM-CHAT-34 @31a560d+a8471f03; scope frontend, 3 tests, batched x5; shared batch wall 48.18s; reported test time 68.18s; files/classes: tests/chatActiveChat.test.jsx 3.30s, tests/chatCompactComposer.test.jsx 1.93s, tests/chatComposerDraft.test.jsx 2.77s, tests/chatEmptyChats.test.jsx 2.72s, tests/chatExports.test.js 0.00s, tests/chatGeneratedTitle.test.jsx 2.98s, tests/chatGroupGrants.test.jsx 3.75s, tests/chatList.test.jsx 2.93s, tests/chatReplyCaptionWorkspace.test.jsx 1.16s, tests/chatReplyCost.test.jsx 0.39s, tests/chatSocket.test.jsx 0.08s, tests/chatSourcesPanel.test.jsx 0.64s, tests/chatThread.test.jsx 1.11s, tests/chatTranslations.test.js 0.05s, tests/packageEntries.test.js 44.39s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| CHAT-V1 | V | pass | 2026-12-14 16:54 | .claude/scratch/acceptance-UCM-CHAT-34 | Both widths show the answer, trigger, two documents, tool and Close control; no model name or token count appears below the answer. |
| CHAT-V2 | V | pass | 2026-12-14 16:54 | .claude/scratch/acceptance-UCM-CHAT-34 | Both widths show New chat, all four groups, single-line chat entries, the highlighted chat and Archived with its count. |
| CHAT-V3 | V | pass | 2026-12-14 16:54 | .claude/scratch/acceptance-UCM-CHAT-34 | Both widths show the heading above the centred input, a round send button, permissions with count on the left, and model with effort on the right. |
<!-- acceptance:end -->
