# UCM-CHAT-42 — Reading an answer aloud with the voice of the device

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: in every app with the shared chat a person can have a finished answer read aloud by the voice of their own device.
- Expected outcome:
  1. **One control per answer.** Below every completed answer with text stands a speaker, in one row with the sources entry when there is one. A click reads this answer; the control becomes "Stoppen". A click on it ends the reading, and the next click starts again from the beginning. Reading never starts by itself.
  2. **Only finished answers.** An answer that is being written, was interrupted, failed or was cancelled has no speaker. Archived and read-only chats have it.
  3. **Only voices of the device.** A voice is used only when the browser itself says that it works on the device (`localService` is exactly `true`). No text goes to a server for reading, neither ours nor another. Among the device's voices the choice follows the listening test of the prototype: natural voices before the old synthetic ones Apple lists beside them, then the usual region (de-DE, en-GB, fr-FR, sw-KE), then the default of the device.
  4. **The language of the answer decides,** not the language of the app. It is recognised in the browser for German, English, French and Swahili, without a new dependency. A text too short to tell uses the language of the app. A longer text that is none of the four has no speaker.
  5. **No voice, no control.** Without a fitting voice, or in a browser that cannot speak, the answer looks as today. Browsers report their voices late: the speaker appears as soon as they are there.
  6. **What is read is what is seen,** in its order: headings, paragraphs, lists, tables, link texts. A protected passage is read as its visible mark. The stored placeholder, Markdown signs, link addresses behind a link text and sources are not read. A long answer is read to its end; a number such as 2.4 stays one number.
  7. **One voice at a time.** Starting another answer ends the first. Reading ends when a dictation starts, before the microphone opens, on a change of chat, when the chat closes, on sign-out and when the page is left. Scrolling, new messages and older answers loading do not end it.
  8. **A failure is named.** When the browser does not speak, "Vorlesen hat nicht geklappt." stands beside the speaker and a new click tries again. A reading that never began counts as a failure, not as finished. Ending it on purpose is no failure.
  9. **Usable without a mouse and with a screen reader.** The control is a button with the name "Antwort vorlesen" or "Vorlesen stoppen", it keeps the focus when it changes, and a failure is announced.
  10. **Four languages** like the other chat texts: German, English, French, Swahili. The German wording of the prototype is binding.

## Scope + non-goals
- In scope: the answer area of the shared chat, the reading itself, the texts, the preview page, tests, `CHANGELOG.md`, version bump (minor). No switch and no property for the app: every app gets it with its next pin.
- Existing capabilities: visible answer from Markdown in `MarkdownReply`; end of dictation on chat change and sign-out in `useDictation`; sign-out signal in `sessionHook`. No code for speech output exists in either core or in an app.
- Decided by the operator on 27 and 28 December 2026: voice of the device, all apps, start and stop only, no control without a voice, the prototype as pinned after listening to it on their own devices.
- Replaces / removes: nothing.
- Deliberately keeps: the sources entry with its look and behaviour, the extra content an app adds below an answer, Retry and the error notes.
- Carried: none
- Non-goals: voices of a provider such as ElevenLabs, pause, speed, a choice of voice, marking the text while it is read, reading several answers in a row, reading questions or messages between people, a switch per app, any pin change in an app; the open findings of `ChatWorkspace.jsx`, `useDictation.js` and `chatTranslations.ts`.

## Tier · precondition / gate
- Tier: 2 (new logic in the frontend; no server, no permission, no data leaves the device). Effort: 4/10.
- Precondition: none. Dictation (UCM-CHAT-39) has landed.

## Risks
- Main risk: the browsers differ. Voices arrive late or without a signal (Safari on iPhone), a long text stops in the middle (Chrome), a muted tab ends every sentence at once without starting it. Outcomes 5, 6 and 8, T1.
- A voice that sends the text to a server is taken by mistake; answers can hold names and passages from interviews. Outcome 3, T1.
- A wrong guess of the language reads a text with a foreign voice. Outcome 4: rather no speaker than a wrong one.
- The answer area is used by every app, also without the workspace (jg-ferien). T3.
- Rollback: the previous pin.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/chat-read-aloud-prototype.html@8928df3`, section `#read-aloud-checklist`. One state alone: `?view=single&state=<state>` with `idle`, `reading`, `failed`, `no-voice`.
Covered screens: the row below a completed answer in these four states. Questions, answers and the sources entry are context. The heading and the listening test belong to the prototype only and are not built.
Adopted criteria: all of the checklist, that is READ-V1 to READ-V4 and READ-F1 to READ-F5. The F rows are proved by component tests (T1, T2) without a browser path. Colours, typeface and corners come from the theme of the app and are not compared.
Token deltas: none, drawn from the theme.

## Required evidence
- T1 (new file `tests/chatReadAloudVoice.test.js`): choice of the voice (local only, order of outcome 3, none), language of the text (each of the four, too short, another language), voices that arrive late with and without a signal, spoken text of outcome 6 (list, table, link, protected passage, 2.4), a long answer to its end, a reading that never began, a failure in the middle.
- T2 (new file `tests/chatReadAloud.test.jsx`): READ-F1 to READ-F5 and outcomes 1, 2, 7, 8 and 9 with a simulated speech output, every ending of outcome 7 on its own, and that scrolling and a new message do not end the reading.
- T3: existing tests of thread, workspace, dictation, exports and texts stay green (files in the protocol).
- V: READ-V1 to READ-V4 at 375 and 1280 px on the preview entry `chat-surface` with `?fixture=read-aloud-<state>`, in German, with a simulated speech output.
- The sound itself needs no further check: the operator heard the voices of their devices in the prototype on 28 December 2026, and the choice of the voice is the same (T1).

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Answer area:** `src/chat/ChatThread.jsx`, `Answer` (sources button with `CHAT_THREAD_SOURCES_ACTION_SX`, `renderAnswerExtra`, error notes). `ChatThread` is exported and used without the workspace in `jg-ferien/frontend/src/features/assistant/CreditClosedChat.jsx`.
- **Visible text:** `src/chat/MarkdownReply.jsx` (`MASK`, `ProtectedMark`, links, images, `MARKDOWN_LIMIT`), text `Chat.protectedMark`.
- **Voice order, late voices, end without start:** script of the prototype (`PLAIN`, `REGION`, `rank`, `load`, `speak`).
- **Start of a dictation:** `src/chat/useDictation.js`; composer and thread meet only in `src/chat/ChatWorkspace.jsx:1022`.
- **Sign-out:** `onSessionChange` in `src/offline/data/sessionHook.js:44`, used in `src/chat/useDictation.js:152`.
- **Texts:** `src/i18n/chatTranslations.ts` (de, en, fr, sw), checked by `tests/chatTranslations.test.js`; app language through `i18n.language`.
- **Icons and styles:** `@mui/icons-material`; style registry `src/chat/kitSxRegistry.js`; touch sizes in `src/theme/tokens.js`.
- **Preview:** `dev/chatSurfaceEntry.jsx`; example of simulated states `dev/chatDictationFixtures.jsx`.
- **Environment:** jsdom has no `speechSynthesis`; browsers start speech only from a click; `getVoices()` is empty at first.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 2 with frontend and new logic: requirements, engineering, tests and `ui_review`, one round.

## Verification

Acceptance protocol `work-orders/UCM-CHAT-42.acceptance.json`. The V rows run against the preview page (`dev/`, port 5140); this mode has no seeded stack, so they are judged by hand with application and prototype side by side and imported. No local run of the whole suite; the publish run does it, watch it.

## Register + commit

Per `AGENTS.md` → Finalize. The completion report names the published version. The apps take it with their next regular pin update.

## Gate record

Gate #1 approved by the operator 2026-12-28 (message in the Expertenchat "Spracheingabe für AI-Chats": "Übergeben und starten").

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-42-T1 | T | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 @326c423+b19441ee; scope frontend, 1 tests, batched x3; shared batch wall 21.94s; reported test time 21.29s; files/classes: tests/chatDictation.test.jsx 3.71s, tests/chatDictationRecorder.test.jsx 1.76s, tests/chatExports.test.js 0.00s, tests/chatProtectedDisplay.test.jsx 9.32s, tests/chatReadAloud.test.jsx 0.76s, tests/chatReadAloudVoice.test.js 0.10s, tests/chatSourcesPanel.test.jsx 0.35s, tests/chatThread.test.jsx 0.46s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.50s, tests/chatWorkspace.test.jsx 4.31s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-42-T2 | T | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 @326c423+b19441ee; scope frontend, 1 tests, batched x3; shared batch wall 21.94s; reported test time 21.29s; files/classes: tests/chatDictation.test.jsx 3.71s, tests/chatDictationRecorder.test.jsx 1.76s, tests/chatExports.test.js 0.00s, tests/chatProtectedDisplay.test.jsx 9.32s, tests/chatReadAloud.test.jsx 0.76s, tests/chatReadAloudVoice.test.js 0.10s, tests/chatSourcesPanel.test.jsx 0.35s, tests/chatThread.test.jsx 0.46s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.50s, tests/chatWorkspace.test.jsx 4.31s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-42-T3 | T | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 @326c423+b19441ee; scope frontend, 9 tests, batched x3; shared batch wall 21.94s; reported test time 21.29s; files/classes: tests/chatDictation.test.jsx 3.71s, tests/chatDictationRecorder.test.jsx 1.76s, tests/chatExports.test.js 0.00s, tests/chatProtectedDisplay.test.jsx 9.32s, tests/chatReadAloud.test.jsx 0.76s, tests/chatReadAloudVoice.test.js 0.10s, tests/chatSourcesPanel.test.jsx 0.35s, tests/chatThread.test.jsx 0.46s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.50s, tests/chatWorkspace.test.jsx 4.31s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| READ-V1 | V | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 | Speaker sits left of the sources entry in one row below both answers, icon on the text edge, at 375 and 1280. Differences from the prototype are the app shell, the composer and the kit icon drawing. |
| READ-V2 | V | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 | Stop pill with square icon and "Stoppen" is fully rounded, stands out left of the text and is not clipped; the second answer keeps its speaker, at 375 and 1280. |
| READ-V3 | V | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 | No speaker for the Swahili answer without a voice; only the sources entry, at 375 and 1280. |
| READ-V4 | V | pass | 2026-12-28 21:21 | .claude/scratch/acceptance-UCM-CHAT-42 | Red failure text beside the sources entry, speaker back at rest, at 375 and 1280. |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 14 green 14 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-42/frontend.json)
- Acceptance: 7 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-42.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 15 raised · 8 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-42-r1/collected.json)
- Findings not accepted: 50946949 none-for-rejected duplicate; 0c48d6d7 none-for-rejected incorrect; b73c592d none-for-rejected incorrect; 6d3e5b42 none-for-rejected by_design; 304a4ff0 none-for-rejected by_design; ea966f7b none-for-rejected incorrect; 24dda136 none-for-rejected by_design [Judgement: 50946949 repeats the word-mark finding; 0c48d6d7 rendered table cells carry no hidden text; b73c592d the answer element exists whenever its speaker does; 6d3e5b42 one small store for the page, renders are cheap; 304a4ff0 the second cancel is a guard and the timer ignores an ended reading; ea966f7b the theme gives the button its 40/44 px hit area; 24dda136 ending at the start of a dictation, before its notice, is the ordered behaviour]
- Carried: opened none; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: accurate
- Lessons learned: a turn box with `contentVisibility` clips whatever stands outside it, which jsdom cannot show (only the visual rows did, after the Orchestrator had wrongly rejected the reviewer's clipping finding); real browsers expose `speechSynthesis` as a getter, so a fixture has to define it; a writer without a shell leaves all test runs to the Orchestrator.
<!-- closeout:end -->

### Orchestrator notes

- Implementation and fix pass: claude/sonnet (claude_subscription; Codex was on quota hold), no shell, so every test run was the Orchestrator's. The Orchestrator wrote further edits itself (language word lists, start watchdog, styling, tests) and is named as author in the review.
- Added by the fix pass beyond the order: the German number words `eins` to `zehn` count towards German, so that a four-word answer such as "Die Zahl lautet vier." is recognised.
- Self-check after the review (no second round: 5 distinct accepted defects, no blocker): the second-answer test now requires every cancel before the first new piece; the clipping fix gives the turn box 8 px on each side (`CHAT_THREAD_TURN_SX`) and makes the control a pill. Both are fixes inside reviewed findings.
- `tests/themeCompleteness.test.js` has one new exemption with its reason: the control's pill radius deliberately differs from the theme's button radius, as in the prototype.
- Release: 5.23.0. Apps take it with their next regular pin update.