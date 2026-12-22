# UCM-AUTH-22 — «Verwaltung»: people and invitations as a page of their own and as parts for the apps

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: whoever looks after the people of an app finds and invites them in one place that is not their own account. An app that manages people in its own area (teams, courses, Ressorts) takes the same list and the same invitation there.
- Expected outcome, with a minor version; an app gets it by placing the page or the parts, nothing changes for an app that does not:
  - **The page «Verwaltung»** with the tab Personen. A person sees the page and each tab only with the right for it; without any right it says so. The tabs Anmelderegeln and Support follow with UCM-AUTH-23; an app can add tabs.
  - **The list:** search by name or address, the filter «Noch nie angemeldet», sorting by name, role and last sign-in, 25, 50 or 100 per page with range and total. One row per person with name, address, role and last sign-in, or «Eingeladen» for somebody who never signed in. On a phone the row carries what matters and the sorting is a selection.
  - **A person** opens at the side: role and what the app adds, «Speichern», deleting after a question. For somebody who never signed in: sending the invitation again and copying its link.
  - **Inviting** opens at the side: one or several addresses, separated by comma or line, or from a CSV file; the button says how many go out. The result stands per address; addresses that failed stay for a second try.
  - **For the app:** its own columns, actions, roles, conditions for editing and deleting, and the group column, as the old list takes them today, plus its own fields when inviting (a team, a course, a Ressort) and its own way of sending. The list, a person and the invitation are exported for themselves and work without the page.
- Existing capabilities: the old list with its inputs and calls; sending invitations; reading addresses from a CSV file; the invitation link of the server for people who never signed in.

## Scope + non-goals
- In scope: the page with the tab Personen, the three parts, the call for the invitation link, texts in de, en and fr with du and tu, an entry in the preview page, tests, `CHANGELOG.md` with a short guide for moving over, version bump.
- Decided by the operator: sorting and rows per page stay; people and invitations leave the account page; JG, HRAM and Maana take the parts into their own areas.
- Replaces / removes, in the new page only: the tabs Benutzer and Einladen, separate cards for one address and for a CSV file, selections for the role inside the list.
- Deliberately keeps (not drawn): extra columns and actions of an app, the group column with its states, marks for operators and privileged accounts, the limits of who may act on whom, progress while many invitations go out, loading, empty and error states.
- Explicit non-goals / do-not-touch: the old `AccountPage` and `UserListComponent` with their inputs and look; rules, access codes, QR code and support (UCM-AUTH-23); the rights on the server; searching on the server; adoption in any app.
- Carried: 74e77a8b (UCM-AUTH-22), 6c78083a (UCM-AUTH-22), b5c8aad2 (UCM-AUTH-22), c58d4863 (UCM-AUTH-22), 04e5f8ca (UCM-AUTH-22), fd7ff7ed (UCM-AUTH-22)

### Correction after acceptance (operator, 2026-12-22)
Found when the landed pages were compared with the wide scenes of the prototype. Delivered as a minor release (it adds inputs for apps); what has landed with 5.4.0 otherwise stays as it is.
- **Role names.** The list and the person show the name of a role in the language of the page, not its code. The package names the usual codes; in German `admin` Administration, `supervisor` Leitung, `collaborator`, `member` and `user` Mitglied, `participant` Teilnehmer/in, `team` Team, `teacher` Lehrperson, `student` Student/in, `none` Keine Rolle. An app can name its roles itself and its name wins. A code nobody named is shown as it is. Sorting by role follows the name shown. The server still gets the code.
- **Initials.** At desktop width each row of the list begins with a circle with the initials of the person, as in the prototype, decorative and not read out. On a phone there is none.
- **Columns of an app** can be sorted by their heading as in the old list. On a phone they are not shown, so the selection there stays as it is.
- **Recovery codes** in «Mein Konto» (UCM-AUTH-21): no frame around the block when it appears. The reading position still moves there for keyboard and screen reader, and the buttons keep their visible focus.
- **An action of the app** in the person panel that reads the list again leaves the panel open and can wait for the new list (`fd7ff7ed`).
- **Own people for the list** (`c58d4863`). An app can hand the exported list its own loader (a team, a course, a Ressort) and a key that names the selection; another key starts anew. Without a loader the list reads the app-wide list as today. Who may see whom stays the server's decision.
- **Narrow places.** In a narrow container on a wide screen the list takes its narrow form instead of clipping.
- **Screen readers** can tell which column a value of a wide row belongs to.
- **CSV without a header.** A first line that is an address is never read as a header because it contains "email". The parser is shared, so the old bulk tab gets the same fix.
- Not part of it: the old `UserListComponent`, the test gaps of UCM-AUTH-21 and UCM-AUTH-23.

## Tier · precondition / gate
- Tier: 2 (new logic and a new page behind an additive minor release; the server decides who sees and changes whom).
- Effort: 6/10.
- Precondition: UCM-AUTH-21 landed (rows, side panel, messages).

## Risks
- **Two lists side by side** until 6.0. Calls, conditions and texts must have one source, so that a later fix reaches both.
- **An app's own condition ignored.** Every input that restricts editing or deleting in the old list restricts it in the new one as well; a role that may not be changed is shown, not offered.
- **Sending twice.** A second click, a double address or a repeated file sends one invitation per address.
- **The invitation link leads into an account.** It is fetched on the click, not with the list, and is not kept in the page.
- **Long lists.** Apps with several hundred people get the whole list at once, as today; sorting and search stay fluent.

## Mandatory prototype acceptance criteria
Prototype: `work-orders/assets/account-prototype.html@45c9fc0`, section `#account-checklist`. Scenes open by address, `?capture#admin/<scene>/maana`.
Covered screens: `admin/personen`, `admin/viele`, `admin/person`, `admin/eingeladen`, `admin/einladen`. The area «Einladen in der JG» is context: it shows how an app uses the parts.
Adopted criteria: ACC-P01 to ACC-P05. The shell of the apps and the tabs Anmelderegeln and Support are context. Visual and UX parity only: it changes no permission and no data contract.
Token deltas: none; colours come from the theme of the app.

## Required evidence
- T1 `tests/peoplePage.test.jsx`: tabs by right, no right, a tab of the app, search, filter, sorting in both directions with people who never signed in at the end, paging with range and total, empty and failed states.
- T2 `tests/peoplePerson.test.jsx`: changing a role, conditions of the app for editing and deleting, the group column, deleting after a question, invitation again and link only for people who never signed in, a refusal of the server.
- T3 `tests/peopleInvite.test.jsx`: several addresses, doubles, a CSV file, results per address and a second try, fields and sending of the app, use without the page.
- T4 `tests/UserListComponent.test.jsx`, `tests/userGroupColumn.test.jsx` and the tests of `AccountPage` stay green without changes to their assertions.
- V rows ACC-P01 to ACC-P05 at 375 and 1280 px in the preview page of the package.
- Correction: T1 also covers role names (known, named by the app, unknown), sorting by the name shown, sorting by a column of the app and the initials; T2 the role names in the panel and an action of the app that reads the list again; T5 `tests/myAccountSignIn.test.jsx` that the reading position still moves to the recovery codes. V rows ACC-P01, ACC-P02, ACC-P03 and ACC-K04 again at both widths; the others keep their evidence. The later additions: T1 also covers an own loader with a changing key, the narrow form by container width and the column link of a wide row; T3 a CSV file without a header whose first address contains "email".

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Present list: `src/components/UserListComponent.jsx` (`:62` inputs, `:283` never signed in, `:340-560` columns and sorting, compact form for phones), group column `UserGroupSelect.jsx` and `src/billing/useUserGroups`.
- Inviting: `src/components/UserInviteComponent.jsx`, `BulkInviteCsvTab.jsx` (`:28-49` reading addresses, `:52` own way of sending), used in `src/pages/AccountPage.jsx`.
- Rights in the page: `src/pages/AccountPage.jsx:136-146` (`ui_permissions`), rule `allow_admin_invite` from `fetchAuthPolicy`.
- Calls: `src/auth/authApi.jsx` (`:371` inviting, `:536` list, `:550` deleting, `:562` role); none yet for the link: server `GET users/<id>/invite-link/`, 409 after a first sign-in, 403 by rank (`django-core-micha/src/django_core_micha/invitations/mixins.py:201`). Inviting the same address again sends the mail again.
- Data of a person: `last_login`, `successful_login`, `is_invited`, `role` (`django-core-micha/src/django_core_micha/auth/serializers.py:180-240`).
- How apps use the list today (read only): `hram` courses, `survey_app` and `survey_contact_app` projects, `maana` teams and groups, `jg-ferien` CSV and members in the Organisation.
- Layout and style: `src/layout/PageLayout`, `src/theme/kitSxRegistry.js`; exports in `src/index.js:49-89`; texts in `src/i18n/authTranslations.ts`.
- Preview page: `dev/entries.jsx`, `dev/main.jsx:33`, `dev/mockTransport.jsx`; entry `account-people` with `?fixture=<scene of the prototype>`.
- Correction, role codes shown today: `src/people/PeopleRow.jsx` (compact and wide form), `src/people/PersonPanel.jsx` (selection and read-only text), sorting in `src/people/peopleModel.js` (`sortPeople`), roles passed on in `src/people/PeoplePage.jsx`. The codes of an app are the keys of `ROLE_DEFINITIONS` in its settings; the English labels there do not reach the page.
- Correction, initials: `src/account/MyAccountPage.jsx:61` builds them for the own profile; prototype class `.av`.
- Correction, sorting: old rule in `src/components/userListRules.js` (`getSortValue`, `sortable`); new headings and phone selection in `src/people/PeopleList.jsx`.
- Correction, frame: `src/account/RecoveryCodes.jsx`, the block that receives the focus.
- Correction, `fd7ff7ed`: `reloadUsers` in `src/people/PersonPanel.jsx` and `PeoplePage.jsx`, `reload` in `src/people/usePeopleUsers.js`.
- Correction, own people and narrow places: `src/people/usePeopleUsers.js`, `PeopleList.jsx` (`compact`, grid template), `PeopleRow.jsx`; CSV header: `src/auth/inviteAddresses.js`.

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

Affected set; acceptance protocol `work-orders/UCM-AUTH-22.acceptance.json`. The V rows run against the preview page of the package (`dev/`, port 5140), which has no seeded stack, so the runner cannot judge them by itself: compare each pair of pictures at 375 and 1280 px and import the verdicts. Colours and typeface come from the theme of the preview page and are not compared. Fixtures use invented people only.

With `?capture` the prototype chooses phone or desktop once, when it renders, and does not follow a later resize: load it at the target width, otherwise the 1280 px picture shows the phone layout (that is how the missing initials passed the first acceptance).

## Register + commit

Row UCM-AUTH-22. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-22 (handover table in the coordinating session local_06532bbc-1b03-477d-b91a-1787f8fdbf74, "Kannst du diese koordinieren?", this order listed as "hier, nach UCM-AUTH-21"); implemented on this computer, after UCM-AUTH-21 has landed.

2026-12-22 · Operator · Correct the four deviations of the landed pages after UCM-AUTH-23: role codes, missing initials, columns of an app that cannot be sorted, the frame around the recovery codes of UCM-AUTH-21. Part A gains "Correction after acceptance"; the carried defect in the same panel (`fd7ff7ed`) is adopted by the rule for carried rows. (source: message "Korrigieren lassen" in the coordinating session local_06532bbc-1b03-477d-b91a-1787f8fdbf74, in answer to the question whether to have these deviations corrected)

2026-12-22 · Operator · The correction takes everything still open for UCM-AUTH-22: in addition own people for the exported list, the narrow container, the screen reader link of the columns and the CSV header; delivered as a minor release. (source: answer "Alles zu UCM-AUTH-22" in the Orchestrator session local_eba1a8cf-9901-45e7-ae01-3f14bd8cd3ae to the question which scope the correction should have)

## Completion


<!-- acceptance:begin -->
Acceptance (local-stack, http://127.0.0.1:5140; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-22-T1 | T | pass | 2026-12-22 23:13 | .claude/scratch/acceptance-UCM-AUTH-22 @6451385+8c02b205; scope frontend, 1 tests, batched x5; shared batch wall 9.10s; reported test time 17.74s; files/classes: tests/AccountPage.test.jsx 0.85s, tests/UserListComponent.test.jsx 1.11s, tests/accountPageGroups.test.jsx 0.26s, tests/myAccountSignIn.test.jsx 3.70s, tests/peopleInvite.test.jsx 2.12s, tests/peoplePage.test.jsx 5.32s, tests/peoplePerson.test.jsx 2.57s, tests/userGroupColumn.test.jsx 1.82s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-22-T2 | T | pass | 2026-12-22 23:13 | .claude/scratch/acceptance-UCM-AUTH-22 @6451385+8c02b205; scope frontend, 1 tests, batched x5; shared batch wall 9.10s; reported test time 17.74s; files/classes: tests/AccountPage.test.jsx 0.85s, tests/UserListComponent.test.jsx 1.11s, tests/accountPageGroups.test.jsx 0.26s, tests/myAccountSignIn.test.jsx 3.70s, tests/peopleInvite.test.jsx 2.12s, tests/peoplePage.test.jsx 5.32s, tests/peoplePerson.test.jsx 2.57s, tests/userGroupColumn.test.jsx 1.82s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-22-T3 | T | pass | 2026-12-22 23:13 | .claude/scratch/acceptance-UCM-AUTH-22 @6451385+8c02b205; scope frontend, 1 tests, batched x5; shared batch wall 9.10s; reported test time 17.74s; files/classes: tests/AccountPage.test.jsx 0.85s, tests/UserListComponent.test.jsx 1.11s, tests/accountPageGroups.test.jsx 0.26s, tests/myAccountSignIn.test.jsx 3.70s, tests/peopleInvite.test.jsx 2.12s, tests/peoplePage.test.jsx 5.32s, tests/peoplePerson.test.jsx 2.57s, tests/userGroupColumn.test.jsx 1.82s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-22-T4 | T | pass | 2026-12-22 23:13 | .claude/scratch/acceptance-UCM-AUTH-22 @6451385+8c02b205; scope frontend, 4 tests, batched x5; shared batch wall 9.10s; reported test time 17.74s; files/classes: tests/AccountPage.test.jsx 0.85s, tests/UserListComponent.test.jsx 1.11s, tests/accountPageGroups.test.jsx 0.26s, tests/myAccountSignIn.test.jsx 3.70s, tests/peopleInvite.test.jsx 2.12s, tests/peoplePage.test.jsx 5.32s, tests/peoplePerson.test.jsx 2.57s, tests/userGroupColumn.test.jsx 1.82s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| UCM-AUTH-22-T5 | T | pass | 2026-12-22 23:13 | .claude/scratch/acceptance-UCM-AUTH-22 @6451385+8c02b205; scope frontend, 1 tests, batched x5; shared batch wall 9.10s; reported test time 17.74s; files/classes: tests/AccountPage.test.jsx 0.85s, tests/UserListComponent.test.jsx 1.11s, tests/accountPageGroups.test.jsx 0.26s, tests/myAccountSignIn.test.jsx 3.70s, tests/peopleInvite.test.jsx 2.12s, tests/peoplePage.test.jsx 5.32s, tests/peoplePerson.test.jsx 2.57s, tests/userGroupColumn.test.jsx 1.82s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
| ACC-P01 | V | pass | 2026-12-22 23:14 | .claude/scratch/acceptance-UCM-AUTH-22 | 375 and 1280 px: search, filter, Einladen above the list, Eingeladen mark, roles by name; initials and role and last sign-in columns at 1280 only |
| ACC-P02 | V | pass | 2026-12-22 23:14 | .claude/scratch/acceptance-UCM-AUTH-22 | range and total with previous and next; 1280 px sortable headings and rows per page; 375 px sort selection; roles by name |
| ACC-P03 | V | pass | 2026-12-22 23:14 | .claude/scratch/acceptance-UCM-AUTH-22 | full width at 375, side panel at 1280, role by name, red delete, filled save; the 1280 prototype picture shows the panel full width, the criterion and the app agree (checked by the Orchestrator) |
| ACC-P04 | V | pass | 2026-12-22 21:50 | .claude/scratch/acceptance-UCM-AUTH-22 | 375 and 1280 px: never signed in, send invitation again, copy link, role selection |
| ACC-P05 | V | pass | 2026-12-22 21:50 | .claude/scratch/acceptance-UCM-AUTH-22 | 375 and 1280 px: panel Einladen with address field, one hint, CSV button, filled send button |
| ACC-K04 | V | pass | 2026-12-22 23:14 | .claude/scratch/acceptance-UCM-AUTH-22 | both widths: notice, ten codes with copy and download, filled confirm button, no frame around the block |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 2
- Tests: gate frontend: affected set GREEN listed 16 green 16 red 0 flaky-known 0 (source: .claude/scratch/test-gate/ui-core-micha/UCM-AUTH-22/frontend.json)
- Acceptance: 11 pass, 0 fail, 0 unclear (source: ui-core-micha/work-orders/UCM-AUTH-22.md, acceptance block)
- Review: agy/gemini-helium-medium, claude/haiku · lenses: requirements, engineering, tests, ui_review · 64 raised · 39 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-UCM-AUTH-22-r1/collected.json, .claude/scratch/review-UCM-AUTH-22-r2/collected.json)
- Findings not accepted: 3fbbcf44 none-for-rejected already_handled; 98ab19fe none-for-rejected already_handled; 052d52a3 none-for-rejected by_design; 3dd8acae none-for-rejected by_design; e82bdeec none-for-rejected incorrect; f0532382 none-for-rejected by_design; f2ce6a37 nit duplicate; 015ed137 none-for-rejected by_design; 2825d073 none-for-rejected other; a9102106 none-for-rejected other; d9d16662 none-for-rejected by_design; 295fd4e3 none-for-rejected by_design; e5d9e9ae none-for-rejected other; 3531c12e none-for-rejected by_design; 799e136a defect duplicate; 50de2580 none-for-rejected already_handled; 8dff59d9 none-for-rejected by_design; 6b24ff9f none-for-rejected incorrect; a13ae10b none-for-rejected by_design; e8849265 none-for-rejected other; 709878c9 none-for-rejected other; 69f0980a none-for-rejected other; a2c98eae none-for-rejected by_design; b548ce7d none-for-rejected by_design; 82d39029 none-for-rejected other [Judgement: add per-finding reason text]
- Carried: opened 772950fb, d48320bc, 78daa4cc, 21a4108a, 713fbf5b, 3b7de6d4; resolved 74e77a8b, 6c78083a, b5c8aad2, c58d4863, 04e5f8ca, fd7ff7ed (source: ui-core-micha/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, claude/haiku
- Part B: errors: the invite-link server code is at `invitations/mixins.py:234-256`, not :201; the line numbers in `authApi.jsx` and `AccountPage.jsx` had shifted through UCM-AUTH-21 (found by the Orchestrator)
- Lessons learned: a reset on account change belongs into each exported part, not only into the page; review material without the acceptance results makes reviewers raise missing-evidence blockers
<!-- closeout:end -->

### Correction after acceptance (5.6.0)

- Review history: the landed 5.4.0 had two rounds (native/claude-sonnet-5-6, codex/gpt-6.2-sol; 83 raised, 61 accepted). The correction is the third and closing pass of the order, released by the Envelope amendment of 2026-12-22; its two rounds are numbered 1 and 2 locally because the scratch records of the earlier rounds were gone. The block above counts the correction only.
- Rejected findings (the ids are listed above): the evidence asked for exists in the acceptance block and in `tests/myAccountSignIn.test.jsx`; the panel staying open after an app action is the ordered behaviour and it still closes after saving or deleting (`PersonPanel.run`); role codes are no longer shown, by the order; reusing one initials helper is intended; the remaining ones are duplicates or no defect in use.
- Carried keys resolved: 74e77a8b an address on the first CSV line is no longer read as a header. 6c78083a each wide cell names its column to screen readers. b5c8aad2 the list takes the narrow form by its container width. c58d4863 `loadUsers` and `usersKey`. 04e5f8ca columns of an app sort by their heading. fd7ff7ed the panel reads again in place and `reloadUsers` resolves with the new list.
- Acceptance ran on the tree before the review fixes; those change no covered view (CSV parsing, mixed-type sorting, resize rendering, unmount cleanup, avatar colour in dark themes, tests). T coverage is the green affected set afterwards. ACC-P04 and ACC-P05 keep their evidence.
- Edit after the closing round: documentation of the column sort inputs (JSDoc, changelog), comment and text only.