# UCM-CHAT-37 - The shared chat fits into a window of the app, and a message can be prepared

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: An app can show the shared chat as its own plain window: without a choice of the model, without the title row and the list of chats, with its own start and its own words in the field. Today these parts always appear.
- Expected outcome: jg-ferien builds its one assistant (JG-AI-16, JG-AI-17) on the shared chat. Every other app looks and works exactly as before.
- Existing capabilities: `ChatWorkspace` with `sendRequest`, `composerPrefill`, `composerLayout="compact"`, `renderAnswerExtra`, `renderTurnError`, `activeChatId`; `Composer` of the messages. All additions are optional inputs.

## Scope + non-goals
- In scope, binding criteria:
  - **F01** No choice of the model: with the option on, the model button does not appear in either layout of the field. The chat uses the default the server gives, or the choice stored for the chat. A model that is no longer released leads to the default, not to a dead end.
  - **F02** Credit used up: with the choice hidden, the notice offers no change of the model and no other way to open the choice exists, also not by keyboard.
  - **F03** No permission control: with the option on, the control for the permissions of a chat does not appear. What the server allows does not change.
  - **F04** Only the conversation: with the option on, the title row, the button and drawer for the list of chats and the button Neuer Chat of that row do not appear. The app chooses the chat with `activeChatId`. A lost connection is still shown.
  - **F05** Own start: the app can give the content of a chat without messages; it can send a question from it. The field stands at the lower edge then, not in the middle. Without that content the start looks as today.
  - **F06** Own words: the app can give the placeholder and the accessible name of the field; without them today's text stays.
  - **F07** Prepared message: the app can give the `Composer` of the messages a text for a conversation. It appears in the field once, can be changed, and is sent only by the person. A text already typed is never overwritten; the app learns whether its text was taken. Changing the conversation does not carry it along.
  - **F08** Nothing else changes: without the new inputs every app has the same view, the same calls and the same exports.
- Explicit non-goals / do-not-touch:
  - No card for proposals. jg-ferien builds the first one; it moves here when a second app needs it.
  - No list of chats in a new look, no change of the server's contract, no change of `ModelPicker` or `ChatGroupGrants` themselves.
  - The open rows b18b2a77 (UCM-CHAT-33) and 9b7b16f8 (UCM-BILL-18) for the same files.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (additive options with new logic in a shared core, no change of a default). Effort: 3/10.
- Precondition: none.

## Risks
- An option must not hide a state the person needs: a lost connection, a failed answer and a closed field stay visible in the plain window.
- A hidden choice must not change which model is asked for. F01 is checked by what is sent, not only by what is seen.

## Required evidence
- T1 `tests/chatPlainWindow.test.jsx` (new): F01 to F06, each option alone and all together, in both layouts of the field, with a stored, a missing and a withdrawn model; reconnecting and failed answers.
- T2 `tests/chatWorkspace.test.jsx`, `tests/chatCompactComposer.test.jsx`, `tests/chatPicker.test.jsx`, `tests/chatGroupGrants.test.jsx`, `tests/chatEmptyChats.test.jsx`, `tests/chatExports.test.js`: F08, unchanged.
- T3 `tests/messagingComposer.test.jsx`: F07, with an empty field, a typed text, a changed conversation and the same text given again; the existing cases unchanged.
- No V rows: without the options nothing changes, and the look with them is judged in JG-AI-16.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Chat window: `src/chat/ChatWorkspace.jsx` (inputs near `:80`, `noticeFor` near `:893`, title row near `:948`, empty chat centred near `:957`, `ChatComposer` with `permissions` and `actions` near `:963`, drawer of the list at the end).
- Field: `src/chat/ChatComposer.jsx:110-111` (placeholder and accessible name from `Chat.message`), compact layout in the same file.
- Thread: `src/chat/ChatThread.jsx`. Permissions: `src/chat/ChatGroupGrants.jsx`. Model: `src/chat/ModelPicker.jsx`, `initialEffort`.
- Messages: `src/messaging/Composer.jsx:47-51` (text only as local state).
- Exports `src/entries/chat.js`, `src/index.js`. Documentation: JSDoc of both components, `README.md:290-310`, `CHANGELOG.md`.
- Consumers with the shared chat (read only): `cockpit`, `hram`, `jg-ferien` and others.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 2 with new logic and frontend: requirements, engineering, tests, `ui_review`. No security review.

## Verification

Affected set; acceptance protocol `work-orders/UCM-CHAT-37.acceptance.json`.

## Register + commit

Row UCM-CHAT-37. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm; it can take some minutes to appear.

## Gate record

Gate #1 approved by the operator 2026-12-23 (JG Expertenchat, answer "Ja, freigeben" to the release of UCM-CHAT-37, JG-AI-16 and JG-AI-17 in this order)

## Completion

Part B: accurate

Lessons learned: a first pass rebuilt the whole model selection for a hidden picker; naming "keep the existing path, add only the hidden case" in the brief avoids that. Guarding a send success against a changed conversation also needs a decision for the error path.

Deviation from F08: on the messaging `Composer` a send that finishes after the conversation was changed no longer clears the field, the files or the reply target now shown, also without the new inputs (needed for F07, stated in CHANGELOG 5.7.0). The error path is unchanged.

Self-check after the closing review round: one test assertion in `tests/chatPlainWindow.test.jsx` corrected (finding 7d14c9a7); test only, one line; 14 affected files (206 tests) and T1-T3 rerun green.

Not browser-verified (library change, no V rows).


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-37-T1 | T | pass | 2026-12-23 09:56 | .claude/scratch/acceptance-UCM-CHAT-37 @854541f+e0495f8d; scope frontend, 1 tests, batched x3; shared batch wall 18.61s; reported test time 13.73s; files/classes: tests/chatCompactComposer.test.jsx 0.65s, tests/chatEmptyChats.test.jsx 1.00s, tests/chatExports.test.js 0.00s, tests/chatGroupGrants.test.jsx 1.50s, tests/chatPicker.test.jsx 0.50s, tests/chatPlainWindow.test.jsx 3.48s, tests/chatWorkspace.test.jsx 5.67s, tests/messagingComposer.test.jsx 0.93s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-37-T2 | T | pass | 2026-12-23 09:56 | .claude/scratch/acceptance-UCM-CHAT-37 @854541f+e0495f8d; scope frontend, 6 tests, batched x3; shared batch wall 18.61s; reported test time 13.73s; files/classes: tests/chatCompactComposer.test.jsx 0.65s, tests/chatEmptyChats.test.jsx 1.00s, tests/chatExports.test.js 0.00s, tests/chatGroupGrants.test.jsx 1.50s, tests/chatPicker.test.jsx 0.50s, tests/chatPlainWindow.test.jsx 3.48s, tests/chatWorkspace.test.jsx 5.67s, tests/messagingComposer.test.jsx 0.93s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-37-T3 | T | pass | 2026-12-23 09:56 | .claude/scratch/acceptance-UCM-CHAT-37 @854541f+e0495f8d; scope frontend, 1 tests, batched x3; shared batch wall 18.61s; reported test time 13.73s; files/classes: tests/chatCompactComposer.test.jsx 0.65s, tests/chatEmptyChats.test.jsx 1.00s, tests/chatExports.test.js 0.00s, tests/chatGroupGrants.test.jsx 1.50s, tests/chatPicker.test.jsx 0.50s, tests/chatPlainWindow.test.jsx 3.48s, tests/chatWorkspace.test.jsx 5.67s, tests/messagingComposer.test.jsx 0.93s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 14 green 14 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-37/frontend.json)
- Acceptance: 3 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-37.md, acceptance block)
- Review: agy/gemini-helium-medium, claude/haiku · lenses: requirements, engineering, tests, ui_review · 72 raised · 33 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-37-r1/collected.json, .claude/scratch/review-UCM-CHAT-37-r2/collected.json)
- Findings not accepted: e26936d5 none-for-rejected by_design; ee624eb2 none-for-rejected duplicate; e0a2ece7 none-for-rejected other; d48b54e2 none-for-rejected out_of_scope; a833df1a none-for-rejected by_design; d5e86db7 none-for-rejected out_of_scope; 0c8374a2 none-for-rejected incorrect; 0689f547 none-for-rejected by_design; 7137870b none-for-rejected other; 9a87b901 none-for-rejected by_design; e9f92259 none-for-rejected by_design; 115283f6 none-for-rejected incorrect; 83c93c04 none-for-rejected other; b6f47547 none-for-rejected other; 72fd2f50 none-for-rejected other; acc71d11 none-for-rejected by_design; fffd9ed5 none-for-rejected by_design; ea3f758c none-for-rejected by_design; d44addc5 none-for-rejected other; 4dacb831 none-for-rejected by_design; 80e58163 none-for-rejected by_design; a4d1b4b6 none-for-rejected out_of_scope; 4e07bf9b none-for-rejected by_design; 0396de8e none-for-rejected incorrect; f11ebbc6 none-for-rejected by_design; 7d455231 none-for-rejected other; fbc9e102 none-for-rejected by_design; d1c9b209 none-for-rejected other; 7d3ffd71 none-for-rejected by_design; 7d5ee52c none-for-rejected other; 5497d0d3 none-for-rejected other; 6c550100 none-for-rejected other; db5fe367 none-for-rejected other; de6bde67 none-for-rejected other; b2d0d8b3 none-for-rejected other; 0f006b48 none-for-rejected by_design; bde52f33 none-for-rejected incorrect; 799c8180 none-for-rejected other; c92aef27 none-for-rejected by_design [Judgement: add per-finding reason text]
- Carried: opened acdbdb3d, 275a83ab, 335972e9, a4144a11, e7f5cd6c, 827b1af3; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, claude/haiku
- Part B: accurate | errors: ...
- Lessons learned: JUDGEMENT: add lessons learned
<!-- closeout:end -->