import React, { useState } from 'react';
import { Box, Button, Checkbox, Chip, FormControlLabel, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { useTranslation } from 'react-i18next';

export const CONSENT_OBJECT_OPTION_SX = { display: 'flex', overflowWrap: 'anywhere' };

export const GRANT_EFFECTS = ['read', 'propose'];

/** Canonical effect list (read before propose) from any server value; a missing value means read. */
export const normalizeEffects = (value) => Array.isArray(value) ? GRANT_EFFECTS.filter((effect) => value.includes(effect)) : ['read'];

function ConsentScopePicker({ scope, selection, onChange, disabled }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const objects = scope.objects || [];
  const selected = Array.isArray(selection) ? selection : [];
  return <Box sx={{ mb: 3 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1}>
      <Typography variant="subtitle1">{scope.label}</Typography>
      <ToggleButtonGroup exclusive size="small" disabled={disabled} value={selection === 'all' ? 'all' : 'selection'} aria-label={scope.label} onChange={(_, value) => { if (value) onChange(value === 'all' ? 'all' : []); }}>
        <ToggleButton value="all">{t('ExternalAi.objectsAll')}</ToggleButton><ToggleButton value="selection">{t('ExternalAi.selection')}</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
    {selection !== 'all' && <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, mt: 1.5 }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <TextField size="small" fullWidth disabled={disabled} label={t('ExternalAi.objectsSearch')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Typography variant="caption" color="text.secondary">{t('ExternalAi.objectsSelected', { selected: selected.length, total: objects.length })}</Typography>
      </Stack>
      <Box sx={{ maxHeight: 216, overflowY: 'auto', px: 1.5 }}>{objects.filter((item) => item.label.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map((item) => <FormControlLabel key={item.id} sx={CONSENT_OBJECT_OPTION_SX} control={<Checkbox disabled={disabled} checked={selected.includes(item.id)} onChange={(e) => onChange(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))} />} label={item.label} />)}</Box>
    </Box>}
  </Box>;
}

const available = (group) => group.editable !== false && (!group.members?.length || group.members.some((member) => member.available));

function AccessChips({ effects, setEffects, disabled }) {
  const { t } = useTranslation();
  return <Box sx={{ mb: 3 }}>
    <Typography component="h2" variant="subtitle1" sx={{ mb: 1 }}>{t('ExternalAi.access')}</Typography>
    <Stack direction="row" flexWrap="wrap" gap={1} role="group" aria-label={t('ExternalAi.access')}>{GRANT_EFFECTS.map((effect) => {
      const checked = effects.includes(effect);
      return <Chip key={effect} component="button" type="button" clickable disabled={disabled} aria-pressed={checked} label={t(effect === 'read' ? 'ExternalAi.accessRead' : 'ExternalAi.accessPropose')} icon={checked ? <CheckIcon /> : undefined} color={checked ? 'primary' : 'default'} variant={checked ? 'filled' : 'outlined'} onClick={() => setEffects(normalizeEffects(checked ? effects.filter((item) => item !== effect) : [...effects, effect]))} />;
    })}</Stack>
  </Box>;
}

/**
 * The grants body shared by the external AI consent page and the chat permissions dialog:
 * access chips (only when proposals are offered), object scope toggles and the functional rights.
 */
export function GrantsBody({ groups, scopes, selected, setSelected, effects, setEffects, offersProposals, groupSummary, projectId, objects, setObjects, disabled = false }) {
  const { t } = useTranslation();
  const sections = scopes.length ? [
    ...scopes.filter((scope) => groups.some((group) => group.object_scope === scope.id)).map((scope) => ({ scope, title: t('ExternalAi.fromScope', { label: scope.label }), groups: groups.filter((group) => group.object_scope === scope.id) })),
    { title: t('ExternalAi.projectWide'), groups: groups.filter((group) => !scopes.some((scope) => scope.id === group.object_scope)) },
  ].filter((section) => section.groups.length) : [{ title: '', groups }];
  return <>
    {offersProposals && <AccessChips effects={effects} setEffects={setEffects} disabled={disabled} />}
    {sections.map((section) => {
      const ids = section.groups.filter(available).map((group) => group.id);
      const all = ids.length > 0 && ids.every((id) => selected.includes(id));
      return <Box key={section.scope?.id || 'project'} sx={{ mb: 3 }}>
        {section.scope && <ConsentScopePicker scope={section.scope} selection={objects[section.scope.id]} disabled={disabled} onChange={(value) => setObjects((current) => ({ ...current, [section.scope.id]: value }))} />}
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
          {section.title && <Typography component="h2" variant="subtitle1">{section.title}</Typography>}
          <Button size="small" disabled={disabled || !ids.length} aria-label={`${all ? t('ExternalAi.objectsNone') : t('ExternalAi.objectsAll')}: ${section.title || t('ExternalAi.projectWide')}`} onClick={() => setSelected((current) => all ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])])}>{all ? t('ExternalAi.objectsNone') : t('ExternalAi.objectsAll')}</Button>
        </Stack>
        <Stack direction="row" flexWrap="wrap" gap={1}>{section.groups.map((group) => {
          const enabled = available(group);
          const checked = selected.includes(group.id);
          const members = group.members || [];
          const unavailableMembers = members.filter((member) => member.available === false);
          const memberList = members.length > 1;
          const membersReasoned = memberList && unavailableMembers.length > 0 && unavailableMembers.every((member) => member.unavailable_reason);
          const noMemberAvailable = members.length > 0 && !members.some((member) => member.available);
          const reason = enabled || membersReasoned ? '' : group.unavailable_reason || members.find((member) => member.unavailable_reason)?.unavailable_reason || (noMemberAvailable ? t('ExternalAi.memberUnavailable') : '');
          const summary = groupSummary?.(projectId, group.id);
          const detail = [reason, summary, memberList ?group.members.map((member) => member.available === false ? `${member.label} (${member.unavailable_reason || t('ExternalAi.memberUnavailable')})` : member.label).join(', ') : ''].filter(Boolean).join(' · ');
          const chipDisabled = disabled || !enabled;
          return <Tooltip key={group.id} title={detail} describeChild><span tabIndex={chipDisabled && detail ? 0 : undefined}><Chip component="button" type="button" clickable disabled={chipDisabled} aria-pressed={checked} aria-description={detail || undefined} label={group.label} icon={checked ? <CheckIcon /> : undefined} color={checked ? 'primary' : 'default'} variant={checked ? 'filled' : 'outlined'} onClick={() => setSelected((current) => checked ? current.filter((id) => id !== group.id) : [...current, group.id])} /></span></Tooltip>;
        })}</Stack>
      </Box>;
    })}
  </>;
}
