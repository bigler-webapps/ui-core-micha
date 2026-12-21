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


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| PROP-T1 | T | pass | 2026-12-21 18:56 | .claude/scratch/acceptance-UCM-CHAT-36 @0ab0807+a223994a; scope frontend, 1 tests, batched x2; shared batch wall 26.30s; reported test time 18.80s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.38s, tests/chatGroupGrants.test.jsx 2.17s, tests/chatObjectScope.test.jsx 1.26s, tests/externalAiAdoption.test.jsx 0.77s, tests/externalAiConnections.test.jsx 1.58s, tests/externalAiConsentLayout.test.jsx 1.04s, tests/externalAiConsentObjects.test.jsx 1.44s, tests/grantsAccess.test.jsx 2.51s, tests/i18nAggregate.test.js 0.09s, tests/packageEntries.test.js 6.54s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| PROP-T4 | T | pass | 2026-12-21 18:56 | .claude/scratch/acceptance-UCM-CHAT-36 @0ab0807+a223994a; scope frontend, 1 tests, batched x2; shared batch wall 26.30s; reported test time 18.80s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.38s, tests/chatGroupGrants.test.jsx 2.17s, tests/chatObjectScope.test.jsx 1.26s, tests/externalAiAdoption.test.jsx 0.77s, tests/externalAiConnections.test.jsx 1.58s, tests/externalAiConsentLayout.test.jsx 1.04s, tests/externalAiConsentObjects.test.jsx 1.44s, tests/grantsAccess.test.jsx 2.51s, tests/i18nAggregate.test.js 0.09s, tests/packageEntries.test.js 6.54s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| PROP-T5 | T | pass | 2026-12-21 18:56 | .claude/scratch/acceptance-UCM-CHAT-36 @0ab0807+a223994a; scope frontend, 1 tests, batched x2; shared batch wall 26.30s; reported test time 18.80s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.38s, tests/chatGroupGrants.test.jsx 2.17s, tests/chatObjectScope.test.jsx 1.26s, tests/externalAiAdoption.test.jsx 0.77s, tests/externalAiConnections.test.jsx 1.58s, tests/externalAiConsentLayout.test.jsx 1.04s, tests/externalAiConsentObjects.test.jsx 1.44s, tests/grantsAccess.test.jsx 2.51s, tests/i18nAggregate.test.js 0.09s, tests/packageEntries.test.js 6.54s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| PROP-T6 | T | pass | 2026-12-21 18:56 | .claude/scratch/acceptance-UCM-CHAT-36 @0ab0807+a223994a; scope frontend, 1 tests, batched x2; shared batch wall 26.30s; reported test time 18.80s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.38s, tests/chatGroupGrants.test.jsx 2.17s, tests/chatObjectScope.test.jsx 1.26s, tests/externalAiAdoption.test.jsx 0.77s, tests/externalAiConnections.test.jsx 1.58s, tests/externalAiConsentLayout.test.jsx 1.04s, tests/externalAiConsentObjects.test.jsx 1.44s, tests/grantsAccess.test.jsx 2.51s, tests/i18nAggregate.test.js 0.09s, tests/packageEntries.test.js 6.54s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-36-T1 | T | pass | 2026-12-21 18:56 | .claude/scratch/acceptance-UCM-CHAT-36 @0ab0807+a223994a; scope frontend, 10 tests, batched x2; shared batch wall 26.30s; reported test time 18.80s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.38s, tests/chatGroupGrants.test.jsx 2.17s, tests/chatObjectScope.test.jsx 1.26s, tests/externalAiAdoption.test.jsx 0.77s, tests/externalAiConnections.test.jsx 1.58s, tests/externalAiConsentLayout.test.jsx 1.04s, tests/externalAiConsentObjects.test.jsx 1.44s, tests/grantsAccess.test.jsx 2.51s, tests/i18nAggregate.test.js 0.09s, tests/packageEntries.test.js 6.54s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| PROP-V1 | V | pass | 2026-12-21 18:57 | .claude/scratch/acceptance-UCM-CHAT-36 | image judge (reader agent, Haiku), 375 and 1280: Lesen selected with check, Vorschlagen unselected, scope toggle and both sections, header without Nur lesen |
| PROP-V2 | V | pass | 2026-12-21 18:57 | .claude/scratch/acceptance-UCM-CHAT-36 | image judge (reader agent, Haiku), 375 and 1280, fixture route fixture=both: both chips selected with check marks, no explanatory line, rights unselected |
| PROP-V3 | V | pass | 2026-12-21 18:57 | .claude/scratch/acceptance-UCM-CHAT-36 | image judge (reader agent, Haiku), 375 and 1280: no Zugriff row, header Nur lesen and Namen maskiert, sections and footer present |
| PROP-V4 | V | pass | 2026-12-21 18:57 | .claude/scratch/acceptance-UCM-CHAT-36 | image judge (reader agent, Haiku), 375 and 1280: Zugriff chips, scope toggle, rights selected except Links zu Interviews, no switches or Schreiben, Abbrechen and Speichern visible |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 13 green 13 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-36/frontend.json)
- Acceptance: 9 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-36.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high, claude/haiku, agy/claude-sonnet-5-5-high · lenses: requirements, engineering, tests, sec_review, ui_review · 92 raised · 51 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-36-r1/collected.json, .claude/scratch/review-UCM-CHAT-36-r2/collected.json)
- Findings not accepted: 34131a71 defect already_handled; 54e27d2f nit by_design; 4d614aa8 nit by_design; 0cf063cb nit by_design; b4278727 defect by_design; aa04f9b2 defect by_design; 8d3fe2df defect by_design; 1dcc5acf defect other; 282ea6e0 nit incorrect; 7aae088a defect out_of_scope; 5bdc8fd5 defect by_design; 8eb6e0b6 nit incorrect; 1295621c defect by_design; f2ebba8a defect by_design; 825824bc defect by_design; 48f7bc72 nit by_design; bf79f285 unknown by_design; 276b1a60 unknown already_handled; 36ed70cf blocker incorrect; ef848b5d defect already_handled; 0d6d6ad9 defect incorrect; 5b271eb6 defect already_handled; 7807f55a defect incorrect; ee47b097 defect by_design; 848f69d5 defect incorrect; 4df2dcf8 defect by_design; 8c31424b defect by_design; 1422b4e3 nit already_handled; a4efdbec nit other; 94e34053 nit out_of_scope; 434a2dc5 blocker out_of_scope; 8a0fcba9 defect incorrect; e94fd520 nit by_design; b981c448 defect by_design; 34e233d9 defect incorrect; eac52c66 defect by_design; bcc5705b defect incorrect; 318c20d6 nit out_of_scope; 980cd5b3 blocker incorrect; e8831b24 defect out_of_scope; 10cbe3be nit other [Reasons: by_design means the behaviour is Part A or the DCM-CHAT-46 contract (tooltip detail, Save disabled without a right or access chip, removed reauthorize and ineffective-member display, approved copy without an explanatory line, dialog width passed the visual check, breaking removals named in Part A); incorrect covers the two write-kind-group blockers (the server rejects catalogue groups with `kind`, group_grants.py:93), the existing acceptance protocol and layout suite, and stale-effects claims (Approve is disabled while loading); out_of_scope is the server-side rejection tests of DCM-CHAT-46; already_handled means the contract paths were checked against the DCM-CHAT-46 docs and the PROP-V captures exist; other is the scope-qualified search label and the brittle harness poll, both pre-existing patterns]
- Carried: opened bc138c04, b047b6e0, 73e81287, 9ba1ea9b, 6e71c1eb, c83ed6a5; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high, claude/haiku, agy/claude-sonnet-5-5-high
- Part B: errors: `dev/main.jsx` (locale hash list) and `dev/objectScopeEntries.jsx` (orphaned by the harness move) were not named; found by the implementer
- Lessons learned: name every file the change deletes or must edit under `dev/` in Part B: the restricted Claude writer has no delete tool and the workspace guard blocked `dev/main.jsx`, so the Orchestrator did those two repo-state edits. A V row whose setup clicks a toggle is not idempotent across widths in the runner: a state that needs a click gets a harness fixture route (`?fixture=both`) instead. V verdicts come only from the image judge (reader agent on Haiku) or the operator, never from the Orchestrator's own look. The chat dialog now renders `ExternalAi.*` strings: consumers must load `uiCoreTranslations` or both bundles (carried row).
<!-- closeout:end -->

Orchestrator notes (UCM-CHAT-36):

- Author: claude/sonnet L3 (implementation) and claude/sonnet L2 (one fix dispatch); Codex routes were on quota hold. Round 1 reviews ran on agy gemini-helium (requirements, engineering, sec_review, ui_review) and claude/haiku (tests); round 2 on agy claude-sonnet-5-5 (engineering, sec_review, same model family as the author) and claude/haiku. Payload flags none, standing grant.
- V rows PROP-V1 to PROP-V4: judged by the read-only reader agent on Haiku (manual path, the harness has no synthetic seed) and recorded with `--record-verdicts`; a first set recorded from the Orchestrator's own look was replaced. PROP-V2 at 1280 failed once in the judge's hands because the runner's setup click toggled the chip off on the reused page; the protocol now loads that state through the harness route `/?fixture=both#external-ai-consent-propose` (same criterion text, no click) and the toggle stays covered by `tests/grantsAccess.test.jsx` (PROP-T1, PROP-T5).
- Round 1: 37 findings, one fix dispatch (stored effects preserved when proposals are not offered, locked-group reason text, search field lock, tooltip focus, harness payload echo, test additions). Round 2 (closing) raised three blockers, rejected with evidence: enabled write-kind groups cannot exist because the server rejects catalogue groups carrying `kind` (`django_core_micha/assistant/group_grants.py:93`, DCM-CHAT-46); server-side rejection tests belong to the DCM-CHAT-46 repository. Accepted open defects and nits are carried in `work-orders/carried.md` (6 rows).
- Not done by design: `ExternalAiConnections` unchanged; no version bump; consumers importing `ObjectScopePicker`, its sx entry, `ConsentSections` or the removed `Chat.*` keys adopt with the major.