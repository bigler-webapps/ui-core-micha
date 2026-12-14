# UCM-CHAT-33 — Show only eligible managed chat models

# A. Envelope

## Goal and expected outcome

Use the effective selection list delivered by the app. Display the applicable default and optional models in the shared picker. Never present a subscription as a general API choice.

Keep selector identity, effort choices and cost preview per valid entry. On group, project or revision change remove stale choices. Require a valid active selection before sending. An exhausted subscription stays unavailable with no paid auto-switch. Preserve opt-out behavior. Keep private-lab choices out of commercial consumers. The managed picker currently filters families by provider. Require approved public family labels for future Gemini entries under BCO-AI-10. Leave unknown entries unavailable and keep the Gemini block until DCM-CHAT-40 is cleared.

### Source-aware selection contract

For managed chat, each public entry has an opaque server-issued selection ID, policy revision and safe route label. Resolve the ID against the authenticated app, actor, project, effective group, revision, provider, family and exact funding route. The ID is a lookup key, never an authorization grant. Send only the issued ID, revision and permitted effort with the normal chat request. Keep private source IDs and credentials server-side.

An eligible Operator can see “Sonnet · Claude-Abo” and “Sonnet · Anthropic API” simultaneously when both are allowed. Only a deliberate choice of the API entry can switch a subscription chat to paid usage. A fresh chat may start with its applicable default. Bind an existing turn and retry to the original choice. When the route, context or revision changes, reject stale, ambiguous or forged IDs before dispatch. Refresh the choices and require explicit reselection. Never substitute another entry by family, list order or default. Legacy provider:family input is valid only on the legacy single-route contract. Consumers unable to distinguish funding routes cannot receive dual-route policies.

Use the opaque ID as the list key, stored selection and equality key. Remove provider:family deduplication on the new contract. On invalidation clear the cached choice and disable send until the user selects a current entry. Keep funding visible on the trigger and in the list.

**Restore contract (BCO-UI-35).** For effective policy and selection responses, ignore late older or conflicting responses within the same app and subject. Never derive a new revision in the browser. Keep authorization on the server.

## Scope + non-goals

After DCM-PRIV-13, DCM-CHAT-38 owns route eligibility under Standard and Context. UCM never sends field rules, detector exclusions or a mode. A protection change invalidating a choice must clear it without fallback.

- Target: ui-core-micha on main. Changes to linked repositories belong to their own orders.
- Existing capabilities: The shared chat kit already separates reply captions, change markers and model selection. DCM owns selection validation.
- Non-goals: No client-side permission decisions, credentials, new routes, effort caption changes or activation of blocked providers. Keep labels and current layouts.
- Carried: none

## Tier and prerequisites

Tier 3 · Effort: 5/10 · shared core.

After DCM-CHAT-38. The optional subscription extension requires DCM-CHAT-39. Coordinate BCO-AI-1 and BCO-AI-2. Provider extensions require separately cleared capability data. DCM-PRIV-14 requires no UCM update. Only verified managed chat choices reach the picker. A completion-only subscription never appears in chat.

**Release role.** Contributor to the pilot release owned by UCM-BILL-13. No version bump, separate publish or consumer pin in this order. No major release is authorized. A major requires separate Operator approval naming the exact version.

## Risks

Cached selections could silently change the payment source.

## Required evidence

- UCM-CHAT-33-T2 (frontend) — Exercise missing, revoked and narrowed selections, app versus personal defaults, project switch, failed subscription, legacy selection and absent commercial sciCORE choice. Verify the request only uses the current public selection. Exercise two Sonnet entries with different funding, a valid explicit paid selection, a legacy ambiguous key, expiration between selection and send, project change, retry and revoked subscription. Count zero paid dispatches for every rejected choice. Restore regression under BCO-UI-35. Deliver a stale picker response after a newer revision. Keep the invalidated ID unselectable and prevent a stale send. Exercise loss of Context support, no automatic downgrade and no client masking keys on the wire. Verify that a completion-only grant adds no Claude-Abo chat choice.

Keep the public exports and existing component contracts compatible. Exercise the named component tests with synthetic data.

## B. Implementation map

- Existing scope: `src/chat/ModelPicker.jsx`, `src/chat/ChatWorkspace.jsx`.
- Evidence locations: `tests/chatPicker.test.jsx`, `tests/chatWorkspace.test.jsx`.
- Environment: UCM Vitest and jsdom with the shared translation and theme setup.
- Existing exported component surfaces only. Keep the existing layout. Consumer visual integration belongs to MAANA-AI-7.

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

Use the configured orchestrator workflow and independent review for this snapshot. Record actual routing, scoped tests, acceptance results per criterion and outstanding findings here. Keep every row unverified until evidence exists. The existing carried list uses bullets. The table reader reported no open table. The existing entries were checked by path.

## Gate record

2026-12-13 — Operator decision in the BCO planning chat (“Gut, bitte alles so anpassen”): split local subscription protection into DCM-PRIV-14 after BILL-18, with separate chat and completion permissions for every app. Central selection stays in CHAT-38/39. This planning amendment supersedes conflicting release and scope notes. No new handover, activation or promotion approval.

2026-12-13 — Operator amendment in the BCO planning chat. Use app-owned Standard opt-in and Context opt-out after the standalone DCM-PRIV-13 release. Existing provider holds remain. Planning only. No new implementation, handover or promotion approval.

Gate #1 approved by the operator 2026-12-12 (BCO planning chat, explicit reply approving the 23 pilot WOs, excluding Gemini and sciCORE). This approval covers UCM-CHAT-33 at 3e85ba3.

The operator deferred implementation. Keep this WO planned and wait for an explicit start instruction. All prerequisites and later gates remain in effect.

Gate #1 approved by the operator 2026-12-14 (BCO Expertenchat: "Freigeben, CHAT-33 zuerst"). It covers the revised scope of the 2026-12-13 amendments recorded above and ends the deferral; implementation may start. Order in this repo: UCM-CHAT-33, then UCM-BILL-12; UCM-BILL-13 owns the pilot release. The model control is the one shipped by UCM-CHAT-34 and UCM-CHAT-35. Release, major version and promotion gates stay in effect.

## Completion

No implementation or acceptance evidence yet.
