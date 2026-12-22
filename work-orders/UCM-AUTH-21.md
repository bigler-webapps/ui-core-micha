# UCM-AUTH-21 — «Mein Konto» as one page beside the old account page, its parts usable one by one

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: everything a person sets for themself stands on one page that shows its state at a glance. Managing other people no longer stands there. Apps move over one by one.
- Expected outcome, with a minor version; an app gets the page by placing it in its routes, nothing changes for an app that does not:
  - **The page.** Three boxes, Profil, Anmeldung and Einstellungen, and a fourth with the name of the app for what the app adds. One row per topic with its present state; a click opens the row in place, one at a time. On a wide screen two columns that begin at the same height.
  - **Profil:** first and last name, and what the app adds there (a picture in the JG).
  - **Anmeldung:** password, two-step confirmation, passkeys, Google and Microsoft; each only where the app offers it. Two-step confirmation shows the QR code, a key for people who cannot scan, and the recovery codes with the question whether they are kept. A passkey gets its name from the device. Google and Microsoft can be connected and, after a question, disconnected; if that would leave no way to sign in, the page says so and nothing changes.
  - **Einstellungen:** a place for the notification settings of the app, and Datenschutz: the state (not chosen, only necessary, partly allowed, all allowed), the two choices, the optional purposes of the app under «Alle erlauben», the privacy statement. An app without optional purposes has no such row.
  - **For the app:** own rows with label, state and either content or the page they lead to, visible by its own condition; own content in Profil; a row can be opened by address, so that a mail or a former address leads straight to it. The security notices after a sign-in with a recovery code or a missing second factor lead to the right row.
  - **Each topic is exported for itself** and can stand in another page of an app without the frame.
  - **The language is saved.** One shared way for the picker of an app: signed in, the choice goes to the account; after signing in the screen shows the language of the account; a visitor's choice stays in the browser as the app does it today.
- Existing capabilities: the forms and calls for password, second factor, passkeys and connecting; `NotificationSettings`; `PrivacyProvider` with purposes and choices; `UserMenu` with entries of the app; the server of today lists and removes the connections of one's own account and refuses to remove the last way in.

## Scope + non-goals
- In scope: the page, its rows as single exports, the calls for connections and the first password, the shared language saving, texts in de, en and fr with du and tu (a text that the sign-in pages or the old account page use as well gets a key of its own), an entry in the preview page, tests, `CHANGELOG.md` with a short guide for moving over, version bump.
- Decided by the operator: one page (variant A); a transition with the old page kept until 6.0; the pages of the apps follow one by one.
- Replaces / removes, in the new page only: the tabs Profil and Sicherheit, naming a passkey, the check boxes of the former privacy and cookie consent, the user name, permanent help texts.
- Deliberately keeps (not drawn): confirming one's identity again before sensitive steps, notices after a sign-in with a recovery code or without a required second factor, texts for browsers without passkeys, a required second factor that cannot be switched off, statements of an app in the profile, loading and error states.
- Explicit non-goals / do-not-touch: the old `AccountPage`, its inputs and its look; the sign-in pages, their look and their texts (UCM-AUTH-20, set aside by the operator); a first password for an account that has none, which exists only once an account can be opened with Google (DCM-AUTH-18, set aside as well); people, invitations, rules and support (UCM-AUTH-22, UCM-AUTH-23); deleting one's own account, decided separately; changing the e-mail address; the header and the picker of the apps; adoption in any app.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (new logic and new pages behind an additive minor release; the server decides about password and connections).
- Effort: 7/10.
- Precondition: none. The calls exist in django-core-micha 5.2.0.

## Risks
- **Locking oneself out.** Switching off the second factor, removing a passkey, disconnecting a provider and leaving the setup half-way must never leave an account without a way in, and must say what follows before it happens.
- **A state that is not true.** Every row shows what the server says after each change, also after a failure or in a second tab; a state that could not be loaded is not shown as «Aus» or «Keine».
- **Two languages at once.** Saving the language must not fight with the language of the account loaded at the same time, and must not overwrite the solution of an app that saves the language itself.
- **Recovery codes and keys** are shown once, are not logged and do not stay in the page after the row is closed.
- **Growing again.** The place for the app is a list of rows with a fixed form, not a place for free layouts between the boxes.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@45c9fc0`, section `#account-checklist`. Scenes open by address, `?capture#konto/<scene>/<app>`.
Covered screens: all scenes of the area `konto`.
Adopted criteria: ACC-K01 to ACC-K07; the scene `konto/ohnepw` (ACC-K08) belongs to UCM-AUTH-20. The shell of the apps and the content of the rows in the fourth box are context. Visual and UX parity only: it changes no permission and no data contract.
Token deltas: none; colours come from the theme of the app.

## Required evidence
- T1 `tests/myAccountPage.test.jsx`: boxes and rows for different offers of the server, state texts, one open row, opening by address, rows of the app with content, page and condition, a failed load, the old account page unchanged beside it.
- T2 `tests/myAccountSignIn.test.jsx`: changing the password, connecting and disconnecting, refusal for the last way in, setup of the second factor up to the kept codes and leaving it half-way, passkey added without asking for a name and removed after a question.
- T3 `tests/myAccountPrivacy.test.jsx`: the four states, saving each choice, a failure, no row without optional purposes.
- T4 `tests/accountLanguage.test.jsx`: a choice saved for a signed-in person, not sent for a visitor, taken from the account after signing in, a failure keeps the screen in the chosen language.
- T5 existing tests of `AccountPage`, `ProfileComponent` and the notification settings stay green without changes to their assertions.
- V rows ACC-K01 to ACC-K07 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Present page (stays): `src/pages/AccountPage.jsx` (`:43` privacy part, `:91` inputs, `:127` `from=recovery` and `from=weak_login`).
- Topics today: `src/components/ProfileComponent.jsx`, `SecurityComponent.jsx` (order and offers from `authMethods`, `:52` connecting with a return address), `PasswordChangeForm.jsx`, `MFAComponent.jsx`, `PasskeysComponent.jsx` (asks for a name today), `SocialLoginButtons.jsx`.
- Calls: `src/auth/authApi.jsx` (`:54` profile, `:167` password, `:216-255` passkeys, name is required by the server, `:267-323` second factor); no calls yet for connections. Library contract (read only), mounted under `/api/auth/`: `allauth/headless/socialaccount/views.py` (`ManageProvidersView`, `account/providers`), refusal in `socialaccount/internal/flows/connect.py` (`validate_disconnect`).
- Confirming one's identity: `src/auth/reauth.js`, `ReauthModal.jsx` (asks for the password).
- Privacy: `src/privacy/PrivacyProvider.jsx` (`manifest.purposes`, `choices`, `necessaryOnly`, `acceptAll`, `saveState`), `PrivacyNoticeLink.jsx`.
- Notifications: `src/notifications/NotificationSettings.jsx`, `NotificationSettingsRows.jsx`.
- Language: `src/auth/AuthContext.jsx` (user with `language`), `src/auth/apiClient.jsx:13` (`Accept-Language`); an app that saves today (read only): `spesix/frontend/src/components/Header.jsx:57-81`.
- Menu: `src/auth/UserMenu.jsx` (`profileLink`, `items`).
- Layout: `src/layout/PageLayout`, `src/theme/kitSxRegistry.js`; exports in `src/index.js:49-89`; texts in `src/i18n/authTranslations.ts`.
- Preview page: `dev/entries.jsx`, `dev/main.jsx:33`, `dev/mockTransport.jsx`; entry `account-self` with `?fixture=<scene of the prototype>`.
- What apps add today (read only): `jg-ferien` picture, statements, notifications; `spesix` address and IBAN, signature, roles; `maana` subscription, teams, AI connections; `hram` AI connections, notifications; `cockpit` notifications.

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

Affected set; acceptance protocol `work-orders/UCM-AUTH-21.acceptance.json`. The V rows run against the preview page of the package (`dev/`, port 5140), which has no seeded stack, so the runner cannot judge them by itself: compare each pair of pictures at 375 and 1280 px and import the verdicts. Colours and typeface come from the theme of the preview page and are not compared. Fixtures use invented people only.

## Register + commit

Row UCM-AUTH-21. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-22 (handover table in the coordinating session local_06532bbc-1b03-477d-b91a-1787f8fdbf74, "Kannst du diese koordinieren?", this order listed as "hier, sofort, gleichzeitig mit DCM-AUTH-17"); implemented on this computer, in parallel with DCM-AUTH-17.

2026-12-22 · Operator · The frame around the recovery codes is corrected together with the deviations of the people list, under UCM-AUTH-22 ("Correction after acceptance"). This order stays done. (source: message "Korrigieren lassen" in the same coordinating session)

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-21-T1 | T | pass | 2026-12-22 20:51 | .claude/scratch/acceptance-UCM-AUTH-21 @15149c8+d8e2bc26; scope frontend, 1 tests, batched x5; shared batch wall 11.88s; reported test time 18.02s; files/classes: tests/AccountPage.profileStatements.test.jsx 0.58s, tests/AccountPage.test.jsx 1.06s, tests/AccountPagePrivacyMode.test.jsx 1.41s, tests/NotificationSettings.test.jsx 1.38s, tests/NotificationSettingsRows.test.jsx 2.24s, tests/ProfileComponent.refresh.test.jsx 1.00s, tests/accountLanguage.test.jsx 0.92s, tests/accountPageGroups.test.jsx 0.39s, tests/myAccountPage.test.jsx 3.04s, tests/myAccountPrivacy.test.jsx 1.77s, tests/myAccountSignIn.test.jsx 4.24s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-21-T2 | T | pass | 2026-12-22 20:51 | .claude/scratch/acceptance-UCM-AUTH-21 @15149c8+d8e2bc26; scope frontend, 1 tests, batched x5; shared batch wall 11.88s; reported test time 18.02s; files/classes: tests/AccountPage.profileStatements.test.jsx 0.58s, tests/AccountPage.test.jsx 1.06s, tests/AccountPagePrivacyMode.test.jsx 1.41s, tests/NotificationSettings.test.jsx 1.38s, tests/NotificationSettingsRows.test.jsx 2.24s, tests/ProfileComponent.refresh.test.jsx 1.00s, tests/accountLanguage.test.jsx 0.92s, tests/accountPageGroups.test.jsx 0.39s, tests/myAccountPage.test.jsx 3.04s, tests/myAccountPrivacy.test.jsx 1.77s, tests/myAccountSignIn.test.jsx 4.24s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-21-T3 | T | pass | 2026-12-22 20:51 | .claude/scratch/acceptance-UCM-AUTH-21 @15149c8+d8e2bc26; scope frontend, 1 tests, batched x5; shared batch wall 11.88s; reported test time 18.02s; files/classes: tests/AccountPage.profileStatements.test.jsx 0.58s, tests/AccountPage.test.jsx 1.06s, tests/AccountPagePrivacyMode.test.jsx 1.41s, tests/NotificationSettings.test.jsx 1.38s, tests/NotificationSettingsRows.test.jsx 2.24s, tests/ProfileComponent.refresh.test.jsx 1.00s, tests/accountLanguage.test.jsx 0.92s, tests/accountPageGroups.test.jsx 0.39s, tests/myAccountPage.test.jsx 3.04s, tests/myAccountPrivacy.test.jsx 1.77s, tests/myAccountSignIn.test.jsx 4.24s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-21-T4 | T | pass | 2026-12-22 20:51 | .claude/scratch/acceptance-UCM-AUTH-21 @15149c8+d8e2bc26; scope frontend, 1 tests, batched x5; shared batch wall 11.88s; reported test time 18.02s; files/classes: tests/AccountPage.profileStatements.test.jsx 0.58s, tests/AccountPage.test.jsx 1.06s, tests/AccountPagePrivacyMode.test.jsx 1.41s, tests/NotificationSettings.test.jsx 1.38s, tests/NotificationSettingsRows.test.jsx 2.24s, tests/ProfileComponent.refresh.test.jsx 1.00s, tests/accountLanguage.test.jsx 0.92s, tests/accountPageGroups.test.jsx 0.39s, tests/myAccountPage.test.jsx 3.04s, tests/myAccountPrivacy.test.jsx 1.77s, tests/myAccountSignIn.test.jsx 4.24s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-21-T5 | T | pass | 2026-12-22 20:51 | .claude/scratch/acceptance-UCM-AUTH-21 @15149c8+d8e2bc26; scope frontend, 7 tests, batched x5; shared batch wall 11.88s; reported test time 18.02s; files/classes: tests/AccountPage.profileStatements.test.jsx 0.58s, tests/AccountPage.test.jsx 1.06s, tests/AccountPagePrivacyMode.test.jsx 1.41s, tests/NotificationSettings.test.jsx 1.38s, tests/NotificationSettingsRows.test.jsx 2.24s, tests/ProfileComponent.refresh.test.jsx 1.00s, tests/accountLanguage.test.jsx 0.92s, tests/accountPageGroups.test.jsx 0.39s, tests/myAccountPage.test.jsx 3.04s, tests/myAccountPrivacy.test.jsx 1.77s, tests/myAccountSignIn.test.jsx 4.24s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| ACC-K01 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | one column at 375, two at 1280 with level tops; every row shows topic and state, no ellipsis |
| ACC-K02 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | Profil row open with first name, last name and filled Speichern at both widths; other rows closed |
| ACC-K03 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | QR code, code field, Scannen geht nicht, Einschalten and Abbrechen at both widths |
| ACC-K04 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | message that two-step is on, ten codes in a block, copy and download, filled button confirming they are kept |
| ACC-K05 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | sentence explaining passkeys, device with last use and remove icon button, add button at both widths |
| ACC-K06 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | Google connected with Trennen, Microsoft not connected with Verbinden, sign and state each |
| ACC-K07 | V | pass | 2026-12-22 20:52 | .claude/scratch/acceptance-UCM-AUTH-21 | two choices with one selected, optional purposes beneath Alle erlauben, privacy statement link |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 32 green 32 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-21/frontend.json)
- Acceptance: 12 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-21.md, acceptance block)
- Review: native/claude-sonnet-5-6 · lenses: requirements, engineering, tests, ui_review · 64 raised · 61 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-21-r1/collected.json, .claude/scratch/review-UCM-AUTH-21-r2/collected.json)
- Findings not accepted: 7a3ccab0 nit by_design; 04f8daf2 nit by_design; 47c1a62b defect by_design [Judgement: add per-finding reason text]
- Carried: opened f81e8270, a05c09fc, 886205ca, 019d4591, 74889d5b, 2d843179, d59bfe34, 85ed2fab, a764f2e0, 4b2806ab, c477efcb, 18ba9b39, 4e0dc9e9, 95180aeb, e44ee062, edea5251, ef9f0ae8, 2ead8df2, 05683df7, e6998dbf, 26eaed76, 3b9f1bb5; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: native/claude-sonnet-5-6
- Part B: accurate | errors: ...
- Lessons learned: JUDGEMENT: add lessons learned
<!-- closeout:end -->

Part B: accurate

Findings not accepted: `7a3ccab0` each topic exported for itself holds its own copy of its state, which is what a standalone export is for. `04f8daf2` Part A asks for texts with du and tu; an app with formal German uses the existing variant switch of the package. `47c1a62b` a first password for an account without one is an explicit non-goal (DCM-AUTH-18). Outside the ledger: the UI lens note that it did not judge prototype parity is covered by the V rows.

Built differently from or left out of the Envelope:
- The two-step row shows «Passkey», not «Aus», for an account with a passkey and no authenticator app: the server asks for the passkey as the second step after the password.
- Part A, in scope, still names «the calls for ... the first password»; the non-goals exclude a first password, so only the two connection calls exist.
- The statement texts of an app stand in the opened profile row only without a `PrivacyProvider`; `showProfileStatements={false}` hides them, as on the old page.
- The privacy choice does not change on arrow keys (they move the focus); click and Space select.
- Without authenticator apps the security notices lead to the passkeys row.

Review rounds: two, with all four lenses as native last resort (codex quota hold, Claude subscription at the weekly worker limit, Claude API above its pace, Gemini routes not installed). No blocker in either round. Round 1 findings were fixed in one writer pass before the closing round. Of the closing round, three defects were fixed in a last writer pass and the rest is in `work-orders/carried.md`, plus one note of the Orchestrator on the arrow keys.

Self-check of the edit after the closing review: three small fixes of reviewed findings (`746a86bd` statement texts in the profile row, `95483380` arrow keys, `381217bf` notice target), with their tests, texts, CHANGELOG and README lines. Inspected by the Orchestrator; no permission, data contract or existing export changes. Rerun afterwards: affected set GREEN 32/32 (341 tests), acceptance 12 of 12 pass with fresh captures at 375 and 1280 px.

Lessons learned: a preview row for a state the prototype does not draw needs a written text in the Envelope; «keeps» items without a drawing were the one requirement the first pass and the first review round both missed.