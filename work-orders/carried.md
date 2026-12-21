# Carried findings

Accepted findings of a closing review pass that were deliberately not fixed. One line each: date, source WO, file, finding, severity.

- 2026-11-28 · UCM-NOTIF-18 · `tests/notificationServiceWorker.test.js` · the package test checks build configuration statically; no built package was inspected for the worker file · nit
- 2026-11-29 · UCM-TEST-2 · `tests/privacyChoiceBanner.test.jsx` · rendered-banner test resolves the helper's role/name queries but never runs setPrivacyChoice against the real banner to confirm a choice is saved and the banner hides · defect (tests lens)
- 2026-12-10 · UCM-CHAT-28 · `tests/externalAiConsentObjects.test.jsx` · the project-switch test does not check that the first project's selection does not leak into the second project's submitted form · defect (tests lens)
- 2026-12-10 · UCM-CHAT-28 · `tests/chatObjectScope.test.jsx` · the picker is not asserted to refresh its selection from the save response · defect (tests lens)

| Date | Source WO | File | Finding | Severity |
|---|---|---|---|---|
| 2026-12-14 | UCM-BILL-13 | src/billing/TeamBillingSection.jsx | Seat controls duplicate legacy SubscriptionSection rendering and candidate filtering. Share the presentation while preserving separate authorization rules. | defect |
| 2026-12-14 | UCM-CHAT-32 | tests/chatReplyCost.test.jsx | The effort-only test checks caption absence but would miss an empty wrapper adding spacing. | nit |
| 2026-12-14 | UCM-CHAT-34 | tests/chatSocket.test.jsx | The forwarding check overlaps generic frame coverage. Workspace tests prove title application. | nit |
| 2026-12-14 | UCM-CHAT-35 | src/chat/ChatList.jsx | Archive and Restore can leave keyboard focus unset after the row disappears. | defect |
| 2026-12-14 | UCM-CHAT-35 | tests/chatGeneratedTitle.test.jsx | User titles are covered after rename and in another row, but the initially open user-titled chat lacks a separate pre-rename check. | defect |
| 2026-12-14 | UCM-CHAT-33 | src/chat/ChatWorkspace.jsx | Retry can remain visible but do nothing when a historical turn has no issued selection or its original route or effort is unavailable. Give feedback or hide that action without substituting a route. | defect |
| 2026-12-21 | UCM-CHAT-36 | src/chat/ChatGroupGrants.jsx, src/externalAi/ExternalAiConsent.jsx | With proposals not offered the chat dialog re-sends the stored effects while the consent page sends read; a stored empty effects list leaves Speichern disabled with no chip to fix it. Pick one rule for both surfaces and test the empty case. | defect |
| 2026-12-21 | UCM-CHAT-36 | src/externalAi/ConsentControls.jsx | available() now treats a group with editable false as unavailable on the consent page too; Part A does not name this change for consent. Confirm against the DCM-CHAT-46 consent payload or limit it to the chat dialog. | defect |
| 2026-12-21 | UCM-CHAT-36 | src/chat/ChatGroupGrants.jsx, src/i18n/chatTranslations.ts | The chat dialog renders ExternalAi.* keys; a host registering only chatTranslations shows raw keys (uiCoreTranslations includes both). Move the shared grant strings to a neutral bundle or document the requirement. | defect |
| 2026-12-21 | UCM-CHAT-36 | src/externalAi/ConsentControls.jsx | The focus stop on the tooltip wrapper of a disabled chip has no role or name and no test; section titles are h2 beside the dialog title h2 and the access group repeats its label; the reason and detail expression is inline with a formatting slip (memberList ?group.members). | nit |
| 2026-12-21 | UCM-CHAT-36 | src/externalAi/ConsentControls.jsx | An enabled group with an ineffective member shows as granted without a hint now that the reauthorize hint is gone; the section header row has no wrap for long fr and sw titles at 375 px (unverified). | nit |
| 2026-12-21 | UCM-CHAT-36 | tests/grantsAccess.test.jsx, tests/chatGroupGrants.test.jsx | The shared-body test chains about 20 interactions, openDialog has an unused api parameter, stored-effects and missing-effects cases are duplicated across both files, badge assertions use substring matches, the stale reload test cannot isolate stale gating, and the group-level unavailable_reason branch has no test. | nit |

## Resolved

| Resolved | Key | Source WO | Resolved by | Finding |
| --- | --- | --- | --- | --- |
| 2026-12-14 | 6dd8308a | UCM-CHAT-34 | UCM-CHAT-35 | Standalone desktop threads without a workspace show the panel below the answers. |
| 2026-12-14 | cb405dd5 | UCM-CHAT-34 | UCM-CHAT-35 | Full references also remain visible outside the tooltip. |
| 2026-12-14 | 4c5af0d7 | UCM-CHAT-34 | UCM-CHAT-35 | Keyboard focus may be lost on menu dismissal or completion of inline rename. |
| 2026-12-14 | 97ae289b | UCM-CHAT-34 | UCM-CHAT-35 | The pending rename case starts with a user title and does not isolate the pending guard. |
| 2026-12-14 | 1c66ca57 | UCM-CHAT-34 | UCM-CHAT-35 | The flex shrink assertion alone cannot prove fit in a short host. |
