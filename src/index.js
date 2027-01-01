// index.js (Entry Point deiner Library)

// Deliberately unconditional: font CSS ships in every consumer bundle regardless of what they
// import (not tree-shaken). If this import is ever removed, drop this file from the
// `sideEffects` array in package.json in the same change — decoupling them silently reintroduces
// the false-sideEffects-false hazard DX-2 exists to avoid.
import './theme/fonts';

// --- 0. Theme ---
export {
  createAppTheme,
  assertThemeComplete,
  assertKitSxDisjoint,
  calculateContrastRatio,
  KIT_COMPONENT_SX_REGISTRY,
  reportOffPaletteColours,
  reportKitSxBypasses,
  reportRedundantThemeValues,
  reportThemeAdoption,
  THEME_COMPLETENESS_SURFACES,
} from './theme';

// --- 0.1 Consumer integration ---
export { checkKitIntegration } from './testing/checkKitIntegration';
export { installChunkLoadRecovery, isChunkLoadError } from './utils/chunkLoadRecovery';

// --- 1. Auth Context (Essentiell für den Wrapper) ---
export { AuthContext, AuthProvider, useBootstrapExtension } from './auth/AuthContext';
export { UserMenu } from './auth/UserMenu';

export {
  default as apiClient,
  ensureCsrfToken,
  addPublicPath,
  removePublicPath,
} from "./auth/apiClient";

// --- 2. API & Services (Neue Struktur) ---
// Statt dem 'authApi'-Objekt exportieren wir die Funktionen direkt.
// Konsumenten können dann machen: import { loginWithPassword } from 'django-core-micha';
export * from './auth/authApi';       // Reine HTTP-Funktionen
export * from './utils/authService';  // Service-Funktionen (Passkeys, Social)

// --- 3. Layouts ---
export { NarrowPage, WidePage } from './layout/PageLayout';
export { SectionNav } from './layout/SectionNav';

// --- 4. Pages (Vollständige Seiten für Routing) ---
export { LoginPage } from './pages/LoginPage';
export { PasswordResetRequestPage } from './pages/PasswordResetRequestPage';
export { PasswordChangePage } from './pages/PasswordChangePage';
export { PasswordInvitePage } from './pages/PasswordInvitePage';
export { SignUpPage } from './pages/SignUpPage';
export { SignupConfirmPage } from './pages/SignupConfirmPage';
export { AccountPage } from './pages/AccountPage';

// --- 5. Components (Wiederverwendbare UI-Teile) ---
export { ProfileComponent } from './components/ProfileComponent';
export { SignUpContent } from './components/SignUpContent';
export { SignupConfirmContent } from './components/SignupConfirmContent';
export { LoginContent } from './components/LoginContent';
export { ProfileStepContent } from './components/ProfileStepContent';
export { AccessCodeManager } from './components/AccessCodeManager';
export { UserListComponent } from './components/UserListComponent';
export { UserInviteComponent } from './components/UserInviteComponent';
export { BulkInviteCsvTab } from './components/BulkInviteCsvTab';
export { RegistrationMethodsManager } from './components/RegistrationMethodsManager';
export { AuthFactorRequirementCard } from './components/AuthFactorRequirementCard';
export { AccessCodeSingleUseToggle } from './components/AccessCodeSingleUseToggle';
export { QrSignupManager } from './components/QrSignupManager';
export { MobileBottomNav } from './components/MobileBottomNav';
export { default as StatTile } from './components/StatTile';
export { default as SoftChip } from './components/SoftChip';
export { default as EmptyState } from './components/EmptyState';

// --- 5.1 Billing ---
export { TokenBalanceBadge } from './billing/TokenBalanceBadge';
export { TokenCostPreview } from './billing/TokenCostPreview';
export { AccessEndedBanner } from './billing/AccessEndedBanner';
export { SubscriptionPage } from './billing/SubscriptionPage';
export { CheckoutStatus } from './billing/CheckoutStatus';
export { TeamManagement } from './billing/TeamManagement';
export { TeamSection } from './billing/TeamSection';
export { InvitationSection } from './billing/InvitationSection';
export { PayingSourceBadge } from './billing/PayingSourceBadge';
export { ProjectBillingSection, useProjectSource } from './billing/ProjectBillingSection';
export { useTeam } from './billing/useTeam';
export { useTeamSources } from './billing/useTeamSources';
export { UserGroupSelect } from './components/UserGroupSelect';
export { useUserGroups } from './billing/useUserGroups';
export { OperatorOverview } from './billing/OperatorOverview';
export { useOperatorAccounts } from './billing/useOperatorAccounts';
export { useBilling } from './billing/useBilling';
export { createBillingApi, defaultBillingApi } from './billing/api';
export { createTermsApi, defaultTermsApi } from './auth/termsApi';

// --- 6. Charts ---
export { getNeutralChartPalette, useNeutralChartPalette } from './components/charts/palette';
export {
  formatShortTime,
  formatShortDate,
  formatShortMonth,
  formatShortYear,
} from './components/charts/chartLabels';
export { yearTickInterval } from './components/charts/yearTickInterval';
export {
  formatPercentage,
  formatCompact,
  formatRatio,
  createChartFormatters,
  useChartFormatters,
} from './components/charts/formatters';

// The page that shows the numbers is `ActivityOverview` in the charts entry; reporting needs no chart library.
export { useActivityVisit } from './components/activity/useActivityVisit';

// --- 7. Translations ---
export { SignInRules } from './people/SignInRules';
export { AccessCodes } from './people/AccessCodes';
export { SignupQr } from './people/SignupQr';
export { SupportRequests } from './people/SupportRequests';
export { SupportHelpers } from './people/SupportHelpers';
export { signInAdminTranslations } from './i18n/signInAdminTranslations';
export { authTranslations } from './i18n/authTranslations';
export { userMenuTranslations } from './i18n/userMenuTranslations';
export { sectionNavTranslations } from './i18n/sectionNavTranslations';

// --- 8. Notifications ---
export { NotificationSettings } from './notifications/NotificationSettings';
export * from './notifications/api';
export { NotificationsProvider, useNotifications } from './notifications/NotificationsProvider';
export { useRealtime } from './notifications/realtime';
export { NotificationBell } from './notifications/NotificationBell';
export { PopupSurface } from './notifications/PopupSurface';
export { getNotificationFeed, getUnreadCount, markNotifications } from './notifications/feedApi';

// --- 9. Messaging ---
export * from './messaging/api';
export { MessagingProvider, useMessaging } from './messaging/MessagingProvider';
export { ConversationList } from './messaging/ConversationList';
export { ConversationRow } from './messaging/ConversationRow';
// The name of a chat as the list shows it, for the head of a chat an app draws itself.
export { conversationTitle } from './messaging/conversationPreview';
export { ConversationLaunchers } from './messaging/ConversationLaunchers';
export { DirectMessageLauncher } from './messaging/DirectMessageLauncher';
export { Thread } from './messaging/Thread';
export { MessageBubble } from './messaging/MessageBubble';
export { ReadTicks } from './messaging/ReadTicks';
export { Composer } from './messaging/Composer';
export { AttachmentList } from './messaging/AttachmentList';
export { ReactionBar } from './messaging/ReactionBar';
export { PollCard } from './messaging/PollCard';
export { MessagingScopeConfig } from './messaging/MessagingScopeConfig';

// --- 9. Onboarding ---
export * from './onboarding/api';
export { selectActiveSteps } from './onboarding/stepSelection';
export {
  OnboardingContext,
  OnboardingProvider,
  UNIVERSAL_STEP_DESCRIPTORS,
  useOnboarding,
} from './onboarding/OnboardingProvider';
export { OnboardingWizard } from './onboarding/OnboardingWizard';
export { SetupWizardShell } from './onboarding/SetupWizardShell';
export { CookieConsentStep } from './onboarding/steps/CookieConsentStep';
export { CompleteNameStep } from './onboarding/steps/CompleteNameStep';
export { BrowserPushStep } from './onboarding/steps/BrowserPushStep';
export { PwaInstallStep } from './onboarding/steps/PwaInstallStep';

// --- 9.1 "My account" (beside AccountPage): the page, each topic on its own, the shared language way ---
export { MyAccountPage } from './account/MyAccountPage';
export { AccountNameSettings } from './account/AccountNameSettings';
export { AccountPasswordSettings } from './account/AccountPasswordSettings';
export { AccountTwoFactorSettings } from './account/AccountTwoFactorSettings';
export { AccountPasskeySettings } from './account/AccountPasskeySettings';
export { AccountConnectionSettings } from './account/AccountConnectionSettings';
export { AccountPrivacySettings } from './account/AccountPrivacySettings';
export { useAccountLanguage } from './account/useAccountLanguage';

// --- 9.2 "Verwaltung": people and invitations as a page, and as parts for the apps' own areas ---
// (`fetchInviteLink` comes with the auth API above.)
export { PeoplePage, peopleRights } from './people/PeoplePage';
export { PeopleList } from './people/PeopleList';
export { PersonPanel } from './people/PersonPanel';
export { InvitePanel } from './people/InvitePanel';

// --- 10. Translations ---
export { notificationsTranslations } from './i18n/notificationsTranslations';
export { onboardingTranslations } from './i18n/onboardingTranslations';
export { chartsTranslations } from './i18n/chartsTranslations';
export { messagingTranslations } from './i18n/messagingTranslations';
export { chatTranslations } from './i18n/chatTranslations';
export { billingTranslations } from './i18n/billingTranslations';
export { receiptsTranslations } from './i18n/receiptsTranslations';
// Offline part: only its texts are exported here; the rest is in '@micha.bigler/ui-core-micha/offline'.
export { offlineTranslations } from './i18n/offlineTranslations';
// Shop part: only its texts are exported here; the rest is in '@micha.bigler/ui-core-micha/shop'.
export { shopTranslations } from './i18n/shopTranslations';
export { ReceiptCaptureCard } from './receipts/ReceiptCaptureCard';
export { ReceiptReviewDialog } from './receipts/ReceiptReviewDialog';
export { ReceiptPicker } from './receipts/ReceiptPicker';
export { ReceiptConsentSwitch } from './receipts/ReceiptConsentSwitch';
export { useReceiptConsent } from './receipts/useReceiptConsent';
export { createReceiptsApi, defaultReceiptsApi } from './receipts/api';
export { receiptFileProblem, prepareReceiptFile } from './receipts/files';
export { RECEIPT_ACCEPT, RECEIPT_MAX_BYTES } from './receipts/wire';
export { createUiCoreTranslations, uiCoreTranslations } from './i18n/uiCoreTranslations';

// --- 11. Privacy choices (opt-in; requires django-core-micha >= 3.22.0) ---
export { PrivacyProvider, usePrivacy } from './privacy/PrivacyProvider';
export { createPrivacyApi, defaultPrivacyApi } from './privacy/privacyApi';
export { PrivacyBanner } from './privacy/PrivacyBanner';
export { PrivacySettingsLink } from './privacy/PrivacySettingsLink';
export { PrivacyFooterLinks, buildLegalReaderUrl, legalDocumentLanguage } from './privacy/PrivacyFooterLinks';
export { PublicFooter } from './privacy/PublicFooter';
export { useLegalEntries } from './privacy/legalEntries';
export { PrivacyNoticeLink, safePrivacyDocumentUrl } from './privacy/PrivacyNoticeLink';
export {
  registerPrivacyService,
  useGrantedPurpose,
  guardedImport,
  createPrivacyGuard,
  isPurposeGranted,
} from './privacy/serviceRegistry';
export { privacyTranslations } from './i18n/privacyTranslations';

export { ExternalAiConsent } from './externalAi/ExternalAiConsent';
export { ExternalAiConnections } from './externalAi/ExternalAiConnections';
export { externalAiTranslations } from './i18n/externalAiTranslations';
