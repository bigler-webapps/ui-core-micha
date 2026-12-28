// Push on this device: browser support and the subscribe/unsubscribe sequences shared by
// both presentations of the notification settings.
import { clearPushResume } from './pushResume';
import {
  getVapidPublicKey,
  listPushSubscriptions,
  patchNotificationPreferences,
  removePushSubscription,
  savePushSubscription,
  urlBase64ToUint8Array,
} from './api';

const DEVICE_CHANGE_EVENT = 'ucm-push-device-changed';

/** Tells every page that reads the push state of this device to read it again. */
export function notifyPushDeviceChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DEVICE_CHANGE_EVENT));
}

/** Calls `listener` when push on this device was switched on or dropped without a click. Returns the remover. */
export function onPushDeviceChange(listener) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(DEVICE_CHANGE_EVENT, listener);
  return () => window.removeEventListener(DEVICE_CHANGE_EVENT, listener);
}

export function getPushSupport() {
  return typeof navigator !== 'undefined'
    && typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window;
}

export function getIosInstallState() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
  return isIos && !standalone;
}

export async function getDeviceSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

/**
 * Whether this device's browser subscription belongs to the signed-in account.
 * Request errors are thrown.
 */
export async function isDeviceSubscribedForAccount() {
  const subscription = await getDeviceSubscription();
  if (!subscription) return false;
  const stored = await listPushSubscriptions();
  return stored.some(({ endpoint }) => endpoint === subscription.endpoint);
}

/**
 * Asks the browser, subscribes this device and opts the account in.
 * Resolves with `preferences` only when the permission was granted; request errors
 * (409: the device belongs to another account) are thrown.
 */
export async function enablePushOnDevice() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { permission };
  const vapidPublicKey = await getVapidPublicKey();
  const registration = await navigator.serviceWorker.ready;
  await subscribeAndSave(registration, vapidPublicKey);
  const preferences = await patchNotificationPreferences({ push_opt_in: true });
  // Push is on again by choice: nothing is kept for switching it on after a sign-in.
  clearPushResume();
  return { permission, preferences };
}

/** Closes the messages this device shows. Best effort: a failure leaves them to go away by themselves. */
export async function closeShownMessages(registration) {
  try {
    const shown = await registration?.getNotifications?.();
    (shown || []).forEach((message) => { try { message.close(); } catch { /* already gone */ } });
  } catch {
    // The messages then go away by themselves.
  }
}

/**
 * Subscribes the browser and saves the subscription for the account. A refused save (409: this subscription
 * belongs to another account) drops the old subscription and the messages it showed and tries once more with a
 * new one; the second failure is thrown.
 * `config` is passed to every save. `isCurrent` is asked before each save: once it says no, nothing more is saved
 * and the result is `null`.
 */
export async function subscribeAndSave(registration, vapidPublicKey, { config, isCurrent = () => true } = {}) {
  const subscribe = () => registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });
  const save = (item) => (config
    ? savePushSubscription(item.toJSON(), navigator.userAgent, config)
    : savePushSubscription(item.toJSON(), navigator.userAgent));
  const subscription = await subscribe();
  if (!isCurrent()) return null;
  try {
    await save(subscription);
    return subscription;
  } catch (error) {
    if (error?.response?.status !== 409) throw error;
  }
  if (!isCurrent()) return null;
  await Promise.resolve(subscription.unsubscribe?.()).catch(() => {});
  await closeShownMessages(registration);
  if (!isCurrent()) return null;
  const retry = await subscribe();
  if (!isCurrent()) return null;
  await save(retry);
  return retry;
}

export async function disablePushOnDevice() {
  // Switched off on purpose: the next start must not switch it on again.
  clearPushResume();
  const subscription = await getDeviceSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  await removePushSubscription({ endpoint });
}
