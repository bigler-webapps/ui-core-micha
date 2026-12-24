import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';

import { useOnline } from '../network';

export const OFFLINE_NEED_CARD_SX = {
  display: 'grid',
  justifyItems: 'center',
  gap: 1.5,
  textAlign: 'center',
  px: 2.5,
  py: 3.5,
};

/**
 * The calm card for a page or area that needs a network: "Dafür brauchst du Netz", a sentence, and room for a way on
 * (a button, or the saved items the app offers instead). No error colour.
 *
 * @param {object} props
 * @param {string} [props.title] Defaults to the kit's "you need a network for this".
 * @param {string} [props.text] The sentence that names the page or area; the app writes it.
 * @param {import('react').ReactNode} [props.children] The way on.
 */
export function OfflineNeedCard({ title, text, children }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Card variant="outlined" component="section" aria-labelledby={titleId} sx={OFFLINE_NEED_CARD_SX}>
      <CloudOffOutlinedIcon color="action" aria-hidden="true" />
      <Typography id={titleId} variant="h6" component="h2">{title ?? t('Offline.NEED_TITLE')}</Typography>
      <Typography color="text.secondary">{text ?? t('Offline.NEED_PAGE')}</Typography>
      {children}
    </Card>
  );
}

/**
 * Shows its children while there is a network and the card without one.
 *
 * @param {object} props
 * @param {string} [props.area] Names the area in the kit's sentence "The app shows <area> again once you have a network".
 * @param {string} [props.text] The app's own sentence; wins over `area`.
 * @param {import('react').ReactNode} [props.action] The way on, shown in the card.
 * @param {import('react').ReactNode} props.children What needs the network.
 */
export function NeedsNetwork({ area, text, action, children }) {
  const { t } = useTranslation();
  const online = useOnline();
  if (online) return children;
  return (
    <OfflineNeedCard text={text ?? (area ? t('Offline.NEED_AREA', { area, interpolation: { escapeValue: false } }) : undefined)}>
      {action}
    </OfflineNeedCard>
  );
}

export default NeedsNetwork;
