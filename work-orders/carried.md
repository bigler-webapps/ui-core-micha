# Carried findings

Accepted findings of a closing review pass that were deliberately not fixed. One line each: date, source WO, file, finding, severity.

- 2026-11-28 · UCM-NOTIF-18 · `tests/notificationServiceWorker.test.js` · the package test checks build configuration statically; no built package was inspected for the worker file · nit
- 2026-11-29 · UCM-TEST-2 · `tests/privacyChoiceBanner.test.jsx` · rendered-banner test resolves the helper's role/name queries but never runs setPrivacyChoice against the real banner to confirm a choice is saved and the banner hides · defect (tests lens)
- 2026-12-10 · UCM-CHAT-28 · `tests/externalAiConsentObjects.test.jsx` · the project-switch test does not check that the first project's selection does not leak into the second project's submitted form · defect (tests lens)
- 2026-12-10 · UCM-CHAT-28 · `tests/chatObjectScope.test.jsx` · the picker is not asserted to refresh its selection from the save response · defect (tests lens)

| Date | Source WO | File | Finding | Severity |
|---|---|---|---|---|
| 2026-12-14 | UCM-CHAT-32 | tests/chatReplyCost.test.jsx | The effort-only test checks caption absence but would miss an empty wrapper adding spacing. | nit |
| 2026-12-14 | UCM-CHAT-34 | src/chat/ChatThread.jsx | Standalone desktop threads without a workspace show the panel below the answers. | defect |
| 2026-12-14 | UCM-CHAT-34 | src/chat/ChatSourcesPanel.jsx | Full references also remain visible outside the tooltip. | defect |
| 2026-12-14 | UCM-CHAT-34 | src/chat/ChatList.jsx | Keyboard focus may be lost on menu dismissal or completion of inline rename. | defect |
| 2026-12-14 | UCM-CHAT-34 | tests/chatGeneratedTitle.test.jsx | The pending rename case starts with a user title and does not isolate the pending guard. | defect |
| 2026-12-14 | UCM-CHAT-34 | tests/chatEmptyChats.test.jsx | The flex shrink assertion alone cannot prove fit in a short host. | defect |
| 2026-12-14 | UCM-CHAT-34 | tests/chatSocket.test.jsx | The forwarding check overlaps generic frame coverage. Workspace tests prove title application. | nit |
