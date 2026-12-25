# UCM-AUTH-20 — New look and wording of the shared sign-in pages, opening an account with Google

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: signing in, registering and resetting a password look like one calm, finished page in every app, say what to do in few words, and tell people why something did not work.
- Expected outcome, with a minor version; an app gets the pages by moving its pin and changes nothing else:
  - **One frame for all pages:** a white card in the middle with the logo of the app, a title, at most one sentence and one filled button. An app supplies its logo once for all of them; without one the title stands alone. The parts that an app embeds in its own page (`LoginContent`, `SignUpContent`, `SignupConfirmContent`, `ProfileStepContent`) keep their inputs and get the same fields, buttons and messages without the card.
  - **Sign in:** address, password with «Passwort vergessen?» and a way to show it, «Anmelden», and directly under it Google, Microsoft and Passkey as far as the app offers them, with the names «Mit Google anmelden» and so on for screen readers. Without a second heading. Under the card what people without an account can do, according to the registration rules of the app.
  - **Second step, help by the support, forgotten password, new password, expired link, invitation, registration, confirmation** as in the prototype. An expired link offers a new one on the same page. After setting a password the person is on the sign-in page with a message that it is saved, and the address filled in where it is known.
  - **Opening with Google** where registration is open: a button on the registration page, and a page that names the address and asks before anything is created. After it the person goes on as after any first sign-in of the app.
  - **Registering, by the rules of the app,** without a choice between ways:
    - Registration link or its QR code (the same address): a page that welcomes to the app and asks for the address only; no Google, no code.
    - Expired, used up, invalid or switched off: the page says that the link is no longer valid and who gives a new one, after «Weiter» as well as after the link in the mail. Where registration is open it leads on without the link.
    - Address endings, where registration is not open: the page names the endings before anything is typed (more than three: «eine Adresse deiner Organisation»). Another ending gives a message of its own, the address stays in the field.
    - Access code: a text button next to open registration or address endings, a field where it is the only way.
    - None of these: one sentence that an invitation, a link or a QR code is needed.
  - **A first password** in «Mein Konto» for an account opened with Google: the row says that there is none and lets the person set one.
  - **Reasons:** the four codes of DCM-AUTH-18 have a text of their own; every other failure keeps the general one.
  - **Form of address:** the German texts say du and the French ones tu, everywhere in the sign-in and account texts of the package, also in the old account page.
- Existing capabilities: the login controller with password, passkey, second factor and recovery; the registration by mode; Turnstile; `DESIGN.md` tokens and `createAppTheme`; the codes, the confirmation and the flag about the password of DCM-AUTH-18; the page «Mein Konto» of UCM-AUTH-21.

## Scope + non-goals
- In scope: the shared pages and embeddable parts listed above, the providers' buttons, the texts, a place for the logo, entries in the preview page of the package, tests, `CHANGELOG.md`, version bump.
- Decided by the operator: the calm card (variant A); no heading «Oder anmelden mit»; du in all apps; opening with Google.
- Replaces / removes: the present layout of these pages with subtitle, divider and provider heading; «Sie» and «vous» in the sign-in and account texts.
- Deliberately keeps (not drawn): signing in through a link of the support, the notices for a missing second factor and a sign-in with a recovery code, Turnstile, the steps after a registration, the return to the page somebody came from, loading and error states, texts for browsers without passkeys.
- Explicit non-goals / do-not-touch: the account page and what belongs to it (UCM-AUTH-21 to 23) beyond the first password; header, footer and language picker of the apps; Google or Microsoft with an access code, QR code or registration link; opening an account with Microsoft; texts outside sign-in and account.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (new logic and a redesign behind a minor release; who gets in is decided by the server in DCM-AUTH-18).
- Effort: 7/10.
- Precondition: DCM-AUTH-18 published, UCM-AUTH-21 landed. With an older server the pages work, without opening an account with Google.

## Risks
- **Twelve apps get new pages by moving a pin.** Routes, exports, inputs and callbacks stay. An app that shows its own login page around the shared one (Maana, survey apps, the JG) must not end up with two cards or two titles.
- **Password managers and keyboards:** fields keep their names, types and `autocomplete`; Enter submits; the order of the focus follows the order on the page.
- **Neutral answers stay neutral.** The page after «Link senden» says the same with and without an account.
- **A started registration with Google** lives in the session of the server. A page opened again, or late, must lead back to the sign-in with a message instead of an empty page.
- **Texts with du in an app whose own texts say Sie** (HRAM) read mixed until that app follows. Accepted by the operator.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@5b87693`, section `#account-checklist`. Scenes open by address, `?capture#auth/<scene>/<app>`.
Covered screens: all scenes of the area `auth`, and `konto/ohnepw`.
Adopted criteria: ACC-S01 to ACC-S13 and ACC-K08. The shell of the apps in the prototype is context. Visual and UX parity only: it changes no permission and no data contract.
Token deltas: none; colours come from the theme of the app.

## Required evidence
- T1 `tests/authPagesSignIn.test.jsx`: which buttons appear for which offer of the server, their accessible names, the foot line for the registration rules, messages for the four codes and for an unknown one, address kept after a wrong password, second step with its other ways.
- T2 `tests/authPagesRegister.test.jsx`: button for Google only with open registration, nothing sent before «Konto eröffnen», a session that has ended; the page for each registration rule and for their combinations; a registration link that is good, expired, used up only at the confirmation, invalid or switched off; one, three and four address endings, another ending; the data sent per way as today.
- T3 `tests/authPagesPassword.test.jsx`: request, neutral answer, expired link with a new one on the same page, conditions of the password, message on the sign-in page.
- T4 `tests/authFormOfAddress.test.js`: no «Sie», «Ihr», «vous», «votre» as form of address in the sign-in, account and user-menu texts; every new key in de, en and fr.
- T5 existing tests of the login, registration, invitation and confirmation stay green; only expectations about look and wording may change.
- T6 `tests/myAccountFirstPassword.test.jsx`: the row for an account without a password, setting one, a refusal by the server; no such row for an account that has one.
- V rows ACC-S01 to ACC-S13 and ACC-K08 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Pages: `src/pages/LoginPage.jsx`, `SignUpPage.jsx`, `SignupConfirmPage.jsx`, `PasswordResetRequestPage.jsx`, `PasswordInvitePage.jsx`, `PasswordChangePage.jsx`; frame `src/layout/PageLayout` (`NarrowPage`, used by apps too).
- Parts: `src/components/LoginContent.jsx` (`LoginFlow` `:35`, reading `error` and `social` `:78`, recovery link below it), `LoginForm.jsx`, `SocialLoginButtons.jsx`, `MfaLoginComponent.jsx`, `SignUpContent.jsx`, `SignupConfirmContent.jsx`, `PasswordResetRequestForm.jsx`, `PasswordSetForm.jsx`, `ProfileStepContent.jsx`.
- Server: `src/auth/authApi.jsx`, `src/auth/apiClient.jsx`, `src/auth/AuthContext.jsx` (`authMethods`: offers, `signup_modes`, address endings in `email_domain_hint`), starting Google or Microsoft in `startSocialLogin`.
- Texts: `src/i18n/authTranslations.ts` (98 lines with Sie; the texts of UCM-AUTH-21 to 23 already say du), `userMenuTranslations.ts`, two lines each in `privacyTranslations.ts` and `externalAiTranslations.ts`; name of the app: key `App.NAME`. No text exists today for `Auth.SIGNUP_QR_EXPIRED` and `Auth.EMAIL_DOMAIN_NOT_ALLOWED`; `Auth.SIGNUP_QR_INVALID` `:464`, `Auth.QR_TOKEN_EXHAUSTED` `:1927`.
- Style registry: `src/theme/kitSxRegistry.js`; theme `src/theme/createAppTheme`.
- Preview page: `dev/entries.jsx`, `dev/main.jsx:33` (scenes in German), `dev/mockTransport.jsx` (answers of the server); entry `account-signin` with `?fixture=<scene of the prototype>`.
- How apps embed them (read only): `maana/frontend/src/pages/MaanaLoginPage.jsx`, `maana/frontend/src/setup/SetupPage.jsx:341-373`, `jg-ferien/frontend/src/components/SignupRoute.jsx`, `SignupConfirmRoute.jsx`, `innoservice/frontend/src/App.jsx:89`.
- Server side of opening with Google: `django-core-micha/work-orders/DCM-AUTH-18.md`, `docs/design/registration-extension.md` there.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 2 with new logic and frontend: requirements, engineering, tests, `ui_review`. No security review.

## Verification

Affected set; acceptance protocol `work-orders/UCM-AUTH-20.acceptance.json`. The V rows run against the preview page of the package (`dev/`, port 5140), which has no seeded stack, so the runner cannot judge them by itself: compare each pair of pictures at 375 and 1280 px and import the verdicts. Colours and typeface come from the theme of the preview page and are not compared. Fixtures use invented people only.

## Register + commit

Row UCM-AUTH-20. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Set aside by the operator 2026-12-22 (message in the Expertenchat: "Wir lassen für den Moment AUTH-20 weg").

Gate #1 approved by the operator 2026-12-24 (message in the Expertenchat: "Ja, freigeben", for DCM-AUTH-18 and UCM-AUTH-20 together; including registration by link, QR code and address ending).

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-20-T1 | T | pass | 2026-12-25 01:31 | .claude/scratch/acceptance-UCM-AUTH-20 @37cca74+1d0e1812; scope frontend, 1 tests, batched x6; shared batch wall 8.28s; reported test time 12.52s; files/classes: tests/LoginContent.continuation.test.jsx 1.06s, tests/PasswordInvitePage.test.jsx 0.92s, tests/ProfileStepContent.terms.test.jsx 1.22s, tests/SignUpContent.test.jsx 1.29s, tests/SignUpPage.test.jsx 1.05s, tests/SignupConfirmContent.test.jsx 0.51s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.73s, tests/authPagesPassword.test.jsx 1.12s, tests/authPagesRegister.test.jsx 1.77s, tests/authPagesSignIn.test.jsx 1.57s, tests/authTranslations.test.js 0.01s, tests/loginPageErrorResolution.test.jsx 0.38s, tests/myAccountFirstPassword.test.jsx 0.89s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-20-T2 | T | pass | 2026-12-25 01:31 | .claude/scratch/acceptance-UCM-AUTH-20 @37cca74+1d0e1812; scope frontend, 1 tests, batched x6; shared batch wall 8.28s; reported test time 12.52s; files/classes: tests/LoginContent.continuation.test.jsx 1.06s, tests/PasswordInvitePage.test.jsx 0.92s, tests/ProfileStepContent.terms.test.jsx 1.22s, tests/SignUpContent.test.jsx 1.29s, tests/SignUpPage.test.jsx 1.05s, tests/SignupConfirmContent.test.jsx 0.51s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.73s, tests/authPagesPassword.test.jsx 1.12s, tests/authPagesRegister.test.jsx 1.77s, tests/authPagesSignIn.test.jsx 1.57s, tests/authTranslations.test.js 0.01s, tests/loginPageErrorResolution.test.jsx 0.38s, tests/myAccountFirstPassword.test.jsx 0.89s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-20-T3 | T | pass | 2026-12-25 01:31 | .claude/scratch/acceptance-UCM-AUTH-20 @37cca74+1d0e1812; scope frontend, 1 tests, batched x6; shared batch wall 8.28s; reported test time 12.52s; files/classes: tests/LoginContent.continuation.test.jsx 1.06s, tests/PasswordInvitePage.test.jsx 0.92s, tests/ProfileStepContent.terms.test.jsx 1.22s, tests/SignUpContent.test.jsx 1.29s, tests/SignUpPage.test.jsx 1.05s, tests/SignupConfirmContent.test.jsx 0.51s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.73s, tests/authPagesPassword.test.jsx 1.12s, tests/authPagesRegister.test.jsx 1.77s, tests/authPagesSignIn.test.jsx 1.57s, tests/authTranslations.test.js 0.01s, tests/loginPageErrorResolution.test.jsx 0.38s, tests/myAccountFirstPassword.test.jsx 0.89s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-20-T4 | T | pass | 2026-12-25 01:31 | .claude/scratch/acceptance-UCM-AUTH-20 @37cca74+1d0e1812; scope frontend, 2 tests, batched x6; shared batch wall 8.28s; reported test time 12.52s; files/classes: tests/LoginContent.continuation.test.jsx 1.06s, tests/PasswordInvitePage.test.jsx 0.92s, tests/ProfileStepContent.terms.test.jsx 1.22s, tests/SignUpContent.test.jsx 1.29s, tests/SignUpPage.test.jsx 1.05s, tests/SignupConfirmContent.test.jsx 0.51s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.73s, tests/authPagesPassword.test.jsx 1.12s, tests/authPagesRegister.test.jsx 1.77s, tests/authPagesSignIn.test.jsx 1.57s, tests/authTranslations.test.js 0.01s, tests/loginPageErrorResolution.test.jsx 0.38s, tests/myAccountFirstPassword.test.jsx 0.89s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-20-T5 | T | pass | 2026-12-25 01:31 | .claude/scratch/acceptance-UCM-AUTH-20 @37cca74+1d0e1812; scope frontend, 8 tests, batched x6; shared batch wall 8.28s; reported test time 12.52s; files/classes: tests/LoginContent.continuation.test.jsx 1.06s, tests/PasswordInvitePage.test.jsx 0.92s, tests/ProfileStepContent.terms.test.jsx 1.22s, tests/SignUpContent.test.jsx 1.29s, tests/SignUpPage.test.jsx 1.05s, tests/SignupConfirmContent.test.jsx 0.51s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.73s, tests/authPagesPassword.test.jsx 1.12s, tests/authPagesRegister.test.jsx 1.77s, tests/authPagesSignIn.test.jsx 1.57s, tests/authTranslations.test.js 0.01s, tests/loginPageErrorResolution.test.jsx 0.38s, tests/myAccountFirstPassword.test.jsx 0.89s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-20-T6 | T | pass | 2026-12-25 01:31 | .claude/scratch/acceptance-UCM-AUTH-20 @37cca74+1d0e1812; scope frontend, 1 tests, batched x6; shared batch wall 8.28s; reported test time 12.52s; files/classes: tests/LoginContent.continuation.test.jsx 1.06s, tests/PasswordInvitePage.test.jsx 0.92s, tests/ProfileStepContent.terms.test.jsx 1.22s, tests/SignUpContent.test.jsx 1.29s, tests/SignUpPage.test.jsx 1.05s, tests/SignupConfirmContent.test.jsx 0.51s, tests/authFormOfAddress.test.js 0.01s, tests/authPageWrappers.test.jsx 0.73s, tests/authPagesPassword.test.jsx 1.12s, tests/authPagesRegister.test.jsx 1.77s, tests/authPagesSignIn.test.jsx 1.57s, tests/authTranslations.test.js 0.01s, tests/loginPageErrorResolution.test.jsx 0.38s, tests/myAccountFirstPassword.test.jsx 0.89s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| ACC-S01 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: title, both fields with the forgotten-password link, filled button, Google, Microsoft and Passkey row, register line; centred card at 1280 |
| ACC-S02 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: red message above the fields, both fields red, the address is still filled in |
| ACC-S03 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: title, one sentence, code field, confirm button (disabled while empty, as before), three text buttons, way back |
| ACC-S04 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: inbox title, sentence naming the address, send again and use another address |
| ACC-S05 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: title, reason sentence, address field, filled button for a new link |
| ACC-S06 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: title names the app (Beispielverein, the preview app), one password field with both conditions, filled button (second judge with the app name as context; the first one said unclear for lack of it) |
| ACC-S07 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: title, address field, filled Weiter, outlined Google button with its sign, access code text button |
| ACC-S08 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: names the address and says there is no account, both buttons, no input field |
| ACC-S09 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: invitation message above the sign-in fields, fields and buttons in their enabled style |
| ACC-S10 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: welcome title with the app name, one address field, filled Weiter, line with Anmelden |
| ACC-S11 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: title, sentence to ask for a new link, filled button, way back to the sign-in |
| ACC-S12 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: sentence with both address endings, one address field, filled Weiter, line with Anmelden |
| ACC-S13 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: red message above the marked field that keeps the address, sentence with the allowed endings above it |
| ACC-K08 | V | pass | 2026-12-25 01:33 | .claude/scratch/acceptance-UCM-AUTH-20 | 375 and 1280: Keines, Google explanation, one new-password field with both conditions, filled save button (second judge with the manual rubric; the first brief wrongly included the rest of the account page, which is out of scope) |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate auth_translations: GREEN listed 1 green 1 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-20/auth_translations.json); gate frontend: GREEN listed 234 green 234 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-20/frontend.json); gate managed_picker: GREEN listed 5 green 5 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-20/managed_picker.json)
- Acceptance: 20 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-20.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 92 raised · 40 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-20-r1/collected.json, .claude/scratch/review-UCM-AUTH-20-r2/collected.json, .claude/scratch/review-UCM-AUTH-20-r2-patch-delta/collected.json, .claude/scratch/review-UCM-AUTH-20-r2-patch-delta-a3/collected.json)
- Findings not accepted: c044e577 defect incorrect; 5c6db89a nit by_design; b0f5d8a5 nit by_design; 4d6bc51f defect by_design; 44d91944 defect incorrect; 94fe3946 defect by_design; e7e843d3 defect incorrect; 187f1e38 defect by_design; 9c9ed65a defect duplicate; dbd8a2ea nit duplicate; a832fdfe nit by_design; 2c47b307 defect duplicate; 39e54d22 defect by_design; 1f9e76fb nit duplicate; 64333af5 nit by_design; 496624e8 defect duplicate; 60691f5d defect duplicate; 0782e3dc defect duplicate; 3ea4cf74 nit duplicate; 58f43504 nit by_design; e9c7b6b4 nit already_handled; 4fb0a6dc none-for-rejected incorrect; 6236c308 none-for-rejected incorrect; 21eeb27a none-for-rejected incorrect; e3f9f681 none-for-rejected by_design; c6a3702b none-for-rejected by_design; e073e413 none-for-rejected by_design; 05b65b60 none-for-rejected by_design; 4b70812f none-for-rejected out_of_scope; a33794e4 none-for-rejected duplicate; c275f8f8 none-for-rejected duplicate; 40991b62 none-for-rejected by_design; e720eded none-for-rejected duplicate; 8555c214 none-for-rejected duplicate; 546cc374 none-for-rejected by_design; 5042eafd none-for-rejected other; dab91003 none-for-rejected by_design; a407f4a5 none-for-rejected duplicate; ce51104f none-for-rejected other; 4946481d none-for-rejected other; 5cbe7305 none-for-rejected by_design; 3850081a none-for-rejected duplicate; 0e5ddcaa none-for-rejected duplicate; 31f373ce none-for-rejected duplicate; 06a2c39c none-for-rejected duplicate; 4b857fe9 none-for-rejected by_design; 798caa96 none-for-rejected other; 2dd883f1 none-for-rejected already_handled; eacf0d18 none-for-rejected by_design; 8fae2cc6 none-for-rejected by_design; 0ba5ed16 none-for-rejected by_design; c1a5bfdb none-for-rejected by_design [Judgement: add per-finding reason text]
- Carried: opened 0e76146c, c924a57a, 9b38235b; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: accurate
- Lessons learned: the review route truncates large diffs, so split a change of this size into selected-hunk rounds from the start; do not edit files while the whole suite runs; brief a visual judge with the criterion and the approved scope only, plus the app name of the preview.
<!-- closeout:end -->

### Orchestrator notes

- Implementation and fix pass: native writer (claude-sonnet-5-6) as last resort, no writer route left (quota holds, API pace, read-only routes).
- Round 2 was a selected-hunk review of the 42 files round 1 never saw: the review route had cut the first diff. The delta review (engineering) was cut too, from `src/i18n/externalAiTranslations.ts` on; the Orchestrator read the remaining source hunks itself (texts, unused export, page title and optional chaining, one comment).
- Delta findings (3, rejected): focus order of the forgotten-password button follows the page; a refused sign-in marks both fields by design; the embedded registration cleans `window.location` because it needs no router.
- Visual rows were judged by read-only readers (Haiku). ACC-K08 failed once and ACC-S06 was unclear once because of the judge's brief; both passed with the manual rubric and the missing context.
- Open, not built differently from the Envelope: with a server older than django-core-micha 5.9.0 the Google button shows where registration is open but opens no account (said in the changelog); "Passwort vergessen?" comes before the password field in the tab order, as it stands above it; the fixed sentence for a too short password still names 8 in the change form of a signed-in person (unchanged behaviour); where reading the user fails after a first password, closing and reopening the row shows the first-password form again.
- After that delta review the changelog and README sentences on the older server changed. The landing needs the review to cover the final selection, so the delta review ran once more over the whole change (two launches failed on the locked worker status file before it): 5 findings, 4 rejected by design (the address in the reset text is used by the kit's own page only; the support view has only "back to login" as in the prototype; the two findings already rejected before), 1 accepted and carried (the set of dead-link refusals written twice). Its diff was cut at the same place as before; the code behind the cut is unchanged since the Orchestrator read it.
