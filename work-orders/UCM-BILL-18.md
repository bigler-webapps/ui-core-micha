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
