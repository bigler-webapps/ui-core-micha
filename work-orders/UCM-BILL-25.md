# UCM-BILL-25 — A clear purchase dialog

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: before paying, a person sees at one glance what they buy, what it costs and how to go on.
- Today: the purchase opens as a side panel over the full height. A few lines of equal weight stand at the top, the buttons far below, and the currency is named three times.
- Expected outcome, with a minor version:
  - **BILL25-01 Form.** From 600 px the purchase slides in from the right as today, with title and close button at the top. Below 600 px it is a compact window in the middle, like the question before a cancellation, as high as its content. Both hold the same content in the same order. When it does not fit, it scrolls inside and both buttons stay reachable.
  - **BILL25-02 Price first.** Below the title stands the price as the strongest element: for a subscription «CHF 39.00» with «pro Monat», for a package the price alone; below it, small, «inkl. MWST». The currency appears once in the dialog, in the price.
  - **BILL25-03 Facts as label and value.** One row each, in this order, and read as pairs by a screen reader:
    - subscription for one person: Token «300 pro Monat»; Kündigung; Verkäuferin
    - subscription for several persons: Token «1'500 pro Monat»; Plätze «5, einer davon für dich» (with an older core Mitglieder «bis 5»); Kündigung; Verkäuferin
    - package: Token «500»; Gutschrift auf «Eigene Token»; Verkäuferin
    - Kündigung reads «jederzeit, auf das Ende des Abrechnungsmonats»; `legal.notice` of the app replaces this value. A row whose value is missing is left out.
  - **BILL25-04 Way on.** After the rows come the note on access (`accessHint`, where it is given), the sentence on the page of the payment provider, and directly below it, not at the foot of the side panel, the buttons «Zurück» and «Weiter zur Zahlung», aligned right. A failed start shows its message above the buttons, and the person can try again.
  - **BILL25-05 Legal links.** At the very bottom, in the side panel at its foot, stand AGB, Datenschutz and Widerruf, in one line at 375 px in German. A missing or unsafe address shows no link; without any link there is no line.
- Existing capabilities: `PeopleSidePanel` for the side panel, `CancelDialog.jsx` as the pattern of the window, the check of the legal addresses in `LegalFooter.jsx`, the texts in all languages of the package.

## Scope + non-goals
- In scope: the purchase dialog, its texts in all languages of the package (`de`, `de_informal`, `en`, `fr`, `sw`), the preview scenes, tests, `README.md`, `CHANGELOG.md`, the version.
- Decided by the operator on 2026-12-24 in the billing chat and passed on by the operator to this chat: order and content above, the two removals and what stays. Changed by the operator in this chat on the same day: on the desktop the purchase keeps sliding in from the right.
- Replaces / removes: on a phone the side panel over the full screen as the form of the purchase; the buttons at the foot of the side panel; the line «Zahlung in CHF» with its text; the second and third naming of the currency, thus «Preise in CHF inkl. MWST» inside this dialog.
- Deliberately keeps: the note on access; the error message; the behaviour while sending and afterwards (locked buttons, no closing while the request runs, only «Zurück» while the browser leaves, no redirect after the dialog is gone, refusals reported to the page); the check of the payment link; the remembered attempt; `legal.notice`; all languages; the props of `SubscriptionPage`.
- Explicit non-goals / do-not-touch: the look and behaviour of `PeopleSidePanel` for its other users, `SeatPanel` among them; `LegalFooter` in «Gut zu wissen» with its line on prices; `CancelDialog`; prices, offers and the server; adoption in `maana`.
- Carried: none
- Left out on purpose: cad0250c, 41b63119, fa1fb2d4, e0cc149a, 82c9ea3a and a182b790 (UCM-BILL-21), other parts of the page.

## Tier · precondition / gate
- Tier: 3 (statements shown directly before a payment; no change to payment, prices or rights).
- Effort: 2/10.
- Precondition: none. The repair of the checkout itself is BCO-BILL-14 and does not touch this repository.
- Rollback: free, the previous version keeps working.

## Risks
- **A required statement gets lost before the payment.** Price with tax, tokens, period, notice and seller are fixed in a test for each of the three kinds of purchase.
- **A double or lost purchase.** The behaviour from the click to the redirect stays as it is; its tests stay unchanged.
- **A purchase lost when the width changes.** Turning a phone or resizing the browser across 600 px keeps the state: a running request, a locked button and a shown error stay.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/maana-subscription-prototype.html@2218768`, scenes `konto/abowahl`, `konto/kaufenteam`, `konto/kaufen` and `konto/kauffehler`; the page behind the dialog is context.
Adopted criterion: MNA-K12. Visual and UX parity only; names, prices and the seller are examples.
Token deltas: none.

## Required evidence
- UCM-BILL-25-T1 `tests/billingPageLayout.test.jsx`, `tests/billingSubscriptionStates.test.jsx`: BILL25-01 in both forms and across a change of the width while a request runs; BILL25-02 to BILL25-05 for the three kinds, a second currency, an older core, `legal.notice`, the note on access, no seller, none and unsafe legal addresses; the currency appears once.
- UCM-BILL-25-T2 `tests/billingPurchaseDialogUnmount.test.jsx`, `tests/billingSubscriptionPage.test.jsx`, `tests/billingSeats.test.jsx`: the behaviour of the purchase and the other windows; changed only where a removed line was expected.
- UCM-BILL-25-T3 `tests/billingTranslationKeys.test.js`, `tests/billingTranslations.test.js`, `tests/billingInformal.test.js`: the texts.
- V-einzel, V-team, V-paket and V-fehler at 375 and 1280 px in the preview page of the package. It has the scenes `abowahl` and `kaufen`; the scenes `kaufenteam` (new account buys the subscription for several persons) and `kauffehler` (the start of that payment fails, the message stands in the window) are added.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Purchase dialog: `src/billing/subscription/PurchaseDialog.jsx`; opened in `src/billing/SubscriptionPage.jsx:347`
- Side panel: `src/people/PeopleSidePanel.jsx` (440 px wide from `sm`; `actions` is its foot and optional)
- Pattern of the window: `src/billing/subscription/CancelDialog.jsx`
- Legal links and check of the addresses: `src/billing/subscription/LegalFooter.jsx`, also used by `GoodToKnow.jsx`
- Row of label and value, notice: `src/billing/BillingCard.jsx` (`BillingLine`, `BillingNotice`)
- Money and numbers: `src/billing/format.js`, `src/billing/billingState.js` (`priceOf`)
- Texts: `src/i18n/billingTranslations.ts:163`-`:179`, `:282`-`:285`; `Billing.PRICE_PER_MONTH`, `Billing.TOKENS_MONTHLY`, `Billing.OFFER_MAX_MEMBERS`, `Billing.LEGAL_PRICES` and `Billing.LEGAL_SELLER` are also used by other parts of the page or by Maana
- Preview scenes: `dev/billingScenes.js` (`SCENES`, `SCENE_OPENS`, `createSceneApi`), steps in `dev/billingEntries.jsx:349`
- Styles passed to MUI parts are checked by `tests/themeCompleteness.test.js`
- Test data: `tests/billingTestKit.jsx`
- Documentation of the `legal` input: `README.md:134`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-25 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently.

## Verification

Before landing the whole package suite, because the publish run executes it: `tests.py --repo ui-core-micha --scope frontend --wo UCM-BILL-25 --full shared-core`. Acceptance through `acceptance.py` against the preview page on port 5140; the V rows are judged manually, because the preview page has no seeded stack that the automatic judge accepts. MNA-K12 maps to V-einzel, V-team, V-paket and V-fehler. Check the wide capture of the design first: it chose its phone layout in earlier orders; if so, compare with the design opened in the browser pane with «Desktop» chosen. No CI run of its own after landing.

## Register + commit

Register through `wo.py`; a push of `src/**` with a higher version publishes to npm. Minor release, normal flow; confirm it on npm and report the version. No step in `maana`, no promotion.

## Gate record

Gate #1 approved by the operator 2026-12-24 (chat "Maana UX Redesign", reply "Ja, starten" to the question whether to release UCM-BILL-25 and start its implementation, with a new ucm version on npm; the side panel on the desktop and the window on the phone were shown as drawn at 2218768).

## Completion

Launch: implementer `claude_subscription/sonnet`, level L3, effort high (step-down to L3; Codex skipped on a quota hold); result DONE, tests not run by the implementer; hook canary unverified.

Built beyond or unlike the implementer's result: a failed start of the payment left the buttons locked without a message under React's strict mode (older than this order; fixed, and it blocked V-fehler); the form cases live in `tests/billingPurchaseFormCases.jsx` so that T1 runs them.

Self-check of the edits after the collected review (inspected, affected tests and acceptance rerun, suite gate green): two test nits (Escape on the dialog, exact strings); `tests/billingPriceDisplay.test.jsx` expected the old line "CHF 10.00 / Monat" inside the dialog; the weight of the values went from 600 to 500 as in the design.

Visual evidence: the automatic 1280 px capture of the design shows its phone layout, so the side panel was compared with the design in the browser pane with «Desktop» chosen. The dark outline of the window in the 375 px captures is the focus ring of the headless run; the browser pane shows none.


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-25-T1 | T | pass | 2026-12-25 00:09 | .claude/scratch/acceptance-UCM-BILL-25 @d9d17d8+468c95f3; scope frontend, 2 tests, batched x3; shared batch wall 13.20s; reported test time 20.52s; files/classes: tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 8.08s, tests/billingPurchaseDialogUnmount.test.jsx 0.24s, tests/billingSeats.test.jsx 3.94s, tests/billingSubscriptionPage.test.jsx 4.39s, tests/billingSubscriptionStates.test.jsx 3.76s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.04s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-25-T2 | T | pass | 2026-12-25 00:09 | .claude/scratch/acceptance-UCM-BILL-25 @d9d17d8+468c95f3; scope frontend, 3 tests, batched x3; shared batch wall 13.20s; reported test time 20.52s; files/classes: tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 8.08s, tests/billingPurchaseDialogUnmount.test.jsx 0.24s, tests/billingSeats.test.jsx 3.94s, tests/billingSubscriptionPage.test.jsx 4.39s, tests/billingSubscriptionStates.test.jsx 3.76s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.04s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-25-T3 | T | pass | 2026-12-25 00:09 | .claude/scratch/acceptance-UCM-BILL-25 @d9d17d8+468c95f3; scope frontend, 3 tests, batched x3; shared batch wall 13.20s; reported test time 20.52s; files/classes: tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 8.08s, tests/billingPurchaseDialogUnmount.test.jsx 0.24s, tests/billingSeats.test.jsx 3.94s, tests/billingSubscriptionPage.test.jsx 4.39s, tests/billingSubscriptionStates.test.jsx 3.76s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.04s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| V-einzel | V | pass | 2026-12-25 00:11 | .claude/scratch/acceptance-UCM-BILL-25 | 375 centred window, price largest, rows, buttons after payment sentence, legal line at end; 1280 right panel with X, same order (V-einzel-375-app.png, V-einzel-1280-app.png) |
| V-team | V | pass | 2026-12-25 00:11 | .claude/scratch/acceptance-UCM-BILL-25 | 375 CHF 39.00 once, four rows, buttons after sentence; 1280 right panel, same order (V-team-375-app.png, V-team-1280-app.png) |
| V-paket | V | pass | 2026-12-25 00:11 | .claude/scratch/acceptance-UCM-BILL-25 | 375 CHF 8.00 with inkl. MWST below, three rows, buttons after sentence, legal line; 1280 same in panel (V-paket-375-app.png, V-paket-1280-app.png) |
| V-fehler | V | pass | 2026-12-25 00:11 | .claude/scratch/acceptance-UCM-BILL-25 | 375 red message directly above both buttons, dialog open, price/rows/legal present; 1280 same in panel (V-fehler-375-app.png, V-fehler-1280-app.png) |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: GREEN listed 228 green 228 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-25/frontend.json)
- Acceptance: 7 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-25.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high, claude/haiku · lenses: requirements, engineering, tests, sec_review, ui_review · 22 raised · 2 accepted · worst accepted: nit (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-25-r1/collected.json)
- Abandoned review: round 1 abandoned (2026-12-24 23:53): tests lens failed twice on a worker-status.json file-lock collision; fixes of the other lenses' findings changed the payload; lenses answered: engineering, requirements, sec_review, ui_review (source: .claude/scratch/review-UCM-BILL-25-r1.abandoned-1/abandoned.json)
- Findings not accepted: 7a3a668b none-for-rejected by_design; d9e9a9c2 none-for-rejected by_design; 9f20c130 none-for-rejected by_design; 81f5c6c6 none-for-rejected out_of_scope; ee1016ce none-for-rejected by_design; e146b8c9 none-for-rejected by_design; f1c35a44 none-for-rejected incorrect; 2c3b8c54 none-for-rejected incorrect; c4ad03a7 none-for-rejected incorrect; 7c200670 none-for-rejected incorrect; c9af7c09 none-for-rejected by_design; 49a3c5e1 none-for-rejected incorrect; fe3e3d76 none-for-rejected already_handled; b61c396b none-for-rejected already_handled; 4e0e48b7 none-for-rejected incorrect; ecc60c87 none-for-rejected by_design; 31363d31 none-for-rejected duplicate; b8c558b9 none-for-rejected duplicate; 98bcbcaf none-for-rejected duplicate; cb4a6f9e none-for-rejected out_of_scope [Judgement: by_design: 7a3a668b the strict-mode fix is needed for V-fehler and BILL25-04; d9e9a9c2 the Envelope fixes the minor release and the removal, no consumer uses the keys; 9f20c130 two containers by design, the state is kept; ee1016ce, e146b8c9 price size as in BalanceSection and the design, no footer landmark inside a dialog; c9af7c09 asserts that no empty footer line stands; ecc60c87 existing test style. incorrect: f1c35a44, 2c3b8c54 the helpers stand in unchanged lines; c4ad03a7, 7c200670 no global matchMedia exists; 49a3c5e1 proven by the passing tests; 4e0e48b7 `legal` defaults to {}. already_handled: fe3e3d76, b61c396b billingPurchaseFormCases, V-fehler and the unmount test. out_of_scope: 81f5c6c6 LegalFooter is a non-goal; cb4a6f9e the unguarded title count is older than this change. duplicate: 31363d31, b8c558b9, 98bcbcaf]
- Carried: opened none; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high, claude/haiku
- Part B: accurate
- Lessons learned: the selection of affected tests missed `billingPriceDisplay`, which held the old line of the dialog; only the whole suite found it. A "mounted" ref must be set in the effect body, not only cleared in its cleanup, or strict mode leaves it false. The wide automatic capture of the design showed its phone layout again. The status file of the worker tools failed review lenses three times with a rename refusal on Windows.
<!-- closeout:end -->