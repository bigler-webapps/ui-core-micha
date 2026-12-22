# UCM-AUTH-23 — «Verwaltung»: sign-in rules, access codes, QR code and support

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: who can open an account, and with what, stands in one list of switches with everything that belongs to a rule right under it. Requests for help with signing in stand beside it.
- Expected outcome, with a minor version; an app gets it by placing the page or the parts:
  - **Tab Anmelderegeln.** «Wer kann ein Konto eröffnen?» with one switch each for invited people, people with an access code, with a QR code, with an allowed address ending, and everybody; what a rule needs appears under it once it is on. Opening for everybody carries a warning. Beside it the two-step confirmation, voluntary or required for all, with what a requirement means for people without it.
  - **Access codes** open from their rule: the list with copying and deleting after a question, adding one's own code or a generated one, and whether each code works once.
  - **QR code** opens from its rule: code, link, PDF, end of validity, a new one with a highest number of people; how many days new codes are valid.
  - **Inviting** (UCM-AUTH-22) offers access code and QR code beside e-mail, as far as the rules and the rights allow.
  - **Tab Support.** Open and settled requests; a request opens at the side with its message and the warning to check it another way first, and is accepted, which sends the link, or refused. «Wer hilft?» lists the people who may do this, adding and removing them, for people with that right. The tab shows the number of open requests.
  - **For the app:** each part is exported for itself; an app can put its own content under the rule for the QR code (the JG has registration links instead).
  - Somebody who may see the rules but not change them sees their state without switches that do nothing.
- Existing capabilities: all of these functions exist in the old page with their calls and rights on the server.

## Scope + non-goals
- In scope: the two tabs, the parts, the two further ways in the invitation, texts in de, en and fr with du and tu, an entry in the preview page, tests, `CHANGELOG.md`, version bump.
- Decided by the operator: codes and QR code are reached from their rule; no reason when a request is settled; no choice of the length of a generated code.
- Replaces / removes, in the new page only: the stack of cards in the tab Einladen, the field for a reason in the support, the selection of the length of a code, permanent help texts.
- Deliberately keeps (not drawn): the registration context of a QR code that an app passes, the search when adding helpers in a long list, saving and failure per switch, loading and error states.
- Explicit non-goals / do-not-touch: the old `AccountPage` and its cards; the rules and rights on the server; the field for a reason in the interface of the server; registration links of the JG; adoption in any app.
- Carried: none

## Tier · precondition / gate
- Tier: 2 (new pages for existing functions behind an additive minor release; the server checks every change).
- Effort: 6/10.
- Precondition: UCM-AUTH-22 landed.

## Risks
- **A switch that shows more than the server did.** Each switch shows the state the server returned; a failed change goes back and says so.
- **Opening an app to everybody by accident.** That switch carries its warning before and after switching, and no other action turns it on.
- **Requiring the second factor** also applies to the person who switches it on; they are told before.
- **Accepting a request gives access to an account.** Name, address and the warning stand next to the button; a double click sends one link; a request settled by somebody else meanwhile says so.
- **Rules of an app that offers fewer ways.** What an app does not support is not shown as a switch that is off.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@45c9fc0`, section `#account-checklist`. Scenes open by address, `?capture#admin/<scene>/<app>`.
Covered screens: `admin/regeln`, `admin/codes`, `admin/code`, `admin/qr`, `admin/support`, `admin/anfrage`.
Adopted criteria: ACC-R01 to ACC-R05. The shell of the apps is context. Visual and UX parity only: it changes no permission and no data contract.
Token deltas: none; colours come from the theme of the app.

## Required evidence
- T1 `tests/signInRules.test.jsx`: every switch with its call, a failure, what appears under a rule, read-only without the right to change, own content of an app under the QR rule, the requirement of the second factor.
- T2 `tests/accessCodesAndQr.test.jsx`: listing, copying, deleting after a question, own and generated code, single use, QR code with validity and the highest number for a new one, both ways in the invitation by rule and right.
- T3 `tests/supportRequests.test.jsx`: open and settled, accepting and refusing once, settled meanwhile, helpers only with the right, the number in the tab.
- T4 the existing tests of the old cards, of `QrSignupManager` and `SupportRecoveryRequestsTab` stay green without changes to their assertions.
- V rows ACC-R01 to ACC-R05 at 375 and 1280 px in the preview page of the package.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Present cards in `src/components/`: `RegistrationMethodsManager.jsx`, `AllowedEmailDomainsManager.jsx`, `QrSignupValidityManager.jsx`, `AuthFactorRequirementCard.jsx`, `AccessCodeSingleUseToggle.jsx`, `AccessCodeManager.jsx`, `QrSignupManager.jsx` (`:45` inputs incl. registration context, PDF), `SupportRecoveryRequestsTab.jsx`.
- Rights and conditions per card: `src/pages/AccountPage.jsx:136-146` and `:440-525` (`can_view_auth_policy`, `can_write_auth_policy`, `can_manage_access_codes`, `can_manage_signup_qr`, `can_view_support`).
- Calls: `src/auth/authApi.jsx` (`:36-45` rules, `:336-354` codes, `:451` QR code, `:472-484` requests, `:577` helpers).
- Server (read only): `django-core-micha/src/django_core_micha/auth/policy.py:303` (`get_policy_state`; a second value for administrators, `admin_required_auth_factor_count`, is not shown today), `auth/permissions.py`, `invitations/access_codes.py`.
- From UCM-AUTH-22: the page, the side panel, the invitation.
- Own registration of an app (read only): `jg-ferien/backend/structure/access.py` (rules only for superusers), registration links in its Organisation.
- Layout and style: `src/theme/kitSxRegistry.js`; exports in `src/index.js:49-89`; texts in `src/i18n/authTranslations.ts`.
- Preview page: `dev/entries.jsx`, `dev/main.jsx:33`, `dev/mockTransport.jsx`; entry `account-rules` with `?fixture=<scene of the prototype>`.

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

Affected set; acceptance protocol `work-orders/UCM-AUTH-23.acceptance.json`. The V rows run against the preview page of the package (`dev/`, port 5140), which has no seeded stack, so the runner cannot judge them by itself: compare each pair of pictures at 375 and 1280 px and import the verdicts. Colours and typeface come from the theme of the preview page and are not compared. Fixtures use invented people only.

## Register + commit

Row UCM-AUTH-23. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-22 (handover table in the coordinating session local_06532bbc-1b03-477d-b91a-1787f8fdbf74, "Kannst du diese koordinieren?", this order listed as "hier, nach UCM-AUTH-22"); implemented on this computer, after UCM-AUTH-22 has landed.

2026-12-22 · Operator · The QR code's use count is dropped from this order: ACC-R03, the QR code point of the goal and the wording of T2 no longer ask for "how often it was used"; the prototype's «Eingelöst» line is an approved deviation. (source: the operator's answer «Drop the count» in the Orchestrator session of this order, to the question whether to drop the count or add server support)

2026-12-22 · Operator · Release hold: no `ui-core-micha` release until `DCM-BILL-40` is `done` or the operator says otherwise. (source: cross-session message of the coordinating session, quoting the operator)

## Completion

Release hold (see Gate record): kept until `DCM-BILL-40` stood on `done` in the `django-core-micha` register on `origin/main`, checked 2026-12-22; `main` had not moved (`61d10e1`), so tests and acceptance stand.

Self-check after the closing review (round 2, all lenses native last resort, same model family as one author): four edits within reviewed findings, inspected, acceptance rerun and the per-order gate green. (1) the rules tab raises `admin_required_auth_factor_count` with the general value and never writes a lower one (`d4eb181b`); (2) the helper search has translated empty, open, close and clear texts (`7f9ffc87`); (3) support requests take the name from the people list only, as the server sends no `user_name`, and mock and tests follow (`2c3e4701`); (4) changelog wording. No further review round.

QR use count (operator amendment, see Gate record): the server sends none and every opening creates a new code, so the display, its two texts and the invented test value are removed. Self-check: small removal within the reviewed finding `e623a4ce`, acceptance and the per-order gate rerun. The earlier ACC-R03 result was a fail on the old wording.

Round 1 rejected (`86d2ce5c`, `2df28472`) and round 2 rejected (`d6976ab7`): German says du without a formal variant, as decided in `UCM-AUTH-20` («du in all apps», mixed address in apps with Sie accepted) and as in `UCM-AUTH-21`/`22`. Open accepted findings: `work-orders/carried.md`, 12 rows with source UCM-AUTH-23.

Writers: `codex/gpt-6.2-sol` (implementation), `claude/claude-sonnet-5-6` (Orchestrator), `native/sonnet` (review fixes). Both review rounds ran every lens as native last resort: Codex quota exhausted, the Claude subscription over 90 percent, the Claude API over pace, no Gemini or Google-Claude route present.

<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-23-T1 | T | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 @61d10e1+4b704b7b; scope frontend, 1 tests, batched x4; shared batch wall 18.38s; reported test time 12.42s; files/classes: tests/AccountPage.test.jsx 1.24s, tests/QrSignupManager.registrationContext.test.jsx 0.37s, tests/QrSignupManagerInfoBox.test.jsx 0.50s, tests/SupportRecoveryRequestsTab.test.jsx 0.47s, tests/accessCodesAndQr.test.jsx 3.07s, tests/signInRules.test.jsx 3.26s, tests/supportRequests.test.jsx 3.51s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-23-T2 | T | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 @61d10e1+4b704b7b; scope frontend, 1 tests, batched x4; shared batch wall 18.38s; reported test time 12.42s; files/classes: tests/AccountPage.test.jsx 1.24s, tests/QrSignupManager.registrationContext.test.jsx 0.37s, tests/QrSignupManagerInfoBox.test.jsx 0.50s, tests/SupportRecoveryRequestsTab.test.jsx 0.47s, tests/accessCodesAndQr.test.jsx 3.07s, tests/signInRules.test.jsx 3.26s, tests/supportRequests.test.jsx 3.51s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-23-T3 | T | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 @61d10e1+4b704b7b; scope frontend, 1 tests, batched x4; shared batch wall 18.38s; reported test time 12.42s; files/classes: tests/AccountPage.test.jsx 1.24s, tests/QrSignupManager.registrationContext.test.jsx 0.37s, tests/QrSignupManagerInfoBox.test.jsx 0.50s, tests/SupportRecoveryRequestsTab.test.jsx 0.47s, tests/accessCodesAndQr.test.jsx 3.07s, tests/signInRules.test.jsx 3.26s, tests/supportRequests.test.jsx 3.51s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-23-T4 | T | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 @61d10e1+4b704b7b; scope frontend, 4 tests, batched x4; shared batch wall 18.38s; reported test time 12.42s; files/classes: tests/AccountPage.test.jsx 1.24s, tests/QrSignupManager.registrationContext.test.jsx 0.37s, tests/QrSignupManagerInfoBox.test.jsx 0.50s, tests/SupportRecoveryRequestsTab.test.jsx 0.47s, tests/accessCodesAndQr.test.jsx 3.07s, tests/signInRules.test.jsx 3.26s, tests/supportRequests.test.jsx 3.51s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| ACC-R01 | V | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 | Rules tab at 375 and 1280: order, nesting, warning and two-step card as in the prototype. |
| ACC-R02 | V | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 | Access codes panel at 375 and 1280: list with copy and delete, own-code field and create button as in the prototype. |
| ACC-R03 | V | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 | Inviting by QR code at 375 and 1280: code, end of validity, link, PDF and new code as in the prototype; the use count is absent by operator amendment. The wide prototype was loaded at 1280 in the browser pane to compare the side panel. |
| ACC-R04 | V | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 | Support tab at 375 and 1280: open/settled toggle, request row and helpers list as in the prototype. |
| ACC-R05 | V | pass | 2026-12-22 22:44 | .claude/scratch/acceptance-UCM-AUTH-23 | Opened request at 375 and 1280: header, date, message, warning and both actions as in the prototype. |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 26 green 25 red 0 flaky-known 1 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-23/frontend.json)
- Acceptance: 9 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-23.md, acceptance block)
- Review: native/sonnet · lenses: requirements, engineering, tests, ui_review · 68 raised · 57 accepted · worst accepted: blocker (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-23-r1/collected.json, .claude/scratch/review-UCM-AUTH-23-r2/collected.json)
- Findings not accepted: 86d2ce5c none-for-rejected by_design; 2df28472 none-for-rejected by_design; 81944b8b none-for-rejected by_design; 342c9961 none-for-rejected by_design; e623a4ce none-for-rejected by_design; ed2cd018 none-for-rejected by_design; 3c733e85 none-for-rejected by_design; d6976ab7 none-for-rejected by_design; ec105a98 none-for-rejected incorrect; bec1c04a none-for-rejected by_design; fb1f9d0a none-for-rejected by_design. Reasons: `86d2ce5c`/`2df28472`/`d6976ab7` du without formal variant (operator, `UCM-AUTH-20`); `81944b8b`/`342c9961`/`e623a4ce`/`ed2cd018`/`3c733e85` use count dropped by operator amendment; `ec105a98` the server only allows 1 or 2; `bec1c04a` the order wants the warning before and after; `fb1f9d0a` the prototype draws the icon.
- Carried: opened 9c9ef88f, f890e635, d62f9726, 1cb41f68, 168e3688, 55f747d6, 7eb088ce, 3cef6207, 20a7b3ae, f213f698, 8256dd50, 3649e32b; resolved none (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: native/sonnet
- Part B: errors: the line numbers for `authApi` and the `AccountPage` cards had shifted, and Part A names a QR use count as existing capability (found by the Orchestrator and the implementer)
- Lessons learned: check every field an order calls existing against the server serializer before handover; test fixtures and dev mocks must not carry fields the server does not send (`use_count`, `user_name` passed tests and pictures).
<!-- closeout:end -->