import React, { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { errorCode, errorStatus } from './errors';
import { focusIfLost } from './focus';

const MAX_LENGTH = 80;
const HEADING_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 };
const TITLE_SX = { minWidth: 0, overflowWrap: 'anywhere' };
const FORM_SX = { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1, mt: 1.5 };
const FIELD_SX = { flex: '1 1 260px', minWidth: 0 };

/**
 * The team page heading with the payer's rename in place. `ownName` is the name the payer gave (or null) and
 * `undefined` for a core without team names, which then gets no control. `onRename(name, onFailure)` resolves
 * to true once the saved name is loaded.
 */
export function TeamNameHeading({ name, ownName, busy = false, onRename }) {
  const { t } = useTranslation();
  const fieldId = useId();
  const [draft, setDraft] = useState(null);
  const [invalid, setInvalid] = useState(false);
  const [refocus, setRefocus] = useState(null);
  const headingRef = useRef(null);
  const openRef = useRef(null);
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const editing = draft !== null;

  useEffect(() => {
    if (!refocus) return;
    if (refocus === 'input') focusIfLost(inputRef.current, formRef.current);
    else if (refocus === 'saved') focusIfLost(headingRef.current, formRef.current);
    else openRef.current?.focus();
    // A saved name closes the form only now, while its controls can still tell where the focus was.
    if (refocus === 'saved') setDraft(null);
    setRefocus(null);
  }, [refocus]);

  const close = () => {
    setDraft(null);
    setInvalid(false);
    setRefocus('opener');
  };

  const save = async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = draft.trim();
    // Counted in characters, like the core does.
    if (Array.from(next).length > MAX_LENGTH) {
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    setInvalid(false);
    const saved = await onRename(next, (failure) => {
      if (errorStatus(failure) !== 400 || errorCode(failure) !== 'invalid_name') return false;
      setInvalid(true);
      return true;
    });
    setRefocus(saved ? 'saved' : 'input');
  };

  return (
    <Box>
      <Box sx={HEADING_SX}>
        <Typography ref={headingRef} tabIndex={-1} variant="h5" component="h1" sx={TITLE_SX}>{name}</Typography>
        {ownName !== undefined && !editing ? (
          <Button ref={openRef} size="small" variant="outlined" onClick={() => setDraft(ownName ?? '')}>{t('Billing.TEAM_RENAME')}</Button>
        ) : null}
      </Box>
      {editing ? (
        <Box ref={formRef} component="form" noValidate onSubmit={save} sx={FORM_SX}>
          <Box sx={FIELD_SX}>
            <TextField
              id={fieldId}
              inputRef={inputRef}
              autoFocus
              size="small"
              fullWidth
              autoComplete="off"
              label={t('Billing.TEAM_NAME')}
              value={draft}
              error={invalid}
              helperText={invalid ? t('Billing.TEAM_INVALID_NAME') : undefined}
              // Read-only rather than disabled, so that the focus stays; a success closes the form and drops the draft.
              slotProps={{ htmlInput: { readOnly: busy }, formHelperText: { role: 'alert' } }}
              onChange={(event) => {
                setDraft(event.target.value);
                setInvalid(false);
              }}
            />
          </Box>
          <Button type="submit" variant="contained" disabled={busy}>{t('Billing.TEAM_NAME_SAVE')}</Button>
          <Button type="button" variant="outlined" disabled={busy} onClick={close}>{t('Billing.TEAM_NAME_CANCEL')}</Button>
        </Box>
      ) : null}
    </Box>
  );
}

export default TeamNameHeading;
