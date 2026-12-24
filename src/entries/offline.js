// Public entry '@micha.bigler/ui-core-micha/offline': an app that stays useful without a network.
// Nothing here is exported from the package root except the translation bundle (`offlineTranslations`).
// The build helper runs in Node: import it from '@micha.bigler/ui-core-micha/offline-vite' in the build configuration.
// The app check for tests runs in Node: import it from '@micha.bigler/ui-core-micha/offline-check'.

// Switching on
export { enableOffline } from '../offline/enableOffline';
export { enableOfflineShell } from '../offline/shell';
export { startQueueSync } from '../offline/data';

// Saved content, account and removal
export {
  getContent,
  listContent,
  removeContent,
  saveContent,
  subscribeContent,
  getSavedAccount,
  setOfflineAccount,
  removeOfflineData,
  isOfflineStorageAvailable,
  isOfflineSwitchedOff,
} from '../offline/data';

// The queue
export {
  acknowledgeQueueResult,
  enqueueAction,
  flushQueue,
  getQueueCount,
  listQueueResults,
  listWaitingActions,
  subscribeQueue,
} from '../offline/data';

// The network, the age of content and the waiting actions
export {
  NETWORK_GAP_MS,
  isNetworkUp,
  reportNetworkFailure,
  reportNetworkSuccess,
  startNetworkWatch,
  useContentAge,
  useOnline,
  useWaitingCount,
} from '../offline/network';

// The notices
export {
  NeedsNetwork,
  OfflineBar,
  OfflineButton,
  OfflineNeedCard,
  OfflineNotice,
  OfflineReconnectNotice,
  OfflineWindow,
} from '../offline/ui';
export { OFFLINE_KIT_SX_REGISTRY } from '../offline/ui/kitSxRegistry';
