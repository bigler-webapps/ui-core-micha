// The sx objects of the offline part. Kept out of the theme registry of the main entry, like those of the charts
// and the chat, so that an app without the offline part does not load it.
import { createKitSxEntry } from '../../theme/kitSxEntry';
import { OFFLINE_NEED_CARD_SX } from './NeedsNetwork';
import { OFFLINE_RECONNECT_NOTICE_ALERT_SX } from './OfflineReconnectNotice';

export const OFFLINE_KIT_SX_REGISTRY = [
  createKitSxEntry('NeedsNetwork.card', 'MuiCard', OFFLINE_NEED_CARD_SX, 'OFFLINE_NEED_CARD_SX'),
  createKitSxEntry('OfflineReconnectNotice.alert', 'MuiAlert', OFFLINE_RECONNECT_NOTICE_ALERT_SX, 'OFFLINE_RECONNECT_NOTICE_ALERT_SX'),
];
