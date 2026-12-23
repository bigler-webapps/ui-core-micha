# UCM-CHAT-38 — The model choice of the shared chat is stored again (contract of dcm 5)

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: in an app on dcm 5 a person can choose model and effort in the shared chat, and the choice holds. Today it never does.
- Cause (read in both cores, seen on staging in jg-ferien and Maana on 2026-12-23): dcm 5.0.0 (DCM-BILL-31) removed `selection` from the chat JSON. A chat carries `model` and `effort`, the catalogue's `default` is `{model, effort}`, and `PATCH chats/<id>/` accepts only `title`, `archived`, `model` and `effort`. `ChatWorkspace` still reads `chat.selection` and `default.entry` and sends `{selection: {entry, effort}}`; dcm answers 400 `invalid_request`. The tests of this package use the old form, so they confirm the error.
- Expected outcome:
  - **Opening a chat** shows the model and effort stored for it and sends no change. Without a stored or still released choice the served default is shown. No "Aktion fehlgeschlagen." appears.
  - **Changing** model or effort is stored with the chat, survives a reload, and the next answer runs with it. A refused change says so and leaves the shown choice at what the server holds.
  - **The removed limit endpoint** (`assistant/limit/`) is no longer called.
  - **Test data** for catalogue, chat and stored choice has the form dcm 5 really serves, and the fake server refuses what dcm refuses, so that the same drift fails a test.
  - **Release** as the next free patch version of ucm, with a changelog entry. Apps with the hidden choice of UCM-CHAT-37 behave as that order says.
- Existing capabilities: `validSelection`, `ModelPicker` with `default_effort` (UCM-BILL-18), the chat API client.
- Amendment 2026-12-23 (operator, see Gate record): this order lands without a new version; its changelog entry stands under "Unreleased". One common patch version for UCM-CHAT-38 and UCM-BILL-20 and the Maana pin follow after both have landed. This replaces "Release as the next free patch version" above.

## Scope + non-goals
- In scope: the outcomes above and their tests, in `ui-core-micha`; afterwards the pin in `maana` together with UCM-BILL-20.
- Explicit non-goals / do-not-touch: the server; removed or renamed exports; the revisioned choice path (`policy_revision`, `managedSelection.js`), which stays as it is for now; the look of the picker; apps on ucm 4; the pin of jg-ferien (its own chat raises it).
- Carried: none

## Tier · precondition / gate
- Tier: 2 (repairs the use of an existing contract; no permission, no billing rule).
- Effort: 4/10.
- Precondition: UCM-CHAT-37 has landed (same file).
- Package: one Orchestrator session implements UCM-CHAT-38 and UCM-BILL-20, one after the other, and raises Maana's pin once at the end.

## Risks
- **A silent change of a stored choice.** Opening a chat must not write. The tests check what is sent, not only what is seen.
- **Older cores.** ucm 5 is used only with dcm 5; the removed form needs no support.

## Required evidence
- UCM-CHAT-38-T1: opening a chat with a stored, a missing and a no longer released choice shows the right choice and sends no change; changing model and changing effort send `model` and `effort` and nothing else; the answer of the server is shown; a refused change leaves the server's choice and shows the notice; no request goes to the limit endpoint.
- UCM-CHAT-38-T2: the existing tests of picker, workspace and plain window pass with test data in the form of dcm 5.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

Line numbers are those before UCM-CHAT-37.

- Chat window: `src/chat/ChatWorkspace.jsx:59` (`validSelection`), `:207`-`:213` (shown choice), `:278`-`:296` (`refreshLimit`), `:752`-`:796` (`updateChat`), `:797`-`:807` (fallback that writes on opening), `:969` (`ModelPicker`, `onChange`)
- Picker: `src/chat/ModelPicker.jsx:62` (`validSelection`), `:126`, `:129` (`selectEntry`)
- Client and addresses: `src/chat/api.js:17` (`getLimit`, exported client), `src/chat/wire.js:5`
- Server contract (read only): `django-core-micha/src/django_core_micha/assistant/views.py:30` (`payload`), `:44` (`_selection_values`), `:55` (`_entry`), `:59` (`CatalogueView`), `:137`-`:150` (patch); `assistant/model_choice.py:95` (`default_selection`)
- Tests: `tests/chatWorkspace.test.jsx`, `tests/chatPicker.test.jsx`, `tests/chatPickerLevels.test.jsx`, `tests/chatPlainWindow.test.jsx`, `tests/chatApi.test.js`, `tests/chatComposeStartCatalogue.test.jsx`; other `tests/chat*.test.jsx` files hold the old form too
- Docs and release: `README.md`, `CHANGELOG.md`, `package.json`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-CHAT-38 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 2: general lenses and `ui_review`, concurrently.

## Verification

`tests.py --wo UCM-CHAT-38 --select` once after the last fix; acceptance through `acceptance.py`. In Maana the gate for a dependency change, once for both orders.

## Register + commit

Register through `wo.py`; land on ucm `main`, confirm the version on npm. After both orders of the package: pin on Maana `develop`, confirm the staging deploy. No promotion. Report the versions to the BCO Expertenchat, which tells the JG side and checks the choice on Maana staging.

## Gate record

Gate #1 approved by the operator 2026-12-23 (coordination chat "Koordination Umsetzung Aufträge": the operator pasted the table of DCM-CHAT-49, UCM-CHAT-38, UCM-BILL-20 and DCM-PRIV-16 with their start order and asked to coordinate the implementation)

Operator 2026-12-23: «releases erst nach Ende der Reihe» and «Sobald alle offenen UCM-Aufträge abgeschlossen sind» — this order lands on `main` without publishing and stays `in-review`; the common version and the Maana pin follow once UCM-CHAT-38 and UCM-BILL-20 have both landed, as the relaying session reads the second quote (source: chat «Core Expert», relayed to the Orchestrator by that session).

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHAT-38-T1 | T | pass | 2026-12-23 10:20 | .claude/scratch/acceptance-UCM-CHAT-38 @17fa190+1e23e511; scope frontend, 3 tests, batched x2; shared batch wall 22.35s; reported test time 15.24s; files/classes: tests/chatApi.test.js 0.00s, tests/chatComposeStartCatalogue.test.jsx 1.14s, tests/chatPicker.test.jsx 0.52s, tests/chatPickerLevels.test.jsx 0.20s, tests/chatPlainWindow.test.jsx 4.10s, tests/chatStoredChoice.test.jsx 2.28s, tests/chatWorkspace.test.jsx 7.00s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-CHAT-38-T2 | T | pass | 2026-12-23 10:20 | .claude/scratch/acceptance-UCM-CHAT-38 @17fa190+1e23e511; scope frontend, 5 tests, batched x2; shared batch wall 22.35s; reported test time 15.24s; files/classes: tests/chatApi.test.js 0.00s, tests/chatComposeStartCatalogue.test.jsx 1.14s, tests/chatPicker.test.jsx 0.52s, tests/chatPickerLevels.test.jsx 0.20s, tests/chatPlainWindow.test.jsx 4.10s, tests/chatStoredChoice.test.jsx 2.28s, tests/chatWorkspace.test.jsx 7.00s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 27 green 27 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-CHAT-38/frontend.json)
- Acceptance: 2 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-CHAT-38.md, acceptance block)
- Review: agy/gemini-helium-medium, claude/haiku · lenses: requirements, engineering, tests, ui_review · 50 raised · 16 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-CHAT-38-r1/collected.json, .claude/scratch/review-UCM-CHAT-38-r2/collected.json)
- Findings not accepted: e65487a4 defect by_design; a214e79f nit by_design; a96c9940 nit by_design; e3ff9d66 nit incorrect; 7c556782 defect by_design; 6336e7d2 defect by_design; 543e55e7 defect already_handled; 65461a6d nit incorrect; e115289c defect incorrect; ad7c5445 nit duplicate; 9a3ee9af nit out_of_scope; bff1708b unknown duplicate; efdfefa7 unknown duplicate; bb8a9c38 unknown already_handled; 6e6def0c unknown by_design; 87af7490 unknown duplicate; 2bb8a030 unknown by_design; cc340370 defect incorrect; bd7e3b09 defect by_design; 1d5eeea1 defect incorrect; 0efedab8 nit by_design; 98e3975a nit already_handled; 37bd07b9 blocker incorrect; d366437c blocker incorrect; 32b4fbbd blocker by_design; 85726e4c defect incorrect; 087d043a defect by_design; 65f1284c defect by_design; 605b618c defect by_design; fc1a7270 nit incorrect; a7ac2839 nit other; da1ce4be nit by_design; fff076bd nit out_of_scope; 19be8d3c nit duplicate [the three blockers: the earlier refusal handling ran only for issued selections and is a no-op otherwise; entry id equals model in dcm (views `_entry`, `model_choice`, `ai_policy/resolver`); the release as a patch version is the operator's decision in Part A and the Gate record. The rest: behaviour set by Part A or unchanged from before, duplicates, or contradicted by the code]
- Carried: opened 1f5e1a26, a5310db4, 8bf37a23, 9d895ce3, 32d02c7a; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, claude/haiku
- Part B: accurate
- Lessons learned: a change of contract between the cores needs a fake server in ucm that refuses what dcm refuses; fixtures in the old form had confirmed the error.
<!-- closeout:end -->

- Authors: implementation and fix pass claude sonnet (Claude API route; the Codex account had no credits); test-fixture and assertion corrections by the Orchestrator. Writer workers had no shell, so hook coverage in them is unverified.
- `UCM-CHAT-38.acceptance.json`: `tests/chatStoredChoice.test.jsx` added to the T1 selection (strengthening).
- `hideModelPicker`: no change of behaviour on dcm 5. The removed write-on-open already skipped dcm 5 chats while the picker was hidden; the limit display never showed on dcm 5 because `assistant/limit/` does not exist there.
- Landed without a new version (Gate record). Not browser-verified; the check on Maana staging follows the common release.
- Release (2026-12-23): 5.7.1 published with both changelog entries (commit b773bc7, publish run 51299676103, `npm view` shows 5.7.1). The release commit changes only the version field and the changelog heading (self-check).
- Maana adoption (2026-12-23, self-check): pin 5.1.0 to 5.7.1 (8cab19c, merged with MAANA-DEPS-1 as bdeaf13). CI on the merged state green (run 51307170021). Staging serves bdeaf13, healthz ok, start page 200.
- Local end-to-end check (2026-12-23): Maana's `ai-policy-e2e` journey, red on ucm 5.1.0 because the chat model change was refused (MAANA-DEPS-1 T1, MAANA-CHAT-29), passes on 5.7.1 (1 test). The model choice on Maana staging is not yet checked (BCO Expertenchat).