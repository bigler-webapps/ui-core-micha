import React, { useId, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingNotice } from '../BillingCard';

/**
 * The one confirmation before a cancellation, with the date and the `consequences`. `onConfirm` rejects when the
 * core refuses; then the dialog stays.
 */
export function CancelDialog({ name, date, consequences = [], onConfirm, onClose }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setFailed(false);
    setBusy(true);
    try {
      await onConfirm();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Dialog open maxWidth="xs" fullWidth aria-labelledby={titleId} onClose={busy ? undefined : onClose}>
      <DialogTitle id={titleId}>{t('Billing.SUB_CANCEL_TITLE')}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography variant="body2">{t('Billing.SUB_CANCEL_BODY', { name, date })}</Typography>
          {consequences.map((line) => <Typography key={line} variant="body2" color="text.secondary">{line}</Typography>)}
          {failed ? <BillingNotice severity="error">{t('Billing.SUB_ERR_CANCEL')}</BillingNotice> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" disabled={busy} onClick={onClose}>{t('Billing.BACK')}</Button>
        <Button variant="contained" disabled={busy} onClick={confirm}>{t('Billing.SUB_CANCEL')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default CancelDialog;
