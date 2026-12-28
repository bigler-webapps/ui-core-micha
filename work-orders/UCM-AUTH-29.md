# UCM-AUTH-29 — A late start-up answer must not undo a sign-in or a sign-out

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: whoever signs in or out while the page is still asking the server who is signed in keeps that newer state.
- Today `AuthProvider` asks for the current user when the page loads and applies the answer whenever it arrives. If somebody signs in before the answer is there (a password manager that fills and submits at once, a slow connection), the older answer "nobody" replaces the signed-in user and the app returns to the sign-in page although the server session is valid. Observed once in Photogallery CI (PG-QA-12, run 40543238599): after a successful sign-in the page reached `/admin` and went back to `/login`. The mechanism is read from the code and is not yet reproduced by a test.
- Expected outcome:
  - An answer about the current user that was requested before a later sign-in or sign-out no longer changes who is signed in. This holds for the separate start-up requests, for the combined `bootstrap` request and for `refreshUser`, and for every kind of answer: a user, nobody, a refusal (401/403) and a failed request.
  - Such an outdated answer also reports nothing to the offline part: it neither ends the saved data of the person who just signed in nor names an earlier person.
  - Notification seed and bootstrap extensions of an outdated answer are not applied. The sign-in methods are applied as before, since they do not depend on the person.
  - `loading` still ends as it does today, also when the answer was outdated.
  - After a confirmed sign-out an older answer never restores the person who signed out.
- Existing capabilities: the pending sign-out in `src/auth/pendingSignOut.js` (UCM-PWA-2) already covers answers that arrive while a sign-out has not reached the server. Nothing covers a sign-in, or a sign-out the server has already confirmed.

## Scope + non-goals
- In scope: the order of answers inside `AuthProvider`, its tests, a patch release with a changelog entry.
- New logic: yes
- Explicit non-goals / do-not-touch: the sign-in pages and `LoginContent`; the rules of the pending sign-out and of the offline session probe; what counts as a refusal; the public context values and exports; two `refreshUser` calls racing each other without a sign-in or sign-out in between; the server.
- Not part of this order: raising the pin in Photogallery and the repeated run of its sign-in spec. PG-QA-12 holds them and unblocks with this release.
- Carried: none

## Tier · precondition / gate
- Tier: 3. The change decides whether the app treats a person as signed in, in a shared core that every app uses.
- Effort: 3/10.
- Precondition: the ui-core-micha checkout is free.

## Risks
- Every app that uses the shared sign-in gets this with its next pin bump. A guard that is too strict would drop a valid answer and leave a person signed out after a reload; the existing start-up tests must stay green unchanged.
- `login` is also called after a profile change of the signed-in person (`AccountNameSettings`, `AccountPage`). That must keep updating the shown data as today.
- A combined bootstrap request that fails falls back to the separate requests. Requests sent after the sign-in are current and must still count.

## Required evidence
- New tests in `tests/AuthContext.test.jsx` (separate requests and `refreshUser`) and `tests/authBootstrap.test.jsx` (combined request), with answers that are held back and released after the sign-in or sign-out:
  - sign-in, then the older answer "nobody", a 401 and a failed request: the person stays signed in, `loading` ends, no end of the saved data is reported;
  - sign-in, then an older answer naming another person: the newer person stays, the other one is not reported;
  - confirmed sign-out, then an older answer naming a person, from the start-up and from `refreshUser`: nobody is signed in;
  - combined request answered after a sign-in: user, notification seed and extensions stay untouched, the sign-in methods are applied;
  - combined request fails after a sign-in: the person stays signed in through the fallback.
- At least the test "sign-in, then the older answer nobody" fails on the code before the change; this proves the mechanism.
- Unchanged and green: the existing tests in both files, `tests/notificationsBootstrap.test.jsx`, `tests/LoginContent.continuation.test.jsx` and `tests/authPagesSignIn.test.jsx`.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Start-up with separate requests: `src/auth/AuthContext.jsx:110-150`
- Start-up with the combined request and its fallback: `src/auth/AuthContext.jsx:152-202`
- `login`, `refreshUser`, `logout`: `src/auth/AuthContext.jsx:255-307`
- Offline reports used there: `reportOfflineAccount`, `reportOfflineAccountEnded` from `src/offline/data/sessionHook.js`
- Pending sign-out: `src/auth/pendingSignOut.js`
- Callers of `login`: `src/components/LoginContent.jsx:215`, `src/account/AccountNameSettings.jsx:35`, `src/pages/AccountPage.jsx:183`
- Tests with held-back answers as a pattern: `tests/AuthContext.test.jsx:62-99`; combined request: `tests/authBootstrap.test.jsx`
- Version and note for consuming apps: `package.json`, `CHANGELOG.md`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 3: requirements, engineering, tests, `sec_review`. No visible change, so no `ui_review`.

## Verification

Run `work-orders/UCM-AUTH-29.acceptance.json`. Record the run in which the new "older answer nobody" test fails on the code before the change.

## Register + commit

Row UCM-AUTH-29. The push to `main` publishes the next free patch version (5.21.2 when this was written). Name the published version in the completion report, so that PG-QA-12 in Photogallery can continue.

## Gate record

Gate #1 approved by the operator 2026-12-28 (chat answer "Freigeben, starten" to the question whether UCM-AUTH-29 is released and the Orchestrator started). The approval covers publishing the next free patch version, as named before the question.

## Completion

- Implementation and tests: claude/sonnet (L3; codex on quota hold), then one follow-up dispatch before the review: a sign-out that completes a pending sign-out (offline probe, `online` handler, `refreshUser`) did not count and an older answer could have restored the person.
- Failing run on the code before the change (2026-12-28, `tests.py`, diagnosis run with `src/auth/AuthContext.jsx` temporarily at `9c1231a`, restored byte-identical): 57 tests, 12 failed, among them "keeps a sign-in that happened before the older start-up answer "nobody"".
- The test for a request sent during `logout()` fails when the second counter step in `logout` is removed (1 of 44 failed).
- The gate adds `tests/offlineStore.test.js`, which renders the real `AuthProvider` (56 tests).
- The review counts in the close-out block include three duplicate reports; counted once they are 9 raised, 5 accepted.


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-29-T1 | T | pass | 2026-12-28 11:35 | .claude/scratch/acceptance-UCM-AUTH-29 @9c1231a+ba43e4a4; scope frontend, 1 tests, batched x3; shared batch wall 4.54s; reported test time 5.16s; files/classes: tests/AuthContext.test.jsx 2.66s, tests/LoginContent.continuation.test.jsx 0.88s, tests/authBootstrap.test.jsx 0.38s, tests/authPagesSignIn.test.jsx 1.17s, tests/notificationsBootstrap.test.jsx 0.06s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-29-T2 | T | pass | 2026-12-28 11:35 | .claude/scratch/acceptance-UCM-AUTH-29 @9c1231a+ba43e4a4; scope frontend, 2 tests, batched x3; shared batch wall 4.54s; reported test time 5.16s; files/classes: tests/AuthContext.test.jsx 2.66s, tests/LoginContent.continuation.test.jsx 0.88s, tests/authBootstrap.test.jsx 0.38s, tests/authPagesSignIn.test.jsx 1.17s, tests/notificationsBootstrap.test.jsx 0.06s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-29-T3 | T | pass | 2026-12-28 11:35 | .claude/scratch/acceptance-UCM-AUTH-29 @9c1231a+ba43e4a4; scope frontend, 2 tests, batched x3; shared batch wall 4.54s; reported test time 5.16s; files/classes: tests/AuthContext.test.jsx 2.66s, tests/LoginContent.continuation.test.jsx 0.88s, tests/authBootstrap.test.jsx 0.38s, tests/authPagesSignIn.test.jsx 1.17s, tests/notificationsBootstrap.test.jsx 0.06s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 6 green 6 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-29/frontend.json)
- Acceptance: 3 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-29.md, acceptance block)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 12 raised · 8 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-29-r1/collected.json, .claude/scratch/review-UCM-AUTH-29-r1-patch-delta/collected.json)
- Findings not accepted: 92a670c6 none-for-rejected incorrect; 5916c321 none-for-rejected out_of_scope; 446d94a8 none-for-rejected incorrect; 32a269fd none-for-rejected incorrect. 92a670c6: the evidence asked for exists (runs above). 5916c321: the separate start-up path never had a pending-sign-out check; unchanged behaviour, carried row. 446d94a8 and 32a269fd (delta, removed condition in the combined fallback): nothing can fill seed or extensions at that point, and the two lines are the code from before this order.
- Carried: opened 6470e641; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: accurate
- Lessons learned: the failure summary of `tests.py` is unavailable in a desktop-app session (the helper answers with a sign-in message), so read the log; `review-lenses.py --diff-file` accepts only files under `.claude/scratch/`.
<!-- closeout:end -->