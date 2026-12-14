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

## Resolved

| Resolved | Key | Source WO | Resolved by | Finding |
| --- | --- | --- | --- | --- |
| 2026-12-14 | 6dd8308a | UCM-CHAT-34 | UCM-CHAT-35 | Standalone desktop threads without a workspace show the panel below the answers. |
| 2026-12-14 | cb405dd5 | UCM-CHAT-34 | UCM-CHAT-35 | Full references also remain visible outside the tooltip. |
| 2026-12-14 | 4c5af0d7 | UCM-CHAT-34 | UCM-CHAT-35 | Keyboard focus may be lost on menu dismissal or completion of inline rename. |
| 2026-12-14 | 97ae289b | UCM-CHAT-34 | UCM-CHAT-35 | The pending rename case starts with a user title and does not isolate the pending guard. |
| 2026-12-14 | 1c66ca57 | UCM-CHAT-34 | UCM-CHAT-35 | The flex shrink assertion alone cannot prove fit in a short host. |
