# UCM-AUTH-25 — Row «Konto löschen» in «Mein Konto», and deleted accounts in chats

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person deletes the own account in «Mein Konto», in the same way in every app that offers it, and knows before what goes and what stays.
- Expected outcome, with a minor version:
  - **The row** «Konto löschen» is the last one under «Einstellungen» and appears only if the server says that the app offers it. An app gets it by moving its pin; it can leave the row out like the other rows.
  - **Something open:** the opened row lists what has to be settled first, each with one sentence and a button that leads there, and offers no deleting. Coming back, the list is asked again.
  - **Nothing open:** the row says what is deleted, that it cannot be undone and what stays without the name. The sentences come from the server. Below it stands that the password and a code by e-mail are needed, the address, and one button «Code senden». After sending, the same row holds a field for the password, a field for the code, one red button and «Neuen Code senden».
  - **Without a password:** first the person confirms with Google, Microsoft or a passkey, as far as connected. Back on the page the same row is open, says so, and the code is sent by itself, once. Then only the field for the code, the red button and «Neuen Code senden» appear.
  - **A new address:** for 7 days after an address was added the row says from which day and time deleting works, and offers nothing else.
  - **No address:** an account without an e-mail address is told why it cannot be deleted here and that the administration of the app does it.
  - **Afterwards** the person is signed out and on the sign-in page, with a message that the account is deleted and that a confirmation comes by mail. The page behind it, the browser's way back and what the app keeps on the device show nothing of the account any more.
  - **In chats** the other person of a private chat is called «Gelöschtes Konto», in the list, the head of the chat and the messages. Instead of the field for writing stands one sentence that this account no longer exists. In groups the name is the same. «Unbekannte Person» stays for every other case.
- The sign-in pages match the prototype in two more places: the size of the title and the inset at phone width.
- Existing capabilities: «Mein Konto» with its rows (UCM-AUTH-21), confirming again for passkeys, the messages on the sign-in page (UCM-AUTH-20), the server side with open matters, confirmation, code by mail, block after a new address and the mark for deleted accounts in answers about messages (DCM-AUTH-19, dcm 5.10.0).

## Scope + non-goals
- In scope: the row in all its states, the code by mail, the way through Google or Microsoft and back, title and inset of the sign-in pages (`AuthCard`), the message on the sign-in page, the deleted account in chats, texts in de, en and fr with du and tu, entries in the preview page of the package, tests, `CHANGELOG.md`, version bump.
- Decided by the operator 2026-12-24: open matters first, no waiting time, the other person keeps a private chat under the name «Gelöschtes Konto».
- Decided by the operator 2026-12-25: every deletion needs a code by mail, also with a password; deleting is refused for 7 days after a new address; title and inset of the sign-in pages are brought to the prototype in this order.
- Rules, decided:
  - The server decides everything; the client contract with every status and code is `django-core-micha/docs/design/account-deletion.md`. Each code named there has a sentence of its own or shares one with a code that asks for the same next step; none shows a bare code.
  - A code is only sent by the button or by the return from a confirmation that succeeded. Opening the row, reloading the page or coming back to it sends none.
  - A wrong code marks its field, a wrong password marks the other one; what was right stays filled in. An expired code or too many wrong tries empty the field and name «Neuen Code senden» as the way on. If a code cannot be sent, or too many were asked for, the row says so and nothing else is lost.
  - A confirmation with Google, Microsoft or a passkey is good for five minutes. Is it too old, the row goes back to confirming and says why.
  - An account with neither a password nor a way to confirm is sent to the password row first.
  - Something open and a new address at the same time: both are shown.
  - Blocked by the app (`ACCOUNT_DELETION_BLOCKED`, `ACCOUNT_DELETION_CHECK_FAILED`): nothing was deleted, try again later. Already deleted on another device counts as deleted.
  - Title of the sign-in pages: the page title step of the theme (`h4`, 24 px, 23 px on a phone) instead of `h5` (20 px). Inset at 375 px: 24 px on both sides, the logo 32 px below the upper edge. From 600 px on the card stays as it is.
  - A wrong password keeps the row open, empties its field and puts the focus there. Too many attempts say to try again later.
  - Something that becomes open at the last moment replaces the field by the list.
  - If the connection fails while deleting, the page says that it does not know whether it worked and asks the server again before it offers anything.
  - The return from Google or Microsoft with another account, or cancelled, says so in the row and deletes nothing.
- Replaces / removes: nothing.
- Deliberately keeps (not drawn): the old account page without this row; the list of accounts of the administration.
- Explicit non-goals / do-not-touch: confirming before the address, a first password or a connection is changed (DCM-AUTH-20); what an app deletes or keeps; an export of one's own data; the order of the other rows; moving the account texts into a file of their own (edea5251).
- Carried: 05683df7 (UCM-AUTH-21), e6998dbf (UCM-AUTH-21), 043f6d87 (UCM-AUTH-26), abfb723f (UCM-AUTH-26)

## Tier · precondition / gate
- Tier: 2 (new logic behind a minor release; who may delete, and with what confirmation, is decided by the server in DCM-AUTH-19).
- Effort: 6/10.
- Precondition: met. DCM-AUTH-19 is published (dcm 5.10.0), UCM-AUTH-20 and UCM-AUTH-26 have landed. With an older server the row does not appear.
- Follow-up: JG-UX-93 is the first app.

## Risks
- **Deleting by accident.** The row says that it cannot be undone, the button is red and names what it does, Enter in either field does the same as the red button and nothing else. Coming back from Google deletes nothing by itself.
- **Password managers:** the field is the present password (`current-password`), so that none offers to save a new one. The field for the code is `one-time-code`.
- **A lost code:** signing in again ends an earlier code, so it is asked for after confirming, never before.
- **Every sign-in page changes a little** through title and inset, in every app that raises its pin. No text and no order changes.
- **Something left on the device:** answers kept for use without a connection, drafts of messages and the state of the page belong to the deleted account.
- **An unknown sender is not a deleted one.** The name «Gelöschtes Konto» appears only where the server says so.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@f16451d`, section `#account-checklist`, part "Deleting one's own account (UCM-AUTH-25)". Scenes open by address, `?capture#konto/<scene>/jg` and `?capture#auth/geloescht/jg`.
Covered screens: the scenes named in ACC-D01 to ACC-D10, and `auth/login` for title and inset.
Adopted criteria: ACC-D01 to ACC-D10, ACC-S01. The other rows and the shell of the apps are context. Visual and UX parity only: it changes no permission and no data contract. The sentences and open matters in the prototype are examples of an app.
Token deltas: none; colours come from the theme of the app. The title of the sign-in pages follows the theme at phone width (23 px, prototype 24 px).

## Required evidence
- T1 `tests/myAccountDeletion.test.jsx` (new): row only if offered and not left out; open matters, none, one that appears at the last moment; right, wrong and too many passwords; right, wrong and expired code, too many tries, too many codes, a mail that cannot be sent; no code without the button, one by itself after a confirmation, none on reload; new address with its date, also together with open matters; no address; confirmation too old; neither password nor a way to confirm; every code of the contract has a sentence; without a password each way to confirm, cancelled, another account; a connection that fails while deleting; signed out and message on the sign-in page; drafts and kept answers gone; focus and announcement.
- T2 `tests/messagingDeletedAccount.test.jsx` (new): name in list, head, message, quote, members and read marks; no field for writing; an unknown sender keeps its name; a new chat with somebody else is not affected.
- T3 `tests/myAccountPage.test.jsx`: the opened profile row has a name of its own (05683df7); a long name and address can be read in full at 375 px (e6998dbf).
- T4 `tests/authFormOfAddress.test.js`: the new texts in de, en and fr.
- T5 `tests/authCard.test.jsx` (new): the title takes the page title step of the theme, the insets at phone and desktop width.
- V rows ACC-D01 to ACC-D10 and ACC-S01 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Page: `src/account/MyAccountPage.jsx` (`BUILT_IN_ROWS`, open row by `?row=<key>`), `src/account/AccountRows.jsx`, `src/account/AccountConfirmDialog.jsx`, `src/account/accountState.js` (`accountOffers`), `src/account/accountErrorText.js`, `src/account/useAccountResource.js`.
- Confirming again: `src/auth/reauth.js`, `src/auth/ReauthModal.jsx`, `src/auth/apiClient.jsx:182-194`; starting Google or Microsoft `startSocialLogin` in `src/auth/authApi.jsx`; state of the session `src/auth/AuthContext.jsx`.
- Message on the sign-in page: `src/components/LoginContent.jsx`. Frame of all sign-in pages: `src/layout/AuthCard.jsx` (`PAGE_SX`, `CARD_SX`, title); title steps `src/theme/tokens.js:246-249`.
- Names in chats: `src/messaging/conversationPreview.js:17-19`, `src/messaging/ReadTicks.jsx:99`, `src/messaging/MessageBubble.jsx`, `src/messaging/Composer.jsx:172`, `src/messaging/Thread.jsx:151`; text `MessagingThread.UNKNOWN_SENDER` in `src/i18n/messagingTranslations.ts:69`.
- Texts of the account: `src/i18n/authTranslations.ts`.
- Kept on the device: the drafts per person of the messages (`tests/messagingDraftsPerPerson.test.jsx`), the offline part of UCM-PWA-1.
- Preview page: `dev/entries.jsx:1082` (entry `account-self` with `?fixture=<scene of the prototype>`), `account-signin`, `dev/mockTransport.jsx` (answers of the server).
- Server: `django-core-micha/docs/design/account-deletion.md` (client contract), `django-core-micha/docs/design/messaging-platform.md:108-118` (`other_user_deleted`, `sender_deleted`, `Messaging.ACCOUNT_DELETED`).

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

Affected set; acceptance protocol `work-orders/UCM-AUTH-25.acceptance.json`. The V rows run against the preview page of the package (`dev/`, port 5140), which has no seeded stack, so the runner cannot judge them by itself: compare each pair of pictures at 375 and 1280 px and import the verdicts. Colours and typeface come from the theme of the preview page and are not compared. Fixtures use invented people only.

## Register + commit

Row UCM-AUTH-25. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-24 (answer "Ja, freigeben" in the Expertenchat to the question naming DCM-AUTH-19, UCM-AUTH-25, JG-UX-93, JG-AI-19 and JG-AI-20; it covers the points listed with it: a confirmation with Google before the red button for accounts without a password).

Part A revised 2026-12-25 on the operator's word in the Expertenchat ("Ja, mit Angleichen, und DCM-CHAT-50 starten"): code by mail, block after a new address, account without an address, title and inset of the sign-in pages.
Gate #1 approved by the operator 2026-12-25 (chat "AUTH-Aufgaben koordinieren", answer "Freigeben und starten" to the question naming UCM-AUTH-25 in the revised version, its start and its release as a minor version on npm; it covers Part A as of 27bb54c with the prototype f16451d).

## Completion
