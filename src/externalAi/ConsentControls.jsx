import React, { useState } from 'react';
import { Box, Button, Checkbox, Chip, FormControlLabel, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { useTranslation } from 'react-i18next';

export const CONSENT_OBJECT_OPTION_SX = { display: 'flex', overflowWrap: 'anywhere' };

function ConsentScopePicker({ scope, selection, onChange }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const objects = scope.objects || [];
  const selected = Array.isArray(selection) ? selection : [];
  return <Box sx={{ mb: 3 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1}>
      <Typography variant="subtitle1">{scope.label}</Typography>
      <ToggleButtonGroup exclusive size="small" value={selection === 'all' ? 'all' : 'selection'} aria-label={scope.label} onChange={(_, value) => { if (value) onChange(value === 'all' ? 'all' : []); }}>
        <ToggleButton value="all">{t('ExternalAi.objectsAll')}</ToggleButton><ToggleButton value="selection">{t('ExternalAi.selection')}</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
    {selection !== 'all' && <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, mt: 1.5 }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <TextField size="small" fullWidth label={t('ExternalAi.objectsSearch')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Typography variant="caption" color="text.secondary">{t('ExternalAi.objectsSelected', { selected: selected.length, total: objects.length })}</Typography>
      </Stack>
      <Box sx={{ maxHeight: 216, overflowY: 'auto', px: 1.5 }}>{objects.filter((item) => item.label.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map((item) => <FormControlLabel key={item.id} sx={CONSENT_OBJECT_OPTION_SX} control={<Checkbox checked={selected.includes(item.id)} onChange={(e) => onChange(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))} />} label={item.label} />)}</Box>
    </Box>}
  </Box>;
}

const available = (group) => !group.members?.length || group.members.some((member) => member.available);

export function ConsentSections({ groups, scopes, selected, setSelected, groupSummary, projectId, objects, setObjects }) {
  const { t } = useTranslation();
  const sections = scopes.length ? [
    ...scopes.filter((scope) => groups.some((group) => group.object_scope === scope.id)).map((scope) => ({ scope, title: t('ExternalAi.fromScope', { label: scope.label }), groups: groups.filter((group) => group.object_scope === scope.id) })),
    { title: t('ExternalAi.projectWide'), groups: groups.filter((group) => !scopes.some((scope) => scope.id === group.object_scope)) },
  ].filter((section) => section.groups.length) : [{ title: '', groups }];
  return sections.map((section) => {
    const ids = section.groups.filter(available).map((group) => group.id);
    const all = ids.length > 0 && ids.every((id) => selected.includes(id));
    return <Box key={section.scope?.id || 'project'} sx={{ mb: 3 }}>
      {section.scope && <ConsentScopePicker scope={section.scope} selection={objects[section.scope.id]} onChange={(value) => setObjects((current) => ({ ...current, [section.scope.id]: value }))} />}
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
        {section.title && <Typography component="h2" variant="subtitle1">{section.title}</Typography>}
        <Button size="small" disabled={!ids.length} aria-label={`${all ? t('ExternalAi.objectsNone') : t('ExternalAi.objectsAll')}: ${section.title || t('ExternalAi.projectWide')}`} onClick={() => setSelected((current) => all ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])])}>{all ? t('ExternalAi.objectsNone') : t('ExternalAi.objectsAll')}</Button>
      </Stack>
      <Stack direction="row" flexWrap="wrap" gap={1}>{section.groups.map((group) => {
        const enabled = available(group);
        const checked = selected.includes(group.id);
        const reason = !enabled ? group.members?.find((member) => member.unavailable_reason)?.unavailable_reason || t('ExternalAi.memberUnavailable') : '';
        const summary = groupSummary?.(projectId, group.id);
        const detail = [reason, summary, group.members?.length > 1 ? group.members.map((member) => member.available === false ? `${member.label} (${t('ExternalAi.memberUnavailable')})` : member.label).join(', ') : ''].filter(Boolean).join(' · ');
        return <Tooltip key={group.id} title={detail} describeChild><span><Chip component="button" type="button" clickable disabled={!enabled} aria-pressed={checked} aria-description={detail || undefined} label={group.label} icon={checked ? <CheckIcon /> : undefined} color={checked ? 'primary' : 'default'} variant={checked ? 'filled' : 'outlined'} onClick={() => setSelected((current) => checked ? current.filter((id) => id !== group.id) : [...current, group.id])} /></span></Tooltip>;
      })}</Stack>
    </Box>;
  });
}
