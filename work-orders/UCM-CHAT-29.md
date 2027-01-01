# UCM-CHAT-29 — Chat permissions can be shown without being changeable, and opened by the app

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: an app can show the permissions of a chat as "view only", and it can open the window from its own button without searching for the gear on the page.
- Expected outcome:
  1. **View only.** The app can mark the permissions of the chat as not changeable. The settings button stays. The window opens and shows the current permissions, all of them locked: nothing can be selected, no "Speichern". The one button at the bottom closes the window.
  2. In this state no change is sent to the server, also not when the state switches to "view only" while the window is open with unsaved changes.
  3. The link an app adds at the end of the window (`renderSettingsExtra`) stays and works.
  4. The window can be left by keyboard, and a screen reader hears the locked entries with their state.
  5. **Opening by the app.** The app can ask the workspace to open the window for the current chat. One request opens it once; a request for another chat than the open one, or for a chat without settings, does nothing. After closing, the focus returns to the element that had it before.
  6. Without the new options everything stays as today.
- Existing capabilities: the window (`ChatGroupGrants`), its body with a `disabled` state, and the pattern of a one-time request from the app (`draftRequest`).

## Scope + non-goals
- In scope: both options on `ChatWorkspace` and on the window, a state in the development page, tests, the documentation of the options, `CHANGELOG.md`, version bump (with the package).
- Decided by the operator on 30 December 2026: the gear stays, the window shows the permissions locked.
- Carried: none
- Non-goals: archived chats (the server refuses to read their permissions, `409 archived`; needs a change in dcm first); hiding the button (`hideChatPermissions` exists); the use in maana (MAANA-CHAT-28). Left open on purpose: carried rows bc138c04 and 73e81287 (UCM-CHAT-36) and the rows on `ChatWorkspace.jsx`.
- "View only" is a matter of display. Whether a change is allowed is decided by the server, as today.

## Tier · precondition / gate
- Tier: 3 (raised by the operator, see Gate record; the change itself has no Tier 3 surface). Effort: 3/10.
- Package: UCM-CHAT-29, UCM-CHART-19 and UCM-PRIM-3 are one package: one session, one release. The Tier 1 entries UCM-AUTH-31 and UCM-TEST-4 join it.

## Risks
- The window opens twice or again after a rerender of the app. Outcome 5 and T1 cover it.
- Rollback: the previous version.

## Required evidence
- T1, new file `tests/chatGrantsReadOnly.test.jsx`: outcomes 1 to 6, with the switch while the window is open, no save request in any view-only case, repeated renders with the same request, request for another chat, focus after closing.
- T2: the existing tests of the window and the workspace stay green (files in the protocol).
- No V row: there is no prototype; the window is the existing one with locked entries.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **Window:** `src/chat/ChatGroupGrants.jsx` (button, dialog, `load`, `save`, `close`), body `src/externalAi/ConsentControls.jsx:60` (`GrantsBody`, `disabled`).
- **Workspace:** `src/chat/ChatWorkspace.jsx:85-110` (documentation of the props), `:1025` (where the window is created), `draftRequest` and `onDraftRequestApplied` as the pattern for a one-time request.
- **Texts:** `Chat.close` exists in `src/i18n/chatTranslations.ts`.
- **Development page:** `dev/grantsEntries.jsx` (`ChatGrantsEntry`, `?fixture=` values), route `#chat-grants-propose`; the new state gets the value `readonly` and shows the window open.
- **Export and prop lists checked by tests:** `tests/chatExports.test.js`, `tests/packageEntries.test.js`.
- **First user (read only):** `maana/frontend/src/qda/assistant/AssistantChat.jsx:181` (searches the button by its title).

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 3 with frontend: requirements, engineering, tests, `ui_review` and `sec_review`, one round over the diff of the whole package.

## Verification

Acceptance protocol `work-orders/UCM-CHAT-29.acceptance.json`. No CI run of its own beyond the release run. Look once at the locked window in the development page (`/?fixture=readonly#chat-grants-propose`) at 375 and 1280 pixels: locked entries are recognisable, it stays visible which are switched on, nothing is cut off.

## Register + commit

Per `AGENTS.md` → Finalize. The completion report names the published version and the names of the options for MAANA-CHAT-28.

## Gate record

Gate #1 approved by the operator 2026-12-31 (chat "AUTH-Aufgaben koordinieren", answer "Freigeben und starten" to the three packages): package UCM-CHAT-29, UCM-CHART-19, UCM-PRIM-3 with UCM-AUTH-31 and UCM-TEST-4, including its minor or patch release. It starts after UCM-AUTH-32 has landed.

2027-01-01, Operator: the package is raised to Tier 3 (chat "AUTH-Aufgaben koordinieren", answer "Ja" to the proposal to check it as Tier 3 like the package of DCM-CHAT-31), to match the register rows; review lenses are requirements, engineering, tests, ui_review and sec_review. UCM-AUTH-32 has landed (5.25.0), the package may start.

## Completion

