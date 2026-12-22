// @vitest-environment jsdom
import React from 'react';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { notificationsTranslations } from '../src/i18n/notificationsTranslations';

const notifications = vi.hoisted(() => ({ useNotifications: vi.fn() }));
vi.mock('../src/notifications/NotificationsProvider', () => notifications);

import { NotificationBell } from '../src/notifications/NotificationBell';

const NOW = new Date(2026, 2, 20, 12);
const daysAgo = (days) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() - days);
  return date.toISOString();
};
const format = (locale, date, timeStyle) => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle }).format(date);
const entry = (id, title, extra = {}) => ({
  id, notification_id: id * 10, seen: true, category: 'messaging', content: { title_key: title }, ...extra,
});
const todo = entry(1, 'Pay the fee', { seen: false, category: 'todo', due: '2026-03-01', context: 'Summer camp' });
const news = entry(2, 'New message', { created_at: daysAgo(0) });

let state;
async function open(props = { grouped: true }, lng = 'en') {
  const i18n = i18next.createInstance();
  const resources = Object.fromEntries(['de', 'en'].map((locale) => [locale, {
    translation: Object.fromEntries(Object.entries(notificationsTranslations).map(([key, value]) => [key, value[locale]])),
  }]));
  await i18n.init({ lng, resources, keySeparator: false, interpolation: { escapeValue: false } });
  notifications.useNotifications.mockImplementation(() => state);
  const ui = () => <I18nextProvider i18n={i18n}><NotificationBell {...props} /></I18nextProvider>;
  const view = render(ui());
  fireEvent.click(screen.getByRole('button'));
  return { rerender: () => view.rerender(ui()) };
}
const headings = () => screen.queryAllByRole('heading', { level: 3 }).map((node) => node.textContent);

beforeEach(() => {
  // Only the date is faked, so timers and waitFor keep running.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  state = { notifications: [todo, news], unreadCount: 1, markSeen: vi.fn(), refresh: vi.fn().mockResolvedValue({}) };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('grouped notification bell', () => {
  it('announces both groups as headings and marks only unread entries', async () => {
    await open();
    expect(headings()).toEqual(['To do', 'New']);
    const reminder = screen.getByRole('button', { name: /Pay the fee/ });
    expect(within(reminder).getByText('Unread')).toBeTruthy();
    expect(within(reminder).getByText('Summer camp')).toBeTruthy();
    expect(within(screen.getByRole('button', { name: /New message/ })).queryByText('Unread')).toBeNull();
    expect(state.refresh).not.toHaveBeenCalled();
  });

  it('leaves out an empty group', async () => {
    state.notifications = [news];
    await open();
    expect(headings()).toEqual(['New']);
    cleanup();
    state.notifications = [todo];
    await open();
    expect(headings()).toEqual(['To do']);
  });

  it.each([
    ['en', 'Due on', 'Today', 'Yesterday'],
    ['de', 'Fällig am', 'Heute', 'Gestern'],
  ])('shows due dates and ages in %s', async (locale, due, today, yesterday) => {
    state.notifications = [
      todo,
      entry(2, 'a', { created_at: daysAgo(0) }),
      entry(3, 'b', { created_at: daysAgo(1) }),
      entry(4, 'c', { created_at: daysAgo(9) }),
      entry(5, 'd', { category: 'todo', due: 'next week' }),
      entry(6, 'e', { category: 'todo', due: '2026-03-05T12:00:00Z' }),
    ];
    await open({ grouped: true }, locale);
    expect(screen.getByText(`${due} ${format(locale, new Date(2026, 2, 1))}`)).toBeTruthy();
    expect(screen.getByText(today)).toBeTruthy();
    expect(screen.getByText(yesterday)).toBeTruthy();
    expect(screen.getByText(format(locale, new Date(daysAgo(9))))).toBeTruthy();
    expect(screen.getByText('next week')).toBeTruthy();
    expect(screen.getByText(`${due} ${format(locale, new Date('2026-03-05T12:00:00Z'), 'short')}`)).toBeTruthy();
  });

  it('formats a due datetime written with a space like the T form', async () => {
    state.notifications = [
      entry(2, 'a', { category: 'todo', due: '2026-03-05 12:00' }),
      entry(3, 'b', { category: 'todo', due: '2026-03-05T12:00' }),
    ];
    await open();
    expect(screen.getAllByText(`Due on ${format('en', new Date(2026, 2, 5, 12), 'short')}`)).toHaveLength(2);
  });

  it('marks all entries as read from the grouped panel', async () => {
    state = { ...state, canMarkAll: true, markAllSeen: vi.fn() };
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));
    expect(state.markAllSeen).toHaveBeenCalledOnce();
    expect(state.markSeen).not.toHaveBeenCalled();
  });

  it('offers more pages instead of claiming to be up to date without entries', async () => {
    state = { ...state, notifications: [], hasMore: true, loadMore: vi.fn() };
    await open();
    expect(screen.queryByText('You are all caught up.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
  });

  it('shows the title alone for an entry without context and dates', async () => {
    state.notifications = [entry(3, 'Bare')];
    await open();
    expect(screen.getByRole('button', { name: 'Bare' }).textContent).toBe('Bare');
  });

  it('reloads for a live entry and reads due and context from its content', async () => {
    const live = { id: 9, notification_id: 90, seen: false, content: { title_key: 'Live', due: '2026-03-02', context: 'Live context' } };
    state.notifications = [live];
    const view = await open();
    expect(state.refresh).toHaveBeenCalledOnce();
    expect(screen.getByText('Live context')).toBeTruthy();
    state = { ...state, notifications: [{ ...live, category: 'todo' }] };
    view.rerender();
    expect(headings()).toEqual(['To do']);
  });

  it('leads to the settings with the gear and closes', async () => {
    const onOpenSettings = vi.fn();
    await open({ grouped: true, onOpenSettings });
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Notification settings' }));
    expect(onOpenSettings).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    cleanup();
    await open();
    expect(screen.queryByRole('button', { name: 'Notification settings' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('closes with Escape and marks and follows a selected entry', async () => {
    const resolveLink = vi.fn();
    state.notifications = [{ ...todo, content: { title_key: 'Pay the fee', link: '/fee' } }];
    await open({ grouped: true, resolveLink });
    fireEvent.click(screen.getByRole('button', { name: /Pay the fee/ }));
    expect(state.markSeen).toHaveBeenCalledWith([1]);
    expect(resolveLink).toHaveBeenCalledWith('/fee');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    cleanup();
    await open();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says the person is up to date without entries', async () => {
    state.notifications = [];
    await open();
    expect(screen.getByText('You are all caught up.')).toBeTruthy();
    expect(headings()).toEqual([]);
  });

  it('loads further pages and reports a failure instead of claiming to be up to date', async () => {
    state = { ...state, hasMore: true, loadMore: vi.fn() };
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(state.loadMore).toHaveBeenCalledOnce();
    cleanup();
    state = { ...state, notifications: [], hasMore: false, feedError: true };
    await open();
    expect(screen.getByRole('alert').textContent).toBe('Could not load notifications.');
    expect(screen.queryByText('You are all caught up.')).toBeNull();
  });
});
