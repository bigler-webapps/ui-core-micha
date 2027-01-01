# UCM-BILL-27 — Shared cart, checkout and payment result for the webshops

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: every shop uses the same cart, the same order form and the same page after the payment, in its own look. The product pages stay in the apps.
- Today: webshop-guenter and Gustav each have their own cart and form. Neither knows an online payment.
- Expected outcome, with a minor version:
  - **BILL27-01 Entry of its own.** The parts are offered under `ui-core-micha/shop`. An app that does not import it loads nothing of it except the texts, which belong to the main entry like those of the other parts.
  - **BILL27-02 Cart.** A cart that survives a reload, with a limit per line set by the app, and the drawer of the prototype. Name, variant and price of a line come from the app. The button with the number of articles can be placed in the header of the app. The cart remembers the reference of its last order, nothing personal. On the next visit it asks for the state once and is emptied when that order is paid, so that a customer who closed the page does not order twice.
  - **BILL27-03 Order form.** One page with contact, delivery, payment, note, summary and the button that names the amount, as in the prototype. Delivery and payment methods come from the server. The app describes the fields: its own ones in contact, delivery and address, and for each field whether it is shown and required, depending on the delivery. That covers both shops: phone only required with pickup or always; billing address never, with pickup, or with «Rechnungsadresse ist gleich» for shipping. With a single payment method there is no choice.
  - **BILL27-04 Amounts from the server.** Delivery price, surcharge, total and VAT are those the app's server returned for the current cart and choice; the page calculates none of them. While they are being fetched the button cannot be pressed. When the server answers an order with «amount changed», the page shows the new total and a message, and orders nothing until the button is pressed again.
  - **BILL27-05 Refusals.** Invalid fields, an article that is no longer available, shipping that is not possible and a disturbed online payment appear as in the prototype. Entered data and the cart are kept in every case.
  - **BILL27-06 Page after the payment.** The states pending, paid, not paid yet, expired and, for orders without online payment, received. The states of DCM-BILL-47 lead to them: `processing` is pending, `open` is not paid yet, `paid` is paid, `expired` and `cancelled` are expired. Number, lines, delivery, amounts and payment method come from the app's server, so that the page also works after a reload and in another browser. E-mail and address are shown only when the tab still knows them; otherwise a text without them stands there. «Bezahlen» opens the address from the state. Pending checks by itself and changes without a reload. It stops asking after a few minutes and then offers to check again. The cart is emptied only when the order is paid or was received without online payment.
  - **BILL27-07 Changing an order.** «Bestellung ändern» takes the unpaid order back through the app and returns to the form with data and cart. When it was paid in the meantime the page shows paid.
  - **BILL27-10 One order per form.** Each form carries a key that stays the same through double clicks, repetitions without an answer and the way back from Stripe, and is sent with the order. After every refusal a new key is used, because a refused order does not exist any more; a customer can then choose another payment method. After a changed form or cart the unpaid order is taken back first and a new key is used; also after an expiry. Two tabs are two orders.
  - **BILL27-08 VAT.** With a rate from the server the line «inkl. x % MWST» with the amount stands below the total. Without one no text of the package mentions VAT.
  - **BILL27-09 Look and use.** All colours, fonts and radii come from the theme of the app, also in its dark variant. Everything can be used with the keyboard and a screen reader: focus stays in the open drawer and returns afterwards, messages are announced, errors belong to their field.
- Existing capabilities: theme, format and focus helpers of the subscription pages, safe links, texts in all languages, preview page, separate entries such as `./offline`.

## Scope + non-goals
- In scope: the outcomes above, texts in `de`, `de_informal`, `en`, `fr` and `sw`, preview scenes, tests, `README.md` with the contract for the apps, `CHANGELOG.md`, the version.
- Contract: the app passes functions; the package knows no address of an app. Amounts are decimal text in CHF. The fields are named the same on both servers:
  - Price: `{lines: [{id, quantity}], delivery, payment}` answers `{lines: [{id, unit_price, total}], subtotal, deliveries: [{id, price, available, reason}], payments: [{id, available, surcharge}], free_from, shipping, surcharge, total, vat: {rate, amount} or null}`. `delivery` and `payment` may be null, as in the cart.
  - Order: `{key, lines, delivery, payment, contact, address, billing_address, note, extra, total}` answers `{reference, url}`; `url` is null without online payment. The same key with the same content returns the same answer, also the refusal `payments_unavailable`.
  - Summary by reference: `{number, lines: [{name, variant, quantity, total}], delivery: {id, text, price}, payment, surcharge, total, vat}`.
  - State and taking back by reference, as in DCM-BILL-47.
  - Refusals: `{code, fields, line, price}` with `invalid`, `line_unavailable`, `shipping_not_possible`, `amount_changed` (with the new price), `payments_unavailable`, `key_reused`, `not_found`.
- Decided:
  - Personal data of the form is kept only in the memory of the page and in the session storage of the tab until the order is paid or received, so that returning from Stripe works; never in local storage.
  - The check against robots, legal links, product pages and the header are the app's and are placed by it.
  - The package opens the payment page only when its address is `https://checkout.stripe.com` or lies on the app's own host; the latter is what the test transport of the core returns.
  - An app can replace single texts.
- Carried: none
- Non-goals: product pages, order lists for staff, settings for tariffs and VAT, e-mails, a payment form of our own, adoption in the apps. Left out on purpose: c477efcb, an export test of the main entry.

## Tier · precondition / gate
- Tier: 3 (leads to a payment, handles personal data). Effort: 7/10.
- Precondition: none for the code; the contract of DCM-BILL-47 is approved.
- Rollback: free until an app adopts the entry.

## Risks
- **Two shops, one form.** Fields of one shop must not become a special case in the package. Both configurations of the prototype run through the same parts.
- **A second payment.** A double click, a repetition after a fault and the back button must not create a second order.
- **Lost input.** Returning from Stripe or a refusal must not empty the form.

## Mandatory prototype acceptance criteria
Prototype: `shop-checkout-prototype.html@44b2475`, readable checklist section `#acceptance-checklist`.
Covered screens: cart, order form and page after the payment in all states of the checklist, for both shops, at 375 and 1280 px. Header, product page and the page of Stripe are shown there for orientation only.
Adopted criteria: SHOP-01, SHOP-02, SHOP-03, SHOP-04, SHOP-05, SHOP-06, SHOP-07, SHOP-08, SHOP-09, SHOP-10, SHOP-11, SHOP-12, SHOP-13, SHOP-14, SHOP-15, SHOP-16, SHOP-17, SHOP-18, each with the result stated there.
Names, products, prices, tariffs, order numbers and times of the prototype are examples. Token delta: none — drawn from the themes of the two shops. The message for a changed amount (BILL27-04) and the offer to check again (BILL27-06) are not drawn; they use the message and button of the neighbouring states.

## Required evidence
- UCM-BILL-27-T1 `tests/shopCart.test.jsx` (new): BILL27-02 with the next visit after a paid and an unpaid order, SHOP-01, SHOP-02, focus and keyboard.
- UCM-BILL-27-T2 `tests/shopCheckout.test.jsx` (new): BILL27-03 to -05, SHOP-04 to SHOP-07, SHOP-13 to SHOP-15, SHOP-18, for both configurations; BILL27-08 in cart and form with and without a rate; BILL27-10.
- UCM-BILL-27-T3 `tests/shopResult.test.jsx` (new): BILL27-06 and -07, SHOP-08 to SHOP-12, SHOP-16, SHOP-17, every state of the core, a visit without data of the tab, BILL27-08 with and without a rate, the check of the payment address.
- UCM-BILL-27-T4 `tests/shopTranslations.test.js` (new), `tests/packageEntries.test.js`, `tests/themeCompleteness.test.js`, `tests/i18nAggregate.test.js`: texts complete, entry, theme.
- V rows: one per state of the checklist for `gu`; for `gs` the form, its errors, the disturbed payment and the paid order, where fields, payment and wording differ most. Each has a scene on the preview page, opened by `/?fixture=<shop>-<state>#shop`, for example `/?fixture=gu-cart#shop`; with VAT `gu-vat`. The scenes use the names, prices and texts of the prototype.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Prototype: `work-orders/assets/shop-checkout-prototype.html`; a state opens with `#shop=gu&w=375&state=form&vat=0&bare=1` (`shop` is `gu` or `gs`)
- Location: `src/shop/`, entry `src/entries/shop.js`, `package.json` (`exports`, `sideEffects`, version)
- Pattern of an entry: `src/entries/offline.js`; check of the entries: `tests/packageEntries.test.js`
- Helpers: `src/billing/format.js`, `src/billing/focus.js`, `src/billing/errors.js`, `src/billing/safeUrl.js` (its default allows every host of Stripe)
- Parts to compare for look and structure: `src/billing/BillingCard.jsx`, `src/billing/subscription/CancelDialog.jsx`
- Texts: pattern `src/i18n/billingTranslations.ts`, collected in `src/i18n/uiCoreTranslations.js`, exported from `src/index.js`, listed in `tests/i18nAggregate.test.js`
- Theme: `src/theme/createAppTheme.js`; registered `sx` values per entry: pattern `src/offline/ui/kitSxRegistry`, merged in `tests/themeCompleteness.test.js`; themes of the shops for the preview: `webshop-guenter/frontend/src/theme.js`, `Gustav/frontend/src/themeTokens.js` (read only)
- Preview: `dev/main.jsx`, `dev/entries.jsx`, pattern `dev/billingEntries.jsx` and `dev/billingScenes.js`
- Today's forms, for fields and wording: `webshop-guenter/frontend/src/pages/shop/onepager/CheckoutFlow.jsx`, `Gustav/frontend/src/pages/customer/ProductSelectionPage.jsx` (read only)
- Documents: `README.md`, `CHANGELOG.md`
- Environment: MUI 7, React 19, `react-router-dom` 7 as peer dependencies; no new dependency

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-27 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently.

WO review: claude-code/sonnet (native; Codex switched off, Opus refused by the hook WS-GOV-243) · 11 raised · 11 accepted

Review of the concept of the whole package (`bigler-consult/work-orders/BCO-BILL-16-concept.md`): native reviewer/sonnet · 12 raised · 12 accepted, worked into the five orders on 2027-01-01.

## Verification

`tests.py --wo UCM-BILL-27 --select` once after the last fix. Acceptance through `acceptance.py`. Serve the preview page on port 5140 for the V rows. They are not judge-eligible: the preview is a static Vite page without a seeded app scope, so the verdicts are imported manually after the side-by-side. SHOP-01 to SHOP-13 are proven by the V rows named after their state, SHOP-14 to SHOP-18 by the T rows.

## Register + commit

- Register through `wo.py`. Release as a minor version by the normal flow of the core; the publish run executes the full suite. No step in a consumer.

## Gate record

Gate #1 approved by the operator 2027-01-01 («Hier starten» in the handover dialog of the Expertenchat, with the release of version 5.27.0).

## Completion

- Review: round 1 with the lenses requirements, engineering, tests, sec_review and ui_review; its two blockers (a second order after an unknown state, and after an error while the earlier order was being resolved) and the accepted defects are fixed. One delta review of the fixes (engineering, sec_review): no blocker, five findings, all rejected with a reason in the ledger.
- Self-check after the reviews (no further round): four presentation edits found in the side-by-side, no logic: the button of the empty drawer is full width; the collapsed summary on phones has no browser triangle and keeps a 44 px target; the total below the form on phones has the divider of the prototype; two field texts and the robot-check placeholder of the preview match the prototype. Checked by the affected tests (154 of 154 green), the test rows and new captures of the affected views.
- Fixed by the package and named in `README.md`: payment methods `online`, `invoice`, `cash`; delivery methods `pickup`, `shipping`. The servers of both shops have to use these ids.
- Preview: the themes and fields of the two shops are taken from the prototype; the writing worker had no access to the theme files of the apps. Headings of the package follow the theme (`h4` page title, `h6` section), so a shop with smaller headings shows them smaller than the prototype.
- Worker run: the hook canary did not run (no shell), so hook coverage of that run is unverified.
- Visual rows: verdicts imported by the Orchestrator from the captures (own view and read-only image readers); the preview is a static page without a seeded app scope.

<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-27-T1 | T | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 @f4be315+7b1ed0ef; scope frontend, 1 tests, batched x4; shared batch wall 16.52s; reported test time 16.22s; files/classes: tests/i18nAggregate.test.js 0.12s, tests/packageEntries.test.js 5.25s, tests/shopCart.test.jsx 0.67s, tests/shopCheckout.test.jsx 9.21s, tests/shopResult.test.jsx 0.80s, tests/shopTranslations.test.js 0.02s, tests/themeCompleteness.test.js 0.15s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-27-T2 | T | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 @f4be315+7b1ed0ef; scope frontend, 1 tests, batched x4; shared batch wall 16.52s; reported test time 16.22s; files/classes: tests/i18nAggregate.test.js 0.12s, tests/packageEntries.test.js 5.25s, tests/shopCart.test.jsx 0.67s, tests/shopCheckout.test.jsx 9.21s, tests/shopResult.test.jsx 0.80s, tests/shopTranslations.test.js 0.02s, tests/themeCompleteness.test.js 0.15s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-27-T3 | T | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 @f4be315+7b1ed0ef; scope frontend, 1 tests, batched x4; shared batch wall 16.52s; reported test time 16.22s; files/classes: tests/i18nAggregate.test.js 0.12s, tests/packageEntries.test.js 5.25s, tests/shopCart.test.jsx 0.67s, tests/shopCheckout.test.jsx 9.21s, tests/shopResult.test.jsx 0.80s, tests/shopTranslations.test.js 0.02s, tests/themeCompleteness.test.js 0.15s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-27-T4 | T | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 @f4be315+7b1ed0ef; scope frontend, 4 tests, batched x4; shared batch wall 16.52s; reported test time 16.22s; files/classes: tests/i18nAggregate.test.js 0.12s, tests/packageEntries.test.js 5.25s, tests/shopCart.test.jsx 0.67s, tests/shopCheckout.test.jsx 9.21s, tests/shopResult.test.jsx 0.80s, tests/shopTranslations.test.js 0.02s, tests/themeCompleteness.test.js 0.15s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| V-gu-cart | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Drawer with lines, quantity controls, subtotal and checkout button as in the prototype, 375 and 1280. |
| V-gu-empty | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Empty text and one full-width button, no total and no checkout button. |
| V-gu-form | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | One page with contact, delivery, payment, note, summary and the button with the amount; the 375 summary is one collapsed line, as in the prototype. |
| V-gu-errors | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Message above the form; each invalid field has a marked border and its own text. |
| V-gu-stock | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Message names the article and offers to adjust the cart; entered data stays. |
| V-gu-noship | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Shipping shown dashed and muted with its reason; pickup stays selected. |
| V-gu-down | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Message in the payment section, online payment disabled, button reads "Nochmals versuchen". |
| V-gu-pending | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Pending state with number and order summary as in the prototype. |
| V-gu-paid | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Paid state with number, lines and total as in the prototype. |
| V-gu-open | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Not-paid-yet state with pay and change actions as in the prototype. |
| V-gu-expired | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Expired state with the way back to the shop as in the prototype. |
| V-gu-ordered | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Received state for an order without online payment as in the prototype. |
| V-gu-vat | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | VAT line with rate and amount directly below the total. |
| V-gs-form | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | One page with contact, delivery, address, payment and message; button names the amount. |
| V-gs-errors | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Message above the form; each invalid field has a marked border and its own text. |
| V-gs-down | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Message in the payment section, button reads "Nochmals versuchen". |
| V-gs-paid | V | pass | 2027-01-01 15:16 | .claude/scratch/acceptance-UCM-BILL-27 | Paid state as in the prototype. |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 7 green 7 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-27/frontend.json)
- Acceptance: 21 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-27.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 34 raised · 20 accepted · worst accepted: blocker (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-27-r1/collected.json, .claude/scratch/review-UCM-BILL-27-r1-patch-delta/collected.json)
- Findings not accepted: fd943ea6 one extra state request on the return page, not worth coupling header and page; ad24d9d6 the second price request after a shipping refusal is intended, a partial price is outside the contract; 4ef4af1e the stores live as long as the page, clearing storage from another tab is not a case to handle; aa3a3725 a line limit of zero or less is not a valid app value; b37e6045 the effect is cheap and changes state only when a choice became invalid; f0477e62 test tidiness only; bef9e939 the disabled button is a convenience, the server has to verify the robot check; f60f125d the server validates every value; 44232f3c only the visitor's own input in the own browser; 10923805 the settling write clears the last order and other tabs take that state over; faa6c0c4 the package was never released, no stored data to migrate; 2bc65ce3 the server returns the ids it was sent; 047fc79f without a price the expired view shows the lines without amounts, cart and checkout report price errors; 890ac912 the digest only prevents a second deduction, the reference is unguessable by contract (DCM-BILL-47).
- Carried: opened none; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: accurate
- Lessons learned: both routes to a second order passed the implementer's tests and were found only by the review; for order flows, tests for unknown answers and for errors while an earlier order is being resolved belong in the required evidence. Theme files of the consuming apps have to be copied into the repo or quoted in Part B when a worker is to build preview themes from them.
<!-- closeout:end -->