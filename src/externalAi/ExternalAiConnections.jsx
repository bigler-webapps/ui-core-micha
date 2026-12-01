import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import apiClient from '../auth/apiClient';

/** resolveProjectLabel(projectId) and resolveGroupLabel(projectId, groupId) use the host catalogue. */
export function ExternalAiConnections({ api = apiClient, resolveProjectLabel, resolveGroupLabel }) {
  const { t } = useTranslation();
  const [connections, setConnections] = useState(null);
  const [status, setStatus] = useState('loading');
  const [pending, setPending] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const successRef = useRef(null);
  useEffect(() => {
    let active = true;
    api.get('/api/mcp/connections/').then(({ data }) => {
      if (!Array.isArray(data?.connections)) throw new Error('Invalid response');
      if (active) { setConnections(data.connections); setStatus('idle'); }
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [api, loadAttempt]);
  useEffect(() => { if (status === 'revoked') successRef.current?.focus(); }, [status]);
  const revoke = async (id) => {
    setPending(id); setStatus('idle');
    try {
      const { data } = await api.post(`/api/mcp/connections/${encodeURIComponent(id)}/revoke/`);
      if (data?.revoked !== true) throw new Error('Revocation failed');
      setConnections((items) => items.filter((item) => item.id !== id)); setStatus('revoked');
    } catch { setStatus('error'); } finally { setPending(null); }
  };
  return <Box component="section" aria-labelledby="external-ai-connections" sx={{ mt: 3 }}>
    <Typography component="h2" variant="h6" id="external-ai-connections" gutterBottom>{t('ExternalAi.connections')}</Typography>
    {status === 'loading' && <CircularProgress size={24} aria-label={t('ExternalAi.loading')} />}
    {status === 'error' && <Alert severity="error" action={connections === null && <Button onClick={() => { setStatus('loading'); setLoadAttempt((value) => value + 1); }}>{t('ExternalAi.retry')}</Button>}>{t('ExternalAi.error')}</Alert>}
    {status === 'revoked' && <Alert severity="success" role="status" tabIndex={-1} ref={successRef}>{t('ExternalAi.revoked')}</Alert>}
    {connections?.length === 0 && <Typography>{t('ExternalAi.empty')}</Typography>}
    {connections?.map((connection) => <Stack key={connection.id} direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} sx={{ py: 2, borderBottom: 1, borderColor: 'divider', overflowWrap: 'anywhere' }}>
      <Box><Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap"><Typography variant="subtitle1">{connection.client_name}</Typography><Chip size="small" label={t('ExternalAi.connected')} /></Stack>
        <Typography>{resolveProjectLabel?.(connection.project_id) || String(connection.project_id)}</Typography>
        <Typography color="text.secondary">{connection.group_ids.map((id) => resolveGroupLabel?.(connection.project_id, id) || String(id)).join(', ')}</Typography>
      </Box>
      <Box sx={{ alignSelf: { xs: 'flex-end', sm: 'center' } }}><Button aria-label={t('ExternalAi.revokeFor', { client: connection.client_name, project: resolveProjectLabel?.(connection.project_id) || String(connection.project_id) })} disabled={pending !== null} onClick={() => revoke(connection.id)}>{t('ExternalAi.revoke')}</Button></Box>
    </Stack>)}
  </Box>;
}
