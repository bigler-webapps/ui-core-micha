import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DoneAllOutlinedIcon from '@mui/icons-material/DoneAllOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PollOutlinedIcon from '@mui/icons-material/PollOutlined';
import ReplyOutlinedIcon from '@mui/icons-material/ReplyOutlined';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import { useTranslation } from 'react-i18next';

const ENTRIES = {
  reply: { icon: ReplyOutlinedIcon, label: 'MessagingThread.REPLY' },
  react: { icon: ThumbUpOutlinedIcon, label: 'MessagingActions.REACT' },
  copy: { icon: ContentCopyOutlinedIcon, label: 'MessagingActions.COPY' },
  readers: { icon: DoneAllOutlinedIcon, label: 'MessagingActions.READERS' },
  edit: { icon: EditOutlinedIcon, label: 'MessagingActions.EDIT' },
  endPoll: { icon: PollOutlinedIcon, label: 'MessagingActions.END_POLL' },
  delete: { icon: DeleteOutlineIcon, label: 'MessagingActions.DELETE' },
};

/** The menu of one message: `actions` are the keys to offer, `onSelect(key)` runs one. */
export function MessageMenu({ anchorEl, onClose, actions, onSelect, ownReaction = false, onExited }) {
  const { t } = useTranslation();
  return (
    <Menu anchorEl={anchorEl} open={Boolean(anchorEl) && actions.length > 0} onClose={onClose} slotProps={{ transition: { onExited } }}>
      {actions.map((key) => {
        const { icon: Icon, label } = ENTRIES[key];
        const text = key === 'react' && ownReaction ? t('MessagingActions.UNREACT') : t(label);
        return (
          <MenuItem key={key} onClick={() => onSelect(key)}>
            <ListItemIcon><Icon fontSize="small" /></ListItemIcon>
            <ListItemText>{text}</ListItemText>
          </MenuItem>
        );
      })}
    </Menu>
  );
}

/** Asks before deleting; says what a mail that already went out means. */
export function DeleteMessageDialog({ open, announcement, mailSent, busy, onCancel, onConfirm, onExited }) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={() => !busy && onCancel()} slotProps={{ transition: { onExited } }}>
      <DialogTitle>{t(announcement ? 'MessagingActions.DELETE_ANNOUNCEMENT_TITLE' : 'MessagingActions.DELETE_CONFIRM_TITLE')}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t('MessagingActions.DELETE_CONFIRM_BODY')}</DialogContentText>
        {mailSent && <DialogContentText>{t('MessagingActions.DELETE_MAIL_SENT')}</DialogContentText>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>{t('MessagingActions.CANCEL')}</Button>
        <Button onClick={onConfirm} disabled={busy} color="error">{t('MessagingActions.DELETE')}</Button>
      </DialogActions>
    </Dialog>
  );
}
