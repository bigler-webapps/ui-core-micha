# UCM-CHAT-27 — One focus outline around the chat message field

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: clicking into the message field of the shared chat shows one focus frame, the one around the whole input row.
- Today: a second frame in the primary colour appears inside the row, and the first letter of the placeholder lies on it. Seen by the operator in Maana (4.46.0, 2026-12-07) and in jg-ferien on staging (5.1.0, 2026-12-23); the code is the same in 5.7.1.
- Cause (read in the code, not reproduced in a browser): the field takes its own outline away with `border: 0`, but the rule for the focused field in the theme (`Mui-focused`, `borderWidth: 2`) is more specific and draws it again. The field has no inner padding, so the text starts on that frame.
- Expected outcome:
  - **At rest, on hover, on focus and while disabled** the field shows no outline of its own, in the light and the dark theme.
  - **The frame of the row** with its glow stays the visible sign of keyboard focus.
  - **Placeholder and text** stand clear of every frame.
- Existing capabilities: the row already draws the focus frame (`:focus-within`).

## Scope + non-goals
- In scope: the outline of this one field, one test, the changelog entry.
- Already solved, nothing to do: the cramped field of the first report. Since UCM-CHAT-34 (4.49.2) the model picker stands in the row below the field.
- Explicit non-goals / do-not-touch: the focus rule of the theme and with it every other text field; the height, order and buttons of the row; exports, including the unused `CHAT_COMPOSER_INPUT_ACTIONS_SX`; pins of the apps.
- Carried: none
- Left out on purpose: 8bf37a23 (UCM-CHAT-38), the unused limit display in the same file; it has nothing to do with the outline.

## Tier · precondition / gate
- Tier: 1 (small, clearly localised frontend correction without new logic). The register row of 2026-12-07 says 3 and `wo.py` does not lower a tier; Tier 1 therefore holds only with the operator's decision under `## Gate record`, otherwise Tier 3 applies with its reviews.
- Effort: 1/10.
- Release: lands on `main` without a new version; the entry stands under "Unreleased" and goes out with the next ucm release.
- Precondition: no other Orchestrator writes in `ui-core-micha`.

## Risks
- **No visible focus at all** if the frame of the row were lost too. The check looks at both.

## Required evidence
- UCM-CHAT-27-T1: in `tests/chatCompactComposer.test.jsx`, with the theme of the kit, the focused field has no outline of its own; the test fails without the correction.
- A look at the chat scene of the preview page in the browser: field at rest and focused, 375 and 1280 px, light and dark.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- Style of the field: `src/chat/ChatComposer.jsx:21` (`CHAT_COMPOSER_COMPACT_FIELD_SX`), used at `:109`; frame of the row: `:20` (`CHAT_COMPOSER_INPUT_ROW_SX`)
- Focus rule of the theme (read only): `src/theme/createAppTheme.js:242`
- Registry of the chat styles: `src/chat/kitSxRegistry.js:26`
- Tests: `tests/chatCompactComposer.test.jsx`; layout checks of the same field in `tests/chatLayoutIsolation.test.jsx`
- Preview page: `dev/chatSurfaceEntry.jsx`
- Docs: `CHANGELOG.md`

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Tier 1: the Orchestrator makes the change itself; no worker, no independent review.

## Review routing

None; read the own diff and record the self-check.

## Verification

The two test files of Part B, then the look at the preview page named in Part A.

## Register + commit

Register through `wo.py`; land on `main` without raising the version, so that nothing is published. Status `done` once the evidence is recorded. Report the commit to the coordinating chat, which tells jg-ferien the version when it is published.

## Gate record

Gate #1 approved by the operator 2026-12-23 (chat "AUTH-Aufgaben koordinieren": "UCM-CHAT kannst du hier auch aufnehmen, alles ist freigegeben ausser UCM-BILL-21"). The approval covers the order as written, including its Tier 1.

## Completion

- Change: the field removes its outline as a whole (`display: none`) instead of `border: 0`, which the theme's focus rule overrode. Entry under "Unreleased"; no version change.
- UCM-CHAT-27-T1: pass, light and dark kit theme, `tests/chatCompactComposer.test.jsx`. With the old `border: 0` both new cases fail. Gate `frontend`: affected set green, 2 files, 26 tests, tree `a2f3102+76cb70c6`.
- Browser look 2026-12-23, preview `#chat-surface`: with the old style the second frame was reproduced (1280 px, light, the first letter on it). With the change: 375 and 1280 px, light and dark, at rest and focused, no outline of the field, the row frame with its glow on focus, the placeholder clear. The kit theme of this scene is light only, so dark used a temporary URL parameter in `dev/main.jsx`, reverted. Hover and disabled were not looked at; the rule has no state condition.
- Self-check (Tier 1, no independent review): own diff read, one style, one test, the changelog entry.
- Part B: accurate
