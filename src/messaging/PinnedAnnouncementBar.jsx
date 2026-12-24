import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import { ButtonBase, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** The newest announcement that is not deleted: from loaded and cached messages, or the one the chat reports. */
export function newestAnnouncement({ messages, cacheMessages, conversationId, reported }) {
  const candidates = [];
  const take = (message) => {
    if (message?.kind !== 'announcement' || message.deleted_at || message.status === 'pending' || String(message.id).startsWith('local-')) return;
    candidates.push({ id: message.id, title: message.title, excerpt: message.body || '', created_at: message.created_at });
  };
  messages.forEach(take);
  // A message the timeline already shows is judged by that copy only: an older cached copy
  // of a message that was deleted meanwhile must not bring it back.
  const shown = new Set(messages.map((message) => String(message.id)));
  Object.values(cacheMessages || {}).filter((message) => String(message.conversation_id) === String(conversationId) && !shown.has(String(message.id))).forEach(take);
  if (reported && !cacheMessages?.[reported.id]?.deleted_at && !messages.some((message) => String(message.id) === String(reported.id) && message.deleted_at)) {
    candidates.push({ id: reported.id, title: reported.title, excerpt: reported.excerpt || '', created_at: reported.created_at });
  }
  return candidates.reduce((best, item) => (!best || new Date(item.created_at) > new Date(best.created_at) ? item : best), null);
}

/** A narrow bar below the chat header: title and beginning of the text on one line; leads to the announcement. */
export function PinnedAnnouncementBar({ announcement, onOpen }) {
  const { t } = useTranslation();
  return (
    <ButtonBase type="button" data-testid="pinned-announcement" aria-label={t('MessagingAnnouncement.PINNED_OPEN', { title: announcement.title || announcement.excerpt })} onClick={() => onOpen(announcement.id)}
      sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', px: 1.5, py: 0.75, textAlign: 'left', justifyContent: 'flex-start', color: 'primary.main', bgcolor: 'action.hover', borderRadius: 1, minWidth: 0 }}>
      <CampaignOutlinedIcon fontSize="small" aria-hidden="true" />
      <Typography component="span" variant="body2" noWrap sx={{ minWidth: 0, color: 'text.primary' }}>
        {announcement.title && <Typography component="span" variant="body2" fontWeight={700}>{announcement.title}</Typography>}
        {announcement.title && announcement.excerpt ? ' ' : ''}{announcement.excerpt}
      </Typography>
    </ButtonBase>
  );
}
