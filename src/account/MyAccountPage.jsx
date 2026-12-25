import React, { useCallback, useContext, useMemo, useRef } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Alert, Avatar, Box, CircularProgress, Stack, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { fetchAuthenticators, fetchConnectedAccounts, fetchPasskeys } from '../auth/authApi';
import { WidePage } from '../layout/PageLayout';
import { userInitials } from '../people/peopleModel';
import { usePrivacy } from '../privacy/PrivacyProvider';
import { AccountConnectionSettings } from './AccountConnectionSettings';
import { ACCOUNT_DELETION_ROW, AccountDeletionSettings } from './AccountDeletionSettings';
import { AccountNameSettings } from './AccountNameSettings';
import { AccountPasskeySettings } from './AccountPasskeySettings';
import { AccountPasswordSettings } from './AccountPasswordSettings';
import { AccountPrivacySettings } from './AccountPrivacySettings';
import { AccountRow, AccountRowGroup } from './AccountRows';
import { AccountStatements } from './AccountStatements';
import { AccountTwoFactorSettings } from './AccountTwoFactorSettings';
import { AccountResourcesContext, useLoadOnReturn, useResource } from './useAccountResource';
import {
  accountIdentity,
  accountOffers,
  privacyChoiceState,
  providerName,
} from './accountState';

const PRIVACY_STATE_KEYS = {
  unset: 'MyAccount.PRIVACY_UNSET',
  necessary: 'MyAccount.PRIVACY_NECESSARY',
  partly: 'MyAccount.PRIVACY_PARTLY',
  all: 'MyAccount.PRIVACY_ALL',
};
const BUILT_IN_ROWS = new Set([
  'profile', 'password', 'two-factor', 'passkeys', 'connections', 'notifications', 'privacy', ACCOUNT_DELETION_ROW,
]);
const COLUMN_SX = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 3, alignContent: 'start', minWidth: 0 };

const resolve = (value, context) => (typeof value === 'function' ? value(context) : value);

/**
 * The row an address asks for: `?row=<key>`, or a former address of the account page
 * (`?from=recovery`, `?from=weak_login`, `?tab=<key>`), or a return from connecting a provider.
 */
function requestedRow(params, offers) {
  if (params.has('row')) return params.get('row');
  const from = params.get('from');
  if (from === 'recovery' || from === 'weak_login') {
    // Without authenticator apps the action is adding a passkey.
    if (offers.twoFactor && (offers.totp || !offers.passkeys)) return 'two-factor';
    return offers.passkeys ? 'passkeys' : 'password';
  }
  if (params.get('error_process') === 'connect') return 'connections';
  const tab = params.get('tab');
  if (tab === 'security') {
    if (offers.password) return 'password';
    return offers.twoFactor ? 'two-factor' : 'passkeys';
  }
  return tab;
}

function ProfileHeader({ user, open }) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return (
    <>
      <Avatar aria-hidden="true" sx={{ width: 48, height: 48, my: 0.5, fontSize: 16, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
        {userInitials(user)}
      </Avatar>
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        {/* A long name or address wraps: this is where it is read in full. */}
        <Typography component="span" fontWeight={600} sx={{ display: 'block', overflowWrap: 'anywhere' }}>{name || user.email}</Typography>
        {name && <Typography component="span" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>{user.email}</Typography>}
      </Box>
      {!open && <EditOutlinedIcon fontSize="small" color="action" />}
    </>
  );
}

function AccountOverview({
  appName, appRows, profileContent, notifications, showProfileStatements, showAccountDeletion,
}) {
  const { t } = useTranslation();
  const { user, authMethods, refreshUser } = useContext(AuthContext);
  const privacy = usePrivacy();
  const [searchParams, setSearchParams] = useSearchParams();
  const offers = accountOffers(authMethods);
  const context = { user, t };

  // Name and address may have been changed elsewhere; a name being typed is kept by its form.
  const refreshRef = useRef(refreshUser);
  refreshRef.current = refreshUser;
  const readProfile = useCallback(() => refreshRef.current?.(), []);
  useLoadOnReturn(readProfile);

  const authenticators = useResource(offers.twoFactor || offers.passkeys ? fetchAuthenticators : null);
  const passkeys = useResource(offers.passkeys ? fetchPasskeys : null);
  const connections = useResource(offers.providers.length > 0 ? fetchConnectedAccounts : null);
  const resources = useMemo(() => ({ authenticators, passkeys, connections }), [authenticators, passkeys, connections]);

  const openKey = requestedRow(searchParams, offers);
  const from = searchParams.get('from');
  // The row the address asked for on arrival; rows opened by a click are not scrolled to.
  const arrivalKey = useRef(openKey);

  // A missing second step is no longer claimed once there is one.
  const hasSecondStep = (authenticators.status === 'ready'
      && authenticators.data.some((item) => item.type === 'totp' || item.type === 'webauthn'))
    || (passkeys.status === 'ready' && passkeys.data.length > 0);
  let warningKey = null;
  if (from === 'recovery') warningKey = 'MyAccount.RECOVERY_WARNING';
  else if (from === 'weak_login' && !hasSecondStep) warningKey = 'MyAccount.WEAK_LOGIN_WARNING';
  // Without authenticator apps the passkey is the way to name.
  if (warningKey && !offers.totp && offers.passkeys) warningKey = `${warningKey}_PASSKEY`;

  const toggle = (key) => {
    arrivalKey.current = null;
    const opening = openKey !== key;
    const next = new URLSearchParams(searchParams);
    ['tab', 'error', 'error_process', 'confirm'].forEach((name) => next.delete(name));
    if (opening) next.set('row', key);
    else if (next.has('from')) next.set('row', '');
    else next.delete('row');
    setSearchParams(next, { replace: true, preventScrollReset: true });
    if (!opening) return;
    // Opening a row reads its state again.
    if (key === 'two-factor') authenticators.reload();
    if (key === 'passkeys') {
      passkeys.reload();
      authenticators.reload();
    }
    if (key === 'connections') connections.reload();
  };

  const rowProps = (key) => ({
    open: openKey === key,
    onToggle: () => toggle(key),
    arrived: arrivalKey.current === key,
  });

  // Never claim a state that was not read from the server.
  const serverState = (resource, ready) => {
    if (resource.status === 'error') return { state: t('MyAccount.STATE_UNAVAILABLE'), tone: 'warning' };
    if (resource.status !== 'ready') return { state: t('MyAccount.STATE_LOADING') };
    return ready(resource.data);
  };

  const signInRows = [];
  if (offers.password) {
    signInRows.push(
      <AccountRow
        key="password"
        label={t('MyAccount.ROW_PASSWORD')}
        state={user.has_password === false ? t('MyAccount.PASSWORD_NONE') : undefined}
        {...rowProps('password')}
      >
        <AccountPasswordSettings />
      </AccountRow>,
    );
  }
  if (offers.twoFactor) {
    // The server asks for the second step after the password as soon as there is an app or a passkey.
    const state = serverState(authenticators, (list) => {
      if (list.some((item) => item.type === 'totp')) return { state: t('MyAccount.FACTOR_ON'), tone: 'success' };
      if (list.some((item) => item.type === 'webauthn')) return { state: t('MyAccount.FACTOR_WITH_PASSKEY'), tone: 'success' };
      return { state: t('MyAccount.FACTOR_OFF') };
    });
    signInRows.push(
      <AccountRow key="two-factor" label={t('MyAccount.ROW_TWO_FACTOR')} {...state} {...rowProps('two-factor')}>
        <AccountTwoFactorSettings />
      </AccountRow>,
    );
  }
  if (offers.passkeys) {
    const state = serverState(passkeys, (list) => {
      if (list.length === 0) return { state: t('MyAccount.PASSKEYS_NONE') };
      return { state: list.length === 1 ? t('MyAccount.PASSKEYS_ONE') : t('MyAccount.PASSKEYS_MANY', { number: list.length }) };
    });
    signInRows.push(
      <AccountRow key="passkeys" label={t('MyAccount.ROW_PASSKEYS')} {...state} {...rowProps('passkeys')}>
        <AccountPasskeySettings />
      </AccountRow>,
    );
  }
  if (offers.providers.length > 0) {
    const state = serverState(connections, (list) => {
      const names = offers.providers
        .filter((provider) => list.some((account) => account.provider?.id === provider))
        .map(providerName);
      return { state: names.length ? names.join(', ') : t('MyAccount.NOT_CONNECTED') };
    });
    signInRows.push(
      <AccountRow
        key="connections"
        label={offers.providers.map(providerName).join(` ${t('MyAccount.LIST_AND')} `)}
        {...state}
        {...rowProps('connections')}
      >
        <AccountConnectionSettings />
      </AccountRow>,
    );
  }

  const settingsRows = [];
  if (notifications && resolve(notifications.visible, context) !== false) {
    settingsRows.push(
      <AccountRow
        key="notifications"
        label={t('MyAccount.ROW_NOTIFICATIONS')}
        state={resolve(notifications.state, context)}
        {...rowProps('notifications')}
      >
        {resolve(notifications.content, context)}
      </AccountRow>,
    );
  }
  const choiceState = privacyChoiceState(privacy);
  if (choiceState || privacy?.status === 'error') {
    let state;
    if (!choiceState) state = { state: t('MyAccount.STATE_UNAVAILABLE'), tone: 'warning' };
    else if (privacy.saveState === 'error') state = { state: t('MyAccount.PRIVACY_NOT_SAVED'), tone: 'warning' };
    else if (privacy.saveState === 'saving') state = { state: t('MyAccount.PRIVACY_SAVING') };
    else state = { state: t(PRIVACY_STATE_KEYS[choiceState]) };
    settingsRows.push(
      <AccountRow key="privacy" label={t('MyAccount.ROW_PRIVACY')} {...state} {...rowProps('privacy')}>
        <AccountPrivacySettings />
      </AccountRow>,
    );
  }
  // Last in the box. Only the server says that the app offers it.
  if (showAccountDeletion !== false && user.account_deletion_offered === true) {
    settingsRows.push(
      <AccountRow key={ACCOUNT_DELETION_ROW} label={t('MyAccount.ROW_DELETE')} {...rowProps(ACCOUNT_DELETION_ROW)}>
        <AccountDeletionSettings onSetPassword={offers.password ? () => toggle('password') : undefined} />
      </AccountRow>,
    );
  }

  const shownAppRows = appRows
    .filter((row) => row?.key && !BUILT_IN_ROWS.has(row.key) && resolve(row.visible, context) !== false);
  const ownRows = shownAppRows
    .map((row) => (
      <AccountRow
        key={row.key}
        label={resolve(row.label, context)}
        state={resolve(row.state, context)}
        tone={resolve(row.tone, context)}
        to={row.to}
        {...rowProps(row.key)}
      >
        {resolve(row.content, context)}
      </AccountRow>
    ));

  // An address naming a row that leads to its own page goes there.
  const pageRow = shownAppRows.find((row) => row.key === openKey && row.to);
  if (pageRow) return <Navigate to={pageRow.to} replace />;

  return (
    <AccountResourcesContext.Provider value={resources}>
      <WidePage>
        <title>{t('MyAccount.TITLE')}</title>
        <Box sx={{ maxWidth: 1080, mx: 'auto', pb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom>{t('MyAccount.TITLE')}</Typography>
          {warningKey && (
            <Box sx={{ mb: 3 }}>
              <Alert severity="warning">{t(warningKey)}</Alert>
            </Box>
          )}
          <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
            <Box sx={COLUMN_SX}>
              <AccountRowGroup title={t('MyAccount.GROUP_PROFILE')}>
                <AccountRow
                  label={t('MyAccount.GROUP_PROFILE')}
                  regionLabel={t('MyAccount.PROFILE_ROW')}
                  header={<ProfileHeader user={user} open={openKey === 'profile'} />}
                  {...rowProps('profile')}
                >
                  <Stack spacing={2}>
                    {resolve(profileContent, context)}
                    <AccountNameSettings />
                    {/* With the central privacy layer the statement is linked from the privacy row. */}
                    {!privacy && showProfileStatements !== false && <AccountStatements />}
                  </Stack>
                </AccountRow>
              </AccountRowGroup>
              {signInRows.length > 0 && <AccountRowGroup title={t('MyAccount.GROUP_SIGN_IN')}>{signInRows}</AccountRowGroup>}
            </Box>
            <Box sx={COLUMN_SX}>
              {settingsRows.length > 0 && <AccountRowGroup title={t('MyAccount.GROUP_SETTINGS')}>{settingsRows}</AccountRowGroup>}
              {ownRows.length > 0 && <AccountRowGroup title={appName || t('MyAccount.GROUP_APP')}>{ownRows}</AccountRowGroup>}
            </Box>
          </Box>
        </Box>
      </WidePage>
    </AccountResourcesContext.Provider>
  );
}

/**
 * "My account": everything a person sets for themself on one page. Place it on a route of the app; the privacy row
 * appears inside a PrivacyProvider with optional purposes.
 *
 * @param {object} [props]
 * @param {string} [props.appName] heading of the box with the app's own rows
 * @param {Array<{key: string, label: (string|Function), state?: (string|Function), tone?: ('success'|'warning'|Function),
 *   content?: (import('react').ReactNode|Function), to?: string, visible?: (boolean|Function)}>} [props.appRows]
 *   own rows, each with either `content` (opens in place) or `to` (leads to a page). Functions get `{ user, t }`.
 * @param {import('react').ReactNode|Function} [props.profileContent] own content in Profil, above the name
 * @param {{content: (import('react').ReactNode|Function), state?: (string|Function), visible?: (boolean|Function)}}
 *   [props.notifications] the notification settings of the app
 * @param {boolean} [props.showProfileStatements=true] the privacy and cookie statement texts in the opened profile,
 *   for apps without a PrivacyProvider; `false` hides them and makes no request
 * @param {boolean} [props.showAccountDeletion=true] the last row of Settings, "Delete account". It appears only when
 *   the signed-in user carries `account_deletion_offered: true`; `false` leaves it out in any case
 */
export function MyAccountPage({
  appName, appRows = [], profileContent, notifications, showProfileStatements = true, showAccountDeletion = true,
}) {
  const { t } = useTranslation();
  const { user, loading } = useContext(AuthContext);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress aria-label={t('MyAccount.STATE_LOADING')} />
      </Box>
    );
  }
  if (!user) {
    return (
      <WidePage>
        <Alert severity="warning">{t('MyAccount.NOT_SIGNED_IN')}</Alert>
      </WidePage>
    );
  }
  return (
    <AccountOverview
      key={accountIdentity(user)}
      appName={appName}
      appRows={appRows}
      profileContent={profileContent}
      notifications={notifications}
      showProfileStatements={showProfileStatements}
      showAccountDeletion={showAccountDeletion}
    />
  );
}
