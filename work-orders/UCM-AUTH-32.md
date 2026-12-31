# UCM-AUTH-32 — A failed check of the sign-in is not shown as signed out

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: whoever opens a page while the server cannot say who is signed in sees that, with a way to try again, and not the sign-in form.
- Today `AuthProvider` treats every failure of the first question "who is signed in" as nobody signed in. With the request limit used up (429), a server error or no network the apps send a signed-in person to the sign-in page. Seen in Cockpit on 27 December 2026: the account had used up its requests of the day, the session was valid.
- Expected outcome:
  1. **Two kinds of answer.** An answer 401 or 403, whatever its content, means as today: nobody is signed in, the sign-in form appears. Every other failure (no answer, 429, any other status) means: not known. `user` stays `null` in both cases, so no app opens a protected page.
  2. **The message.** In the case "not known" the shared sign-in page shows the message of the prototype in place of the form: its own title and sentence for the used-up limit (429), one common text for all other failures.
  3. **Trying again.** "Nochmals versuchen" asks once per press, never by itself. While it runs both controls are not available and the button says "Wird geprüft". A success leaves the app as a normal start does (person, sign-in methods, and with `bootstrap` also its extensions and first notifications). A 401 or 403 shows the form with the sign-in methods of the server. A renewed failure shows the message that fits it; it is announced, and the focus is on the button again.
  4. **Back to the page.** After a success the person reaches the page they had opened: `?next=` as today, otherwise the page the app handed over in the router state (`from`), otherwise `/`. Only addresses the existing rule for continuations accepts; required additional security keeps its precedence.
  5. **Always a way to the form.** "Anmelden" below the card shows the normal form and it stays, also through the second step. Nobody is locked out by a check that keeps failing.
  6. **What a person is doing is not interrupted.** The message never replaces a form in which somebody has begun to type or sign in, nor the page after a recovery link, a return from Google or Microsoft with a result, a saved password or a deleted account.
  7. **Ends with the next certain state.** A sign-in, a sign-out or a successful `refreshUser` ends "not known". A sign-out still waiting for the server shows the form as today.
  8. **Saved data stays.** As today only a real refusal of the session ends the saved offline data; "not known" ends and reports nothing.
  9. **Apps can read it.** The context of `AuthProvider` carries the new state and the way to try again as additional values, described in the README for apps with a sign-in page of their own.
  10. **The integration check of the apps keeps its result.** `checkKitIntegration` blocks all requests and expects the sign-in form. With the real `AuthProvider` around it (maana, survey_app, webapp-template) it still reports no finding, without a change in the apps.
  11. Four languages like the other sign-in texts: German, English, French, Swahili. The German wording of the prototype is binding.

## Scope + non-goals
- In scope: the start of `AuthProvider`, the shared sign-in page, `checkKitIntegration`, the texts, the preview page, tests, README, `CHANGELOG.md`, version bump (minor).
- Existing capabilities: `isSessionRefusal` and the order of answers (`sessionEpoch`, UCM-AUTH-29), `AuthCard` with `AuthFootAction`, the rule for continuations in `src/utils/continuation.js`. Neither core nor an app has a state "not known".
- Decided by the operator on 29 December 2026: the message and its look as in the prototype.
- Replaces / removes: nothing. Deliberately keeps: the sign-in form and all its messages.
- Carried: none
- Non-goals: the embedded `LoginContent`; public pages, which stay visible as for somebody not signed in; sign-in pages of their own (fundus, Cinevia, the staff page of webshop-guenter); trying again by itself or when the network returns; showing how long a limit lasts; a time limit for requests; the destination after an ordinary sign-in; the request limits of the server; what counts as a refusal for the offline part; any pin change in an app; the open findings 6470e641, 63a03b21 and f4508ac8 of `AuthContext.jsx`, 0e76146c of `LoginContent.jsx` and edea5251 of the texts.

## Tier · precondition / gate
- Tier: 2 (new logic in the frontend). No decision about access changes: the server decides, and without its yes nobody counts as signed in. Effort: 4/10.
- Precondition: the ui-core-micha checkout is free.

## Risks
- Main risk: people who are not signed in see the message instead of the form, in every app at once. Some servers answer 401 or 403 without the usual mark (webshop-guenter and Gustav have an error handler of their own). Outcomes 1 and 5, T1 and T2.
- App tests that let the first question fail with a general error and expect the form turn red at the next pin. Known is only the integration check: outcome 10, T3. The changelog names the change for the others.
- An answer of the new attempt arrives after a sign-in or sign-out. The order of UCM-AUTH-29 holds for it too: T1.
- Rollback: the previous pin.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@dcf6804`, section "Sign-in that could not be checked (UCM-AUTH-32)" of `#account-checklist`. One scene alone: `?capture#auth/<scene>/maana` with `ungeprueft`, `zuviel`, `prueft`.
Covered screens: the card of the shared sign-in page and the line below it in these three states. Header, footer and logo belong to the apps.
Adopted criteria: ACC-S14, ACC-S15, ACC-S16. The way between the scenes is proved by component tests (T2). Colours, typeface and corners come from the theme of the app and are not compared.
Token deltas: none, drawn from the theme.

## Required evidence
- T1 (`tests/AuthContext.test.jsx`, `tests/authBootstrap.test.jsx`, extended): 401 and 403 with and without the usual mark are "signed out"; no answer, 429, 404, 500 and 503 are "not known", with `user` `null`, `loading` ended and no end of the saved data reported; trying again with each result of outcome 3, also with `bootstrap`; outcome 7; an answer of the new attempt that arrives after a sign-in or sign-out changes nothing.
- T2 (new file `tests/loginUnchecked.test.jsx`): the sign-in page with the real `AuthProvider`: both texts; one press, one attempt; both controls not available meanwhile; success leads to `?next=`, to the page of the router state and to `/`, a foreign address is not followed; 401 leads to the form; a renewed failure is announced and has the focus; "Anmelden" and the form that stays; every case of outcome 6 on its own.
- T3 (`tests/checkKitIntegration.test.jsx`, extended): with the real `AuthProvider` in the wrapper no finding; the test fails when the check is left as it is today.
- T4: existing tests of the sign-in pages, texts, exports, push and offline part stay green (files in the protocol).
- V: ACC-S14 to ACC-S16 at 375 and 1280 px on the preview entry `account-signin` with `?fixture=ungeprueft`, `zuviel` and `prueft`, in German.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Start and its failures:** `src/auth/AuthContext.jsx:118-223` (`initSeparateAuth`, `initAuth`, fallback of `bootstrap`); order of answers `sessionEpoch`, `:66-70`; `login`, `refreshUser`, `logout` `:288-367`; context values `:369-383`.
- **Question itself:** `fetchCurrentUser`, `fetchBootstrap`, `fetchAuthMethods` in `src/auth/authApi.jsx:17-35`; pending sign-out `src/auth/pendingSignOut.js`.
- **Refusal for the offline part:** `isSessionRefusal` in `src/offline/data/sessionHook.js:183`; narrower than outcome 1.
- **Sign-in page:** `LoginFlow` with `pageMode` in `src/components/LoginContent.jsx` (redirect of a signed-in person `:191-208`, view `:388-461`); frame, foot line `src/layout/AuthCard.jsx`.
- **Destination:** `resolveContinuationTarget`, `sanitizeContinuation` in `src/utils/continuation.js`. Apps hand over the router location, for example `cockpit/frontend/src/components/RequireAuth.jsx`; hram and jg-ferien use `?next=`.
- **Wrapped context:** `Gustav/frontend/src/components/LoginRoute.jsx` spreads the context values; the preview and older tests give a context without the new values.
- **Integration check:** `src/testing/checkKitIntegration.js` (`transportFailure`, `errorTextFindings`).
- **Texts:** `src/i18n/authTranslations.ts` (de, en, fr, sw; `MyAccount.RETRY` holds "Nochmals versuchen"), checked by `tests/authTranslations.test.js` and `tests/authFormOfAddress.test.js`.
- **Preview:** `dev/signInEntry.jsx` (`SCENES`, fixed context value), `dev/signInMock.js`.
- **Documents:** `README.md`, `CHANGELOG.md`, `package.json`.
- **Environment:** jsdom tests with held-back answers as in `tests/AuthContext.test.jsx:62-99`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 2 with frontend and new logic: requirements, engineering, tests and `ui_review`, one round.

## Verification

Acceptance protocol `work-orders/UCM-AUTH-32.acceptance.json`. The V rows run against the preview page (`dev/`, port 5140); this mode has no seeded stack, so they are judged by hand with application and prototype side by side and imported. Record the run in which the new T3 test fails with the check as it is today.

## Register + commit

Row UCM-AUTH-32. The push to `main` publishes the next free minor version (5.25.0 when this was written). Name the published version in the completion report. The apps take it with their next regular pin update.

## Gate record

Gate #1 approved by the operator 2026-12-29 (chat answer "Ja, freigeben" in the Cockpit Expertenchat to the question whether UCM-AUTH-32 is released and the handover text printed). The approval covers publishing the next free minor version, as named before the question. The look was approved the same day ("Passt so").

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-32-T1 | T | pass | 2026-12-31 22:27 | .claude/scratch/acceptance-UCM-AUTH-32 @cfdafd0+0615eb78; scope frontend, 2 tests, batched x4; shared batch wall 8.11s; reported test time 22.54s; files/classes: tests/AuthContext.test.jsx 4.19s, tests/LoginContent.continuation.test.jsx 0.96s, tests/authBootstrap.test.jsx 0.56s, tests/authCard.test.jsx 0.17s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.48s, tests/authPagesSignIn.test.jsx 1.23s, tests/authTranslations.test.js 0.01s, tests/checkKitIntegration.test.jsx 0.88s, tests/i18nGermanVariant.test.js 0.11s, tests/loginPageErrorResolution.test.jsx 0.28s, tests/loginUnchecked.test.jsx 1.90s, tests/notificationsBootstrap.test.jsx 0.08s, tests/offlineStore.test.js 3.10s, tests/packageEntries.test.js 7.32s, tests/pushSignIn.test.jsx 0.60s, tests/pushSignOut.test.jsx 0.68s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-32-T2 | T | pass | 2026-12-31 22:27 | .claude/scratch/acceptance-UCM-AUTH-32 @cfdafd0+0615eb78; scope frontend, 1 tests, batched x4; shared batch wall 8.11s; reported test time 22.54s; files/classes: tests/AuthContext.test.jsx 4.19s, tests/LoginContent.continuation.test.jsx 0.96s, tests/authBootstrap.test.jsx 0.56s, tests/authCard.test.jsx 0.17s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.48s, tests/authPagesSignIn.test.jsx 1.23s, tests/authTranslations.test.js 0.01s, tests/checkKitIntegration.test.jsx 0.88s, tests/i18nGermanVariant.test.js 0.11s, tests/loginPageErrorResolution.test.jsx 0.28s, tests/loginUnchecked.test.jsx 1.90s, tests/notificationsBootstrap.test.jsx 0.08s, tests/offlineStore.test.js 3.10s, tests/packageEntries.test.js 7.32s, tests/pushSignIn.test.jsx 0.60s, tests/pushSignOut.test.jsx 0.68s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-32-T3 | T | pass | 2026-12-31 22:27 | .claude/scratch/acceptance-UCM-AUTH-32 @cfdafd0+0615eb78; scope frontend, 1 tests, batched x4; shared batch wall 8.11s; reported test time 22.54s; files/classes: tests/AuthContext.test.jsx 4.19s, tests/LoginContent.continuation.test.jsx 0.96s, tests/authBootstrap.test.jsx 0.56s, tests/authCard.test.jsx 0.17s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.48s, tests/authPagesSignIn.test.jsx 1.23s, tests/authTranslations.test.js 0.01s, tests/checkKitIntegration.test.jsx 0.88s, tests/i18nGermanVariant.test.js 0.11s, tests/loginPageErrorResolution.test.jsx 0.28s, tests/loginUnchecked.test.jsx 1.90s, tests/notificationsBootstrap.test.jsx 0.08s, tests/offlineStore.test.js 3.10s, tests/packageEntries.test.js 7.32s, tests/pushSignIn.test.jsx 0.60s, tests/pushSignOut.test.jsx 0.68s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-32-T4 | T | pass | 2026-12-31 22:27 | .claude/scratch/acceptance-UCM-AUTH-32 @cfdafd0+0615eb78; scope frontend, 13 tests, batched x4; shared batch wall 8.11s; reported test time 22.54s; files/classes: tests/AuthContext.test.jsx 4.19s, tests/LoginContent.continuation.test.jsx 0.96s, tests/authBootstrap.test.jsx 0.56s, tests/authCard.test.jsx 0.17s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.48s, tests/authPagesSignIn.test.jsx 1.23s, tests/authTranslations.test.js 0.01s, tests/checkKitIntegration.test.jsx 0.88s, tests/i18nGermanVariant.test.js 0.11s, tests/loginPageErrorResolution.test.jsx 0.28s, tests/loginUnchecked.test.jsx 1.90s, tests/notificationsBootstrap.test.jsx 0.08s, tests/offlineStore.test.js 3.10s, tests/packageEntries.test.js 7.32s, tests/pushSignIn.test.jsx 0.60s, tests/pushSignOut.test.jsx 0.68s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| ACC-S14 | V | pass | 2026-12-31 22:28 | .claude/scratch/acceptance-UCM-AUTH-32 | Both widths: title, sentence, one filled "Nochmals versuchen", "Nicht angemeldet? Anmelden" below, no field and no provider button; the 1280 px card frame is the existing shared frame, not in the prototype capture (judge: reader on Haiku, confirmed by the Orchestrator). |
| ACC-S15 | V | pass | 2026-12-31 22:28 | .claude/scratch/acceptance-UCM-AUTH-32 | Both widths: "Zu viele Anfragen", full sentence, one filled "Nochmals versuchen", "Anmelden" below, no field; same frame difference at 1280 px (judge: reader on Haiku, confirmed by the Orchestrator). |
| ACC-S16 | V | pass | 2026-12-31 22:28 | .claude/scratch/acceptance-UCM-AUTH-32 | Both widths: "Gerade nicht erreichbar", greyed "Wird geprüft" with progress sign, greyed "Anmelden", no field; same frame difference at 1280 px (judge: reader on Haiku, confirmed by the Orchestrator). |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 20 green 20 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-32/frontend.json)
- Acceptance: 7 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-32.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 10 raised · 5 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-32-r1/collected.json)
- Findings not accepted: 603accd3 none-for-rejected incorrect; 60a365b4 none-for-rejected out_of_scope; 417cc9f9 none-for-rejected out_of_scope; 7d8f38c7 none-for-rejected by_design; 3cdf834d none-for-rejected incorrect [Judgement: 603accd3 run evidence is recorded by the Orchestrator, it is no code change; 60a365b4 and 417cc9f9 are behaviour from before this order, carried; 7d8f38c7 an existing file may grow to about 800 lines; 3cdf834d the lens could not load the pinned prototype, the V rows cover the look]
- Carried: opened 016bfe56, 02ad352e, 3bf61ba6; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: accurate
- Lessons learned: MUI `sx` reads `width: 1` as 100 %, so a visually hidden element needs '1px'; unit tests and the review missed it, acceptance captures larger than the viewport showed it. A worker brief must take the form of address from the repository (German is "du" in every variant); "Sie" in the brief led the worker to weaken tests/authFormOfAddress.test.js. New rows of carried.md go above `## Resolved`.
<!-- closeout:end -->

Notes of the Orchestrator
- Implementer and fixer: claude/sonnet, level medium. The implementer had no shell and ran no tests; the hook canary of the writer was not run, so its hook coverage is unverified.
- Before the review: the two German texts were put into the informal wording and the weakened form-of-address test was restored to its original.
- After the review, checked by the Orchestrator: five tests for the accepted findings (no product change); the announcement element of `SessionUnchecked` was 100 % wide and high (`width: 1` in `sx`), found in the acceptance captures, set to '1px' with one test and checked in the preview at 375 px. No second review (no blocker, 5 accepted defects).
- T3 against the check as it was (the line that answers the current-user question removed): tests/checkKitIntegration.test.jsx 10 tests, 1 failure, "passes with the real AuthProvider, whose question who is signed in gets an answer"; with the line 10 of 10 pass.
- Look: judged by the reader agent (Haiku) and by the Orchestrator. At 1280 px the app draws the card frame that every shared sign-in page has; the prototype capture shows none.
