import React, { useEffect, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { defaultBillingApi } from './api';
import { BillingCard, BillingLine, BillingNotice } from './BillingCard';
import { errorCode, errorStatus } from './errors';
import { formatDate } from './format';

const NO_INVITATIONS = [];
const IN_TEAM = 'Billing.INVITE_ERR_IN_TEAM';
const ACTIONS_SX = { display: 'flex', flexWrap: 'wrap', gap: 1 };
const PAYER_SX = { fontWeight: 600 };

const isGone = (error) => (errorStatus(error) === 410 && errorCode(error) === 'invitation_gone')
  || (errorStatus(error) === 403 && errorCode(error) === 'not_invited');

const withEntry = (current, id, value) => new Map(current).set(id, value);
const without = (current, id) => {
  const next = new Map(current);
  next.delete(id);
  return next;
};

const hintKey = (team) => {
  if (team?.role === 'member') return 'Billing.INVITE_HINT_MEMBER';
  if (team?.role === 'payer') return 'Billing.INVITE_HINT_PAYER';
  return 'Billing.INVITE_HINT_BLOCKED';
};

/**
 * The invitations the user received; `team` is the user's own team and only explains a blocked "Annehmen".
 * `onAnswered` follows a successful accept or decline once the reload has settled, so that the host can place the focus.
 */
export function InvitationSection({
  api = defaultBillingApi, invitations = NO_INVITATIONS, team = null, teamProductName = null, onChanged, onAnswered, sx,
}) {
  const { t, i18n } = useTranslation();
  const [pending, setPending] = useState(() => new Map());
  const [errors, setErrors] = useState(() => new Map());
  // Refused with `already_in_team` before the reloaded answer says so through `can_accept`.
  const [refused, setRefused] = useState(() => new Map());
  const [gone, setGone] = useState(() => new Map());
  const [closed, setClosed] = useState(() => new Map());

  useEffect(() => {
    setRefused((current) => {
      const confirmed = invitations.filter((row) => row.can_accept === false && current.has(row.id));
      return confirmed.length ? confirmed.reduce((next, row) => without(next, row.id), current) : current;
    });
  }, [invitations]);

  const visible = invitations.filter((row) => !closed.has(row.id));
  if (visible.length === 0) return null;

  const run = async (id, request, fallbackKey) => {
    setErrors((current) => without(current, id));
    setPending((current) => withEntry(current, id, true));
    // The buttons stay busy until the host's reload, if `onChanged` returns one, has settled.
    try {
      try {
        await request(id);
      } catch (error) {
        const code = errorCode(error);
        const conflict = errorStatus(error) === 409 && fallbackKey === 'Billing.INVITE_ERR_ACCEPT';
        if (isGone(error)) {
          setGone((current) => withEntry(current, id, true));
        } else if (conflict && code === 'already_in_team') {
          setErrors((current) => withEntry(current, id, IN_TEAM));
          setRefused((current) => withEntry(current, id, true));
          await onChanged?.();
        } else {
          const key = conflict && code === 'team_full' ? 'Billing.INVITE_ERR_FULL' : fallbackKey;
          setErrors((current) => withEntry(current, id, key));
        }
        return;
      }
      try {
        await onChanged?.();
      } finally {
        onAnswered?.();
      }
    } finally {
      setPending((current) => without(current, id));
    }
  };

  const close = (id) => {
    setClosed((current) => withEntry(current, id, true));
    onChanged?.();
  };

  // The team, followed by the end of its running period where the core reports one.
  const teamLine = ({ team_name: name, period_end: periodEnd }) => {
    const date = formatDate(periodEnd, i18n.language);
    const until = date && t(teamProductName ? 'Billing.INVITE_PRODUCT_UNTIL' : 'Billing.INVITE_UNTIL', { product: teamProductName, date });
    return [t('Billing.INVITE_TEAM', { team: name }), until].filter(Boolean).join(' · ');
  };

  return (
    <Stack sx={sx} spacing={2}>
      {visible.map((invitation) => {
        const { id } = invitation;
        if (gone.has(id)) {
          return (
            <BillingCard key={id} title={t('Billing.INVITE_TITLE')}>
              <BillingNotice severity="error" action={<Button color="inherit" size="small" onClick={() => close(id)}>{t('Billing.INVITE_CLOSE')}</Button>}>
                {t('Billing.INVITE_GONE')}
              </BillingNotice>
            </BillingCard>
          );
        }
        const blocked = invitation.can_accept === false || refused.has(id);
        // The "already in a team" notice is obsolete once the invitation can be accepted again.
        const errorKey = errors.get(id) === IN_TEAM && !blocked ? null : errors.get(id);
        const busy = pending.has(id);
        return (
          <Stack key={id} spacing={2}>
            {errorKey ? <BillingNotice severity="error">{t(errorKey)}</BillingNotice> : null}
            <BillingCard title={t('Billing.INVITE_TITLE')}>
              <BillingLine
                label={(
                  <>
                    <Typography variant="body2" component="div" sx={PAYER_SX}>{invitation.payer_name}</Typography>
                    <Typography variant="body2" component="div" color="text.secondary">
                      {teamLine(invitation)}
                    </Typography>
                  </>
                )}
              >
                <Box sx={ACTIONS_SX}>
                  <Button variant="contained" disabled={blocked || busy} onClick={() => run(id, api.acceptInvitation, 'Billing.INVITE_ERR_ACCEPT')}>
                    {t('Billing.INVITE_ACCEPT')}
                  </Button>
                  <Button variant="outlined" disabled={busy} onClick={() => run(id, api.declineInvitation, 'Billing.INVITE_ERR_DECLINE')}>
                    {t('Billing.INVITE_DECLINE')}
                  </Button>
                </Box>
              </BillingLine>
              {blocked ? <BillingLine muted label={<span role="status">{t(hintKey(team), { team: team?.name })}</span>} /> : null}
            </BillingCard>
          </Stack>
        );
      })}
    </Stack>
  );
}

export default InvitationSection;
