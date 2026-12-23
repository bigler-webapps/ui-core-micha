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

## Completion
