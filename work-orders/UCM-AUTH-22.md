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
- Carried: none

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

## Register + commit

Row UCM-AUTH-22. The push to `main` publishes the next minor version (normal flow). Confirm the release on npm.

## Gate record

Gate #1 approved by the operator 2026-12-22 (handover table in the coordinating session local_06532bbc-1b03-477d-b91a-1787f8fdbf74, "Kannst du diese koordinieren?", this order listed as "hier, nach UCM-AUTH-21"); implemented on this computer, after UCM-AUTH-21 has landed.

## Completion
