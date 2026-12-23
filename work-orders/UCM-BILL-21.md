# UCM-BILL-21 — «Abo und Token»: the page of the approved design, with seats instead of teams

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person sees at a glance which subscription they have, who has a seat in it and what tokens cost, without having to understand teams. The operator accepted the design in the Maana chat on 2026-12-23.
- Today: one long column in which every state looks alike; seats are managed on a page of their own for a "team", and every project has to be connected by hand.
- Expected outcome, with a minor version:
  - **BILL21-01 The page.** In the order of the design: one panel on top with the subscription and its main action on one side and what is left on the other; below it «Personen im Abo», the subscriptions to choose, buying tokens, the other subscription, token prices and «Gut zu wissen». Persons, subscriptions and packages are cards side by side, below each other on a phone. The currency stands once in the head of the page. An app can pass where «back» leads to.
  - **BILL21-02 Persons with a seat,** when the server says that projects count by their owner (DCM-BILL-43): the payer sees all seats with the open invitations counted in, takes a seat back after a question, and gives one through «Platz vergeben» to a person of the own projects. A member of a project has the seat at once; a person whose project invitation is still open is invited to it. The button is a card that names the free seats; its accessible name is exactly «Platz vergeben», the free seats are its description (MAANA-APP-52 finds it by that name). Without a free seat it is missing. When a person cannot take a seat the page says only that.
  - **BILL21-03 The holder of a seat** sees who pays, that the shared balance counts in the projects of that person and the own tokens in the own projects, and gives the seat back after a question. A list of projects does not appear.
  - **BILL21-07 What is left.** A number, and a bar where the served data name the whole: for the own monthly tokens and the trial the granted amount, for the shared balance the monthly tokens of the plan in the catalogue. The bar and «von N» are left out when the plan is no longer in the catalogue or the balance is larger than the whole (two periods overlap for up to two days at a renewal). Used-up monthly tokens show 0, although the server no longer lists their grant. Only tokens without an end are said not to expire; every other part names its date.
  - **BILL21-08 «Mindestens N Stunden Transkription»** stands at each subscription and package: its tokens divided by the highest served price per minute of all transcription providers, rounded down to half hours. Without a transcription price, or below half an hour, the line is left out.
  - **BILL21-04 Without that answer of the server** the page keeps the parts for teams: name, projects and leaving for a member, and «Team verwalten» for the payer.
  - **BILL21-05 Buying tokens stays possible for everybody who pays with tokens,** also without a subscription, in the trial, after the end and with a seat (decision of the operator, 2026-12-23). Tokens alone give no access: without a running trial, subscription or seat the page and the purchase say so before the payment. After the end of a subscription the page says that the balance rests until there is a subscription again, after an ended trial until there is a subscription.
  - **BILL21-06 Other subscription.** The other plan is named with the reason why it cannot be chosen yet. Without a subscription the two offers stand side by side, alone and with others, each with price, tokens, persons and hours. Before the payment stand price, tokens, seats, notice period, tax and seller; a running or failed confirmation of a payment shows on the page with another try.
- Existing capabilities: all states, calls and texts of the present `SubscriptionPage` and its parts; giving and taking back seats in `TeamManagement`; the side panel, the question before an action and the list rows of the account pages (UCM-AUTH-21, UCM-AUTH-22); `CheckoutStatus`.

## Scope + non-goals
- In scope: the page and its parts, the calls for the persons and for giving a seat, texts in de, en and fr with du and tu, the scenes in the preview page, tests, `README.md`, `CHANGELOG.md`, the version.
- Replaces / removes, on this page only:
  - the card «Angebote» that mixes subscriptions and packages, the list of features inside an offer, the footer with the legal links (they move to «Gut zu wissen» and into the purchase)
  - where projects count by owner: the word team except in the name of an offer, the name of the team, the button «Team verwalten», the list of projects of a member
  - the offer of an own subscription for a single person while somebody holds a seat; the page says that the seat has to be given back first
- Deliberately keeps (not drawn): an open seat invitation with accepting and declining, worded as a seat in the subscription of a person; an ended subscription that was refunded; an empty balance with the date of the next credit; a reached monthly limit; an app without offers; loading, reload and error states; the paid price of the purchase instead of the present price of the catalogue; focus after an action.
- Explicit non-goals / do-not-touch: the exports `TeamManagement`, `ProjectBillingSection` and `useProjectSource` and their behaviour; the server; several plans of the same kind (UCM-BILL-19); adoption in `maana` (MAANA-APP-52); the overview page of Maana (`uebersicht/abobeendet`).
- Left open on purpose: 234f33a7 (UCM-BILL-15), which also covers receipts and `TeamManagement`; the new page itself has touch targets of the usual size.
- Carried: d42c18f8 (UCM-BILL-15), a4618314 (UCM-BILL-16), 1939b6cf (UCM-BILL-16), cf74341c (UCM-BILL-18)

## Tier · precondition / gate
- Tier: 3 (prices and terms shown before a purchase; giving paid access).
- Effort: 7/10.
- Precondition: DCM-BILL-43 is published; its documentation holds the final names of routes, fields and codes.

## Risks
- **A wrong statement before a purchase.** Price, currency, tax, seller and notice period come from the served data and the app, never from the example values of the design.
- **A promise that does not hold.** The hours are calculated from the served prices at the moment of display, never written into a text or a setting; the most expensive provider counts.
- **A person without a name or address** still has to be told apart in the list and in the question before the seat is taken back.
- **A seat given twice or to nobody.** The page shows what the server returned; a double click gives one seat; when the last seat went meanwhile, the page says so and reloads.
- **An app with an older core** gets no answer about owners and must see the parts for teams without an error.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/maana-subscription-prototype.html@d4de2c7`, an unchanged copy of Maana's `app-prototype-redesign.html` at maana a594603. Scenes open by address, `?capture#konto/<scene>`.
Covered screens: `konto/abo`, `/abovoll`, `/aboplatz`, `/aboeinzel`, `/abokuendigen`, `/abogekuendigt`, `/abobeendet`, `/abotestende`, `/abomitglied`, `/aboneu`, `/abotest`, `/abowahl`, `/kaufen`, `/zahlung`, `/zahlungfehler`, `/nutzung`.
Adopted criteria: MNA-K03, MNA-K04, MNA-K05 (its part on this page), MNA-K06, MNA-K07, MNA-K08, MNA-K09, MNA-K10, MNA-K11. The header, the navigation and the rest of the design are context. Visual and UX parity only: it changes no permission and no data contract; names, prices and dates in it are examples.
Token deltas: none; colours come from the theme of the app.

## Required evidence
- UCM-BILL-21-T1 `tests/billingSeats.test.jsx` (new): BILL21-02 and BILL21-03 with a free seat, no free seat, the last seat gone meanwhile, a person who cannot take one, an open project invitation, taking back, giving back, a double click, a failure; no word team; BILL21-04 with the answer of an older core.
- UCM-BILL-21-T2 `tests/billingPageLayout.test.jsx` (new): BILL21-01, BILL21-05 and BILL21-06 for every scene above, in all three currencies; BILL21-07 with used-up monthly tokens, a plan missing in the catalogue, a balance above the whole and own tokens with and without an end; BILL21-08 with several providers, without a price and below half an hour; the legal links and the seller; token prices per model and per transcription provider.
- UCM-BILL-21-T3 the tests of the present states stay green, changed only where a part named under "Replaces / removes" is gone: `tests/billingSubscriptionPage.test.jsx`, `tests/billingSubscriptionStates.test.jsx`, `tests/billingPriceDisplay.test.jsx`, `tests/billingCheckoutStatus.test.jsx`, `tests/billingAccountSwitch.test.jsx`, `tests/billingPurchaseDialogUnmount.test.jsx`.
- UCM-BILL-21-T4 without a changed assertion: `tests/billingTeamManagement.test.jsx`, `tests/billingTeamMember.test.jsx`, `tests/billingPayingSource.test.jsx`, `tests/billingPublicExports.test.js`; the texts: `tests/billingTranslationKeys.test.js`, `tests/billingTranslations.test.js`, `tests/billingInformal.test.js`.
- V rows for MNA-K03 to MNA-K11 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- The page: `src/billing/SubscriptionPage.jsx`; its parts `src/billing/subscription/` (`SubscriptionCard`, `BalanceSection`, `TrialSection`, `OffersSection`, `PurchaseDialog`, `CancelDialog`, `TokenPricesSection`, `LegalFooter`, `UsageSection`), `src/billing/{InvitationSection,TeamSection,CheckoutStatus,BillingCard}.jsx`
- Reading the served state: `src/billing/billingState.js`; words of the API `src/billing/wire.js`; calls `src/billing/api.js`; loading `src/billing/useBilling.js`, `useTeam.js`; refusals `src/billing/errors.js`
- Prices of transcription and grants: `src/billing/billingState.js` (`speechPriceRows`, `expiringOf`, `offersOf`); the amounts served by `me/` and `team/` in `django-core-micha/docs/design/billing.md` ("Access and tokens", "Renewal grace")
- Seats today: `src/billing/TeamManagement.jsx`, `src/billing/teamHints.js` (`occupiedSeats`, `isFull`)
- Contract of the server (read only): `django-core-micha/docs/design/billing.md` ("Purchased teams"), `django-core-micha/work-orders/DCM-BILL-43.md` (BILL43-04, BILL43-05)
- Side panel, question and rows of the account pages: `src/account/`, `src/people/`; style `src/theme/kitSxRegistry.js`
- Texts: `src/i18n/billingTranslations.ts`; exports `src/index.js:82`-`:86`
- Preview page: `dev/billingEntries.jsx` (synthetic world, entry `billing-subscription`), `dev/main.jsx:33`; the scenes open with `?fixture=<scene of the prototype>` and show its persons, amounts and dates
- User of the page (read only): `maana/frontend/src/billing/SubscriptionTab.jsx`
- Test data: `tests/billingTestKit.jsx`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`; fallback follows its "Implementation fallback" section. Dispatch only through `run-worker.py --wo UCM-BILL-21 --repo ui-core-micha`. Check on PyPI that the version with DCM-BILL-43 is out before the start.

Launch evidence: <fill per the shared adapter>.

## Review routing

Tier 3: general lenses, `ui_review` and `sec_review`, concurrently.

## Verification

`tests.py --wo UCM-BILL-21 --select` once after the last fix; acceptance through `acceptance.py` against the preview page on port 5140. Self-started CI test runs wait while more than 5 jobs wait for our runners; no CI run of its own after landing.

Criteria and evidence: K03 V-abo, V-abopreise, V-aboeinzel; K04 V-abokuendigen, V-abogekuendigt; K05 V-abobeendet; K06 V-abomitglied; K07 V-aboneu, V-abowahl; K08 V-kaufen, V-zahlung; K09 V-abopreise; K10 V-nutzung; K11 V-abo, V-aboplatz; the other scenes through T2. The V rows are judged manually: the preview page has no seeded stack that the automatic judge accepts.

## Register + commit

Register through `wo.py`; a push of `src/**` with a higher version publishes to npm. Minor release, normal flow; confirm it on npm and report the version, since MAANA-APP-52 waits for it. No step in `maana`, no promotion.

## Gate record

Gate #1 approved by the operator 2026-12-23 (chat "AUTH-Aufgaben koordinieren": "Freigeben", in answer to the question about UCM-BILL-21 with its start after the new dcm version and its release on npm; the removals under "Replaces / removes" were named in that question).

## Completion

- Released as 5.8.0 (with UCM-CHAT-27). Implementer: native writer (Sonnet) for the implementation and one fix pass; every other write route was closed (codex quota hold, claude_subscription weekly limit, claude_api above pace, gemini and google_claude read-only).
- Checks: all 413 billing tests pass and `tsc` is clean on the final tree; gate green (213 green, 1 flaky-known `tests/packageTreeShaking.test.js`, UCM-TEST-3). One full run before review: 2196 passed, 2 failed (a page-order test, fixed; the known flaky one).
- Review: every lens native/sonnet, same model family as the author. Round 1 found no blocker; its accepted findings were fixed. The closing round found no blocker; fixed after it with self-check: a host `onChanged` that throws or rejects no longer stops the reload and reaches the invitation notice (`SubscriptionPage.jsx`), plus five test additions. The other accepted findings are rows in `work-orders/carried.md`.
- Acceptance: T1-T4 and 13 V rows pass (V judged by reading the captures; the preview page has no seeded stack). The captures predate the `onChanged` fix, which renders nothing differently.
- d42c18f8: the reason of a disabled "Abonnieren" is linked to its button by `aria-describedby`; the running-subscription case is now plain text under "Anderes Abo".
- a4618314: a rejecting or throwing `onChanged` after accept or decline shows a notice, in the section and on the page.
- 1939b6cf: the cancel dialog waits at most 10 seconds for the reload, then the page says that the display is still being updated.
- cf74341c: the visible usage figures are hidden from screen readers; the meter carries them as its name.
- Interpretations: the server field is the top-level `projects_by_owner`; button texts stay "Abonnieren" and "Kaufen"; token prices are rows, not a table; the notice period and the bought-token sentence are kit texts (`legal.notice` replaces the former); the kit's "tokens alone give no access" is app-neutral where criteria say coding; a core that serves grants without origin gets one balance figure without bar.
- Not reviewed by a person: the wording in de, en, fr and sw.
- Part B: accurate
- Lesson: a brief for the native writer must be given inline or lie inside its assigned root; it cannot read the scratchpad.

<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-BILL-21-T1 | T | pass | 2026-12-23 16:53 | .claude/scratch/acceptance-UCM-BILL-21 @ccd9588+b9e244ec; scope frontend, 1 tests, batched x4; shared batch wall 15.83s; reported test time 21.69s; files/classes: tests/billingAccountSwitch.test.jsx 0.25s, tests/billingCheckoutStatus.test.jsx 0.40s, tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 5.84s, tests/billingPayingSource.test.jsx 1.02s, tests/billingPriceDisplay.test.jsx 1.22s, tests/billingPublicExports.test.js 0.00s, tests/billingPurchaseDialogUnmount.test.jsx 0.25s, tests/billingSeats.test.jsx 3.07s, tests/billingSubscriptionPage.test.jsx 3.79s, tests/billingSubscriptionStates.test.jsx 2.35s, tests/billingTeamManagement.test.jsx 2.46s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.03s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-21-T2 | T | pass | 2026-12-23 16:53 | .claude/scratch/acceptance-UCM-BILL-21 @ccd9588+b9e244ec; scope frontend, 1 tests, batched x4; shared batch wall 15.83s; reported test time 21.69s; files/classes: tests/billingAccountSwitch.test.jsx 0.25s, tests/billingCheckoutStatus.test.jsx 0.40s, tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 5.84s, tests/billingPayingSource.test.jsx 1.02s, tests/billingPriceDisplay.test.jsx 1.22s, tests/billingPublicExports.test.js 0.00s, tests/billingPurchaseDialogUnmount.test.jsx 0.25s, tests/billingSeats.test.jsx 3.07s, tests/billingSubscriptionPage.test.jsx 3.79s, tests/billingSubscriptionStates.test.jsx 2.35s, tests/billingTeamManagement.test.jsx 2.46s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.03s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-21-T3 | T | pass | 2026-12-23 16:53 | .claude/scratch/acceptance-UCM-BILL-21 @ccd9588+b9e244ec; scope frontend, 6 tests, batched x4; shared batch wall 15.83s; reported test time 21.69s; files/classes: tests/billingAccountSwitch.test.jsx 0.25s, tests/billingCheckoutStatus.test.jsx 0.40s, tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 5.84s, tests/billingPayingSource.test.jsx 1.02s, tests/billingPriceDisplay.test.jsx 1.22s, tests/billingPublicExports.test.js 0.00s, tests/billingPurchaseDialogUnmount.test.jsx 0.25s, tests/billingSeats.test.jsx 3.07s, tests/billingSubscriptionPage.test.jsx 3.79s, tests/billingSubscriptionStates.test.jsx 2.35s, tests/billingTeamManagement.test.jsx 2.46s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.03s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-BILL-21-T4 | T | pass | 2026-12-23 16:53 | .claude/scratch/acceptance-UCM-BILL-21 @ccd9588+b9e244ec; scope frontend, 7 tests, batched x4; shared batch wall 15.83s; reported test time 21.69s; files/classes: tests/billingAccountSwitch.test.jsx 0.25s, tests/billingCheckoutStatus.test.jsx 0.40s, tests/billingInformal.test.js 0.04s, tests/billingPageLayout.test.jsx 5.84s, tests/billingPayingSource.test.jsx 1.02s, tests/billingPriceDisplay.test.jsx 1.22s, tests/billingPublicExports.test.js 0.00s, tests/billingPurchaseDialogUnmount.test.jsx 0.25s, tests/billingSeats.test.jsx 3.07s, tests/billingSubscriptionPage.test.jsx 3.79s, tests/billingSubscriptionStates.test.jsx 2.35s, tests/billingTeamManagement.test.jsx 2.46s, tests/billingTeamMember.test.jsx 0.93s, tests/billingTranslationKeys.test.js 0.03s, tests/billingTranslations.test.js 0.03s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| V-abo | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: panel with price, renewal date and cancel; shared balance as number and bar with next credit, own tokens below; seats 3 of 5 with 1 open invitation, one card per person, remove controls, Platz vergeben with 2 free |
| V-abopreise | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: packages with price, hours and Kaufen; other plan with its reason; token prices per model and per transcription provider; Gut zu wissen |
| V-aboplatz | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: persons of the own projects without a seat, a control for each, note that new persons are invited in a project |
| V-aboeinzel | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: panel with price, renewal and cancel; monthly tokens with bar and next credit, bought tokens below; no persons section; team plan with its reason |
| V-abokuendigen | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: one question with end date and consequences, cancel or go back |
| V-abogekuendigt | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: marked as cancelled with end date, the consequence after it and Kuendigung zuruecknehmen |
| V-abobeendet | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: end date, projects read-only with export, balance rests, subscriptions and tokens offered with the note that tokens alone give no access; the kit text is app-neutral where the criterion says coding |
| V-abomitglied | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: payer named, where shared and own tokens count, give the seat back, both balances, no project list |
| V-aboneu | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: trial first with size and free, then both plans with price, tokens, persons and hours; token note that tokens alone give no access, app-neutral where the criterion says coding |
| V-abowahl | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: side panel or dialog with price per month, monthly tokens, notice term, payment currency, VAT and seller above the button to the payment |
| V-kaufen | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: package name, price, credit to own tokens, VAT and seller above the button to the payment |
| V-zahlung | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: notice that the payment is being confirmed above the page, with a retry action |
| V-nutzung | V | pass | 2026-12-23 16:55 | .claude/scratch/acceptance-UCM-BILL-21 | 375 and 1280: title Nutzung, month usage bar with amounts and next month, no plans or prices |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: GREEN listed 214 green 213 red 0 flaky-known 1 (source: .claude/scratch/test-gate/ui-core-micha/UCM-BILL-21/frontend.json)
- Acceptance: 17 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-BILL-21.md, acceptance block)
- Review: native/sonnet · lenses: requirements, engineering, tests, sec_review, ui_review · 67 raised · 59 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-BILL-21-r1/collected.json, .claude/scratch/review-UCM-BILL-21-r2/collected.json)
- Findings not accepted: 34d82490 none-for-rejected by_design; 09e59754 none-for-rejected other; 8d596679 none-for-rejected incorrect; 8bb8ff9b none-for-rejected by_design; c05eebe8 none-for-rejected by_design; 4f36fa88 none-for-rejected out_of_scope; 9d51c0cc none-for-rejected incorrect; 3c6753f3 none-for-rejected by_design [Judgement: add per-finding reason text]
- Carried: opened 8315762b, 2c185059, c89c2d7d, cad0250c, 82808840, 41b63119, c7bf0a0d, c5b93be3, 8a99fe97, 50291471, 0a9e0f75, 3d2330c5, 96ee5ccc, 93734086, 1fae1adc, cd77c570, cae9763b, fa1fb2d4, e0cc149a, 82c9ea3a, a182b790, 8a3e180e, 93170fe1; resolved d42c18f8, a4618314, 1939b6cf, cf74341c (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: native/sonnet
- Part B: accurate | errors: ...
- Lessons learned: JUDGEMENT: add lessons learned
<!-- closeout:end -->