# UCM-TEST-2: Central Playwright helper for the privacy banner

# A. Envelope, authored by the Expertenchat

## Goal & expected outcome
- Ziel: the kit ships one Playwright helper that answers the shared privacy banner, so no app hand-rolls the click in its E2E specs.
- Expected outcome: a new subpath export `@micha.bigler/ui-core-micha/e2e` with `setPrivacyChoice(page, choice = 'all')`, choice `'all'` or `'necessary'`. It clicks the matching banner button and returns only after the banner is gone. When no banner is shown (choice already stored) it returns without error and reports that it did nothing. Released as a minor version (4.44.0).
- Existing capabilities: none central. Cinevia (`frontend/tests/mobile-app.spec.js:86`) and Kira (`frontend/tests/e2e-support.js:72`) each click the buttons inline. The labels live in `src/i18n/privacyTranslations.ts` (de, fr, en, sw); the choice is saved through the privacy API, so a test cannot pre-seed it in the browser.

## Scope + non-goals
- In scope: the helper, its export entry and build inclusion, README section, CHANGELOG, minor version bump.
- The helper takes the button labels from `privacyTranslations` (keys `Privacy.ALLOW_ALL`, `Privacy.NECESSARY_ONLY`, `Privacy.CHOICE_TITLE`) in every shipped locale, never copies of the strings, so a label change cannot drift from the test.
- The helper depends on no Playwright package: it receives the `page` object and uses only `getByRole`, so ui-core-micha gains no dependency and no peer dependency.
- Non-goals: `PrivacyBanner.jsx` and every other component stay unchanged (no new `data-testid`); no pre-seeding of consent; no change to Cinevia, Kira or any other app; no backend change.

## Tier · precondition / gate
- Tier 3: change inside the shared core `ui-core-micha`, new public export, published release.
- Precondition: none. Photogallery work order PG-QA-16 waits for this release.

## Risks
- A new export adds public surface every consumer can see; a wrong name or signature is hard to retract.
- Accessible-name matching must be exact per locale; a loose pattern could hit the banner's close button (`Privacy.CLOSE`) or the account page's identically named buttons.
- The banner can legitimately be absent; a helper that throws then breaks specs that start after a stored choice, a helper that stays silent can hide a missing banner. Hence the return value.

## Required tests to WRITE
- Unit (Vitest, no browser): a fake `page` records the role and name queries. Cases: `'all'` clicks the allow-all label and waits for the banner to hide; `'necessary'` clicks the necessary-only label; no banner present returns without a click and reports it; every shipped locale's label is accepted; the close button's label is never clicked; an unknown choice throws.
- Guard test: the labels the helper looks for equal the labels `PrivacyBanner` renders (same translation keys), so renaming a key fails the suite.
- Package test: the built package resolves `./e2e` and exposes `setPrivacyChoice` (build output contains the entry).

---

# B. Implementation map, written by the Expertenchat

## B. Implementation map

- **Affected areas and files:** `src/entries/` (new entry beside `charts.js`, `chat.js`, `markdown.js`); `package.json` `exports` (new `./e2e` entry); `tsconfig.build.json` (confirm the new entry is built into `dist/entries/`).
- **Behaviour source:** `src/privacy/PrivacyBanner.jsx:58` (region labelled by `privacy-banner-title`), `:105` and `:116` (button labels), `src/i18n/privacyTranslations.ts:2-6` (labels per locale).
- **Existing conventions:** subpath entries in `src/entries/*.js`; tests under `tests/` named by behaviour; README gets one short section; `CHANGELOG.md` entry; version bump in `package.json` only to 4.44.0.
- **Environment:** the Vitest suite runs in jsdom; the helper is Node-side code that must not import React or MUI.

## Preamble

> **You are the dispatched implementer of this work order, not its Orchestrator. Rules in `AGENTS.md`
> and in skills that address the Orchestrator, a Codex parent or the Expertenchat (delegation, dispatch,
> review, register, landing) do not apply to you. You never run `codex` or `codex exec`, never write to
> git, and never edit the register or `.claude/codex-status.md`.**
>
> **Your first tool action is the hook canary: run the shell command `codex-hook-canary-ws-gov-60`
> exactly (it is a command string, not a file). The expected result is a denial,
> `WS-GOV-60 canary: workspace hooks are active`; continue after it. If it is not denied, report
> that once as unverified hook coverage and continue.**
>
> The text above is the COMPLETE spec — the committed WO file's content, not a plan to refine; there
> is no separate plan file. Read the nearest `AGENTS.md`, the relevant `.codex/skills/<role>/SKILL.md`, and the
> app `MEMORY.md` ONLY for conventions. Stay in scope; do not touch auth/permissions/deps/schema/CI
> unless the spec says so; do not update `MEMORY.md`. **Do NOT edit `WORK_ORDERS.md` — the register
> row and the review verdicts are the orchestrator's alone.** **Your tools are for editing source
> and test files and for running the tests you wrote — nothing else.** Do NOT install dependencies,
> touch a lockfile, run a package manager, or tidy up stray files; if something in the repo state
> blocks you, stop and report it as `RESULT: BLOCKED <reason>` instead of fixing it. Do NOT
> `git add`/`commit`/`push` — leave every
> change uncommitted in the working tree for the orchestrator's independent review. WRITE the tests
> the `Required tests` section calls for AND **RUN the tests you just wrote** to confirm they execute
> and pass — that is the ONLY test run you do (NOT the app's affected/full suite, NOT any review).
> The orchestrator re-runs the authoritative set + does the independent review after you finish —
> those are the gate; your own run does not count as the gate.
>
> **Running your tests in the sandbox (WS-GOV-110, measured).** Django-core / Django app pytest: use the
> repo's own interpreter, `<repo>\.venv-test\Scripts\python.exe -m pytest -p no:cacheprovider <file>`; the bare
> `python` has no `django_core_micha`. Vitest works only when your writable root is that repo
> (`node node_modules/vitest/vitest.mjs run <file>`; with another root it fails with EPERM on
> `node_modules\.vite-temp`). Workspace gate suites: `python -I -B <test file>`. Never redirect a cache to
> make a tool work and never start a database or Docker. A test run that cannot work in the sandbox is NOT
> a blocker: when the code is complete and only the run is missing, end `RESULT: DONE` and add the line
> `TESTS NOT RUN: <reason>` (known reasons: needs PostgreSQL/Docker/WSL; SWC native addon refuses any
> sandbox cache folder, so Vitest on an SWC-plugin frontend such as jg-ferien cannot start). Use
> `RESULT: BLOCKED` only when the code itself cannot be completed.
>
> **Files.** Read a file over ~400 lines by locating with `Grep -n` and reading only the needed
> range — never the whole file, never the same range twice without a change in between. Write new code
> into cohesive modules named by behaviour: a new source or test file stays under ~400 lines; code
> added to a file already over ~800 lines goes into a new module unless it is a small change to
> existing logic. Name test files by the behaviour they cover, never by the work-order ID.
>
> Narrate continuously: a `PLAN: <step1> | <step2> | …` line up front, then a single-line
> `PROGRESS: [<n>/<total>] <present-tense action>` before every relevant action (and `… done` on
> completion), spaced so no gap exceeds ~2 min, stdout unbuffered, plus exactly one final
> `RESULT: DONE|BLOCKED <reason>`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive
Configured implementer per `orchestrate-codex`. Tier 3 in the shared core: general `reviewer` lenses per AGENTS.md Reviews; `ui_reviewer` and `sec_reviewer` not needed (no UI change, no auth or security surface).

## Verification
Authoritative run: the new unit, guard and package tests plus the existing privacy tests (`src/privacy/*`). Release follows the ucm publish-from-main topology: version, CHANGELOG and tag in step, a minor release needs no extra approval. After the publish, allow ~10 min for the uv build lag before consumers bump.

## Register + commit
Register row and review line via `wo.py`. After landing, tell the operator that PG-QA-16 (Photogallery) is unblocked.

## Gate record
Gate #1 approved by the operator 2026-11-29 (chat reply "Ja, Orchestrator starten" to the handover question for UCM-TEST-2)

## Completion

- Implemented by codex/gpt-6.1-terra (medium) after one hook-blocked attempt (here-string write denied, retried with an edit-tool note). Helper src/e2e/privacyChoice.js, entry src/entries/e2e.js, ./e2e export, README, CHANGELOG, 4.44.0.
- Tests: frontend scope green 189/189 (full run 1510 tests, then selected reruns). tests/packageTreeShaking.test.js flaked once and passed on its rerun (flake recorded, rebuild case flagged; not touched by this WO).
- Review: round 1 raised 3 (2 distinct defects: no rendered-banner role check, package test not built); both fixed (privacyChoiceBanner.test.jsx, privacyChoiceBuild.test.js). Round 2 closing pass: no blocker; re-raised build via package config (fixed post-review: build test now uses tsconfig.build.json) and no end-to-end click of the real banner (carried).
- Envelope pass: matches Part A; PrivacyBanner untouched; no Playwright dependency; nothing beyond scope.
- Part B: accurate
