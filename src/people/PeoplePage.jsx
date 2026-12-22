import React, { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Tab, Tabs } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../auth/AuthContext';
import { fetchAuthPolicy } from '../auth/authApi';
import { WidePage } from '../layout/PageLayout';
import { InvitePanel } from './InvitePanel';
import { PeopleList } from './PeopleList';
import { peopleRights } from './peopleModel';
import { PersonPanel } from './PersonPanel';

export { peopleRights };

export const PEOPLE_PAGE_NOTICE_SX = { mt: 2 };

const PEOPLE_TAB = 'people';

function useInvitePolicy(enabled) {
  const [attempt, setAttempt] = useState(0);
  const [policy, setPolicy] = useState({ attempt: -1, state: 'loading' });
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    fetchAuthPolicy()
      .then((data) => {
        if (!active) return;
        setPolicy({ attempt, state: typeof data?.allow_admin_invite === 'boolean' ? 'ready' : 'unavailable', allowed: data?.allow_admin_invite === true });
      })
      .catch(() => { if (active) setPolicy({ attempt, state: 'unavailable' }); });
    return () => { active = false; };
  }, [enabled, attempt]);
  const current = policy.attempt === attempt ? policy : { state: 'loading' };
  return { state: enabled ? current.state : 'off', allowed: Boolean(enabled && current.allowed), retry: () => setAttempt((n) => n + 1) };
}

/**
 * "Verwaltung": the people of the app (and the tabs an app adds) on a page of their own. A person sees the page and
 * each tab only with the right for it. Place it on a route of the app.
 *
 * The list, the person and the invitation take what the old user list takes: `extraColumns`, `extraRowActions`,
 * `extraContext`, `canEditUser`, `canDeleteUser`, `onChangeRole`, `onDeleteUser`, `showDeleteAction`, `groupColumn`,
 * `groupApi`, `roles`, `refreshTrigger`; and for inviting `inviteFields` and `inviteFn(email, values)`.
 * Sending an invitation again uses `resendInvite(user)` if given; else `inviteFn(email, {})`, only when `inviteFn` is
 * given and the app declares no `inviteFields`; else the server's invitation.
 * `extraTabs` (`{ value, label, render(context), visible?(context) }`) add tabs after Personen.
 * `initialPersonId` and `initialInviteOpen` open a person or the invitation on arrival.
 */
export function PeoplePage(props) {
  const { user } = useContext(AuthContext);
  return <PeoplePageContent key={user?.id} {...props} />;
}

function PeoplePageContent({
  roles,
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
}) {
  const { t } = useTranslation();
  const { user, loading } = useContext(AuthContext);
  const tabsId = useId();
  const rights = peopleRights(user);
  const invitePolicy = useInvitePolicy(Boolean(user) && rights.canSendInvites && rights.canLoadPolicy);
  const [tab, setTab] = useState(null);
  const [person, setPerson] = useState(null);
  const [inviting, setInviting] = useState(initialInviteOpen);
  const [reads, setReads] = useState(0);
  const pendingPerson = useRef(initialPersonId);

  const context = useMemo(() => ({ user, perms: rights.perms, isSuperUser: rights.isSuperUser, t }), [user, rights.perms, rights.isSuperUser, t]);
  const tabs = useMemo(() => {
    if (!user) return [];
    const list = [];
    if (rights.canViewUsers) list.push({ value: PEOPLE_TAB, label: t('PeopleAdmin.TAB_PEOPLE') });
    extraTabs.forEach((extra) => {
      if (!extra?.value || !extra?.label || extra.value === PEOPLE_TAB || list.some((entry) => entry.value === extra.value)) return;
      if (typeof extra.visible === 'function' && !extra.visible(context)) return;
      list.push({ value: extra.value, label: typeof extra.label === 'function' ? extra.label(context) : extra.label, render: extra.render });
    });
    return list;
  }, [user, rights.canViewUsers, extraTabs, context, t]);

  const reload = useCallback(() => {
    setReads((count) => count + 1);
    setPerson(null);
  }, []);
  const opened = useCallback((users) => {
    if (pendingPerson.current == null) return;
    const found = users.find((entry) => String(entry.id) === String(pendingPerson.current));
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
  const canInvite = invitePolicy.allowed;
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
          {invitePolicy.state === 'unavailable' && (
            <Alert severity="warning" sx={PEOPLE_PAGE_NOTICE_SX} action={<Button color="inherit" onClick={invitePolicy.retry}>{t('PeopleAdmin.RETRY')}</Button>}>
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
            onInvite={canInvite ? () => setInviting(true) : undefined}
            onLoaded={opened}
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
          />
          {canInvite && (
            <InvitePanel
              open={inviting}
              onClose={() => setInviting(false)}
              onInvited={() => setReads((count) => count + 1)}
              inviteFn={inviteFn}
              fields={inviteFields}
            />
          )}
        </Box>
      ) : (
        <Box {...activePanelProps} sx={{ mt: 2 }}>{active.render?.(context)}</Box>
      )}
    </WidePage>
  );
}
