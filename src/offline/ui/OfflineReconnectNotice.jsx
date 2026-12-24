import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

import { acknowledgeQueueResult, flushQueue, listQueueResults, subscribeQueue } from '../data';
import { useOnline } from '../network';
import { resolveActionWord } from './offlineFormat';

const INTERPOLATION = { escapeValue: false };
const AUTO_HIDE_MS = 6000;
const SETTLE_MS = 400;
const PROBLEMS = ['refused', 'overtaken', 'gone', 'invalid'];

export const OFFLINE_RECONNECT_NOTICE_ALERT_SX = { width: '100%' };

function tally(results, reconnected) {
  const counts = { sent: 0, refused: 0, overtaken: 0, gone: 0, invalid: 0 };
  for (const result of results) {
    if (result.status === 'applied' || result.status === 'repeated') counts.sent += 1;
    else if (PROBLEMS.includes(result.status)) counts[result.status] += 1;
  }
  return { ...counts, reconnected, ids: results.map((result) => result.id) };
}

/**
 * The short message after reconnecting ("Wieder verbunden, 2 Häkchen gesendet") and, the same way, the end of actions
 * that were refused, overtaken or are gone: the person is told, a failed action never looks as if it had worked.
 * Nothing shows while there is nothing to tell. A message about a refused, overtaken or gone action stays until it is
 * closed; the others hide by themselves. Closing it also forgets the ended results it showed.
 *
 * @param {object} props
 * @param {string|{one?: string, other: string}|((count: number) => string)} [props.actionWord] The app's word for its actions.
 */
export function OfflineReconnectNotice({ actionWord }) {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const [shown, setShown] = useState(null);
  const [open, setOpen] = useState(false);
  const wasOffline = useRef(false);
  const reconnectPending = useRef(false);
  // Flushes this component started after a reconnect that have not finished, and how many it has started: while one
  // runs no collect may consume the reconnect, and a collect that read its results before one started is stale.
  const runningFlushes = useRef(0);
  const startedFlushes = useRef(0);
  const timer = useRef(null);
  const openRef = useRef(false);
  openRef.current = open;
  const shownRef = useRef(null);
  shownRef.current = shown;
  // Result ids this component already showed and closed: closing does not wait for the acknowledgement, so a later
  // collect could read them again.
  const dismissed = useRef(new Set());
  const unmounted = useRef(false);

  const collect = useCallback(async () => {
    if (unmounted.current || openRef.current || runningFlushes.current > 0) return;
    const started = startedFlushes.current;
    const results = (await listQueueResults()).filter((result) => !dismissed.current.has(result.id));
    if (unmounted.current || runningFlushes.current > 0 || startedFlushes.current !== started) return;
    const reconnected = reconnectPending.current;
    if (!results.length && !reconnected) return;
    reconnectPending.current = false;
    setShown(tally(results, reconnected));
    setOpen(true);
  }, []);

  const collectSoon = useCallback((delay) => {
    if (unmounted.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { collect().catch(() => {}); }, delay);
  }, [collect]);

  useEffect(() => {
    unmounted.current = false;
    collectSoon(0);
    const stop = subscribeQueue((event) => {
      if (event.type === 'result') collectSoon(SETTLE_MS);
      if (event.type === 'changed' && event.account === null) {
        // The person signed out or another one signed in: a read that is still running holds the former person's
        // results and is stale, and their counts must not stay on screen.
        startedFlushes.current += 1;
        if (shownRef.current?.ids.length) {
          setOpen(false);
          setShown(null);
        }
        collectSoon(SETTLE_MS);
      }
    });
    return () => {
      unmounted.current = true;
      stop();
      clearTimeout(timer.current);
    };
  }, [collectSoon]);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    reconnectPending.current = true;
    runningFlushes.current += 1;
    startedFlushes.current += 1;
    flushQueue().catch(() => {}).finally(() => {
      runningFlushes.current -= 1;
      collectSoon(SETTLE_MS);
    });
  }, [online, collectSoon]);

  const handleClose = (event, reason) => {
    if (reason === 'clickaway') return;
    setOpen(false);
    for (const id of shown?.ids || []) {
      dismissed.current.add(id);
      acknowledgeQueueResult(id);
    }
  };

  const handleExited = () => {
    setShown(null);
    collectSoon(0);
  };

  const count = (key, n) => t(key, {
    count: n,
    things: resolveActionWord(actionWord, n, t, i18n.language),
    interpolation: INTERPOLATION,
  });

  const lines = [];
  if (shown) {
    if (shown.reconnected && shown.sent > 0) lines.push(count('Offline.RECONNECTED_SENT', shown.sent));
    else if (shown.reconnected) lines.push(t('Offline.RECONNECTED'));
    else if (shown.sent > 0) lines.push(count('Offline.SENT', shown.sent));
    if (shown.refused) lines.push(count('Offline.REFUSED', shown.refused));
    if (shown.overtaken) lines.push(count('Offline.OVERTAKEN', shown.overtaken));
    if (shown.gone) lines.push(count('Offline.GONE', shown.gone));
    if (shown.invalid) lines.push(count('Offline.INVALID', shown.invalid));
  }
  const hasProblems = Boolean(shown) && PROBLEMS.some((status) => shown[status] > 0);

  return (
    <Snackbar
      open={open}
      onClose={handleClose}
      autoHideDuration={hasProblems ? null : AUTO_HIDE_MS}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      slotProps={{ transition: { onExited: handleExited } }}
    >
      <Alert
        severity={hasProblems ? 'warning' : 'info'}
        role="status"
        onClose={handleClose}
        closeText={t('Offline.NOTICE_CLOSE')}
        sx={OFFLINE_RECONNECT_NOTICE_ALERT_SX}
      >
        {lines.map((line) => <div key={line}>{line}</div>)}
      </Alert>
    </Snackbar>
  );
}

export default OfflineReconnectNotice;
