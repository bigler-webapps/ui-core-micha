import { resolveErrorText } from '../utils/resolveErrorText';

/**
 * The text of a failed step on the "My account" page. The request helpers put their generic key of the older screens
 * into `code` when the server gave none; this page has its own words for that case. Anything more specific the
 * server said is kept.
 */
export function accountErrorText(i18n, err, ownKey, helperKey) {
  const plain = err && err.code === helperKey ? { ...err, code: undefined } : err;
  return resolveErrorText(i18n, plain, ownKey);
}
