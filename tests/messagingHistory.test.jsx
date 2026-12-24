// @vitest-environment jsdom
// The course of a chat: opening, older pages, quotes, reading position, break of the
// connection, a chat without belonging, and the older server (F01-F03, F12, F13, F15).
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => (options && Object.keys(options).length ? `${key}:${JSON.stringify(options)}` : key), i18n: { language: 'en' } }) }));

const frameHandlers = [];
const reconnectHandlers = new Set();
const realtime = {
  subscribe: (envelope, handler) => { const entry = { envelope, handler }; frameHandlers.push(entry); return () => { frameHandlers.splice(frameHandlers.indexOf(entry), 1); }; },
  onReconnect: (handler) => { reconnectHandlers.add(handler); return () => reconnectHandlers.delete(handler); },
};
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => realtime }));
function sendFrame(frame) { act(() => { frameHandlers.filter((entry) => entry.envelope === 'messaging').forEach((entry) => entry.handler(frame)); }); }
async function reconnect() { await act(async () => { reconnectHandlers.forEach((handler) => handler()); }); }

import { AuthContext } from '../src/auth/AuthContext';
import { MessagingProvider } from '../src/messaging/MessagingProvider';
import { Thread } from '../src/messaging/Thread';

const DAY = new Date();
DAY.setHours(12, 0, 0, 0);
const at = (minutes) => new Date(DAY.getTime() + minutes * 60000).toISOString();
const YESTERDAY = new Date(DAY.getTime() - 24 * 3600000).toISOString();
const AVA = { id: 2, display_name: 'Ava' };
const BO = { id: 3, display_name: 'Bo' };
function msg(id, minutes, extra = {}) {
  return { id, conversation_id: 'c1', kind: 'chat', body: `Text ${id}`, sender: AVA, created_at: at(minutes), ...extra };
}
function page(results, extra = {}) {
  return { results, has_older: false, has_newer: false, older_cursor: null, newer_cursor: null, ...extra };
}
// A server with windows. `listMessages` answers by the option it is called with.
function makeApi({ detail = {}, latest = page([msg('m1', 1), msg('m2', 2), msg('m3', 3)]), overrides = {} } = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    getConversation: vi.fn().mockResolvedValue({ id: 'c1', kind: 'group', is_member: true, first_unread_message_id: null, ...detail }),
    listMessages: vi.fn().mockImplementation(async (_id, options = {}) => (options.latest ? latest : page([]))),
    markConversationRead: vi.fn().mockResolvedValue({}),
    getReadStatus: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}
function renderThread(api, props = {}) {
  return render(<AuthContext.Provider value={{ user: { id: 1 } }}><MessagingProvider api={api} active={false}><Thread conversationId="c1" {...props} /></MessagingProvider></AuthContext.Provider>);
}
const articles = () => [...document.querySelectorAll('article[data-message-id]')];
const ids = () => articles().map((node) => node.getAttribute('data-message-id'));
const region = () => screen.getByRole('region', { name: 'MessagingThread.TIMELINE' });

// jsdom has no layout: every message is 100px high, the region is 100px tall.
const protoRect = Element.prototype.getBoundingClientRect;
const heightDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight');
const clientDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
function isRegion(node) { return node.getAttribute?.('aria-label') === 'MessagingThread.TIMELINE'; }
beforeEach(() => {
  Element.prototype.getBoundingClientRect = function rect() {
    const box = (top, height) => ({ top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON() {} });
    if (isRegion(this)) return box(0, 100);
    if (this.hasAttribute?.('data-message-id')) {
      const host = this.closest('[aria-label="MessagingThread.TIMELINE"]');
      const index = [...host.querySelectorAll('[data-message-id]')].indexOf(this);
      return box(index * 100 - host.scrollTop, 100);
    }
    return box(0, 0);
  };
  Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get() { return isRegion(this) ? this.querySelectorAll('[data-message-id]').length * 100 : 0; } });
  Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get() { return isRegion(this) ? 100 : 0; } });
});
afterEach(() => {
  cleanup();
  frameHandlers.length = 0;
  reconnectHandlers.clear();
  Element.prototype.getBoundingClientRect = protoRect;
  Object.defineProperty(Element.prototype, 'scrollHeight', heightDescriptor);
  Object.defineProperty(Element.prototype, 'clientHeight', clientDescriptor);
});

describe('opening a chat (F01)', () => {
  it('opens at the end when nothing is new, with no marker and no lines between messages', async () => {
    const api = makeApi();
    const { container } = renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ latest: true }));
    expect(screen.queryByText('MessagingThread.NEW_MARKER')).toBeNull();
    expect(container.querySelector('hr, .MuiDivider-root')).toBeNull();
    expect(region().scrollTop).toBe(300);
  });

  it('opens at the first new message, marked Neu', async () => {
    const around = page([msg('m1', 1), msg('m2', 2), msg('m3', 3)], { has_older: true, older_cursor: 'oc' });
    const api = makeApi({ detail: { first_unread_message_id: 'm2' }, overrides: { listMessages: vi.fn().mockResolvedValue(around) } });
    renderThread(api);
    await waitFor(() => expect(screen.getByText('MessagingThread.NEW_MARKER')).toBeTruthy());
    expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ around: 'm2' }));
    // The marker stands directly before the first new message.
    const marker = document.querySelector('[data-new-marker]');
    expect(marker.compareDocumentPosition(document.querySelector('[data-message-id="m2"]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(marker.compareDocumentPosition(document.querySelector('[data-message-id="m1"]')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('shows days as small headings by word, also above the first day, and prints a name once per run', async () => {
    const latest = page([msg('y1', 0, { sender: BO, created_at: YESTERDAY }), msg('a1', 1), msg('a2', 2), msg('a3', 3), msg('b1', 4, { sender: BO })]);
    renderThread(makeApi({ latest }));
    await waitFor(() => expect(ids().length).toBe(5));
    const headings = screen.getAllByTestId('day-separator');
    expect(headings.map((node) => node.textContent)).toEqual(['MessagingThread.YESTERDAY', 'MessagingThread.TODAY']);
    expect(headings[0].compareDocumentPosition(document.querySelector('[data-message-id="y1"]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByText('Ava').length).toBe(1);
    expect(screen.getAllByText('Bo').length).toBe(2);
  });

  it('puts own messages on the right and shows no name for them', async () => {
    renderThread(makeApi({ latest: page([msg('o1', 1, { sender: { id: 1, display_name: 'Me' } }), msg('m1', 2)]) }));
    await waitFor(() => expect(ids().length).toBe(2));
    expect(document.querySelector('[data-message-id="o1"]').getAttribute('data-message-side')).toBe('own');
    expect(document.querySelector('[data-message-id="m1"]').getAttribute('data-message-side')).toBe('incoming');
    expect(screen.queryByText('Me')).toBeNull();
  });

  it('loads older messages on request without moving what is read', async () => {
    const latest = page([msg('m3', 3), msg('m4', 4), msg('m5', 5)], { has_older: true, older_cursor: 'oc' });
    const older = page([msg('m1', 1), msg('m2', 2)]);
    const api = makeApi({ latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => (options.before ? older : latest));
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m3', 'm4', 'm5']));
    // Reading m4: scrolled by one message. The scroll event remembers the place.
    region().scrollTop = 100;
    fireEvent.scroll(region());
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']));
    expect(api.listMessages.mock.calls.filter(([, options]) => options?.before === 'oc').length).toBe(1);
    // Two messages were put above: the place moves by exactly their height.
    expect(region().scrollTop).toBe(300);
    expect(screen.queryByText('MessagingThread.LOAD_OLDER')).toBeNull();
  });

  it('shows a failed older page with a way to try again', async () => {
    const latest = page([msg('m3', 3)], { has_older: true, older_cursor: 'oc' });
    const api = makeApi({ latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => { if (options.before) throw new Error('down'); return latest; });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m3']));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingThread.LOAD_OLDER' }));
    await waitFor(() => expect(screen.getByText('MessagingThread.LOAD_OLDER_ERROR')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'MessagingThread.LOAD_OLDER' })).toBeTruthy();
  });
});

describe('reading position and new messages (F02)', () => {
  it('stays where it is and counts the new message for somebody who reads further up', async () => {
    renderThread(makeApi());
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    region().scrollTop = 100;
    fireEvent.scroll(region());
    sendFrame({ envelope: 'messaging', type: 'message', event_id: 'e1', conversation_id: 'c1', message: msg('m4', 60) });
    await waitFor(() => expect(ids()).toContain('m4'));
    expect(region().scrollTop).toBe(100);
    expect(screen.getByRole('button', { name: 'MessagingThread.NEW_MESSAGES:{"count":1}' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('MessagingThread.ANNOUNCE_NEW');
  });

  it('stays at the end, without a button, for somebody who is at the end', async () => {
    renderThread(makeApi());
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    sendFrame({ envelope: 'messaging', type: 'message', event_id: 'e1', conversation_id: 'c1', message: msg('m4', 60) });
    await waitFor(() => expect(ids()).toContain('m4'));
    expect(region().scrollTop).toBe(400);
    expect(screen.queryByRole('button', { name: /MessagingThread\.NEW_MESSAGES/ })).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('MessagingThread.ANNOUNCE_NEW');
  });
});

describe('answers with a quote (F03)', () => {
  const quoted = { id: 'm1', sender: AVA, excerpt: 'Original text' };
  const quoteName = 'MessagingThread.QUOTE_OPEN:{"sender":"Ava","text":"Original text"}';

  it('stands at its time with a quote, unfolds nothing, and can be answered like every message', async () => {
    const onReplyTargetChange = vi.fn();
    renderThread(makeApi({ latest: page([msg('m1', 1, { body: 'Original text' }), msg('m2', 2, { sender: BO, reply_to_id: 'm1', quote: quoted })]) }), { onReplyTargetChange });
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    expect(screen.getByRole('button', { name: quoteName })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /REPLIES/ })).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'MessagingActions.MENU' })[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingThread.REPLY' }));
    expect(onReplyTargetChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
  });

  it('leads to the quoted message and marks it for a moment when it is loaded', async () => {
    renderThread(makeApi({ latest: page([msg('m1', 1), msg('m2', 2, { sender: BO, quote: quoted })]) }));
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    fireEvent.click(screen.getByRole('button', { name: quoteName }));
    await waitFor(() => expect(document.querySelector('[data-message-id="m1"]').getAttribute('data-highlighted')).toBe('true'));
  });

  it('leads to a quoted message that was not loaded yet, by asking the server around it', async () => {
    const latest = page([msg('m9', 9, { sender: BO, quote: quoted })], { has_older: true, older_cursor: 'oc' });
    const around = page([msg('m1', 1), msg('m9', 9, { sender: BO, quote: quoted })]);
    const api = makeApi({ latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => (options.around === 'm1' ? around : latest));
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m9']));
    fireEvent.click(screen.getByRole('button', { name: quoteName }));
    await waitFor(() => expect(ids()).toEqual(['m1', 'm9']));
    expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ around: 'm1' }));
    await waitFor(() => expect(document.querySelector('[data-message-id="m1"]').getAttribute('data-highlighted')).toBe('true'));
  });

  it('says so when the quoted message cannot be reached', async () => {
    const latest = page([msg('m9', 9, { sender: BO, quote: quoted })], { has_older: true, older_cursor: 'oc' });
    const api = makeApi({ latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => { if (options.around) throw new Error('gone'); return latest; });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m9']));
    fireEvent.click(screen.getByRole('button', { name: quoteName }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('MessagingThread.JUMP_ERROR'));
    expect(ids()).toEqual(['m9']);
  });
});

describe('a chat of 1000 messages (F15)', () => {
  it('reads one page of 50 on opening, not the whole chat', async () => {
    const results = Array.from({ length: 50 }, (_, index) => msg(`m${951 + index}`, index));
    const api = makeApi({ latest: page(results, { has_older: true, older_cursor: 'oc' }) });
    renderThread(api);
    await waitFor(() => expect(articles().length).toBe(50));
    expect(api.listMessages).toHaveBeenCalledTimes(1);
    expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ latest: true, limit: 50 }));
  });
});

describe('connection (F13)', () => {
  it('says that the first load failed and offers to try again', async () => {
    const api = makeApi();
    const working = api.listMessages.getMockImplementation();
    api.listMessages.mockRejectedValueOnce(new Error('down'));
    renderThread(api);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('MessagingThread.LOAD_ERROR');
    api.listMessages.mockImplementation(working);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingThread.RETRY' }));
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('follows after a break without a gap and without a message twice', async () => {
    const latest = page([msg('m1', 1), msg('m2', 2)], { newer_cursor: 'nc' });
    const api = makeApi({ latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => {
      if (options.after === 'nc') return page([msg('m2', 2), msg('m3', 3), msg('m4', 4)], { newer_cursor: 'nc2' });
      return latest;
    });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    // m4 reached us live before the break was noticed: it must not show twice.
    sendFrame({ envelope: 'messaging', type: 'message', event_id: 'e4', conversation_id: 'c1', message: msg('m4', 4) });
    await reconnect();
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3', 'm4']));
    expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ after: 'nc' }));
  });
});

describe('a chat without belonging (F12)', () => {
  const detail = { is_member: false, first_unread_message_id: null };

  it('opens without an error, marks nothing read and counts nothing as new', async () => {
    const api = makeApi({ detail });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('MessagingThread.NEW_MARKER')).toBeNull();
    sendFrame({ envelope: 'messaging', type: 'message', event_id: 'e1', conversation_id: 'c1', message: msg('m4', 60) });
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });

  it('follows new messages by asking the server again, since no live updates come', async () => {
    const latest = page([msg('m1', 1)], { newer_cursor: 'nc' });
    const api = makeApi({ detail, latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => (options.after === 'nc' ? page([msg('m2', 2)], { newer_cursor: 'nc2' }) : latest));
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1']));
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });
});

describe('an older server (F17)', () => {
  it('works without windows: the provider reads the page and the answers stay behind a toggle', async () => {
    const results = [msg('m1', 1, { reply_count: 1 }), msg('m2', 2, { sender: BO, reply_to: 'm1' })];
    const api = makeApi({ overrides: { listMessages: vi.fn().mockResolvedValue({ results, next_cursor: null }), listThread: vi.fn().mockResolvedValue({ results: [] }), markThreadRead: vi.fn().mockResolvedValue({}) } });
    delete api.getConversation;
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1']));
    expect(screen.getByRole('button', { name: /MessagingThread\.SHOW_REPLIES/ })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(api.markConversationRead).toHaveBeenCalled());
  });
});
