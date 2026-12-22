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
