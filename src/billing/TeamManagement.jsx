import React, { useId, useRef, useState } from 'react';
import { Box, Button, Chip, Link, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SoftChip from '../components/SoftChip';
import { defaultBillingApi } from './api';
import { BillingCard, BillingLine, BillingNotice } from './BillingCard';
import { errorCode, errorStatus } from './errors';
import { subscriptionOf } from './billingState';
import { focusIfLost } from './focus';
import { formatCount, formatDate } from './format';
import { PaymentHint } from './subscription/PaymentHint';
import { subscriptionName } from './subscription/SubscriptionCard';
import { TeamNameHeading } from './TeamNameHeading';
import { PURCHASE_KINDS, PURCHASE_STATUSES } from './wire';
import { isFull, isValidEmail, occupiedSeats } from './teamHints';
import { useTeamData } from './useBilling';

const NO_PROJECTS = [];
const NAME_SX = { fontWeight: 600 };
const PROJECT_LINK_SX = { fontWeight: 600, textAlign: 'left', overflowWrap: 'anywhere' };
const INVITE_FORM_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1, mb: 1.5 };
const INVITE_FIELD_SX = { flex: '1 1 260px', minWidth: 0 };

function Person({ name, email }) {
  return (
    <>
      <Typography variant="body2" component="div" sx={NAME_SX}>{name}</Typography>
      {email ? <Typography variant="body2" component="div" color="text.secondary">{email}</Typography> : null}
    </>
  );
}

/** The payer's team page: pool, members, invitations and project bindings. */
export function TeamManagement({ api = defaultBillingApi, me, projects = NO_PROJECTS, payerName, payerEmail, onChanged, onOpenProject, sx }) {
  const { t, i18n } = useTranslation();
  const { state, team, reload, error } = useTeamData(api);
  const fieldId = useId();
  const [email, setEmail] = useState('');
  const [invalidEmail, setInvalidEmail] = useState(false);
  const [serverFull, setServerFull] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(() => new Set());
  const membersRef = useRef(null);

  const count = (value) => formatCount(value, i18n.language);

  const run = async (key, errorKey, request, onFailure) => {
    setNotice(null);
    setServerFull(false);
    setPending((current) => new Set(current).add(key));
    const settle = () => setPending((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
    try {
      await request();
    } catch (failure) {
      // The role changed in the meantime: show what the user may still see.
      if (errorStatus(failure) === 403 && errorCode(failure) === 'not_team_payer') void reload();
      if (!onFailure?.(failure)) setNotice(errorKey);
      settle();
      return false;
    }
    // The control stays busy until the reloaded answer has replaced it.
    const reloaded = reload();
    onChanged?.();
    await reloaded;
    settle();
    return true;
  };

  const invite = async (event) => {
    event.preventDefault();
    if (pending.has('invite')) return;
    const address = email.trim();
    if (!isValidEmail(address)) {
      setInvalidEmail(true);
      return;
    }
    setInvalidEmail(false);
    const sent = await run('invite', 'Billing.TEAM_ERR_INVITE', () => api.invite(address), (failure) => {
      const code = errorCode(failure);
      if (errorStatus(failure) === 400 && code === 'invalid_email') {
        setInvalidEmail(true);
        return true;
      }
      if (errorStatus(failure) === 409 && code === 'team_full') {
        setServerFull(true);
        void reload();
        return true;
      }
      return false;
    });
    if (sent) setEmail((current) => (current.trim() === address ? '' : current));
  };

  const remove = async (userId, control) => {
    const removed = await run(`remove:${userId}`, 'Billing.TEAM_ERR_REMOVE', () => api.removeMember(userId));
    if (removed) focusIfLost(membersRef.current, control);
  };

  const retry = <Button color="inherit" size="small" onClick={() => void reload()}>{t('Billing.RETRY')}</Button>;
  const noticeNode = (
    <>
      {notice ? <BillingNotice severity="error">{t(notice)}</BillingNotice> : null}
      {state === 'ready' && error ? (
        <BillingNotice severity="warning" action={retry}>{t('Billing.TEAM_LOAD_ERROR')}</BillingNotice>
      ) : null}
    </>
  );

  if (state === 'loading') {
    return <Box sx={sx}><Typography color="text.secondary" role="status">{t('Billing.TEAM_LOADING')}</Typography></Box>;
  }
  if (state === 'error') {
    return (
      <Box sx={sx}>
        <BillingNotice severity="error" action={retry}>
          {t('Billing.TEAM_LOAD_ERROR')}
        </BillingNotice>
      </Box>
    );
  }
  if (team?.role !== 'payer') {
    return (
      <Stack sx={sx} spacing={2}>
        {noticeNode}
        <Typography color="text.secondary">{t('Billing.TEAM_NONE')}</Typography>
      </Stack>
    );
  }

  const members = team.members ?? [];
  const invitations = team.invitations ?? [];
  const boundRefs = (team.projects ?? []).map(String);
  const boundCount = projects.filter(({ ref }) => boundRefs.includes(String(ref))).length;
  const full = isFull(team);
  const occupied = occupiedSeats(team);
  // The running team plan of the payer; without `me` the card shows the pool balance only.
  const subscription = subscriptionOf(me);
  const plan = subscription?.kind === PURCHASE_KINDS.TEAM && subscription.status !== PURCHASE_STATUSES.ENDED
    && subscription.status !== PURCHASE_STATUSES.REFUNDED ? subscription : null;
  // The whole pool expires with the team's running period.
  const poolExpiry = Date.parse(team.period_end) > Date.now() ? formatDate(team.period_end, i18n.language) : '';

  return (
    <Stack sx={sx} spacing={2}>
      <TeamNameHeading
        name={team.name}
        ownName={Object.hasOwn(team, 'own_name') ? team.own_name : undefined}
        busy={pending.has('rename')}
        onRename={(name, onFailure) => run('rename', 'Billing.TEAM_ERR_RENAME', () => api.renameTeam(name), onFailure)}
      />
      {noticeNode}

      <BillingCard title={t('Billing.TEAM_POOL')}>
        {plan ? <BillingLine label={t('Billing.SUB_CARD')} value={subscriptionName(t, plan)} /> : null}
        {plan?.renewalFailed ? (
          <>
            <BillingLine label={<SoftChip tone="warning" icon={false} label={t('Billing.STATUS_PAYMENT_FAILED')} />} />
            {plan.accessAhead ? (
              <BillingLine label={t('Billing.SUB_ACCESS_UNTIL')} value={formatDate(plan.accessUntil, i18n.language)} />
            ) : null}
            <BillingLine label={<PaymentHint />} />
          </>
        ) : null}
        {plan?.periodEnd && !plan.renewalFailed && plan.periodAhead ? (
          <BillingLine
            label={t(plan.status === PURCHASE_STATUSES.CANCEL_SCHEDULED ? 'Billing.SUB_CANCELLED_AT' : 'Billing.SUB_RENEWS')}
            value={formatDate(plan.periodEnd, i18n.language)}
          />
        ) : null}
        <BillingLine label={t('Billing.TEAM_BALANCE')} value={t('Billing.TEAM_TOKENS', { tokens: count(team.pool_balance) })} />
        {team.pool_balance > 0 && poolExpiry ? (
          <BillingLine muted label={t('Billing.BALANCE_EXPIRING', { tokens: count(team.pool_balance), date: poolExpiry })} />
        ) : null}
      </BillingCard>

      <BillingCard
        title={<span ref={membersRef} tabIndex={-1}>{t('Billing.TEAM_MEMBERS')}</span>}
        label={t('Billing.TEAM_MEMBERS')}
        status={typeof team.max_members === 'number'
          ? t('Billing.TEAM_MEMBERS_OF', { used: count(occupied), max: count(team.max_members) })
          : count(occupied)}
      >
        <BillingLine label={<Person name={payerName || team.payer_name} email={payerEmail} />}>
          <SoftChip tone="primary" icon={false} label={t('Billing.TEAM_PAYER')} />
        </BillingLine>
        {members.map((member) => (
          <BillingLine key={member.user_id} label={<Person name={member.name} email={member.email} />}>
            <Button
              size="small"
              variant="outlined"
              disabled={pending.has(`remove:${member.user_id}`)}
              aria-label={t('Billing.TEAM_REMOVE_NAMED', { name: member.name })}
              onClick={(event) => remove(member.user_id, event.currentTarget)}
            >
              {t('Billing.TEAM_REMOVE')}
            </Button>
          </BillingLine>
        ))}
      </BillingCard>

      <BillingCard title={t('Billing.TEAM_INVITATIONS')} status={t('Billing.TEAM_INVITATIONS_OPEN', { open: count(invitations.length) })}>
        <Box component="form" noValidate onSubmit={invite} sx={INVITE_FORM_SX}>
          <Box sx={INVITE_FIELD_SX}>
            <TextField
              id={fieldId}
              type="email"
              size="small"
              fullWidth
              autoComplete="off"
              label={t('Billing.TEAM_EMAIL')}
              value={email}
              disabled={full}
              error={invalidEmail}
              helperText={invalidEmail ? t('Billing.TEAM_INVALID_EMAIL') : undefined}
              slotProps={{ formHelperText: { role: 'alert' } }}
              onChange={(event) => {
                setEmail(event.target.value);
                setInvalidEmail(false);
              }}
            />
          </Box>
          <Button type="submit" variant="contained" disabled={full || pending.has('invite')}>{t('Billing.TEAM_INVITE')}</Button>
        </Box>
        {full || serverFull ? <Box><BillingLine muted label={t('Billing.TEAM_FULL')} /></Box> : null}
        <Box>
          {invitations.length === 0 ? <BillingLine muted label={t('Billing.TEAM_NO_INVITATIONS')} /> : null}
          {invitations.map((invitation) => (
            <BillingLine key={invitation.id} label={invitation.email}>
              <Chip size="small" label={t('Billing.TEAM_INVITATION_OPEN')} />
              <Button
                size="small"
                variant="outlined"
                disabled={pending.has(`withdraw:${invitation.id}`)}
                aria-label={t('Billing.TEAM_WITHDRAW_NAMED', { email: invitation.email })}
                onClick={() => run(`withdraw:${invitation.id}`, 'Billing.TEAM_ERR_WITHDRAW', () => api.withdrawInvitation(invitation.id))}
              >
                {t('Billing.TEAM_WITHDRAW')}
              </Button>
            </BillingLine>
          ))}
        </Box>
      </BillingCard>

      <BillingCard title={t('Billing.TEAM_PROJECTS')} status={t('Billing.TEAM_PROJECTS_BOUND', { bound: count(boundCount) })}>
        {projects.length === 0 ? <BillingLine muted label={t('Billing.TEAM_NO_PROJECTS')} /> : null}
        {projects.map(({ ref, name }) => {
          const bound = boundRefs.includes(String(ref));
          return (
            <BillingLine
              key={ref}
              label={onOpenProject ? (
                <Link component="button" type="button" variant="body2" underline="hover" sx={PROJECT_LINK_SX} onClick={() => onOpenProject(ref)}>
                  {name}
                </Link>
              ) : <Person name={name} />}
            >
              {bound ? <SoftChip tone="primary" icon={false} label={t('Billing.TEAM_ON_TEAM')} /> : null}
              <Button
                size="small"
                variant="outlined"
                disabled={pending.has(`bind:${ref}`)}
                aria-label={t(bound ? 'Billing.TEAM_UNBIND_NAMED' : 'Billing.TEAM_BIND_NAMED', { name })}
                onClick={() => run(
                  `bind:${ref}`,
                  bound ? 'Billing.TEAM_ERR_UNBIND' : 'Billing.TEAM_ERR_BIND',
                  () => (bound ? api.unbindProject(String(ref)) : api.bindProject(String(ref))),
                )}
              >
                {t(bound ? 'Billing.TEAM_UNBIND' : 'Billing.TEAM_BIND')}
              </Button>
            </BillingLine>
          );
        })}
      </BillingCard>
    </Stack>
  );
}

export default TeamManagement;
