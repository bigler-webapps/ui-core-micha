import React, { useContext, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Box,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Paper,
  Stack,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';

// Internal context
import { AuthContext } from '../auth/AuthContext';

export const ACCOUNT_PAGE_SECTION_PAPER_SX = { p: 2.5 };

// Falls die Komponenten noch lokal sind:
import { WidePage } from '../layout/PageLayout';
import { SectionNav } from '../layout/SectionNav';
import { ProfileComponent } from '../components/ProfileComponent';
import { usePrivacy } from '../privacy/PrivacyProvider';
import { SecurityComponent } from '../components/SecurityComponent';
import { UserListComponent } from '../components/UserListComponent';
import { UserInviteComponent } from '../components/UserInviteComponent';
import { AccessCodeManager } from '../components/AccessCodeManager';
import { AllowedEmailDomainsManager } from '../components/AllowedEmailDomainsManager';
import { RegistrationMethodsManager } from '../components/RegistrationMethodsManager';
import { AuthFactorRequirementCard } from '../components/AuthFactorRequirementCard';
import { AccessCodeSingleUseToggle } from '../components/AccessCodeSingleUseToggle';
import { QrSignupManager } from '../components/QrSignupManager';
import { QrSignupValidityManager } from '../components/QrSignupValidityManager';
import { SupportRecoveryRequestsTab } from '../components/SupportRecoveryRequestsTab';
import { BulkInviteCsvTab } from '../components/BulkInviteCsvTab';
import { fetchAuthPolicy, updateUserProfile } from '../auth/authApi'; // Ggf. Pfad anpassen
import { defaultBillingApi } from '../billing/api';
import { useBillingUsersColumn } from '../billing/useBillingUsersColumn';
import { ExternalAiConnections } from '../externalAi/ExternalAiConnections';

// Central mode: the same two privacy choices as the banner, directly on the account page. Footer and menu entries
// reopen that banner. Renders nothing without a ready privacy provider or when the app has no optional purpose.
function AccountPrivacySection() {
  const privacy = usePrivacy();
  const { t } = useTranslation();
  if (!privacy || privacy.status !== 'ready' || !privacy.manifest) return null;
  const purposes = (privacy.manifest.purposes || []).filter((purpose) => !purpose.required);
  if (purposes.length === 0) return null;
  const saving = privacy.saveState === 'saving';
  const onlyNecessary = purposes.every((purpose) => privacy.choices?.choices?.[purpose.id]?.state === 'refused');
  return (
    <Box sx={{ mt: 3, maxWidth: 600 }}>
      <Typography variant="subtitle1" component="h2" gutterBottom>
        {t('Privacy.SETTINGS_TITLE')}
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
        <Button type="button" variant="contained" size="medium" disabled={saving} onClick={() => privacy.necessaryOnly('settings')}>
          {t('Privacy.NECESSARY_ONLY')}
        </Button>
        <Button type="button" variant="contained" size="medium" disabled={saving} onClick={() => privacy.acceptAll('settings')}>
          {t('Privacy.ALLOW_ALL')}
        </Button>
      </Stack>
      {privacy.saveState === 'saved' && (
        <Typography role="status" variant="body2" sx={{ mt: 1 }}>
          {onlyNecessary ? t('Privacy.NECESSARY_ONLY_ACTIVE') : t('Privacy.SAVED')}
        </Typography>
      )}
      {privacy.saveState === 'error' && (
        <Typography role="alert" color="error" variant="body2" sx={{ mt: 1 }}>
          {t('Privacy.SAVE_ERROR')}
        </Typography>
      )}
    </Box>
  );
}

/**
 * `billingOperator({ user, account }) => boolean` (optional, UCM-BILL-10): the app's operator rule for the billing
 * users columns built when `billingUsers` is set (status, badge and the "Ohne Abo" switch). Without it superusers are
 * the operators. A new function on each render only recomputes the columns; it does not refetch the accounts.
 * `privacyMode` (optional, UCM-PRIV-4): `'legacy'` (default, unchanged) or `'central'`. `'central'` is forwarded to
 * ProfileComponent: the profile drops the privacy-statement and convenience-cookie checkboxes and sends neither legacy
 * field; name editing is unchanged. The profile tab then shows the two quick privacy choices (necessary only / allow
 * all, as in the banner) below the form when the host has a ready PrivacyProvider with optional purposes. It never depends on
 * provider presence for dropping the legacy controls, and stays central while the privacy manifest loads or fails.
 * `showProfileStatements` only hides statement text.
 * `groups` (optional): app-defined account navigation groups with `{ key, label, order?, tabs?, visible? }`. Labels
 * may be strings or `(context) => string`; `tabs` assigns built-in tab values, and `visible(context)` can hide a group
 * and its tabs. Without this prop, the default groups and placement are unchanged.
 */
export function AccountPage({
  userListExtraColumns = [],
  userListExtraRowActions = [],
  userListExtraContext = null,
  userListRefreshTrigger = 0,
  userListCanEditUser = null,
  userListShowNewColumn = true,
  userListShowSuccessfulLoginColumn = true,
  userListShowRoleColumn = true,
  userListCompact = false,
  userListOnChangeRole = null,
  userListShowDeleteAction = true,
  userListCanDeleteUser = null,
  userListOnDeleteUser = null,
  showBulkInviteCsvTab = false,
  bulkInviteCsvProps = {},
  extraTabs = [],
  showProfileStatements = true,
  privacyMode = 'legacy',
  externalAiConnections = false,
  billingUsers = false,
  billingOperator,
  groups: groupsProp,
}) {
  const { t } = useTranslation();
  const { user, login, loading } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const [authPolicy, setAuthPolicy] = useState(null);
  const [authPolicyLoad, setAuthPolicyLoad] = useState(null);
  const [authPolicyAttempt, setAuthPolicyAttempt] = useState(0);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const billingApi = billingUsers && typeof billingUsers === 'object' ? billingUsers : defaultBillingApi;
  const billing = useBillingUsersColumn({
    api: billingApi,
    enabled: Boolean(billingUsers),
    ...(billingOperator ? { isOperator: billingOperator } : {}),
  });

  // 1. URL State Management
  const currentTabRaw = searchParams.get('tab') || 'profile';
  const currentTab = ['invite', 'bulk-invite-csv', 'access'].includes(currentTabRaw)
    ? 'invite'
    : currentTabRaw;
  const fromRecovery = searchParams.get('from') === 'recovery';
  const fromWeakLogin = searchParams.get('from') === 'weak_login';

  // 2. Data & Permissions
  const activeRoles = user?.available_roles || [];
  const perms = user?.ui_permissions || {};
  
  // NEU: Superuser-Flag prüfen
  const isSuperUser = user?.is_superuser || false;
  const canViewUsers = Boolean(isSuperUser || perms.can_view_users);
  const canViewInvite = Boolean(isSuperUser || perms.can_view_invite || perms.can_invite);
  const canViewAuthPolicy = Boolean(isSuperUser || perms.can_view_auth_policy);
  const canWriteAuthPolicy = Boolean(isSuperUser || perms.can_write_auth_policy);
  const canSendInvites = Boolean(isSuperUser || perms.can_send_invites);
  const canManageAccessCodes = Boolean(isSuperUser || perms.can_manage_access_codes);
  const canManageSignupQr = Boolean(isSuperUser || perms.can_manage_signup_qr);
  const canLoadPolicy = Boolean(user) && (canViewAuthPolicy || canManageSignupQr || canManageAccessCodes);
  const policyLoad = authPolicyLoad?.user === user && authPolicyLoad?.attempt === authPolicyAttempt
    ? authPolicyLoad.state
    : 'loading';

  const extensionContext = { user, perms, isSuperUser, t };
  const declaredGroups = useMemo(() => {
    if (!Array.isArray(groupsProp)) return null;

    const definitions = groupsProp
      .filter((group) => group && typeof group.key === 'string' && group.key.length > 0)
      .map((group, index) => ({
        ...group,
        index,
        sortOrder: Number.isFinite(group.order) ? group.order : index,
        isVisible: typeof group.visible === 'function' ? Boolean(group.visible(extensionContext)) : true,
      }))
      .sort((left, right) => left.sortOrder - right.sortOrder || left.index - right.index);

    const builtInAssignments = new Map();
    definitions.forEach((group) => {
      (Array.isArray(group.tabs) ? group.tabs : []).forEach((value) => {
        if (['profile', 'security', 'users', 'invite', 'support'].includes(value)
          && !builtInAssignments.has(value)) {
          builtInAssignments.set(value, group.key);
        }
      });
    });

    return { definitions, builtInAssignments };
  }, [groupsProp, user, perms, isSuperUser, t]);

  const handleTabChange = (_event, newValue) => {
    setSearchParams({ tab: newValue });
  };

  const handleProfileSubmit = async (payload) => {
    const updatedUser = await updateUserProfile(payload);
    login(updatedUser);
  };

  useEffect(() => {
    let active = true;
    if (!canLoadPolicy) return undefined;

    const loadPolicy = async () => {
      try {
        const data = await fetchAuthPolicy();
        if (!active) return;
        if (typeof data?.allow_admin_invite !== 'boolean') {
          setAuthPolicy(null);
          setAuthPolicyLoad({ user, attempt: authPolicyAttempt, state: 'unavailable' });
          return;
        }
        setAuthPolicy(data);
        setAuthPolicyLoad({ user, attempt: authPolicyAttempt, state: 'ready' });
      } catch (err) {
        if (!active) return;
        setAuthPolicy(null);
        setAuthPolicyLoad({
          user,
          attempt: authPolicyAttempt,
          state: [401, 403].includes(err?.status ?? err?.response?.status) ? 'denied' : 'unavailable',
        });
      }
    };

    loadPolicy();

    return () => {
      active = false;
    };
  }, [user, canLoadPolicy, authPolicyAttempt]);

  // 3. Dynamic Tabs (angepasst für Superuser)
  const tabs = useMemo(() => {
    if (!user) return [];

    const list = [
      { value: 'profile', label: t('Account.TAB_PROFILE', 'Profile') },
      { value: 'security', label: t('Account.TAB_SECURITY', 'Security') },
    ];

    // Logik: Superuser darf ALLES, sonst gelten die spezifischen Permissions
    
    if (canViewUsers) {
      list.push({ value: 'users', label: t('Account.TAB_USERS', 'Users') });
    }
    
    if (canViewInvite) {
      list.push({ value: 'invite', label: t('Account.TAB_INVITE', 'Invite') });
    }
    
    if (isSuperUser || perms.can_view_support) {
      list.push({ value: 'support', label: t('Account.TAB_SUPPORT', 'Support') });
    }

    if (declaredGroups) {
      for (let index = list.length - 1; index >= 0; index -= 1) {
        const assignedGroupKey = declaredGroups.builtInAssignments.get(list[index].value);
        const assignedGroup = declaredGroups.definitions.find((group) => group.key === assignedGroupKey);
        if (assignedGroup && !assignedGroup.isVisible) list.splice(index, 1);
      }
    }

    extraTabs.forEach((tab) => {
      if (!tab?.value || !tab?.label) return;
      const isVisible = typeof tab.visible === 'function' ? tab.visible(extensionContext) : true;
      const declaredGroup = declaredGroups?.definitions.find((group) => group.key === tab.group);
      const collidesWithBuiltIn = declaredGroups
        && ['profile', 'security', 'users', 'invite', 'support'].includes(tab.value);
      if (declaredGroups && (collidesWithBuiltIn || (declaredGroup && !declaredGroup.isVisible))) return;
      if (isVisible && !list.some((entry) => entry.value === tab.value)) {
        // Legacy apps may join the three built-in groups; declared apps may use any declared group key.
        const group = declaredGroups
          ? (declaredGroup ? tab.group : undefined)
          : (['my-account', 'management', 'help'].includes(tab.group) ? tab.group : undefined);
        list.push({
          value: tab.value,
          label: typeof tab.label === 'function' ? tab.label(extensionContext) : tab.label,
          ...(group ? { group } : {}),
        });
      }
    });

    return list;
  }, [user, perms, t, isSuperUser, extraTabs, canViewUsers, canViewInvite, declaredGroups]);

  const groups = useMemo(() => {
    if (declaredGroups) {
      const placedValues = new Set();
      const mappedGroups = declaredGroups.definitions
        .filter((group) => group.isVisible)
        .map((group) => {
          const builtInValues = (Array.isArray(group.tabs) ? group.tabs : [])
            .filter((value) => declaredGroups.builtInAssignments.get(value) === group.key);
          const items = [
            ...builtInValues.map((value) => tabs.find((tab) => tab.value === value)).filter(Boolean),
            ...tabs.filter((tab) => tab.group === group.key),
          ].map((tab) => ({ key: tab.value, label: tab.label }));
          items.forEach((item) => placedValues.add(item.key));
          return {
            key: group.key,
            label: typeof group.label === 'function' ? group.label(extensionContext) : group.label,
            items,
          };
        })
        .filter((group) => group.items.length > 0);
      const extraItems = tabs
        .filter((tab) => !placedValues.has(tab.value))
        .map((tab) => ({ key: tab.value, label: tab.label }));

      if (extraItems.length > 0) {
        mappedGroups.push({
          key: 'more',
          label: t('Account.GROUP_MORE', 'More'),
          items: extraItems,
        });
      }
      return mappedGroups;
    }

    const groupDefinitions = [
      {
        key: 'my-account',
        label: t('Account.GROUP_MY_ACCOUNT', 'My account'),
        values: new Set(['profile', 'security']),
      },
      {
        key: 'management',
        label: t('Account.GROUP_MANAGEMENT', 'Management'),
        values: new Set(['users', 'invite']),
      },
      {
        key: 'help',
        label: t('Account.GROUP_HELP', 'Help'),
        values: new Set(['support']),
      },
    ];
    const assignedValues = new Set(
      groupDefinitions.flatMap((group) => [
        ...group.values,
        ...tabs.filter((tab) => tab.group === group.key).map((tab) => tab.value),
      ]),
    );
    const mappedGroups = groupDefinitions.map((group) => ({
      key: group.key,
      label: group.label,
      items: tabs
        .filter((tab) => group.values.has(tab.value) || tab.group === group.key)
        .map((tab) => ({ key: tab.value, label: tab.label })),
    }));
    const extraItems = tabs
      .filter((tab) => !assignedValues.has(tab.value))
      .map((tab) => ({ key: tab.value, label: tab.label }));

    if (extraItems.length > 0) {
      mappedGroups.push({
        key: 'more',
        label: t('Account.GROUP_MORE', 'More'),
        items: extraItems,
      });
    }

    return mappedGroups.filter((group) => group.items.length > 0);
  }, [tabs, t, declaredGroups, user, perms, isSuperUser]);

  // 4. Loading & Auth Checks
  if (loading) {
    return (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
            <CircularProgress />
        </Box>
    );
  }

  if (!user) {
      return (
          <WidePage>
              <Alert severity="warning">
                  {t('Auth.NOT_LOGGED_IN', 'User not logged in.')}
              </Alert>
          </WidePage>
      );
  }

  // 5. Security Check: Is the active tab allowed?
  const activeTabExists = tabs.some(t => t.value === currentTab);
  // Falls der Tab nicht erlaubt ist (z.B. manuell in URL eingegeben), Fallback auf 'profile'
  const safeTab = activeTabExists ? currentTab : 'profile';
  const builtInTabValues = new Set(['profile', 'security', 'users', 'invite', 'support']);
  const activeExtraTab = builtInTabValues.has(safeTab)
    ? null
    : extraTabs.find((tab) => tab.value === safeTab);

  return (
    <WidePage title={t('Account.TITLE', 'Account & Administration')}>
      <title>{`${t('Account.PAGE_TITLE', 'Account')} – ${user.email}`}</title>

      <SectionNav
        mode={isMobile ? 'mobile' : 'desktop'}
        groups={groups}
        activeKey={safeTab}
        onSelect={(key) => handleTabChange(null, key)}
      >
        {/* --- TAB CONTENT --- */}

      {safeTab === 'profile' && (
        <Box sx={{ mt: 2 }}>
          <ProfileComponent
            onSubmit={handleProfileSubmit}
            showName
            showPrivacy={privacyMode !== 'central'}
            showCookies={privacyMode !== 'central'}
            showStatements={showProfileStatements}
            privacyMode={privacyMode}
          />
          {privacyMode === 'central' && <AccountPrivacySection />}
          {externalAiConnections && <ExternalAiConnections {...(typeof externalAiConnections === 'object' ? externalAiConnections : {})} />}
        </Box>
      )}

      {safeTab === 'security' && (
        <Box sx={{ mt: 2 }}>
          <SecurityComponent
            fromRecovery={fromRecovery}
            fromWeakLogin={fromWeakLogin}
          />
        </Box>
      )}

      {safeTab === 'users' && (
        <Box sx={{ mt: 2 }}>
          <UserListComponent
            roles={activeRoles} 
            currentUser={user}
            extraColumns={[...userListExtraColumns, ...billing.extraColumns]}
            extraRowActions={userListExtraRowActions}
            extraContext={userListExtraContext}
            refreshTrigger={userListRefreshTrigger}
            canEditUser={userListCanEditUser}
            showNewColumn={userListShowNewColumn}
            showSuccessfulLoginColumn={userListShowSuccessfulLoginColumn}
            showRoleColumn={userListShowRoleColumn}
            compact={userListCompact}
            onChangeRole={userListOnChangeRole}
            showDeleteAction={userListShowDeleteAction}
            canDeleteUser={userListCanDeleteUser}
            onDeleteUser={userListOnDeleteUser}
          />
        </Box>
      )}

      {safeTab === 'invite' && canLoadPolicy && policyLoad === 'loading' && (
        <CircularProgress sx={{ mt: 2 }} aria-label={t('Account.TAB_INVITE', 'Invite')} />
      )}

      {safeTab === 'invite' && canLoadPolicy && policyLoad === 'unavailable' && (
        <Box sx={{ mt: 2 }}>
          <Alert severity="error" action={(
            <Button color="inherit" onClick={() => setAuthPolicyAttempt((attempt) => attempt + 1)}>
              {t('Account.RETRY', 'Retry')}
            </Button>
          )}>
            {t('Account.INVITATIONS_UNAVAILABLE')}
          </Alert>
        </Box>
      )}

      {safeTab === 'invite' && (!canLoadPolicy || policyLoad === 'denied') && (
        <Box sx={{ mt: 2 }}>
          <Alert severity="warning">{t('Account.INVITATIONS_DENIED')}</Alert>
        </Box>
      )}

      {safeTab === 'invite' && canLoadPolicy && policyLoad === 'ready' && (
        <Box sx={{ mt: 2 }}>
          <Stack spacing={2.5}>
            {canViewAuthPolicy && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <AuthFactorRequirementCard canEdit={canWriteAuthPolicy} policy={authPolicy} />
              </Paper>
            )}

            {canViewAuthPolicy && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <RegistrationMethodsManager
                  policy={authPolicy}
                  onPolicyChange={setAuthPolicy}
                  canEdit={canWriteAuthPolicy}
                />
              </Paper>
            )}

            {canSendInvites && Boolean(authPolicy?.allow_admin_invite) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <UserInviteComponent />
              </Paper>
            )}

            {canManageAccessCodes && Boolean(authPolicy?.allow_self_signup_access_code) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <Typography variant="h6" gutterBottom>
                  {t('Auth.ACCESS_CODE_MANAGER_TITLE', 'Access Codes')}
                </Typography>
                <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
                  {t('Account.ACCESS_CODES_HINT', 'Manage access codes for self-registration.')}
                </Typography>
                <AccessCodeManager />
              </Paper>
            )}

            {canManageAccessCodes && Boolean(authPolicy?.allow_self_signup_access_code) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <AccessCodeSingleUseToggle
                  canEdit={canWriteAuthPolicy}
                  policy={authPolicy}
                  onPolicyChange={setAuthPolicy}
                />
              </Paper>
            )}

            {canSendInvites && showBulkInviteCsvTab && Boolean(authPolicy?.allow_admin_invite) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <BulkInviteCsvTab {...bulkInviteCsvProps} />
              </Paper>
            )}

            {canViewAuthPolicy && Boolean(authPolicy?.allow_self_signup_email_domain) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <AllowedEmailDomainsManager
                  enabled={Boolean(authPolicy?.allow_self_signup_email_domain)}
                  domains={authPolicy?.allowed_email_domains || []}
                  onPolicyChange={setAuthPolicy}
                  canEdit={canWriteAuthPolicy}
                />
              </Paper>
            )}

            {canViewAuthPolicy && Boolean(authPolicy?.allow_self_signup_qr) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <QrSignupValidityManager
                  enabled={Boolean(authPolicy?.allow_self_signup_qr)}
                  expiryDays={authPolicy?.signup_qr_expiry_days}
                  onPolicyChange={setAuthPolicy}
                  canEdit={canWriteAuthPolicy}
                />
              </Paper>
            )}

            {canManageSignupQr && Boolean(authPolicy?.allow_self_signup_qr) && (
              <Paper variant="outlined" sx={ACCOUNT_PAGE_SECTION_PAPER_SX}>
                <QrSignupManager
                  enabled={Boolean(authPolicy?.allow_self_signup_qr)}
                  expiryDays={authPolicy?.signup_qr_expiry_days}
                />
              </Paper>
            )}
          </Stack>
        </Box>
      )}

      {safeTab === 'support' && (
        <Box sx={{ mt: 2 }}>
          <SupportRecoveryRequestsTab />
        </Box>
      )}

      {activeExtraTab && (
        <Box sx={{ mt: 2 }}>
          {activeExtraTab.render?.({ user, perms, isSuperUser, t })}
        </Box>
      )}
      </SectionNav>
    </WidePage>
  );
}
