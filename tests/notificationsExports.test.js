import { describe, expect, it } from 'vitest';

import {
  NotificationSettings,
  NotificationBell,
  PopupSurface,
  getNotificationPreferences,
  getVapidPublicKey,
  listPushSubscriptions,
  notificationsTranslations,
  patchNotificationPreferences,
  removePushSubscription,
  savePushSubscription,
  urlBase64ToUint8Array,
} from '../src/index';

// Keys used by the grouped bell panel, the feed controls, the date line and the short settings.
const BELL_KEYS = [
  'TITLE', 'SETTINGS', 'CLOSE', 'ENTRY_UNREAD', 'MARK_ERROR', 'UP_TO_DATE', 'GROUP_TODO', 'GROUP_NEW',
  'MARK_ALL', 'MARK_LOADED', 'LOAD_ERROR', 'RETRY', 'LOADING', 'LOAD_MORE', 'END', 'DUE', 'TODAY', 'YESTERDAY',
].map((key) => `NotificationBell.${key}`);
const SETTINGS_KEYS = [
  'SELECT_APP', 'SELECT_PUSH', 'SELECT_EMAIL', 'SELECT_BOTH', 'SAVED', 'PUSH_TURN_ON', 'PUSH_OFF_HINT',
  'IOS_HINT', 'PUSH_NOT_SUPPORTED', 'PUSH_BLOCKED', 'PUSH_PREVIEW_LABEL', 'PUSH_PREVIEW_HINT', 'RETRY',
  'LOAD_ERROR', 'MATRIX_LOAD_ERROR', 'SAVE_ERROR', 'PUSH_DENIED', 'PUSH_CONFLICT', 'PUSH_ERROR',
].map((key) => `NotificationSettings.${key}`);
const LOCALES = ['de', 'fr', 'en', 'sw'];

describe('notification barrel exports', () => {
  it('preserves legacy notification exports and translations', () => {
    [
      NotificationSettings,
      getNotificationPreferences,
      patchNotificationPreferences,
      getVapidPublicKey,
      listPushSubscriptions,
      savePushSubscription,
      removePushSubscription,
      urlBase64ToUint8Array,
      notificationsTranslations,
    ].forEach((value) => expect(value).toBeDefined());
  });

  it('exports the settings and the bell with translations in every language', () => {
    expect(typeof NotificationSettings).toBe('function');
    expect(typeof NotificationBell).toBe('function');
    Object.values(notificationsTranslations).forEach((entry) => {
      ['de', 'fr', 'en', 'sw'].forEach((locale) => expect(entry[locale]).toBeTruthy());
    });
  });

  it('translates every key of the grouped bell and the short settings', () => {
    [...BELL_KEYS, ...SETTINGS_KEYS].forEach((key) => {
      LOCALES.forEach((locale) => expect(notificationsTranslations[key]?.[locale], `${key} ${locale}`).toBeTruthy());
    });
    LOCALES.forEach((locale) => expect(notificationsTranslations['NotificationBell.DUE'][locale]).toContain('{{date}}'));
  });

  it('additively exports the NOTIF-12 popup surface', () => {
    expect(PopupSurface).toBeDefined();
  });
});
