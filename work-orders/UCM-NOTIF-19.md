# UCM-NOTIF-19 — Notification settings with a few switches, bell with groups

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person sets with a few switches what reaches them outside the app, and sees in the bell at a glance what is to be done and what is new. Today the settings page shows three choices for every pair of category and channel plus lists about the reach of each type, and the bell is one plain list.
- Expected outcome, both opt-in; without the new inputs both components look and behave as with 5.1.0:
  - **Simple settings.** An app can show `NotificationSettings` as a short list of rows. It names the rows and the pairs behind them; label and help text come from the app.
    - A row can be a switch for one pair, for example e-mail for important messages. The switch shows the effective state and stores an own choice, on or off.
    - One row is push on this device, with the present behaviour: asking the browser, the hint for iPhone and iPad, the case that the device belongs to another account. When push is on, the choice to show the content in the push stands under it. When the browser blocks push, the row says so and how to allow it.
    - A row can be a selection for one category with the values only in the app, also by push, also by e-mail, push and e-mail. If a value with push is chosen while push is off on this device, a hint says so and offers to switch it on.
  - **Saving.** Every change is stored at once and confirmed with Gespeichert. If storing fails, the row returns to its former state and an error says so. Rows are not usable while they are being stored.
  - **Bell with groups.** An app can have the bell show the reminders under Zu erledigen and the other messages under Neues; an empty group is left out. An entry shows a mark while it is unread, its title, the context line and a line with the due date (Fällig am …) or the age (Heute, Gestern, date).
  - **Way to the settings.** The bell can carry a button with a gear that leads to a target of the app, and a button to close it. Without entries it says Du bist auf dem neusten Stand.
  - **Languages and access.** Own texts in German, English and French. Everything is usable with the keyboard, each control has a name, the groups are announced as headings.
  - **Released** as minor version 5.2.0.
- Existing capabilities: the matrix endpoint with `effective_enabled`, the push handling of `NotificationSettings`, the feed of `NotificationsProvider` with loading of further pages, marking and errors.

## Scope + non-goals
- In scope: `NotificationSettings`, `NotificationBell`, their translations, tests and types, `CHANGELOG.md`, the version bump.
- Decided by the operator: the page of a person shows only a few switches; the pairs behind them are not explained there.
- The rendered result at 375 and 1280 px is accepted in the first app, with JG-NOTIF-31 and its prototype.
- Explicit non-goals / do-not-touch: the present full page and the present bell for the other apps; the provider, the feed requests and the identity handling (UCM-NOTIF-15, UCM-NOTIF-17); the service worker; other settings pages.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (new opt-in presentation behind a minor release).
- Effort: 5/10.
- Precondition: DCM-NOTIF-36 is published (due date and context line in the feed). The bell works without them for a server that does not deliver them.
- Follow-up: JG-NOTIF-31 pins this version.

## Risks
- A switch must never show on while the message does not arrive. It follows `effective_enabled` of the server, and for push also the subscription of this device.
- Two quick changes one after the other must not leave an older answer on the page.
- The present page changes nothing for apps that do not opt in; its tests stay as they are.

## Required evidence
- T1 `tests/NotificationSettingsRows.test.jsx`: a switch from the effective state, own choice stored, failure with return to the former state, the selection with its four values, the push row (off, on with content choice, blocked, iPhone hint, device of another account), the hint when push is off here, keyboard. `tests/NotificationSettings.test.jsx` stays green unchanged.
- T2 `tests/NotificationBellGroups.test.jsx`: both groups and one alone, unread mark, context, due date and age in German and English, entries without them, gear and close, empty text, loading further pages and the error. `tests/NotificationBell.test.jsx` stays green unchanged.
- T3 `tests/notificationsExports.test.js`: the exports and types of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Settings: `src/notifications/NotificationSettings.jsx:44` (reach labels), `:58` and `:65` (browser support, iPhone and iPad), `:73` (component, no props today), `:78` onwards (state, matrix, push, preview, subscriptions).
- Requests: `src/notifications/api.js` (`getNotificationChannelMatrix`, `patchNotificationChannelChoice`, preferences, push subscription).
- Matrix answer per pair: `category`, `channel`, `label`, `choice` (`inherit`, `enabled`, `disabled`), `effective_enabled`.
- Bell: `src/notifications/NotificationBell.jsx:19` (prop `resolveLink`), `:28` (click), `:54-84` (title, mark all, entries, errors, further pages); feed from `src/notifications/NotificationsProvider.jsx` and `feedApi.js`.
- Feed entry: `category` (`todo` for reminders), `content` (`title_key`, `body_key`, `params`, `link`, texts), `created_at`, `seen_at`, and from DCM-NOTIF-36 the due date and the context line.
- Translations: `src/i18n/notificationsTranslations.ts` (de, en, fr and further languages of the file).
- Package: exports in `src/index` and `tests/notificationsExports.test.js`; `package.json`, `CHANGELOG.md`.
- Existing tests: `tests/NotificationSettings.test.jsx`, `tests/NotificationBell.test.jsx`, `tests/NotificationsProvider.test.jsx`, `tests/notificationFeedContract.test.js`, `tests/notificationInboxLifecycle.test.jsx`, `tests/notificationIdentityIsolation.test.jsx`.
- Look for orientation (read only): `jg-ferien/work-orders/assets/app-prototype.html`, scenes `#jg-notif-31-konto`, `#jg-notif-31-kontopush`, `#jg-notif-31-kontogesperrt`, `#jg-notif-31-glocke`, `#jg-notif-31-glockeleer`.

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

Affected set; acceptance protocol `work-orders/UCM-NOTIF-19.acceptance.json`. No V rows: the package has no page of its own; the look is judged in JG-NOTIF-31.

## Register + commit

Row UCM-NOTIF-19. The push to `main` publishes 5.2.0 (minor release, normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-22 (message "Kern hier starten" in the Expertenchat, in answer to the question whether all four orders DCM-NOTIF-36, UCM-NOTIF-19, JG-NOTIF-31 and JG-NOTIF-32 are approved); implemented on this computer, after DCM-NOTIF-36 is published.

## Completion

- Built as in Part A, released as 5.2.0. Implementation and fix passes: claude_subscription/sonnet; Orchestrator edits: single lines only.
- Beyond the Envelope: the grouped bell calls the feed's existing `refresh()` on open when an entry has no category (live-pushed entries carry none), so that reminders stand under "To do". Provider and feed requests are unchanged.
- Push-channel switch while push is off on this device: it shows off; a click turns push on and stores no choice.
- Self-check after the closing review round (small edits inside reviewed findings): the push row stays unavailable until the device check has answered (one line in `NotificationSettingsRows.jsx`), one test waits for its button, and two changelog sentences. Affected tests (14 files, 148 tests) and T1-T3 rerun green afterwards.

<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-NOTIF-19-T1 | T | pass | 2026-12-22 19:17 | .claude/scratch/acceptance-UCM-NOTIF-19 @84c701c+f930b5d9; scope frontend, 2 tests, batched x3; shared batch wall 12.62s; reported test time 3.26s; files/classes: tests/NotificationBell.test.jsx 0.37s, tests/NotificationBellGroups.test.jsx 0.55s, tests/NotificationSettings.test.jsx 0.80s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/notificationsExports.test.js 0.00s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-NOTIF-19-T2 | T | pass | 2026-12-22 19:17 | .claude/scratch/acceptance-UCM-NOTIF-19 @84c701c+f930b5d9; scope frontend, 2 tests, batched x3; shared batch wall 12.62s; reported test time 3.26s; files/classes: tests/NotificationBell.test.jsx 0.37s, tests/NotificationBellGroups.test.jsx 0.55s, tests/NotificationSettings.test.jsx 0.80s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/notificationsExports.test.js 0.00s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-NOTIF-19-T3 | T | pass | 2026-12-22 19:17 | .claude/scratch/acceptance-UCM-NOTIF-19 @84c701c+f930b5d9; scope frontend, 1 tests, batched x3; shared batch wall 12.62s; reported test time 3.26s; files/classes: tests/NotificationBell.test.jsx 0.37s, tests/NotificationBellGroups.test.jsx 0.55s, tests/NotificationSettings.test.jsx 0.80s, tests/NotificationSettingsRows.test.jsx 1.54s, tests/notificationsExports.test.js 0.00s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 14 green 14 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-NOTIF-19/frontend.json)
- Acceptance: 3 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-NOTIF-19.md, acceptance block)
- Review: claude/haiku · lenses: requirements, engineering, tests, ui_review · 91 raised · 34 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-NOTIF-19-r1/collected.json, .claude/scratch/review-UCM-NOTIF-19-r2/collected.json)
- Findings not accepted: 6fdb62ed none-for-rejected incorrect; 4596d9f1 none-for-rejected by_design; 0f3e818c none-for-rejected incorrect; e4d70241 none-for-rejected incorrect; 3a7b89a5 none-for-rejected incorrect; 35fecf0a none-for-rejected out_of_scope; 4ab2cff4 none-for-rejected incorrect; 62434d56 none-for-rejected out_of_scope; cfc56532 none-for-rejected by_design; 19ea9b2c none-for-rejected by_design; f5faaf74 none-for-rejected other; 30cf290f none-for-rejected by_design; b0feafb8 none-for-rejected incorrect; 4756b730 none-for-rejected incorrect; 090d5baf none-for-rejected other; 75e14205 none-for-rejected incorrect; 2b7838af none-for-rejected incorrect; 78525c8e none-for-rejected by_design; 0d3d7c55 none-for-rejected by_design; 277f1d50 none-for-rejected by_design; 4d53883c none-for-rejected by_design; 7a2e75ae none-for-rejected by_design; 63ea916d none-for-rejected by_design; aedcf7ba none-for-rejected incorrect; 38264358 none-for-rejected by_design; 6f81c3fc none-for-rejected by_design; 42903949 none-for-rejected incorrect; a9125ca9 none-for-rejected incorrect; bbea0f78 none-for-rejected by_design; 555356cc none-for-rejected incorrect; 4426e4ef none-for-rejected by_design; 14fc471d none-for-rejected by_design; 2d00afd7 none-for-rejected by_design; 38a1f2ad none-for-rejected incorrect; 2cbf35eb none-for-rejected by_design; 14b9196d none-for-rejected out_of_scope; 52e9ec74 none-for-rejected out_of_scope; 8fa37534 none-for-rejected by_design; 6cbca141 none-for-rejected by_design; c3534dc0 none-for-rejected other; 0891a0d2 none-for-rejected other; fb7a3ce4 none-for-rejected by_design; 81f7c490 none-for-rejected other; 28f856b8 none-for-rejected incorrect; 9423eb46 none-for-rejected already_handled; eab58078 none-for-rejected other; 218e96dd none-for-rejected incorrect; 3f072a3e none-for-rejected other; eec69bfc none-for-rejected by_design; 6c7ce63e none-for-rejected by_design; fe1f744e none-for-rejected by_design; 15bcbbf3 none-for-rejected by_design; 2a196013 none-for-rejected other; 1e025363 none-for-rejected by_design; 98f09f27 none-for-rejected other; 8b9aae83 none-for-rejected by_design; 57263c71 none-for-rejected incorrect Reasons: "incorrect" - the translation keys, the API export and the Gate record exist, types are not shipped, the full page's enable and disable are covered; "by_design" - reload on open keeps the loaded pages, the due text mirrors the server, the off state while unknown is deliberate, the extraction is covered by unchanged tests; "out_of_scope" - full settings page and the 409 subscription, both carried.
- Carried: opened 16cfe178, 84b58248, 9e6b2229, db976a7a, 43f27db3; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: claude/haiku
- Part B: accurate
- Lessons learned: the brief should say what a push switch does while push is off here and that tests must wait for the device check; lenses reported missing keys and exports that live in unchanged files the diff does not carry.
<!-- closeout:end -->