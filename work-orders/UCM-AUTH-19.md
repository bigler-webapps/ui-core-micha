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

## Completion

- Implementer: claude/sonnet (claude_subscription, Codex disabled). Fix of the round-1 engineering defect written by the Orchestrator on the operator's explicit answer (Gate record), after the Claude writer route reported "credential handoff absent" twice and the native slot was held by another session.
- Change: `authApi.jsx` builds the reset path in one private helper (`resetLinkPath`): both segments must be strings, are encoded with `encodeURIComponent`, and an empty, `.` or `..` segment throws before any request. `PasswordInvitePage.jsx` checks `^[A-Za-z0-9_-]+$` on `uid` and `token` before the verify call and before submit; a failing link shows the existing invalid-link state.
- Token format check (Risk): Django's `<base36 ts>-<hash>` token and base64url uid use only letters, digits, `-`, `_`; the pattern admits them.
- Tests: `tests/PasswordInvitePage.test.jsx` and the new `tests/authApiResetLinks.test.js`, affected-set gate GREEN, 18 tests (tree 31be786+31101127).
- Review round 1 (requirements agy/gemini-4-hydrogen-medium; engineering agy/gemini-4-hydrogen-high; tests claude/haiku; sec_review agy/gemini-4-hydrogen-high; ui_review agy/gemini-4-hydrogen-medium): 8 raised, 2 accepted (engineering defect: `.`/`..` dot segments, fixed; tests nit: valid `/invite/` case, fixed), 6 rejected (release steps are landing work; redundant-check nit by design; two conditional test findings already handled by `clearAllMocks` and the existing default import; two test nits by design). sec_review and ui_review: no findings.
- Delta review (engineering, sec_review on the revised selection, agy/gemini-4-hydrogen-high, requested by the Security chat for the sec boundary): sec_review no findings. Engineering: 4 raised, 2 accepted and fixed (strings-only guard for undefined/null segments with tests; pinned `RESET_PASSWORD_FAILED` code for `setNewPassword`), 2 rejected (the acceptance-run failure and the stray scratch folders are environment and acceptance-state facts, not a code defect). The strings-only guard and its tests joined the landing as a small inspected edit (self-check file).
- Acceptance UCM-AUTH-19-T1: fail, environmental. `acceptance.py` runs the whole frontend scope (1115 tests incl. foreign scratch folders): 14 failures, 46 errors are 5000-ms timeouts under host load and unresolved imports (`react-markdown`, `@testing-library/user-event`), none in the reset-link files. Rerun pending (Gate record).
- Release: 4.50.1 (patch), changelog entry in `CHANGELOG.md`. Landed as `31a51c6` (code), `26f3e38` (register in-review), `ff8f6bc` (WO). The first publish run (50180342894) failed on a pre-existing red test from UCM-BILL-14: `themeCompleteness` "exported-object convention", two inline `sx` objects in `src/billing/TeamSubscriptionView.jsx`. pre-existing red: fixed `ead26b9` (Card and FormControlLabel sx moved to top-level objects, `TEAM_OFFER_LABEL_SX` registered in `kitSxRegistry.js`; the conditional Card sx is not inspected by the scanner and stays unregistered because the theme baseline already sets the Card `borderColor`). Publish run 50184847093: 201 files, 1699 tests green, `@micha.bigler/ui-core-micha@4.50.1` published (job log; the registry may lag).
- Local gap: the local `node_modules` of ui-core-micha lacks `react-markdown` and `@testing-library/user-event` although declared (`pnpm install --frozen-lockfile --force` reports "up to date"), so `themeCompleteness` and the billing picker suites cannot load locally; CI is the evidence for them.
- Part B: accurate.


<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: application)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| UCM-AUTH-19-T1 | T | fail | 2026-12-17 23:54 | .claude/scratch/acceptance-UCM-AUTH-19 @31be786+0ad5eb22; scope frontend, 1115 tests; wall 1744.56s; reported test time 837.93s; files/classes: .tmp_cmp/apps.test.js 69.99s, .tmp_cmp/apps3.test.js 55.13s, .tmp_cmp/cmp.test.js 0.04s, .tmp_codex_logs/headcheck2/tests/createAppThemeLightGuard.test.js 0.04s, tests/AccountPage.profileStatements.test.jsx 6.72s, tests/AccountPage.test.jsx 11.57s, tests/AccountPagePrivacyMode.test.jsx 18.17s, tests/AuthContext.test.jsx 1.08s, tests/BarChart.test.jsx 1.12s, tests/BrowserPushStep.test.jsx 2.55s, tests/ChartFrame.test.jsx 3.48s, tests/EmptyState.test.jsx 1.31s, tests/LineChart.test.jsx 1.70s, tests/NotificationSettings.test.jsx 12.15s, tests/NotificationsProvider.test.jsx 2.40s, tests/OnboardingProvider.test.jsx 1.45s, tests/OnboardingWizard.test.jsx 3.28s, tests/PasswordChangeForm.test.jsx 5.92s, tests/PasswordSetForm.test.jsx 3.18s, tests/PopupSurface.test.jsx 2.12s, tests/PrivacyBanner.test.jsx 4.23s, tests/PrivacyProvider.test.jsx 7.48s, tests/ProfileStepContent.terms.test.jsx 15.20s, tests/QrSignupManagerInfoBox.test.jsx 2.03s, tests/ScatterChart.test.jsx 2.68s, tests/SectionNav.test.jsx 9.59s, tests/SignUpPage.test.jsx 7.81s, tests/SignupConfirmContent.test.jsx 2.51s, tests/SoftChip.test.jsx 4.62s, tests/StatTile.test.jsx 0.98s, tests/SupportRecoveryRequestsTab.test.jsx 4.69s, tests/TimeSeriesChart.test.jsx 11.78s, tests/UserListComponent.test.jsx 12.10s, tests/UserMenuLegal.test.jsx 3.21s, tests/accountPageBillingOperator.test.jsx 3.60s, tests/accountPageGroups.test.jsx 3.71s, tests/apiClientLanguage.test.js 0.05s, tests/apiClientPublicPaths.test.js 4.63s, tests/authApiLogin.test.js 0.01s, tests/authApiRegistration.test.js 0.01s, tests/authApiResetLinks.test.js 0.02s, tests/authErrors.test.js 0.01s, tests/authPageWrappers.test.jsx 2.91s, tests/authTranslations.test.js 0.02s, tests/billingAccessColumn.test.jsx 7.12s, tests/billingApi.test.js 0.49s, tests/billingCheckoutContext.test.js 0.05s, tests/billingChoosePlan.test.jsx 5.12s, tests/billingComponents.test.jsx 1.59s, tests/billingContracts.test.jsx 7.32s, tests/billingDeclarations.test.jsx 12.85s, tests/billingExports.test.js 0.01s, tests/billingInformal.test.js 0.60s, tests/billingOperator.test.jsx 13.43s, tests/billingOperatorAccountPage.test.jsx 0.93s, tests/billingOperatorApi.test.js 0.06s, tests/billingOperatorReview.test.jsx 2.57s, tests/billingOperatorTranslations.test.js 0.03s, tests/billingOriginsTable.test.jsx 1.39s, tests/billingOriginsTranslations.test.js 0.03s, tests/billingPlanPicker.test.jsx 0.00s, tests/billingPublicExports.test.js 0.01s, tests/billingSeats.test.jsx 11.19s, tests/billingSubscriptionSection.test.jsx 16.40s, tests/billingTeamContext.test.jsx 9.39s, tests/billingTranslations.test.js 0.17s, tests/billingWithdrawal.test.jsx 7.49s, tests/chart-api-census.test.js 0.26s, tests/chartDefaults.test.js 2.55s, tests/chartLabels.test.js 0.15s, tests/chartsPalette.test.js 0.04s, tests/chatApi.test.js 0.01s, tests/chatCompactComposer.test.jsx 0.00s, tests/chatComposerDraft.test.jsx 0.00s, tests/chatDriverNames.test.jsx 1.44s, tests/chatEmptyChats.test.jsx 0.00s, tests/chatExports.test.js 0.00s, tests/chatExtensions.test.jsx 0.00s, tests/chatGeneratedTitle.test.jsx 0.00s, tests/chatGrantLocaleRefresh.test.jsx 7.55s, tests/chatGroupGrants.test.jsx 0.00s, tests/chatGroupReauthorization.test.jsx 26.64s, tests/chatHostInput.test.jsx 0.00s, tests/chatList.test.jsx 22.51s, tests/chatObjectScope.test.jsx 9.76s, tests/chatParallelStart.test.jsx 0.00s, tests/chatPicker.test.jsx 6.09s, tests/chatPickerLevels.test.jsx 2.17s, tests/chatProtectedDisplay.test.jsx 0.00s, tests/chatReplyCaptionWorkspace.test.jsx 0.00s, tests/chatReviewFixes.test.jsx 0.00s, tests/chatSendContext.test.jsx 0.00s, tests/chatSourcesPanel.test.jsx 0.00s, tests/chatSummary.test.jsx 0.00s, tests/chatTranslations.test.js 0.11s, tests/chatTurnError.test.jsx 0.00s, tests/chatWorkspace.test.jsx 0.00s, tests/chunkLoadRecovery.test.js 0.21s, tests/createAppTheme.test.js 0.08s, tests/createAppThemeDark.test.js 0.51s, tests/createAppThemeLightGuard.test.js 0.04s, tests/createAppThemePageContrast.test.js 0.22s, tests/createAppThemeTypography.test.js 0.02s, tests/designReferences.test.js 0.04s, tests/errorCallSiteGuard.test.js 0.75s, tests/exportChart.test.js 3.23s, tests/externalAiConnections.test.jsx 25.02s, tests/externalAiConsentLayout.test.jsx 8.79s, tests/externalAiConsentObjects.test.jsx 14.44s, tests/feedApi.test.js 0.01s, tests/i18nAggregate.test.js 1.02s, tests/i18nGermanVariant.test.js 0.53s, tests/messagingApi.test.js 0.11s, tests/messagingChunk6.test.jsx 6.25s, tests/messagingCompactBubble.test.jsx 2.07s, tests/messagingComposer.test.jsx 6.69s, tests/messagingComposerChunk5.test.jsx 12.40s, tests/messagingContractConformance.test.js 0.05s, tests/messagingDirectMessageLauncher.test.jsx 9.29s, tests/messagingExports.test.js 0.01s, tests/messagingInteractions.test.jsx 16.76s, tests/messagingLastMessagePreview.test.jsx 2.13s, tests/messagingLinkify.test.jsx 1.58s, tests/messagingMessageActions.test.jsx 9.35s, tests/messagingMsg6f.test.jsx 2.40s, tests/messagingMsg6g.test.jsx 5.26s, tests/messagingReactionMerge.test.jsx 4.17s, tests/messagingThreadingQuoting.test.jsx 6.13s, tests/notificationFeedContract.test.js 0.01s, tests/notificationIdentityIsolation.test.jsx 2.27s, tests/notificationInboxLifecycle.test.jsx 1.31s, tests/notificationServiceWorker.test.js 0.05s, tests/notificationsApi.test.js 0.01s, tests/notificationsBootstrap.test.jsx 0.35s, tests/notificationsExports.test.js 0.18s, tests/onboardingDescriptors.test.js 0.01s, tests/packageEntries.test.js 71.81s, tests/packageTreeShaking.test.js 16.92s, tests/pageTitles.test.jsx 1.89s, tests/privacyAdoption.test.jsx 6.56s, tests/privacyApi.test.jsx 0.02s, tests/privacyChoice.test.js 0.03s, tests/privacyChoiceBanner.test.jsx 2.71s, tests/privacyChoiceBuild.test.js 72.52s, tests/privacyServiceRegistry.test.jsx 0.64s, tests/realtime.test.jsx 2.57s, tests/receiptsApi.test.js 0.17s, tests/receiptsOverlayPlacement.test.jsx 2.45s, tests/receiptsReviewFixes.test.jsx 10.38s, tests/receiptsReviewParity.test.jsx 4.17s, tests/receiptsTranslations.test.js 0.02s, tests/resolveErrorText.test.js 0.01s, tests/setupTranslations.test.jsx 4.23s, tests/signUpPreferredMode.test.jsx 3.49s, tests/stepSelection.test.js 0.01s, tests/termsApi.test.js 0.01s, tests/themeCompleteness.test.js 0.00s, tests/timeSeriesLegend.test.js 1.62s, tests/userScreenTranslations.test.jsx 7.11s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | [criterion] scope frontend: 1115 tests, 14 failures, 46 errors |
<!-- acceptance:end -->