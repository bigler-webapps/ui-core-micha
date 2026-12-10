import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, CircularProgress, FormControl, FormControlLabel, InputLabel, MenuItem, Paper, Select, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import apiClient from '../auth/apiClient';
import { ObjectScopeChip, ObjectScopePicker, scopeSelections } from '../chat/ObjectScopePicker';

const endpoint = '/api/mcp/authorize/';
const reserved = new Set(['project_id', 'group_ids', 'approved', 'csrfmiddlewaretoken', 'object_selection']);

/** The host retains the OAuth query through sign-in and supplies its CSRF token. */
export function ExternalAiConsent({ search = window.location.search, csrfToken, groupSummary, helpText, api = apiClient }) {
  const { t } = useTranslation();
  const [project, setProject] = useState(() => new URLSearchParams(search).get('project_id') || '');
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]);
  const [status, setStatus] = useState('loading');
  const [objects, setObjects] = useState({});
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
      setData(value); setObjects(scopeSelections(value.selected_scope?.object_scopes)); setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [api, search, project, attempt]);
  const scope = data?.selected_scope;
  const groups = (scope?.groups || []).filter((group) => group.kind === 'read');
  const valid = data?.scope_choices?.some((choice) => String(choice.id) === String(scope?.id));
  return <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 520, mx: 'auto' }}><Paper>
    <Typography component="h1" variant="h5" gutterBottom>{t('ExternalAi.consentTitle')}</Typography>
    {status === 'loading' && !data && <CircularProgress aria-label={t('ExternalAi.loading')} size={24} />}
    {status === 'error' && <Alert severity="error" action={<Button onClick={() => setAttempt((value) => value + 1)}>{t('ExternalAi.retry')}</Button>}>{t('ExternalAi.unavailable')}</Alert>}
    {data && <Box component="form" method="post" action={endpoint}>
      {oauth.map(([key, value], index) => <input key={`${key}-${index}`} type="hidden" name={key} value={value} />)}
      <input type="hidden" name="csrfmiddlewaretoken" value={csrfToken || ''} />
      <input type="hidden" name="project_id" value={scope?.id || ''} />
      {!!scope?.object_scopes?.length && <input type="hidden" name="object_selection" value={JSON.stringify(objects)} />}
      <Typography component="div" sx={{ mb: 2, overflowWrap: 'anywhere' }}>{data.client.name}{!!scope?.object_scopes?.length && <Chip size="small" label={t('ExternalAi.namesMasked')} />}</Typography>
      <FormControl fullWidth sx={{ mb: 2 }}><InputLabel id="external-ai-project">{t('ExternalAi.project')}</InputLabel>
        <Select labelId="external-ai-project" label={t('ExternalAi.project')} value={status === 'ready' ? (scope ? String(scope.id) : '') : project} onChange={(event) => { setSelected([]); setStatus('loading'); setProject(event.target.value); }}>
          {data.scope_choices.map((choice) => <MenuItem key={choice.id} value={String(choice.id)}>{choice.label}</MenuItem>)}
        </Select>
      </FormControl>
      {status === 'loading' && <CircularProgress aria-label={t('ExternalAi.loading')} size={24} />}
      <Typography component="h2" variant="subtitle1">{t('ExternalAi.requestedAccess')}</Typography>
      <Stack spacing={1} sx={{ mt: 1 }}>
        {status === 'ready' && (scope?.object_scopes || []).map((item) => <ObjectScopePicker key={item.id} scope={item} selection={objects[item.id]} prefix="ExternalAi" onChange={(selection) => setObjects((current) => ({ ...current, [item.id]: selection }))} />)}
        {status === 'ready' && groups.map((group) => <Box key={group.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1, overflowWrap: 'anywhere' }}>
          <FormControlLabel control={<Checkbox name="group_ids" value={group.id} checked={selected.includes(group.id)} onChange={(event) => setSelected((items) => event.target.checked ? [...items, group.id] : items.filter((id) => id !== group.id))} />} label={group.label} />
          {group.object_scope && <ObjectScopeChip scope={(scope.object_scopes || []).find ( (item) => item.id === group.object_scope)} selection={objects[group.object_scope]} prefix="ExternalAi" />}
          {groupSummary?.(scope.id, group.id) && <Typography variant="body2" color="text.secondary">{groupSummary(scope.id, group.id)}</Typography>}
          {(group.members || []).map((member) => <Typography key={member.id} variant="body2" color="text.secondary">{member.label}{!member.available ? ` · ${t('ExternalAi.memberUnavailable')}` : ''}</Typography>)}
        </Box>)}
      </Stack>
      {helpText && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{helpText}</Typography>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="flex-end" sx={{ mt: 2 }}>
        <Button type="submit" name="approved" value="false">{t('ExternalAi.deny')}</Button>
        <Button type="submit" name="approved" value="true" variant="contained" disabled={status !== 'ready' || !csrfToken || !valid || !selected.length}>{t('ExternalAi.approve')}</Button>
      </Stack>
    </Box>}
  </Paper></Box>;
}
