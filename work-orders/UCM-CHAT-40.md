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


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-40-T1 | T | pass | 2026-12-26 11:56 | .claude/scratch/acceptance-UCM-CHAT-40 @da0b726+6e539f2b; scope frontend, 3 tests, batched x4; shared batch wall 46.52s; reported test time 59.53s; files/classes: tests/chatCompactComposer.test.jsx 1.28s, tests/chatComposerDraft.test.jsx 1.72s, tests/chatDictation.test.jsx 8.42s, tests/chatDriverNames.test.jsx 0.43s, tests/chatGroupGrants.test.jsx 2.85s, tests/chatHostInput.test.jsx 2.63s, tests/chatLimitLinksSteps.test.jsx 0.93s, tests/chatManagedFamilies.test.jsx 1.44s, tests/chatModelName.test.js 0.00s, tests/chatPicker.test.jsx 1.01s, tests/chatPickerCompact.test.jsx 0.79s, tests/chatPlainWindow.test.jsx 7.04s, tests/chatProtectedDisplay.test.jsx 7.42s, tests/chatSendContext.test.jsx 5.59s, tests/chatThread.test.jsx 0.85s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.71s, tests/chatWorkspace.test.jsx 13.42s, tests/externalAiConsentLayout.test.jsx 1.23s, tests/externalAiConsentObjects.test.jsx 1.75s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-40-T2 | T | pass | 2026-12-26 11:56 | .claude/scratch/acceptance-UCM-CHAT-40 @da0b726+6e539f2b; scope frontend, 2 tests, batched x4; shared batch wall 46.52s; reported test time 59.53s; files/classes: tests/chatCompactComposer.test.jsx 1.28s, tests/chatComposerDraft.test.jsx 1.72s, tests/chatDictation.test.jsx 8.42s, tests/chatDriverNames.test.jsx 0.43s, tests/chatGroupGrants.test.jsx 2.85s, tests/chatHostInput.test.jsx 2.63s, tests/chatLimitLinksSteps.test.jsx 0.93s, tests/chatManagedFamilies.test.jsx 1.44s, tests/chatModelName.test.js 0.00s, tests/chatPicker.test.jsx 1.01s, tests/chatPickerCompact.test.jsx 0.79s, tests/chatPlainWindow.test.jsx 7.04s, tests/chatProtectedDisplay.test.jsx 7.42s, tests/chatSendContext.test.jsx 5.59s, tests/chatThread.test.jsx 0.85s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.71s, tests/chatWorkspace.test.jsx 13.42s, tests/externalAiConsentLayout.test.jsx 1.23s, tests/externalAiConsentObjects.test.jsx 1.75s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-40-T3 | T | pass | 2026-12-26 11:56 | .claude/scratch/acceptance-UCM-CHAT-40 @da0b726+6e539f2b; scope frontend, 6 tests, batched x4; shared batch wall 46.52s; reported test time 59.53s; files/classes: tests/chatCompactComposer.test.jsx 1.28s, tests/chatComposerDraft.test.jsx 1.72s, tests/chatDictation.test.jsx 8.42s, tests/chatDriverNames.test.jsx 0.43s, tests/chatGroupGrants.test.jsx 2.85s, tests/chatHostInput.test.jsx 2.63s, tests/chatLimitLinksSteps.test.jsx 0.93s, tests/chatManagedFamilies.test.jsx 1.44s, tests/chatModelName.test.js 0.00s, tests/chatPicker.test.jsx 1.01s, tests/chatPickerCompact.test.jsx 0.79s, tests/chatPlainWindow.test.jsx 7.04s, tests/chatProtectedDisplay.test.jsx 7.42s, tests/chatSendContext.test.jsx 5.59s, tests/chatThread.test.jsx 0.85s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.71s, tests/chatWorkspace.test.jsx 13.42s, tests/externalAiConsentLayout.test.jsx 1.23s, tests/externalAiConsentObjects.test.jsx 1.75s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-40-T4 | T | pass | 2026-12-26 11:56 | .claude/scratch/acceptance-UCM-CHAT-40 @da0b726+6e539f2b; scope frontend, 9 tests, batched x4; shared batch wall 46.52s; reported test time 59.53s; files/classes: tests/chatCompactComposer.test.jsx 1.28s, tests/chatComposerDraft.test.jsx 1.72s, tests/chatDictation.test.jsx 8.42s, tests/chatDriverNames.test.jsx 0.43s, tests/chatGroupGrants.test.jsx 2.85s, tests/chatHostInput.test.jsx 2.63s, tests/chatLimitLinksSteps.test.jsx 0.93s, tests/chatManagedFamilies.test.jsx 1.44s, tests/chatModelName.test.js 0.00s, tests/chatPicker.test.jsx 1.01s, tests/chatPickerCompact.test.jsx 0.79s, tests/chatPlainWindow.test.jsx 7.04s, tests/chatProtectedDisplay.test.jsx 7.42s, tests/chatSendContext.test.jsx 5.59s, tests/chatThread.test.jsx 0.85s, tests/chatTranslations.test.js 0.02s, tests/chatTurnError.test.jsx 0.71s, tests/chatWorkspace.test.jsx 13.42s, tests/externalAiConsentLayout.test.jsx 1.23s, tests/externalAiConsentObjects.test.jsx 1.75s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| CHAT-V1 | V | pass | 2026-12-26 11:55 | .claude/scratch/acceptance-UCM-CHAT-40 | one header with chats menu, title, new chat and close at both widths |
| CHAT-V2 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | framed input with chip on top, text, then settings, Sonnet 5.5, mic and send at both widths; no gear and no number badge |
| CHAT-V3 | V | pass | 2026-12-26 11:55 | .claude/scratch/acceptance-UCM-CHAT-40 | button and open model list read «Sonnet 5.5» at both widths, no internal id; the credit notice wording is covered by the scoped test, not by a capture |
| CHAT-V4 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | protected spans render as grey lock marks «geschützt» at both widths, no [MASKED] |
| CHAT-V5 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | quiet grey-bordered notice with reason and «In neuem Chat fragen», no red surface and no retry at both widths |
| CHAT-V6 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | same notice form with red alert icon and «Erneut versuchen» at both widths |
| CHAT-V7 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | answering status stands in the thread and the stop button sits where send was at both widths |
| CHAT-V8 | V | pass | 2026-12-26 11:55 | .claude/scratch/acceptance-UCM-CHAT-40 | short centred sentence in the empty thread and the input at the bottom at both widths |
| CHAT-V9 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | long title and chip name cut with ellipsis, «+2» outside the chip, nothing crosses the edge at both widths |
| CHAT-V10 | V | pass | 2026-12-26 11:55 | .claude/scratch/acceptance-UCM-CHAT-40 | settings window with Zugriff, Interviews, Projektweit and filled checks; header and buttons stay while the same window scrolls (V11 views) |
| CHAT-V11 | V | pass | 2026-12-26 11:54 | .claude/scratch/acceptance-UCM-CHAT-40 | list with search and «1 von 5 ausgewählt»; the disabled chip has its reason written below at both widths |
| CHAT-V12 | V | pass | 2026-12-26 11:55 | .claude/scratch/acceptance-UCM-CHAT-40 | list left and thread and input centred at 1280; at 375 the menu opens the chat list; dark theme readable |
| CHAT-V13 | V | pass | 2026-12-26 11:55 | .claude/scratch/acceptance-UCM-CHAT-40 | one input line only, no empty chat header and no empty row at both widths |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 25 green 25 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-40/frontend.json)
- Acceptance: 17 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-40.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 26 raised · 20 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-40-r1/collected.json, .claude/scratch/review-UCM-CHAT-40-r1-patch-delta/collected.json)
- Findings not accepted: 15243318 none-for-rejected incorrect; 6ffdb9a1 none-for-rejected incorrect; bcfc4ab1 none-for-rejected other; 4937b7fd none-for-rejected incorrect; 01c52557 none-for-rejected by_design; ecad9208 none-for-rejected by_design [15243318 and 4937b7fd: the server sends the managed catalogue with a bare family label and no version or id, so no version can be shown there; 6ffdb9a1: no public export is removed that a consumer uses; bcfc4ab1: the reviewer got no drawing, the visual criteria were checked side by side; 01c52557: the title is as drawn and its height comes from the theme; ecad9208: the arrow is part of the name the button had before]
- Carried: opened 35a056ee; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: accurate
- Lessons learned: the UI reviewer got no drawing (`design_context: missing_pin`) although the order pins one beside `app-prototype.html`. A work order whose drawing is its own file should check that the review payload carries it. A judge brief must quote the criteria verbatim: a reworded V8 passed a layout the drawing does not show. A workspace memory note that suggests `--full shared-core` is out of date.
<!-- closeout:end -->

Orchestrator record:

- Workers: implementation and fixes `claude/sonnet` (effort medium, level L2) after `SKIPPED: codex: quota hold`; `STEP-DOWN: implementation/fix_defect -> L2: claude_subscription/sonnet`. Small fixes also by the Orchestrator. The workers ran no hook canary: hook coverage in the writer is unverified.
- Self-check of the edits after the second review: the footer column sizes (fix of e057589b) with its test, the centred host empty state (acceptance CHAT-V8) with its test, one CHANGELOG sentence, one carried row. Layout only. Gate, T rows and all V rows ran or were judged after them.
- Built differently from the Envelope or the drawing: the client-side table of model versions is gone (it held versions the server never sends), so the old managed catalogue shows the family name only. In a composer narrower than 520 px the effort is hidden from view in the model button and stays in its accessible name and in the list; wider layouts show it. The answering fixture shows the generic status line.
- After the first push the publishing run failed twice, one test each time. (1) `tests/packageEntries.test.js` did not expect the new export `chatModelName`: test updated. (2) `tests/chatComposerDraft.test.jsx`, timing dependent: a late "no settings" answer rendered the host slots of the workspace again. That is a fault of this order, fixed in `ChatWorkspace.jsx` with a test of its own. Self-check of this fix: the workspace only takes an answer that changes whether the open chat shows the settings button; no permission decision is touched. Gate green again (25 of 25, 404 tests), further workspace tests green.
- Not done: no local run of the whole ui-core-micha suite, although the order asked for one: `tests.py` offers no whole frontend run and the workspace rules give it to CI only (WS-GOV-372). The publishing run executes it. The test files added by this order ran as diagnosis only, not in the gate list, whose five additions were used up.