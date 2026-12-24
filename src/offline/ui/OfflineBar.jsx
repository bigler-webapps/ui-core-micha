import { useTranslation } from 'react-i18next';
import ButtonBase from '@mui/material/ButtonBase';
import Box from '@mui/material/Box';
import useMediaQuery from '@mui/material/useMediaQuery';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';

import { useContentAge, useOnline, useWaitingCount } from '../network';
import { VISUALLY_HIDDEN_SX, formatSavedAt, resolveActionWord } from './offlineFormat';

const INTERPOLATION = { escapeValue: false };

const barSx = (top) => (theme) => {
  const tone = theme.palette.background.subtle ?? theme.palette.action.hover;
  return {
    position: 'sticky',
    top,
    zIndex: theme.zIndex.appBar - 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    width: '100%',
    minHeight: 40,
    px: 2,
    py: 1,
    borderBottom: 1,
    borderColor: 'divider',
    // The calm tone may be translucent: it lies on an opaque base so content scrolling under the bar never shows through.
    backgroundColor: theme.palette.background.paper,
    backgroundImage: `linear-gradient(${tone}, ${tone})`,
    color: 'text.primary',
    ...theme.typography.body2,
    textAlign: 'center',
    '&:focus-visible': {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
  };
};

/**
 * The calm grey bar below the header, shown only without a network: "Ohne Netz, Stand von 14:03" and, when actions
 * wait, "2 Häkchen warten". A tap calls `onOpen` (the window with what works). At 375 px with waiting actions it says
 * "Ohne Netz · 2 Häkchen warten" without the time.
 *
 * @param {object} props
 * @param {() => void} props.onOpen
 * @param {string|{one?: string, other: string}|((count: number) => string)} [props.actionWord] The app's word for its actions.
 * @param {string|string[]} [props.contentNames] The saved pieces the time is taken from (default: all).
 * @param {number|string} [props.top=64] Where the bar sticks (the height of the app's header).
 */
export function OfflineBar({ onOpen, actionWord, contentNames, top = 64 }) {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const waiting = useWaitingCount();
  const { savedAt } = useContentAge(contentNames);
  const narrow = useMediaQuery((theme) => theme.breakpoints.down('sm'), { noSsr: true });

  const showTime = savedAt !== null && !(narrow && waiting > 0);
  const title = showTime
    ? t('Offline.BAR_FROM', { when: formatSavedAt(savedAt, i18n.language) })
    : t('Offline.BAR');
  const waitingText = waiting > 0
    ? t('Offline.WAITING', {
      count: waiting,
      things: resolveActionWord(actionWord, waiting, t, i18n.language),
      interpolation: INTERPOLATION,
    })
    : null;

  // The live region is always in the page, so a screen reader hears the bar appear.
  return (
    <>
      <Box role="status" sx={VISUALLY_HIDDEN_SX}>{online ? '' : t('Offline.BAR')}</Box>
      {!online && (
        <ButtonBase component="button" type="button" onClick={onOpen} aria-haspopup="dialog" sx={barSx(top)}>
          <CloudOffOutlinedIcon fontSize="small" aria-hidden="true" />
          <Box component="span">
            {title}
            {waitingText && (
              <>
                <Box component="span" aria-hidden="true" sx={{ mx: 0.75 }}>·</Box>
                {waitingText}
              </>
            )}
          </Box>
          <ChevronRightIcon fontSize="small" aria-hidden="true" />
        </ButtonBase>
      )}
    </>
  );
}

export default OfflineBar;
