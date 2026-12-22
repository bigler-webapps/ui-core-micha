# UCM-BILL-18 — Default effort, USD meter in the project, one pool notice

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: three gaps found by the Maana pilot (MAANA-AI-23) are closed in the core, so that Maana's project page and model choice match the approved prototype without a workaround in the app.
- Expected outcome:
  - **Default effort.** The model picker preselects the model's `default_effort`, which dcm serves with every catalogue entry: on the first choice and whenever the user switches to another model, in the managed and the free catalogue. The user then picks any released effort; a saved, still valid selection stays. The value shown in the row of a model that is not selected belongs to the effort a click would set. Without a served or released `default_effort` the behaviour is unchanged.
  - **USD meter.** For the paying source `own_account` the section "Abrechnung" shows the month's consumption against the monthly cap ("USD 12.40 von USD 50.00") with the meter of the subscription page, and no token amount. Without a cap there is no meter. If the usage cannot be read, the rest of the section stays usable and nothing false is shown. For the other sources no additional request is made.
  - **One pool notice.** An app that shows the notice about the exhausted pool at its own action (Maana: section Transkription) can leave it out of the section "Abrechnung"; both balances stay visible there. The default stays as it is.
  - **Failed reload.** After a successful bind or unbind whose reload fails, the section says so and offers a retry, like the team page.
  - **Release** as ucm 5.1.0, additive, with changelog and README.
- Existing capabilities: `UsageSection` with `usageOf` and the text keys `CAP_LABEL`, `USAGE_OF`, `CAP_REACHED`; `getMe` of the billing client; the failed-reload notice of `TeamManagement` and `SubscriptionPage`; dcm's `default_effort` (dcm 5.0.0).

## Scope + non-goals
- In scope: the outcomes above and their tests.
- Explicit non-goals / do-not-touch: the VAT text of the subscription page (operator decision 2026-12-22: prices include VAT, the text is right); other texts; the composer's usage display; removed or renamed exports; every other open carried row.
- Carried: 7603e0c5 (UCM-BILL-15)

## Tier · precondition / gate
- Tier: 2 (additive, minor release).
- Effort: 3/10.
- Precondition: none.
- Follow-up: MAANA-AI-23 raises its ucm pin to 5.1.0 and proves PRJ-V9, PRJ-V10 and PRJ-V15 in the running app; not part of this WO's criteria.

## Risks
- **Changed choice on a model switch.** Today a switch keeps the effort if the new model has it. From now on the released default wins, so an app without its own handling shows another effort after a switch. The changelog names it.

## Mandatory prototype acceptance criteria
Prototype: `maana/work-orders/assets/app-prototype.html@0f5823f`, page `?page=projekt`; token deltas: none. Adopted for the section "Abrechnung" only: PRJ-V9, PRJ-V10, PRJ-V15. They are proven here by tests on the component, and at both widths in Maana by MAANA-AI-23.

## Required evidence
- UCM-BILL-18-T1: first choice and model switch take `default_effort`, managed and free; a saved valid selection stays; a missing or unreleased default falls back as today.
- UCM-BILL-18-T2: `own_account` shows consumption, cap and meter and no token amount; no cap, no meter; a failed usage request leaves the section usable; the other sources send no usage request; the notice can be left out while both balances stay; the default still shows it; a failed reload after a successful bind and unbind shows the notice, and the retry clears it.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Model picker: `src/chat/ModelPicker.jsx:18` (`publicFamilies` drops unknown entry fields), `:60` (`fallback`), `:129` (`selectEntry`), `:131` (`entryRow`)
- Selection: `src/chat/managedSelection.js:15`, `src/chat/ChatWorkspace.jsx:61`, `:211`, `:801`-`:803`
- Project section: `src/billing/ProjectBillingSection.jsx` (`useProjectSource`, `ProjectBillingSection`)
- Usage: `src/billing/subscription/UsageSection.jsx`, `src/billing/billingState.js:88` (`usageOf`), `src/billing/useBilling.js` (`useLoad`)
- Failed-reload pattern: `src/billing/TeamManagement.jsx`, `src/billing/SubscriptionPage.jsx`
- Served contract: `django-core-micha/src/django_core_micha/assistant/views.py:55` (`_entry`)
- Docs and release: `README.md:134`-`:144`, `CHANGELOG.md`, `package.json`
- Tests: `tests/chatPicker.test.jsx`, `tests/chatPickerLevels.test.jsx`, `tests/billingPayingSource.test.jsx`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-18 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 2: general lenses and `ui_review`, concurrently.

## Verification

`tests.py --wo UCM-BILL-18 --select` once after the last fix; acceptance through `acceptance.py`.

## Register + commit

Register through `wo.py`; land on ucm `main` with the version 5.1.0 and confirm that the package is published on npm. Report the version to the BCO Expertenchat.

## Gate record

Gate #1 approved by the operator 2026-12-22 (BCO Expertenchat, answer "Freigeben, starten" to the handover question for UCM-BILL-18, including the publication of ucm 5.1.0)

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-18-T1 | T | pass | 2026-12-22 12:54 | .claude/scratch/acceptance-UCM-BILL-18 @bd9b154+b4a07972; scope frontend, 2 tests, batched x2; shared batch wall 21.55s; reported test time 5.28s; files/classes: tests/billingPayingSource.test.jsx 2.75s, tests/chatPicker.test.jsx 1.95s, tests/chatPickerLevels.test.jsx 0.58s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-18-T2 | T | pass | 2026-12-22 12:54 | .claude/scratch/acceptance-UCM-BILL-18 @bd9b154+b4a07972; scope frontend, 1 tests, batched x2; shared batch wall 21.55s; reported test time 5.28s; files/classes: tests/billingPayingSource.test.jsx 2.75s, tests/chatPicker.test.jsx 1.95s, tests/chatPickerLevels.test.jsx 0.58s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: GREEN listed 195 green 195 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-18/frontend.json)
- Acceptance: 2 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-18.md, acceptance block)
- Review: claude/haiku · lenses: requirements, engineering, tests, ui_review · 62 raised · 17 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-18-r1/collected.json, .claude/scratch/review-UCM-BILL-18-r2/collected.json)
- Findings not accepted: c1cdd024 none-for-rejected incorrect; 44578bdf none-for-rejected incorrect; 1783e70e none-for-rejected by_design; 2894cfa3 none-for-rejected by_design; 3ea1adca none-for-rejected incorrect; e6b8dc5f none-for-rejected incorrect; b0a7b324 none-for-rejected incorrect; 35982a45 none-for-rejected by_design; 5d153f21 none-for-rejected other; 5ac78178 none-for-rejected other; b5e7e1d1 none-for-rejected other; 2f98ec54 none-for-rejected by_design; 8989031d none-for-rejected already_handled; a58b9190 none-for-rejected incorrect; f4f960a9 none-for-rejected incorrect; 5f590367 none-for-rejected by_design; 735c81a2 none-for-rejected already_handled; 54349a63 none-for-rejected by_design; 6000ba57 none-for-rejected incorrect; 0e17e57a none-for-rejected incorrect; 43870bba none-for-rejected incorrect; 8689a392 none-for-rejected already_handled; 5c1f1f2d none-for-rejected by_design; 502e9bdf none-for-rejected already_handled; 43909787 none-for-rejected incorrect; 825f99aa none-for-rejected incorrect; 4dcd1335 none-for-rejected incorrect; f3e98835 none-for-rejected other; 93b84d60 none-for-rejected by_design; 290c9ebd none-for-rejected already_handled; be15d2fd none-for-rejected incorrect; a4246109 none-for-rejected incorrect; f7090e05 none-for-rejected already_handled; 9fe56ad2 none-for-rejected incorrect; d3b69660 none-for-rejected incorrect; 5cf102a3 none-for-rejected other; 6bc13eb9 none-for-rejected other; 09116acc none-for-rejected incorrect; 3841d7b4 none-for-rejected by_design; d55c3912 none-for-rejected other; 45ce8e40 none-for-rejected by_design; 2650bd94 none-for-rejected by_design; f1931dea none-for-rejected out_of_scope; 0e98dd69 none-for-rejected incorrect; 09b724b5 none-for-rejected by_design. Reasons: the one blocker (54349a63, PRJ-V9/V10/V15 not run as V criteria here) is the Envelope's own wording approved at Gate #1 (component tests here, both widths in MAANA-AI-23). `incorrect` and `already_handled`: the review payload held neither Part B, the gate record, unchanged code (the active row's effort comes from a validated selection, the text keys exist, the served default effort is the model's `default_effort`) nor the existing tests. `by_design`: the approved behaviour change in a minor release and choices that follow the prototype or the team page. `other` and `out_of_scope`: taste, or checked in MAANA-AI-23.
- Carried: opened 887f1c7b, f2fcc7f9, cf74341c, 9b7b16f8, 66b41fc8; resolved 7603e0c5 (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: claude/haiku
- Part B: accurate
- Lessons learned: compare a visual criterion with the pinned prototype's markup before review (the implementer copied the cap notice of the subscription page into a section where the prototype has none); a switch test must start from an effort both models have but that is not the default, otherwise it passes with the old behaviour.
<!-- closeout:end -->

Implementation and fix pass: claude/sonnet (claude_subscription, L2; Codex on quota hold) through `run-worker.py`; the writer has no shell, so the tests are the Orchestrator's and the hook canary could not run (writer hook coverage unverified).

Changed against the first implementation pass: the cap-reached notice is not shown in the section "Abrechnung". The pinned prototype (`maana` `app-prototype.html@0f5823f`) shows only the consumption line there and puts the cap notice at the app's own action; at the cap the meter is drawn in the error colour. `hidePoolNotice` hides both variants of the pool notice (PRJ-V10, PRJ-V15). The prototype was compared by reading its markup; no rendered comparison in this WO (MAANA-AI-23).

Self-check after the closing review (test-only, no product code): the free-catalogue switch test now starts from effort `low`, so only `default_effort` can lead to `high` (finding 601d666d); the `hidePoolNotice` case also runs with 0 own tokens (PRJ-V15). Ran both files (40 tests) and T1/T2: green.

Pre-existing red: none. `tests/packageTreeShaking.test.js` failed once and passed on the rerun (flake entry linked to UCM-TEST-3).

Published: `@micha.bigler/ui-core-micha@5.1.0` is on npm as `latest` (publish run 51052015879, commit 135a44c, 2026-12-22). Open for MAANA-AI-23, not part of this WO's criteria: raise the pin to 5.1.0 and prove PRJ-V9, PRJ-V10 and PRJ-V15 at both widths.

- 7603e0c5 (UCM-BILL-15): resolved; `useProjectSource` returns the reload error and the section shows the failed-reload notice with a retry.