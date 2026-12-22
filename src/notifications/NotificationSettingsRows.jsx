import { Fragment, useId } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useTranslation } from 'react-i18next';

import { PUSH_LOCK, pairKey, useNotificationRows } from './useNotificationRows';

/**
 * @typedef {object} NotificationSettingsRow
 * @property {'switch'|'select'|'push'} type `switch`: one pair; `select`: one category
 *   (only in the app, also push, also e-mail, both); `push`: push on this device.
 * @property {string} [category] Required for `switch` and `select`.
 * @property {'email'|'push'} [channel] Required for `switch`.
 * @property {string} label Already translated by the app.
 * @property {string} [help] Already translated by the app.
 */

/**
 * @typedef {object} NotificationSettingsGroup
 * @property {string} [title] Heading of the box, already translated by the app.
 * @property {NotificationSettingsRow[]} rows
 */

const SELECT_OPTIONS = [
  { value: 'app', push: false, email: false, label: 'NotificationSettings.SELECT_APP' },
  { value: 'push', push: true, email: false, label: 'NotificationSettings.SELECT_PUSH' },
  { value: 'email', push: false, email: true, label: 'NotificationSettings.SELECT_EMAIL' },
  { value: 'both', push: true, email: true, label: 'NotificationSettings.SELECT_BOTH' },
];
const choiceFor = (on) => (on ? 'enabled' : 'disabled');

export const NOTIFICATION_ROWS_GROUP_SX = { p: 2 };
export const NOTIFICATION_ROWS_DIVIDER_SX = { my: 1 };

function SwitchLine({ inputId, label, help, checked, busy, unavailable, onToggle }) {
  const id = useId();
  const controlId = inputId ?? `${id}-control`;
  return (
    <Box aria-busy={busy} sx={{ alignItems: 'center', display: 'flex', gap: 2, justifyContent: 'space-between' }}>
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography component="label" htmlFor={controlId} id={`${id}-label`} sx={{ display: 'block' }} variant="body1">{label}</Typography>
        {help && <Typography color="text.secondary" id={`${id}-help`} variant="body2">{help}</Typography>}
      </Box>
      {/* aria-disabled instead of disabled: the control keeps the keyboard focus while saving. */}
      <Switch
        checked={checked}
        onChange={(event) => { if (!busy && !unavailable) onToggle(event.target.checked); }}
        slotProps={{ input: {
          id: controlId,
          'aria-labelledby': `${id}-label`,
          'aria-describedby': help ? `${id}-help` : undefined,
          'aria-disabled': busy || unavailable || undefined,
        } }}
        sx={{ flexShrink: 0, opacity: busy || unavailable ? 0.5 : 1 }}
      />
    </Box>
  );
}

function RowNote({ note }) {
  const { t } = useTranslation();
  return (
    <>
      <Typography color="text.secondary" role="status" variant="caption">
        {note?.saved ? t('NotificationSettings.SAVED') : ''}
      </Typography>
      {note?.severity && <Alert severity={note.severity}>{t(note.key)}</Alert>}
    </>
  );
}

function PushOffHint({ id, controlId, state }) {
  const { t } = useTranslation();
  const { push, busy, notes } = state;
  const turnOn = async () => {
    // The hint disappears once push is on; hand the focus to the row's control first.
    if (await push.enable(id)) document.getElementById(controlId)?.focus();
  };
  return (
    <>
      {push.known && !push.on && (
        <Alert
          severity="info"
          action={push.available ? (
            <Button aria-disabled={busy.has(PUSH_LOCK) || undefined} color="inherit" onClick={turnOn} size="small">
              {t('NotificationSettings.PUSH_TURN_ON')}
            </Button>
          ) : undefined}
        >
          {t('NotificationSettings.PUSH_OFF_HINT')}
        </Alert>
      )}
      <RowNote note={notes[id]} />
    </>
  );
}

function PushRow({ id, row, state }) {
  const { t } = useTranslation();
  const { push, preferences, busy, notes, savePreview } = state;
  const saving = busy.has(PUSH_LOCK);
  return (
    <>
      <SwitchLine
        label={row.label}
        help={row.help}
        checked={push.on}
        busy={saving}
        unavailable={!push.known || !push.available}
        onToggle={(checked) => (checked ? push.enable(id) : push.disable(id))}
      />
      {push.iosNeedsInstall && <Alert severity="info">{t('NotificationSettings.IOS_HINT')}</Alert>}
      {!push.supported && !push.iosNeedsInstall && <Alert severity="warning">{t('NotificationSettings.PUSH_NOT_SUPPORTED')}</Alert>}
      {push.blocked && push.supported && !push.iosNeedsInstall && <Alert severity="warning">{t('NotificationSettings.PUSH_BLOCKED')}</Alert>}
      {push.on && (
        <Box sx={{ pl: 2, pt: 1 }}>
          <SwitchLine
            label={t('NotificationSettings.PUSH_PREVIEW_LABEL')}
            help={t('NotificationSettings.PUSH_PREVIEW_HINT')}
            checked={preferences?.push_preview_opt_in !== false}
            busy={saving}
            onToggle={(checked) => savePreview(id, checked)}
          />
        </Box>
      )}
      <RowNote note={notes[id]} />
    </>
  );
}

function PairSwitchRow({ id, row, pair, state }) {
  const { push, busy, notes, saveChoices } = state;
  const hintId = `${id}-push`;
  const controlId = `${hintId}-row`;
  const isPush = pair.channel === 'push';
  // Stored as on, but nothing arrives here: the switch then turns push on for this device.
  const pushMissing = isPush && Boolean(pair.effective_enabled) && !push.on;
  return (
    <>
      <SwitchLine
        inputId={controlId}
        label={row.label}
        help={row.help}
        checked={Boolean(pair.effective_enabled) && !pushMissing}
        busy={busy.has(pairKey(pair.category, pair.channel)) || (pushMissing && busy.has(PUSH_LOCK))}
        unavailable={pushMissing && (!push.known || !push.available)}
        onToggle={(checked) => (pushMissing
          ? push.enable(hintId)
          : saveChoices(id, [{ row: pair, choice: choiceFor(checked) }]))}
      />
      <RowNote note={notes[id]} />
      {isPush && pair.effective_enabled && <PushOffHint id={hintId} controlId={controlId} state={state} />}
    </>
  );
}

function SelectRow({ id, row, pairs, state }) {
  const { t } = useTranslation();
  const controlId = useId();
  const { busy, notes, saveChoices } = state;
  const { push: pushPair, email: emailPair } = pairs;
  const push = Boolean(pushPair?.effective_enabled);
  const email = Boolean(emailPair?.effective_enabled);
  const options = SELECT_OPTIONS.filter((option) => (pushPair || !option.push) && (emailPair || !option.email));
  const value = options.find((option) => option.push === push && option.email === email).value;
  const present = [pushPair, emailPair].filter(Boolean);
  const saving = present.some((pair) => busy.has(pairKey(pair.category, pair.channel)));
  const select = (next) => {
    if (saving) return;
    const option = options.find((item) => item.value === next);
    saveChoices(id, present.map((pair) => ({ row: pair, choice: choiceFor(option[pair.channel]) })));
  };
  return (
    <>
      <Box sx={{ opacity: saving ? 0.5 : 1 }}>
        <TextField
          aria-busy={saving}
          fullWidth
          helperText={row.help}
          id={controlId}
          label={row.label}
          onChange={(event) => select(event.target.value)}
          select
          size="small"
          slotProps={{ select: { native: true }, htmlInput: { 'aria-disabled': saving || undefined } }}
          value={value}
        >
          {options.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
        </TextField>
      </Box>
      <RowNote note={notes[id]} />
      {push && <PushOffHint id={`${id}-push`} controlId={controlId} state={state} />}
    </>
  );
}

/** A row whose pairs the server does not offer is left out. */
function renderRow(row, id, state) {
  const find = (channel) => state.matrix?.find((item) => item.category === row.category && item.channel === channel);
  if (row.type === 'push') return <PushRow id={id} row={row} state={state} />;
  if (row.type === 'select') {
    const pairs = { push: find('push'), email: find('email') };
    return pairs.push || pairs.email ? <SelectRow id={id} row={row} pairs={pairs} state={state} /> : null;
  }
  const pair = find(row.channel);
  return pair ? <PairSwitchRow id={id} row={row} pair={pair} state={state} /> : null;
}

/** @param {{ groups: NotificationSettingsGroup[] }} props */
export function NotificationSettingsRows({ groups }) {
  const { t } = useTranslation();
  const baseId = useId();
  const state = useNotificationRows();
  const { matrix, matrixError, preferences, preferencesError } = state;

  if ((matrix === null && !matrixError) || (preferences === null && !preferencesError)) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress aria-label={t('NotificationBell.LOADING')} /></Box>;
  }

  const retry = (action) => <Button color="inherit" onClick={action}>{t('NotificationSettings.RETRY')}</Button>;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 520 }}>
      {preferencesError && <Alert severity="error" action={retry(state.loadPreferences)}>{t('NotificationSettings.LOAD_ERROR')}</Alert>}
      {matrixError && <Alert severity="error" action={retry(state.reloadMatrix)}>{t('NotificationSettings.MATRIX_LOAD_ERROR')}</Alert>}
      {groups.map((group, groupIndex) => {
        const rows = group.rows
          .map((row, rowIndex) => {
            const id = `${baseId}-${groupIndex}-${rowIndex}`;
            // Without preferences the push state is unknown.
            const content = row.type === 'push' && preferences === null ? null : renderRow(row, id, state);
            return content && { id, content };
          })
          .filter(Boolean);
        if (rows.length === 0) return null;
        return (
          <Paper key={groupIndex} sx={NOTIFICATION_ROWS_GROUP_SX} variant="outlined">
            {group.title && <Typography component="h2" sx={{ mb: 1 }} variant="subtitle1">{group.title}</Typography>}
            {rows.map(({ id, content }, index) => (
              <Fragment key={id}>
                {index > 0 && <Divider sx={NOTIFICATION_ROWS_DIVIDER_SX} />}
                <Box>{content}</Box>
              </Fragment>
            ))}
          </Paper>
        );
      })}
    </Box>
  );
}
