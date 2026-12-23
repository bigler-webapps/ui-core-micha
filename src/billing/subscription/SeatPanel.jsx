// The side panel behind "Platz vergeben": the people of the payer's own projects who have no seat yet.
import React, { useEffect, useId, useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useTranslation } from 'react-i18next';
import { PeopleSidePanel } from '../../people/PeopleSidePanel';
import { BillingNotice } from '../BillingCard';
import { personLabels } from './personLabels';

const ROW_SX = {
  display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', textAlign: 'left', py: 1.25, px: 0.5,
  borderBottom: 1, borderColor: 'divider', minHeight: 56,
  '&:hover': { bgcolor: 'action.hover' },
  '&.Mui-focusVisible': { bgcolor: 'action.focus' },
  '&.Mui-disabled': { opacity: 0.5 },
};
const TEXT_SX = { flex: 1, minWidth: 0, overflowWrap: 'anywhere' };
const NAME_SX = { fontWeight: 600 };
const NOTE_SX = { mt: 2 };

const address = (email) => (email ?? '').trim().toLowerCase();

/**
 * Who can still be given a seat: no seat yet and no open seat invitation. A row without a user id is an open
 * project invitation, which only its address can invite.
 */
const withoutSeat = (people, invitations) => {
  const invited = new Set(invitations.map((row) => address(row.email)).filter(Boolean));
  return people.filter((person) => {
    if (person.seat || invited.has(address(person.email))) return false;
    return person.user_id == null ? Boolean(address(person.email)) : !person.invited;
  });
};

/**
 * `invitations` are the open seat invitations of the payer. `onPick` gets the person and their label; while `busy`
 * the panel stays open and its rows are disabled.
 */
export function SeatPanel({ api, invitations = [], busy, onPick, onClose }) {
  const { t } = useTranslation();
  const detailId = useId();
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState({ state: 'loading', people: [] });

  useEffect(() => {
    let live = true;
    setLoad({ state: 'loading', people: [] });
    (async () => {
      try {
        const answer = await api.getTeamPeople();
        if (live) setLoad({ state: 'ready', people: Array.isArray(answer?.people) ? answer.people : [] });
      } catch {
        if (live) setLoad({ state: 'error', people: [] });
      }
    })();
    return () => { live = false; };
  }, [api, attempt]);

  const open = withoutSeat(load.people, invitations);

  return (
    <PeopleSidePanel
      open
      title={t('Billing.SEAT_GIVE')}
      subtitle={t('Billing.SEAT_PEOPLE_TITLE')}
      onClose={busy ? undefined : onClose}
    >
      {load.state === 'loading' ? <Typography role="status" color="text.secondary">{t('Billing.LOADING')}</Typography> : null}
      {load.state === 'error' ? (
        <BillingNotice
          severity="error"
          action={<Button color="inherit" size="small" onClick={() => setAttempt((value) => value + 1)}>{t('Billing.RETRY')}</Button>}
        >
          {t('Billing.SEAT_PEOPLE_LOAD_ERROR')}
        </BillingNotice>
      ) : null}
      {personLabels(open, t).map(({ person, label, detail }, index) => {
        const note = person.user_id == null ? t('Billing.SEAT_PEOPLE_INVITED') : detail;
        const noteId = `${detailId}-${index}`;
        return (
          <ButtonBase
            key={person.user_id ?? person.email}
            sx={ROW_SX}
            disabled={busy}
            aria-label={t('Billing.SEAT_GIVE_NAMED', { name: label })}
            aria-describedby={note ? noteId : undefined}
            onClick={() => onPick(person, label)}
          >
            <Box component="span" sx={TEXT_SX}>
              <Typography variant="body2" component="span" display="block" sx={NAME_SX}>{label}</Typography>
              <Typography id={noteId} variant="body2" component="span" display="block" color="text.secondary">{note}</Typography>
            </Box>
            <AddIcon aria-hidden="true" color="primary" />
          </ButtonBase>
        );
      })}
      {load.state === 'ready' && load.people.length > 0 && open.length === 0 ? (
        <Typography variant="body2">{t('Billing.SEAT_PEOPLE_EMPTY')}</Typography>
      ) : null}
      {load.state === 'ready' ? (
        <Typography variant="body2" color="text.secondary" sx={NOTE_SX}>{t('Billing.SEAT_PEOPLE_NOTE')}</Typography>
      ) : null}
    </PeopleSidePanel>
  );
}

export default SeatPanel;
