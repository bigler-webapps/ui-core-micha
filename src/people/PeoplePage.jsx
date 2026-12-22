import React, { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Tab, Tabs } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../auth/AuthContext';
import { WidePage } from '../layout/PageLayout';
import { InvitePanel } from './InvitePanel';
import { PeopleList } from './PeopleList';
import { peopleRights } from './peopleModel';
import { PersonPanel } from './PersonPanel';
import { SignInRulesContent, useSignInPolicy } from './SignInRules';
import { openSupportCount, SupportRequestsContent, useSupportRequests } from './SupportRequests';

export { peopleRights };

export const PEOPLE_PAGE_NOTICE_SX = { mt: 2 };

const PEOPLE_TAB = 'people';

/**
 * "Verwaltung": the people of the app (and the tabs an app adds) on a page of their own. A person sees the page and
 * each tab only with the right for it. Place it on a route of the app.
 *
 * The list, the person and the invitation take what the old user list takes: `extraColumns`, `extraRowActions`,
 * `extraContext`, `canEditUser`, `canDeleteUser`, `onChangeRole`, `onDeleteUser`, `showDeleteAction`, `groupColumn`,
 * `groupApi`, `roles`, `refreshTrigger`; and for inviting `inviteFields` and `inviteFn(email, values)`.
 * `roleLabels` (`{ code: name }`) names the app's roles; its names win over the package's.
 * Sending an invitation again uses `resendInvite(user)` if given; else `inviteFn(email, {})`, only when `inviteFn` is
 * given and the app declares no `inviteFields`; else the server's invitation.
 * `extraTabs` (`{ value, label, render(context), visible?(context) }`) add tabs after the built-in tabs.
 * The tab values `rules` and `support` are reserved.
 * `supportedRegistrationRules` lists supported policy field names. `qrRuleContent` replaces the built-in
 * QR settings under that rule. `registrationContext` and `defaultQrMaxRedemptions` go to QR creation.
 * `initialPersonId` and `initialInviteOpen` open a person or the invitation on arrival.
 */
export function PeoplePage(props) {
  const { user } = useContext(AuthContext);
  return <PeoplePageContent key={user?.id} {...props} />;
}

function PeoplePageContent({
  roles,
  roleLabels,
  extraTabs = [],
  extraColumns,
  extraRowActions,
  extraContext = null,
  refreshTrigger = 0,
  canEditUser,
  canDeleteUser = null,
  onChangeRole = null,
  onDeleteUser = null,
  showDeleteAction = true,
  groupColumn = true,
  groupApi,
  inviteFields,
  inviteFn,
  resendInvite,
  initialPersonId = null,
  initialInviteOpen = false,
  initialTab = null,
  initialInviteWay,
  defaultQrMaxRedemptions,
  initialRulesPanel,
  initialSupportRequestId,
  supportedRegistrationRules,
  qrRuleContent,
  registrationContext,
}) {
  const { t } = useTranslation();
  const { user, loading } = useContext(AuthContext);
  const tabsId = useId();
  const rights = peopleRights(user);
  const policyRead = useSignInPolicy(Boolean(user) && rights.canLoadPolicy);
  const [savedPolicy, setSavedPolicy] = useState(null);
  const policy = savedPolicy ? { ...policyRead, data: savedPolicy } : policyRead;
  const requests = useSupportRequests(Boolean(user) && rights.canViewSupport);
  const supportCount = openSupportCount(requests.data);
  const [tab, setTab] = useState(initialTab);
  const [person, setPerson] = useState(null);
  const [inviting, setInviting] = useState(initialInviteOpen);
  const [reads, setReads] = useState(0);
  const pendingPerson = useRef(initialPersonId);
  const listReload = useRef(null);

  const context = useMemo(() => ({ user, perms: rights.perms, isSuperUser: rights.isSuperUser, t }), [user, rights.perms, rights.isSuperUser, t]);
  const tabs = useMemo(() => {
    if (!user) return [];
    const list = [];
    if (rights.canViewUsers) list.push({ value: PEOPLE_TAB, label: t('PeopleAdmin.TAB_PEOPLE') });
    if (rights.canViewAuthPolicy) list.push({ value: 'rules', label: t('Rules.TAB_RULES') });
    if (rights.canViewSupport) list.push({ value: 'support', label: supportCount
      ? t('Rules.TAB_SUPPORT_COUNT', { count: supportCount }) : t('Rules.TAB_SUPPORT') });
    extraTabs.forEach((extra) => {
      if (!extra?.value || !extra?.label || extra.value === PEOPLE_TAB || list.some((entry) => entry.value === extra.value)) return;
      if (typeof extra.visible === 'function' && !extra.visible(context)) return;
      list.push({ value: extra.value, label: typeof extra.label === 'function' ? extra.label(context) : extra.label, render: extra.render });
    });
    return list;
  }, [user, rights.canViewUsers, rights.canViewAuthPolicy, rights.canViewSupport, supportCount, extraTabs, context, t]);

  const reload = useCallback(() => {
    setReads((count) => count + 1);
    setPerson(null);
  }, []);
  // For an action of the app: read again while the person stays open.
  const reread = useCallback(() => listReload.current?.(), []);
  const opened = useCallback((users) => {
    const find = (id) => users.find((entry) => String(entry.id) === String(id));
    if (pendingPerson.current == null) {
      // The open person follows the new read; one no longer in it stays as it was.
      setPerson((open) => (open && find(open.id)) || open);
      return;
    }
    const found = find(pendingPerson.current);
    pendingPerson.current = null;
    if (found) setPerson(found);
  }, []);

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress aria-label={t('PeopleAdmin.LOADING')} /></Box>;
  }
  if (!user) return <WidePage><Alert severity="warning">{t('PeopleAdmin.NOT_SIGNED_IN')}</Alert></WidePage>;
  if (tabs.length === 0) return <WidePage title={t('PeopleAdmin.TITLE')}><Alert severity="info">{t('PeopleAdmin.NO_RIGHT')}</Alert></WidePage>;

  const active = tabs.find((entry) => entry.value === tab) || tabs[0];
  const panelProps = (index) => ({
    role: 'tabpanel',
    id: `${tabsId}-panel-${index}`,
    'aria-labelledby': `${tabsId}-tab-${index}`,
  });
  const activePanelProps = panelProps(tabs.indexOf(active));
  const allows = (field) => policy.data?.[field] === true && (!supportedRegistrationRules || supportedRegistrationRules.includes(field));
  const canInvite = rights.canSendInvites && allows('allow_admin_invite');
  const allowAccessCode = rights.canManageAccessCodes && allows('allow_self_signup_access_code');
  const allowQr = rights.canManageSignupQr && !qrRuleContent && allows('allow_self_signup_qr');
  const canOpenInvite = canInvite || allowAccessCode || allowQr;
  const invitingNeedsPolicy = rights.canSendInvites || rights.canManageAccessCodes || rights.canManageSignupQr;
  // An app with invite fields cannot be asked to send without them; then the panel sends the server's invitation.
  const resendThroughApp = inviteFn && !inviteFields?.length ? (target) => inviteFn(target.email, {}) : null;

  return (
    <WidePage title={t('PeopleAdmin.TITLE')}>
      <title>{t('PeopleAdmin.TITLE')}</title>
      <Tabs value={active.value} onChange={(_event, value) => setTab(value)} variant="scrollable" scrollButtons="auto" aria-label={t('PeopleAdmin.TITLE')}>
        {tabs.map((entry, index) => (
          <Tab key={entry.value} value={entry.value} label={entry.label} id={`${tabsId}-tab-${index}`} aria-controls={`${tabsId}-panel-${index}`} />
        ))}
      </Tabs>

      {tabs.map((entry, index) => entry !== active && <Box key={entry.value} {...panelProps(index)} hidden />)}
      {active.value === PEOPLE_TAB ? (
        <Box {...activePanelProps}>
          {rights.canLoadPolicy && invitingNeedsPolicy && (policy.error || (policy.data && typeof policy.data.allow_admin_invite !== 'boolean')) && (
            <Alert severity="warning" sx={PEOPLE_PAGE_NOTICE_SX} action={<Button color="inherit" onClick={policy.reload}>{t('PeopleAdmin.RETRY')}</Button>}>
              {t('PeopleAdmin.INVITE_UNAVAILABLE')}
            </Alert>
          )}
          <PeopleList
            currentUser={user}
            extraColumns={extraColumns}
            extraContext={extraContext}
            refreshTrigger={refreshTrigger + reads}
            canEditUser={canEditUser}
            groupColumn={groupColumn}
            groupApi={groupApi}
            selectedId={person?.id}
            onOpenPerson={setPerson}
            onInvite={canOpenInvite ? () => setInviting(true) : undefined}
            onLoaded={opened}
            roleLabels={roleLabels}
            reloadRef={listReload}
          />
          <PersonPanel
            user={person}
            roles={roles || user.available_roles || undefined}
            currentUser={user}
            extraContext={extraContext}
            extraColumns={extraColumns}
            extraRowActions={extraRowActions}
            canEditUser={canEditUser}
            canDeleteUser={canDeleteUser}
            onChangeRole={onChangeRole}
            showDeleteAction={showDeleteAction}
            onDeleteUser={onDeleteUser}
            resendInvite={resendInvite || resendThroughApp}
            canInvite={canInvite}
            onClose={() => setPerson(null)}
            onChanged={reload}
            onReload={reread}
            roleLabels={roleLabels}
          />
          {canOpenInvite && (
            <InvitePanel
              open={inviting}
              onClose={() => setInviting(false)}
              onInvited={() => setReads((count) => count + 1)}
              inviteFn={inviteFn}
              fields={inviteFields}
              allowEmail={canInvite}
              allowAccessCode={allowAccessCode}
              allowQr={allowQr}
              expiryDays={policy.data?.signup_qr_expiry_days}
              registrationContext={registrationContext}
              initialWay={initialInviteWay}
              defaultQrMaxRedemptions={defaultQrMaxRedemptions}
            />
          )}
        </Box>
      ) : (
        <Box {...activePanelProps} sx={{ mt: 2 }}>{active.value === 'rules' && rights.canViewAuthPolicy
          ? <SignInRulesContent policy={policy} onPolicyChange={setSavedPolicy} canEdit={rights.canWriteAuthPolicy}
            canManageAccessCodes={rights.canManageAccessCodes} canManageSignupQr={rights.canManageSignupQr}
            supportedRegistrationRules={supportedRegistrationRules} qrRuleContent={qrRuleContent}
            registrationContext={registrationContext} defaultQrMaxRedemptions={defaultQrMaxRedemptions} initialPanel={initialRulesPanel} />
          : active.value === 'support' && rights.canViewSupport
            ? <SupportRequestsContent requests={requests} canManageHelpers={rights.canManageHelpers} canViewPeople={rights.canViewUsers} initialRequestId={initialSupportRequestId} />
            : active.render?.(context)}</Box>
      )}
    </WidePage>
  );
}
