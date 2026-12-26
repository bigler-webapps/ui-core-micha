# UCM-CHAT-40 — One calm chat for all apps, with short model names

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: one chat that looks calm and clear in every app: one header, one input frame, short model names, a readable settings window, quiet failures.
- Design source: `work-orders/assets/assistant-chat-prototype.html@c9bd538`, a drawing confirmed by the operator on 2026-12-26. It shows three uses: Maana (side window, everything), Cinevia (full page, dark, chat list), jg-ferien (no chat list, model or settings).
- Binding acceptance criteria, as written in the prototype, visual ones at 375 and 1280 px: `CHAT-V1` to `CHAT-V13`, `CHAT-F1`, `CHAT-F2`, `CHAT-F3`.
- Short model names (emphasised by the operator): "Sonnet 5.5", "Opus 5.5", "Haiku 5.5", "Fable 5.1", "GPT-6 Luna", "GPT-6.1 Sol"; never an internal id such as `claude-sonnet-5-5`. One shared function serves the composer button, every row of the model picker, its accessible names and notices. A server label wins, without a leading "Claude", "Anthropic" or "OpenAI" and with its version; without a label, or with the id as label, the name is built from the id; an unknown id becomes readable words. The function is a new public export of the chat entry (model id or label in, short name out), so apps can use it outside the chat.
- Expected outcome:
  - One composer for the compact and the standard layout. `composerLayout` stays an accepted prop without effect.
  - What an app hides (chat list, model, permissions) leaves no empty row. With neither model nor permissions the composer is one line.
  - The button that opens the settings carries the host's text, else "Einstellungen"; it is the only way there.
  - Settings window: title "Einstellungen für diesen Chat"; header and buttons stay while scrolling; section buttons "Alle wählen" / "Alle abwählen"; the reason an item is unavailable is readable text; saving closes, a failed save keeps the window and the selection; an opt-in host slot for a link at the end.
  - `[MASKED]` in an answer shows as a grey mark "geschützt"; the stored text is unchanged.
  - A failed answer is a quiet bordered note. After the notice `protected_history_unverified` it shows the reason and "In neuem Chat fragen" (new chat, question as unsent draft; only where the app allows choosing chats), no Retry. Other failures keep Retry.
  - Host slots `renderEmptyChat`, `renderTurnError`, `renderAnswerExtra` keep priority. The close button of a side window is an opt-in host slot in the header.
  - Readable in a dark theme; colours and type come from the host theme.
- Existing capabilities: `ChatWorkspace`, its host slots, the chat translation catalogue, `GrantsBody`.

## Scope + non-goals
- In scope: the shared chat in `src/chat`, its settings window, translations in every language of the catalogue, tests, version 5.19.0 with a note for consuming apps in the changelog.
- Replaces / removes: the gear and its number; the separate look of the standard composer; the red alert area for a failed answer; version-less model names.
- Deliberately keeps: row menu and archive of the chat list, contents of the model picker apart from the names, sources view, dictation, proposal cards, archived chats, balance and long-chat notices; which permissions exist and how they are stored.
- Explicit non-goals / do-not-touch: the server; storing the refusal reason (after a reload the general note shows); the external AI consent page, which keeps today's look although it shares `GrantsBody`; the model column in `src/billing/OperatorOverview.jsx`; the apps (each adopts with its own pin bump and order).
- Carried: none

## Tier · precondition / gate
- Tier: 2. No permission decision changes; if one has to, stop and report.
- Effort: 6/10.
- Precondition: the ui-core-micha checkout is free.

## Risks
- Every app that uses the chat (Cinevia, cockpit, hram, jg-ferien, maana, survey_app) gets the new look with its next core update.
- `GrantsBody` is shared with the consent page, which must not change.
- The refusal notice belongs to the running turn only; it must not mark an earlier or a later failure.

## Required evidence
- Tests to add or extend: the files named in the acceptance protocol, among them a new `tests/chatModelName.test.js` with the released ids, the OpenAI ids and one unknown id. Tests that pin a version-less model label are changed to the short name with version.
- `CHAT-V1` to `CHAT-V13` side by side with the prototype at 375 and 1280 px in the dev harness, with a fixture per drawn state.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Workspace, header, turn frames, usage-limit notice: `src/chat/ChatWorkspace.jsx` (`composerLayout` at 978-987)
- History and failed answer: `src/chat/ChatThread.jsx`; answer text: `src/chat/MarkdownReply.jsx`
- Composer: `src/chat/ChatComposer.jsx`
- Settings window: `src/chat/ChatGroupGrants.jsx`; `GrantsBody` at `src/externalAi/ConsentControls.jsx:52`, also used by `src/externalAi/ExternalAiConsent.jsx:61`
- Model names: `src/chat/ModelPicker.jsx:71-75,130-143,179`
- Texts: `src/i18n/chatTranslations.ts`; export surface: `src/entries/chat.js`
- Docs and version: `CHANGELOG.md`, `package.json`
- Visual check: the dev harness on port 5140, scene `#chat-surface`, fixtures named in the acceptance protocol

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 2: requirements, engineering, tests, `ui_review`.

## Verification

Run `work-orders/UCM-CHAT-40.acceptance.json` and the two-width side-by-side against the pinned prototype; V rows are judged manually and imported: the dev harness declares no synthetic seed, so the runner cannot judge them itself. Run the whole ui-core-micha suite once before landing: the publishing run executes it.

## Register + commit

Row UCM-CHAT-40. The push to `main` publishes 5.19.0. Name the published version in the completion report.

## Gate record

Gate #1 approved by the operator 2026-12-26 (chat answer "Ja, starten" to the question whether UCM-CHAT-40 is released and the Orchestrator started). The approval covers, as named before the question: the drawing as its own file beside `app-prototype.html`, the consent page staying as it is, one order instead of two, and publishing 5.19.0.

## Completion
