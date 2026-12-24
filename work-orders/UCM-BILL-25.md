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
