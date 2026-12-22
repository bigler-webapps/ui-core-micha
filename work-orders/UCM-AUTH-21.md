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

## Completion
