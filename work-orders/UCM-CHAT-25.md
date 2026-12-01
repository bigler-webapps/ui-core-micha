# UCM-CHAT-25 Shared external AI connection consent and revocation

## A. Envelope

**Tier 3.** Shared account UI for granting and revoking externally exercisable access.

### Goal and outcome

Apps can render the same consent and connection management components using the DCM browser contract. A signed-in person can see the client, choose an eligible project and catalogue group, deny or approve the request, and revoke the connection in the account UI. The first integration is [CIN-UX-10](../../Cinevia/work-orders/CIN-UX-10.md), powered by [DCM-CHAT-28](../../django-core-micha/work-orders/DCM-CHAT-28.md).

### Scope

- Provide reusable consent and connection management with translated labels, actual theme tokens, keyboard access and support for both narrow and wide views. The app supplies the route, DCM supplies the verified client name and scope options, and catalogue data supplies each group label and summary. Apps supply no per-group UI code.
- Start consent with unchecked groups. Show the effective project and requested read group. Keep approval disabled without a valid selection. Deny safely, report an expired or unavailable request without granting access, and send approval through the authenticated app flow.
- Display the current user's connections with client, project and group scope. Support revocation, success and error feedback, and an empty state. UI state follows the server result.
- Keep external connection grants independent from existing in-chat gear settings. No new host for the chat workspace and no redesign of it. Cinevia reuses the current chat workspace and group settings.

### Existing capabilities

UCM supplies `ChatWorkspace`, `ChatGroupGrants`, the account page, shared authenticated state, accessible theme components and shared translation resources. DCM provides grant and catalogue authority.

### Scope boundaries and dependencies

Use the versioned DCM-CHAT-28 browser contract. Client identity, project access and disclosure policy are server decisions. Core defaults keep these surfaces hidden on apps that do not opt in. No OAuth UI inside Claude, per-app group renderer or automatic approval.

### Risks

An external grant may be wider than it appears if client or group claims are rendered from browser-controlled input. An optimistic revoke can falsely show access removed. A narrow dialog can hide the scope or action. Tests cover the contract and interactive states.

### Prototype reference

Cinevia's [living prototype](../../Cinevia/work-orders/assets/app-prototype.html#mcp-freigabe) pinned as `app-prototype.html@766339d05d3539cac15f9fa48e67f531bff5cee2` defines the shared shape for consent and connection management. Criteria MCP-UI-01 and MCP-UI-02 are represented at 375 and 1280 px. Actual routed visual acceptance is recorded by CIN-UX-10. MCP-UI-03 and MCP-UI-04 cover consent and revoke state transitions. The existing Cinevia theme is the reference. No token deltas or removals. The only supplemental help copy depicted for the pilot is «Cinevia maskiert geschützte Angaben, bevor sie an Claude gesendet werden.» Other labels follow the catalogue and UCM translations.

### Required tests

- Render two different server catalogues without per-app components. Verify labels, unchecked initial groups, project switching, validation and safe cancellation or expired request.
- Verify one approve request, a failed revoke keeps the old state, success hides the connection, and empty state and keyboard focus are accessible.
- Verify disabled adoption does not add a section and in-chat settings are unaffected.

## B. Implementation map

- Existing UI primitives and integration seams: `src/chat/ChatGroupGrants.jsx`, `src/chat/ChatWorkspace.jsx` and `src/pages/AccountPage.jsx`.
- Theme and localization conventions: `DESIGN.md`, `src/theme/` and the shared translation resources.
- Existing test conventions: `tests/`, including `tests/chatProtectedDisplay.test.jsx`.
- Pilot consumer and design source: `Cinevia/work-orders/assets/app-prototype.html` at `766339d` (section `mcp-freigabe`; fetched via `git -C Cinevia show 766339d:work-orders/assets/app-prototype.html`).
- Browser contract (read-only source): `django-core-micha/docs/design/assistant-mcp.md`, "Browser contract for UCM" (3.52); views in `django-core-micha/src/django_core_micha/assistant/mcp_views.py`.
- `GET /api/mcp/authorize/?<OAuth params>&project_id=` returns `client {client_id,name}`, `scope_choices [{id,label}]`, `selected_scope {id,label,groups [{id,label,kind:"read",members [{id,label,available}]}]}`, `selected_group_ids []`.
- `POST /api/mcp/authorize/` is a native form post (CSRF token, OAuth params, `project_id`, repeated `group_ids`, `approved=true|false`); it redirects to the client callback. Page JavaScript never reads the code.
- `GET /api/mcp/connections/` returns `{connections [{id,client_id,client_name,project_id,group_ids,created_at}]}`; `POST /api/mcp/connections/<id>/revoke/` returns `{revoked:true}`. No project or group labels there: the app supplies a label lookup from its catalogue.
- Failures: `{code, error}` with `invalid_client`, `invalid_request`, `consent_unavailable`, `configuration_unavailable`, `not_found`; show a generic translated message only.
- Export new components from `src/index.js` (AccountPage is exported at line 55); adoption is opt-in and default off.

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
> change uncommitted in the working tree for the orchestrator's independent review. WRITE the tests
> the `Required tests` section calls for AND **RUN the tests you just wrote** to confirm they execute
> and pass — that is the ONLY test run you do (NOT the app's affected/full suite, NOT any review).
> The orchestrator re-runs the authoritative set + does the independent review after you finish —
> those are the gate; your own run does not count as the gate.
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

## C. Orchestrator only

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

Use the Tier 3 shared-core frontend review and scoped frontend tests. Review the component output against the pinned Cinevia reference. CIN-UX-10 supplies the two-width integration evidence on routed screens.

## Gate record

Gate #1 approved by the operator 2026-12-01 (requested all three handover texts and explicitly asked to set Gate #1 in this chat).

## Completion

Tier 3 · built against DCM-CHAT-28 (django-core-micha 3.52.0) browser contract; Cinevia prototype pinned at 766339d (`mcp-freigabe`). Routed two-width acceptance on screens is CIN-UX-10.

- Delivered: `ExternalAiConsent` (native form post, unchecked read groups, project switch keeps form mounted, safe unavailable state) and `ExternalAiConnections` (list, per-connection revoke, server-confirmed removal, focus to status, retry on load failure) in `src/externalAi/`; opt-in `AccountPage` prop `externalAiConnections` (default off); `externalAiTranslations` (de/en/fr/sw) exported; tests in `tests/externalAiConnections.test.jsx` and `tests/externalAiAdoption.test.jsx`.
- Implementer: codex/gpt-6.1-terra effort medium; three fix dispatches (test gap, round-1 findings and structural tests, round-2 test delta) plus own single-line corrections (selector shows server-selected project; broken de/fr accents).
- Review: round 1 (6 lenses) and closing round 2; round 2 raised a blocker (selector showed requested instead of server-selected project), fixed directly, no further review per round limit. 16 raised, 15 accepted, 1 rejected (server-side group summary: contract has none, host callback `groupSummary` is the catalogue path), 2 carried.
- Tests: final gate `tests.py` PASS (frontend 190/191 green, one known flake `packageTreeShaking` with rebuild UCM-TEST-3; `auth_translations` and `managed_picker` green). Load-induced flakes in chat/package-entry files linked to defect row UCM-TEST-4. Pre-existing red: none.
- Carried (see `work-orders/carried.md`): consent test does not assert an approval request is sent (native form, no JS request); no retry control when loading a newly chosen project fails.
- Environment: `node_modules` reinstalled with `pnpm install --frozen-lockfile` (Vitest was missing; no lockfile change). Hook canary was not available to the workers: hook coverage unverified.
- Not verified: no real Claude Desktop run; no browser-rendered two-width check here (CIN-UX-10).
- Part B: accurate (Orchestrator added contract facts before dispatch).
