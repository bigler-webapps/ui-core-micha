# UCM-MSG-21 - A calm chat: course, field, announcements, polls

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: The chat of the core is restless and incomplete: lines between messages, four icons above the field, answers that unfold, no way to a message on a phone, a poll that forgets the own vote, chats that cannot be brought back. A long chat opens at its beginning.
- Expected outcome: A chat reads like the messengers people know: newest at the bottom, own messages right, answers with a quote, one field with a plus. Announcements stand out as a card and stay in reach. The app decides which chats there are and how they are named.
- Existing capabilities: the messaging components with their live updates, cards, windows and buttons of the theme. DCM-MSG-14 delivers what is missing on the server. The look is drawn: `jg-ferien/work-orders/assets/app-prototype.html@2913afa9`, scenes `jg-ux-92-*`.

## Scope + non-goals
- In scope, binding criteria:
  - **F01** Course: a chat opens at the first new message, marked Neu, or at the end. Scrolling up loads older messages without a jump. Days are small headings, Heute and Gestern by word, also above the first day. Several messages of one person in a row carry the name once. No lines between messages.
  - **F02** Whoever reads further up stays there when something new arrives and sees that there is something new; whoever is at the end stays at the end.
  - **F03** Answers: they stand at their time with a quote of name and one line. Tapping the quote leads to the message, also if it was not loaded yet, and marks it for a moment. Nothing unfolds any more. Every message can be answered.
  - **F04** Read: left of the time, small. Between two people one grey tick for sent and two green ones for read. In other chats the double tick with read and total, only where the server gives the numbers, green when everybody has read; it opens a window with the names, those who have not read first. It changes live. Without numbers nothing stands there.
  - **F05** Field: one row with plus, a field that grows up to six lines, and send. The plus offers what this person may do here: Ankündigung, Datei, Umfrage. On a computer Enter sends and Shift with Enter makes a new line; on a phone Enter makes a new line. The choice of emojis is gone; emojis that are typed or sent stay as they are.
  - **F06** One chat, one field: text, answer, files, sending and a failure belong to their chat and are there again after changing chats. A text from the app is put into the field once, also after the page was opened again. A message that could not be sent stays with a way to try again.
  - **F07** Announcement: a window with Titel and Text, both needed, each error at once with its reason, and where the app offers it the box for the mail with the number of people. In the chat a card with icon, author, title and text; those who announce see whether it went by mail. While the newest one is out of sight, a narrow bar below the header shows it and leads to it.
  - **F08** Poll: a tap votes, a second one takes back, another one changes; with several answers allowed each one counts by itself. Numbers and bars stand there after the own vote or the end. The own vote is there after a reload. Creating takes a question and two to ten answers, and says what is missing.
  - **F09** Menu of a message: the button is always there, for touch, mouse and keyboard, and offers what the person may do: Antworten, Reagieren, Kopieren, Wer hat gelesen?, Bearbeiten, Umfrage beenden, Löschen. Deleting asks first and says what a sent mail means. Reagieren is one thumb; the own one is marked and can be taken back, also after a reload. Other reactions from before are shown and can be taken back.
  - **F10** May not write: if the server says so there is no field, and the app gives the sentence and a button in its place.
  - **F11** List: a row shows picture or icon, name, the last message in words, time, new and muted. The name of the other person comes from the server. The app can build its own order and groups from the rows. Chats that were put away can be shown and brought back, and a live update says correctly which of the two happened.
  - **F12** Access without belonging (DCM-MSG-14, F05): such a chat works without an error, counts nothing as new and follows new messages while it is open, although no live updates come.
  - **F13** Connection: after a break the missing messages follow without a gap and without a message twice. A first load that fails says so and offers to try again.
  - **F14** Keyboard and screen reader: everything works without a mouse, new messages are announced, ticks and numbers have words, focus returns to where it was after a window.
  - **F15** A chat with 1000 messages opens and types as quickly as one with ten.
  - **F16** Texts in German (du), English, French and Swahili with correct singular and plural.
  - **F17** What exists stays: every exported name and every property of it is still accepted. The present page of jg-ferien works with this version before JG-UX-92 lands. The core works with an older server as before, without the new parts.
- Replaces / removes (drawn in the prototype the operator saw; approved with this order): the row of icons above the field, the choice of emojis for text and reactions, the unfolding of answers, the lines between messages, the actions that appear only under the mouse.
- Explicit non-goals / do-not-touch:
  - No page, no order by events, no names of chats, no word of a certain app. No new package.
  - No search in messages, no typing indicator, no voice messages.
- Carried: acdbdb3d (UCM-CHAT-37), 335972e9 (UCM-CHAT-37), e7f5cd6c (UCM-CHAT-37)

## Tier · precondition / gate
- Tier: 2 (look and behaviour behind a minor release; rights stay with the server; jg-ferien is the only app that uses it). Effort: 7/10.
- Precondition: DCM-MSG-14 is published; `docs/design/messaging-platform.md` there is the contract.

## Risks
- Main risk: the position while scrolling (F01, F02, F03): older messages, pictures that load late, the keyboard of a phone and new messages at the same time must not move what somebody is reading.
- Whoever types on a phone must see field and last message above the keyboard.
- Parts of the core are used by the chat with the assistant too; it stays as it is.

## Required evidence
- T1 `tests/messagingHistory.test.jsx` (new): F01 to F03, F12, F13, F15: opening with and without something new, older pages, quote outside of what is loaded, new messages further up, break of the connection, chat without belonging.
- T2 `tests/messagingComposer.test.jsx`, `tests/messagingComposerChunk5.test.jsx`: F05, F06, F07, F10: plus by right, Enter on both kinds of devices, two chats with text, failure and files, text from the app once after opening again, the finding e7f5cd6c.
- T3 `tests/messagingAnnouncement.test.jsx` (new): F07: window, card, bar in and out of sight.
- T4 `tests/messagingPollRendering.test.jsx`, `tests/messagingReactionMerge.test.jsx`, `tests/messagingMessageActions.test.jsx`: F08, F09.
- T5 `tests/messagingReadTicksTooltip.test.jsx`, `tests/messagingLastMessagePreview.test.jsx`, `tests/MessagingProvider.test.jsx`, `tests/messagingUnreadLifecycle.test.jsx`: F04, F11.
- T6 `tests/messagingExports.test.js`, `tests/messagingContractConformance.test.js`, `tests/messagingApi.test.js`, `tests/i18nAggregate.test.js`, `tests/i18nGermanVariant.test.js`: F16, F17.
- Tests of the removed parts (unfolding answers, emojis) go with them; none is weakened to pass.
- F14 is tested in each of these files for its part. No V rows and no browser path: the look is judged in JG-UX-92.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Paths are below `src/messaging/`, read at `main` 591ea4b (version 5.10.0).
- Course: `Thread.jsx` (height 560, `Divider`, `openThreads`/`toggleReplies`, days from the second message on, `jumpToMessage`), pages and live updates in `MessagingProvider.jsx` (`refreshThread`, `loadMoreMessages`, `applyFrame`; `conversation_archived` always means put away).
- Message: `MessageBubble.jsx` (actions appear under the mouse, polls have none), `ReactionBar.jsx`, `ReadTicks.jsx`, `PollCard.jsx`, `AttachmentList.jsx`.
- Field: `Composer.jsx` (icons, emojis, windows for announcement and poll, `allowAnnouncement`, `linkTarget`, `composerPrefill` with `onComposerPrefillHandled`).
- List: `ConversationList.jsx` (`includeArchived`, `resolveManagedLabel`, `resolveDirectUserName`), `ConversationLaunchers.jsx`, `DirectMessageLauncher.jsx`, `MessagingScopeConfig.jsx`.
- Calls: `api.js`. Exports: `src/index.js:137-150`. Texts: `src/i18n/messagingTranslations.ts`.
- First consumer (read only): `jg-ferien/frontend/src/pages/MessagesPagePlatform.jsx`.
- Documentation: `docs/messaging-deviations.md`, JSDoc, `CHANGELOG.md`; the entry in `webapp-management/SHARED_CAPABILITIES.md` follows with the landing.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`; two implementers (feature, tests), launches along course and answers (F01 to F04, F12, F13, F15), field and windows (F05 to F08, F10), menu and list (F09, F11).

## Review routing

Tier 2 with frontend: requirements, engineering, tests, `ui_review`.

## Verification

Affected set; acceptance protocol `work-orders/UCM-MSG-21.acceptance.json`. The Orchestrator looks at the changed components at 375 and 1280 px beside the prototype before the landing and records what was seen.

## Register + commit

Row UCM-MSG-21, short title "Chat: ruhig, mit Zitat und Plus". The push to `main` publishes the next minor version (normal flow). Confirm the release on npm; it can take some minutes to appear.

## Gate record

Gate #1 approved by the operator 2026-12-24 (answer "Ja, freigeben" in the Expertenchat to the question naming DCM-MSG-14, UCM-MSG-21 and JG-UX-92; it covers the removals named in Part A).

## Completion

Built: F01 to F17 as ui-core-micha 5.12.0. Implementers: two workers (course, field, menu and list); fixes of round 1 by a Claude Sonnet worker (`fix_blocker`), which had no shell (tests not run by it) and did not run the hook canary (hook coverage unverified); later small fixes by the Orchestrator.

Review:
- The Gemini packets were cut off in both rounds (the new modules and `MessagingProvider.jsx`, which git treats as binary, were not seen). Round 1 was supplemented by three native `reviewer` agents (Sonnet) for the provider, the course files and the field, menu and list files; they found two distinct blockers and several defects, all fixed. Those findings are not in the ledger.
- The delta tool refused the fix delta (binary file), so the second round ran in full. Its first start was abandoned (see close-out). The removed style constants were reported again and rejected: the package does not export them by name (no deep imports), the registry only loses the entries of elements that no longer exist, and no consumer reads them.
- Self-check after the closing round: four fixes of reviewed findings (focus after a saved edit, name of the readers window, the later of two read marks, answer target dropped on a chat change), each within its finding; messaging tests and acceptance rerun.

Last pass before landing: because both Gemini packets were cut off, a fresh native `reviewer` (Sonnet) read the provider, the window hook and the other new modules. No blocker, six defects, all fixed, each with a test case: a failed catch-up is tried again; an unknown own reaction stays unknown until a page says it; the window resets when another person signs in; a jump that cuts off a catch-up and fails remembers the gap; the mail box of an announcement keeps the choice; on an older server only the button repeats a failed page. Not in the ledger. Self-check instead of a further round (second review already spent, no blocker): diffs read, whole suite (2806 tests, 228 files) and acceptance rerun green on the final state. Its two older findings are carried.

Found by the test gate, not by review: `tests/Thread.test.jsx` was missing from the hand-picked selection; it showed that an older server was asked twice for the first page when a chat was opened. Fixed: the window hands its page to the provider.

Looked at (375 and 1280 px, temporary page with a mock server, not committed): timeline with day headings and the line for new messages, announcement card and pinned bar, quote, poll, read ticks, reaction, field with plus, chat list. Fixed from that look: name above the quote, poll card sticking out of the bubble on a phone. Not compared screen by screen with the prototype by a second judge; the V comparison belongs to JG-UX-92.

Differences to the prototype and the Envelope: the menu button of a message is always visible (F09). An older server gets the old behaviour without the new parts (F17). `docs/messaging-deviations.md` carries the details.

Carried resolved: acdbdb3d (send state is kept per chat), 335972e9 (handled prefill ids outlive the field), e7f5cd6c (test added for target and files of the later chat). Open rows: see `carried.md`.

<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-MSG-21-T1 | T | pass | 2026-12-24 18:39 | .claude/scratch/acceptance-UCM-MSG-21 @bae7bb4+18645885; scope frontend, 1 tests, batched x6; shared batch wall 16.66s; reported test time 9.83s; files/classes: tests/MessagingProvider.test.jsx 0.15s, tests/i18nAggregate.test.js 0.10s, tests/i18nGermanVariant.test.js 0.17s, tests/messagingAnnouncement.test.jsx 1.11s, tests/messagingApi.test.js 0.03s, tests/messagingComposer.test.jsx 1.86s, tests/messagingComposerChunk5.test.jsx 1.05s, tests/messagingContractConformance.test.js 0.02s, tests/messagingExports.test.js 0.00s, tests/messagingHistory.test.jsx 1.42s, tests/messagingLastMessagePreview.test.jsx 0.20s, tests/messagingMessageActions.test.jsx 1.38s, tests/messagingPollRendering.test.jsx 0.92s, tests/messagingReactionMerge.test.jsx 0.61s, tests/messagingReadTicksTooltip.test.jsx 0.54s, tests/messagingUnreadLifecycle.test.jsx 0.28s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-MSG-21-T2 | T | pass | 2026-12-24 18:39 | .claude/scratch/acceptance-UCM-MSG-21 @bae7bb4+18645885; scope frontend, 2 tests, batched x6; shared batch wall 16.66s; reported test time 9.83s; files/classes: tests/MessagingProvider.test.jsx 0.15s, tests/i18nAggregate.test.js 0.10s, tests/i18nGermanVariant.test.js 0.17s, tests/messagingAnnouncement.test.jsx 1.11s, tests/messagingApi.test.js 0.03s, tests/messagingComposer.test.jsx 1.86s, tests/messagingComposerChunk5.test.jsx 1.05s, tests/messagingContractConformance.test.js 0.02s, tests/messagingExports.test.js 0.00s, tests/messagingHistory.test.jsx 1.42s, tests/messagingLastMessagePreview.test.jsx 0.20s, tests/messagingMessageActions.test.jsx 1.38s, tests/messagingPollRendering.test.jsx 0.92s, tests/messagingReactionMerge.test.jsx 0.61s, tests/messagingReadTicksTooltip.test.jsx 0.54s, tests/messagingUnreadLifecycle.test.jsx 0.28s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-MSG-21-T3 | T | pass | 2026-12-24 18:39 | .claude/scratch/acceptance-UCM-MSG-21 @bae7bb4+18645885; scope frontend, 1 tests, batched x6; shared batch wall 16.66s; reported test time 9.83s; files/classes: tests/MessagingProvider.test.jsx 0.15s, tests/i18nAggregate.test.js 0.10s, tests/i18nGermanVariant.test.js 0.17s, tests/messagingAnnouncement.test.jsx 1.11s, tests/messagingApi.test.js 0.03s, tests/messagingComposer.test.jsx 1.86s, tests/messagingComposerChunk5.test.jsx 1.05s, tests/messagingContractConformance.test.js 0.02s, tests/messagingExports.test.js 0.00s, tests/messagingHistory.test.jsx 1.42s, tests/messagingLastMessagePreview.test.jsx 0.20s, tests/messagingMessageActions.test.jsx 1.38s, tests/messagingPollRendering.test.jsx 0.92s, tests/messagingReactionMerge.test.jsx 0.61s, tests/messagingReadTicksTooltip.test.jsx 0.54s, tests/messagingUnreadLifecycle.test.jsx 0.28s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-MSG-21-T4 | T | pass | 2026-12-24 18:39 | .claude/scratch/acceptance-UCM-MSG-21 @bae7bb4+18645885; scope frontend, 3 tests, batched x6; shared batch wall 16.66s; reported test time 9.83s; files/classes: tests/MessagingProvider.test.jsx 0.15s, tests/i18nAggregate.test.js 0.10s, tests/i18nGermanVariant.test.js 0.17s, tests/messagingAnnouncement.test.jsx 1.11s, tests/messagingApi.test.js 0.03s, tests/messagingComposer.test.jsx 1.86s, tests/messagingComposerChunk5.test.jsx 1.05s, tests/messagingContractConformance.test.js 0.02s, tests/messagingExports.test.js 0.00s, tests/messagingHistory.test.jsx 1.42s, tests/messagingLastMessagePreview.test.jsx 0.20s, tests/messagingMessageActions.test.jsx 1.38s, tests/messagingPollRendering.test.jsx 0.92s, tests/messagingReactionMerge.test.jsx 0.61s, tests/messagingReadTicksTooltip.test.jsx 0.54s, tests/messagingUnreadLifecycle.test.jsx 0.28s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-MSG-21-T5 | T | pass | 2026-12-24 18:39 | .claude/scratch/acceptance-UCM-MSG-21 @bae7bb4+18645885; scope frontend, 4 tests, batched x6; shared batch wall 16.66s; reported test time 9.83s; files/classes: tests/MessagingProvider.test.jsx 0.15s, tests/i18nAggregate.test.js 0.10s, tests/i18nGermanVariant.test.js 0.17s, tests/messagingAnnouncement.test.jsx 1.11s, tests/messagingApi.test.js 0.03s, tests/messagingComposer.test.jsx 1.86s, tests/messagingComposerChunk5.test.jsx 1.05s, tests/messagingContractConformance.test.js 0.02s, tests/messagingExports.test.js 0.00s, tests/messagingHistory.test.jsx 1.42s, tests/messagingLastMessagePreview.test.jsx 0.20s, tests/messagingMessageActions.test.jsx 1.38s, tests/messagingPollRendering.test.jsx 0.92s, tests/messagingReactionMerge.test.jsx 0.61s, tests/messagingReadTicksTooltip.test.jsx 0.54s, tests/messagingUnreadLifecycle.test.jsx 0.28s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-MSG-21-T6 | T | pass | 2026-12-24 18:39 | .claude/scratch/acceptance-UCM-MSG-21 @bae7bb4+18645885; scope frontend, 5 tests, batched x6; shared batch wall 16.66s; reported test time 9.83s; files/classes: tests/MessagingProvider.test.jsx 0.15s, tests/i18nAggregate.test.js 0.10s, tests/i18nGermanVariant.test.js 0.17s, tests/messagingAnnouncement.test.jsx 1.11s, tests/messagingApi.test.js 0.03s, tests/messagingComposer.test.jsx 1.86s, tests/messagingComposerChunk5.test.jsx 1.05s, tests/messagingContractConformance.test.js 0.02s, tests/messagingExports.test.js 0.00s, tests/messagingHistory.test.jsx 1.42s, tests/messagingLastMessagePreview.test.jsx 0.20s, tests/messagingMessageActions.test.jsx 1.38s, tests/messagingPollRendering.test.jsx 0.92s, tests/messagingReactionMerge.test.jsx 0.61s, tests/messagingReadTicksTooltip.test.jsx 0.54s, tests/messagingUnreadLifecycle.test.jsx 0.28s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: GREEN listed 228 green 228 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-MSG-21/frontend.json)
- Acceptance: 6 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-MSG-21.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 72 raised · 41 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-MSG-21-r1/collected.json, .claude/scratch/review-UCM-MSG-21-r2/collected.json)
- Abandoned review: round 2 abandoned (2026-12-24 18:25): tests lens failed on the worker-status lock and the source changed after dispatch (small review fixes), so the round cannot be reattached; lenses answered: engineering, requirements, ui_review (source: .claude/scratch/review-UCM-MSG-21-r2.abandoned-1/abandoned.json)
- Findings not accepted: 41d94bc1 none-for-rejected incorrect; a8789182 none-for-rejected other; 4ca938d0 none-for-rejected by_design; a34b21cb none-for-rejected by_design; 276fda88 none-for-rejected other; d6c155cf none-for-rejected other; 597c2498 none-for-rejected other; 763c36ae none-for-rejected other; 45ed6471 none-for-rejected other; 2e852719 none-for-rejected other; 91b37a97 none-for-rejected other; d7300c5e none-for-rejected other; ed81a283 none-for-rejected duplicate; 4b3e0b56 none-for-rejected other; 53cd6aa8 none-for-rejected by_design; 684c7340 defect out_of_scope; 37ca67cd defect by_design; caf1d481 defect by_design; ae403df8 nit by_design; 7089e13e nit by_design; d14b5fa9 defect other; 71397fc3 unknown incorrect; 2b70eedd unknown already_handled; 1b447159 unknown by_design; 85188452 unknown incorrect; 0f0b1ccd defect duplicate; c43dffa6 defect incorrect; 456add24 defect incorrect; a249c68e nit duplicate; 7ec791f8 nit duplicate; de677e0d nit incorrect [Judgement: add per-finding reason text]
- Carried: opened e73816ec, f5de57d1, 9d6f2867, 284d04a4, 95bf416d, 4f18d408, c03d328a, 1a8741fc, 88755c0f, 7f14e5a6, 08daf788, 4f3dc7c5, dc09d1bb, 9e796e69, e128d3fd, 4999df5b, 84df04f2, e1ae7753; resolved e7f5cd6c, acdbdb3d, 335972e9 (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: accurate
- Lessons learned: a hand-picked test list missed `Thread.test.jsx`, the file named after the component; take the selection from `--select` of every file touching the changed module or run the whole suite before the closing review. A Gemini review of a diff over about 180000 characters is cut off without failing: split the payload or plan the native supplement. Worker and review launches fail now and then on a locked `.claude/worker-status.json`.
<!-- closeout:end -->