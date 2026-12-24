import { isServedFromSavedCopy, readPageBuild, WORKER_MESSAGE_SOURCE } from './pageState';
import { allowReplace, settleReplaceGuard } from './replaceGuard';

const noop = () => {};

/**
 * Switches offline opening on for this app: registers the worker at `/sw.js` (scope `/`, the same
 * registration push uses) and replaces the page, by one reload, when
 * - the server serves a newer build than the page runs, or
 * - the page shows the saved copy because the network was slow and the network answer has come.
 * A hidden page is replaced when it is shown again. At most two replacements are tried towards
 * one target, so a wrong answer cannot cause a reload loop. Without this call nothing is registered.
 * The worker file must be one of the three canonical files; the app copies them verbatim.
 *
 * @param {{ scriptUrl?: string, reload?: () => void }} [options] `scriptUrl` defaults to `/sw.js`;
 *   `reload` replaces `window.location.reload()` (tests).
 * @returns {() => void} Removes the listeners again. It does not unregister the worker.
 */
export function enableOfflineShell({ scriptUrl = '/sw.js', reload = () => window.location.reload() } = {}) {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return noop;
  const container = navigator.serviceWorker;
  const build = readPageBuild();
  const fromSaved = isServedFromSavedCopy();
  settleReplaceGuard({ build, fromSaved });

  let replacing = false;
  let waitingTarget = null;

  const replace = (target) => {
    if (replacing) return;
    if (document.visibilityState === 'hidden') {
      waitingTarget = target;
      return;
    }
    if (!allowReplace(target)) return;
    replacing = true;
    reload();
  };

  const hello = () => {
    const worker = container.controller;
    if (worker) worker.postMessage({ source: WORKER_MESSAGE_SOURCE, type: 'hello', build, fromSaved });
  };

  const onMessage = (event) => {
    const data = event.data;
    if (!data || data.source !== WORKER_MESSAGE_SOURCE || data.type !== 'replace') return;
    if (data.reason === 'new-version') {
      if (build && typeof data.build === 'string' && data.build !== build) replace(data.build);
    } else if (data.reason === 'late-answer' && fromSaved) {
      replace('late-answer');
    }
  };

  const onVisible = () => {
    if (document.visibilityState === 'hidden') return;
    if (waitingTarget) {
      const target = waitingTarget;
      waitingTarget = null;
      replace(target);
    }
    hello();
  };

  container.addEventListener('message', onMessage);
  container.addEventListener('controllerchange', hello);
  window.addEventListener('online', hello);
  document.addEventListener('visibilitychange', onVisible);
  if (typeof container.startMessages === 'function') container.startMessages();

  // A failed registration (no secure context, blocked) leaves the app as it is without this part.
  Promise.resolve()
    .then(() => container.register(scriptUrl, { scope: '/', updateViaCache: 'none' }))
    .then(hello, noop);

  return () => {
    container.removeEventListener('message', onMessage);
    container.removeEventListener('controllerchange', hello);
    window.removeEventListener('online', hello);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
