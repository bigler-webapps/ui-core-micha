# UCM-AUTH-19 — Reset and invite links cannot steer API paths (S279)

WO-Format: 2

## A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: a prepared reset or invite link can no longer make the page send a same-origin POST, carrying the CSRF header, to an endpoint the attacker chooses.
- Expected outcome:
  - `verifyResetToken` and `setNewPassword` encode `uid` and `token` with `encodeURIComponent` when they build the path.
  - Before any request, `PasswordInvitePage` checks the shape of `uid` and `token`: they may contain only Django's base64url and token characters (letters, digits, `-` and `_`). A link that fails the check shows the existing "invalid link" state and sends no request.
  - Valid links behave exactly as today.
- Existing capabilities: the invalid-link state of `PasswordInvitePage`; `authApi`.

## Background
- Finding S279 in `webapp-management/SECURITY_FINDINGS.md`, verified on `main` f19d608.
- Every app with `/reset/:uid/:token` and `/invite/:uid/:token` routes is affected.

## Scope
1. Encoding in `authApi.jsx`.
2. The shape check in `PasswordInvitePage.jsx`.
3. Vitest:
   - a `uid` containing `../` or `%2F` sends no request and shows the invalid state;
   - a valid pair calls the encoded path.
4. A patch release with a changelog entry.

## Non-goals / do-not-touch
- The `next` continuation in `LoginContent.jsx`.
- The backend endpoints.
- Other pages.

## Tier · precondition / gate
- Tier 3: authentication flow in a shared core, a patch release; consumers adopt it by pin bump.
- Effort: 2/10.
- No precondition.
- Gate #1 approved by the operator 2026-12-17 (see Gate record).

## Risks
- **Real tokens contain a character outside the allowed set:** check Django's token generator format (`<ts>-<hash>`) and allauth's uid encoding before fixing the pattern.

## Required evidence
- Vitest as in Scope item 3.
- Affected set: auth pages and `authApi`.

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map
- `src/pages/PasswordInvitePage.jsx:12` (`useParams`), `:47` (`verifyResetToken` call), `:68` (`setNewPassword` call).
- `src/auth/authApi.jsx:179-191` (`verifyResetToken`, `setNewPassword`; unencoded templates at `:181`, `:190`).
- Tests next to the page and `authApi` (Vitest).
- `CHANGELOG.md`, `package.json` version.
- Environment: frontend tests through the Orchestrator's run.

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Use the configured `implementation` entry and the dispatch procedure in `orchestrate-codex/references/phase-dispatch.md`, through `run-worker.py --wo UCM-AUTH-19 --repo ui-core-micha`.

Launch evidence: unverified until dispatch.

## Review routing

Tier 3: `reviewer` (requirements, engineering, tests lenses), `ui_reviewer` and `sec_reviewer`, on the corrected diff, once.

## Verification

Scoped tests through `tests.py --wo UCM-AUTH-19 --select`, then `acceptance.py`.

## Register + commit

Register through `wo.py` only. Commit on `main`. After the release, the Security chat sets S279 to `[p]`; the consumers adopt it with their next pin bump.

## Gate record

- Operator decision 2026-12-17 in the Security chat: creating the WOs, "Ja, anlegen".
- Rules set by the Security chat without a further operator decision, named for Gate #1: allow-list shape check plus encoding.
- Gate #1 approved by the operator 2026-12-17 (Security chat: "Du kannst dann aber gerne auch Welle 2 starten", the operator's own handover request; covers the scope and the rules named above).

## Completion
