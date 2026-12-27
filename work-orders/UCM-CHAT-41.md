# UCM-CHAT-41 — A lost connection no longer blanks the answers on the screen

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person keeps reading the answers of a chat while the connection is away.
- Today every answer marked `protected_response` turns empty the moment the socket closes, also for a short network loss, and stays empty until a reconnection has read the turns again. After three failed attempts it stays empty until the person presses Reconnect. The operator saw this on the staging system of jg-ferien (2026-12-26): only the buttons below the answers were left.
- Expected outcome: the answers stay on the screen until the server is reachable again; then its current version replaces them. They are removed only when the access is really gone or an authorization changes.
- Existing capabilities: the refresh after a reconnection, the removal on access loss and the refresh after an authorization change exist (UCM-CHAT-24). The display contract, `docs/design/assistant-masking.md` ("Chat display") in django-core-micha, asks for a refresh on reconnect and for omitting text only after an authorization change or a loss of chat access. Blanking on a lost connection goes beyond it.

## Scope + non-goals
- **F01** A lost connection (`connection_lost`, while the chat retries and after the last attempt) leaves the shown answers as they are, on every loaded page, however long it lasts.
- **F02** After the reconnection the server's current version replaces each protected answer, also when it is masked or empty. Until it has arrived the previous text stays. A late frame of the old socket never brings an older version back.
- **F03** `access_lost` and `session_ended` remove the protected answers at once, as today, also when they come after a lost connection.
- **F04** A change of `authorizationVersion` hides the protected answers until the server has answered, as today, also while the connection is away.
- Unchanged: an answer that is still being written when the connection is lost, the notice about the lost connection with Reconnect, the blocked sending, and conflicting versions of one answer.
- Accepted by design: if somebody loses the right to see a name exactly while their connection is away, the text they have already read stays until the connection is back.
- Non-goals: no change to the server, to masking or to the retry times; no new export, setting or text; no offline storage of chats.
- Corrects: UCM-CHAT-24
- Carried: none

## Tier · precondition / gate
- Tier: 3, small: it changes when protected text leaves the screen. Effort: 2/10.
- Precondition: none. Release as a minor or patch version; no major. jg-ferien uses 5.20.0 and adopts the new version by its own pin.

## Risks
Text could stay although the access is gone. F03 and F04 cover the two cases in which the app knows it; in all others the server decides at the reconnection.

## Required evidence
Targeted tests in `tests/chatProtectedDisplay.test.jsx`: F01 with two loaded pages, during the retries and after the last attempt; F02 with a masked and an empty current version; F03 after a lost connection; F04 while the connection is away. In "invalidates old socket callbacks and older displays on reconnect" only the expectation that the older answer disappears at the close with code 1006 is replaced; the rest of that test and all other tests stay. No new test file, no full suite.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **Affected:** `src/chat/ChatWorkspace.jsx`: `onClose` (blanks the text for every reason once the socket was open), `onOpen` (refresh after a reconnection), the effect on `authorizationVersion`, and `refreshTurns`, which decides between a stored and a shown version.
- **Reasons of a close:** `src/chat/useChatSocket.js` (`connection_lost` with `retrying` true or false) and `CHAT_CLOSE_CODES` in `src/chat/wire.js` (`access_lost`, `session_ended`).
- **Tests:** `tests/chatProtectedDisplay.test.jsx` has the socket, the protected turns and the deferred answers needed.
- **Also:** `CHANGELOG.md`, `package.json` version.
- **Environment:** no new dependency.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Configured `implementation` entry, dispatched through `run-worker.py --wo UCM-CHAT-41 --repo ui-core-micha`.

## Review routing

Tier 3: general lenses and sec_review; ui_review because the diff touches frontend.

## Verification

The tests of Required evidence and the acceptance protocol. No V row: nothing new is drawn, the thread keeps the look it has with a connection.

## Register + commit

Register via `wo.py`. The completion names the published version for the pin in jg-ferien.

## Gate record

Gate #1 approved by the operator 2026-12-27 (JG Expert chat: "Beide freigeben", for JG-AI-21 and UCM-CHAT-41).

## Completion
