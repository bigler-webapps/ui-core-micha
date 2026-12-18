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
- Operator decision 2026-12-17 in the Orchestrator session ("Ja, selbst fixen", answering whether the Orchestrator writes the dot-segment fix itself while no writer route was available; WS-GOV-94 task-specific approval). Condition set by the Security chat the same day: an independent delta `sec_review` on exactly the fix diff before landing.
- Operator decision 2026-12-18 (relayed by the Security chat): UCM-AUTH-19-T1 is not excepted; the stray `.tmp_cmp/` and `.tmp_codex_logs/` folders were moved out of the repo ("Ordner weg + neu") and `acceptance.py` is rerun only on the Security chat's go (host load). The row stays `fail` and the WO `in-review` until then.
- Operator decision 2026-12-18 (source: operator in the Security chat, quoted "Timeouts anheben + 1 Lauf"; also given in this session as "Ja, Timeouts erhöhen"): after three consecutive environmental T1 failures, raise the test timeouts repo-wide as a red-test repair (vitest `testTimeout` 15 s, Testing Library `asyncUtilTimeout` 5 s; landed `ae0884d`, test configuration only) and run UCM-AUTH-19-T1 exactly once more on the Security chat's slot. If that run is red again, no further repair: the operator decides whether to except T1.

## Completion

- Implementer: claude/sonnet (claude_subscription, Codex disabled). Fix of the round-1 engineering defect written by the Orchestrator on the operator's explicit answer (Gate record), after the Claude writer route reported "credential handoff absent" twice and the native slot was held by another session.
- Change: `authApi.jsx` builds the reset path in one private helper (`resetLinkPath`): both segments must be strings, are encoded with `encodeURIComponent`, and an empty, `.` or `..` segment throws before any request. `PasswordInvitePage.jsx` checks `^[A-Za-z0-9_-]+$` on `uid` and `token` before the verify call and before submit; a failing link shows the existing invalid-link state.
- Token format check (Risk): Django's `<base36 ts>-<hash>` token and base64url uid use only letters, digits, `-`, `_`; the pattern admits them.
- Tests: `tests/PasswordInvitePage.test.jsx` and the new `tests/authApiResetLinks.test.js`, affected-set gate GREEN, 18 tests (tree 31be786+31101127).
- Review round 1 (requirements agy/gemini-4-hydrogen-medium; engineering agy/gemini-4-hydrogen-high; tests claude/haiku; sec_review agy/gemini-4-hydrogen-high; ui_review agy/gemini-4-hydrogen-medium): 8 raised, 2 accepted (engineering defect: `.`/`..` dot segments, fixed; tests nit: valid `/invite/` case, fixed), 6 rejected (release steps are landing work; redundant-check nit by design; two conditional test findings already handled by `clearAllMocks` and the existing default import; two test nits by design). sec_review and ui_review: no findings.
- Delta review (engineering, sec_review on the revised selection, agy/gemini-4-hydrogen-high, requested by the Security chat for the sec boundary): sec_review no findings. Engineering: 4 raised, 2 accepted and fixed (strings-only guard for undefined/null segments with tests; pinned `RESET_PASSWORD_FAILED` code for `setNewPassword`), 2 rejected (the acceptance-run failure and the stray scratch folders are environment and acceptance-state facts, not a code defect). The strings-only guard and its tests joined the landing as a small inspected edit (self-check file).
- Acceptance UCM-AUTH-19-T1: fail, environmental, three runs in a row. Run 1 (2026-12-17): whole frontend scope incl. foreign scratch folders, 14 failures and 46 errors (5000-ms timeouts under host load, unresolved `react-markdown` and `user-event`). Run 2 (2026-12-18, fresh install): 2 failures, `chatWorkspace` first test (1-s `findBy` wait) and `packageEntries` main-entry import (over 60 s). Run 3 (landed `0f0397c`): 4 failures, all in other chat workspace files (`chatGeneratedTitle`, `chatReplyCaptionWorkspace`, `chatSendContext` x2). None touch the reset-link files; each failing file is green alone (28 tests in 24 s), and the failing set moves between runs, so the cause is load on this laptop during the whole-scope run, not the change. Three consecutive non-application T failures pause acceptance for the operator (AGENTS.md, Reviews).
- Red-test repair `0f0397c` (tests only): `packageEntries` stubs the `@mui/icons-material` barrel (ChatList and ConversationList import it, about 10k modules) like the chat and i18n suites already do; `chatWorkspace` first test waits up to 10 s for the first render. Self-check: mechanical, follows the existing stub convention; affected set green (8 files, 55 tests, tree 5d3184b+845a02a3).
- Dependency state: local `node_modules` was rebuilt on 2026-12-18; plain `pnpm install` was a silent no-op because pnpm resolved a stale workspace at the home directory, `--ignore-workspace` installs from the lockfile. This replaces the earlier local-gap note.
- Release: 4.50.1 (patch), changelog entry in `CHANGELOG.md`. Landed as `31a51c6` (code), `26f3e38` (register in-review), `ff8f6bc` (WO). The first publish run (50180342894) failed on a pre-existing red test from UCM-BILL-14: `themeCompleteness` "exported-object convention", two inline `sx` objects in `src/billing/TeamSubscriptionView.jsx`. pre-existing red: fixed `ead26b9` (Card and FormControlLabel sx moved to top-level objects, `TEAM_OFFER_LABEL_SX` registered in `kitSxRegistry.js`; the conditional Card sx is not inspected by the scanner and stays unregistered because the theme baseline already sets the Card `borderColor`). Publish run 50184847093: 201 files, 1699 tests green, `@micha.bigler/ui-core-micha@4.50.1` published (job log; the registry may lag).
- Final acceptance (2026-12-18, slot given by the Security chat): UCM-AUTH-19-T1 PASS on tree `bd4ab70+1e9b0a0f`, whole frontend scope, derived cause none. The three earlier failures were load flakes of this host (the failing set moved between runs, each file green alone); the repair was test configuration only (`0f0397c`, `ae0884d`). Not an operator exception: the criterion passed.
- Part B: accurate.


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-19-T1 | T | pass | 2026-12-18 13:57 | .claude/scratch/acceptance-UCM-AUTH-19 @bd4ab70+1e9b0a0f; scope frontend, 1699 tests; wall 834.38s; reported test time 830.45s; files/classes: tests/AccountPage.profileStatements.test.jsx 2.74s, tests/AccountPage.test.jsx 3.55s, tests/AccountPagePrivacyMode.test.jsx 4.36s, tests/AuthContext.test.jsx 1.20s, tests/BarChart.test.jsx 1.47s, tests/BrowserPushStep.test.jsx 1.28s, tests/ChartFrame.test.jsx 1.65s, tests/ConversationList.test.jsx 4.73s, tests/CookieConsentStep.test.jsx 2.61s, tests/EmptyState.test.jsx 1.41s, tests/LineChart.test.jsx 1.35s, tests/LoginContent.continuation.test.jsx 2.12s, tests/MessagingProvider.test.jsx 0.52s, tests/MobileBottomNav.test.jsx 1.49s, tests/NotificationBell.test.jsx 2.38s, tests/NotificationSettings.test.jsx 9.46s, tests/NotificationsProvider.test.jsx 2.05s, tests/OnboardingProvider.test.jsx 1.25s, tests/OnboardingWizard.test.jsx 1.72s, tests/PasswordChangeForm.test.jsx 1.85s, tests/PasswordInvitePage.test.jsx 2.49s, tests/PasswordSetForm.test.jsx 1.72s, tests/PopupSurface.test.jsx 1.24s, tests/PrivacyBanner.test.jsx 7.35s, tests/PrivacyFooterLinks.test.jsx 1.99s, tests/PrivacyProvider.test.jsx 4.12s, tests/ProfileComponent.refresh.test.jsx 4.71s, tests/ProfileStepContent.terms.test.jsx 9.41s, tests/PublicFooter.test.jsx 4.30s, tests/QrSignupManager.registrationContext.test.jsx 2.13s, tests/QrSignupManagerInfoBox.test.jsx 1.44s, tests/ScatterChart.test.jsx 1.75s, tests/SectionNav.test.jsx 4.33s, tests/SetupWizardShell.test.jsx 3.34s, tests/SignUpContent.test.jsx 3.25s, tests/SignUpPage.test.jsx 2.77s, tests/SignupConfirmContent.test.jsx 3.68s, tests/SoftChip.test.jsx 3.19s, tests/StatTile.test.jsx 0.61s, tests/SupportRecoveryRequestsTab.test.jsx 7.39s, tests/Thread.test.jsx 2.97s, tests/TimeSeriesChart.test.jsx 5.41s, tests/UserListComponent.test.jsx 7.64s, tests/UserMenu.test.jsx 1.83s, tests/UserMenuLegal.test.jsx 1.73s, tests/accountPageBillingOperator.test.jsx 3.94s, tests/accountPageGroups.test.jsx 1.51s, tests/apiClientLanguage.test.js 0.02s, tests/apiClientPublicPaths.test.js 3.91s, tests/authApiLogin.test.js 0.05s, tests/authApiRegistration.test.js 0.01s, tests/authApiResetLinks.test.js 0.02s, tests/authBootstrap.test.jsx 0.76s, tests/authErrorCodeRendering.test.jsx 3.77s, tests/authErrors.test.js 0.01s, tests/authPageWrappers.test.jsx 3.17s, tests/authTranslations.test.js 0.05s, tests/billingAbo.test.jsx 4.45s, tests/billingAccessColumn.test.jsx 7.50s, tests/billingApi.test.js 0.10s, tests/billingCheckoutContext.test.js 0.03s, tests/billingChoosePlan.test.jsx 3.90s, tests/billingComponents.test.jsx 1.72s, tests/billingContracts.test.jsx 4.47s, tests/billingDeclarations.test.jsx 10.84s, tests/billingExports.test.js 0.00s, tests/billingHardening.test.jsx 2.74s, tests/billingInformal.test.js 0.06s, tests/billingOperator.test.jsx 5.14s, tests/billingOperatorAccountPage.test.jsx 1.48s, tests/billingOperatorApi.test.js 0.05s, tests/billingOperatorReview.test.jsx 3.17s, tests/billingOperatorReview2.test.jsx 3.70s, tests/billingOperatorTranslations.test.js 0.02s, tests/billingOrigins.test.jsx 2.49s, tests/billingOriginsTable.test.jsx 0.90s, tests/billingOriginsTranslations.test.js 0.02s, tests/billingPlanPicker.test.jsx 12.14s, tests/billingPublicExports.test.js 0.01s, tests/billingPurchases.test.jsx 4.71s, tests/billingSeats.test.jsx 4.91s, tests/billingSubscriptionSection.test.jsx 12.92s, tests/billingTeamCheckout.test.jsx 3.29s, tests/billingTeamContext.test.jsx 3.12s, tests/billingTranslations.test.js 0.08s, tests/billingWithdrawal.test.jsx 10.85s, tests/billingWithdrawalReview.test.jsx 2.20s, tests/chart-api-census.test.js 0.10s, tests/chartAxisTickBand.test.jsx 1.20s, tests/chartDefaults.test.js 1.42s, tests/chartLabels.test.js 0.06s, tests/chartsPalette.test.js 0.05s, tests/chatActiveChat.test.jsx 7.47s, tests/chatApi.test.js 0.01s, tests/chatCompactComposer.test.jsx 3.95s, tests/chatComposeStartCatalogue.test.jsx 9.34s, tests/chatComposerDraft.test.jsx 8.27s, tests/chatDriverNames.test.jsx 1.15s, tests/chatEmptyChats.test.jsx 8.08s, tests/chatExports.test.js 0.01s, tests/chatExtensions.test.jsx 19.38s, tests/chatGeneratedTitle.test.jsx 9.85s, tests/chatGrantLocaleRefresh.test.jsx 5.40s, tests/chatGroupGrants.test.jsx 8.59s, tests/chatGroupReauthorization.test.jsx 8.32s, tests/chatHostInput.test.jsx 9.77s, tests/chatLayoutIsolation.test.jsx 2.81s, tests/chatLimitLinksSteps.test.jsx 10.25s, tests/chatList.test.jsx 6.71s, tests/chatManagedFamilies.test.jsx 5.21s, tests/chatObjectScope.test.jsx 3.41s, tests/chatParallelStart.test.jsx 3.55s, tests/chatPicker.test.jsx 3.49s, tests/chatPickerCompact.test.jsx 18.81s, tests/chatPickerLevels.test.jsx 2.37s, tests/chatProtectedDisplay.test.jsx 18.70s, tests/chatReplyCaptionWorkspace.test.jsx 4.28s, tests/chatReplyCost.test.jsx 0.83s, tests/chatReviewFixes.test.jsx 7.36s, tests/chatSendContext.test.jsx 29.54s, tests/chatSocket.test.jsx 0.29s, tests/chatSourcesPanel.test.jsx 2.30s, tests/chatSummary.test.jsx 0.99s, tests/chatThread.test.jsx 5.11s, tests/chatTranslations.test.js 0.05s, tests/chatTurnError.test.jsx 2.34s, tests/chatWorkspace.test.jsx 56.98s, tests/checkKitIntegration.test.jsx 4.61s, tests/chunkLoadRecovery.test.js 0.24s, tests/createAppTheme.test.js 0.24s, tests/createAppThemeDark.test.js 0.85s, tests/createAppThemeLightGuard.test.js 0.10s, tests/createAppThemePageContrast.test.js 0.21s, tests/createAppThemeTypography.test.js 0.11s, tests/designReferences.test.js 0.03s, tests/errorCallSiteGuard.test.js 0.41s, tests/exportChart.test.js 1.60s, tests/externalAiAdoption.test.jsx 2.40s, tests/externalAiConnections.test.jsx 5.13s, tests/externalAiConsentLayout.test.jsx 2.25s, tests/externalAiConsentObjects.test.jsx 5.71s, tests/feedApi.test.js 0.01s, tests/i18nAggregate.test.js 0.36s, tests/i18nGermanVariant.test.js 0.20s, tests/loginPageErrorResolution.test.jsx 2.84s, tests/messagingApi.test.js 0.07s, tests/messagingChunk6.test.jsx 3.36s, tests/messagingCompactBubble.test.jsx 1.98s, tests/messagingComposer.test.jsx 5.59s, tests/messagingComposerChunk5.test.jsx 9.27s, tests/messagingContractConformance.test.js 0.05s, tests/messagingDirectMessageLauncher.test.jsx 11.35s, tests/messagingExports.test.js 0.01s, tests/messagingInteractions.test.jsx 6.13s, tests/messagingLastMessagePreview.test.jsx 0.86s, tests/messagingLinkify.test.jsx 1.41s, tests/messagingMessageActions.test.jsx 4.27s, tests/messagingMsg6.test.jsx 1.68s, tests/messagingMsg6f.test.jsx 1.45s, tests/messagingMsg6g.test.jsx 3.47s, tests/messagingMsg6h.test.jsx 2.85s, tests/messagingMsg6i.test.jsx 4.01s, tests/messagingPollRendering.test.jsx 2.31s, tests/messagingReactionMerge.test.jsx 0.90s, tests/messagingReadTicksTooltip.test.jsx 0.24s, tests/messagingThreadReceipts.test.jsx 2.55s, tests/messagingThreadingQuoting.test.jsx 8.06s, tests/messagingUnreadLifecycle.test.jsx 1.08s, tests/notificationFeedContract.test.js 0.01s, tests/notificationIdentityIsolation.test.jsx 1.09s, tests/notificationInboxLifecycle.test.jsx 1.24s, tests/notificationServiceWorker.test.js 0.03s, tests/notificationsApi.test.js 0.01s, tests/notificationsBootstrap.test.jsx 0.41s, tests/notificationsExports.test.js 0.01s, tests/onboardingDescriptors.test.js 0.02s, tests/packageEntries.test.js 49.95s, tests/packageTreeShaking.test.js 13.37s, tests/pageTitles.test.jsx 1.22s, tests/privacyAdoption.test.jsx 3.90s, tests/privacyApi.test.jsx 0.01s, tests/privacyChoice.test.js 0.03s, tests/privacyChoiceBanner.test.jsx 1.11s, tests/privacyChoiceBuild.test.js 75.38s, tests/privacyReviewHardening.test.jsx 0.68s, tests/privacyServiceRegistry.test.jsx 0.70s, tests/realtime.test.jsx 1.35s, tests/receiptsApi.test.js 0.14s, tests/receiptsComponents.test.jsx 4.49s, tests/receiptsOverlayPlacement.test.jsx 1.44s, tests/receiptsReviewFixes.test.jsx 5.17s, tests/receiptsReviewParity.test.jsx 4.40s, tests/receiptsTranslations.test.js 0.02s, tests/resolveErrorText.test.js 0.01s, tests/setupTranslations.test.jsx 2.45s, tests/signUpPreferredMode.test.jsx 1.22s, tests/stepSelection.test.js 0.01s, tests/termsApi.test.js 0.01s, tests/themeCompleteness.test.js 2.85s, tests/timeSeriesLegend.test.js 1.77s, tests/userScreenTranslations.test.jsx 3.71s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup |  |
<!-- acceptance:end -->