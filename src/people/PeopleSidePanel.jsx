import React, { useId } from 'react';
import { Box, Drawer, IconButton, Stack, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';

export const PEOPLE_PANEL_PAPER_SX = { width: { xs: '100%', sm: 440 }, maxWidth: '100%' };

/**
 * A panel at the side, full width on a phone: title, the content, and the buttons at the foot. Without `onClose` it
 * cannot be closed.
 */
export function PeopleSidePanel({ open, onClose, title, subtitle, actions, children }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{ paper: { sx: PEOPLE_PANEL_PAPER_SX, 'aria-labelledby': titleId, role: 'dialog' } }}
    >
      <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ p: 2, pb: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography id={titleId} variant="h6" component="h2">{title}</Typography>
          {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
        </Box>
        <IconButton aria-label={t('PeopleAdmin.CLOSE')} onClick={onClose} disabled={!onClose} edge="end">
          <CloseIcon />
        </IconButton>
      </Stack>
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2, pt: 1 }}>{children}</Box>
      {actions && (
        <Stack direction="row" spacing={1} sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>{actions}</Stack>
      )}
    </Drawer>
  );
}
