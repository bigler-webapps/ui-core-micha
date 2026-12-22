// Feed controls shared by the plain list and the grouped panel of the bell.
import { Button, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

export function MarkReadButton({ feed }) {
  const { t } = useTranslation();
  const { notifications, unreadCount, markSeen, markAllSeen, canMarkAll, marking } = feed;
  const unreadIds = notifications
    .filter((notification) => !notification.seen && !notification.dismissed && notification.id != null)
    .map((notification) => notification.id);
  if (!(canMarkAll ? unreadCount > 0 : unreadIds.length > 0)) return null;
  return (
    <Button disabled={marking} onClick={() => canMarkAll ? markAllSeen() : Promise.resolve(markSeen(unreadIds)).catch(() => {})} size="small">
      {t(canMarkAll ? 'NotificationBell.MARK_ALL' : 'NotificationBell.MARK_LOADED')}
    </Button>
  );
}

export function FeedFooter({ feed }) {
  const { t } = useTranslation();
  const { notifications, loadMore, refresh, hasMore, loadingMore, feedError } = feed;
  return (
    <>
      {feedError && <Typography role="alert" sx={{ px: 2 }}>{t('NotificationBell.LOAD_ERROR')}</Typography>}
      {feedError && !hasMore && <Button onClick={() => refresh().catch(() => {})}>{t('NotificationBell.RETRY')}</Button>}
      {hasMore && <Button disabled={loadingMore} onClick={loadMore}>{t(loadingMore ? 'NotificationBell.LOADING' : feedError ? 'NotificationBell.RETRY' : 'NotificationBell.LOAD_MORE')}</Button>}
      {!feedError && !hasMore && notifications.length > 0 && <Typography sx={{ px: 2, py: 1 }} variant="body2">{t('NotificationBell.END')}</Typography>}
    </>
  );
}
