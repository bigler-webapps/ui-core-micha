import React, { useContext, useRef, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, List, ListItemButton, ListItemText, Paper, Stack,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useTranslation } from 'react-i18next';
import { approveRecoveryRequest, fetchRecoveryRequests, fetchUsersList, rejectRecoveryRequest } from '../auth/authApi';
import { AuthContext } from '../auth/AuthContext';
import { resolveErrorText } from '../utils/resolveErrorText';
import { peopleRights, personLabel } from './peopleModel';
import { PeopleSidePanel } from './PeopleSidePanel';
import { adminColumnsSx } from './SignInRules';
import { SupportHelpers } from './SupportHelpers';
import { useAdminData } from './useAdminData';

const rows = (data) => Array.isArray(data) ? data : data?.results ?? [];
const fetchAll = () => fetchRecoveryRequests('');
const date = (value, locale, details = false) => value ? new Date(value).toLocaleString(locale, {
  day: '2-digit', month: '2-digit', year: 'numeric', ...(details ? { hour: '2-digit', minute: '2-digit' } : {}),
}) : '';

export function useSupportRequests(enabled) {
  return useAdminData(fetchAll, enabled);
}

export const openSupportCount = (data) => rows(data).filter((request) => request.status === 'pending').length;

/** The requests on their own, for an app to place. The rights are the signed-in user's unless a prop says otherwise. */
export function SupportRequests({ canManageHelpers, canViewPeople, ...props }) {
  const rights = peopleRights(useContext(AuthContext)?.user);
  const requests = useSupportRequests(true);
  return <SupportRequestsContent {...props} requests={requests}
    canManageHelpers={canManageHelpers ?? rights.canManageHelpers} canViewPeople={canViewPeople ?? rights.canViewUsers} />;
}

export function SupportRequestsContent({ requests, canManageHelpers = false, canViewPeople = false, initialRequestId }) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState('pending');
  const [selected, setSelected] = useState(initialRequestId ?? null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const locked = useRef(false);
  const people = useAdminData(fetchUsersList, canViewPeople || canManageHelpers);
  const label = (entry) => {
    const person = rows(people.data).find((candidate) => String(candidate.id) === String(entry.user));
    return (person && personLabel(person)) || entry.user_email || String(entry.user);
  };
  const all = rows(requests.data);
  const visible = all.filter((entry) => (entry.status === 'pending') === (filter === 'pending'));
  const request = all.find((entry) => String(entry.id) === String(selected));

  const decide = async (approved) => {
    if (locked.current || !request || request.status !== 'pending') return;
    locked.current = true;
    setBusy(true);
    setNotice(null);
    let settled = false;
    try {
      const pending = rows(await fetchRecoveryRequests('pending'));
      if (!pending.some((entry) => entry.id === request.id)) {
        settled = true;
      } else {
        await (approved ? approveRecoveryRequest(request.id) : rejectRecoveryRequest(request.id));
      }
      setNotice({ severity: settled ? 'warning' : 'success', text: t(settled ? 'Rules.SETTLED_MEANWHILE' : approved ? 'Rules.LINK_SENT' : 'Rules.REFUSED') });
      setSelected(null);
      requests.reload();
    } catch (error) {
      const status = error?.response?.status ?? error?.status;
      if (status === 409) {
        setNotice({ severity: 'warning', text: t('Rules.SETTLED_MEANWHILE') });
        setSelected(null);
        requests.reload();
      } else {
        setNotice({ severity: 'error', text: resolveErrorText(i18n, error, 'Rules.REQUEST_FAILED') });
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  return <Box sx={adminColumnsSx}>
    <Stack component="section" spacing={1}>
      <Stack direction="row" flexWrap="wrap" gap={1} justifyContent="space-between" alignItems="center">
        <Typography component="h2" variant="h6">{t('Rules.SUPPORT_HEADING')}</Typography>
        <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, value) => { if (value) setFilter(value); }} aria-label={t('Rules.SUPPORT_HEADING')}>
          <ToggleButton value="pending">{t('Support.RECOVERY_FILTER_PENDING')}</ToggleButton>
          <ToggleButton value="settled">{t('Rules.SETTLED')}</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {notice && !request && <Alert severity={notice.severity}>{notice.text}</Alert>}
      {requests.loading ? <CircularProgress size={28} aria-label={t('PeopleAdmin.LOADING')} /> : requests.error ? (
        <Alert severity="error" action={<Button onClick={requests.reload}>{t('PeopleAdmin.RETRY')}</Button>}>{t('Rules.REQUESTS_FAILED')}</Alert>
      ) : <Paper variant="outlined">
        {visible.length ? <List disablePadding>
          {visible.map((entry, index) => <ListItemButton key={entry.id} divider={index < visible.length - 1}
            onClick={() => { setSelected(entry.id); setNotice(null); }}>
            <ListItemText sx={{ overflowWrap: 'anywhere' }} primary={label(entry)}
              secondary={[date(entry.created_at, i18n.language), entry.status === 'pending' ? entry.message : t('Support.RECOVERY_STATUS_' + entry.status, entry.status)].filter(Boolean).join(' · ')} />
            <ChevronRightIcon fontSize="small" />
          </ListItemButton>)}
        </List> : <Typography sx={{ p: 2 }}>{t(filter === 'pending' ? 'Rules.NO_OPEN' : 'Rules.NO_SETTLED')}</Typography>}
      </Paper>}
    </Stack>
    {canManageHelpers && <SupportHelpers source={people} />}
    <PeopleSidePanel open={Boolean(request)} title={request ? label(request) : ''} subtitle={request && label(request) !== request.user_email ? request.user_email : undefined}
      onClose={busy ? undefined : () => { setSelected(null); setNotice(null); }}
      actions={request?.status === 'pending' && <>
        <Button variant="contained" onClick={() => decide(true)} disabled={busy}>{t('Rules.ACCEPT')}</Button>
        <Button color="error" onClick={() => decide(false)} disabled={busy}>{t('Rules.REFUSE')}</Button>
      </>}>
      {request && <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
        <Box><Typography variant="caption">{t('Support.RECOVERY_REVIEW_CREATED')}</Typography>
          <Typography>{date(request.created_at, i18n.language, true)}</Typography></Box>
        <Box><Typography variant="caption">{t('Rules.MESSAGE')}</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{request.message || t('Support.RECOVERY_NO_MESSAGE')}</Typography></Box>
        {request.status === 'pending' ? <Alert severity="warning">{t('Rules.RECOVERY_WARNING', { name: label(request) })}</Alert>
          : <Typography>{t('Support.RECOVERY_STATUS_' + request.status, request.status)}</Typography>}
        {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
        {busy && <CircularProgress size={24} aria-label={t('Rules.SAVING')} />}
      </Stack>}
    </PeopleSidePanel>
  </Box>;
}

