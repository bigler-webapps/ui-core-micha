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
| 2026-12-22 | UCM-BILL-16 | tests/billingTeamManagement.test.jsx, tests/billingTeamName.test.jsx, tests/billingSubscriptionPage.test.jsx | The focus tests do not focus the control before the click, so the branch of focusIfLost for focus still inside the leaving control is not asserted. | defect |
| 2026-12-22 | UCM-BILL-16 | tests/billingTeamName.test.jsx, tests/billingTeamManagement.test.jsx, tests/billingSubscriptionStates.test.jsx | No case for a 403 rename or a failed removal (focus must stay), no focus assertion after a refused name, and the paid price test does not assert that the catalogue price is absent. | nit |
| 2026-12-22 | UCM-BILL-18 | src/billing/ProjectBillingSection.jsx | After a successful retry of a failed reload the notice unmounts with its retry button and the focus falls to the body. | defect |
| 2026-12-22 | UCM-BILL-18 | src/billing/ProjectBillingSection.jsx | The retry of a failed reload has no pending state, so repeated clicks start parallel reloads without feedback. | nit |
| 2026-12-22 | UCM-BILL-18 | src/chat/ChatWorkspace.jsx, src/chat/ModelPicker.jsx | The first-default-or-first choice with initialEffort exists twice (workspace legacy fallback and picker fallback); export one helper. | nit |
| 2026-12-22 | UCM-BILL-18 | tests/billingPayingSource.test.jsx | No assertion that the badge and balances stay when the paying-source reload fails, or that the meter turns to the error colour at the cap. | nit |
| 2026-12-22 | UCM-NOTIF-19 | src/notifications/NotificationSettings.jsx | The full page shows push as on from the device subscription alone, while the short rows also require the account to list that endpoint, and it keeps its own copy of the push and matrix handling. Let the full page use the shared hook. | defect |
| 2026-12-22 | UCM-NOTIF-19 | src/notifications/pushDevice.js | When saving the subscription answers 409 (endpoint of another account), the browser keeps the subscription, so that account's messages can still reach this device while the page shows push off. Behaviour taken over from the full page. | defect |
| 2026-12-22 | UCM-NOTIF-19 | tests/NotificationSettingsRows.test.jsx | The selection with only one of the two pairs is not checked for its option list, and these branches are untested: push enable failing without 409, content choice failing, the revert that fails itself, the reload after a failed save (the pending-save test never reaches the revert). | defect |
| 2026-12-22 | UCM-NOTIF-19 | tests/NotificationBellGroups.test.jsx, src/notifications/feedEntryDates.js | No test pins the day count across a clock change or an impossible date, and the due date read from the entry content is not asserted. | defect |
| 2026-12-22 | UCM-NOTIF-19 | src/notifications/NotificationBellPanel.jsx | The feed offers no first-load flag, so a bell opened before the first page arrives shows the up-to-date text for a moment. | nit |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountPage.test.jsx | No test switches the signed-in account, so removing the per-account keys of the page and its topics keeps the suite green while the previous account's draft, codes, passkeys or connections could stay on screen. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/accountLanguage.test.jsx | The skip of a superseded language save before it is sent is not pinned: no test queues a save and then changes the account. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/accountLanguage.test.jsx | No case for a visitor who chooses while loading, gets no user and signs in later; the choice must not be written to the account. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | No assertion that the profile is read again after switching the second step on or off or after adding or removing a passkey. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | With two accounts of one provider the disconnect of the second is never confirmed, so disconnecting the first one instead would pass. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | Failures of switching off the second step, creating new recovery codes and requesting the setup key are untested. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | A rejected passkey removal and a passkey add that fails for another reason than cancel are untested. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | Removing a stale error from the connect return address, a rejected connect and the unlock on pageshow are untested. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | No case with mfa_recovery_codes false, so showing the codes step to an app without recovery codes would pass. | defect |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | The project-wide required_auth_factor_count of 2 is untested; only the user count and two_factor_required are exercised. | defect |
| 2026-12-22 | UCM-AUTH-21 | src/index.js | The new public exports have no export test. | nit |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountPage.test.jsx | The former-address fallbacks without password change or two-step, the filter against built-in row keys and the function forms of the app props are untested. | nit |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | Each password rule hint is asserted in one direction only. | nit |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountPage.test.jsx | The case for the unchanged old account page mocks the old components and cannot fail for this change. | nit |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountPage.test.jsx | The it.each over one and two required factors asserts the same text twice. | nit |
| 2026-12-22 | UCM-AUTH-21 | src/i18n/authTranslations.ts | The MyAccount texts (about 750 lines) were appended to an already oversized auth bundle; move them into a module of their own. | nit |
| 2026-12-22 | UCM-AUTH-21 | tests/myAccountSignIn.test.jsx | The file is well over 400 lines and covers five topics; split it by topic. | nit |
| 2026-12-22 | UCM-AUTH-21 | src/account/AccountPasskeySettings.jsx, src/account/AccountConnectionSettings.jsx, src/account/AccountTwoFactorSettings.jsx | Keyboard focus falls to the page body after a confirmed destructive step and after leaving the setup steps. | nit |
| 2026-12-22 | UCM-AUTH-21 | src/account/AccountPasswordSettings.jsx | The show/hide password icon buttons have an accessible name but no tooltip. | nit |
| 2026-12-22 | UCM-AUTH-21 | src/account/AccountPrivacySettings.jsx | Arrow keys with Alt or Meta are swallowed while a privacy radio has focus, so Alt+Left does not go back there. | nit |
| 2026-12-22 | UCM-AUTH-23 | tests/accessCodesAndQr.test.jsx | No test shows that qrRuleContent or supportedRegistrationRules restrict the ways in the invitation panel. | defect |
| 2026-12-22 | UCM-AUTH-23 | tests/signInRules.test.jsx | No test shows that the rules and support tabs are absent without their rights, or that an extraTabs entry with one of those values is dropped. | defect |
| 2026-12-22 | UCM-AUTH-23 | tests/supportRequests.test.jsx | The settled-meanwhile pre-check is exercised through approving only, not through refusing. | defect |
| 2026-12-22 | UCM-AUTH-23 | tests/accessCodesAndQr.test.jsx, tests/supportRequests.test.jsx | Failed code create, delete or copy, a failed helper add or remove, and the double-submit guards (create, delete, compact QR) are untested. | nit |
| 2026-12-22 | UCM-AUTH-23 | tests/accessCodesAndQr.test.jsx, tests/peoplePage.test.jsx | The QR reset on panel close is asserted without waiting; the policy warning for a user with only the code or QR right and the saved-rule update of the invite ways are untested. | nit |
| 2026-12-22 | UCM-AUTH-23 | src/people/SupportHelpers.jsx | The standalone export reads no rights; an app that places it shows add and remove to anyone, and only the server refuses. | nit |
| 2026-12-22 | UCM-AUTH-23 | src/people/SupportRequests.jsx | Every PeoplePage mount reads all requests, settled ones included, for the tab count; with the right, the Support tab also reads the whole user list on each mount. | nit |
| 2026-12-22 | UCM-AUTH-23 | django-core-micha src/django_core_micha/auth/views.py, recovery.py (server) | Approve and reject do not check that the request is still pending and never answer 409, so a decided request can be decided again; the client re-read is the only guard (as before this WO). | defect |
| 2026-12-22 | UCM-AUTH-23 | src/people/AccessCodes.jsx | The code generator duplicates the one in src/components/AccessCodeManager.jsx. | nit |
| 2026-12-22 | UCM-AUTH-23 | src/components/QrSignupManager.jsx | About 450 lines with a second render branch for the compact view; move it into its own module. | nit |
| 2026-12-22 | UCM-AUTH-23 | src/people/SignInRules.jsx | A switch or radio is disabled while its own save runs, so keyboard focus is lost. | nit |
| 2026-12-22 | UCM-AUTH-23 | src/people/SupportRequests.jsx | Without the helper right the second column stays empty at desktop width. | nit |
| 2026-12-22 | UCM-AUTH-22 | src/people/PeopleRow.jsx | The narrow-container threshold repeats the column widths of the grid template in a second list; a change to one does not reach the other. | nit |
| 2026-12-22 | UCM-AUTH-22 | tests/peoplePage.test.jsx | Not pinned: toggling the loader or account key, the return from narrow to wide, role-name aliases and fallbacks, initials without names, a non-text column label, the recovery block's focus outline, and the standalone reloadRef wiring. | nit |
| 2026-12-22 | UCM-AUTH-22 | src/people/PeopleList.jsx | A column of an app whose label is not text loses the sort direction in the accessible name of its heading button. | nit |
| 2026-12-22 | UCM-AUTH-22 | src/people/PeopleRow.jsx | A column label that holds a control is repeated, hidden but focusable, in every wide row. | defect |
| 2026-12-22 | UCM-AUTH-22 | tests/peoplePage.test.jsx, tests/peopleUsers.test.jsx | Not pinned: an app role name winning over a built-in one, the empty role, a failing own loader and its retry, the hidden column prefixes, the reverse settle order and a failing newer read, boolean, date and descending column sorting. | defect |
| 2026-12-22 | UCM-AUTH-22 | src/people/peopleModel.js | Sorting calls the app's sort value and the role name on every comparison instead of once per person. | nit |
| 2026-12-23 | UCM-CHAT-37 | src/chat/ChatWorkspace.jsx | With hideChatNavigation and no active chat the workspace renders nothing, with no loading or empty status; the app has to supply activeChatId. | defect |
| 2026-12-23 | UCM-CHAT-37 | src/chat/ChatWorkspace.jsx | The fallback header row (hidden navigation, permission or lost connection) has no bottom border and no wrapping like the title row, so the layout can shift. | nit |
| 2026-12-23 | UCM-CHAT-37 | tests/chatPlainWindow.test.jsx | No test pins that the actions row is hidden when the composer has no actions. | nit |
| 2026-12-23 | UCM-CHAT-38 | src/chat/ChatWorkspace.jsx | While a model or effort change is being stored the composer gets its disconnected state instead of a saving state, and the picker stays enabled (the path with issued selections already did this). | defect |
| 2026-12-23 | UCM-CHAT-38 | src/chat/usePendingChoices.js, src/chat/ChatWorkspace.jsx | A PATCH that never settles keeps sending blocked until a reload, with no message and no time limit. | nit |
| 2026-12-23 | UCM-CHAT-38 | src/chat/ChatComposer.jsx, src/i18n/chatTranslations.ts | The chat window no longer passes usageLimit; the composer prop, its meter and the Chat.limit* texts have no caller in ucm. | nit |
| 2026-12-23 | UCM-CHAT-38 | tests/chatStoredChoice.test.jsx | Not pinned: only one PATCH in flight at a time, a refused first change followed by a valid second one, the composer send path while a change is stored, a scope switch during a PATCH, and the payload of the queued request after a refusal. | nit |
| 2026-12-23 | UCM-CHAT-38 | tests/chatParallelStart.test.jsx, tests/chatReviewFixes.test.jsx | Catalogue entry fixtures omit the model field that dcm 5 serves. | nit |
| 2026-12-23 | UCM-BILL-20 | src/billing/subscription/TokenPricesSection.jsx | A version of three or more single digits is joined only pairwise ("claude-opus-5-5-1" reads as "Claude Opus 5.5 1"). | nit |
| 2026-12-23 | UCM-BILL-20 | tests/billingPriceDisplay.test.jsx | The hidden team offer without a EUR price is pinned only by the button count, and the edge cases of the model name rule (longer versions, upper-case family, empty key) are unpinned. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/subscription/BalanceSection.jsx | The holder of a seat sees no date for the shared balance, which ends with the month: `team/` serves a member no such date, so this needs the server first (BILL21-07). | defect |
| 2026-12-23 | UCM-BILL-21 | src/i18n/billingTranslations.ts | A failed `team/` load reads "Team konnte nicht geladen werden" also in apps where projects count by owner. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | The scene matrix does not open the dialog and panel scenes in all three currencies; price, tax and seller before payment are asserted in CHF only. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/SubscriptionPage.jsx | In an app without offers, a token payer without subscription or trial sees a "Kein Abo" block for something the app does not sell. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx, tests/billingSeats.test.jsx | Both test files exceed the file size rule of about 400 lines. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | The read-only sentence after a used-up trial (`abotestende`) is not asserted; only the ended subscription pins it. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | Not pinned: the "tokens alone" hint appears only in the package purchase, not in the subscription purchase. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingSeats.test.jsx | An invited row whose address differs from the open invitation is not covered; `!person.invited` can be removed without a failing test. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingSeats.test.jsx | The "everyone already has a seat" state of the seat panel has no test. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | The singular "Mindestens 1 Stunde Transkription" is never rendered. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | The `back` prop with `onClick` only, a custom label and the modified click are untested. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | The phone layout of "Gut zu wissen" never runs in the tests. | nit |
| 2026-12-23 | UCM-BILL-21 | tests/billingPageLayout.test.jsx | Every scene renders three times although only package prices differ by currency, and several scenes share their data. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/subscription/BalanceSection.jsx, src/billing/InvitationSection.jsx | An empty payer name reads "Zählt in den Projekten von ." and "Platz im Abo von ". | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/subscription/HeldSeatBlock.jsx | A failed give-back of the seat leaves keyboard focus on the document body. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/SubscriptionPage.jsx | On an older core, a team member with a used trial and no own subscription sees "Testphase beendet" as the panel headline. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/SubscriptionPage.jsx | Without trial and subscription, the access side of the panel is empty while `team/` loads or after it failed. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/SubscriptionPage.jsx | On an older core, the cancel texts and "Gut zu wissen" speak of seats while the page speaks of team and members. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/SubscriptionPage.jsx | Without priced models or speech routes, "Gut zu wissen" sits alone in the left column at desktop width. | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/subscription/AccessPanel.jsx | Without a balance side the panel region is still named "Ihr Zugang und Ihr Guthaben". | nit |
| 2026-12-23 | UCM-BILL-21 | src/billing/subscription/PanelButton.jsx | Disabled buttons on the coloured panel keep dark grey default colours and are hard to read while a request runs. | nit |
| 2026-12-23 | UCM-BILL-22 | src/billing/subscription/BalanceSection.jsx | With a trial part that has an expiry line and further own tokens, the sentence on when own tokens count stands only under the trial tokens and reads as a rule for them alone. | nit |
| 2026-12-23 | UCM-BILL-22 | tests/billingSeats.test.jsx | No case covers a payer with a shared balance whose subscription has ended or was refunded, so the running-or-cancelled condition of the payer sentence is not pinned. | nit |
| 2026-12-23 | UCM-BILL-22 | tests/billingPageLayout.test.jsx | The model cells' header ids are checked only positively; a cell naming both input and output, or no row header, would pass. | nit |
| 2026-12-23 | UCM-BILL-22 | tests/billingTranslations.test.js | The French "vous" check is a word list; informal imperatives outside it (Réessaie, Ajoute, Saisis) would pass. | nit |
| 2026-12-24 | UCM-PWA-1 | src/offline/data/content.js | Listing and eviction load every saved value with getAll only to read name, times and priority; with many or large pieces that costs memory and time. A separate metadata store or a cursor would avoid it. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/PollCard.jsx | A long poll answer is cut off after one line on a phone (unchanged behaviour). | defect |
| 2026-12-24 | UCM-MSG-21 | src/messaging/ReadTicks.jsx | The read/total button is only as high as its text line on a touch screen; the message menu opens the same window. | defect |
| 2026-12-24 | UCM-MSG-21 | src/messaging/ConversationList.jsx | Putting a chat away removes its row and leaves keyboard focus on the page body. | defect |
| 2026-12-24 | UCM-MSG-21 | tests/MessagingProvider.test.jsx | The case that keeps the cursor of the later page can pass before the third list answer has arrived. | defect |
| 2026-12-24 | UCM-MSG-21 | tests/ConversationList.test.jsx | The translation mock drops `count`, so the unread label would pass with a wrong number. | defect |
| 2026-12-24 | UCM-MSG-21 | src/messaging/ReadTicks.jsx | The single grey tick for sent has about 2.7:1 contrast on the own bubble. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/MessageBubble.jsx | Copying an announcement copies its text without the title. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/MessageBubble.jsx | Announcement titles are fixed h4 headings, which can skip a level of the host page; an edited announcement spreads its status line over the card width. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/ConversationList.jsx | The unread number of a row is worked out by two identical functions. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/PollCard.jsx | The same own votes in another order reset the selection. | nit |
| 2026-12-24 | UCM-MSG-21 | tests/ConversationList.test.jsx, tests/Thread.test.jsx | The row time is checked without a locale, the read/total labels by key only, and a failing load of the put-away chats has no case. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/Composer.jsx | An explicit undefined right on the `conversation` prop would overwrite the cached server right; the plus stays usable while a send is running. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/Composer.jsx, src/messaging/MessageBubble.jsx, src/messaging/ReadTicks.jsx | Icon-only buttons (plus, send, cancel answer, message menu, close) have a name but no tooltip. | nit |
| 2026-12-24 | UCM-MSG-21 | src/i18n/messagingTranslations.ts | The French delete question says "Il" also for an announcement; only the German one says "im Chat". | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/ReactionBar.jsx | Reaction chips are 24 px high on a touch screen. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/Thread.jsx | Two identical new messages in a row are announced only once to a screen reader. | nit |
| 2026-12-24 | UCM-MSG-21 | src/messaging/MessagingProvider.jsx | The answer or the rollback of a reaction or a vote writes back the whole message as it was before the request: a delete or an edit that arrived meanwhile is undone on screen (unchanged behaviour). | defect |
| 2026-12-24 | UCM-MSG-21 | src/messaging/composerSend.js | Files picked while an upload is running are dropped when that upload succeeds (unchanged behaviour). | nit |
| 2026-12-25 | UCM-AUTH-20 | src/components/LoginContent.jsx | The file is about 470 lines, over the guideline of about 400. | nit |
| 2026-12-25 | UCM-AUTH-20 | src/components/SignUpContent.jsx | After opening the access code field there is no way back to registering without a code except reloading (the prototype has none either). | nit |
| 2026-12-25 | UCM-AUTH-20 | src/components/SignupConfirmContent.jsx | The set of refusals that mean a dead registration link is written twice (here and in SignUpContent.jsx); it belongs in utils/signupRules.js. | nit |
| 2026-12-25 | UCM-AUTH-26 | src/components/MfaLoginComponent.jsx | Prototype difference on the second step: code field 40 px high with 14 px text instead of 45 px with 20 px (the order allowed no new measure), 25 px instead of 33 px from the button to the other ways, their text 14 px instead of 13 px. | nit |
| 2026-12-25 | UCM-AUTH-26 | src/components/LoginForm.jsx, src/components/SignUpContent.jsx | Prototype difference: the refusal message box is 70 px high instead of 63 px with two lines (50 instead of 42 with one) and its text 13 px instead of 14 px. | nit |
| 2026-12-25 | UCM-AUTH-26 | src/components/passwordFields.jsx | Prototype difference: the list of password conditions is indented 4 px more and its rows are 20 px apart instead of 22 px. | nit |
| 2026-12-25 | UCM-AUTH-25 | src/account/AccountDeletionSettings.jsx, tests/myAccountDeletion.test.jsx | Both new files exceed the file size guideline of about 400 lines (about 600 and 550). | nit |
| 2026-12-25 | UCM-CHAT-39 | src/chat/useDictation.js | Escape is left to a popup only when the focus is inside it (popover, menu, listbox); an overlay that keeps the focus on its trigger or input (autocomplete, dismissible tooltip) an app puts into the composer also cancels the dictation. | nit |
| 2026-12-25 | UCM-CHAT-39 | src/chat/DictationControls.jsx | The order of the problem line below 480 px has no test (jsdom has no matchMedia); crossing 480 px while "Erneut aufnehmen" has the focus may drop the focus. | nit |
| 2026-12-26 | UCM-CHAT-40 | dev/chatSurfaceFixtures.jsx | The answering state of the drawn fixtures shows the generic status line, not the tool line of the drawing: the harness has no socket that can send the tool frame. | nit |
| 2026-12-27 | UCM-BILL-26 | src/billing/subscription/GoodToKnow.jsx | With a failed renewal the general note still says that a cancelled subscription runs to the end of the billing month; the confirmation says that it ends immediately. Say the exception or drop the sentence while the renewal is failed. | nit |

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
| 2026-12-22 | 74e77a8b | UCM-AUTH-22 | UCM-AUTH-22 | A CSV file whose first line contains "email" (for example inside an address) is read as having a header, so a headerless first row is dropped. Unchanged behaviour of the old bulk tab, which shares the parser. |
| 2026-12-22 | 6c78083a | UCM-AUTH-22 | UCM-AUTH-22 | The desktop rows are a grid without a programmatic link between column headings and row cells. |
| 2026-12-22 | b5c8aad2 | UCM-AUTH-22 | UCM-AUTH-22 | Column layout follows the viewport and uses fixed widths; the exported list in a narrow container on a wide screen is clipped. |
| 2026-12-22 | c58d4863 | UCM-AUTH-22 | UCM-AUTH-22 | The exported list always reads the app-wide user list; an app cannot hand it its own rows or loader for a team, course or Ressort. |
| 2026-12-22 | 04e5f8ca | UCM-AUTH-22 | UCM-AUTH-22 | Columns added by an app cannot be sorted; the old list sorted them by getSortValue. |
| 2026-12-22 | fd7ff7ed | UCM-AUTH-22 | UCM-AUTH-22 | A row action of the app that calls reloadUsers closes the person panel, and the call returns before the list has been read again (the old list let the caller await it). |
| 2026-12-23 | d42c18f8 | UCM-BILL-15 | UCM-BILL-21 | The reason of a disabled Abonnieren button (member of a team, running subscription) is plain text without aria-describedby on the button. |
| 2026-12-23 | a4618314 | UCM-BILL-16 | UCM-BILL-21 | A rejecting host onChanged after accept or decline stays an unhandled rejection without a notice (as before this WO); the test that pins it swaps the process unhandledRejection listeners. |
| 2026-12-23 | 1939b6cf | UCM-BILL-16 | UCM-BILL-21 | The cancel dialog stays busy until both reloads settle, without a time limit of its own. |
| 2026-12-23 | cf74341c | UCM-BILL-18 | UCM-BILL-21 | CapLine gives the meter an aria-label equal to the visible text next to it, so screen readers announce the figures twice (as before this WO). |
| 2026-12-23 | 2c185059 | UCM-BILL-21 | UCM-BILL-22 | While `team/` loads or after it failed, token packages stay buyable without the sentence that tokens alone give no access (BILL21-05). The page does not know then whether the person holds a seat. |
| 2026-12-23 | c89c2d7d | UCM-BILL-21 | UCM-BILL-22 | French mixes "tu" (new texts) and "vous" (older texts) on the same page; there is no separate informal French variant. |
| 2026-12-24 | acdbdb3d | UCM-CHAT-37 | UCM-MSG-21 | Send error, failed state and sending state are not scoped per conversation: a send that fails after the conversation was changed shows its error in the conversation now shown (unchanged behaviour). |
| 2026-12-24 | 335972e9 | UCM-CHAT-37 | UCM-MSG-21 | Handled prefill ids live in the component: a remounted Composer applies the same prefill again unless the app cleared it in onComposerPrefillHandled. |
| 2026-12-24 | e7f5cd6c | UCM-CHAT-37 | UCM-MSG-21 | The stale-send test does not check that a later-conversation reply target and files survive. |
| 2026-12-25 | 05683df7 | UCM-AUTH-21 | UCM-AUTH-25 | The open profile row is a region named like the section around it, giving two identically named landmarks. |
| 2026-12-25 | e6998dbf | UCM-AUTH-21 | UCM-AUTH-25 | At 375 px a long e-mail address or name in the profile header is cut off and cannot be read anywhere on the page. |
| 2026-12-25 | 043f6d87 | UCM-AUTH-26 | UCM-AUTH-25 | Prototype difference: the page title is 20 px (26 px line) instead of 24 px (31 px line), so everything below it stands 5 px higher. |
| 2026-12-25 | abfb723f | UCM-AUTH-26 | UCM-AUTH-25 | Prototype difference at 375 px: the page inset is 28 px instead of 24 px (content 319 px instead of 327 px) and the logo stands 8 px lower. |
| 2026-12-25 | 4396746c | UCM-AUTH-26 | UCM-AUTH-27 | The field lies over the lower part of "Passwort vergessen?" so that the whole input stays clickable; the action keeps about 34 px of its 40 px hit height (about 36 of 44 px on touch devices). |
| 2026-12-26 | UCM-PWA-2 | src/auth/pendingSignOut.js | If removing the pending mark from localStorage throws while reading works, drain() repeats the sign-out request without end and never resolves. | defect |
| 2026-12-26 | UCM-PWA-2 | src/auth/pendingSignOut.js, src/auth/AuthContext.jsx | Across tabs: an attempt answers "none" when another tab already confirmed a newer sign-out, and a sign-out that became pending during fetchCurrentUser is only ignored, so an already signed-in window can keep showing the person and keeping their saved data. | defect |
| 2026-12-26 | UCM-PWA-2 | src/auth/authApi.jsx | loginWithPassword checks for a pending sign-out only before the login request; a mark set by another tab meanwhile lets the 409 answer return the session that is to be ended. | defect |
| 2026-12-26 | UCM-PWA-2 | src/auth/pendingSignOut.js | With a mark held in memory after a failed storage write, clearing it also removes a different stored mark written by another tab. | defect |
| 2026-12-26 | UCM-PWA-2 | tests/AuthContext.test.jsx | No test for a refused answer to the pending retry, nor for the pending send in loginWithRecoveryPassword and loginWithPasskey. | defect |
| 2026-12-26 | UCM-PWA-2 | src/auth/AuthContext.jsx | A sign-in that happens on the server through an email link while a mark stands is ended by the pending sign-out on the first app start; opening the link again works. | defect |
