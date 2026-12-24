# UCM-AUTH-25 — Row «Konto löschen» in «Mein Konto», and deleted accounts in chats

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person deletes the own account in «Mein Konto», in the same way in every app that offers it, and knows before what goes and what stays.
- Expected outcome, with a minor version:
  - **The row** «Konto löschen» is the last one under «Einstellungen» and appears only if the server says that the app offers it. An app gets it by moving its pin; it can leave the row out like the other rows.
  - **Something open:** the opened row lists what has to be settled first, each with one sentence and a button that leads there, and offers no deleting. Coming back, the list is asked again.
  - **Nothing open:** the row says what is deleted, that it cannot be undone and what stays without the name, asks for the password and has one red button. The sentences come from the server.
  - **Without a password:** first the person confirms with Google, Microsoft or a passkey, as far as connected. Back on the page the same row is open and says so. Only then the red button appears.
  - **Afterwards** the person is signed out and on the sign-in page, with a message that the account is deleted and that a confirmation comes by mail. The page behind it, the browser's way back and what the app keeps on the device show nothing of the account any more.
  - **In chats** the other person of a private chat is called «Gelöschtes Konto», in the list, the head of the chat and the messages. Instead of the field for writing stands one sentence that this account no longer exists. In groups the name is the same. «Unbekannte Person» stays for every other case.
- Existing capabilities: «Mein Konto» with its rows (UCM-AUTH-21), confirming again for passkeys, the messages on the sign-in page (UCM-AUTH-20), the server side with open matters, confirmation and the mark for deleted accounts in answers about messages (DCM-AUTH-19).

## Scope + non-goals
- In scope: the row in all its states, the way through Google or Microsoft and back, the message on the sign-in page, the deleted account in chats, texts in de, en and fr with du and tu, entries in the preview page of the package, tests, `CHANGELOG.md`, version bump.
- Decided by the operator 2026-12-24: open matters first, at once with the password, the other person keeps a private chat under the name «Gelöschtes Konto».
- Rules, decided:
  - A wrong password keeps the row open, empties the field and puts the focus there. Too many attempts say when to try again.
  - Something that becomes open at the last moment replaces the field by the list.
  - If the connection fails while deleting, the page says that it does not know whether it worked and asks the server again before it offers anything.
  - The return from Google or Microsoft with another account, or cancelled, says so in the row and deletes nothing.
- Replaces / removes: nothing.
- Deliberately keeps (not drawn): the old account page without this row; the list of accounts of the administration.
- Explicit non-goals / do-not-touch: what an app deletes or keeps; an export of one's own data; the order of the other rows; moving the account texts into a file of their own (edea5251).
- Carried: 05683df7 (UCM-AUTH-21), e6998dbf (UCM-AUTH-21)

## Tier · precondition / gate
- Tier: 2 (new logic behind a minor release; who may delete, and with what confirmation, is decided by the server in DCM-AUTH-19).
- Effort: 5/10.
- Precondition: DCM-AUTH-19 published, UCM-AUTH-20 landed. With an older server the row does not appear.
- Follow-up: JG-UX-93 is the first app.

## Risks
- **Deleting by accident.** The row says that it cannot be undone, the button is red and names what it does, Enter in the password field does the same as the button and nothing else. Coming back from Google deletes nothing by itself.
- **Password managers:** the field is the present password (`current-password`), so that none offers to save a new one.
- **Something left on the device:** answers kept for use without a connection, drafts of messages and the state of the page belong to the deleted account.
- **An unknown sender is not a deleted one.** The name «Gelöschtes Konto» appears only where the server says so.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@f4f81dc`, section `#account-checklist`, part "Deleting one's own account (UCM-AUTH-25)". Scenes open by address, `?capture#konto/<scene>/jg` and `?capture#auth/geloescht/jg`.
Covered screens: the scenes named in ACC-D01 to ACC-D06.
Adopted criteria: ACC-D01 to ACC-D06. The other rows and the shell of the apps are context. Visual and UX parity only: it changes no permission and no data contract. The sentences and open matters in the prototype are examples of an app.
Token deltas: none; colours come from the theme of the app.

## Required evidence
- T1 `tests/myAccountDeletion.test.jsx` (new): row only if offered and not left out; open matters, none, one that appears at the last moment; right, wrong and too many passwords; nothing sent before the button; without a password each way to confirm, cancelled, another account; a connection that fails while deleting; signed out and message on the sign-in page; drafts and kept answers gone; focus and announcement.
- T2 `tests/messagingDeletedAccount.test.jsx` (new): name in list, head, message, quote, members and read marks; no field for writing; an unknown sender keeps its name; a new chat with somebody else is not affected.
- T3 `tests/myAccountPage.test.jsx`: the opened profile row has a name of its own (05683df7); a long name and address can be read in full at 375 px (e6998dbf).
- T4 `tests/authFormOfAddress.test.js`: the new texts in de, en and fr.
- V rows ACC-D01 to ACC-D06 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Page: `src/account/MyAccountPage.jsx` (`BUILT_IN_ROWS`, open row by `?row=<key>`), `src/account/AccountRows.jsx`, `src/account/AccountConfirmDialog.jsx`, `src/account/accountState.js` (`accountOffers`), `src/account/accountErrorText.js`, `src/account/useAccountResource.js`.
- Confirming again: `src/auth/reauth.js`, `src/auth/ReauthModal.jsx`, `src/auth/apiClient.jsx:182-194`; starting Google or Microsoft `startSocialLogin` in `src/auth/authApi.jsx`; state of the session `src/auth/AuthContext.jsx`.
- Message on the sign-in page: `src/components/LoginContent.jsx` after UCM-AUTH-20.
- Names in chats: `src/messaging/conversationPreview.js:17-19`, `src/messaging/ReadTicks.jsx:99`, `src/messaging/MessageBubble.jsx`, `src/messaging/Composer.jsx:172`, `src/messaging/Thread.jsx:151`; text `MessagingThread.UNKNOWN_SENDER` in `src/i18n/messagingTranslations.ts:69`.
- Texts of the account: `src/i18n/authTranslations.ts`.
- Kept on the device: the drafts per person of the messages (`tests/messagingDraftsPerPerson.test.jsx`), the offline part of UCM-PWA-1.
- Preview page: `dev/entries.jsx:1082` (entry `account-self` with `?fixture=<scene of the prototype>`), `account-signin`, `dev/mockTransport.jsx` (answers of the server).
- Server: `django-core-micha/work-orders/DCM-AUTH-19.md` and the documents named there.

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

## Completion
