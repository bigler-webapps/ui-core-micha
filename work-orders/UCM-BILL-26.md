# UCM-BILL-26 — The subscription page says that a renewal failed

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person whose renewal could not be collected sees this, knows until when the access lasts, and can fix the payment or cancel.
- Today: the page keeps saying «Aktiv» and «Verlängert am» with a date in the past, and announces the next credit for that date. After the grace the access is gone, and the page still counts the subscription as access.
- Expected outcome, with a minor version:
  - **BILL26-01 State.** A running subscription with `renewal_failed_at` shows «Zahlung fehlgeschlagen» instead of «Aktiv», in the tone of a warning, and no renewal date. While `access_until` lies ahead, a row says until when the access lasts. This holds for the personal and the team subscription, on the subscription page and in the team management of the payer.
  - **BILL26-02 What to do.** Below the state stands one short hint that the payment method is managed at Link, with a link to `https://link.com` that opens in a new tab. «Abo kündigen» stays available.
  - **BILL26-03 Tokens.** With a failed renewal no next credit and no new amount is announced.
  - **BILL26-04 Access over.** When `access_until` has passed, the page treats the subscription as giving no access: the same statements on read-only projects and the resting balance as after an ended subscription. The state «Zahlung fehlgeschlagen», the hint and the cancellation stay.
  - **BILL26-05 Cancelling.** With a failed renewal the confirmation says that the subscription ends immediately, without a date. The access may end with it, so the consequences are worded without «Danach» referring to a date. Afterwards the page shows the state that the server returned, «Beendet» or, when the payment arrived in the meantime, «Gekündigt» with its date.
  - **BILL26-06 Offers.** While the failed subscription is open, the place of the plans says that it has to be paid or cancelled before a new one can be chosen, and names no date. After the cancellation the plans can be chosen at once.
  - **BILL26-07 No past date as a coming one.** Also without a failed renewal, a renewal, a next credit, the start of another subscription or an expiry is never announced for a time that has passed; the row or sentence is left out. The state then stays «Aktiv», because the renewal is collected about an hour after the end of the period.
  - **BILL26-08 Older core.** Without the two values in `me/` the page behaves as today, except for BILL26-07.
- Existing capabilities: the state table and the rows of the subscription card, the note component, the confirmation of the cancellation, the texts after an ended subscription, the texts in all languages of the package.

## Scope + non-goals
- In scope: the outcomes above, their texts in all languages of the package (`de`, `de_informal`, `en`, `fr`, `sw`), preview scenes, tests, `README.md` where it describes the values, `CHANGELOG.md`, the version.
- Contract: DCM-BILL-46 delivers `renewal_failed_at` and `access_until` (each an ISO timestamp or null) in every entry of `me.purchases`, and the immediate end of a cancelled failed renewal.
- Without a prototype: the page keeps its layout, parts and theme; the states «Gekündigt» and «Beendet» are the pattern for the new one.
- Decided:
  - Members of a team see nothing about the payment of the payer.
  - The payment method is changed at Link, not in the app.
- Carried: none
- Non-goals: messages by e-mail or in the app outside this page, the purchase dialog, the operator overview, prices, adoption in the apps, showing several subscriptions at once (UCM-BILL-19). Left out on purpose: 41b63119, fa1fb2d4, e0cc149a, 82c9ea3a, a182b790, 234f33a7, 8315762b, cd77c570 and e66bcebf, other parts of the same files.

## Tier · precondition / gate
- Tier: 3 (statements about payment, access and the end of a paid subscription). Effort: 3/10.
- Precondition: none. It can be built and released before or after DCM-BILL-46; the new state appears once the app runs both.
- Rollback: free, the previous version keeps working.

## Risks
- **A false alarm.** Between the end of the period and the collected payment a healthy subscription also has a past date. Only `renewal_failed_at` may lead to «Zahlung fehlgeschlagen».
- **A cancellation that surprises.** The person must read before confirming that the subscription ends immediately.
- **A date that promises something.** No text announces a past date, in any part of the page.

## Required evidence
- UCM-BILL-26-T1 `tests/billingState.test.js`, `tests/billingSubscriptionStates.test.jsx`: BILL26-01 to -04, -07 and -08 for both kinds of subscription, access running and over, set and missing values.
- UCM-BILL-26-T2 `tests/billingSubscriptionPage.test.jsx`, `tests/billingTeamManagement.test.jsx`, `tests/billingSeats.test.jsx`: BILL26-05 with both answers of the server, BILL26-06, the team management of the payer, nothing about the payment for a member.
- UCM-BILL-26-T3 `tests/billingTranslationKeys.test.js`, `tests/billingTranslations.test.js`, `tests/billingInformal.test.js`: the texts.
- The preview page of the package gets scenes for a failed renewal with running access, with access over, and with the open confirmation of the cancellation.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Mapping of `me.purchases`: `src/billing/billingState.js` (`subscriptionOf`, `subscriptionBlocksPurchase`)
- Page: `src/billing/SubscriptionPage.jsx` (`blocked`, `hasAccess`, `endedWithoutAccess`, `afterEnd`, `confirmCancel`, `cancelConsequences`)
- State table, rows and buttons: `src/billing/subscription/SubscriptionCard.jsx` (`STATUSES`)
- Balance and announced credit: `src/billing/subscription/BalanceSection.jsx` (`running`, `BALANCE_NEXT`, `BALANCE_NEW_AMOUNT`, `BALANCE_EMPTY_NEXT`)
- Place of the plans: `src/billing/subscription/OffersSection.jsx`, `src/billing/subscription/OtherSubscription.jsx` (`OTHER_FROM`, `OTHER_AFTER`)
- Confirmation: `src/billing/subscription/CancelDialog.jsx`; also shows the consequences of a normal cancellation
- Team management of the payer: `src/billing/TeamManagement.jsx:144` and `:158`; `src/billing/InvitationSection.jsx:115`
- Note and row: `src/billing/BillingCard.jsx` (`BillingNotice`, `BillingLine`); dates: `src/billing/format.js`
- Wire constants: `src/billing/wire.js` (`PURCHASE_STATUSES`, `PURCHASE_KINDS`)
- Texts: `src/i18n/billingTranslations.ts` (`Billing.STATUS_*`, `Billing.SUB_*`, `Billing.OTHER_*`, `Billing.ACCESS_NONE`)
- Preview scenes: `dev/billingScenes.js` (`purchase`, `SCENES`, `SCENE_OPENS`), steps in `dev/billingEntries.jsx` (`sceneSteps`)
- Test data: `tests/billingTestKit.jsx`; styles passed to MUI parts are checked by `tests/themeCompleteness.test.js`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-26 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently.

## Verification

`tests.py --wo UCM-BILL-26 --select` once after the last fix. Acceptance through `acceptance.py`. Look at the three new scenes in the preview page at 375 and 1280 px and record what was seen; there is no design to compare with.

## Register + commit

- Register through `wo.py`. Release as a minor version by the normal flow of the core. No step in a consumer; the pins follow in their own orders.
- Report the version to the Billing Expert (BCO/Maana).

## Gate record

Gate #1 approved by the operator 2026-12-27 (chat "Billing Expert", reply "Alle vier freigeben" to the question whether to release the four orders BCO-AI-28, BCO-BILL-15, DCM-BILL-46 and UCM-BILL-26; implementation by the Core Expert, release as a minor version; without a prototype, as stated in the same message).

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-26-T1 | T | pass | 2026-12-27 10:25 | .claude/scratch/acceptance-UCM-BILL-26 @2bb78d6+c88560ba; scope frontend, 2 tests, batched x3; shared batch wall 8.94s; reported test time 15.35s; files/classes: tests/billingInformal.test.js 0.03s, tests/billingSeats.test.jsx 3.93s, tests/billingState.test.js 0.02s, tests/billingSubscriptionPage.test.jsx 4.55s, tests/billingSubscriptionStates.test.jsx 4.34s, tests/billingTeamManagement.test.jsx 2.41s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.04s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-26-T2 | T | pass | 2026-12-27 10:25 | .claude/scratch/acceptance-UCM-BILL-26 @2bb78d6+c88560ba; scope frontend, 3 tests, batched x3; shared batch wall 8.94s; reported test time 15.35s; files/classes: tests/billingInformal.test.js 0.03s, tests/billingSeats.test.jsx 3.93s, tests/billingState.test.js 0.02s, tests/billingSubscriptionPage.test.jsx 4.55s, tests/billingSubscriptionStates.test.jsx 4.34s, tests/billingTeamManagement.test.jsx 2.41s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.04s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-26-T3 | T | pass | 2026-12-27 10:25 | .claude/scratch/acceptance-UCM-BILL-26 @2bb78d6+c88560ba; scope frontend, 3 tests, batched x3; shared batch wall 8.94s; reported test time 15.35s; files/classes: tests/billingInformal.test.js 0.03s, tests/billingSeats.test.jsx 3.93s, tests/billingState.test.js 0.02s, tests/billingSubscriptionPage.test.jsx 4.55s, tests/billingSubscriptionStates.test.jsx 4.34s, tests/billingTeamManagement.test.jsx 2.41s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.04s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 10 green 10 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-26/frontend.json)
- Acceptance: 3 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-26.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 28 raised · 12 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-26-r1/collected.json, .claude/scratch/review-UCM-BILL-26-r1-patch-delta/collected.json)
- Findings not accepted: ab654fbd none-for-rejected duplicate; edce6a3b none-for-rejected duplicate; 94352d55 none-for-rejected by_design; cd9aa423 none-for-rejected duplicate; 6b0505a0 none-for-rejected duplicate; f036bfaf none-for-rejected incorrect; 0963e9d2 none-for-rejected duplicate; 8b77655b none-for-rejected duplicate; d7db8b48 none-for-rejected duplicate; d4509962 none-for-rejected duplicate; 67b89e4d none-for-rejected duplicate; 0539f872 none-for-rejected duplicate; 450fd3d6 none-for-rejected incorrect; af6692ca none-for-rejected by_design; 1aa3a820 none-for-rejected by_design; bf86ca27 none-for-rejected incorrect [duplicates of the same report; 94352d55: BILL26-07 asks to leave the sentence out, title and button still name the action; f036bfaf: the layout test fixes the clock at 2026-12-23; 450fd3d6: the contract gives a member no field that could leak; af6692ca: no requirement, other external links of the kit behave the same; 1aa3a820: the node-environment tests pass with the import; bf86ca27: removing the tone at both places makes exactly the three tone tests fail]
- Carried: opened 0c750d9d; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: errors: `TrialSection.jsx` (end date of the active trial, BILL26-07) missing from the map, found by the Orchestrator
- Lessons learned: a fix dispatch over an already changed tree needs one `--own-path` per changed file; with folders the changed files count as locked and the writer stops without a change
<!-- closeout:end -->

Implementation and fixes: `claude/sonnet` effort medium level L3 (Codex skipped: quota hold). `28 raised` counts every report; 18 are distinct (16 in the review, 2 in the delta review of the fixes), 12 accepted and fixed.

Preview (package page, 2026-12-27, before the review fixes, which touch none of these three views), at 375 and 1280 px:
- `?fixture=abozahlung`: «Zahlung fehlgeschlagen» in the warning tone, «Zugang bis 2. Januar 2027», no renewal date or next credit, hint with the Link, «Abo kündigen», the plans say pay or cancel first.
- `?fixture=abozahlungende`: the same state and hint without «Zugang bis», read-only sentence and resting balance.
- `?fixture=abozahlungkuendigen`: the confirmation says «wird sofort beendet», no date.
The panel of a failed renewal is not coloured, also while the access runs, so that the warning tone stays visible. The failed state in the team management has no preview scene and was checked by tests only.