// Whether this account has seen the dictation notice in this browser, per provider.
// Kept in localStorage. Without a signed-in account, or when the storage cannot be used, it is kept in memory until the
// page is reloaded or the session changes, so the notice is never skipped on a guess.

import { onSessionChange } from '../offline/data/sessionHook';

const memory = new Set();
// A sign-out or another person ends what this page life remembered in memory; localStorage marks stay.
onSessionChange(() => memory.clear());
const storageKey = (account, provider) => `ucm.chat.dictation.notice.${provider}.${account}`;
const memoryKey = (account, provider) => `${account ?? ''}|${provider}`;
const hasAccount = (account) => account !== null && account !== undefined && account !== '';

export function hasDictationNotice(account, provider) {
  if (hasAccount(account)) {
    try {
      return window.localStorage.getItem(storageKey(account, provider)) === '1' || memory.has(memoryKey(account, provider));
    } catch {
      // Storage unusable: fall through to memory.
    }
  }
  return memory.has(memoryKey(hasAccount(account) ? account : null, provider));
}

export function rememberDictationNotice(account, provider) {
  if (hasAccount(account)) {
    try {
      window.localStorage.setItem(storageKey(account, provider), '1');
      return;
    } catch {
      // Storage unusable: fall through to memory.
    }
  }
  memory.add(memoryKey(hasAccount(account) ? account : null, provider));
}
