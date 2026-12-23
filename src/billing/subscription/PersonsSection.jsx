// "Personen im Abo": who holds a seat of the payer's subscription, taking a seat back and giving one.
import React, { useEffect, useId, useRef, useState } from 'react';
import { Avatar, Box, ButtonBase, Chip, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { AccountConfirmDialog } from '../../account/AccountConfirmDialog';
import SoftChip from '../../components/SoftChip';
import { BillingNotice } from '../BillingCard';
import { errorCode, errorStatus } from '../errors';
import { focusIfLost } from '../focus';
import { occupiedSeats } from '../teamHints';
import { PageSection } from './PageSection';
import { personLabels } from './personLabels';
import { SeatPanel } from './SeatPanel';

const GRID_SX = {
  display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(auto-fill, minmax(184px, 1fr))' },
  gap: { xs: 1, sm: 1.5 }, listStyle: 'none', m: 0, p: 0,
};
const ITEM_SX = { display: 'flex', minWidth: 0 };
const TILE_SX = {
  position: 'relative', display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, alignItems: { xs: 'center', sm: 'flex-start' },
  gap: 1.25, width: '100%', minHeight: { xs: 64, sm: 152 }, py: { xs: 1.25, sm: 2 }, pl: { xs: 1.75, sm: 2 }, pr: { xs: 1.25, sm: 2 },
  border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', boxSizing: 'border-box',
};
const TEXT_SX = { flex: { xs: 1, sm: 'none' }, minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' };
const NAME_SX = { fontWeight: 600 };
const MARK_SX = { mt: { xs: 0, sm: 0.75 } };
const REMOVE_SX = { position: { xs: 'static', sm: 'absolute' }, top: 6, right: 6 };
const AVATAR_SX = { width: 36, height: 36, typography: 'body2', bgcolor: 'primary.main', color: 'primary.contrastText' };
const FREE_SX = [TILE_SX, {
  borderStyle: 'dashed', textAlign: 'left', justifyContent: 'flex-start',
  '&:hover': { bgcolor: 'action.hover' },
  '&.Mui-focusVisible': { bgcolor: 'action.focus' },
}];
const FREE_AVATAR_SX = {
  width: 36, height: 36, bgcolor: 'background.paper', color: 'primary.main', border: 1, borderColor: 'divider',
};
const FREE_NAME_SX = { fontWeight: 600, color: 'primary.main' };
const NOTE_SX = { mt: 1.25 };
const NOTICE_SX = { mb: 1.5 };

const initials = (label) => {
  // Without what tells two equal names apart, "(address)" or "(#number)".
  const name = label.replace(/ \([^()]*\)$/, '');
  if (name.includes('@')) return '@';
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase();
};

// A long address breaks after the "@" before it breaks inside a word.
const breakable = (text) => {
  const at = text.indexOf('@') + 1;
  return at ? <>{text.slice(0, at)}<wbr />{text.slice(at)}</> : text;
};

function Tile({ label, detail, mark = null, removeLabel, disabled, onRemove }) {
  return (
    <Box component="li" sx={ITEM_SX}>
      <Box sx={TILE_SX}>
        <Avatar aria-hidden="true" sx={AVATAR_SX}>{initials(label)}</Avatar>
        <Box sx={TEXT_SX}>
          <Typography variant="body2" component="div" sx={NAME_SX}>{breakable(label)}</Typography>
          {detail ? <Typography variant="body2" component="div" color="text.secondary">{breakable(detail)}</Typography> : null}
          {mark ? <Box sx={MARK_SX}>{mark}</Box> : null}
        </Box>
        {onRemove ? (
          <Box sx={REMOVE_SX}>
            <Tooltip title={removeLabel}>
              <span>
                <IconButton aria-label={removeLabel} disabled={disabled} onClick={onRemove}>
                  <CloseIcon />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

/** `onChanged` reloads the page's data and resolves once the fresh answers are in. */
export function PersonsSection({ api, team, onChanged, onStart }) {
  const { t } = useTranslation();
  const freeId = useId();
  const [question, setQuestion] = useState(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [refocus, setRefocus] = useState(false);
  const inFlight = useRef(false);
  const headingRef = useRef(null);

  // In an effect, so that it runs after a closing dialog or panel has handed the focus back.
  useEffect(() => {
    if (!refocus) return;
    focusIfLost(headingRef.current);
    setRefocus(false);
  }, [refocus]);

  const members = team.members ?? [];
  const invitations = team.invitations ?? [];
  const max = Number.isFinite(team.max_members) ? team.max_members : null;
  const used = occupiedSeats(team);
  const free = max === null ? null : Math.max(0, max - used);
  const pending = invitations.length;
  const openText = pending ? t(pending === 1 ? 'Billing.SEATS_OPEN_SINGLE' : 'Billing.SEATS_OPEN_MANY', { open: pending }) : null;
  const takenText = max === null ? null
    : t(free === 0 ? 'Billing.SEATS_ALL' : 'Billing.SEATS_TAKEN', { used, max });
  const aside = [takenText, openText].filter(Boolean).join(', ');

  // One write at a time; the controls stay busy until the reloaded answer has replaced them.
  const act = async (write) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    onStart?.();
    const result = await write();
    try {
      await onChanged?.();
    } catch {
      // The page reports a failing reload itself.
    }
    setNotice(result);
    setPicking(false);
    inFlight.current = false;
    setBusy(false);
    setRefocus(true);
  };

  const takeBack = () => {
    const { kind, id } = question;
    setQuestion(null);
    void act(async () => {
      try {
        await (kind === 'member' ? api.removeMember(id) : api.withdrawInvitation(id));
        return null;
      } catch {
        return { severity: 'error', key: 'Billing.SEAT_ERR_TAKE' };
      }
    });
  };

  const give = (person, name) => void act(async () => {
    const invited = person.user_id === null || person.user_id === undefined;
    try {
      await (invited ? api.invite(person.email) : api.giveSeat(person.user_id));
      return { severity: 'success', key: invited ? 'Billing.SEAT_INVITED' : 'Billing.SEAT_GIVEN', values: { name } };
    } catch (error) {
      const status = errorStatus(error);
      const code = errorCode(error);
      // The core never says why somebody cannot take a seat, and neither does the page.
      if (status === 409 && code === 'cannot_take_seat') return { severity: 'error', key: 'Billing.SEAT_CANNOT', values: { name } };
      if (status === 409 && code === 'team_full') return { severity: 'error', key: 'Billing.SEAT_ERR_FULL' };
      if (status === 404 && code === 'not_project_member') return { severity: 'error', key: 'Billing.SEAT_ERR_NOT_MEMBER' };
      return { severity: 'error', key: 'Billing.SEAT_ERR_GIVE' };
    }
  });

  return (
    <PageSection title={t('Billing.SEATS_TITLE')} aside={aside} headingRef={headingRef}>
      {notice ? (
        <Box sx={NOTICE_SX}><BillingNotice severity={notice.severity}>{t(notice.key, notice.values)}</BillingNotice></Box>
      ) : null}
      <Box component="ul" sx={GRID_SX}>
        <Tile
          label={team.payer_name || t('Billing.SEATS_SELF')}
          mark={<Chip size="small" label={t('Billing.SEATS_PAYS')} />}
        />
        {personLabels(members, t).map(({ person, label, detail }) => (
          <Tile
            key={`member:${person.user_id}`}
            label={label}
            detail={detail}
            removeLabel={t('Billing.SEAT_TAKE_NAMED', { name: label })}
            disabled={busy}
            onRemove={() => setQuestion({ kind: 'member', id: person.user_id, name: label })}
          />
        ))}
        {personLabels(invitations, t).map(({ person, label }) => (
          <Tile
            key={`invitation:${person.id}`}
            label={label}
            mark={<SoftChip tone="info" icon={false} label={t('Billing.SEATS_INVITED')} />}
            removeLabel={t('Billing.SEAT_TAKE_NAMED', { name: label })}
            disabled={busy}
            onRemove={() => setQuestion({ kind: 'invitation', id: person.id, name: label })}
          />
        ))}
        {free === 0 ? null : (
          <Box component="li" sx={ITEM_SX}>
            {/* The name is exactly the action; the free seats are its description. */}
            <ButtonBase
              sx={FREE_SX}
              disabled={busy}
              aria-label={t('Billing.SEAT_GIVE')}
              aria-describedby={free === null ? undefined : freeId}
              onClick={() => {
                setNotice(null);
                setPicking(true);
              }}
            >
              <Avatar aria-hidden="true" sx={FREE_AVATAR_SX}><AddIcon /></Avatar>
              <Box component="span" sx={TEXT_SX}>
                <Typography variant="body2" component="span" display="block" sx={FREE_NAME_SX}>{t('Billing.SEAT_GIVE')}</Typography>
                {free === null ? null : (
                  <Typography id={freeId} variant="body2" component="span" display="block" color="text.secondary">
                    {t(free === 1 ? 'Billing.SEAT_FREE_SINGLE' : 'Billing.SEAT_FREE_MANY', { free })}
                  </Typography>
                )}
              </Box>
            </ButtonBase>
          </Box>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={NOTE_SX}>{t('Billing.SEATS_NOTE')}</Typography>
      {picking ? (
        <SeatPanel api={api} invitations={invitations} busy={busy} onPick={give} onClose={() => setPicking(false)} />
      ) : null}
      {question ? (
        <AccountConfirmDialog
          title={t('Billing.SEAT_TAKE_TITLE')}
          text={t(question.kind === 'member' ? 'Billing.SEAT_TAKE_BODY' : 'Billing.SEAT_TAKE_INVITE_BODY', { name: question.name })}
          confirmLabel={t('Billing.SEAT_TAKE_CONFIRM')}
          onCancel={() => setQuestion(null)}
          onConfirm={takeBack}
        />
      ) : null}
    </PageSection>
  );
}

export default PersonsSection;
