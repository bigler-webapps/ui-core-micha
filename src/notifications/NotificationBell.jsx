import { useState } from 'react';

import NotificationsIcon from '@mui/icons-material/Notifications';
import {
  Badge,
  Box,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Menu,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';

import { NotificationBellPanel } from './NotificationBellPanel';
import { FeedFooter, MarkReadButton } from './NotificationFeedControls';
import { useNotifications } from './NotificationsProvider';

/**
 * Bell with unread badge and feed.
 *
 * `grouped` or `onOpenSettings` replace the plain menu by a panel with a close button.
 *
 * @param {object} props
 * @param {(link: string) => void} [props.resolveLink] Navigates to the link of an entry.
 * @param {boolean} [props.grouped] Shows reminders (category `todo`) under "To do" and
 *   all other messages under "New".
 * @param {() => void} [props.onOpenSettings] Adds a gear button that leads to the app's
 *   notification settings.
 */
export function NotificationBell({ resolveLink, grouped = false, onOpenSettings }) {
  const { t } = useTranslation();
  const feed = useNotifications();
  const { notifications, unreadCount, markSeen, markError } = feed;
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const handleItemClick = (notification) => {
    if (notification.id != null) Promise.resolve(markSeen([notification.id])).catch(() => {});
    setAnchorEl(null);
    if (resolveLink && typeof notification.content?.link === 'string' && notification.content.link) resolveLink(notification.content.link);
  };

  return (
    <>
      <IconButton
        aria-label={`${t('NotificationBell.TITLE')} ${t('NotificationBell.UNREAD', { count: unreadCount > 99 ? '99+' : unreadCount })}`}
        color="inherit"
        onClick={(event) => setAnchorEl(event.currentTarget)}
      >
        <Badge badgeContent={unreadCount} color="error" max={99}>
          <NotificationsIcon />
        </Badge>
      </IconButton>
      {grouped || onOpenSettings ? (
        <NotificationBellPanel
          anchorEl={anchorEl}
          feed={feed}
          grouped={grouped}
          onClose={() => setAnchorEl(null)}
          onOpenSettings={onOpenSettings}
          onSelect={handleItemClick}
        />
      ) : (
      <Menu
        anchorEl={anchorEl}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        onClose={() => setAnchorEl(null)}
        open={open}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
      >
        <Box sx={{ width: 320, maxWidth: 'calc(100vw - 32px)' }}>
          <Box sx={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between', px: 2, py: 1 }}>
            <Typography variant="subtitle1">{t('NotificationBell.TITLE')}</Typography>
            <MarkReadButton feed={feed} />
          </Box>
          {markError && <Typography role="alert" sx={{ px: 2 }}>{t('NotificationBell.MARK_ERROR')}</Typography>}
          {notifications.length === 0 ? (
            <Typography sx={{ px: 2, py: 2 }} variant="body2">
              {t('NotificationBell.EMPTY')}
            </Typography>
          ) : (
            <List dense disablePadding>
              {notifications.map((notification) => (
                <ListItemButton key={notification.id ?? notification.notification_id} onClick={() => handleItemClick(notification)}>
                  <ListItemText
                    primary={t(notification.content?.title_key, notification.content?.params || {})}
                    secondary={notification.content?.body_key
                      ? t(notification.content.body_key, notification.content.params || {})
                      : undefined}
                    slotProps={{ primary: { fontWeight: notification.seen || notification.dismissed ? 'regular' : 'bold' } }}
                  />
                </ListItemButton>
              ))}
            </List>
          )}
          <FeedFooter feed={feed} />
        </Box>
      </Menu>
      )}
    </>
  );
}
