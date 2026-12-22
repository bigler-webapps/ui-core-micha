import React, { useId } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** The question before a step that takes something away. Render it only while it is asked. */
export function AccountConfirmDialog({ title, text, confirmLabel, destructive = true, onCancel, onConfirm }) {
  const { t } = useTranslation();
  const textId = useId();
  return (
    <Dialog open onClose={onCancel} maxWidth="xs" fullWidth aria-describedby={textId}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography id={textId} color="text.secondary">{text}</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>{t('MyAccount.CANCEL')}</Button>
        <Button variant="contained" color={destructive ? 'error' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
