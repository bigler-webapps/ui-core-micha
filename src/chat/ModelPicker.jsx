import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Drawer, IconButton, List, ListItemButton, Popover, Stack, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '../utils/intlLocale';
import { entryModelName } from './modelName';

const LEVELS = ['top', 'best', 'balanced', 'fast'];
const EFFORTS = ['low', 'medium', 'high', 'max'];
const EFFORT_LABELS = { low: 'Low', medium: 'Medium', high: 'High', max: 'Max' };
const MANAGED_FAMILIES = {
  openai: { astra: 'Astra', sol: 'Sol', terra: 'Terra', luna: 'Luna' },
  claude: { fable: 'Fable', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' },
};
const PROVIDER_LABELS = { openai: 'OpenAI', claude: 'Claude' };
const PUBLIC_ROUTES = { claude: ['Claude-Abo', 'Anthropic API'], openai: ['OpenAI API'] };
const LEGACY_IDS = new Set(Object.entries(MANAGED_FAMILIES).flatMap(([provider, families]) =>
  Object.keys(families).map((family) => `${provider}:${family}`)));

export function publicFamilies(entries) {
  const opaqueCatalogue = entries.some((entry) => entry && (Object.hasOwn(entry, 'policy_revision') || Object.hasOwn(entry, 'route_label')));
  const counts = new Map();
  entries.forEach((entry) => counts.set(entry?.id, (counts.get(entry?.id) || 0) + 1));
  const seen = new Set();
  return entries.flatMap((entry) => {
    if (typeof entry?.provider !== 'string' || typeof entry.family !== 'string' || !Object.hasOwn(MANAGED_FAMILIES, entry.provider)) return [];
    const families = MANAGED_FAMILIES[entry.provider];
    if (!Object.hasOwn(families, entry.family) || !Array.isArray(entry.efforts)) return [];
    const label = families[entry.family];
    const opaque = Number.isInteger(entry?.policy_revision);
    const id = opaque ? entry.id : `${entry.provider}:${entry.family}`;
    if (opaqueCatalogue) {
      if (!opaque || typeof id !== 'string' || !id.trim() || counts.get(id) !== 1
        || LEGACY_IDS.has(id) || !PUBLIC_ROUTES[entry.provider].includes(entry.route_label)) return [];
    } else if (entry.id !== id || seen.has(id)) return [];
    const efforts = EFFORTS.filter((effort) => entry.efforts.includes(effort));
    if (!efforts.length) return [];
    seen.add(id);
    const estimate = Object.fromEntries(efforts.flatMap((effort) => {
      const value = entry.estimate?.[effort];
      return value && ['tokens', 'level'].includes(value.unit) && Number.isFinite(value.min) && Number.isFinite(value.max) ? [[effort, { unit: value.unit, min: value.min, max: value.max }]] : [];
    }));
    const released = efforts.includes(entry.default_effort) ? { default_effort: entry.default_effort } : {};
    return [{ id, provider: entry.provider, family: entry.family, label, efforts, estimate, ...released, ...(opaque ? { policy_revision: entry.policy_revision, route_label: entry.route_label } : {}) }];
  });
}
export const CHAT_MODEL_TRIGGER_SX = { minWidth: 0, px: 1, color: 'text.secondary', fontSize: 13, whiteSpace: 'nowrap', flexShrink: 0, maxWidth: { xs: 140, sm: 'none' }, '&:not(:disabled):hover': { color: 'primary.main', bgcolor: 'transparent' } };
// The trigger sits at the end of the composer's footer row. It shrinks and ends in an ellipsis; the settings button keeps its width.
export const CHAT_MODEL_TRIGGER_SHORT_SX = { ...CHAT_MODEL_TRIGGER_SX, maxWidth: '100%', flexShrink: 1 };
export const CHAT_MODEL_TRIGGER_LABEL_SX = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
export const CHAT_MODEL_TRIGGER_ARROW_SX = { flex: '0 0 auto', whiteSpace: 'pre' };
// In a narrow composer frame the effort text is clipped away visually and stays in the accessible name.
export const CHAT_MODEL_TRIGGER_EFFORT_SX = {
  '@container chat-composer (max-width: 520px)': {
    position: 'absolute', width: '1px', height: '1px', margin: '-1px', padding: 0, border: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', clipPath: 'inset(50%)', whiteSpace: 'nowrap',
  },
};
export const CHAT_MODEL_ENTRY_SX = { borderRadius: 1, alignItems: 'center' };
export const CHAT_MODEL_ENTRY_CONTENT_SX = { display: 'flex', alignItems: 'center', width: '100%', gap: 1 };
export const CHAT_MODEL_COST_SX = { ml: 'auto', textAlign: 'right', whiteSpace: 'nowrap', flexShrink: 0 };
export const CHAT_MODEL_EFFORT_SX = { flex: 1, minWidth: 0 };
export const CHAT_MODEL_CLOSE_SX = { ml: 'auto' };
export const CHAT_MODEL_PANEL_SX = { p: 2, width: 300, maxWidth: '100%', maxHeight: 'min(640px, 80vh)', overflowY: 'auto' };
export const CHAT_MODEL_PANEL_SHEET_SX = { ...CHAT_MODEL_PANEL_SX, width: '100%', maxHeight: '82vh' };

const supported = (entry, effort) => entry?.efforts?.includes(effort);
/** The effort a model starts with: its released `default_effort`, else `current` if it has it, else its first one. */
export const initialEffort = (entry, current) => {
  if (supported(entry, entry?.default_effort)) return entry.default_effort;
  return supported(entry, current) ? current : entry?.efforts?.[0];
};
const validSelection = (entries, selection) => {
  const entry = entries.find((item) => item.id === selection?.entry);
  return entry && supported(entry, selection?.effort) && (entry.policy_revision === undefined || entry.policy_revision === selection?.policy_revision) ? selection : null;
};
const fallback = (entries) => {
  const entry = entries.find((item) => item.default) || entries[0];
  return entry ? { entry: entry.id, effort: initialEffort(entry) } : null;
};
const sourceNamedLabel = (entry, label, duplicateLabels) => (
  duplicateLabels.has(label) && entry?.source_label ? `${label} · ${entry.source_label}` : label
);

const repeatedLabels = (entries, getLabel) => {
  const counts = new Map();
  entries.forEach((entry) => {
    const label = getLabel(entry);
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return new Set([...counts].filter(([, count]) => count > 1).map(([label]) => label));
};

function estimateText(entry, effort, t, language) {
  if (entry.billing === 'subscription') return t('Chat.subscriptionShort');
  const estimate = entry.estimate?.[effort];
  if (!estimate) return null;
  if (estimate.unit === 'tokens') {
    // One short value per row (UCM-CHAT-12 prototype "≈ 2–6k Token"): thousands are shown as "k" so the label never wraps.
    if (estimate.max >= 1000) {
      const thousands = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
      return t('Chat.estimateTokensShort', { lo: thousands.format(estimate.min / 1000), hi: `${thousands.format(estimate.max / 1000)}k` });
    }
    const format = new Intl.NumberFormat(language);
    return t('Chat.estimateTokensShort', { lo: format.format(estimate.min), hi: format.format(estimate.max) });
  }
  if (estimate.unit === 'level') {
    const level = Math.min(3, Math.max(1, Math.round(estimate.min)));
    return <Box component="span" aria-label={t(`Chat.costScale.${level}`)}>{'●'.repeat(level)}{'○'.repeat(3 - level)}</Box>;
  }
  return null;
}

export function ModelPicker({ entries: rawEntries = [], selection, onChange, disabled = false, open, onOpenChange, balance = null, managed = false }) {
  const { t, i18n } = useTranslation();
  const language = intlLocale(i18n?.language);
  const theme = useTheme();
  const viewportNarrow = useMediaQuery(theme.breakpoints.down('md'));
  // The bottom sheet only on a narrow viewport, whatever the chat container's width (UCM-CHAT-12).
  const narrow = viewportNarrow;
  const anchor = useRef(null);
  const choices = useRef(null);
  const [innerOpen, setInnerOpen] = useState(false);
  const isOpen = open ?? innerOpen;
  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = window.setTimeout(() => choices.current?.querySelector('[role="radio"][aria-checked="true"]')?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [isOpen]);
  const setOpen = (value) => { setInnerOpen(value); onOpenChange?.(value); };
  const entries = useMemo(() => managed ? publicFamilies(rawEntries) : rawEntries, [managed, rawEntries]);
  const activeSelection = useMemo(() => validSelection(entries, selection) || (!managed ? fallback(entries) : null), [entries, selection, managed]);
  const active = entries.find((entry) => entry.id === activeSelection?.entry);
  const effort = activeSelection?.effort;
  const duplicateNames = useMemo(() => repeatedLabels(entries, entryModelName), [entries]);
  const grouped = (managed ? Object.keys(PROVIDER_LABELS).map((provider) => [provider, entries.filter((entry) => entry.provider === provider)])
    : LEVELS.map((level) => [level, entries.filter((entry) => entry.level === level)])).filter(([, items]) => items.length);
  const unknown = managed ? [] : entries.filter((entry) => !LEVELS.includes(entry.level));
  const orderedEntries = [...grouped.flatMap(([, items]) => items), ...unknown];
  // The selected model keeps its effort; another one starts with its own default.
  const effortFor = (entry) => (entry.id === active?.id ? effort : initialEffort(entry, effort));
  const selectEntry = (entry) => onChange?.({ entry: entry.id, ...(entry.policy_revision !== undefined ? { policy_revision: entry.policy_revision } : {}), effort: effortFor(entry) });
  const entryRow = (entry, index) => {
    const estimate = estimateText(entry, effortFor(entry), t, language);
    const checked = entry.id === active?.id;
    return <ListItemButton key={entry.id} role="radio" aria-label={managed ? `${PROVIDER_LABELS[entry.provider]} ${entry.label}${entry.route_label ? ` · ${entry.route_label}` : ''}` : undefined} aria-checked={checked} tabIndex={checked || (!active && index === 0) ? 0 : -1} data-model-entry={entry.id} selected={checked} sx={managed && checked ? { ...CHAT_MODEL_ENTRY_SX, position: 'relative', '&::before': { content: '""', position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, bgcolor: 'primary.main' } } : CHAT_MODEL_ENTRY_SX} onClick={() => selectEntry(entry)}>
      <Box sx={CHAT_MODEL_ENTRY_CONTENT_SX}><Typography variant="body2" fontWeight={checked ? 600 : 400}>{managed ? `${entry.label}${entry.route_label ? ` · ${entry.route_label}` : ''}` : sourceNamedLabel(entry, entryModelName(entry), duplicateNames)}</Typography>{estimate ? <Typography variant="caption" color="text.secondary" sx={CHAT_MODEL_COST_SX}>{estimate}</Typography> : null}</Box>
    </ListItemButton>;
  };
  // Radio-group keyboard behaviour: arrows move the focus and the choice, only the checked row is a tab stop.
  const moveSelection = (event) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(event.key in keys)) return;
    if (!orderedEntries.length) return;
    const at = orderedEntries.findIndex((entry) => entry.id === active?.id);
    const nextIndex = at < 0 ? (keys[event.key] > 0 ? 0 : orderedEntries.length - 1) : (at + keys[event.key] + orderedEntries.length) % orderedEntries.length;
    const next = orderedEntries[nextIndex];
    if (!next) return;
    event.preventDefault();
    selectEntry(next);
    [...event.currentTarget.querySelectorAll('[data-model-entry]')].find((node) => node.dataset.modelEntry === next.id)?.focus();
  };
  const content = (
    <Box role="dialog" aria-labelledby="chat-model-picker-title" sx={narrow ? CHAT_MODEL_PANEL_SHEET_SX : CHAT_MODEL_PANEL_SX}>
      <Stack spacing={1.25}>
        <Stack direction="row" alignItems="center" gap={1}>
          <Typography id="chat-model-picker-title" variant="subtitle1" sx={{ fontWeight: 600 }}>{t('Chat.pickerTitle')}</Typography>
          <IconButton aria-label={t('Chat.close')} size="small" sx={CHAT_MODEL_CLOSE_SX} onClick={() => setOpen(false)}><CloseIcon fontSize="small" /></IconButton>
        </Stack>
        <Box ref={choices} role="radiogroup" aria-labelledby="chat-model-picker-title" onKeyDown={moveSelection}>
          {managed ? (grouped.length ? grouped.map(([provider, items]) => <Box key={provider} sx={{ my: 1 }}><Typography variant="subtitle2" sx={{ ml: 1, mb: 0.5, fontWeight: 600 }}>{PROVIDER_LABELS[provider]}</Typography><List dense disablePadding>{items.map((entry) => entryRow(entry, orderedEntries.indexOf(entry)))}</List></Box>) : <Typography variant="body2" color="text.secondary">{t('Chat.unavailable')}</Typography>) : <List dense disablePadding>{orderedEntries.map(entryRow)}</List>}
        </Box>
        {active ? <Box>
          <Typography variant="subtitle2" sx={{ mb: 0.75 }}>{t('Chat.effortLabel')}</Typography>
          <ToggleButtonGroup exclusive fullWidth size="small" value={effort || null} aria-label={t('Chat.effortLabel')} onChange={(_event, next) => { if (next) onChange?.({ entry: active.id, ...(active.policy_revision !== undefined ? { policy_revision: active.policy_revision } : {}), effort: next }); }}>
            {EFFORTS.filter((item) => active.efforts?.includes(item)).map((item) => <ToggleButton key={item} value={item} sx={CHAT_MODEL_EFFORT_SX}>{EFFORT_LABELS[item]}</ToggleButton>)}
          </ToggleButtonGroup>
        </Box> : null}
        {Number.isInteger(balance) && balance >= 0 ? <Typography variant="caption" color="text.secondary">{t('Chat.balanceLabel', { n: new Intl.NumberFormat(language).format(balance) })}</Typography> : null}
      </Stack>
    </Box>
  );
  const triggerName = active && (managed ? `${active.label}${active.route_label ? ` · ${active.route_label}` : ''}` : sourceNamedLabel(active, entryModelName(active), duplicateNames));
  const triggerEffort = active && t(`Chat.effort.${effort}`);
  // The button's text is split so a narrow composer can hide the effort; the accessible name stays one string.
  const trigger = <Button ref={anchor} size="small" color="inherit" sx={CHAT_MODEL_TRIGGER_SHORT_SX} title={t('Chat.pickerTitle')} aria-label={active ? `${triggerName} · ${triggerEffort} ▾` : undefined} disabled={disabled || (!managed && !entries.length)} onClick={() => setOpen(true)} aria-haspopup="dialog">
{active
    ? <>
      <Box component="span" sx={CHAT_MODEL_TRIGGER_LABEL_SX}>
        {triggerName}
        <Box component="span" sx={CHAT_MODEL_TRIGGER_EFFORT_SX}>{` · ${triggerEffort}`}</Box>
      </Box>
      <Box component="span" sx={CHAT_MODEL_TRIGGER_ARROW_SX}>{' ▾'}</Box>
    </>
    : <Box component="span" sx={CHAT_MODEL_TRIGGER_LABEL_SX}>{t('Chat.unavailable')}</Box>}</Button>;
  return <>{trigger}{narrow ? <Drawer anchor="bottom" open={isOpen} onClose={() => setOpen(false)}>{content}</Drawer> : <Popover open={isOpen} anchorEl={anchor.current} onClose={() => setOpen(false)} anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}>{content}</Popover>}</>;
}
export default ModelPicker;
