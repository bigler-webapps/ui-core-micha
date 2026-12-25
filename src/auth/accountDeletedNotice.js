// What the page that deleted an account leaves for the sign-in page that is loaded after it. The value names the
// document that left it: that document's own route guard may show the sign-in page for a moment before the browser
// has loaded it anew, and must not take the message for itself.
const STORAGE_KEY = 'ui-core:account-deleted';

const thisDocument = () => String(globalThis.performance?.timeOrigin ?? '');

export function leaveAccountDeletedNotice() {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, thisDocument());
  } catch {
    // Storage is switched off: the sign-in page then says nothing. The confirmation still comes by mail.
  }
}

export function hasAccountDeletedNotice() {
  try {
    const left = window.sessionStorage.getItem(STORAGE_KEY);
    return left !== null && left !== thisDocument();
  } catch {
    return false;
  }
}

export function dismissAccountDeletedNotice() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored then.
  }
}
