import apiClient from '../auth/apiClient';

const PREFERENCES_URL = '/api/notifications/preferences/';
const PUSH_SUBSCRIPTION_URL = `${PREFERENCES_URL}push-subscription/`;
const SUBSCRIPTIONS_URL = `${PREFERENCES_URL}subscriptions/`;

// The optional `config` is an axios config; the sign-out and sign-in of push pass `skipReauth`, `skipAuthRedirect` and a
// time limit with it, so a refused request there neither opens a dialog nor leaves the page.
const extra = (config) => (config ? [config] : []);

export async function getNotificationPreferences(config) {
  const response = await apiClient.get(PREFERENCES_URL, ...extra(config));
  return response.data;
}

export async function patchNotificationPreferences(patch) {
  const response = await apiClient.patch(PREFERENCES_URL, patch);
  return response.data;
}

export async function getNotificationChannelMatrix() {
  try {
    const response = await apiClient.get(`${PREFERENCES_URL}channel-matrix/`);
    return response.data;
  } catch (error) {
    if (error?.response?.status === 404) return { results: [] };
    throw error;
  }
}

export async function patchNotificationChannelChoice(category, channel, choice) {
  const response = await apiClient.patch(`${PREFERENCES_URL}channel-matrix/`, { category, channel, choice });
  return response.data;
}

export async function setNotificationCategorySubscription(category, subscribed) {
  const response = await apiClient.post(SUBSCRIPTIONS_URL, { category, subscribed });
  return response.data;
}

export async function getVapidPublicKey(config) {
  const response = await apiClient.get(`${PREFERENCES_URL}vapid-public-key/`, ...extra(config));
  return response.data?.vapidPublicKey;
}

export async function listPushSubscriptions(config) {
  const response = await apiClient.get(PUSH_SUBSCRIPTION_URL, ...extra(config));
  return response.data;
}

export async function savePushSubscription(subscription, ua, config) {
  const response = await apiClient.post(PUSH_SUBSCRIPTION_URL, { subscription, ua }, ...extra(config));
  return response.data;
}

export async function removePushSubscription(subscriptionIdentifier, config) {
  const response = await apiClient.delete(PUSH_SUBSCRIPTION_URL, { ...(config || {}), data: subscriptionIdentifier });
  return response.data;
}

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const decoder = typeof window !== 'undefined' && typeof window.atob === 'function'
    ? window.atob
    : typeof atob === 'function'
      ? atob
      : null;

  if (!decoder) throw new Error('Base64 decoding is unavailable in this environment.');

  const raw = decoder(base64);
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}
