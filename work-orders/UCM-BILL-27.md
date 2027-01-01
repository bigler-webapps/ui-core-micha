# UCM-BILL-27 — Shared cart, checkout and payment result for the webshops

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: every shop uses the same cart, the same order form and the same page after the payment, in its own look. The product pages stay in the apps.
- Today: webshop-guenter and Gustav each have their own cart and form. Neither knows an online payment.
- Expected outcome, with a minor version:
  - **BILL27-01 Entry of its own.** The parts are offered under `ui-core-micha/shop`. An app that does not import it loads nothing of it.
  - **BILL27-02 Cart.** A cart that survives a reload, with a limit per line set by the app, and the drawer of the prototype. Name, variant and price of a line come from the app. The button with the number of articles can be placed in the header of the app.
  - **BILL27-03 Order form.** One page with contact, delivery, payment, note, summary and the button that names the amount, as in the prototype. The app decides which delivery and payment methods exist and adds its own fields to contact, delivery and address. With a single payment method there is no choice.
  - **BILL27-04 Amounts from the server.** Delivery price, surcharge, total and VAT are those the app's server returned for the current cart and choice; the page calculates none of them. While they are being fetched the button cannot be pressed. When the server answers an order with «amount changed», the page shows the new total and a message, and orders nothing until the button is pressed again.
  - **BILL27-05 Refusals.** Invalid fields, an article that is no longer available, shipping that is not possible and a disturbed online payment appear as in the prototype. Entered data and the cart are kept in every case.
  - **BILL27-06 Page after the payment.** The states pending, paid, not paid yet, expired and, for orders without online payment, received. Pending checks by itself and changes without a reload. It stops asking after a few minutes and then offers to check again. The cart is emptied only when the order is paid or was received without online payment.
  - **BILL27-07 Changing an order.** «Bestellung ändern» takes the unpaid order back through the app and returns to the form with data and cart. When it was paid in the meantime the page shows paid.
  - **BILL27-08 VAT.** With a rate from the server the line «inkl. x % MWST» with the amount stands below the total. Without one no text of the package mentions VAT.
  - **BILL27-09 Look and use.** All colours, fonts and radii come from the theme of the app, also in its dark variant. Everything can be used with the keyboard and a screen reader: focus stays in the open drawer and returns afterwards, messages are announced, errors belong to their field.
- Existing capabilities: theme, format and focus helpers of the subscription pages, safe links, texts in all languages, preview page, separate entries such as `./offline`.

## Scope + non-goals
- In scope: the outcomes above, texts in `de`, `de_informal`, `en`, `fr` and `sw`, preview scenes, tests, `README.md` with the contract for the apps, `CHANGELOG.md`, the version.
- Contract: the app passes functions for price request, order, state of the payment, paying again and taking back. The package knows no address of an app. The states of a payment are those of DCM-BILL-47 (BILL47-03).
- Decided:
  - Personal data of the form is kept only in the memory of the page and in the session storage of the tab until the order is paid or received, so that returning from Stripe works; never in local storage.
  - The check against robots, legal links, product pages and the header are the app's and are placed by it.
  - The package opens the payment page only when its address is an `https` address of Stripe's checkout, or a local address in development.
  - An app can replace single texts.
- Carried: none
- Non-goals: product pages, order lists for staff, settings for tariffs and VAT, e-mails, a payment form of our own, adoption in the apps. Left out on purpose: c477efcb, an export test of the main entry.

## Tier · precondition / gate
- Tier: 3 (leads to a payment, handles personal data). Effort: 7/10.
- Precondition: none for the code; the contract of DCM-BILL-47 is approved.
- Rollback: free until an app adopts the entry.

## Risks
- **Two shops, one form.** Fields of one shop must not become a special case in the package. Both configurations of the prototype run through the same parts.
- **A second payment.** A double click, the back button and a second tab must not create a second order.
- **Lost input.** Returning from Stripe or a refusal must not empty the form.

## Mandatory prototype acceptance criteria
Prototype: `shop-checkout-prototype.html@44b2475`, readable checklist section `#acceptance-checklist`.
Covered screens: cart, order form and page after the payment in all states of the checklist, for both shops, at 375 and 1280 px. Header, product page and the page of Stripe are shown there for orientation only.
Adopted criteria: SHOP-01, SHOP-02, SHOP-03, SHOP-04, SHOP-05, SHOP-06, SHOP-07, SHOP-08, SHOP-09, SHOP-10, SHOP-11, SHOP-12, SHOP-13, SHOP-14, SHOP-15, SHOP-16, SHOP-17, SHOP-18, each with the result stated there.
Names, products, prices, tariffs, order numbers and times of the prototype are examples. Token delta: none — drawn from the themes of the two shops. The message for a changed amount (BILL27-04) and the offer to check again (BILL27-06) are not drawn; they use the message and button of the neighbouring states.

## Required evidence
- UCM-BILL-27-T1 `tests/shopCart.test.jsx` (new): BILL27-02, SHOP-01, SHOP-02, focus and keyboard.
- UCM-BILL-27-T2 `tests/shopCheckout.test.jsx` (new): BILL27-03 to -05, SHOP-04 to SHOP-07, SHOP-13 to SHOP-15, SHOP-18, for both configurations.
- UCM-BILL-27-T3 `tests/shopResult.test.jsx` (new): BILL27-06 and -07, SHOP-08 to SHOP-12, SHOP-16, SHOP-17, the check of the payment address.
- UCM-BILL-27-T4 `tests/shopTranslations.test.js` (new), `tests/packageEntries.test.js`, `tests/themeCompleteness.test.js`: texts complete, no mention of VAT without a rate, entry, theme.
- The preview page gets one scene per state of the checklist and shop; they are compared with the prototype at both widths.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Prototype: `work-orders/assets/shop-checkout-prototype.html`; a state opens with `#shop=gu&w=375&state=form&vat=0&bare=1` (`shop` is `gu` or `gs`)
- Location: `src/shop/`, entry `src/entries/shop.js`, `package.json` (`exports`, `sideEffects`, version)
- Pattern of an entry: `src/entries/offline.js`; check of the entries: `tests/packageEntries.test.js`
- Helpers: `src/billing/format.js`, `src/billing/focus.js`, `src/billing/errors.js`, `src/billing/safeUrl.js`
- Parts to compare for look and structure: `src/billing/BillingCard.jsx`, `src/billing/subscription/CancelDialog.jsx`
- Texts: pattern `src/i18n/billingTranslations.ts`, collected in `src/i18n/uiCoreTranslations.js`
- Theme: `src/theme/createAppTheme.js`; themes of the shops for the preview: `webshop-guenter/frontend/src/theme.js`, `Gustav/frontend/src/themeTokens.js` (read only)
- Preview: `dev/main.jsx`, `dev/entries.jsx`, pattern `dev/billingEntries.jsx` and `dev/billingScenes.js`
- Today's forms, for fields and wording: `webshop-guenter/frontend/src/pages/shop/onepager/CheckoutFlow.jsx`, `Gustav/frontend/src/pages/customer/ProductSelectionPage.jsx` (read only)
- Documents: `README.md`, `CHANGELOG.md`
- Environment: MUI 7, React 19, react-router 7 as peer dependencies; no new dependency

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

WO review: <pending>

## Verification

`tests.py --wo UCM-BILL-27 --select` once after the last fix. Acceptance through `acceptance.py`. Compare the preview scenes with the prototype at 375 and 1280 px, one row per SHOP-01 to SHOP-13 and shop, and record the result here; SHOP-14 to SHOP-18 are covered by the T rows.

## Register + commit

- Register through `wo.py`. Release as a minor version by the normal flow of the core; the publish run executes the full suite. No step in a consumer.

## Gate record

## Completion
