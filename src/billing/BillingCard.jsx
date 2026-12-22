import React from 'react';
import { Alert, Box, Card, Typography } from '@mui/material';

const HEADER_SX = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, px: { xs: 2, sm: 2.5 }, py: 2 };
const BODY_SX = { borderTop: 1, borderColor: 'divider', px: { xs: 2, sm: 2.5 }, py: 2 };
const LINE_SX = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1.5,
  py: 1.25,
  borderTop: 1,
  borderColor: 'divider',
  fontVariantNumeric: 'tabular-nums',
  '&:first-of-type': { borderTop: 0, pt: 0 },
  '&:last-of-type': { pb: 0 },
};
const LABEL_SX = { flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' };

/** A titled section: header row with title, optional status and actions, then the body. */
export function BillingCard({ title, status, actions, children, label, sx }) {
  const plainStatus = typeof status === 'string' || typeof status === 'number';
  return (
    <Box sx={sx}>
      <Card variant="outlined" component="section" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
        <Box sx={HEADER_SX}>
          <Typography variant="h6" component="h2">{title}</Typography>
          {plainStatus ? <Typography variant="body2" color="text.secondary" component="span">{status}</Typography> : status}
          <Box sx={{ flex: '1 1 auto' }} />
          {actions}
        </Box>
        {children ? <Box sx={BODY_SX}>{children}</Box> : null}
      </Card>
    </Box>
  );
}

/** A label/value row. `children` follow the value; `muted` renders the row as secondary text. */
export function BillingLine({ label, value, muted = false, children }) {
  const color = muted ? 'text.secondary' : 'text.primary';
  return (
    <Box sx={LINE_SX}>
      {label !== undefined && label !== null ? (
        <Typography variant="body2" component="div" color={color} sx={LABEL_SX}>{label}</Typography>
      ) : null}
      {value !== undefined && value !== null ? (
        <Typography variant="body2" component="span" color={color} sx={{ fontWeight: muted ? 400 : 600, overflowWrap: 'anywhere' }}>{value}</Typography>
      ) : null}
      {children}
    </Box>
  );
}

export function BillingNotice({ severity = 'info', children, action, onClose }) {
  return (
    <Alert severity={severity} role={severity === 'error' ? 'alert' : 'status'} action={action} onClose={onClose}>
      {children}
    </Alert>
  );
}

export default BillingCard;
