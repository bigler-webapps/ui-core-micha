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
