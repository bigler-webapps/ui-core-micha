# UCM-CHAT-36 · One grants body for consent and chat permissions, with proposals

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome

- Ziel: the external AI consent page (`ExternalAiConsent`) and the chat permissions dialog (`ChatGroupGrants`) render one shared grants body with the access chips «Lesen» and «Vorschlagen», as drawn in the pinned prototype.
- Expected outcome:
  - One ucm component renders, for both surfaces: the row «Zugriff» with two independent toggle chips «Lesen» and «Vorschlagen», the object scope toggle «Alle» / «Auswahl» with its list, and the functional rights as chips in their sections with «Alle» / «Keine» and the member list and unavailable reason in the chip tooltip.
  - «Lesen» is selected on load unless the stored grant says otherwise; «Vorschlagen» is not. The chips are independent: read only, read and propose, propose only. With no access chip or no functional right selected, «Zugriff freigeben» and «Speichern» are disabled.
  - The «Zugriff» row appears only when the catalogue offers proposal tools. Without them the consent header keeps the chip «Nur lesen»; with them that chip is not shown. «Namen maskiert» stays.
  - There is no separate proposal group and no explanatory line under the chips.
  - The consent form posts the selected effects with the groups and object selection. The chat dialog saves the effects with the group ids; the stale, error and saved states work as today.
  - Chat-Freigaben keeps: the title with close button, «Gilt für diesen Chat», «Abbrechen» and «Speichern», the settings button with its count, and the loading, error, stale and saved states. The count reflects the functional rights, not the chips.
  - Removed from Chat-Freigaben: the sections «Lesen» and «Schreiben», group rows with expand button, member list and switch, the captions «x von y verfügbar», per-group scope chips, the scope row with «Auswählen» and its in-place picker (`ObjectScopePicker`, its kit sx entry `ObjectScopePicker.option` and the `Chat.objects*` keys), the empty texts «Keine Leseaktionen im Chat» and «Keine Schreibaktionen im Chat», the confirmation captions (`Chat.grantsDirect`, `Chat.grantsConfirm`, `Chat.grantsMixed`), the hint `Chat.grantsReauthorizeHint` and the `reauthorize_group_ids` request field.
  - Translations for the new texts in de, en, fr and sw. Dev harness entries render the three prototype states with synthetic data in the maana theme.
- Existing capabilities: `ConsentSections` and `ConsentScopePicker` in `src/externalAi/ConsentControls.jsx` are the base of the shared body; the chat API client in `src/chat/api.js`; the dev harness `dev/entries.jsx`. The wire contract comes from django-core-micha DCM-CHAT-46.

## Scope + non-goals

- In scope: the shared grants body, `ExternalAiConsent`, `ChatGroupGrants`, the removals listed above, the chat API payload, translations, harness entries, tests.
- Explicit non-goals / do-not-touch: `ExternalAiConnections` (unchanged; showing effects there is not drawn), the chat thread and composer, theme tokens, any backend, any consuming app, the version number (the last WO of the series sets the major the operator approves).
- Carried: none

## Tier · precondition / gate

- Tier 3: shared core, the grants a user gives an AI client and breaking removals (`ObjectScopePicker`, kit sx entry, translation keys). Effort: 6/10.
- Precondition: DCM-CHAT-46 contract on django-core-micha `main` (field names of effects and offer flag).

## Risks

- A save that sends `propose` when only «Lesen» is selected widens access; the payload is the first test target.
- Losing the stale handling while replacing the dialog body lets a user overwrite grants changed elsewhere.
- Consuming apps that import `ObjectScopePicker` or its sx entry break; they adopt with the major.

## Mandatory prototype acceptance criteria

Prototype: `ui-core-micha/work-orders/assets/app-prototype.html@eb8f61d`, scene `?scene=consent-propose`, checklist section `#cp-acceptance`.
Covered screens: consent with proposals offered, initial and with «Vorschlagen» selected (PROP-V1, PROP-V2); consent for an app without proposals (PROP-V3); Chat-Freigaben with proposals offered (PROP-V4); each at 375 and 1280 px.
Adopted criteria: PROP-V1, PROP-V2, PROP-V3, PROP-V4, PROP-T1, PROP-T4, PROP-T5, PROP-T6 with their expected results. PROP-T1 and PROP-T6 are also adopted by DCM-CHAT-46 for the backend side.
Visual/UX parity guardrail: layout, hierarchy, copy and states as drawn; the maana accent comes from the consumer theme.
Token delta list: none — drawn from the maana theme (primary `#3D5A99`, DM Sans) and the ucm baseline.
Copy approved by the operator: «Zugriff», «Lesen», «Vorschlagen»; no explanatory line under the chips.
Coverage: as stated in the prototype's coverage section; replaces and removes the elements listed under Expected outcome; deliberately keeps the loading, error, stale and saved states and the connections list.

## Required evidence

- New `tests/grantsAccess.test.jsx`: chips load as «Lesen» only and toggle independently; the consent posts the effects matching the chips (PROP-T1); the dialog saves them and shows both chips after reload, with the count unchanged by the chips (PROP-T5); disabled actions without access chip or functional right; no «Zugriff» row and no confirmation caption without proposal tools (PROP-T4); both surfaces render the same component and the save sends no `reauthorize_group_ids` (PROP-T6).
- Existing suites updated to the new body: `chatGroupGrants.test.jsx`, `chatObjectScope.test.jsx`, `externalAiConsentObjects.test.jsx`, `externalAiConsentLayout.test.jsx`, `externalAiAdoption.test.jsx`, `externalAiConnections.test.jsx`, `chatGrantLocaleRefresh.test.jsx`; `chatGroupReauthorization.test.jsx` is removed with the hint; `chatExports.test.js`, `packageEntries.test.js`, `i18nAggregate.test.js` stay green.
- PROP-V1 to PROP-V4 in the dev harness at 375 and 1280 px against the pinned prototype.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Chat dialog: `src/chat/ChatGroupGrants.jsx:9-12` (confirmation captions), `:14-27` (state), `:53-99` (load, stale, save payload with reauthorize ids), `:104-141` (dialog body and actions); mounted at `src/chat/ChatWorkspace.jsx:963`.
- Picker to remove: `src/chat/ObjectScopePicker.jsx`, `src/chat/kitSxRegistry.js:11`, `:56`.
- Consent page: `src/externalAi/ExternalAiConsent.jsx:12-68` (`:36` read-kind filter, `:42` header chips, `:58` sections).
- Shared base: `src/externalAi/ConsentControls.jsx:8` (`ConsentScopePicker`), `:32` (`ConsentSections`).
- Chat API: `src/chat/api.js`, `src/chat/wire.js`.
- Translations: `src/i18n/chatTranslations.ts:12-38` (grant and object keys), `src/i18n/externalAiTranslations.ts:2-12`.
- Exports: `src/index.js:195`, `src/entries/chat.js:5`.
- Dev harness: `dev/entries.jsx:1170-1171` (`#chat-object-grants`, `#external-ai-consent-objects` are the precedent); new entries `#external-ai-consent-propose`, `#external-ai-consent-read`, `#chat-grants-propose`.
- Tests: `tests/chatGroupGrants.test.jsx`, `tests/chatGroupReauthorization.test.jsx`, `tests/chatObjectScope.test.jsx`, `tests/chatGrantLocaleRefresh.test.jsx`, `tests/externalAiConsentObjects.test.jsx`, `tests/externalAiConsentLayout.test.jsx`, `tests/externalAiAdoption.test.jsx`, `tests/externalAiConnections.test.jsx`, `tests/chatExports.test.js`, `tests/packageEntries.test.js`, `tests/i18nAggregate.test.js`.
- Wire contract: django-core-micha `docs/design/assistant-mcp.md` and `docs/design/assistant-chat.md` as landed by DCM-CHAT-46.
- Visual spec: `work-orders/assets/app-prototype.html` scene `consent-propose`.
- Environment: Vitest; harness served by Vite at 127.0.0.1:5140.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-CHAT-36 --repo ui-core-micha` with `--area frontend`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: requirements, engineering and tests lenses, `ui_review` and `sec_review`, concurrently.

## Verification

Run `work-orders/UCM-CHAT-36.acceptance.json` (T rows through `tests.py --repo ui-core-micha --scope frontend --wo UCM-CHAT-36`, V rows PROP-V1 to PROP-V4 in the harness) and the rendered two-width side-by-side against `app-prototype.html@eb8f61d?scene=consent-propose`. The prototype scene loads only through `?scene=consent-propose`. The V rows are not judge-eligible: ui-core-micha's harness is a static Vite page with synthetic props and no seeded app scope, so no `synthetic_seed` applies; import the verdicts manually after the side-by-side.

## Register + commit

Register through `wo.py`; land on ucm `main` without a version bump.

## Gate record

Gate #1 approved by the operator 2026-12-21 (BCO Expertenchat, answer "Gate #1 freigeben" for the whole billing package; removals, schema drops, the masking id check and the write gate as named in the Envelope)

## Completion
