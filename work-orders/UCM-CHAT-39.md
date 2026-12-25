# UCM-CHAT-39 — Dictation in the shared chat: microphone, recording and draft

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: in every app that switches it on, a person can speak a chat message, sees it as a draft, corrects it and sends it as usual.
- Expected outcome:
  1. **Shown only where it works.** The microphone stands beside Send inside the input frame when `GET /assistant/status/` answers `dictation.available: true` with a provider this package knows, and the browser can record. In every other case, also with an older server, the chat looks and behaves as today. While a new chat is not yet stored, the microphone is disabled.
  2. **Told before the first recording.** The first time, a notice above the input names ElevenLabs, the USA and that the recording may be stored there. Nothing is recorded and the browser is not asked for the microphone before "Aufnahme starten". After that, dictation starts directly for this account in this browser. If the browser storage is cleared or the provider changes, the notice comes again.
  3. **Recording.** The input frame shows the state, elapsed and maximum time, Cancel and Stop. Text typed before stays visible and cannot be changed or sent meanwhile. In the last ten seconds the remaining seconds are shown; at the maximum the recording stops by itself and is converted.
  4. **The text becomes a draft.** It is added to the end of the draft, with a space if needed; the cursor stands at its end. Nothing is ever sent without Send. The chat sends the text exactly like a typed one.
  5. **Cancel always works,** also during conversion and with Escape, and leaves the draft exactly as it was.
  6. **Problems are named** in the words of the prototype: microphone blocked, no speech recognised, conversion failed, AI limit reached (`monthly_cap_reached`, `insufficient_tokens`). Every other refusal counts as a failed conversion. Where a new attempt can help, "Erneut aufnehmen" starts it. The input stays usable and keeps its text. A failed upload is never repeated by itself.
  7. **The microphone is released at once** on Stop, Cancel, at the maximum, on a change of chat, when the chat closes, on sign-out and on every error. A late answer never reaches another chat or a draft that was cancelled. The recording is not stored in the browser.
  8. **Usable without a mouse and with a screen reader.** Every control has a name, the state is announced without repeating every second, and the focus moves to the control the person needs next, as in the prototype.
  9. **Four languages:** German, English, French and Swahili, like the other chat texts. The German wording of the prototype is binding; the microphone is called "Diktat starten", in English "Start dictation".

## Scope + non-goals
- In scope: the shared composer and workspace, the client call, the texts, one optional property for the app's name in the notice (without it: "Die App behält nur den Text, den du sendest."), the preview page, tests, `CHANGELOG.md`, version bump (minor).
- Existing capabilities: input frame, compact notice and draft handling of `ChatComposer`; availability answer in `ChatWorkspace`. No recording code exists in the package.
- Server contract: DCM-CHAT-50, outcomes 2, 3 and 9. `POST /assistant/chats/{chat_id}/dictation/` with the field `audio` answers `{"text"}`; `dictation.max_seconds` of the status answer is the maximum.
- Decided by the operator on 25 December 2026: the prototype as pinned; ElevenLabs for all apps; no reading aloud.
- Replaces / removes: nothing.
- Deliberately keeps: the row with context, permissions and model picker, Stop in the place of Send while an answer is being written, Enter to send.
- Carried: none
- Non-goals: reading answers aloud, live text while speaking, sending a recording as a message, dictation in the messaging part, a choice of microphone or language, any pin change in an app; the open finding 8bf37a23 (unused limit display in the composer).

## Tier · precondition / gate
- Tier: 3 (records voice and discloses it to an external provider, in every app that switches it on). Effort: 6/10.
- Precondition: DCM-CHAT-50 has landed, so that names and codes are final. UCM-AUTH-26 (5.15.0) has landed.

## Risks
- Main risk: the microphone stays open after the person has left the recording, for example on a change of chat while the browser is still asking for permission. Outcome 7 and T2.
- Safari on iPhone records in another format than Chrome and Firefox; a fixed format makes dictation fail there. T2 covers the choice of format.
- An answer that arrives late overwrites a newer draft or lands in another chat. T1.
- The composer is used by every app. maana moves the input row with its own style rule that expects the text field directly inside this row; the row keeps this structure.
- Rollback: the previous pin, or dictation switched off on the server.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/chat-dictation-prototype.html@2b43a1b`, section `#chat-dictation-checklist`. One state alone: `?view=single&state=<state>`. It is the scene approved in maana's prototype, on its own.
Covered screens: the microphone in the composer with the states `idle`, `consent`, `recording`, `recording-draft`, `ending`, `transcribing`, `draft`, `blocked`, `empty`, `failed`, `limit`. The conversation above it, the permissions and the model picker are context.
Adopted criteria: all of the checklist, that is VOICE-V1, V2, V2-DRAFT, V2-ENDING, V3, V3-WAIT, V4, V5-BLOCKED, V5-EMPTY, V5-FAILED, V5-LIMIT, and VOICE-F1, F2, F4, F5. The F rows are proved by component tests (T1, T2) without a browser path. Colours, typeface and corners come from the theme of the app and are not compared.
Token deltas: none, drawn from the theme.

## Required evidence
- T1 (new file `tests/chatDictation.test.jsx`): every state and transition of outcomes 1 to 6 and 8, with a simulated recorder and server: notice once per account, browser and provider; typed text kept on Cancel, Escape and every failure; second attempt after a failure; the edited text alone goes to the sending path; stop at the maximum; each refusal code; status answer without the new key, not available, unknown provider.
- T2 (new file `tests/chatDictationRecorder.test.jsx`): release of the microphone in every case of outcome 7, permission granted after the chat was left, late answer after Cancel and after a change of chat, choice of the format the browser offers, browser without recording.
- T3: existing tests of composer, workspace, exports and texts stay green (files in the protocol).
- V: the eleven V criteria at 375 and 1280 px on the preview entry `chat-surface`, with `?fixture=dictation-<state>` for every state of the prototype, in German, with a simulated recorder and server.
- L1 (agent-run on the landing day): in the preview with a real browser the recording is made once from a synthetic audio source; the browser's recording sign goes out after Stop, after Cancel and after a change of chat.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Composer:** `src/chat/ChatComposer.jsx` (input row and its sizes at the top of the file, `CompactNotice`, draft held inside or by the caller, `draftRequest`, Enter handling). It is also exported and used without the workspace.
- **Workspace:** `src/chat/ChatWorkspace.jsx:332` (status request), `:974` (composer, new per chat through its `key`), `PENDING_ID` for a chat that is not yet stored, `startTurn` as the sending path.
- **Client:** `src/chat/api.js`, `src/chat/wire.js` (`chatApiUrls`), `src/auth/apiClient.jsx` (CSRF, language).
- **Account of the signed-in person:** `src/auth/AuthContext.jsx`; the chat does not use it today and is also mounted without it in tests and preview.
- **Texts:** `src/i18n/chatTranslations.ts` (de, en, fr, sw), checked by `tests/chatTranslations.test.js`.
- **Icons and styles:** `@mui/icons-material`; touch sizes in `src/theme/tokens.js`; style registry `src/theme/kitSxRegistry.js`.
- **Preview:** `dev/chatSurfaceEntry.jsx` (reads `?fixture=`, English today), entry `chat-surface` in `dev/entries.jsx`, language choice in `dev/main.jsx:33`.
- **Example of a simulated server:** `tests/chatDcmServer.js`.
- **App rule that depends on the row (read only):** `maana/frontend/src/qda/assistant/AssistantChat.jsx:436`.
- **Environment:** recording needs a secure address (https or localhost); jsdom has neither recorder nor microphone.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 3 with frontend: requirements, engineering, tests, `ui_review` and `sec_review`, one round.

## Verification

Acceptance protocol `work-orders/UCM-CHAT-39.acceptance.json`. The V rows run against the preview page (`dev/`, port 5140); this mode has no seeded stack, so they are judged by hand with application and prototype side by side and imported. The whole suite runs before landing (the release runs it anyway). L1 is recorded in the Completion.

## Register + commit

Per `AGENTS.md` → Finalize. The completion report names the published version for MAANA-CHAT-23.

## Gate record

Gate #1 approved by the operator 2026-12-25 (message in the Expertenchat "Spracheingabe für AI-Chats": "Freigeben, bitte an Auth zur Koordination"; covers DCM-CHAT-50, UCM-CHAT-39 and MAANA-CHAT-23, in this order).

## Completion

Built: dictation in the shared chat composer (microphone, notice, recording, conversion, draft, problem states) with `src/chat/useDictation.js`, `DictationControls.jsx`, `dictationRecorder.js`, `dictationRules.js`, `dictationConsent.js`, the preview states `?fixture=dictation-<state>` and the tests T1 and T2. Version 5.18.0.

Adoption by an app: django-core-micha with the dictation route and dictation switched on (DCM-CHAT-50), the new ui-core-micha pin, and `appName` passed to `ChatWorkspace`. A direct `ChatComposer` user passes `dictation` with a `chatId`; an app that overrides `transcribeDictation` keeps its own.

Choices beyond the prototype and Part A:
- Formal address in `de`, informal in `de_informal`.
- One added text, `Chat.dictation.starting`, announced while the browser asks for the microphone.
- The microphone works whenever the field takes input, also while an answer runs; stopping the answer stays reachable beside the recording row.
- Escape inside a popup or menu closes that and not the dictation.
- The order of the problem line below 480 px comes from the DOM, so the focus order matches what is seen.
- The last ten seconds are announced once.
- `sessionHook.js` gained an internal session-change hook (not exported) that releases the microphone at sign-out.
- Seen against the prototype and kept: the focus marking on the control the focus jumps to; at 375 px the recognised sentence wraps to three lines (two in the prototype).

L1 (2026-12-25, preview in the built-in browser, synthetic oscillator source, the browser's own recorder): one recording of 92 kB `audio/webm;codecs=opus`, its text appended to the draft; the microphone track ended after Stop, after Cancel and after a change of chat. A synthetic source raises no recording sign of the browser, so the track state is the evidence.

Checks: full suite 241 files, 3155 tests green on the landed tree; `pnpm run build` green.

Review self-check: two one-line fixes made after the delta review, within its findings (whole-second floor of the server limit; the ten-second warning not before the first second), inspected and covered by the full suite and acceptance run that followed. Hook coverage of the dispatched workers is unverified: they did not run the canary. Two nits carried (`work-orders/carried.md`, 2026-12-25).

Lessons: a text that is shown and also announced in a live region needs tests that skip the status role; the workspace never shows a chat that is not stored yet, so that case is testable on the composer only.

Part B: errors: chat style constants are registered in `src/chat/kitSxRegistry.js`, not `src/theme/kitSxRegistry.js` (found by the implementer).


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-39-T1 | T | pass | 2026-12-25 14:56 | .claude/scratch/acceptance-UCM-CHAT-39 @e10971f+7f90ce92; scope frontend, 1 tests, batched x3; shared batch wall 47.20s; reported test time 28.50s; files/classes: tests/chatCompactComposer.test.jsx 0.97s, tests/chatComposerDraft.test.jsx 1.52s, tests/chatDictation.test.jsx 5.99s, tests/chatDictationRecorder.test.jsx 2.87s, tests/chatExports.test.js 0.00s, tests/chatHostInput.test.jsx 1.88s, tests/chatSendContext.test.jsx 3.93s, tests/chatStoredChoice.test.jsx 2.21s, tests/chatTranslations.test.js 0.02s, tests/chatWorkspace.test.jsx 9.10s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-39-T2 | T | pass | 2026-12-25 14:56 | .claude/scratch/acceptance-UCM-CHAT-39 @e10971f+7f90ce92; scope frontend, 1 tests, batched x3; shared batch wall 47.20s; reported test time 28.50s; files/classes: tests/chatCompactComposer.test.jsx 0.97s, tests/chatComposerDraft.test.jsx 1.52s, tests/chatDictation.test.jsx 5.99s, tests/chatDictationRecorder.test.jsx 2.87s, tests/chatExports.test.js 0.00s, tests/chatHostInput.test.jsx 1.88s, tests/chatSendContext.test.jsx 3.93s, tests/chatStoredChoice.test.jsx 2.21s, tests/chatTranslations.test.js 0.02s, tests/chatWorkspace.test.jsx 9.10s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-39-T3 | T | pass | 2026-12-25 14:56 | .claude/scratch/acceptance-UCM-CHAT-39 @e10971f+7f90ce92; scope frontend, 8 tests, batched x3; shared batch wall 47.20s; reported test time 28.50s; files/classes: tests/chatCompactComposer.test.jsx 0.97s, tests/chatComposerDraft.test.jsx 1.52s, tests/chatDictation.test.jsx 5.99s, tests/chatDictationRecorder.test.jsx 2.87s, tests/chatExports.test.js 0.00s, tests/chatHostInput.test.jsx 1.88s, tests/chatSendContext.test.jsx 3.93s, tests/chatStoredChoice.test.jsx 2.21s, tests/chatTranslations.test.js 0.02s, tests/chatWorkspace.test.jsx 9.10s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| VOICE-V1 | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: empty message field with microphone and Send inside the frame, as in the prototype |
| VOICE-V2 | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: red dot, "Aufnahme läuft", 0:12 / 1:00, Abbrechen and filled Stoppen inside the frame |
| VOICE-V2-DRAFT | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: typed text above the recording row in the same frame |
| VOICE-V2-ENDING | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: red "Noch 9 s" beside the recording controls |
| VOICE-V3-WAIT | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: progress sign, waiting text and Abbrechen inside the frame |
| VOICE-V3 | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: recognised sentence in full, microphone and active Send at the right |
| VOICE-V4 | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: notice above the input with full text, Abbrechen and filled Aufnahme starten |
| VOICE-V5-BLOCKED | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: pale red notice with close icon, typed text with microphone and Send |
| VOICE-V5-EMPTY | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: pale red notice with Erneut aufnehmen and close icon, typed text kept |
| VOICE-V5-FAILED | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: pale red notice with Erneut aufnehmen and close icon, typed text kept |
| VOICE-V5-LIMIT | V | pass | 2026-12-25 14:57 | .claude/scratch/acceptance-UCM-CHAT-39 | 375 and 1280: pale red notice with close icon, typed text kept |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: GREEN listed 241 green 241 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-39/frontend.json)
- Acceptance: 14 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-39.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 49 raised · 35 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-39-r1/collected.json, .claude/scratch/review-UCM-CHAT-39-r1-patch-delta/collected.json)
- Findings not accepted: 02d09933 none-for-rejected incorrect; a285dc02 none-for-rejected by_design; 5d88b843 none-for-rejected incorrect; ee816f8b none-for-rejected by_design; 0142540d none-for-rejected by_design; 8ead82bf none-for-rejected out_of_scope; 697df5fd none-for-rejected incorrect; eb28f864 none-for-rejected other; 73e5776d none-for-rejected by_design; e07ddd8f none-for-rejected other; 8a580e43 none-for-rejected by_design; b1aaa8ea none-for-rejected by_design; a2f4130f none-for-rejected by_design; 709bc94b none-for-rejected out_of_scope [Judgement: add per-finding reason text]
- Carried: opened a5797a5b, 1d1a6471; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: accurate | errors: ...
- Lessons learned: JUDGEMENT: add lessons learned
<!-- closeout:end -->