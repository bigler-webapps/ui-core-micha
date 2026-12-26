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
