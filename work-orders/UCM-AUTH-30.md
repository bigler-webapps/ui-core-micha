# UCM-AUTH-30 — One dialog for confirming again, also without a password

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: when the server asks to confirm again, every person can do it in the way the own account has, and the change goes on by itself.
- Expected outcome, with a minor version that works with the present and the next version of the server:
  - The dialog «Bestätige, dass du es bist» replaces the present one and offers the ways the server names for the account: the password; without a password a code by mail; a passkey and the authenticator app as further ways, or as the first one if there is nothing else.
  - With a password the field for it comes first. Without one the dialog names the address and sends the code only after «Code senden»; with several confirmed addresses the one of the account is used if it is among them, otherwise the first.
  - After confirming, the change the person had started is carried out once, without a further step. After «Abbrechen» nothing has changed, the page stays as it was and what was typed is kept; no error message appears.
  - Before the page leaves for Google or Microsoft to connect an account, it asks the server whether a confirmation is needed, and shows the dialog first if so.
  - An account that has no way to confirm is told so, and who helps.
  - The texts for the code `Auth.RECOVERY_REQUEST_ALREADY_DECIDED` (DCM-SEC-16) exist in the four languages of the catalogue, so that the old support tab shows a sentence.
- Existing capabilities: the dialog for the password with its way of repeating the request, the entry of a code and confirming with a passkey in «Konto löschen», the field for passwords, the texts of the account.

## Scope + non-goals
- In scope: the dialog in all its states, every place that can receive the request to confirm (first password, address, connecting and disconnecting, passkeys, two steps; new and old account pages), texts in de, en, fr and sw with du and tu, entries in the preview page of the package, tests, `CHANGELOG.md`, version bump.
- Decided by the operator 2026-12-28: code by mail for accounts without a password, a passkey or the authenticator app also counts; the drawing of the dialog.
- Rules, decided:
  - What the server says decides which ways appear; the client guesses none.
  - A wrong password or code marks the field and the dialog stays open; the password field is emptied, a wrong code stays for correcting. A code that is no longer valid (`409`, or after too many wrong tries) empties the field and names «Neuen Code senden». Too many attempts or codes (`429`) say to try again later. A code that cannot be sent says so.
  - «Neuen Code senden» asks for a new code; the earlier one is then no longer valid. No code is sent by opening the dialog.
  - The field takes letters too and ignores spaces around the code: a server without DCM-AUTH-20 sends codes with letters for passkeys.
  - The field for the authenticator app also takes a recovery code.
  - Several requests that need a confirmation at the same time share one dialog, as today. A request is repeated once; is it refused again, the person sees an ordinary error.
  - Asking before leaving for Google or Microsoft: `GET /api/users/reauthentication/`. Only a `401` with ways to confirm, also an empty list of them, opens the dialog. Every other answer, such as `404` from an older server or a failed connection, lets the page go on as today.
  - A signed-out session is not a request to confirm and leads to the sign-in page as today.
- Replaces / removes: the present look and texts of the dialog (`Auth.REAUTH_TITLE`, `Auth.REAUTH_SUBTITLE`, `Auth.REAUTH_FAILED` get the new wording or go).
- Deliberately keeps: the row «Konto löschen» with its own confirmation; the rows and pages behind the dialog.
- Explicit non-goals / do-not-touch: what needs a confirmation (the server decides, DCM-AUTH-20); a page for managing addresses; the open findings 2ead8df2 and 26eaed76.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (new logic behind a minor release; the server decides what needs a confirmation).
- Effort: 5/10.
- Precondition: none. Published before DCM-AUTH-20.

## Risks
- **Lost work:** the request that is repeated must carry the same content; a first password that was typed must not be lost if the person cancels.
- **An empty list of ways** must not end in a sign-out or a dialog without an exit.
- **Password managers:** the field is the present password (`current-password`), the field for the code `one-time-code`.
- **Keyboard and screen reader:** the focus goes to the field, after closing back to where the person was; messages are announced; Enter confirms; Escape cancels.
- **Every app gets the new dialog** with its next pin, also where only passkeys ask for it today.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@d50cde9`, section `#account-checklist`, part "Confirming again (UCM-AUTH-30)". Scenes open by address, `?capture#konto/<scene>/jg`.
Covered screens: the dialog in the scenes named in ACC-C01 to ACC-C07. The page behind it is context.
Adopted criteria: ACC-C01 to ACC-C07. Visual and UX parity only: it changes no permission and no data contract.
Token deltas: none; colours and typeface come from the theme of the app.

## Required evidence
- T1 `tests/reauthDialog.test.jsx` (new): which ways appear for which answer of the server; password right and wrong; code sent only by the button, right, wrong, no longer valid, too many, a mail that cannot be sent, a new code; codes with letters and spaces; authenticator app and recovery code; passkey, also cancelled; several addresses; no way to confirm; cancel by button and Escape; focus and announcement.
- T2 `tests/reauthRetry.test.jsx` (new): the change is carried out once after confirming, with the same content; refused again; cancelled; two requests share one dialog; a signed-out session leads to the sign-in page; a first password that was typed is kept after cancelling.
- T3 `tests/myAccountSignIn.test.jsx`: connecting asks first; `204`, `401`, `404` and a failed connection; cancelled, the page stays.
- T4 `tests/authFormOfAddress.test.js`: the new texts.
- Existing, adapted only where they name the old texts: `tests/myAccountPage.test.jsx`, `tests/AuthContext.test.jsx`.
- V rows ACC-C01 to ACC-C07 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Dialog: `src/auth/ReauthModal.jsx`, mounted in `src/auth/AuthContext.jsx:352`; its sx names in `src/theme/kitSxRegistry.js:88,320`.
- Waiting for the answer: `src/auth/reauth.js` (one promise for all, carries no ways today).
- Recognising the request: `src/auth/apiClient.jsx:178-205` (only the way `reauthenticate` today). Ways of allauth in `data.flows`: `reauthenticate` (password), `reauthenticate_by_code` with `recipients`, `mfa_reauthenticate` with `types` (`totp`, `recovery_codes`, `webauthn`).
- Routes under `HEADLESS_BASE` (`src/auth/authConfig.js`): `/auth/reauthenticate`; `/auth/reauthenticate/code/request` (body `email`) and `/confirm` (body `code`); `/auth/2fa/reauthenticate` (body `code`); `/auth/webauthn/reauthenticate`. `/code/resend` is refused by the server with its present settings.
- Connecting: `src/account/AccountConnectionSettings.jsx`, `startSocialLogin` in `src/utils/authService.js:174`; the old page `src/components/SecurityComponent.jsx`.
- First password: `src/account/AccountPasswordSettings.jsx`, `src/pages/PasswordChangePage.jsx`, `changePassword` in `src/auth/authApi.jsx`.
- To reuse: `src/account/AccountDeletionSettings.jsx` (field for the code), `src/account/accountDeletionApi.js:45` (passkey), `src/components/passwordFields.jsx`, `src/account/accountErrorText.js`.
- Texts: `src/i18n/authTranslations.ts:1840` (dialog), `:3662` (`Auth.OWN_RECOVERY_REQUEST` as neighbour of the new code).
- Preview page: `dev/accountEntry.jsx` (entry `account-self`, `?fixture=<scene of the prototype>`), `dev/mockTransport.jsx`.
- Tests that replace the dialog by nothing: `tests/authBootstrap.test.jsx`, `tests/notificationsBootstrap.test.jsx`, `tests/offlineStore.test.js`.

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

Affected set; acceptance protocol `work-orders/UCM-AUTH-30.acceptance.json`. The V rows run against the preview page of the package (`dev/`, port 5140), which has no seeded stack, so the runner cannot judge them by itself: compare each pair of pictures at 375 and 1280 px and import the verdicts. Colours and typeface come from the theme of the preview page and are not compared. Fixtures use invented people only.

## Register + commit

Row UCM-AUTH-30. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm and report the version: DCM-AUTH-20 names it.

## Gate record

Gate #1 approved by the operator 2026-12-28 (chat "AUTH-Aufgaben koordinieren", answer "Freigeben und starten" to the question about the drawing and the three orders DCM-SEC-16, UCM-AUTH-30, DCM-AUTH-20; text as of ui-core-micha e784e95, drawing d50cde9).

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-30-T1 | T | pass | 2026-12-28 14:22 | .claude/scratch/acceptance-UCM-AUTH-30 @eeb3ba1+960fcd48; scope frontend, 1 tests, batched x4; shared batch wall 7.45s; reported test time 7.10s; files/classes: tests/authFormOfAddress.test.js 0.01s, tests/myAccountSignIn.test.jsx 3.92s, tests/reauthDialog.test.jsx 1.98s, tests/reauthRetry.test.jsx 1.19s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: eeb3ba1+960fcd48 |
| UCM-AUTH-30-T2 | T | pass | 2026-12-28 14:22 | .claude/scratch/acceptance-UCM-AUTH-30 @eeb3ba1+960fcd48; scope frontend, 1 tests, batched x4; shared batch wall 7.45s; reported test time 7.10s; files/classes: tests/authFormOfAddress.test.js 0.01s, tests/myAccountSignIn.test.jsx 3.92s, tests/reauthDialog.test.jsx 1.98s, tests/reauthRetry.test.jsx 1.19s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: eeb3ba1+960fcd48 |
| UCM-AUTH-30-T3 | T | pass | 2026-12-28 14:22 | .claude/scratch/acceptance-UCM-AUTH-30 @eeb3ba1+960fcd48; scope frontend, 1 tests, batched x4; shared batch wall 7.45s; reported test time 7.10s; files/classes: tests/authFormOfAddress.test.js 0.01s, tests/myAccountSignIn.test.jsx 3.92s, tests/reauthDialog.test.jsx 1.98s, tests/reauthRetry.test.jsx 1.19s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: eeb3ba1+960fcd48 |
| UCM-AUTH-30-T4 | T | pass | 2026-12-28 14:22 | .claude/scratch/acceptance-UCM-AUTH-30 @eeb3ba1+960fcd48; scope frontend, 1 tests, batched x4; shared batch wall 7.45s; reported test time 7.10s; files/classes: tests/authFormOfAddress.test.js 0.01s, tests/myAccountSignIn.test.jsx 3.92s, tests/reauthDialog.test.jsx 1.98s, tests/reauthRetry.test.jsx 1.19s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: eeb3ba1+960fcd48 |
| ACC-C01 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: title, sentence, password field, passkey text button, Abbrechen and filled Weiter as drawn |
| ACC-C02 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: error above the empty marked field, Abbrechen and filled Weiter as drawn |
| ACC-C03 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: sentence with the address, no field, Abbrechen and filled Code senden as drawn |
| ACC-C04 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: success message, code field, Neuen Code senden, Abbrechen and filled Weiter as drawn |
| ACC-C05 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: error, marked field still holding the code, Neuen Code senden, Abbrechen and filled Weiter as drawn |
| ACC-C06 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: app code sentence and field, both other ways, Abbrechen and filled Weiter as drawn |
| ACC-C07 | V | pass | 2026-12-28 14:24 | .claude/scratch/acceptance-UCM-AUTH-30 | 375 and 1280: title, sentence, no field, one text button Schliessen as drawn; the soft fill is the focus indicator |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 9 green 9 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-30/frontend.json)
- Acceptance: 11 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-30.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 23 raised · 18 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-30-r1/collected.json, .claude/scratch/review-UCM-AUTH-30-r1-patch-delta/collected.json)
- Findings not accepted: aa64d63f none-for-rejected already_handled; d4c3b30e none-for-rejected by_design; a4cafc49 none-for-rejected other; bbee7dc0 none-for-rejected by_design; b3e806cf none-for-rejected incorrect Reasons: aa64d63f visual evidence comes from the acceptance run; d4c3b30e reusing the passkey call is what Part B asks for; a4cafc49 needs a flow without any way, which the server does not send; bbee7dc0 an empty field takes the focus and the drawing keeps the button filled; b3e806cf the 8-digit recovery codes fit.
- Carried: opened none; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: errors: the map missed `src/offline/data/sessionHook.js` (it treated every flow except the password one as a signed-out session) and `src/components/PasswordChangeForm.jsx` (it cleared the typed passwords after a cancelled confirmation); both found by the Orchestrator's test run and diff reading.
- Lessons learned: pass every file as its own `--own-path` to `run-worker.py`, or it marks the order's own open files as foreign; a drawing that picks its layout on render needs a reload step per width in the V rows; tell an image judge that the dialog focuses a control, or it reads the focus highlight as a filled button.
<!-- closeout:end -->

Built beyond the drawing: an account whose only second factor is its recovery codes gets its own way with own texts. The dialog receives the account address from `AuthContext` to pick the recipient of the code.

Acceptance protocol: each V row got `prototype_setup` with a reload, because the drawing chooses its phone or desktop layout when it renders and not on resize. No criterion changed. The V pairs were judged by read-only readers and imported.

Self-check after the last review: two test cases added to `tests/reauthDialogRefusals.test.jsx` for the fourth finding (a refusal as expired on the password view, a recovery code as the only way); test-only, 7 of 7 green.

Tests outside the gate list: 219 further affected tests green on the final tree (diagnosis run); the publish run runs the whole suite.