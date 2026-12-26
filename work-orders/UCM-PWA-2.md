# UCM-PWA-2 — A sign-out without a network ends the server session at the next contact

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a person who signs out stays signed out, also when the sign-out request never reached the server.
- Expected outcome: after a sign-out without a network the device shows the sign-in page; at the next contact the pending sign-out is sent before anything restores the session, and nobody is signed in by it.
- Existing capabilities: the shared `AuthProvider.logout` removes saved offline data and calls `logoutSession` (UCM-PWA-1); nothing remembers a sign-out that failed.

## Scope + non-goals
- **F01** A sign-out request that gets no answer, or a server error, leaves a pending mark that survives a reload and closing the browser. The mark holds no personal data.
- **F02** While the mark stands, the app sends the sign-out first, before the current user or the bootstrap data is read; until the server has confirmed it (success, or "no session": 401, 404, 410), nobody is shown as signed in.
- **F03** A pending sign-out is also sent when the network returns while the app is open.
- **F04** A successful new sign-in in the app removes the mark, so it never ends a session that was opened afterwards.
- **F05** A sign-out with a network behaves as today.
- Non-goals: no change to any server, to the saved-data removal, to the ticks question of an app, or to sign-in methods; no new export.
- Carried: none
- Known limit, accepted: until the device reaches the server the session still exists there.

## Tier · precondition / gate
- Tier: 3 (authentication decision).
- Precondition: none. Release as a minor version; no major.

## Risks
A mark that is never removed would keep people signed out; a mark sent late could end a newer session in another tab. Both are covered by F02 and F04; when in doubt the person is signed out.

## Required evidence
Targeted tests in `tests/AuthContext.test.jsx` for F01-F05, including a reload with the mark set and a failed retry. No other new test files, no full suite (the publish run does that).

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **Affected:** `src/auth/AuthContext.jsx` (`logout`, `initAuth`, `initSeparateAuth`, `login`), `src/auth/authApi.jsx` (`logoutSession` swallows every error today), `tests/AuthContext.test.jsx`, `CHANGELOG.md`, `package.json` version.
- **Existing capabilities to use:** `reportOfflineAccountEnded` and the session probe in `src/offline/data/sessionHook.js`.
- **Environment:** browser storage may be unavailable; no new dependency.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Configured `implementation` entry, dispatched through `run-worker.py --wo UCM-PWA-2 --repo ui-core-micha`.

## Review routing

Tier 3: general lenses and sec_review.

## Verification

The tests of Required evidence and the acceptance protocol.

## Register + commit

Register via `wo.py`. Publishing a minor version from `main` follows the normal flow. The completion names the published version for JG-PWA-2.

## Gate record

Gate #1 approved by the operator 2026-12-26 (Expert chat: "ja, beides", on building the sign-out fix before the jg-ferien promotion).

## Completion

- Release: `@micha.bigler/ui-core-micha` 5.20.0 (minor), published by the push to `main`. JG-PWA-2 adopts it.
- Built beyond the map: the sign-in entry points send a pending sign-out first; `logoutSession` keeps resolving and now returns `'confirmed'`, `'not_reached'` or `'refused'`.
- Tests: the six listed files passed on the final tree (145 tests, 0 failures, 0 errors). The gate file still shows RED for the synthetic unit `vitest unhandled errors` from the run in which a leftover mark broke `tests/offlineStore.test.js` (fixed); the gate tool cannot clear that unit (same as in JG-UX-80). Five files were added to the test list as direct dependents. No full local run; the publish run does it.
- Known limits: until the device reaches the server the session still exists there; a sign-out answered with another status (for example 403, 408 or 429) leaves no mark, as before this order.
- Workers: claude/sonnet L3 for the implementation and the fix pass (codex on quota hold). Orchestrator edits after the fix pass, covered by the delta review: a catch in `logout()` and the storage cleanup in `tests/offlineStore.test.js`.
- pre-existing red: none.


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-PWA-2-T1 | T | pass | 2026-12-26 19:53 | .claude/scratch/acceptance-UCM-PWA-2 @a1a3866+fd2e277f; scope frontend, 33 tests; wall 3.08s; reported test time 1.36s; files/classes: tests/AuthContext.test.jsx 1.36s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->
<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set RED listed 7 green 6 red 1 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-PWA-2/frontend.json)
- Acceptance: 1 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-PWA-2.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 46 raised · 16 accepted · worst accepted: blocker (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-PWA-2-r1/collected.json, .claude/scratch/review-UCM-PWA-2-r1-patch-delta/collected.json)
- Findings not accepted: e9521f33 none-for-rejected duplicate; d9867af3 none-for-rejected duplicate; 46236dc0 none-for-rejected duplicate; 06101462 none-for-rejected duplicate; d1774023 none-for-rejected duplicate; 7f0e2442 none-for-rejected duplicate; dea23802 none-for-rejected duplicate; e5bbea1c none-for-rejected duplicate; fd7fdc7f none-for-rejected duplicate; 25d04486 none-for-rejected duplicate; 82f2fa62 none-for-rejected duplicate; 871c0413 none-for-rejected duplicate; 75b39e71 none-for-rejected duplicate; d9338a5c none-for-rejected duplicate; fe8314c6 none-for-rejected duplicate; 754da5f2 none-for-rejected duplicate; 4a29948a none-for-rejected duplicate; 77ee2411 none-for-rejected duplicate; 7b2b079f none-for-rejected duplicate; 8b94fa7c none-for-rejected duplicate; 18cabf69 none-for-rejected duplicate; 32867fd3 none-for-rejected duplicate; 8b6fd493 none-for-rejected duplicate; 02c9e1d3 none-for-rejected duplicate; b0c36c72 none-for-rejected duplicate; f8b19393 none-for-rejected duplicate; cb1089ab none-for-rejected by_design; 07131cf9 none-for-rejected by_design; 88c046b1 none-for-rejected other; adf7d59e none-for-rejected incorrect cb1089ab: a refused retry keeps the mark because F02 counts only success, 401, 404 and 410 as confirmed. 07131cf9: a refused first sign-out leaves no mark because F01 names only "no answer" and "server error" and F05 keeps the old behaviour with a network. 88c046b1: the module cycle uses the imports only inside functions. adf7d59e: reportOfflineAccountEnded never rejects.
- Carried: 6 rows added to ui-core-micha/work-orders/carried.md (5 accepted delta defects and one email-link sign-in case found by the Orchestrator); resolved none
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: errors: the sign-in entry points (authApi login functions, authService) and tests/offlineStore.test.js were missing, found by the Orchestrator and the test run.
- Lessons learned: a sign-out mark left by one test carries into the next; clear localStorage in any test file that drives AuthProvider. logoutSession is a public export, so its no-reject contract stays.
<!-- closeout:end -->
