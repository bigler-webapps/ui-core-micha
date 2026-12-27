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

// Where the invitation is to a seat in the subscription of a person, the word team does not appear.
const seatHintKey = (team) => {
  if (team?.role === 'member') return 'Billing.INVITE_SEAT_HINT_MEMBER';
  if (team?.role === 'payer') return 'Billing.INVITE_SEAT_HINT_PAYER';
  return 'Billing.INVITE_HINT_BLOCKED';
};
const SEAT_ERRORS = {
  [IN_TEAM]: 'Billing.INVITE_SEAT_ERR_HELD',
  'Billing.INVITE_ERR_FULL': 'Billing.INVITE_SEAT_ERR_FULL',
};

/**
 * The invitations the user received; `team` is the user's own team and only explains a blocked "Annehmen".
 * `onAnswered` follows a successful accept or decline once the reload has settled, so that the host can place the focus.
 * `seats` words the invitation as a seat in the subscription of a person.
 */
export function InvitationSection({
  api = defaultBillingApi, invitations = NO_INVITATIONS, team = null, teamProductName = null, seats = false,
  onChanged, onAnswered, sx,
}) {
  const { t, i18n } = useTranslation();
  const [pending, setPending] = useState(() => new Map());
  const [errors, setErrors] = useState(() => new Map());
  // Refused with `already_in_team` before the reloaded answer says so through `can_accept`.
  const [refused, setRefused] = useState(() => new Map());
  const [gone, setGone] = useState(() => new Map());
  const [closed, setClosed] = useState(() => new Map());
  // The host's reload after an answer failed.
  const [reloadFailed, setReloadFailed] = useState(false);

  useEffect(() => {
    setRefused((current) => {
      const confirmed = invitations.filter((row) => row.can_accept === false && current.has(row.id));
      return confirmed.length ? confirmed.reduce((next, row) => without(next, row.id), current) : current;
    });
  }, [invitations]);

  const visible = invitations.filter((row) => !closed.has(row.id));
  if (visible.length === 0 && !reloadFailed) return null;

  // Calls the host right away; a rejection is shown here and never leaves the component.
  const reload = async () => {
    try {
      await onChanged?.();
    } catch {
      setReloadFailed(true);
    }
  };

  const run = async (id, request, fallbackKey) => {
    setErrors((current) => without(current, id));
    setPending((current) => withEntry(current, id, true));
    setReloadFailed(false);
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
          await reload();
        } else {
          const key = conflict && code === 'team_full' ? 'Billing.INVITE_ERR_FULL' : fallbackKey;
          setErrors((current) => withEntry(current, id, key));
        }
        return;
      }
      await reload();
      onAnswered?.();
    } finally {
      setPending((current) => without(current, id));
    }
  };

  const close = (id) => {
    setClosed((current) => withEntry(current, id, true));
    void reload();
  };

  // The team or the person, followed by the end of its running period where the core reports one.
  const sourceLine = ({ team_name: name, payer_name: payer, period_end: periodEnd }) => {
    // A period end that has passed is not announced.
    const date = Date.parse(periodEnd) > Date.now() ? formatDate(periodEnd, i18n.language) : '';
    const until = date && t(teamProductName ? 'Billing.INVITE_PRODUCT_UNTIL' : 'Billing.INVITE_UNTIL', { product: teamProductName, date });
    const source = seats ? t('Billing.INVITE_SEAT', { payer }) : t('Billing.INVITE_TEAM', { team: name });
    return [source, until].filter(Boolean).join(' · ');
  };

  const errorText = (key) => t(seats ? SEAT_ERRORS[key] ?? key : key);

  return (
    <Stack sx={sx} spacing={2}>
      {reloadFailed ? <BillingNotice severity="warning">{t('Billing.INVITE_ERR_RELOAD')}</BillingNotice> : null}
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
            {errorKey ? <BillingNotice severity="error">{errorText(errorKey)}</BillingNotice> : null}
            <BillingCard title={t('Billing.INVITE_TITLE')}>
              <BillingLine
                label={(
                  <>
                    <Typography variant="body2" component="div" sx={PAYER_SX}>{invitation.payer_name}</Typography>
                    <Typography variant="body2" component="div" color="text.secondary">
                      {sourceLine(invitation)}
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
              {blocked ? <BillingLine muted label={<span role="status">{t((seats ? seatHintKey : hintKey)(team), { team: team?.name })}</span>} /> : null}
            </BillingCard>
          </Stack>
        );
      })}
    </Stack>
  );
}

export default InvitationSection;
