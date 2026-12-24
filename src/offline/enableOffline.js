import { startQueueSync } from './data';
import { startNetworkWatch } from './network';
import { enableOfflineShell } from './shell';

/**
 * Switches the whole offline part on for this app, in one call at start-up: registers the worker (and replaces an
 * old version of the page), sends the waiting actions whenever there is a network, and watches the network for the
 * notices. Without this call nothing is registered, saved or shown.
 *
 * Saved content, the queue and the account are used by the app through the other functions of this entry. The
 * notices are components the app places.
 *
 * @param {{ scriptUrl?: string, reload?: () => void }} [options] Passed on to `enableOfflineShell`.
 * @returns {() => void} Stops what this call started (the worker stays registered).
 */
export function enableOffline(options) {
  const stopShell = enableOfflineShell(options);
  const stopSync = startQueueSync();
  const stopNetwork = startNetworkWatch();
  return () => {
    stopShell();
    stopSync();
    stopNetwork();
  };
}
