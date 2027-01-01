# UCM-PRIM-3 — The bottom bar on phones no longer covers the buttons of side windows

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: on a phone the buttons at the lower end of an open side window can be seen and pressed.
- Expected outcome:
  1. An open side window (drawer) and its dark background lie above the bottom bar.
  2. The bottom bar still lies above the content of the page.
  3. An app that sets its own layer keeps it.
- Existing capabilities: hram and kerzenziehen already set the layer of the app bar themselves (`theme.zIndex.appBar`); this becomes the default.

## Scope + non-goals
- In scope: the default layer of `MobileBottomNav`, its test, `CHANGELOG.md`, version bump (with the package).
- Carried: none
- Non-goals: removing the setting in hram and kerzenziehen, `SectionNav`, the look of the bar.

## Tier · precondition / gate
- Tier: 3 (raised by the operator, see Gate record; the change itself has no Tier 3 surface). Effort: 1/10.
- Package: UCM-CHAT-29, UCM-CHART-19 and UCM-PRIM-3 are one package: one session, one release. The Tier 1 entries UCM-AUTH-31 and UCM-TEST-4 join it.

## Risks
- An app relies on the bar lying above an open side window. jg-ferien, Cinevia and cockpit use the default; each adopts the version with its own pin and check.
- Rollback: the previous version, or the setting per app.

## Required evidence
- T1, extended file `tests/MobileBottomNav.test.jsx`: the default layer lies below the drawer layer of the theme and not below the app bar; an own value is kept.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **Place:** `src/components/MobileBottomNav.jsx:7` (`defaultZIndex`).
- **Same pattern in the apps (read only):** `hram/frontend/src/components/UtilsComponents/PhoneAreaBar.jsx:45`, `kerzenziehen/frontend/src/components/Layout/Header.jsx:240`.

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

Acceptance protocol `work-orders/UCM-PRIM-3.acceptance.json`. No CI run of its own beyond the release run.

## Register + commit

Per `AGENTS.md` → Finalize. The completion report names the published version.

## Gate record

Gate #1 approved by the operator 2026-12-31 (chat "AUTH-Aufgaben koordinieren", answer "Freigeben und starten" to the three packages): package UCM-CHAT-29, UCM-CHART-19, UCM-PRIM-3 with UCM-AUTH-31 and UCM-TEST-4, including its minor or patch release. It starts after UCM-AUTH-32 has landed.

2027-01-01, Operator: the package is raised to Tier 3 (chat "AUTH-Aufgaben koordinieren", answer "Ja" to the proposal to check it as Tier 3 like the package of DCM-CHAT-31), to match the register rows; review lenses are requirements, engineering, tests, ui_review and sec_review. UCM-AUTH-32 has landed (5.25.0), the package may start.

Gate #1 approved by the operator 2027-01-01 (chat "AUTH-Aufgaben koordinieren", answer "Ja" to the start of the package with the check as Tier 3): this revision of the order, whose only change is the tier.

## Completion



<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-PRIM-3-T1 | T | pass | 2027-01-01 01:38 | .claude/scratch/acceptance-UCM-PRIM-3 @9460139+7452af07; scope frontend, 17 tests; wall 22.81s; reported test time 0.18s; files/classes: tests/MobileBottomNav.test.jsx 0.18s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->
### Landing notes

- Landed in package 5.26.0 with UCM-CHAT-29; review and dispositions are recorded there (no finding on this change).
- Tests: `tests.py --wo UCM-PRIM-3`, 1 file, 17 tests green; T1 passed.
- Apps on the default layer (jg-ferien, Cinevia, cockpit) get the change with their own pin bump.
- Part B: accurate