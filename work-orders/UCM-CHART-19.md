# UCM-CHART-19 — A scatter chart with an empty series no longer blanks the page

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: a scatter chart (points on two axes) shows what it has, also when a series has no points.
- Expected outcome:
  1. A series without points, with `data` missing or empty, causes no error. The other series are drawn as usual.
  2. If no series has points, the chart shows its axes without points, at its normal height.
  3. The colours of the other series do not change when one series becomes empty. The empty series is not listed in the legend.
  4. When points arrive later, the series appears without a reload.
  5. Clicks and tooltips refer to the right point also when an empty series stands before it.
- Existing capabilities: none found; hram protects several of its charts itself.

## Scope + non-goals
- In scope: `ScatterChart`, tests, `CHANGELOG.md`, version bump (with the package).
- Carried: none
- Non-goals: other chart types, a text for empty charts, removing the protection in hram, a new version of the chart library.

## Tier · precondition / gate
- Tier: 3 (raised by the operator, see Gate record; the change itself has no Tier 3 surface). Effort: 2/10.
- Package: UCM-CHAT-29, UCM-CHART-19 and UCM-PRIM-3 are one package: one session, one release. The Tier 1 entries UCM-AUTH-31 and UCM-TEST-4 join it.

## Risks
- The colour of a series depends on its position; leaving out a series can shift the colours. Outcome 3 and T1 cover it.
- Rollback: the previous version.

## Required evidence
- T1, extended file `tests/ScatterChart.test.jsx`, with the real chart library, because the error comes from there: one of two series empty, `data` missing, all empty, no series, points arriving later, colours and legend, marker of the right point behind an empty series.
- No V row: the picture of a chart with points does not change.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **Place:** `src/components/charts/ScatterChart.jsx` (`ScatterChart`, `orderedSeries`, `orderedSeriesById`, `makeMarkerSlot`, `hideLegend`, `resolvedPalette`).
- **Cause:** the chart library builds a spatial index per series and refuses zero entries ("Unexpected numItems value: 0"); found with `@mui/x-charts` 8.29.3, installed is 8.29.7 or later.
- **Consumer with own protection (read only):** hram, HRAM-FIX-138.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 3 with frontend: requirements, engineering, tests, `ui_review` and `sec_review`, one round over the diff of the whole package.

## Verification

Acceptance protocol `work-orders/UCM-CHART-19.acceptance.json`. No CI run of its own beyond the release run.

## Register + commit

Per `AGENTS.md` → Finalize. The completion report names the published version.

## Gate record

Gate #1 approved by the operator 2026-12-31 (chat "AUTH-Aufgaben koordinieren", answer "Freigeben und starten" to the three packages): package UCM-CHAT-29, UCM-CHART-19, UCM-PRIM-3 with UCM-AUTH-31 and UCM-TEST-4, including its minor or patch release. It starts after UCM-AUTH-32 has landed.

2027-01-01, Operator: the package is raised to Tier 3 (chat "AUTH-Aufgaben koordinieren", answer "Ja" to the proposal to check it as Tier 3 like the package of DCM-CHAT-31), to match the register rows; review lenses are requirements, engineering, tests, ui_review and sec_review. UCM-AUTH-32 has landed (5.25.0), the package may start.

## Completion



<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-CHART-19-T1 | T | pass | 2027-01-01 01:38 | .claude/scratch/acceptance-UCM-CHART-19 @9460139+0b403c34; scope frontend, 55 tests; wall 23.75s; reported test time 0.31s; files/classes: tests/ScatterChart.test.jsx 0.31s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 24.58s; reported test time 0.03s; files/classes: tests/chart-api-census.test.js 0.03s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->
### Landing notes

- Landed in package 5.26.0 with UCM-CHAT-29; review and dispositions are recorded there.
- Tests: `tests.py --wo UCM-CHART-19`, 2 files, 55 tests green; T1 passed.
- Beyond the order text: a chart without any point no longer shows the library's untranslated "No data to display" (also for `series={[]}`); a text the app sets itself stays.
- Part B: accurate