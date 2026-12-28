// State of the short notification settings: channel matrix, push on this device and the
// per-row saving. Only server answers are shown; nothing is switched optimistically.
import { useEffect, useRef, useState } from 'react';

import {
  getNotificationChannelMatrix,
  getNotificationPreferences,
  patchNotificationChannelChoice,
  patchNotificationPreferences,
} from './api';
import {
  disablePushOnDevice,
  enablePushOnDevice,
  getIosInstallState,
  getPushSupport,
  isDeviceSubscribedForAccount,
  onPushDeviceChange,
} from './pushDevice';

export const PUSH_LOCK = 'push';
export const pairKey = (category, channel) => `${category}:${channel}`;

export function useNotificationRows() {
  const [matrix, setMatrix] = useState(null);
  const [matrixError, setMatrixError] = useState(false);
  const [preferences, setPreferences] = useState(null);
  const [preferencesError, setPreferencesError] = useState(false);
  const supported = getPushSupport();
  const iosNeedsInstall = getIosInstallState();
  const [subscribed, setSubscribed] = useState(supported ? null : false);
  const [permission, setPermission] = useState(() => (
    typeof Notification === 'undefined' ? 'default' : Notification.permission
  ));
  const [busy, setBusy] = useState(() => new Set());
  const [notes, setNotes] = useState({});
  const busyRef = useRef(new Set());
  const writes = useRef(0);
  const reads = useRef(0);
  const alive = useRef(true);
  const pushChanges = useRef(0);

  // What an action on this device established outranks a check that is still running.
  const settleSubscribed = (value) => {
    pushChanges.current += 1;
    setSubscribed(value);
  };

  const reloadMatrix = async () => {
    const read = ++reads.current;
    setMatrixError(false);
    try {
      for (;;) {
        const seen = writes.current;
        const data = await getNotificationChannelMatrix();
        if (!alive.current || read !== reads.current) return;
        // A row stored while this request ran may be newer than the answer: ask again.
        if (seen === writes.current) {
          setMatrix(data.results);
          return;
        }
      }
    } catch {
      if (alive.current && read === reads.current) setMatrixError(true);
    }
  };

  const loadPreferences = async () => {
    setPreferencesError(false);
    try {
      const data = await getNotificationPreferences();
      if (alive.current) setPreferences(data);
    } catch {
      if (alive.current) setPreferencesError(true);
    }
  };

  useEffect(() => {
    alive.current = true;
    reloadMatrix();
    loadPreferences();
    let deviceReads = 0;
    const checkDevice = () => {
      const seen = pushChanges.current;
      deviceReads += 1;
      const mine = deviceReads;
      isDeviceSubscribedForAccount()
        .catch(() => false)
        .then((value) => {
          if (alive.current && seen === pushChanges.current && mine === deviceReads) setSubscribed(value);
        });
    };
    let stopListening = () => {};
    if (supported) {
      checkDevice();
      // A foreign subscription dropped (or push switched on again) after sign-in must show at once.
      stopListening = onPushDeviceChange(checkDevice);
    }
    return () => { alive.current = false; stopListening(); };
  }, []);

  const note = (id, value) => setNotes((current) => ({ ...current, [id]: value }));

  const locked = async (keys, task) => {
    if (keys.some((key) => busyRef.current.has(key))) return undefined;
    keys.forEach((key) => busyRef.current.add(key));
    setBusy(new Set(busyRef.current));
    try {
      return await task();
    } finally {
      keys.forEach((key) => busyRef.current.delete(key));
      if (alive.current) setBusy(new Set(busyRef.current));
    }
  };

  const applyRows = (rows) => {
    writes.current += 1;
    setMatrix((current) => current.map((item) => (
      rows.find((row) => row.category === item.category && row.channel === item.channel) || item
    )));
  };

  /** Stores one own choice per pair; `targets` is a list of `{ row, choice }`. */
  const saveChoices = (id, targets) => locked(
    targets.map(({ row }) => pairKey(row.category, row.channel)),
    async () => {
      note(id, null);
      const stored = [];
      try {
        for (const { row, choice } of targets) {
          const updated = await patchNotificationChannelChoice(row.category, row.channel, choice);
          stored.push({ former: row, updated });
        }
        if (!alive.current) return;
        applyRows(stored.map(({ updated }) => updated));
        note(id, { saved: true });
      } catch {
        const current = [];
        for (const { former, updated } of stored) {
          try {
            current.push(await patchNotificationChannelChoice(former.category, former.channel, former.choice));
          } catch {
            current.push(updated);
          }
        }
        if (!alive.current) return;
        applyRows(current);
        note(id, { severity: 'error', key: 'NotificationSettings.SAVE_ERROR' });
        // A request can fail after the server stored it: ask for the true state.
        await reloadMatrix();
      }
    },
  );

  const enablePush = (id) => locked([PUSH_LOCK], async () => {
    note(id, null);
    try {
      const result = await enablePushOnDevice();
      if (!alive.current) return false;
      setPermission(result.permission);
      if (result.permission !== 'granted') {
        // A blocked browser is explained by the push state itself.
        if (result.permission !== 'denied') note(id, { severity: 'error', key: 'NotificationSettings.PUSH_DENIED' });
        return false;
      }
      setPreferences(result.preferences);
      settleSubscribed(true);
      note(id, { saved: true });
      reloadMatrix();
      return true;
    } catch (error) {
      if (!alive.current) return false;
      if (error?.response?.status === 409) {
        settleSubscribed(false);
        note(id, { severity: 'warning', key: 'NotificationSettings.PUSH_CONFLICT' });
      } else {
        note(id, { severity: 'error', key: 'NotificationSettings.PUSH_ERROR' });
      }
      return false;
    }
  });

  const disablePush = (id) => locked([PUSH_LOCK], async () => {
    note(id, null);
    try {
      await disablePushOnDevice();
      if (!alive.current) return;
      settleSubscribed(false);
      note(id, { saved: true });
    } catch {
      // The browser may already have dropped the subscription.
      const value = await isDeviceSubscribedForAccount().catch(() => false);
      if (!alive.current) return;
      settleSubscribed(value);
      note(id, { severity: 'error', key: 'NotificationSettings.PUSH_ERROR' });
    }
  });

  const savePreview = (id, value) => locked([PUSH_LOCK], async () => {
    note(id, null);
    try {
      const updated = await patchNotificationPreferences({ push_preview_opt_in: value });
      if (!alive.current) return;
      setPreferences(updated);
      note(id, { saved: true });
    } catch {
      if (alive.current) note(id, { severity: 'error', key: 'NotificationSettings.SAVE_ERROR' });
    }
  });

  const blocked = permission === 'denied';
  const known = subscribed !== null && preferences !== null;

  return {
    matrix,
    matrixError,
    preferences,
    preferencesError,
    reloadMatrix,
    loadPreferences,
    busy,
    notes,
    saveChoices,
    savePreview,
    push: {
      known,
      // Messages arrive only with a subscription here, the account opted in and no block.
      on: Boolean(subscribed && preferences?.push_opt_in) && !blocked,
      blocked,
      supported,
      iosNeedsInstall,
      available: supported && !iosNeedsInstall && !blocked,
      enable: enablePush,
      disable: disablePush,
    },
  };
}
