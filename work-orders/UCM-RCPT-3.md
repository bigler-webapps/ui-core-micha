# UCM-RCPT-3 — Recognition frames lie on the receipt photo

# A. Envelope — authored by the Expertenchat

## Goal and expected outcome
- Goal: the frames that `ReceiptCaptureCard` draws over the uploaded photo (the outer frame around the whole receipt and one frame per recognised line item) lie on the photo itself, whatever its orientation and the card width.
- Observed 2026-12-11 in bigler-consult production (`/office/receipts`, portrait phone photo, recognition successful): the photo filled only the left part of the card, while the frames reached across the whole card width to the right of the photo. The recognised values themselves were correct.
- Cause, read in the source: the frames are positioned in percent of the surrounding container (`src/receipts/ReceiptCaptureCard.jsx:58` and `:59`). That container is as wide as the card, while the photo is limited to `maxWidth: 100%` and `maxHeight: 360`. A portrait photo is therefore much narrower than the container, and the percentages refer to the wrong width.
- Expected outcome: in the reading and in the review phase, every frame refers to the displayed photo's own width and height, for portrait and landscape photos, at 375 and 1280 px card widths. Nothing else in the capture card changes.
- Existing capabilities: the normalised boxes already come from the recognition result (`receipt.box`, `receipt.items[].box`, collected at `ReceiptCaptureCard.jsx:49`). `ReceiptPicker` crops by background positioning and is not affected.

## Scope
- In scope: the placement of the overlay frames over the preview image in both phases of `ReceiptCaptureCard` (`reading` and `review`), and the tests for it.

## Non-goals
- No change to recognition, to the box data, its normalisation or wire format, to `ReceiptReviewDialog`, `ReceiptPicker`, consent, upload, or copy.
- No decision on whether the frames should be shown at all; they stay.
- No change in consumer apps. They receive the fix through their normal ucm pin update.

## Tier
- Tier 3: a change inside the shared core `ui-core-micha`. Frontend, without a prototype: it fixes the placement of an existing element and changes no design.

## Risks
- Every app that uses the receipt capture card is affected (bigler-consult, and every other consumer of `src/receipts`).
- The preview must keep its current maximum size; a fix that enlarges or stretches the photo is a regression.
- Frames on a landscape photo that fills the card width are correct today and must stay correct.

## Required evidence
- `RCPT3-T1` (T): a test in `tests/receiptsOverlayPlacement.test.jsx` renders the capture card in the reading and in the review phase with a preview and a receipt that carries an outer box and item boxes. It shows that every frame is placed relative to a wrapper that takes the image's own size, not the card width, and that the frame count matches the boxes. The existing tests in `tests/receiptsComponents.test.jsx` and `tests/receiptsReviewFixes.test.jsx` stay green.
- `RCPT3-O1` (operator confirmation, after the release reaches a consumer's staging): a portrait phone photo uploaded in bigler-consult staging shows its frames on the photo, at 375 and 1280 px. This is recorded when the consumer has updated its pin; it is not a landing condition.

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Affected files: `src/receipts/ReceiptCaptureCard.jsx` (overlay boxes collected at :49, preview with overlay in the reading phase at :58 and in the review phase at :59); new test file `tests/receiptsOverlayPlacement.test.jsx`.
- Existing tests and mocks to reuse: `tests/receiptsComponents.test.jsx`, `tests/receiptsReviewFixes.test.jsx`.
- Do not touch: `src/receipts/ReceiptPicker.jsx`, `src/receipts/ReceiptReviewDialog.jsx`, `src/receipts/api.js`, `src/receipts/wire.js`, translations.
- Environment: Vitest with jsdom; jsdom measures no layout, so a test asserts structure and styles, not pixel geometry.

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
> change uncommitted in the working tree for the orchestrator's independent review. Add or extend
> only the tests explicitly requested under `Required evidence`. If you write tests, **run those
> tests once**. The Orchestrator runs the applicable evidence checks and owns the independent review.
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

Use the configured `implementation` entry and the native or CLI adapter in `orchestrate-codex` → "First action — read the config, then implement or dispatch"; fallback follows that playbook's "Implementation fallback" section. Pass the complete WO including this in-file preamble. Land on `main` with a patch release (no major version). After the release, report the version to the BCO Expertenchat, which arranges the bigler-consult pin update and RCPT3-O1.

Launch evidence: <fill the shared adapter's required record for this WO>.

## Review routing

Tier 3 frontend inside the shared core: `reviewer` (general lenses per `orchestrate-codex`) and `ui_reviewer`, concurrently, on the same diff. No `sec_reviewer`: no auth, permission or exposure surface.

## Verification

`python -I .claude/scripts/acceptance.py --repo ui-core-micha --wo UCM-RCPT-3` for RCPT3-T1. RCPT3-O1 follows in the consumer and is recorded here when given.

## Register + commit

Register row via `wo.py`; status `in-review` after landing until RCPT3-O1 is recorded or excepted by the operator.

## Gate record

Gate #1 approved by the operator 2026-12-11 (answer "Übergabetext" in the BCO Expertenchat; Tier 3, no prototype).

## Completion

- Implementer: codex/gpt-6.1-terra medium (RAN). Fix: the preview wrapper is `display: inline-block; alignSelf: flex-start; maxWidth: 100%` in both phases, so the frames refer to the image's own size. The first version lacked `alignSelf`: the column Stack stretched the wrapper to card width (found by envelope and ui_review, fixed by the Orchestrator, a one-property correction).
- Review: lenses envelope, regression, duplication, tests, sec_review, ui_review; 2 rounds; 2 raised, 1 accepted (blocker, fixed), 1 rejected (reading-phase frames: no receipt exists before the phase turns to review, so the reading phase never carries frames; the test asserts the wrapper there and the frames in review).
- Tests: affected set tests/receiptsOverlayPlacement, receiptsComponents, receiptsReviewFixes: 35 tests green. RCPT3-T1: pass (acceptance.py, tree 1cc2a86+a858b752).
- RCPT3-O1: pass, operator 2026-12-11 ("Sieht gut aus", with a phone-width screenshot of a portrait receipt photo on bigler-consult staging showing the frames on the photo). Consumer pin: bigler-consult BCO-DEP-6 (ui-core-micha 4.49.2, 762928a, 90373f5). The screenshot shows the narrow width only; the 1280 px view rests on the operator's confirmation of the named criterion.
- Part B: accurate. Pre-existing red: none seen.


<!-- acceptance:begin -->
Acceptance (local-stack, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| RCPT3-T1 | T | pass | 2026-12-11 20:37 | .claude/scratch/acceptance-UCM-RCPT-3 @1cc2a86+7b7c0a03; scope frontend, 35 tests; wall 7.80s; reported test time 0.62s; files/classes: tests/receiptsOverlayPlacement.test.jsx 0.62s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 16.27s; reported test time 1.94s; files/classes: tests/receiptsComponents.test.jsx 1.94s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup; wall 27.47s; reported test time 3.51s; files/classes: tests/receiptsReviewFixes.test.jsx 3.51s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->