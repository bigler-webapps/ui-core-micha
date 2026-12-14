import React, { useEffect, useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { hasProjectEndpoint } from './api';
import { TeamCheckout } from './TeamCheckout';

export const TEAM_BILLING_SEAT_SELECT_SX = { flex: 1, minWidth: 0 };

export function TeamBillingSection({ api, team, teamName, ceiling, seatCandidates, refresh, teamScope, teamPurchase, refreshError, redirect, allowedHosts, describePlan, sx }) {
  const { t } = useTranslation();
  const [seatSnapshot, setSeatSnapshot] = useState(null);
  const binding = JSON.stringify([team.app, team.team_uuid, team.package_id, team.revision, team.term_revision, team.available]);
  const seats = !refreshError && seatSnapshot?.binding === binding ? seatSnapshot.seats : null;
  const setSeats = (value) => setSeatSnapshot(value === null ? null : { binding, seats: value });
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const scoped = hasProjectEndpoint(api.listSeats) && hasProjectEndpoint(api.addSeat) && hasProjectEndpoint(api.removeSeat);
  const canList = hasProjectEndpoint(api.listSeats);
  const identified = team.revision != null && team.package_id != null;
  useEffect(() => {
    let live = true;
    setSeats(null); setError(null); setInput('');
    if (identified && canList && !refreshError) Promise.resolve().then(() => api.listSeats()).then((result) => {
      if (live && Array.isArray(result?.seats)) setSeats(result.seats);
    }).catch((cause) => { if (live && ![403, 404].includes(cause?.response?.status)) setError('Billing.ERROR_LOAD'); });
    return () => { live = false; };
  }, [api, identified, canList, team.app, team.team_uuid, team.revision, team.package_id, team.term_revision, team.available, refreshError, version]);
  const update = async (operation) => {
    setBusy(true); setError(null);
    try { await operation(); await refresh(); setVersion((value) => value + 1); }
    catch (cause) {
      if (cause?.response?.status === 403) setSeats(null);
      else setError(cause?.response?.status === 409 ? 'Billing.ERROR_SEAT_LIMIT' : cause?.response?.status === 400 ? 'Billing.ERROR_SEAT_USER' : 'Billing.ERROR_LOAD');
    } finally { setBusy(false); }
  };
  const occupied = new Set((seats || []).map((seat) => String(seat.user_id)));
  const candidates = Array.isArray(seatCandidates) ? seatCandidates.filter((candidate) => !occupied.has(String(candidate.id))) : null;
  const selected = candidates?.find((candidate) => String(candidate.id) === input);
  const full = Number.isSafeInteger(ceiling) && ceiling >= 0 && seats?.length >= ceiling;
  return <Stack sx={sx} spacing={2}>
    <Typography variant="h5">{t('Billing.HEADING')}</Typography>
    <Typography>{t('Billing.SOURCE_TEAM')}{teamName ? ` · ${teamName}` : team.team_uuid ? ` · ${team.team_uuid}` : ''}</Typography>
    {team.reason && <Alert severity="warning">{t(`Billing.TEAM_REASON_${team.reason}`, { defaultValue: t('Billing.TEAM_UNAVAILABLE') })}</Alert>}
    {identified && <>
      <Typography>{t('Billing.TEAM_PACKAGE_ID', { id: team.package_id })}</Typography>
      {team.team_remaining_chf != null && <Typography>{t('Billing.TEAM_REMAINING', { amount: team.team_remaining_chf })}</Typography>}
      {team.member_limit_tokens != null && <Typography>{t('Billing.MEMBER_LIMIT', { amount: team.member_limit_tokens })}</Typography>}
      {team.member_remaining_chf != null && <Typography>{t('Billing.MEMBER_REMAINING', { amount: team.member_remaining_chf })}</Typography>}
    </>}
    {seats && scoped && <Stack spacing={1}>
      <Typography>{Number.isSafeInteger(ceiling) && ceiling >= 0 ? t('Billing.OP_SEATS_USED', { n: seats.length, m: ceiling }) : t('Billing.TEAM_SEAT_COUNT', { count: seats.length })}</Typography>
      {seats.map((seat) => <Stack key={seat.user_id} direction="row" spacing={1} alignItems="center"><Typography>{String(seat.user_id)}</Typography><Button aria-label={`${t('Billing.SEAT_REMOVE')} ${String(seat.user_id)}`} disabled={busy} onClick={() => update(() => api.removeSeat({ userId: seat.user_id }))}>{t('Billing.SEAT_REMOVE')}</Button></Stack>)}
      {full ? <Typography>{t('Billing.ERROR_SEAT_LIMIT')}</Typography> : <Stack direction="row" spacing={1}>
        {candidates ? <TextField select size="small" label={t('Billing.SEAT_PICK')} value={input} onChange={(event) => setInput(event.target.value)} sx={TEAM_BILLING_SEAT_SELECT_SX}><MenuItem value="">{t('Billing.SEAT_PICK')}</MenuItem>{candidates.map((candidate) => <MenuItem key={candidate.id} value={String(candidate.id)}>{candidate.name || candidate.email || String(candidate.id)}</MenuItem>)}</TextField> : <TextField size="small" label={t('Billing.SEAT_USER')} value={input} onChange={(event) => setInput(event.target.value)} />}
        <Button disabled={busy || (candidates ? !selected : !input.trim())} onClick={() => update(() => api.addSeat(candidates ? { userId: selected.id } : input.includes('@') ? { email: input.trim() } : { userId: input.trim() }))}>{t('Billing.SEATS_ADD')}</Button>
      </Stack>}
    </Stack>}
    {(error || refreshError) && <Alert severity="error">{t(error || 'Billing.ERROR_LOAD')}</Alert>}
    <TeamCheckout api={api} team={team} teamScope={teamScope} purchase={teamPurchase} refreshError={refreshError} refresh={refresh} redirect={redirect} allowedHosts={allowedHosts} describePlan={describePlan} />
    <Button onClick={refresh}>{t('Billing.RETRY')}</Button>
  </Stack>;
}
