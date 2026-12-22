// Push on this device: browser support and the subscribe/unsubscribe sequences shared by
// both presentations of the notification settings.
import {
  getVapidPublicKey,
  listPushSubscriptions,
  patchNotificationPreferences,
  removePushSubscription,
  savePushSubscription,
  urlBase64ToUint8Array,
} from './api';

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
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });
  await savePushSubscription(subscription.toJSON(), navigator.userAgent);
  const preferences = await patchNotificationPreferences({ push_opt_in: true });
  return { permission, preferences };
}

export async function disablePushOnDevice() {
  const subscription = await getDeviceSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  await removePushSubscription({ endpoint });
}
