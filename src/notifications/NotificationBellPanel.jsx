import { useEffect, useId } from 'react';

import CloseIcon from '@mui/icons-material/Close';
import SettingsIcon from '@mui/icons-material/Settings';
import { Box, IconButton, List, ListItem, ListItemButton, Popover, Tooltip, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { entryDateLine } from './feedEntryDates';
import { FeedFooter, MarkReadButton } from './NotificationFeedControls';

const SCREEN_READER_ONLY_SX = {
  clip: 'rect(0 0 0 0)', height: '1px', margin: '-1px', overflow: 'hidden', position: 'absolute', whiteSpace: 'nowrap', width: '1px',
};

function Entry({ entry, onSelect }) {
  const { t, i18n } = useTranslation();
  const unread = !entry.seen && !entry.dismissed;
  const context = entry.context ?? entry.content?.context;
  const dateLine = entryDateLine(entry, { t, locale: i18n?.resolvedLanguage || i18n?.language });
  return (
    <ListItem disablePadding>
      <ListItemButton onClick={() => onSelect(entry)} sx={{ alignItems: 'flex-start', gap: 1 }}>
        <Box aria-hidden="true" sx={{ bgcolor: unread ? 'primary.main' : 'transparent', borderRadius: '50%', flexShrink: 0, height: 8, mt: 0.75, width: 8 }} />
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          {unread && <Box component="span" sx={SCREEN_READER_ONLY_SX}>{t('NotificationBell.ENTRY_UNREAD')} </Box>}
          <Typography component="span" sx={{ display: 'block', fontWeight: unread ? 'bold' : 'normal' }} variant="body2">
            {t(entry.content?.title_key, entry.content?.params || {})}
          </Typography>
          {context && <Typography color="text.secondary" component="span" sx={{ display: 'block' }} variant="body2">{context}</Typography>}
          {dateLine && <Typography color="text.secondary" component="span" sx={{ display: 'block' }} variant="caption">{dateLine}</Typography>}
        </Box>
      </ListItemButton>
    </ListItem>
  );
}

function Group({ title, entries, onSelect }) {
  const headingId = useId();
  if (entries.length === 0) return null;
  return (
    <>
      <Typography component="h3" id={headingId} sx={{ px: 2, pt: 1 }} variant="subtitle2">{title}</Typography>
      <List aria-labelledby={headingId} dense disablePadding>
        {entries.map((entry) => <Entry key={entry.id ?? entry.notification_id} entry={entry} onSelect={onSelect} />)}
      </List>
    </>
  );
}

export function NotificationBellPanel({ anchorEl, feed, grouped, onClose, onOpenSettings, onSelect }) {
  const { t } = useTranslation();
  const titleId = useId();
  const open = Boolean(anchorEl);
  const { notifications, markError, feedError, refresh } = feed;

  // A live-pushed entry has no category yet; reload the complete rows to group it.
  const uncategorized = grouped
    ? notifications.filter((entry) => entry.category === undefined).map((entry) => entry.id ?? entry.notification_id).join(',')
    : '';
  useEffect(() => {
    if (open && uncategorized) Promise.resolve(refresh?.()).catch(() => {});
  }, [open, uncategorized]);

  const todo = grouped ? notifications.filter((entry) => entry.category === 'todo') : [];
  const other = grouped ? notifications.filter((entry) => entry.category !== 'todo') : notifications;
  const iconButton = (label, onClick, icon) => (
    <Tooltip title={label}>
      <IconButton aria-label={label} onClick={onClick}>{icon}</IconButton>
    </Tooltip>
  );

  return (
    <Popover
      anchorEl={anchorEl}
      anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      onClose={onClose}
      open={open}
      slotProps={{ paper: { role: 'dialog', 'aria-labelledby': titleId } }}
      transformOrigin={{ horizontal: 'right', vertical: 'top' }}
    >
      <Box sx={{ width: 320, maxWidth: 'calc(100vw - 32px)' }}>
        <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5, px: 2, py: 1 }}>
          <Typography component="h2" id={titleId} sx={{ flexGrow: 1 }} variant="subtitle1">{t('NotificationBell.TITLE')}</Typography>
          {onOpenSettings && iconButton(t('NotificationBell.SETTINGS'), () => { onClose(); onOpenSettings(); }, <SettingsIcon fontSize="small" />)}
          {iconButton(t('NotificationBell.CLOSE'), onClose, <CloseIcon fontSize="small" />)}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 1 }}><MarkReadButton feed={feed} /></Box>
        {markError && <Typography role="alert" sx={{ px: 2 }}>{t('NotificationBell.MARK_ERROR')}</Typography>}
        {notifications.length === 0 && !feedError && !feed.hasMore && (
          <Typography sx={{ px: 2, py: 2 }} variant="body2">{t('NotificationBell.UP_TO_DATE')}</Typography>
        )}
        {grouped ? (
          <>
            <Group title={t('NotificationBell.GROUP_TODO')} entries={todo} onSelect={onSelect} />
            <Group title={t('NotificationBell.GROUP_NEW')} entries={other} onSelect={onSelect} />
          </>
        ) : (
          <List dense disablePadding>
            {other.map((entry) => <Entry key={entry.id ?? entry.notification_id} entry={entry} onSelect={onSelect} />)}
          </List>
        )}
        {notifications.length > 0 || feed.hasMore || feedError ? <FeedFooter feed={feed} /> : null}
      </Box>
    </Popover>
  );
}
