import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { useContentAge, useWaitingCount } from '../network';
import { formatSavedAt, resolveActionWord } from './offlineFormat';

const INTERPOLATION = { escapeValue: false };

const LIST_SX = { m: 0, pl: 2.5, display: 'grid', gap: 0.75 };

/**
 * The window behind the bar: from when the content is, "Das geht" with the list the app gives, how many actions
 * wait, and that everything else is grey until there is a network again.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {Array<string|import('react').ReactNode>} [props.items] What works without a network. The app writes and
 *   translates these; the kit knows no word of an app.
 * @param {string|{one?: string, other: string}|((count: number) => string)} [props.actionWord]
 * @param {string|string[]} [props.contentNames] The saved pieces the time is taken from (default: all).
 */
export function OfflineWindow({ open, onClose, items = [], actionWord, contentNames }) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const worksId = useId();
  const waiting = useWaitingCount();
  const { savedAt } = useContentAge(contentNames);
  const things = resolveActionWord(actionWord, waiting, t, i18n.language);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{t('Offline.WINDOW_TITLE')}</DialogTitle>
      <DialogContent>
        <Stack spacing={3}>
          <Typography>
            {savedAt !== null
              ? t('Offline.WINDOW_FROM', { when: formatSavedAt(savedAt, i18n.language) })
              : t('Offline.WINDOW_NO_DATE')}
          </Typography>
          {items.length > 0 && (
            <Box component="section" aria-labelledby={worksId}>
              <Typography variant="h6" component="h3" id={worksId}>{t('Offline.WINDOW_WORKS')}</Typography>
              <Box component="ul" sx={{ ...LIST_SX, mt: 1 }}>
                {items.map((item, index) => (
                  // The list is the app's own and fixed per render; position is its identity.
                  // eslint-disable-next-line react/no-array-index-key
                  <li key={index}>{item}</li>
                ))}
              </Box>
            </Box>
          )}
          <Typography color="text.secondary">
            {waiting > 0 && `${t('Offline.WINDOW_WAITING', { count: waiting, things, interpolation: INTERPOLATION })} `}
            {t('Offline.WINDOW_REST')}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Offline.WINDOW_CLOSE')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default OfflineWindow;
