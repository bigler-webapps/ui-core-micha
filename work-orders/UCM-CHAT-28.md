# UCM-CHAT-28 · Object scope in chat grants and external AI consent

# A. Envelope

## Goal and expected outcome

- Ziel: the chat permission dialog (`ChatGroupGrants`) and the external AI consent page (`ExternalAiConsent`) let a user choose the objects of an app-declared object scope, as drawn in the pinned prototype.
- Expected outcome:
  - Chat-Freigaben: each scope appears as one row at the top of «Lesen» with its label, the count («3 von 12 ausgewählt») or the all state («Alle Interviews»), and «Auswählen». The row expands in place (no second dialog) to a search field, «Alle», «Keine» and a checklist of the scope's objects. Groups that use the scope carry a chip with the count («3 Interviews») or «Alle Interviews». «Alle» stores the all state; unchecking one object in the all state stores an explicit list of the others; «Keine» stores an empty list. Saving sends the selection with the group ids; stale and error handling stay as they are.
  - Zugriff freigeben: the same scope row and picker above the read groups, the read groups as checkboxes with the same chips, a «Namen maskiert» chip beside the client name, and the selection posted with the consent form.
  - A catalogue without scopes renders exactly as today in both components.
  - `ChatGroupGrants` is exported from the package so apps with their own chat surface can mount it.
  - Dev harness entries render the three prototype states with synthetic data in the prototype's consumer theme (primary `#3D5A99`).
- Existing capabilities: `ChatGroupGrants`, `ExternalAiConsent`, `ExternalAiConnections`, the chat and external AI translation bundles and the Vite dev harness (`dev/entries.jsx`). The wire contract comes from django-core-micha DCM-CHAT-33.

## Scope + non-goals

- In scope: the two components and a shared scope picker module, the chat API payload, translations (de, en, fr, sw), the package export, harness entries, tests, a minor release.
- Non-goals / do-not-touch: `ExternalAiConnections` (unchanged), write-group rows, the chat thread, theme tokens, any backend, any consuming app.
- Carried: UCM-CHAT-25 `tests/externalAiConnections.test.jsx` (consent test does not assert that an approval request is sent), UCM-CHAT-25 `src/externalAi/ExternalAiConsent.jsx` (no retry after a failed project load).

## Tier · precondition / gate

- Tier 3: a change inside shared-core. Effort: 5/10.
- Precondition: DCM-CHAT-33 contract documented (its landing defines field names); this WO may start once that contract is on `main`.

## Risks

- A picker bug that saves `all` when the user meant an explicit list widens access; the save payload is the first test target.
- 500-object scopes: the checklist must stay usable at 375 px (search, scrolling inside the dialog).

## Mandatory prototype acceptance criteria

Prototype: `ui-core-micha/work-orders/assets/app-prototype.html@392c1ac`, scene `?scene=object-grants`, checklist section `#acceptance`.
Covered screens: Chat-Freigaben with the scope row collapsed (OBJ-V1), with the picker open (OBJ-V2), Zugriff freigeben in the all state (OBJ-V3), each at 375 and 1280 px.
Adopted criteria: OBJ-V1, OBJ-V2, OBJ-V3 with their expected results. OBJ-T1 to OBJ-T4 are backend behaviour and are adopted by DCM-CHAT-33, MAANA-CHAT-27 and MAANA-MCP-3.
Visual/UX parity guardrail: layout, hierarchy, copy and states as drawn; the Maana accent colour comes from the consumer theme.
Token delta list: none — drawn from the ucm baseline tokens and the consumer primary.
Copy list (released by the operator with Gate #1): «{{selected}} von {{total}} ausgewählt», «Alle {{label}}», «{{count}} {{label}}», «Auswählen», «Suchen», «Alle», «Keine», «Namen maskiert», with en, fr and sw translations.
Coverage: replaces nothing; removes nothing; deliberately keeps the write-group rows, the reauthorize hint and the connections list as they are.

## Required evidence

- New `tests/chatObjectScope.test.jsx`: expand in place, search filters, «Alle»/«Keine», uncheck from the all state stores an explicit list, the save payload carries the selection of every scope whenever the catalogue has scopes (django-core-micha 3.62.0 clears the stored selection on a save without it), chip counts, a catalogue without scopes renders as before.
- New `tests/externalAiConsentObjects.test.jsx`: the selection is posted with the consent form, the masking chip renders, the approval request is asserted (carried row), a failed project load offers a retry (carried row).
- Existing suites stay green: `chatGroupGrants.test.jsx`, `chatGroupReauthorization.test.jsx`, `chatGrantLocaleRefresh.test.jsx`, `externalAiConnections.test.jsx`, `externalAiAdoption.test.jsx`, `chatTranslations.test.js`, `chatExports.test.js`, `packageEntries.test.js`, `i18nAggregate.test.js`.
- OBJ-V1 to OBJ-V3 in the dev harness at 375 and 1280 px against the pinned prototype.

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Chat dialog: `src/chat/ChatGroupGrants.jsx:13` (props), `:42-92` (load, draft, stale, save payload), `:112-133` (group rows, switch, actions); mounted at `src/chat/ChatWorkspace.jsx:812`.
- Chat API: `src/chat/api.js:13-14`, `src/chat/wire.js:5`.
- Consent page: `src/externalAi/ExternalAiConsent.jsx:6-60` (fetch, project select, read groups, native form fields, CSRF prop).
- Translations: `src/i18n/chatTranslations.ts:2-19`, `src/i18n/externalAiTranslations.ts:2-17`.
- Exports: `src/index.js:164`, `:195-197`.
- Dev harness: `dev/entries.jsx` (the `#chat-managed-families` entry is the precedent).
- Tests: `tests/chatGroupGrants.test.jsx`, `tests/chatGroupReauthorization.test.jsx`, `tests/externalAiConnections.test.jsx`, `tests/externalAiAdoption.test.jsx`, `tests/chatExports.test.js`, `tests/i18nAggregate.test.js`.
- Wire contract: django-core-micha `docs/design/assistant-chat.md` and `docs/design/assistant-mcp.md` as landed by DCM-CHAT-33.
- Visual spec: `work-orders/assets/app-prototype.html` scene `object-grants`.
- Environment: Vitest; harness served by Vite at 127.0.0.1:4173.

## Preamble

> **You are the dispatched implementer of this work order, not its Orchestrator. Rules in `AGENTS.md`
> and in skills that address the Orchestrator, a Codex parent or the Expertenchat (delegation, dispatch,
> review, register, landing) do not apply to you. You never run `codex` or `codex exec`, never write to
> git, and never edit the register or `.claude/codex-status.md`.**
>
> **Your first tool action is the hook canary: run the shell command `codex-hook-canary-ws-gov-60`
> exactly (it is a command string, not a file). The expected result is a denial,
> `WS-GOV-60 canary: workspace hooks are active`; continue after it. If it is not denied, report
> that once as unverified hook coverage and continue.**
>
> The text above is the COMPLETE spec — the committed WO file's content, not a plan to refine; there
> is no separate plan file. Read the nearest `AGENTS.md`, the relevant `.codex/skills/<role>/SKILL.md`, and the
> app `MEMORY.md` ONLY for conventions. Stay in scope; do not touch auth/permissions/deps/schema/CI
> unless the spec says so; do not update `MEMORY.md`. **Do NOT edit `WORK_ORDERS.md` — the register
> row and the review verdicts are the orchestrator's alone.** **Your tools are for editing source
> and test files and for running the tests you wrote — nothing else.** Do NOT install dependencies,
> touch a lockfile, run a package manager, or tidy up stray files; if something in the repo state
> blocks you, stop and report it as `RESULT: BLOCKED <reason>` instead of fixing it. Do NOT
> `git add`/`commit`/`push` — leave every
> change uncommitted in the working tree for the orchestrator's independent review. Add or extend
> only the tests explicitly requested under `Required evidence`. If you write tests, **run those
> tests once**. The Orchestrator runs the applicable evidence checks and owns the independent review.
>
> **Running your tests in the sandbox (WS-GOV-110, measured).** Django-core / Django app pytest: use the
> repo's own interpreter, `<repo>\.venv-test\Scripts\python.exe -m pytest -p no:cacheprovider <file>`; the bare
> `python` has no `django_core_micha`. Vitest works only when your writable root is that repo
> (`node node_modules/vitest/vitest.mjs run <file>`; with another root it fails with EPERM on
> `node_modules\.vite-temp`). Workspace gate suites: `python -I -B <test file>`. Never redirect a cache to
> make a tool work and never start a database or Docker. A test run that cannot work in the sandbox is NOT
> a blocker: when the code is complete and only the run is missing, end `RESULT: DONE` and add the line
> `TESTS NOT RUN: <reason>` (known reasons: needs PostgreSQL/Docker/WSL; SWC native addon refuses any
> sandbox cache folder, so Vitest on an SWC-plugin frontend such as jg-ferien cannot start). Use
> `RESULT: BLOCKED` only when the code itself cannot be completed.
>
> **Files.** Read a file over ~400 lines by locating with `Grep -n` and reading only the needed
> range — never the whole file, never the same range twice without a change in between. Write new code
> into cohesive modules named by behaviour: a new source or test file stays under ~400 lines; code
> added to a file already over ~800 lines goes into a new module unless it is a small change to
> existing logic. Name test files by the behaviour they cover, never by the work-order ID.
>
> Narrate continuously: a `PLAN: <step1> | <step2> | …` line up front, then a single-line
> `PROGRESS: [<n>/<total>] <present-tense action>` before every relevant action (and `… done` on
> completion), spaced so no gap exceeds ~2 min, stdout unbuffered, plus exactly one final
> `RESULT: DONE|BLOCKED <reason>`.

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured implementation route per `orchestrate-codex`. Record actual routing and any fallback.

## Review routing

Tier 3: envelope, regression, duplication and tests lenses plus the UI lens; the security lens for the consent form fields and the save payload.

## Verification

Run `work-orders/UCM-CHAT-28.acceptance.json` (T rows through `tests.py --repo ui-core-micha --scope frontend --wo UCM-CHAT-28 --select <file>`, V rows OBJ-V1 to OBJ-V3 in the harness) and the rendered two-width side-by-side against `app-prototype.html@392c1ac?scene=object-grants`. Note: the prototype scene loads only through `?scene=object-grants`. The V rows are not judge-eligible: ui-core-micha's harness is a static Vite page with synthetic props and no seeded app scope, so no `synthetic_seed` applies; import the verdicts manually after the side-by-side.

## Register + commit

Land on `main` with a minor version bump and publish; record the version in Completion for MAANA-CHAT-27 and MAANA-MCP-3.

## Gate record

Gate #1 approved by the operator 2026-12-10 ("Freigegeben, starte DCM-CHAT-33"; covers DCM-CHAT-33, UCM-CHAT-28, MAANA-CHAT-27, MAANA-MCP-3 in this order).

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-28-T1 | T | pass | 2026-12-10 17:49 | .claude/scratch/acceptance-UCM-CHAT-28 @e258da8+66cbfd64; scope frontend, 1 tests, batched x3; shared batch wall 43.19s; reported test time 52.16s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.19s, tests/chatGroupGrants.test.jsx 3.77s, tests/chatGroupReauthorization.test.jsx 3.50s, tests/chatObjectScope.test.jsx 1.19s, tests/chatTranslations.test.js 0.02s, tests/externalAiAdoption.test.jsx 0.94s, tests/externalAiConnections.test.jsx 1.76s, tests/externalAiConsentObjects.test.jsx 1.05s, tests/i18nAggregate.test.js 0.10s, tests/packageEntries.test.js 38.64s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: e258da8+66cbfd64 |
| UCM-CHAT-28-T2 | T | pass | 2026-12-10 17:49 | .claude/scratch/acceptance-UCM-CHAT-28 @e258da8+66cbfd64; scope frontend, 1 tests, batched x3; shared batch wall 43.19s; reported test time 52.16s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.19s, tests/chatGroupGrants.test.jsx 3.77s, tests/chatGroupReauthorization.test.jsx 3.50s, tests/chatObjectScope.test.jsx 1.19s, tests/chatTranslations.test.js 0.02s, tests/externalAiAdoption.test.jsx 0.94s, tests/externalAiConnections.test.jsx 1.76s, tests/externalAiConsentObjects.test.jsx 1.05s, tests/i18nAggregate.test.js 0.10s, tests/packageEntries.test.js 38.64s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: e258da8+66cbfd64 |
| UCM-CHAT-28-T3 | T | pass | 2026-12-10 17:49 | .claude/scratch/acceptance-UCM-CHAT-28 @e258da8+66cbfd64; scope frontend, 9 tests, batched x3; shared batch wall 43.19s; reported test time 52.16s; files/classes: tests/chatExports.test.js 0.00s, tests/chatGrantLocaleRefresh.test.jsx 1.19s, tests/chatGroupGrants.test.jsx 3.77s, tests/chatGroupReauthorization.test.jsx 3.50s, tests/chatObjectScope.test.jsx 1.19s, tests/chatTranslations.test.js 0.02s, tests/externalAiAdoption.test.jsx 0.94s, tests/externalAiConnections.test.jsx 1.76s, tests/externalAiConsentObjects.test.jsx 1.05s, tests/i18nAggregate.test.js 0.10s, tests/packageEntries.test.js 38.64s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: e258da8+66cbfd64 |
| OBJ-V1 | V | unverified | 2026-12-10 17:53 | .claude/scratch/acceptance-UCM-CHAT-28 @e258da8+e54cb1f5 | dialog scroll capture at 375px: elementHandle.evaluate: Error: dialog scroll region is clipped |
| OBJ-V2 | V | unverified | 2026-12-10 17:53 | .claude/scratch/acceptance-UCM-CHAT-28 @e258da8+e54cb1f5 | dialog scroll capture at 375px: elementHandle.evaluate: Error: dialog scroll region is clipped |
| OBJ-V3 | V | unverified | 2026-12-10 17:53 | .claude/scratch/acceptance-UCM-CHAT-28 @e258da8+e54cb1f5 | dialog scroll capture at 375px: elementHandle.evaluate: Error: dialog scroll region is clipped |
<!-- acceptance:end -->

Tier 3. Implementer: codex/gpt-6.1-terra (second dispatch; the first ended BLOCKED with no edits after a hook rejected a Python heredoc). Orchestrator fixes: `ChatGroupGrants` exported from the chat sub-path entry (`src/entries/chat.js`, not `src/index.js`), `ExternalAi.objects*` keys for the consent page, version 4.48.0, harness routes aligned to the protocol (`#chat-object-grants`, `?fixture=picker`, `#external-ai-consent-objects`) with German bundles, acceptance `base_url` set to the harness port 5140.

Self-check against Part A: scope row, in-place picker, all state, chips, consent picker and masking chip present; payload carries every scope selection whenever scopes exist (dcm 3.62.0 clears an omitted one); catalogue without scopes unchanged; write rows keep their caption after the round-2 fix.

Review: round 1 raised 4 (version, consent approval assertion, forged query, picker accessible name), all fixed. Round 2 (closing) raised 7 after dedup: scoped write group lost its policy caption (fixed), search field accessible name (fixed), "None" save path (test added), two test gaps carried (`work-orders/carried.md`). No blocker. review: codex/gpt-6-luna lenses envelope, regression, duplication, tests, sec_review, ui_review; envelope, regression, tests, sec_review, ui_review codex/gpt-6.1-terra.

Carried rows resolved: UCM-CHAT-25 `tests/externalAiConnections.test.jsx` (approval request asserted via captured submit form data in `tests/externalAiConsentObjects.test.jsx`), UCM-CHAT-25 `src/externalAi/ExternalAiConsent.jsx` (retry button after a failed project load, tested). Removed from carried.md by hand because it is in list form.

Acceptance: UCM-CHAT-28-T1..T3 pass (tree e258da8+66cbfd64 at the time of the run). OBJ-V1..V3 unverified: `acceptance.py` refuses the 375 px capture because the pinned prototype scene renders clipped at 375 px ("dialog scroll region is clipped"); the app captures exist, the prototype is not changeable here. Manual look at the app at 375 px (picker open) matches the prototype layout; the formal two-width side-by-side needs an operator confirmation or an exception.

Released version for MAANA-CHAT-27 and MAANA-MCP-3: @micha.bigler/ui-core-micha 4.48.0 (publish follows the push from main).

Part B: accurate (one error: `src/index.js:164` is not a chat export surface, the chat entry is `src/entries/chat.js`; found by the Orchestrator).
