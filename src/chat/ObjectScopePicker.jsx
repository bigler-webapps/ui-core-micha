import React, { useState } from 'react';
import { Box, Button, Checkbox, Chip, Collapse, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

export const OBJECT_SCOPE_OPTION_SX = { display: 'flex', overflowWrap: 'anywhere' };

export const scopeSelections = (scopes = []) => Object.fromEntries(scopes.map((scope) => [scope.id, scope.selection === 'all' ? 'all' : Array.isArray(scope.selection) ? scope.selection : []]));

export function ObjectScopeChip({ scope, selection, prefix = 'Chat' }) {
  const { t } = useTranslation();
  if (!scope) return null;
  const label = selection === 'all' ? t(`${prefix}.objectsAllLabel`, { label: scope.label }) : t(`${prefix}.objectsCountLabel`, { count: Array.isArray(selection) ? selection.length : 0, label: scope.label });
  return <Chip size="small" color="primary" variant="outlined" label={label} />;
}

export function ObjectScopePicker({ scope, selection, onChange, disabled = false, prefix = 'Chat' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const objects = scope.objects || [];
  const selected = selection === 'all' ? objects.map((object) => object.id) : (Array.isArray(selection) ? selection : []);
  const summary = selection === 'all' ? t(`${prefix}.objectsAllLabel`, { label: scope.label }) : t(`${prefix}.objectsSelected`, { selected: selected.length, total: objects.length });
  return <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, mb: 1, minWidth: 0 }}>
    <Stack direction="row" alignItems="center" sx={{ p: 1, gap: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}><Typography variant="body2">{scope.label}</Typography><Typography variant="caption" color="text.secondary">{summary}</Typography></Box>
      <Button size="small" aria-label={`${t(`${prefix}.objectsChoose`)}: ${scope.label}`} aria-expanded={open} onClick={() => setOpen(!open)}>{t(`${prefix}.objectsChoose`)}</Button>
    </Stack>
    <Collapse in={open} unmountOnExit><Box sx={{ px: 1.5, pb: 1 }}>
      <TextField fullWidth size="small" slotProps={{ htmlInput: { 'aria-label': `${t(`${prefix}.objectsSearch`)}: ${scope.label}` } }} label={t(`${prefix}.objectsSearch`)} value={search} onChange={(event) => setSearch(event.target.value)} />
      <Stack direction="row"><Button disabled={disabled} onClick={() => onChange('all')}>{t(`${prefix}.objectsAll`)}</Button><Button disabled={disabled} onClick={() => onChange([])}>{t(`${prefix}.objectsNone`)}</Button></Stack>
      <Box sx={{ maxHeight: 220, overflowY: 'auto' }}>{objects.filter((object) => object.label.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map((object) => <FormControlLabel key={object.id} sx={OBJECT_SCOPE_OPTION_SX} control={<Checkbox disabled={disabled} checked={selected.includes(object.id)} onChange={(event) => onChange(event.target.checked ? [...selected, object.id] : selected.filter((id) => id !== object.id))} />} label={object.label} />)}</Box>
    </Box></Collapse>
  </Box>;
}
