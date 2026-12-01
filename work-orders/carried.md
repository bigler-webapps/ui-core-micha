# Carried findings

Accepted findings of a closing review pass that were deliberately not fixed. One line each: date, source WO, file, finding, severity.

- 2026-11-28 · UCM-NOTIF-18 · `tests/notificationServiceWorker.test.js` · the package test checks build configuration statically; no built package was inspected for the worker file · nit
- 2026-11-29 · UCM-TEST-2 · `tests/privacyChoiceBanner.test.jsx` · rendered-banner test resolves the helper's role/name queries but never runs setPrivacyChoice against the real banner to confirm a choice is saved and the banner hides · defect (tests lens)
- 2026-12-01 · UCM-CHAT-25 · `tests/externalAiConnections.test.jsx` · consent test does not assert that an approval request is sent; the native form post cannot be observed in jsdom · defect (envelope lens)
- 2026-12-01 · UCM-CHAT-25 · `src/externalAi/ExternalAiConsent.jsx` · when loading a newly chosen project fails, the selector offers no retry for the same choice · defect (ui_review lens)
