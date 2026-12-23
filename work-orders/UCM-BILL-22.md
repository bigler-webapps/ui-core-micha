# UCM-BILL-22 — «Abo und Token»: missing statements about tokens, the cancellation link and the price table

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: the subscription page says everything about tokens that a person needs before spending or buying them, and matches the approved design where 5.8.0 left it.
- Today (5.8.0): the page does not say that own tokens pay when the shared balance cannot cover a call; tokens can be bought without the note on access while the seat data are missing; the link to cancellation and refunds has no place; two labels are superfluous; the token prices are hard to read on a phone; French mixes two forms of address.
- Expected outcome, with a minor version:
  - **BILL22-01 When own tokens count.** Where projects count by their owner, the own tokens say when they pay. Payer of a subscription with seats: «Zählen, wenn das gemeinsame Guthaben nicht reicht, und in Projekten anderer.» Holder of a seat: «Zählen in deinen eigenen Projekten und wenn das gemeinsame Guthaben nicht reicht.» The sentence stands beside the statement on expiry, which stays, and once per person, also when the own tokens are shown in several parts. Without a shared balance it is missing.
  - **BILL22-02 The note before buying tokens.** While the data about seats load, or after they failed to load, a person who pays with tokens and has neither a running subscription nor a running trial reads on the page and in the purchase: «Token allein geben keinen Zugang. Dafür braucht es die Testphase, ein Abo oder einen Platz.» Buying stays possible. Once the data are there, the present texts apply.
  - **BILL22-03 The link «Widerruf».** `legal.cancellationHref` is a new optional input beside `termsHref` and `privacyHref`, with the same check of the address. The link «Widerruf» stands with the other legal links in «Gut zu wissen» and in the purchase; without the input nothing is shown.
  - **BILL22-04 Superfluous labels.** The word beside «Guthaben» that names the group of the account («User») and the line «Rückerstattung über Stripe/Link» in the panel are gone. The rule on refunds stays in «Gut zu wissen».
  - **BILL22-05 Token prices as a table.** One row per model with input and output per million tokens in columns of their own, then one row per transcription provider with the price of 30 minutes, as in the design; at 375 px without sideways scrolling, and read as a table by a screen reader. A missing part (no models, no transcription) leaves out its rows and its head.
  - **BILL22-06 French.** All French texts of `billingTranslations` address the person with «vous», as every other French text of the package does.
- Existing capabilities: the parts of the page from UCM-BILL-21; the paying rule is documented in `django-core-micha/docs/design/billing.md` (paying source, `pool_fallback`).

## Scope + non-goals
- In scope: the page and its parts, texts in all languages of the package, the preview scenes, tests, `README.md`, `CHANGELOG.md`, the version.
- Replaces / removes: the group label beside «Guthaben»; the refund line in the panel; the text rows of the token prices.
- Deliberately keeps: the group label in the usage view and in the administration; all other texts and states of the page; `TeamManagement`, `ProjectBillingSection` and their behaviour; the parts for teams with an older core.
- Explicit non-goals / do-not-touch: the server; the date of the shared balance for the holder of a seat (8315762b, needs the server first); adoption in `maana`; the remaining nits of UCM-BILL-21.
- Corrects: UCM-BILL-21
- Carried: 2c185059 (UCM-BILL-21), c89c2d7d (UCM-BILL-21)

## Tier · precondition / gate
- Tier: 3 (statements shown before a purchase and about who pays).
- Effort: 3/10.
- Precondition: none.

## Risks
- **A wrong statement about who pays.** The two sentences of BILL22-01 follow the rule of the server; one call has one source and is never split.
- **A note where it does not belong.** With a running subscription or trial the note of BILL22-02 never appears; a person with a seat sees it only until the data are there.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/maana-subscription-prototype.html@d4de2c7`, scenes `konto/abo` and `konto/abomitglied`.
Adopted criteria: MNA-K03, MNA-K06 and MNA-K09, for the parts named above. Visual and UX parity only.
Wording: the sentences of this order replace those of the design where they differ («nicht reicht» instead of «leer ist», because a call larger than the rest is already paid from the own tokens).
Token deltas: none.

## Required evidence
- UCM-BILL-22-T1 `tests/billingPageLayout.test.jsx`, `tests/billingSeats.test.jsx`: BILL22-01 for payer, holder of a seat, subscription for one person and an older core; BILL22-02 while loading, after a failure and once loaded, on the page and in the purchase; BILL22-03 with, without and with an unsafe address; BILL22-04; BILL22-05 with models only, transcription only and both.
- UCM-BILL-22-T2 `tests/billingSubscriptionPage.test.jsx`, `tests/billingSubscriptionStates.test.jsx`, `tests/billingPriceDisplay.test.jsx`, changed only where a part named under "Replaces / removes" is gone.
- UCM-BILL-22-T3 `tests/billingTranslationKeys.test.js`, `tests/billingTranslations.test.js`, `tests/billingInformal.test.js`: the texts, with a new check for BILL22-06.
- V-abo, V-abopreise and V-abomitglied at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Own tokens and the group label: `src/billing/subscription/BalanceSection.jsx:136`-`:153`, `src/billing/subscription/balanceParts.js`
- The note on access: `src/billing/SubscriptionPage.jsx:132`-`:140` (`teamReady`, `hasAccess`, `accessHint`), shown in `src/billing/subscription/OffersSection.jsx:92` and `src/billing/subscription/PurchaseDialog.jsx:102`
- Legal links: `src/billing/subscription/LegalFooter.jsx`, used by `GoodToKnow.jsx` and `PurchaseDialog.jsx`
- Refund line: `src/billing/subscription/SubscriptionCard.jsx:65`; rule that stays: `src/billing/subscription/GoodToKnow.jsx:26`
- Token prices: `src/billing/subscription/TokenPricesSection.jsx`; rows from `src/billing/billingState.js` (`priceCardRows`, `speechPriceRows`)
- Texts: `src/i18n/billingTranslations.ts` (`de`, `de_informal`, `en`, `fr`, `sw`); `Billing.GROUP_USER` is also used by `UsageSection.jsx`, `src/components/UserGroupSelect.jsx` and `src/components/UserListComponent.jsx`
- Documentation of the `legal` input: `README.md:134`
- Preview page: `dev/billingEntries.jsx:444` (entry `billing-subscription`, scenes `?fixture=abo`, `?fixture=abomitglied`)
- Test data: `tests/billingTestKit.jsx`
- Paying rule (read only): `django-core-micha/docs/design/billing.md:186`-`:197`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-22 --repo ui-core-micha`.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently.

## Verification

`tests.py --wo UCM-BILL-22 --select` once after the last fix; acceptance through `acceptance.py` against the preview page on port 5140. Self-started CI test runs wait while more than 5 jobs wait for our runners; no CI run of its own after landing.

Criteria and evidence: K03 V-abo; K06 V-abomitglied; K09 V-abopreise. The V rows are judged manually: the preview page has no seeded stack that the automatic judge accepts.

**Check the wide capture of the design first.** The design chooses its phone or desktop layout once, when it renders, and in UCM-BILL-21 all inspected 1280 px captures of it showed the phone layout. If that happens again, open the design in the browser pane, choose «Desktop» in its bar and compare with that view; say so in the Completion.

## Register + commit

Register through `wo.py`; a push of `src/**` with a higher version publishes to npm. Minor release, normal flow; confirm it on npm and report the version, since the Maana chat waits for `legal.cancellationHref`. No step in `maana`, no promotion.

## Gate record

Gate #1 approved by the operator 2026-12-23 (chat "AUTH-Aufgaben koordinieren", reply "Freigeben" to the question whether to record UCM-BILL-22 as approved and start its implementation session, with publication as a new ucm version on npm; the removals under "Replaces / removes" were named in that message).

## Completion
