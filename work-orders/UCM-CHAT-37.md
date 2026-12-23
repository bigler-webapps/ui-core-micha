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
