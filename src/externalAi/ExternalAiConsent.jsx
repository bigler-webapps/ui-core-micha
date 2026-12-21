import React, { useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import apiClient from '../auth/apiClient';
import { GrantsBody, normalizeEffects } from './ConsentControls';

export const EXTERNAL_AI_CONSENT_CARD_SX = { overflow: 'hidden' };
const endpoint = '/api/mcp/authorize/';
const reserved = new Set(['project_id', 'group_ids', 'approved', 'csrfmiddlewaretoken', 'object_selection', 'effects']);

/** The host retains the OAuth query through sign-in and supplies its CSRF token. */
export function ExternalAiConsent({ search = window.location.search, csrfToken, groupSummary, helpText, api = apiClient }) {
  const { t } = useTranslation();
  const [project, setProject] = useState(() => new URLSearchParams(search).get('project_id') || '');
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]);
  const [status, setStatus] = useState('loading');
  const [objects, setObjects] = useState({});
  const [effects, setEffects] = useState(['read']);
  const [attempt, setAttempt] = useState(0);
  const params = new URLSearchParams(search);
  const oauth = Array.from(params.entries()).filter(([key]) => !reserved.has(key));
  useEffect(() => {
    let active = true;
    setSelected([]); setStatus('loading');
    const query = new URLSearchParams(oauth);
    if (project) query.set('project_id', project);
    api.get(`${endpoint}?${query}`).then((response) => {
      if (!active) return;
      const value = response.data;
      if (!value?.client?.name || !Array.isArray(value.scope_choices)) throw new Error('Invalid response');
      setData(value); setEffects(normalizeEffects(value.selected_effects)); setObjects(Object.fromEntries((value.selected_scope?.object_scopes || []).map((item) => [item.id, Array.isArray(item.selection) ? item.selection : 'all']))); setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [api, search, project, attempt]);
  const scope = data?.selected_scope;
  const groups = (scope?.groups || []).filter((group) => !group.kind || group.kind === 'read');
  const valid = data?.scope_choices?.some((choice) => String(choice.id) === String(scope?.id));
  const scopes = scope?.object_scopes || [];
  const offersProposals = !!scope?.offers_proposals;
  const sentEffects = offersProposals ? normalizeEffects(effects) : ['read'];
  return <Box sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 5 }, width: '100%', maxWidth: 688, boxSizing: 'border-box', mx: 'auto' }}><Paper variant="outlined" sx={EXTERNAL_AI_CONSENT_CARD_SX}>
    <Box sx={{ px: { xs: 2, sm: 4 }, pt: { xs: 2.5, sm: 3.5 }, pb: 2.5 }}>
      <Typography component="h1" variant="h5" gutterBottom>{t('ExternalAi.consentTitle')}</Typography>
      {data && <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}><Avatar sx={{ bgcolor: 'primary.light', color: 'primary.contrastText', width: 32, height: 32 }}>{data.client.name[0].toLocaleUpperCase()}</Avatar><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{data.client.name}</Typography>{!offersProposals && <Chip size="small" label={t('ExternalAi.readOnly')} />}{!!scopes.length && <Chip size="small" label={t('ExternalAi.namesMasked')} />}</Stack>}
    </Box>
    {status === 'loading' && !data && <CircularProgress aria-label={t('ExternalAi.loading')} size={24} />}
    {status === 'error' && <Alert severity="error" action={<Button onClick={() => setAttempt((value) => value + 1)}>{t('ExternalAi.retry')}</Button>}>{t('ExternalAi.unavailable')}</Alert>}
    {data && <Box component="form" method="post" action={endpoint}>
      {oauth.map(([key, value], index) => <input key={`${key}-${index}`} type="hidden" name={key} value={value} />)}
      <input type="hidden" name="csrfmiddlewaretoken" value={csrfToken || ''} />
      <input type="hidden" name="project_id" value={scope?.id || ''} />
      {!!scope?.object_scopes?.length && <input type="hidden" name="object_selection" value={JSON.stringify(objects)} />}
      <Box sx={{ borderTop: 1, borderColor: 'divider', px: { xs: 2, sm: 4 }, pt: 3, pb: 1 }}>
      <FormControl fullWidth sx={{ mb: 2 }}><InputLabel id="external-ai-project">{t('ExternalAi.project')}</InputLabel>
        <Select labelId="external-ai-project" label={t('ExternalAi.project')} value={status === 'ready' ? (scope ? String(scope.id) : '') : project} onChange={(event) => { setSelected([]); setStatus('loading'); setProject(event.target.value); }}>
          {data.scope_choices.map((choice) => <MenuItem key={choice.id} value={String(choice.id)}>{choice.label}</MenuItem>)}
        </Select>
      </FormControl>
      {status === 'loading' && <CircularProgress aria-label={t('ExternalAi.loading')} size={24} />}
      {status === 'ready' && <GrantsBody groups={groups} scopes={scopes} selected={selected} setSelected={setSelected} effects={effects} setEffects={setEffects} offersProposals={offersProposals} groupSummary={groupSummary} projectId={scope?.id} objects={objects} setObjects={setObjects} />}
      {helpText && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{helpText}</Typography>}
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="flex-end" sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.subtle' }}>
        {selected.map((id) => <input key={id} type="hidden" name="group_ids" value={id} />)}
        {sentEffects.map((effect) => <input key={effect} type="hidden" name="effects" value={effect} />)}
        <Button type="submit" name="approved" value="false">{t('ExternalAi.deny')}</Button>
        <Button type="submit" name="approved" value="true" variant="contained" disabled={status !== 'ready' || !csrfToken || !valid || !selected.length || !sentEffects.length}>{t('ExternalAi.approve')}</Button>
      </Stack>
    </Box>}
  </Paper></Box>;
}
