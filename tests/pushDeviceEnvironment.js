// Shared set-up of the push sign-out and sign-in tests: a fake browser with a service worker registration, a push
// subscription and shown messages.
import { vi } from 'vitest';

export function fakeSubscription(endpoint) {
  return {
    endpoint,
    unsubscribe: vi.fn().mockResolvedValue(true),
    toJSON: () => ({ endpoint }),
  };
}

/**
 * Installs the fake browser. `serviceWorker: false` is an app without a service worker (nothing, not even `ready`,
 * is there); `permission` is what the browser says about notifications.
 */
export function installDevice({
  subscription = null,
  shown = [],
  serviceWorker = true,
  permission = 'granted',
} = {}) {
  const registration = {
    pushManager: {
      getSubscription: vi.fn().mockResolvedValue(subscription),
      subscribe: vi.fn(),
    },
    getNotifications: vi.fn().mockResolvedValue(shown),
  };
  const getRegistration = vi.fn().mockResolvedValue(registration);
  vi.stubGlobal('navigator', {
    userAgent: 'Test Browser',
    ...(serviceWorker ? { serviceWorker: { getRegistration } } : {}),
  });
  const requestPermission = vi.fn();
  vi.stubGlobal('Notification', { permission, requestPermission });
  return { registration, getRegistration, subscription, shown, requestPermission };
}

export const shownMessage = () => ({ close: vi.fn() });
export const never = () => new Promise(() => {});
