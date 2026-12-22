import { useCallback, useContext, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../auth/AuthContext';
import { updateUserProfile } from '../auth/authApi';
import { accountIdentity } from './accountState';

// One state per i18n instance, shared by every picker of the app (header, mobile menu, ...).
const stores = new WeakMap();

function storeFor(i18n) {
  let store = stores.get(i18n);
  if (!store) {
    store = { choice: null, sequence: 0, queue: Promise.resolve(), pickers: new Set() };
    stores.set(i18n, store);
  }
  return store;
}

// Saves are sent one after the other; only the latest choice of the same account is sent and applied.
function saveChoice(store, userId, code) {
  store.sequence += 1;
  const sequence = store.sequence;
  store.queue = store.queue.then(async () => {
    if (sequence !== store.sequence) return;
    try {
      const updated = await updateUserProfile({ language: code });
      if (sequence !== store.sequence) return;
      const picker = [...store.pickers].find((ref) => ref.current.userId === userId);
      picker?.current.login?.(updated);
    } catch {
      // The screen keeps the chosen language.
    }
  });
  return store.queue;
}

/**
 * The shared language of an account, for the language picker of an app. Opt-in: only an app that uses this hook has
 * its language saved and restored by the library. Call it in a component that stays mounted (the header).
 *
 * - signed in, `changeLanguage(code)` shows the language and saves it on the account;
 * - after signing in, the screen shows the language of the account, unless the person has chosen since;
 * - for a visitor the choice stays with the app's i18n setup (browser).
 *
 * @returns {{ language: string, changeLanguage: (code: string) => Promise<void> }}
 */
export function useAccountLanguage() {
  const translation = useTranslation();
  // react-i18next hands every component, and every language, its own proxy of the instance; the shared state has to
  // hang on the instance itself.
  const i18n = translation.i18n.__original || translation.i18n;
  const auth = useContext(AuthContext);
  const userId = accountIdentity(auth?.user);
  const accountLanguage = auth?.user?.language || null;
  const loading = Boolean(auth?.loading);
  const store = storeFor(i18n);
  const latest = useRef(null);
  latest.current = { userId, loading, login: auth?.login };

  useEffect(() => {
    store.pickers.add(latest);
    return () => { store.pickers.delete(latest); };
  }, [store]);

  useEffect(() => {
    const { choice } = store;
    if (userId === null) {
      if (loading || !choice) return;
      // Signed out: the choice of an account ends with its session.
      if (choice.userId !== null) {
        store.choice = null;
        store.sequence += 1;
      } else {
        choice.early = false;
      }
      return;
    }
    if (choice?.early) {
      // Chosen while the account was still loading: the choice wins and belongs to this account.
      choice.early = false;
      choice.userId = userId;
      saveChoice(store, userId, choice.code);
      return;
    }
    // Once the person has chosen, an older value of the account must not turn the screen back.
    if (choice && choice.userId === userId) return;
    if (choice) {
      store.choice = null;
      store.sequence += 1;
    }
    if (accountLanguage && i18n.resolvedLanguage !== accountLanguage) i18n.changeLanguage(accountLanguage);
  }, [i18n, store, userId, accountLanguage, loading]);

  const changeLanguage = useCallback(async (code) => {
    const { userId: currentUserId, loading: stillLoading } = latest.current;
    store.choice = { code, userId: currentUserId, early: currentUserId === null && stillLoading };
    store.sequence += 1;
    const switching = i18n.changeLanguage(code);
    const saving = currentUserId === null ? undefined : saveChoice(store, currentUserId, code);
    await Promise.all([switching, saving]);
  }, [i18n, store]);

  return { language: i18n.resolvedLanguage || i18n.language, changeLanguage };
}
