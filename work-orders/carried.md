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
| 2026-12-22 | UCM-BILL-15 | src/billing/subscription/OffersSection.jsx | The reason of a disabled Abonnieren button (member of a team, running subscription) is plain text without aria-describedby on the button. | defect |
| 2026-12-22 | UCM-BILL-15 | src/billing/subscription/TokenPricesSection.jsx | Without tokenPriceLabels the card shows a prettified English model key (Text standard) in a German UI; use a translated label per model or hide the row. | defect |
| 2026-12-22 | UCM-BILL-15 | src/components/UserGroupSelect.jsx | The save error is a role=alert without aria-describedby or error state on the Select and has no retry button (retry is re-selecting). | defect |
| 2026-12-22 | UCM-BILL-15 | src/components/UserListComponent.jsx | The group map is loaded once and not reloaded on refreshTrigger; added users show a dash until remount (useUserGroups returns reload). | nit |
| 2026-12-22 | UCM-BILL-15 | src/billing/CheckoutStatus.jsx | The remembered checkout reference is not tied to the user and is removed only on a terminal status; after an account switch in the same tab the status can stay unavailable. | nit |
| 2026-12-22 | UCM-BILL-15 | src/billing/useBilling.js, src/billing/useTeam.js | useTeamData and useTeam are two copies of one loader; useTeam can wrap useTeamData. dev/billingEntries.jsx (462 lines) and tests/billingSubscriptionPage.test.jsx (469) exceed the 400-line guideline. | nit |
| 2026-12-22 | UCM-BILL-15 | src/billing/subscription/SubscriptionCard.jsx, src/billing/subscription/BalanceSection.jsx, src/receipts/ReceiptCaptureCard.jsx, src/billing/TeamManagement.jsx, src/billing/TeamSection.jsx | Small buttons (about 30 px) at 375 px; the currency select has only an aria-label; the card status shows the internal group name User; the subscriptionHref of ReceiptCaptureCard is used without a scheme check and without it the copy points to a page that has no link. | nit |
| 2026-12-22 | UCM-BILL-15 | tests/billingCheckoutStatus.test.jsx | The paid test passes any refresh answer; no case pins what the page does when the refreshed me lacks the purchase (the old fulfilled guard was removed). | defect |
| 2026-12-22 | UCM-BILL-15 | tests/billingSubscriptionStates.test.jsx | The SUB-V16 next-month date is computed with the production helpers under the real clock (tautological); some assertions wrap the lookup in a boolean; SUB-T5 labels three tests. | defect |
| 2026-12-22 | UCM-BILL-15 | tests/billingTestKit.jsx, tests/billingPayingSource.test.jsx, tests/billingTeamManagement.test.jsx | makeApi rejects unmocked calls with a generic Error that the pages turn into error states, so unexpected calls can pass silently; ProjectBillingSection toggle with 403 not_team_payer is untested; the non-enumeration test name promises more than it asserts. | defect |
| 2026-12-22 | UCM-BILL-15 | tests/billingTranslationKeys.test.js, tests/billingInformal.test.js | REMOVED lists keys that no removed hunk contains (vacuous); one test name does not match its assertions. | nit |
| 2026-12-22 | UCM-BILL-15 | webapp-management/SHARED_CAPABILITIES.md | The Billing UI row still lists PlanPicker, SubscriptionSection, WithdrawalSection, the free-access switch and the AccountPage prop billingUsers; update it with the ucm 5.0.0 release. | nit |
| 2026-12-22 | UCM-BILL-16 | src/billing/InvitationSection.jsx, tests/billingSubscriptionPage.test.jsx | A rejecting host onChanged after accept or decline stays an unhandled rejection without a notice (as before this WO); the test that pins it swaps the process unhandledRejection listeners. | defect |
| 2026-12-22 | UCM-BILL-16 | tests/billingTeamManagement.test.jsx, tests/billingTeamName.test.jsx, tests/billingSubscriptionPage.test.jsx | The focus tests do not focus the control before the click, so the branch of focusIfLost for focus still inside the leaving control is not asserted. | defect |
| 2026-12-22 | UCM-BILL-16 | tests/billingTeamName.test.jsx, tests/billingTeamManagement.test.jsx, tests/billingSubscriptionStates.test.jsx | No case for a 403 rename or a failed removal (focus must stay), no focus assertion after a refused name, and the paid price test does not assert that the catalogue price is absent. | nit |
| 2026-12-22 | UCM-BILL-16 | src/billing/SubscriptionPage.jsx | The cancel dialog stays busy until both reloads settle, without a time limit of its own. | nit |
| 2026-12-22 | UCM-BILL-18 | src/billing/ProjectBillingSection.jsx | After a successful retry of a failed reload the notice unmounts with its retry button and the focus falls to the body. | defect |
| 2026-12-22 | UCM-BILL-18 | src/billing/ProjectBillingSection.jsx | The retry of a failed reload has no pending state, so repeated clicks start parallel reloads without feedback. | nit |
| 2026-12-22 | UCM-BILL-18 | src/billing/subscription/UsageSection.jsx | CapLine gives the meter an aria-label equal to the visible text next to it, so screen readers announce the figures twice (as before this WO). | nit |
| 2026-12-22 | UCM-BILL-18 | src/chat/ChatWorkspace.jsx, src/chat/ModelPicker.jsx | The first-default-or-first choice with initialEffort exists twice (workspace legacy fallback and picker fallback); export one helper. | nit |
| 2026-12-22 | UCM-BILL-18 | tests/billingPayingSource.test.jsx | No assertion that the badge and balances stay when the paying-source reload fails, or that the meter turns to the error colour at the cap. | nit |

## Resolved

| Resolved | Key | Source WO | Resolved by | Finding |
| --- | --- | --- | --- | --- |
| 2026-12-14 | 6dd8308a | UCM-CHAT-34 | UCM-CHAT-35 | Standalone desktop threads without a workspace show the panel below the answers. |
| 2026-12-14 | cb405dd5 | UCM-CHAT-34 | UCM-CHAT-35 | Full references also remain visible outside the tooltip. |
| 2026-12-14 | 4c5af0d7 | UCM-CHAT-34 | UCM-CHAT-35 | Keyboard focus may be lost on menu dismissal or completion of inline rename. |
| 2026-12-14 | 97ae289b | UCM-CHAT-34 | UCM-CHAT-35 | The pending rename case starts with a user title and does not isolate the pending guard. |
| 2026-12-14 | 1c66ca57 | UCM-CHAT-34 | UCM-CHAT-35 | The flex shrink assertion alone cannot prove fit in a short host. |
| 2026-12-22 | 4ca6c5f6 | UCM-BILL-15 | UCM-BILL-16 | After a successful cancel, accept, decline or remove the clicked control leaves the DOM and focus falls to the body; move focus to the heading or status line. confirmCancel also closes the dialog before the reload finished. |
| 2026-12-22 | 7603e0c5 | UCM-BILL-15 | UCM-BILL-18 | useProjectSource drops the reload error of both requests: after a successful bind or unbind whose reload fails, the section silently keeps the old paying source and button (TeamManagement and SubscriptionPage warn with retry). |
