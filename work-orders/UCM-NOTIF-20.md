# UCM-NOTIF-20 — Push on this device ends with the sign-out

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a device shows push messages only of the account that uses it. Today the subscription of the browser outlives the sign-out: the messages of the previous account keep arriving, with a preview of their content, and the next person gets "already associated with another account" and cannot stop them.
- Expected outcome, with a minor version and no change of the server:
  - **Signing out** ends push on this device: the account no longer lists the device, the browser drops its subscription, and the messages of the app that are still shown on the device disappear.
  - **The same person signs in again** on this device: push is on again without a question, if it was on for this account when signing out and the browser still allows it.
  - **Another person signs in** on a device that still holds a subscription of somebody else (for example because the session of the earlier person had only expired): that subscription ends at once and the shown messages disappear. The person can switch push on for the own account with one attempt, without the conflict message.
  - **An expired session without a sign-out** changes nothing: the messages keep arriving until another person signs in.
- Existing capabilities: the sequences to switch push on and off (`pushDevice.js`), the pending sign-out that is sent later, the server routes to list, save and remove a device. The server drops a device whose push service answers `410`. Gustav has an own version of the sign-out part (`releasePushDevice` in `frontend/src/services/gustavNotifications.js`), a working example.

## Scope + non-goals
- In scope: the shared sign-out and sign-in, the push sequences, the onboarding step for push (it has its own copy of the sequence and uses the shared one afterwards), tests, `README.md`, `CHANGELOG.md`, version bump.
- Decided by the operator 2026-12-28: on again for the same person after signing in; an expired session keeps push until another person signs in; shown messages are removed as well.
- Rules, decided:
  - The sign-out always succeeds. A failure or a missing answer of any push step is ignored and shows no message, and the request that ends the session starts at most two seconds after the person signed out. The local steps run without a network too.
  - The device is removed from the account while the session still exists. Browser and server are handled independently: if one fails, the other still ends the messages.
  - For switching on again the device keeps only the internal number of the account, in the storage of the browser, and only if push was on for this account at the sign-out. It is removed when push is on again, when another account signs in, and when the account is deleted. Nothing is kept at the deletion of an account.
  - Switching on again never opens a permission question and changes no choice of the account: if push was switched off for the account meanwhile, it stays off. If it fails for lack of a network, the next start tries again; if the browser refuses, push stays off.
  - Whether a subscription belongs to somebody else is decided only by a successful list of the server, never by a failed request.
  - A device without a push subscription and without a kept number causes no additional request, at the start or at the sign-out.
  - A refused save (`409`) when switching push on drops the old subscription and tries once more with a new one. The conflict message remains only if that fails too.
- Replaces / removes: the copy of the push sequence in the onboarding step.
- Deliberately keeps: the look and the texts of the settings and of the onboarding step, all exports and their signatures, the service workers.
- Explicit non-goals / do-not-touch: the server; ending push on other devices of the account; the switch on the full settings page (finding 16cfe178); the own sign-out of apps (Gustav keeps its version until its next pin, both together do no harm; kerzenziehen offers no push).
- Carried: 84b58248 (UCM-NOTIF-19)

## Tier · precondition / gate
- Tier: 3 (who receives the content of messages, and a step inside the sign-out).
- Effort: 4/10.
- Precondition: none.

## Risks
- **The sign-out must not hang.** `navigator.serviceWorker.ready` never resolves in an app without a service worker; the present registration has to be asked for instead, and every step needs a limit in time.
- **A refused request during the sign-out** (session already ended elsewhere) must not lead to a message, a redirect or a dialog.
- **Order of events:** signing out and straight in again, also as another person, and two open windows. A late step of the sign-out must not end the push of the new sign-in.
- **Safari** may refuse to subscribe without a click. Push then stays off and can be switched on in the settings.
- **Display:** a page that reads the state at the start must not go on showing push as on after the foreign subscription was dropped.

## Required evidence
- T1 `tests/pushSignOut.test.jsx` (new): sign-out with push on (removed on the server before the session ends, dropped in the browser, shown messages closed); each step failing or never answering, the sign-out still completes in time; without a network; without a service worker; without push no additional request; a pending sign-out sent later; deleting the account keeps no number.
- T2 `tests/pushSignIn.test.jsx` (new): same account, on again without a question and without a changed choice; browser permission withdrawn; choice switched off meanwhile; failed for lack of a network, then the next start; another account, foreign subscription dropped and number removed; list fails, nothing changes; expired session, nothing changes; out and in again at once, also as another person.
- T3 `tests/BrowserPushStep.test.jsx`, `tests/NotificationSettings.test.jsx`, `tests/NotificationSettingsRows.test.jsx`: `409`, then a new subscription; `409` twice shows the conflict message.
- T4, existing and unchanged: `tests/AuthContext.test.jsx`, `tests/authBootstrap.test.jsx`, `tests/myAccountDeletion.test.jsx`, `tests/offlineStore.test.js`.
- No browser row: nothing visible changes on a page, and real push needs a push service that the preview page does not have.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Push on this device: `src/notifications/pushDevice.js` (on, off, does it belong to the account); routes in `src/notifications/api.js:42-55`.
- Users of the sequences: `src/notifications/useNotificationRows.js:142-180`, `src/notifications/NotificationSettings.jsx:158,186-257`, `src/onboarding/steps/BrowserPushStep.jsx:58-88` (own copy).
- State of push at the start: `src/onboarding/OnboardingProvider.jsx:111-116,199-212`.
- Sign-out: `logout` in `src/auth/AuthContext.jsx:313`; `src/auth/pendingSignOut.js` (sent later, from the start, `refreshUser`, the `online` event and the offline probe); `logoutSession` in `src/auth/authApi.jsx:91`.
- Who is signed in: `login` in `src/auth/AuthContext.jsx:275`, both ways of the start (`initSeparateAuth`, `initAuth`), `refreshUser`. Outdated answers: `sessionEpoch` (UCM-AUTH-29).
- Refused sessions, which must not end push: `src/auth/apiClient.jsx:164`, `isSessionRefusal`.
- Deleting the account: `src/account/AccountDeletionSettings.jsx:187` calls `logout` after the account is gone.
- Import rule: `src/offline/data/sessionHook.js` has no imports on purpose.
- Shown messages: `getNotifications()` of the service worker registration.
- Server, for reading only: `PushSubscriptionView` in `django-core-micha/src/django_core_micha/notifications/views.py:69` (`409` for the device of another account, `DELETE` with `endpoint`).
- Notes for apps: `README.md`, no section on push yet.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 3 with frontend: requirements, engineering, tests, `ui_review`, `sec_review`. Questions for the security lens: can a message of an account still reach the device after its sign-out if one of the steps fails; can a late step end or start push for the wrong account; what stays in the storage of the browser.

## Verification

Affected set; acceptance protocol `work-orders/UCM-NOTIF-20.acceptance.json`. Real push has not been checked by this order: name that in the completion report, the first app with the new pin checks it on staging.

## Register + commit

Row UCM-NOTIF-20. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm and report the version. The changelog names what the browser keeps, for the privacy statements of the apps.

## Gate record

Gate #1 approved by the operator 2026-12-28 (chat "AUTH-Aufgaben koordinieren", answer "Freigeben und starten" to the question "UCM-NOTIF-20 freigeben und starten?"; text as of 9f1473e).

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-NOTIF-20-T1 | T | pass | 2026-12-28 23:10 | .claude/scratch/acceptance-UCM-NOTIF-20 @44bcc23+b596c45a; scope frontend, 1 tests, batched x4; shared batch wall 7.17s; reported test time 12.73s; files/classes: tests/AuthContext.test.jsx 2.64s, tests/BrowserPushStep.test.jsx 0.26s, tests/NotificationSettings.test.jsx 0.99s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/authBootstrap.test.jsx 0.46s, tests/myAccountDeletion.test.jsx 2.65s, tests/offlineStore.test.js 2.97s, tests/pushSignIn.test.jsx 0.59s, tests/pushSignOut.test.jsx 0.63s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-NOTIF-20-T2 | T | pass | 2026-12-28 23:10 | .claude/scratch/acceptance-UCM-NOTIF-20 @44bcc23+b596c45a; scope frontend, 1 tests, batched x4; shared batch wall 7.17s; reported test time 12.73s; files/classes: tests/AuthContext.test.jsx 2.64s, tests/BrowserPushStep.test.jsx 0.26s, tests/NotificationSettings.test.jsx 0.99s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/authBootstrap.test.jsx 0.46s, tests/myAccountDeletion.test.jsx 2.65s, tests/offlineStore.test.js 2.97s, tests/pushSignIn.test.jsx 0.59s, tests/pushSignOut.test.jsx 0.63s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-NOTIF-20-T3 | T | pass | 2026-12-28 23:10 | .claude/scratch/acceptance-UCM-NOTIF-20 @44bcc23+b596c45a; scope frontend, 3 tests, batched x4; shared batch wall 7.17s; reported test time 12.73s; files/classes: tests/AuthContext.test.jsx 2.64s, tests/BrowserPushStep.test.jsx 0.26s, tests/NotificationSettings.test.jsx 0.99s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/authBootstrap.test.jsx 0.46s, tests/myAccountDeletion.test.jsx 2.65s, tests/offlineStore.test.js 2.97s, tests/pushSignIn.test.jsx 0.59s, tests/pushSignOut.test.jsx 0.63s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-NOTIF-20-T4 | T | pass | 2026-12-28 23:10 | .claude/scratch/acceptance-UCM-NOTIF-20 @44bcc23+b596c45a; scope frontend, 4 tests, batched x4; shared batch wall 7.17s; reported test time 12.73s; files/classes: tests/AuthContext.test.jsx 2.64s, tests/BrowserPushStep.test.jsx 0.26s, tests/NotificationSettings.test.jsx 0.99s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/authBootstrap.test.jsx 0.46s, tests/myAccountDeletion.test.jsx 2.65s, tests/offlineStore.test.js 2.97s, tests/pushSignIn.test.jsx 0.59s, tests/pushSignOut.test.jsx 0.63s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 14 green 14 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-NOTIF-20/frontend.json)
- Acceptance: 4 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-NOTIF-20.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 30 raised · 30 accepted · worst accepted: blocker (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-NOTIF-20-r1/collected.json, .claude/scratch/review-UCM-NOTIF-20-r1-patch-delta/collected.json)
- Findings not accepted: none [Judgement: none needed, all accepted]
- Carried: opened 4370b025, ebb4a036, f4508ac8; resolved 84b58248 (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: errors: `isSessionRefusal` is in `src/offline/data/sessionHook.js`, not `src/auth/apiClient.jsx:164` (found by the Orchestrator)
- Lessons learned: a Claude writer needs the real source paths as `--own-path` (one dispatch with only the WO file had to be stopped and relaunched); the test list takes few additions, so name the test files in the fix brief; a delta patch must lie in `.claude/scratch/`.
<!-- closeout:end -->

Notes:

- Carried 84b58248 resolved: a `409` while switching push on now drops the old subscription, closes the shown messages and tries once more with a new one; the conflict message remains only if that fails too.
- Self-check after the delta review: one guard before the second subscribe in `subscribeAndSave` (finding b72112e3) with its test in `tests/pushSignIn.test.jsx`, and one sentence each in `README.md` and `CHANGELOG.md` (the kept number is also removed when push is switched off on the device). Affected tests green afterwards.
- Deviation: the fix worker created three test files that are not on the test list; the Orchestrator moved their cases into listed files and removed the three files.
- Not checked: real push with a push service. The first app that takes this version checks it on staging.