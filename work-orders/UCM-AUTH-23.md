# UCM-AUTH-23 — «Verwaltung»: sign-in rules, access codes, QR code and support

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: who can open an account, and with what, stands in one list of switches with everything that belongs to a rule right under it. Requests for help with signing in stand beside it.
- Expected outcome, with a minor version; an app gets it by placing the page or the parts:
  - **Tab Anmelderegeln.** «Wer kann ein Konto eröffnen?» with one switch each for invited people, people with an access code, with a QR code, with an allowed address ending, and everybody; what a rule needs appears under it once it is on. Opening for everybody carries a warning. Beside it the two-step confirmation, voluntary or required for all, with what a requirement means for people without it.
  - **Access codes** open from their rule: the list with copying and deleting after a question, adding one's own code or a generated one, and whether each code works once.
  - **QR code** opens from its rule: code, link, PDF, end of validity, how often it was used, a new one with a highest number of people; how many days new codes are valid.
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
- T2 `tests/accessCodesAndQr.test.jsx`: listing, copying, deleting after a question, own and generated code, single use, QR code with number and validity, both ways in the invitation by rule and right.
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

## Completion
