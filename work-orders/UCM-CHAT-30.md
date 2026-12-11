# UCM-CHAT-30 · External AI consent page redesign

# A. Envelope

## Goal and expected outcome

- Ziel: the external AI consent page (`ExternalAiConsent`) is redesigned as drawn in the pinned prototype: one padded card under the host app's header, groups as selectable chips in sections, a direct «Alle | Auswahl» choice for each object scope, nothing preselected.
- Expected outcome:
  - Card: at most 640 px wide and centred at 1280 px, full width with a small page margin at 375 px; a head with the title «Zugriff freigeben», the client name with its initial mark, the tag «Nur lesen» and, when the catalogue has object scopes, the tag «Namen maskiert»; a body with the project selector and the sections; an action bar on the subtle background with «Ablehnen» and «Zugriff freigeben», stacked full width at 375 px.
  - Object scope control: for every object scope referenced by at least one read group, a block with the scope label and a segmented control «Alle | Auswahl». «Alle» selects the all state and shows no list. «Auswahl» opens the search field, the count («0 von 3 ausgewählt») and the checklist in place, starting with no object checked; switching back to «Alle» restores the all state.
  - Sections: read groups that reference an object scope form one section per scope titled «Aus den {{label}}» (scope label); read groups without a scope form the section «Projektweit». A catalogue without object scopes shows one chip list without a section title. Each section has one action: «Alle» selects every available group of the section; when all available groups are selected it reads «Keine» and clears the section. Its accessible name includes the section title.
  - Group chips: one chip per read group with the group label, a check icon and the selected style when selected. A group none of whose members is available is a disabled chip; its reason (the member's `unavailable_reason`, else «Nicht verfügbar») is the chip's tooltip and accessible description. A group with more than one member lists the member labels in the chip's tooltip. A host `groupSummary` text becomes the chip's tooltip and accessible description. A host `helpText` stays below the sections.
  - Nothing is preselected after a load or a project switch. «Zugriff freigeben» stays disabled until at least one group is selected (plus the existing conditions: ready, CSRF token, valid project).
  - The submitted form is unchanged: OAuth parameters, `csrfmiddlewaretoken`, `project_id`, one `group_ids` per selected group, `object_selection` JSON when the catalogue has scopes, `approved` true or false.
  - The dev harness entry `#external-ai-consent-objects` renders the default and the selection state with synthetic data in the consumer theme (primary `#3D5A99`).
- Existing capabilities: `ExternalAiConsent`, `ObjectScopePicker`/`scopeSelections` (shared with `ChatGroupGrants`), the `ExternalAi.*` translation bundle (de, en, fr, sw), the Vite dev harness (`dev/objectScopeEntries.jsx`), the sx registry checked by `themeCompleteness`. The section split uses the catalogue's existing `object_scope` field; django-core-micha validates it (`group_grants.py:51`) and enforces the object selection for scoped groups.

## Scope + non-goals

- In scope: `ExternalAiConsent` and any new consent-only module it needs, consent-only translation keys, the harness entry, tests, a minor release.
- Non-goals / do-not-touch: `ChatGroupGrants` and the chat permission dialog (renders exactly as today; shared picker code may be extended but not changed for the chat), `ExternalAiConnections`, the form field contract, any backend, the rights model (which groups carry an object scope stays the app's decision), any consuming app.
- Carried: UCM-CHAT-28 `tests/externalAiConsentObjects.test.jsx` (the project-switch test does not check that the first project's selection does not leak into the second project's submitted form).
- Not adopted: UCM-CHAT-28 `tests/chatObjectScope.test.jsx` (chat picker, out of scope).

## Tier · precondition / gate

- Tier 3: a change inside shared-core. Effort: 5/10.
- Precondition: none. UCM-CHAT-29 (planned) touches `ChatGroupGrants`; whichever lands second rebases on the other.

## Risks

- A selection bug that submits the all state when the user chose «Auswahl» widens access; the submitted `object_selection` is the first test target.
- Cinevia consumes `ExternalAiConsent` with `groupSummary` and `helpText` (pinned 4.46.0); the summaries move from visible lines into chip tooltips when it bumps.
- Removing the visible member lines hides multi-member detail; the tooltip carries it.

## Mandatory prototype acceptance criteria

Prototype: `maana/work-orders/assets/app-prototype.html@c6dce10`, scene `?scene=ai-consent`, checklist section `#c-acceptance`.
Covered screens: Zugriff freigeben in the default state (CONS-V1) and with «Auswahl» open (CONS-V2), each at 375 and 1280 px, as rendered in Maana under its header.
Adopted criteria: CONS-T1 and CONS-T2 with their expected results in this WO. CONS-V1 and CONS-V2 are adopted by MAANA-MCP-6, which bumps Maana to the release of this WO and captures the real page.
Visual/UX parity guardrail: layout, hierarchy, copy and states as drawn; the accent colour comes from the consumer theme.
Token delta list: none — drawn from the ucm baseline tokens and the consumer primary.
Copy list (released by the operator with Gate #1): «Nur lesen», «Aus den {{label}}», «Projektweit», «Auswahl», with en, fr and sw translations; reused: «Zugriff freigeben», «Namen maskiert», «Projekt», «Alle», «Keine», «Suchen», «{{selected}} von {{total}} ausgewählt», «Nicht verfügbar», «Ablehnen».
Replaces / removes on the consent page: the bordered box with a checkbox per group, the visible member line under each group, the per-group object scope chip («Alle Interviews»), the «Angefragter Lesezugriff» heading and its key, the collapsed scope row with «Auswählen» and the «Alle» / «Keine» pair inside the picker (consent only), the 520 px unpadded Paper.
Deliberately keeps: the loading indicator, the unavailable alert with «Erneut versuchen», the project selector, the hidden form fields, the `groupSummary` and `helpText` props, the chat dialog and its picker.

## Required evidence

- New `tests/externalAiConsentLayout.test.jsx`: sections by `object_scope` and the no-scope single list; chip toggle; section «Alle» selects only available groups and turns into «Keine», which clears the section; disabled chip with its reason as accessible description; nothing preselected after load and after a project switch; «Zugriff freigeben» disabled until one group is selected; «Ablehnen» submits `approved=false`; «Nur lesen» always, «Namen maskiert» only with scopes.
- Extend `tests/externalAiConsentObjects.test.jsx`: «Alle» submits the all state; «Auswahl» starts empty and submits the checked list; back to «Alle» submits the all state again; the carried project-switch leak check.
- Existing suites stay green: `externalAiAdoption.test.jsx`, `externalAiConnections.test.jsx`, `chatObjectScope.test.jsx`, `chatGroupGrants.test.jsx`, `chatTranslations.test.js`, `packageEntries.test.js`, `i18nAggregate.test.js`, `themeCompleteness.test.js`.

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Consent page: `src/externalAi/ExternalAiConsent.jsx:11-69` (props, load and project switch `:21-33`, read groups `:35`, form fields `:41-45`, client line `:46`, project select `:47-51`, groups and picker `:53-62`, actions `:64-67`).
- Shared picker: `src/chat/ObjectScopePicker.jsx` (34 lines; `ObjectScopePicker`, `ObjectScopeChip`, `scopeSelections`), also used by `src/chat/ChatGroupGrants.jsx`.
- Inline sx must be registered: `src/chat/kitSxRegistry.js` (checked by `tests/themeCompleteness.test.js`).
- Translations: `src/i18n/externalAiTranslations.ts:2-25`.
- Dev harness: `dev/objectScopeEntries.jsx` (`ObjectConsentEntry`), registered at `dev/entries.jsx:1127`.
- Tests: `tests/externalAiConsentObjects.test.jsx`, `tests/externalAiAdoption.test.jsx`, `tests/externalAiConnections.test.jsx`, `tests/chatObjectScope.test.jsx`.
- Catalogue shape: django-core-micha `docs/design/assistant-mcp.md`; Maana's catalogue `maana/backend/assistant/group_catalogue.py:39-71`.
- Visual spec: `maana/work-orders/assets/app-prototype.html` scene `ai-consent`.
- Environment: Vitest; harness served by Vite.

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

Use the configured implementation route per `orchestrate-codex`. Record actual routing and any fallback. Then continue with MAANA-MCP-6 (pin bump and CONS-V1/CONS-V2) in the same Orchestrator session.

## Review routing

Tier 3: envelope, regression, duplication and tests lenses plus the UI lens; the security lens for the submitted form fields and the object selection.

## Verification

Run `work-orders/UCM-CHAT-30.acceptance.json` (T rows through `tests.py --repo ui-core-micha --scope frontend --wo UCM-CHAT-30 --select <file>`). Look at the harness entry at 375 and 1280 px against `maana/work-orders/assets/app-prototype.html@c6dce10?scene=ai-consent` before landing; the binding V verdicts are CONS-V1/CONS-V2 in MAANA-MCP-6 on the real Maana page.

## Register + commit

Land on `main` with a minor version bump and publish; record the version in Completion for MAANA-MCP-6.

## Gate record

Gate #1 approved by the operator 2026-12-11 ("ja, gate 1 freigegeben"; prototype app-prototype.html@c6dce10 scene ai-consent, nothing preselected, copy «Nur lesen», «Aus den {{label}}», «Projektweit», «Auswahl», sections derived from the catalogue's object_scope; covers UCM-CHAT-30 and MAANA-MCP-6 in this order).

## Completion

- Released as ui-core-micha 4.49.0 (minor). Implementer codex/gpt-6.1-terra (medium) wrote the consent redesign, one fix dispatch fixed externalAiConnections tests; Orchestrator fixed sx registry, fr translation and round-1 findings directly.
- Review: round 1 and closing round 2, lenses envelope, regression, duplication, tests, sec_review, ui_review (codex/gpt-6.1-terra, duplication gpt-6-luna). Round-1 blocker (server object selection discarded) fixed; unmatched object_scope groups moved to the project-wide section; unavailable members marked in tooltip; requestedAccess key removed. Round-2 findings carried in work-orders/carried.md (5 rows).
- Tests: tests.py frontend scope, gate green; packageEntries/packageTreeShaking flaky-known (UCM-TEST-3), chatParallelStart/chatReplyCaptionWorkspace flaked once and passed on rerun.
- Acceptance: CONS-T1/T2 covered by tests/externalAiConsentLayout.test.jsx and externalAiConsentObjects.test.jsx; CONS-V1/V2 run in MAANA-MCP-6.
- Carried (carried.md has no Source-WO table, rows kept here):
  - 2026-12-11 · UCM-CHAT-30 · `src/externalAi/ConsentControls.jsx` · disabled chips are not keyboard-focusable and summaries/unavailable reasons live only in tooltips (touch access) · defect
  - 2026-12-11 · UCM-CHAT-30 · `src/externalAi/ConsentControls.jsx` · member label of a single-member group is not shown (spec lists labels only for more than one member) · nit
  - 2026-12-11 · UCM-CHAT-30 · `src/externalAi/ConsentControls.jsx` · groups with an empty members list count as available; `ConsentScopePicker` parallels `ObjectScopePicker` · nit
  - 2026-12-11 · UCM-CHAT-30 · `src/externalAi/ExternalAiConsent.jsx` · a server-provided object selection is kept instead of starting empty (deliberate: dropping it would widen access to all) · nit
  - 2026-12-11 · UCM-CHAT-30 · `tests/externalAiConsentLayout.test.jsx`, `tests/externalAiConsentObjects.test.jsx` · section Keine does not prove other sections stay selected; search test does not check hidden selections persist or Orphan section membership · nit
- Part B: accurate.
