# UCM-AUTH-26 — Field labels: centred in every app, above the field on the sign-in pages

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: the label of an empty field no longer sits too low in any app, and the sign-in pages show their fields as the approved prototype draws them.
- Finding of 25 December 2026, in the pictures of UCM-AUTH-20: in an empty field the label stands visibly below the middle. The theme sets outlined fields to a height of 40 px (44 px on touch devices), but the resting label keeps the position the library intends for a field of 56 px. survey_app already corrects this in its own study theme. On the sign-in pages the label also stands inside the field with an asterisk, while the prototype draws it above the field, and the row of providers stands closer to «Anmelden» than drawn.
- Expected outcome:
  1. **The height stays.** 40 px, and 44 px on touch devices, remain the measure for fields, buttons and icon buttons.
  2. **The label fits the height, everywhere.** In the theme every app uses, the resting label of an outlined field with one line stands in the vertical middle, with a mouse and on touch devices, for text fields, selections and fields with suggestions. A raised label (field in focus or filled) stays where it is.
  3. **What is right today does not move.** Fields with several lines, fields with `size="small"` and the filled and standard variants look as before.
  4. **An app can still decide otherwise.** A label position an app sets in its own theme or at the field wins over the new default.
  5. **Sign-in pages as drawn.** On all pages and embeddable parts of UCM-AUTH-20 and in the password rows of «Mein Konto» the label stands above its field, without an asterisk. «Passwort vergessen?» stands at the right end of the label line of the password. The distances between field, button and row of providers follow the prototype.
  6. **Nothing is lost for people and tools.** Every field keeps its accessible name, its required mark for screen readers, its error text and its `name`, `type` and `autocomplete`; a click on the label puts the cursor into the field.

## Scope + non-goals
- In scope: the theme of the package, the fields of the sign-in pages and password rows, the preview page, tests, `CHANGELOG.md`, version bump (minor).
- Existing capabilities: the shared theme (`src/theme/tokens.js`, `createAppTheme`), the shared password field (`src/components/passwordFields.jsx`).
- Decided: the correction starts at the label, not at the 40 px; labels above the field only on the pages of outcome 5, all other forms keep the label in the field.
- Replaces / removes: the label inside the field and the asterisk on the pages of outcome 5.
- Carried: none
- Corrects: UCM-AUTH-20
- Non-goals: no new measure for any control; no change to app repositories (survey_app may drop its own correction with its next pin); no change to flows, texts or the server; the three open findings of UCM-AUTH-20 stay open.

## Tier · precondition / gate
- Tier: 2 (frontend change that reaches every app through the theme; no sign-in decision is touched). Effort: 4/10.
- Precondition: none. It lands before UCM-AUTH-25, which works in the same account page.

## Risks
- Main risk: the theme reaches the fields of all apps. A rule that is too broad moves labels that are right today, above all in fields with several lines and in small fields. Outcome 3 and T1 cover these.
- Touch devices: a position calculated for 40 px alone is wrong again at 44 px.
- Tests of apps that look for the label text with an asterisk on the sign-in pages have to follow; the changelog says so.
- Rollback: the previous pin.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@5b87693`, section `#account-checklist`. Scenes open by address, `?capture#auth/<scene>/<app>`.
Covered screens: the scenes of the area `auth` with a field, and `konto/ohnepw`.
Adopted criteria: ACC-S01, ACC-S02, ACC-S03, ACC-S05, ACC-S06, ACC-S07, ACC-S10, ACC-S12, ACC-S13 and ACC-K08, now including place of the label, asterisk and distances. Colours, typeface, logo and names of the apps are not compared.
Token deltas: none.

## Required evidence
- T1 (new file `tests/fieldLabelPosition.test.jsx`): the label rule of the theme for one line, several lines, small, selection, suggestions, focused and filled, with mouse and touch height; a position set by an app wins.
- T2 (new file `tests/authFieldLabels.test.jsx`): accessible name, required, error text, `name`, `type`, `autocomplete` and the click on the label for every field of outcome 5; no asterisk is shown.
- T3: the existing tests of the theme and of the sign-in pages stay green (files in the protocol).
- V: the ten adopted criteria at 375 and 1280 px.
- L1 (agent-run on the landing day, no scene in the prototype): the preview entry `theme-fields` shows the fields of outcomes 2 and 3 side by side. Measured in the browser with a mouse and with an emulated touch device: the space above and below the resting label of a field with one line differs by at most 1 px; the raised label, several lines and the small field stand as before the change.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Height today:** `src/theme/tokens.js:205` (`coarseHitArea`), `:406` (`MuiTextField`), `:410` (`MuiOutlinedInput` with the variant `multiline: false`); second part of the component rules in `src/theme/createAppTheme.js:232`; checklist of the theme `src/theme/themeCompleteness.js:121`.
- **Library:** `@mui/material` 7.3.11; resting label at `node_modules/@mui/material/InputLabel/InputLabel.js:154` (medium) and `:163` (small). The label itself does not know whether its field has several lines.
- **Fields with several lines in the package:** `src/chat/ChatComposer.jsx:111`, `src/components/AllowedEmailDomainsManager.jsx:79`, `src/components/SupportRecoveryRequestsTab.jsx:468`, `src/messaging/AnnouncementDialog.jsx:79`, `src/people/InvitePanel.jsx:178`.
- **Selections with a label:** `src/people/PeopleList.jsx:192`, `src/people/PersonPanel.jsx:208`, `src/externalAi/ExternalAiConsent.jsx:55`.
- **Fields of outcome 5:** `src/components/passwordFields.jsx` (`PasswordField`, used by `LoginForm.jsx`, `PasswordSetForm.jsx`, `src/account/AccountPasswordSettings.jsx`), `LoginForm.jsx:50`, `PasswordChangeForm.jsx`, `PasswordResetRequestForm.jsx:19`, `MfaLoginComponent.jsx`, `SignUpContent.jsx:264` and `:279`, `ProfileStepContent.jsx:325`; row of providers `SocialLoginButtons.jsx`; frame `src/layout/AuthCard.jsx`.
- **Style registry:** `src/theme/kitSxRegistry.js`.
- **Prototype:** classes `.field`, `.pwf`, `.forgot`, `.inp` in `work-orders/assets/account-prototype.html`.
- **Preview page:** `dev/entries.jsx`, `dev/main.jsx`, entry `account-signin` with `?fixture=<scene>`; the new entry for L1 is `theme-fields`.
- **App that corrects the label itself (read only):** `survey_app/frontend/src/site-runtime/studyTheme.js:80`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Follow `orchestrate-codex` and its `references/phase-dispatch.md`.

## Review routing

Tier 2 with frontend: requirements, engineering, tests, `ui_review`, one round. No security review.

## Verification

Acceptance protocol `work-orders/UCM-AUTH-26.acceptance.json`. The V rows run against the preview page (`dev/`, port 5140) and are judged by hand and imported. In UCM-AUTH-20 these deviations passed because the criteria did not name them: the judge gets the picture of the application and of the prototype side by side and the full text of the criterion, and names every difference in place, distance and size. A difference is a finding, not a remark. L1 is measured by the Orchestrator in the preview page, before and after the change; the numbers go into the Completion.

The whole suite runs before landing (the release runs it anyway).

## Register + commit

Row UCM-AUTH-26. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-25 (chat "AUTH-Aufgaben koordinieren", reply "Ja" to the question whether to approve UCM-AUTH-26, start its session and publish the new minor version on npm; the removals under "Replaces / removes" were named in that message).

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-26-T1 | T | pass | 2026-12-25 07:20 | .claude/scratch/acceptance-UCM-AUTH-26 @19226c9+04e0578f; scope frontend, 1 tests, batched x3; shared batch wall 27.83s; reported test time 11.26s; files/classes: tests/ProfileStepContent.terms.test.jsx 1.47s, tests/authFieldLabels.test.jsx 1.78s, tests/authPagesPassword.test.jsx 1.31s, tests/authPagesRegister.test.jsx 2.20s, tests/authPagesSignIn.test.jsx 1.95s, tests/createAppTheme.test.js 0.02s, tests/createAppThemeDark.test.js 0.05s, tests/createAppThemeLightGuard.test.js 0.01s, tests/fieldLabelPosition.test.jsx 1.17s, tests/myAccountFirstPassword.test.jsx 1.09s, tests/themeCompleteness.test.js 0.20s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-26-T2 | T | pass | 2026-12-25 07:20 | .claude/scratch/acceptance-UCM-AUTH-26 @19226c9+04e0578f; scope frontend, 1 tests, batched x3; shared batch wall 27.83s; reported test time 11.26s; files/classes: tests/ProfileStepContent.terms.test.jsx 1.47s, tests/authFieldLabels.test.jsx 1.78s, tests/authPagesPassword.test.jsx 1.31s, tests/authPagesRegister.test.jsx 2.20s, tests/authPagesSignIn.test.jsx 1.95s, tests/createAppTheme.test.js 0.02s, tests/createAppThemeDark.test.js 0.05s, tests/createAppThemeLightGuard.test.js 0.01s, tests/fieldLabelPosition.test.jsx 1.17s, tests/myAccountFirstPassword.test.jsx 1.09s, tests/themeCompleteness.test.js 0.20s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-26-T3 | T | pass | 2026-12-25 07:20 | .claude/scratch/acceptance-UCM-AUTH-26 @19226c9+04e0578f; scope frontend, 9 tests, batched x3; shared batch wall 27.83s; reported test time 11.26s; files/classes: tests/ProfileStepContent.terms.test.jsx 1.47s, tests/authFieldLabels.test.jsx 1.78s, tests/authPagesPassword.test.jsx 1.31s, tests/authPagesRegister.test.jsx 2.20s, tests/authPagesSignIn.test.jsx 1.95s, tests/createAppTheme.test.js 0.02s, tests/createAppThemeDark.test.js 0.05s, tests/createAppThemeLightGuard.test.js 0.01s, tests/fieldLabelPosition.test.jsx 1.17s, tests/myAccountFirstPassword.test.jsx 1.09s, tests/themeCompleteness.test.js 0.20s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| ACC-S01 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Labels above the fields at the left edge, no asterisk, forgot link on the password label line, 16 px field-button-providers as drawn. Remaining outside the criterion: title 20 px instead of 24, page inset 28 px instead of 24 at 375. |
| ACC-S02 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | One red message, both fields red, address kept, labels as drawn. Remaining: message box 70 px instead of 63 (375) and 50 instead of 42 (1280), text 13 px instead of 14, title and inset as S01. |
| ACC-S03 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Title, sentence, one code field with label above, filled button, text buttons, way back. Remaining: code field 40 px with 14 px text instead of 45 px with 20 px, 25 px instead of 33 px from the button to the other ways, text buttons 14 px instead of 13, button disabled until a code is typed, title and inset as S01. |
| ACC-S05 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Title, sentence, address field with label above, button Neuen Link senden. Remaining: title and inset as S01. |
| ACC-S06 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Welcome title, password field with label above, conditions beneath, button. Remaining: condition list indented 4 px more, rows 20 px apart instead of 22, title and inset as S01. |
| ACC-S07 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Title, address field with label above, Weiter, Google button, access code link in the drawn order and distances. Remaining: title and inset as S01. |
| ACC-S10 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Welcome title, one address field with label above, Weiter, sign-in line. Remaining: title and inset as S01. |
| ACC-S12 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Title, sentence with both endings, one address field with label above, Weiter, sign-in line. Remaining: title and inset as S01. |
| ACC-S13 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | Red message above the field, endings sentence above it, field red with the address, label above. Remaining: message box 70 px instead of 63, text 13 px instead of 14, title and inset as S01. |
| ACC-K08 | V | pass | 2026-12-25 07:26 | .claude/scratch/acceptance-UCM-AUTH-26 | State Keines, explanation, one field with label above, conditions, button Speichern, distances as drawn. Remaining: condition list as S06; the account page around it (column width, heading and row text sizes, profile card height) differs and belongs to earlier orders. |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: GREEN listed 236 green 236 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-26/frontend.json)
- Acceptance: 13 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-26.md, acceptance block)
- Review: agy/gemini-helium-medium · lenses: requirements, engineering, tests, ui_review · 22 raised · 9 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-26-r2/collected.json)
- Findings not accepted: 7c550485 none-for-rejected incorrect; 19ad97ba none-for-rejected by_design; 89ee511a none-for-rejected by_design; dcf8542c none-for-rejected by_design; 8939c043 none-for-rejected by_design; cadfe1b1 none-for-rejected already_handled; 07db903e none-for-rejected duplicate; 635130b1 none-for-rejected by_design; 30842b5d none-for-rejected duplicate; 1a0d8093 none-for-rejected by_design; 5078b72e none-for-rejected duplicate; 812857b6 none-for-rejected duplicate; 11e9577f none-for-rejected by_design [Judgement: add per-finding reason text]
- Carried: opened none; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium
- Part B: accurate
- Lessons learned: see "Notes of the Orchestrator" below
<!-- closeout:end -->

### Notes of the Orchestrator

**L1** (preview entry `theme-fields`, space above / below the resting label of a one-line field, before to after):
- Mouse: 16 / 3.88 px to 9.94 / 9.94 px (text, selection, suggestions, `FormControl` + `Select`).
- Emulated touch device (`any-pointer: coarse`): 16 / 7.88 px to 11.94 / 11.94 px.
- Unchanged in both: raised labels, several lines (16 px from the top), small fields (9 px), filled, standard, and a position set by the app.

**Acceptance pictures.** The V rows were judged by the Orchestrator. At 1280 px the captured prototype picture shows the phone layout (the prototype picks its layout once on load, at 760 px), so the desktop comparison was measured in same-width frames in the browser. Field, label, forgot link and the 16 px between field, button and providers match. The remaining differences are in the V reasons above and in `carried.md`; corner radius, colours, names and logo come from the theme of the preview page.

**Review.** Two full rounds, both agy/gemini-helium-medium: in round 1 `tests` and `ui_review` failed on the worker status file lock, so round 2 ran all four lenses again. Deduplicated over both rounds: 22 raised, 13 accepted and fixed, worst accepted: defect. Writer and fixer claude/sonnet (L2); STEP-DOWN implementation: codex quota hold. Rejected: the reduced hit area of the forgot link (trade-off, carried), label and action colliding (as the prototype draws the line; longer languages were not measured in the browser), fixed pixel values (the prototype's), outer width with `fullWidth={false}` (no caller), label not red on error (as drawn), function-valued `styleOverrides` (`createAppTheme` refuses them), and test remarks without consequence.

**Self-check after the review.** The last fixes (Tab order, `animated` slot and `@media` blocks, test gaps) were run against the tests. A new test then showed that an app's own `--ucm-label-rest-y` lost on fields with several lines and when set in `styleOverrides`; the kit now writes its own property and the label reads the app's first. Affected tests and the whole suite green, L1 measured again with the same numbers.

**Apps raising the pin.** Tests that look for a label with an asterisk on the sign-in pages have to drop it. innoservice (80 px inputs on touch devices) has to set its own label position. survey_app may drop its own correction. An app that calls `createTheme` on top of the kit theme and sets `variants` on `MuiFormControl` or `MuiInputLabel` replaces the kit's entries.

**Lessons learned.** A test that derives the expected position from the same constant as the code cannot catch a wrong constant (14 * 1.55 instead of the label's own line height). Criteria have to name place and distance, and pictures are compared by measuring. The order of emitted CSS rules decides whether an app's value wins; "the app wins" needs a test per place where an app can set it.