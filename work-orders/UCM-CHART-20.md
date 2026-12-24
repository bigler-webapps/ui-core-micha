# UCM-CHART-20 - The page that shows how an app is used

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: DCM-ACT-2 counts how many people use an app and its areas. There is no view for it, and no simple way for an app to report that an area was opened.
- Expected outcome: An app places one component and gets the whole page: number, history, comparison, areas and the window of one object. A second small part reports that an area was opened. jg-ferien uses both first (JG-UX-88); no other app changes.
- Existing capabilities: `BarChart` with axes, tooltip and language, the empty and failed states and the window of the core, the calls with protection against foreign sites. The look is drawn: `jg-ferien/work-orders/assets/app-prototype.html@c6ef7eed`, scenes `jg-ux-88-*`.

## Scope + non-goals
- In scope, binding criteria:
  - **F01** The number: people of the chosen span in large type, below it how many more or fewer than in the same time before. Without a complete time before it says since when the app counts. Exactly the same number says so in words.
  - **F02** Woche, Monat, Jahr as one choice, Monat first. Each shows its own number and bars: per day for the first two, per month for the year with the average. The choice stays while the page is open.
  - **F03** The chart: one colour, a scale from zero in whole people, few labels that never overlap at 375 px, today and the present month recognisable as unfinished in the tooltip. A day that was not counted differs from a day without anybody. A screen reader gets the values.
  - **F04** Comparison: one row per object with name, date, number, a bar in relation to the largest, and the words of the app about the expected people. A button adds the objects that are over. The app gives heading, order and words.
  - **F05** Areas: a bar and a number per area, six at first and the rest by a button.
  - **F06** One object: tapping a row opens a window with its numbers and areas, and with the button the app gives.
  - **F07** Loading, nothing counted yet and a failed load are three different states. A failed load offers to try again and never looks like zero. An answer that arrives late never replaces a newer choice.
  - **F08** Reporting: the app names scope and area, and one call goes out when an area is shown for the first time on a day in this window of the browser, also if the page draws itself several times. Switching the area reports the new one. A failure is silent and is not repeated in a loop. Without sign-in nothing is sent.
  - **F09** Below stands that only signed-in people are counted and that the page shows numbers, never names; the app can change this sentence.
  - **F10** Texts in German (du), English, French and Swahili with correct singular and plural. Colours, type and spacing come from the theme of the app.
- Explicit non-goals / do-not-touch:
  - No word, area or address of a certain app in the core. No file to download, no free choice of a period.
  - No change of the present charts and their defaults.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (additive parts with new logic, no change of a default). Effort: 4/10.
- Precondition: DCM-ACT-2 is published; its answers are the contract.

## Risks
- The chart library is large. The page must come with the entry for charts and must not reach apps that do not use it.
- A report sent with each drawing of the page would load the server. F08 is checked by counting calls.

## Required evidence
- T1 `tests/activityOverview.test.jsx` (new): F01 to F07, F09 with full, first-day, empty and failed answers, late answers, singular and plural, keyboard, 375 px.
- T2 `tests/activityVisit.test.jsx` (new): F08: drawn twice, area changed and changed back, new day, failure, not signed in.
- T3 `tests/chart-api-census.test.js`, `tests/i18nAggregate.test.js`, `tests/i18nGermanVariant.test.js`, `tests/BarChart.test.jsx`: F10 and nothing else changed.
- No V rows: the look is judged in JG-UX-88 with the texts of the app.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Read at `main` aef53fd7 (version 5.9.2).
- Charts: `src/components/charts/{BarChart,ChartFrame}.jsx`, `src/components/charts/{chartDefaults,chartLabels,formatters,palette}.js`; rules in `docs/CHART-LAYOUT.md`.
- Entries: `src/entries/charts.js` (`./charts` in `package.json`), `src/index.js` without the chart library.
- Texts: `src/i18n/chartsTranslations.ts` (de, fr, en, sw).
- Tests: `tests/chart-api-census.test.js` lists the public parts of the charts; `tests/i18nAggregate.test.js`, `tests/i18nGermanVariant.test.js`.
- Documentation: JSDoc, `README.md`, `CHANGELOG.md`; the entry in `webapp-management/SHARED_CAPABILITIES.md` follows with the landing.
- Contract: `django_core_micha.activity` after DCM-ACT-2.
- First consumer (read only): `jg-ferien/frontend/src/hooks/useActivityHeartbeat.js`, `jg-ferien/frontend/src/api/activityApi.js`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`; two implementers (feature, tests).

## Review routing

Tier 2 with new logic and frontend: requirements, engineering, tests, `ui_review`. No security review.

## Verification

Affected set; acceptance protocol `work-orders/UCM-CHART-20.acceptance.json`.

## Register + commit

Row UCM-CHART-20, short title "Aktivität: Ansicht und Zählung". The push to `main` publishes the next minor version (normal flow). Confirm the release on npm; it can take some minutes to appear.

## Gate record

Gate #1 approved by the operator 2026-12-24 ("Ja, freigeben", Expertenchat UX-Audit, one release for DCM-ACT-2, UCM-CHART-20, JG-UX-88, JG-UX-89, JG-UX-90 and JG-PWA-1)

## Completion
