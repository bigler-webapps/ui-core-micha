# UCM-PWA-1 - Apps that open and stay useful without a network

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: Cinevia, Gustav, kira, maana and spesix each keep the app on the device in their own way, and Cinevia has its own queue for actions. The hard parts are the same everywhere: nobody may stay on an old version, and nothing may stay behind for the next person.
- Expected outcome: An app switches on one shared part and gets: opening without a network, content saved per account, a queue for actions, and the calm notices for it. What is saved and what may be done without a network stays a decision of the app. jg-ferien is the first (JG-PWA-1); an app that does not switch it on notices nothing.
- Existing capabilities: the worker for push messages, which apps copy into their own files; the recovery when a part of the app can no longer be loaded; card, window and button of the theme. DCM-PWA-1 delivers the worker, switches off and applies actions once. The look is drawn: `jg-ferien/work-orders/assets/app-prototype.html@c6ef7eed`, scenes `jg-pwa-1-*`.

## Scope + non-goals
- In scope, binding criteria:
  - **F01** Opt-in: without switching it on nothing is registered, saved or shown, and no app gets larger. The file of the worker for push messages stays unchanged for all who copy it.
  - **F02** Opening: the app opens without a network from the home screen and from each of its own addresses. With a network it is always the current one. If the page gets no answer for five seconds, the saved one opens and is replaced as soon as the answer comes. A refusal of the server is a refusal, not a missing network.
  - **F03** A new version: what is saved always belongs together. A version is taken over only when all of its parts are there; until then the former one stays whole. Nobody stays on an old version once there is a network, also with several windows open. A page of the app that arrives in place of a script is never saved.
  - **F04** The worker saves only the app itself, never an answer of the API, a file of a person or a page with personal content. The app names the parts that belong to it.
  - **F05** Content: the app saves content under a name of its own for the person who is signed in, and gets it back with the time from which it is. Files are possible. What is due to end at a day the app gives is not given out after it, also without a network.
  - **F06** Lack of room: the app says what matters more. The less important goes first, a half-saved piece never stands there as whole, and the app learns what is missing. If the browser allows no saving, the app works as without this part.
  - **F07** One account: saved content and waiting actions belong to one account and are invisible to every other. There is one call that removes everything of it; it works without a network, stops a saving that is running, and holds for all open windows. The sign-out of the shared sign-in uses it, and apps with their own sign-in can call it. The same happens when another person signs in and when the server no longer accepts the session.
  - **F08** Queue: an action waits with id, time and what it changes, survives closing the app, and is sent in order when the app is open with a network again, by one window only. Two actions on the same thing become the last one. If sending fails it keeps waiting; refused, overtaken and no longer there end the waiting, and the app learns which.
  - **F09** Network: a missing answer counts, not only what the device reports; the notice does not flicker with a short gap. Each part of a page can ask whether there is a network, how old its content is and how many actions wait.
  - **F10** Notices, as drawn: the bar with the time and the waiting actions; the window behind it, whose list the app gives; the card for a page or area that needs a network; the short message after reconnecting; and a way to show a button as not available now with its reason, by keyboard and to a screen reader too.
  - **F11** Switched off: a second file of the worker contains the push part and removes everything saved, by itself and without the page. Subscribed devices keep their push messages with every change between the files.
  - **F12** Texts in German (du), English, French and Swahili with correct singular and plural; the app gives the word for its actions, for example Häkchen.
  - **F13** A check for the tests of an app says whether its copied worker files are those of the installed version and whether it names parts that exist.
- Explicit non-goals / do-not-touch:
  - No sending while the app is closed, no download button, no map, no saving of all calls on its own.
  - No word, address or rule of a certain app. No new package.
  - Cinevia, Gustav, kira, maana and spesix are not changed; each can switch over when something is due there.
- Carried: none

## Tier · precondition / gate
- Tier: 3 (personal content on devices, and signing out must remove it). Additive; a minor release. Effort: 7/10.
- Precondition: DCM-PWA-1 is published; its answers and its switch are the contract.
- Rollback: an app that is live with this part is never put back by only removing the file; it switches off through DCM-PWA-1 first.

## Risks
- Main risk: a saved app that no longer lets go. A mistake here can keep the people of an app on an old version or a white page even with a network, and a corrected version reaches them only through the same worker. F02, F03 and F11 are the core of this order; F11 must work without anything else of it.
- Second risk: content stays for the next person on the device (F07).
- The files of a version disappear from the server with the next one. A version that was only half fetched must not be taken over (F03).

## Required evidence
- T1 `tests/offlineWorker.test.js` (new): F01 to F04, F11: first visit, new version whole and interrupted, two windows, slow answer, refusal, a page in place of a script, call of the API, change between the files with a subscribed device.
- T2 `tests/offlineStore.test.js` (new): F05 to F07: time, end, lack of room, no saving allowed, other account, removal without a network and during saving, second window.
- T3 `tests/offlineQueue.test.js` (new): F08: order, closed app, two windows, each answer, failure, two actions on the same thing.
- T4 `tests/offlineNotices.test.jsx` (new): F09, F10, F12, F13: each notice, keyboard, screen reader, short gap, singular and plural, 375 px.
- T5 `tests/notificationServiceWorker.test.js`, `tests/AuthContext.test.jsx`, `tests/i18nAggregate.test.js`, `tests/i18nGermanVariant.test.js`: nothing else changed.
- No V rows and no browser path: the look and the use without a network are judged in JG-PWA-1.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Read at `main` f775102 (version 5.9.2).
- Worker today: `src/notifications/serviceWorker/sw.js` (copied verbatim by the apps), its test `tests/notificationServiceWorker.test.js`, `sideEffects` in `package.json`; subscription: `src/notifications/pushDevice.js`.
- Sign-in and sign-out: `src/auth/AuthContext.jsx` (`logout`, answers for the present person), `src/auth/apiClient.jsx`. jg-ferien uses its own `frontend/src/AuthContext.jsx`.
- Recovery of missing parts: `src/utils/chunkLoadRecovery.js`. Check for the tests of an app: `src/testing/checkKitIntegration.js`.
- Entries: `src/entries/` with `exports` in `package.json`; `src/index.js`. Texts: `src/i18n/uiCoreTranslations.js` and a file per topic.
- Models (read only): `maana/frontend/public/sw.js` (whole versions, type of an answer, slow answer), `Cinevia/frontend/public/sw.js` (removal on sign-out), `Cinevia/frontend/src/modules/live/offlineQueue.js` (queue), `Gustav/work-orders/GUS-SEC-40.md` (refused session).
- First consumer (read only): `jg-ferien/frontend/vite.config.mts`, `jg-ferien/frontend/src/index.jsx`, `jg-ferien/frontend/public/sw.js`; its page is answered as not to be stored.
- Contract: `django_core_micha` after DCM-PWA-1.
- Documentation: JSDoc, `README.md`, `CHANGELOG.md`; the entry in `webapp-management/SHARED_CAPABILITIES.md` follows with the landing.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`; two implementers (feature, tests), launches along worker (F01 to F04, F11), storage and queue (F05 to F08), notices (F09, F10, F12, F13).

## Review routing

Tier 3 with frontend: requirements, engineering, tests, `ui_review`, `sec_review`. The security lens gets F03, F04, F05, F07, F08 and F11 by name.

## Verification

Affected set; acceptance protocol `work-orders/UCM-PWA-1.acceptance.json`.

## Register + commit

Row UCM-PWA-1, short title "Offline: öffnen, speichern, nachsenden". New prefix `PWA-*` in `WORK_ORDERS.md`. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm; it can take some minutes to appear.

## Gate record

Gate #1 approved by the operator 2026-12-24 (chat "Ja, freigeben" to the question naming DCM-PWA-1, UCM-PWA-1, JG-UX-91 and JG-PWA-1 including the browser test for offline).

## Completion


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-PWA-1-T1 | T | pass | 2026-12-24 16:21 | .claude/scratch/acceptance-UCM-PWA-1 @5e4b7e9+1c991b69; scope frontend, 1 tests, batched x5; shared batch wall 12.38s; reported test time 14.36s; files/classes: tests/AuthContext.test.jsx 0.40s, tests/i18nAggregate.test.js 0.05s, tests/i18nGermanVariant.test.js 0.09s, tests/notificationServiceWorker.test.js 0.01s, tests/offlineNotices.test.jsx 9.38s, tests/offlineQueue.test.js 0.72s, tests/offlineStore.test.js 2.86s, tests/offlineWorker.test.js 0.86s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-PWA-1-T2 | T | pass | 2026-12-24 16:21 | .claude/scratch/acceptance-UCM-PWA-1 @5e4b7e9+1c991b69; scope frontend, 1 tests, batched x5; shared batch wall 12.38s; reported test time 14.36s; files/classes: tests/AuthContext.test.jsx 0.40s, tests/i18nAggregate.test.js 0.05s, tests/i18nGermanVariant.test.js 0.09s, tests/notificationServiceWorker.test.js 0.01s, tests/offlineNotices.test.jsx 9.38s, tests/offlineQueue.test.js 0.72s, tests/offlineStore.test.js 2.86s, tests/offlineWorker.test.js 0.86s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-PWA-1-T3 | T | pass | 2026-12-24 16:21 | .claude/scratch/acceptance-UCM-PWA-1 @5e4b7e9+1c991b69; scope frontend, 1 tests, batched x5; shared batch wall 12.38s; reported test time 14.36s; files/classes: tests/AuthContext.test.jsx 0.40s, tests/i18nAggregate.test.js 0.05s, tests/i18nGermanVariant.test.js 0.09s, tests/notificationServiceWorker.test.js 0.01s, tests/offlineNotices.test.jsx 9.38s, tests/offlineQueue.test.js 0.72s, tests/offlineStore.test.js 2.86s, tests/offlineWorker.test.js 0.86s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-PWA-1-T4 | T | pass | 2026-12-24 16:21 | .claude/scratch/acceptance-UCM-PWA-1 @5e4b7e9+1c991b69; scope frontend, 1 tests, batched x5; shared batch wall 12.38s; reported test time 14.36s; files/classes: tests/AuthContext.test.jsx 0.40s, tests/i18nAggregate.test.js 0.05s, tests/i18nGermanVariant.test.js 0.09s, tests/notificationServiceWorker.test.js 0.01s, tests/offlineNotices.test.jsx 9.38s, tests/offlineQueue.test.js 0.72s, tests/offlineStore.test.js 2.86s, tests/offlineWorker.test.js 0.86s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-PWA-1-T5 | T | pass | 2026-12-24 16:21 | .claude/scratch/acceptance-UCM-PWA-1 @5e4b7e9+1c991b69; scope frontend, 4 tests, batched x5; shared batch wall 12.38s; reported test time 14.36s; files/classes: tests/AuthContext.test.jsx 0.40s, tests/i18nAggregate.test.js 0.05s, tests/i18nGermanVariant.test.js 0.09s, tests/notificationServiceWorker.test.js 0.01s, tests/offlineNotices.test.jsx 9.38s, tests/offlineQueue.test.js 0.72s, tests/offlineStore.test.js 2.86s, tests/offlineWorker.test.js 0.86s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate auth_translations: GREEN listed 1 green 1 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-PWA-1/auth_translations.json); gate frontend: INCOMPLETE listed 222 green 221 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-PWA-1/frontend.json); gate managed_picker: GREEN listed 5 green 5 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-PWA-1/managed_picker.json)
- Acceptance: 5 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-PWA-1.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 69 raised · 43 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-PWA-1-r1/collected.json, .claude/scratch/review-UCM-PWA-1-r1-patch-delta/collected.json)
- Findings not accepted: 87cf3fa4 none-for-rejected by_design; db70eae6 none-for-rejected by_design; d7ad68ce none-for-rejected incorrect; 9bd85f83 none-for-rejected by_design; d5319c47 none-for-rejected incorrect; 7af790a7 none-for-rejected by_design; 5a44e23d none-for-rejected other; 8561cabc none-for-rejected by_design; 1cf7d335 none-for-rejected by_design; c38a475f none-for-rejected other; 8011b146 none-for-rejected already_handled; f5eea9e2 none-for-rejected by_design; 2c2f066d none-for-rejected incorrect; 05f8b6b8 none-for-rejected by_design; d39546cd none-for-rejected by_design; 6bc50564 none-for-rejected by_design; dbed8841 none-for-rejected other; f1167a6c none-for-rejected incorrect; 62e3e65e none-for-rejected already_handled; f1f451fa none-for-rejected incorrect; 00620410 none-for-rejected by_design; 1c96f6ed none-for-rejected by_design; d9dd358a none-for-rejected duplicate; 0618cb2a none-for-rejected by_design; 2d129cc8 none-for-rejected by_design; 4cd4fa3f none-for-rejected duplicate [Judgement: add per-finding reason text]
- Carried: opened 44673dd4; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: accurate | errors: ...
- Lessons learned: JUDGEMENT: add lessons learned
<!-- closeout:end -->

### Orchestrator notes

Part B: accurate

**Release.** 5.11.0. New entries: `@micha.bigler/ui-core-micha/offline`, `/offline-vite` (build helper, Node only), `/offline-check` (test helper, Node only).

**What an app does (JG-PWA-1).**
- Copy the three files from `node_modules/@micha.bigler/ui-core-micha/dist/notifications/serviceWorker/` verbatim into `public/`: `sw.js`, `sw-offline.js`, `sw-offline-off.js`.
- Server: django-core-micha 5.7.0 delivers the chosen file at `/sw.js`; `DCM_OFFLINE_SAVING` unset gives `sw.js`, `True` gives `sw-offline.js`, `False` or an invalid value gives `sw-offline-off.js`. Check `django-core-micha/docs/design/offline.md`.
- Build: add `offlineManifestPlugin` from `/offline-vite` to the Vite configuration.
- Start: call `enableOffline()` once; place `<OfflineNotice actionWord={...} items={[...]} />`.
- Use: `saveContent`, `getContent`, `enqueueAction` (`url` is a path of the app's own origin; a result `queued: false` means the app sends the request itself), `OfflineNeedCard` / `NeedsNetwork` / `OfflineButton`.
- Account: an app with its own sign-in (jg-ferien has one) calls `setOfflineAccount(id)` when a person is known and `removeOfflineData()` at sign-out. Without a network the app restores who is signed in from `getSavedAccount()`; the shared `AuthContext` shows no user offline.
- Test: `checkOfflineSetup` from `/offline-check`; when the app uses the kit integration check, `OFFLINE_KIT_SX_REGISTRY` covers the theme values of this part.

**To check in the browser (JG-PWA-1), at 375 and 1280 px against the scenes `jg-pwa-1-*`.** Opening without a network from the home screen and from each own address; a new version takes over with several windows open; a page answered only after five seconds opens from the saved one and is replaced; the saved page keeps its security headers; sign-out removes everything saved; an action queued offline is sent once, and the refused, overtaken and gone messages read well; switching off with `DCM_OFFLINE_SAVING=False` removes everything saved while push keeps working.

**Behaviour an app should know.**
- The first visit can report a new version and reload once; input not yet saved on the page is lost then.
- The sign-out hook loads its data part lazily, so a consuming build gets one extra chunk.
- The Swahili texts have not been read by a native speaker.

**Evidence beyond the records.**
- Whole suite on the final tree: frontend 2658 tests, 0 failures; auth_translations 23, 0; managed_picker 82, 0 (`.claude/scratch/tests-ui-core-micha-20261224-162232`).
- The frontend gate reads `INCOMPLETE` only because of the entry `vitest unhandled errors` from the first run of this order. The gate never drops an entry without a source path; no later run reported an unhandled error. This is a shortcoming of the test tool, not of a test.
- The tool's tests lens got a diff cut off inside `offlineNotices.test.jsx`. A supplementary read-only native review (`reviewer`, sonnet, the author's model family, not in the tool records) covered the test files: 10 findings, all fixed.
- The second review's patch left out `work-orders/register.jsonl`.
- The last fixes (second review and supplementary review) are self-checked and tested, as the one-round rule allows.
- Implementers had no shell: hook coverage unverified.
- No prototype side-by-side (no V rows); `ui_review` reported `DESIGN CONTEXT INCOMPLETE: anchor_not_found`.
- Slip by the Orchestrator: one `git checkout HEAD -- src/theme/kitSxRegistry.js`, a form the canon forbids. It discarded only this order's own change made minutes before; nothing else was lost.

**Why findings were not accepted.**
- By design: the reload message before the new version is installed (the former version stays whole and the window reloads network-first); pruning before install; the off worker repeating a cut-short removal instead of leaving no leftovers at once; keeping all response headers of the saved page so its security headers stay; no second path check when sending, since only `enqueueAction` writes the queue and this is the first release; the test helper following links inside the app's own build; reserved prefixes written percent-encoded in the app's own `include` list (the check reports them, the build helper does not).
- Judged not worth a change: file size, prefix case and encoding in the worker, address handling of saved files, a theoretical dispatch race, a blocked database deletion, a sign-in answer without a user, browsers without `indexedDB.databases`, suffix stripping in the check, the opacity of the unavailable button, the message's time-out counting as read, a live region on the bar, one French wording.
- Incorrect or already handled: cancelled requests in the queue, a refusal by the token endpoint (the token call never rejects), a tooltip warning for unblocked buttons.

**Lessons learned.**
- `ensureCsrfToken()` catches its own errors; code around it that expects a rejection is dead. The first review round proposed it and it was accepted unchecked.
- A quota test against the fake storage has to count the whole stored entry, not only its data.
- Test files written by a worker without a shell need one run before they count for anything.
- The package build adds `"use strict"` to the worker files in `dist`; apps copy those.