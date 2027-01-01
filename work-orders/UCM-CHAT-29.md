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


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-29-T1 | T | pass | 2027-01-01 01:37 | .claude/scratch/acceptance-UCM-CHAT-29 @9460139+b47f909f; scope frontend, 1 tests, batched x2; shared batch wall 29.11s; reported test time 23.31s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.11s, tests/chatGrantsReadOnly.test.jsx 3.21s, tests/chatGroupGrants.test.jsx 1.95s, tests/chatHeaderActionAndSettingsSlots.test.jsx 1.58s, tests/chatObjectScope.test.jsx 0.81s, tests/chatWorkspace.test.jsx 5.97s, tests/grantsAccess.test.jsx 2.20s, tests/packageEntries.test.js 6.47s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-29-T2 | T | pass | 2027-01-01 01:37 | .claude/scratch/acceptance-UCM-CHAT-29 @9460139+b47f909f; scope frontend, 8 tests, batched x2; shared batch wall 29.11s; reported test time 23.31s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.11s, tests/chatGrantsReadOnly.test.jsx 3.21s, tests/chatGroupGrants.test.jsx 1.95s, tests/chatHeaderActionAndSettingsSlots.test.jsx 1.58s, tests/chatObjectScope.test.jsx 0.81s, tests/chatWorkspace.test.jsx 5.97s, tests/grantsAccess.test.jsx 2.20s, tests/packageEntries.test.js 6.47s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 9 green 9 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-29/frontend.json)
- Acceptance: 2 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-29.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 10 raised · 7 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-29-r1/collected.json, .claude/scratch/review-UCM-CHAT-29-r1-patch-delta/collected.json)
- Findings not accepted: aa289943 by_design (Part A means the shown chat; following `activeChatId` alone would break apps that do not keep it current); 2774b7f6 already_handled (the default click path receives the same series ids and indexes; jsdom has no pointer geometry); 0af6dfa0 already_handled, second review (the window is never handed an id the workspace has answered and answers each id once, so no late second callback exists).
- Carried: opened none; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: accurate
- Lessons learned: the review runner sends only Part A, so the order file belongs in the reviewed paths of a package; the chart library's default click handling needs pointer geometry (`disableVoronoi` in jsdom) and prints an untranslated overlay for a chart without points.
<!-- closeout:end -->
### Rest of the package (approved with the same Gate #1; part of the reviewed diff)

The diff under review holds the whole package. Beside UCM-CHAT-29 it carries the following approved work; judge it as in scope.

**UCM-CHART-19** (scatter chart, empty series). Expected outcome: (1) a series with `data` missing or empty causes no error and the others are drawn as usual; (2) if no series has points the chart shows its axes without points at its normal height; (3) the colours of the other series do not change when one becomes empty and the empty series is not listed in the legend; (4) points arriving later appear without a reload; (5) clicks and tooltips refer to the right point also behind an empty series. Non-goals: other chart types, a text for empty charts, removing the protection in hram, a new chart library version.

**UCM-PRIM-3** (bottom bar on phones). Expected outcome: (1) an open drawer and its backdrop lie above the bottom bar; (2) the bar still lies above the page content; (3) an app that sets its own layer keeps it. Non-goals: removing the setting in hram and kerzenziehen, `SectionNav`, the look of the bar. Accepted risk: an app that relied on the bar lying above an open drawer; each adopts the version with its own pin and check.

**UCM-AUTH-31** (Tier 1 register entry). `MyAccount.PASSWORD_GOOGLE_ONLY` shows for every account without a password: a neutral sentence in de, en, fr, sw; German and French address the reader informally.

**UCM-TEST-4** (Tier 1 register entry). `tests/packageTreeShaking.test.js` no longer depends on machine load (time limit, removal of the temporary folder); test only.

**Release.** One minor or patch version and one `CHANGELOG.md` entry for the package.

### Notes of the Orchestrator

- Look at the locked window (Part C, Verification), done 2027-01-01 after the release, on the published code: development page `/?fixture=readonly#chat-grants-propose` at 375 and 1280 pixels. Locked entries are recognisable, the switched-on ones keep their check mark and filled chip, nothing is cut off, the only button is "Schliessen". Observation, not a criterion: the white labels on the pale locked chips have low contrast.
- The implementer (claude/sonnet, no shell) ran no test; all runs are the Orchestrator's.
- Names of the new options (not fixed in Part A): `chatPermissionsReadOnly`, `chatPermissionsRequest` (`{ id, chatId }`), `onChatPermissionsRequestHandled({ id, opened })`; on `ChatGroupGrants`: `readOnly`, `openRequest`, `onOpenRequestHandled`.
- `ScatterChart` without any point: the chart library's untranslated "No data to display" is switched off (UCM-CHART-19 outcome 2 and its non-goal "a text for empty charts"); a text the app sets in `slotProps.noDataOverlay` still shows. This also applies to `series={[]}`, which showed the library text before.

