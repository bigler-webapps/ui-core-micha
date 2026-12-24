// @vitest-environment jsdom
// The window and the provider's cache: what a page loads is what actions and live frames work
// on (reactions, edits, deletes), a page never overwrites what arrived while it was requested,
// and the position / loading rules of the window (jumps, catching up, failed pages).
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
import { MessagingProvider, useMessaging } from '../src/messaging/MessagingProvider';
import { mergePageMessage } from '../src/messaging/messageMerge';
import { newestAnnouncement } from '../src/messaging/PinnedAnnouncementBar';
import { overlayWindowMessages } from '../src/messaging/messageTimeline';
import { Thread } from '../src/messaging/Thread';

const DAY = new Date();
DAY.setHours(12, 0, 0, 0);
const at = (minutes) => new Date(DAY.getTime() + minutes * 60000).toISOString();
const AVA = { id: 2, display_name: 'Ava' };
function msg(id, minutes, extra = {}) {
  return { id, conversation_id: 'c1', kind: 'chat', body: `Text ${id}`, sender: AVA, created_at: at(minutes), ...extra };
}
function page(results, extra = {}) {
  return { results, has_older: false, has_newer: false, older_cursor: null, newer_cursor: null, ...extra };
}
function deferred() {
  let resolve; let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
function makeApi({ detail = {}, latest = page([msg('m1', 1), msg('m2', 2), msg('m3', 3)]), overrides = {} } = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    getConversation: vi.fn().mockImplementation(async (id) => ({ id, kind: 'group', is_member: true, first_unread_message_id: null, ...detail })),
    listMessages: vi.fn().mockImplementation(async (_id, options = {}) => (options.latest ? latest : page([]))),
    markConversationRead: vi.fn().mockResolvedValue({}),
    getReadStatus: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}
function tree(api, conversationId = 'c1', extra = null) {
  return <AuthContext.Provider value={{ user: { id: 1 } }}><MessagingProvider api={api} active={false}><Thread conversationId={conversationId} />{extra}</MessagingProvider></AuthContext.Provider>;
}
const renderThread = (api, extra) => render(tree(api, 'c1', extra));
const ids = () => [...document.querySelectorAll('article[data-message-id]')].map((node) => node.getAttribute('data-message-id'));
const region = () => screen.getByRole('region', { name: 'MessagingThread.TIMELINE' });
// A scroll event near the top of the timeline.
const scrollUp = () => { region().scrollTop = 0; fireEvent.scroll(region()); };
const toggle = (emoji, count) => `MessagingReactions.TOGGLE:${JSON.stringify({ emoji, count })}`;
const quote = (id, excerpt) => ({ id, sender: AVA, excerpt });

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

describe('messages the window loaded live in the provider cache', () => {
  const reactions = () => [{ emoji: '👍', count: 2, reacted: true }, { emoji: '❤️', count: 1, reacted: false }];

  it('takes the own thumb back on a loaded message and keeps the other chips', async () => {
    const api = makeApi({ latest: page([msg('m1', 1, { reactions: reactions() })]), overrides: { removeReaction: vi.fn().mockResolvedValue(undefined) } });
    renderThread(api);
    fireEvent.click(await screen.findByLabelText(toggle('👍', 2)));
    await waitFor(() => expect(screen.getByLabelText(toggle('👍', 1))).toBeTruthy());
    expect(screen.getByLabelText(toggle('❤️', 1))).toBeTruthy();
    expect(api.removeReaction).toHaveBeenCalledWith('m1', '👍');
  });

  it('puts the thumb back when taking it back fails', async () => {
    const answer = deferred();
    const api = makeApi({ latest: page([msg('m1', 1, { reactions: reactions() })]), overrides: { removeReaction: vi.fn(() => answer.promise) } });
    renderThread(api);
    fireEvent.click(await screen.findByLabelText(toggle('👍', 2)));
    await screen.findByLabelText(toggle('👍', 1));
    expect(screen.getByLabelText(toggle('❤️', 1))).toBeTruthy();
    await act(async () => { answer.reject(new Error('boom')); });
    await waitFor(() => expect(screen.getByLabelText(toggle('👍', 2)).getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByLabelText(toggle('❤️', 1))).toBeTruthy();
  });

  it('keeps the own mark through a live reaction frame, so it can be taken back', async () => {
    const api = makeApi({ latest: page([msg('m1', 1, { reactions: [{ emoji: '👍', count: 1, reacted: true }] })]), overrides: { removeReaction: vi.fn().mockResolvedValue(undefined) } });
    renderThread(api);
    await screen.findByLabelText(toggle('👍', 1));
    sendFrame({ type: 'reaction', conversation_id: 'c1', message_id: 'm1', reactions: [{ emoji: '👍', count: 2 }] });
    const chip = await screen.findByLabelText(toggle('👍', 2));
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    await waitFor(() => expect(api.removeReaction).toHaveBeenCalledWith('m1', '👍'));
  });

  it('keeps the own reaction mark when a message_edited frame arrives', async () => {
    const api = makeApi({ latest: page([msg('m1', 1, { reactions: [{ emoji: '👍', count: 1, reacted: true }] })]) });
    renderThread(api);
    await screen.findByLabelText(toggle('👍', 1));
    sendFrame({ type: 'message_edited', conversation_id: 'c1', message_id: 'm1', message: { id: 'm1', body: 'Edited', reactions: [{ emoji: '👍', count: 1 }] } });
    await screen.findByText('Edited');
    expect(screen.getByLabelText(toggle('👍', 1)).getAttribute('aria-pressed')).toBe('true');
  });

  it('lets a delete frame that arrives during a slow page request win over the page', async () => {
    const slow = deferred();
    const api = makeApi({ overrides: { listMessages: vi.fn(() => slow.promise) } });
    renderThread(api);
    await waitFor(() => expect(api.listMessages).toHaveBeenCalled());
    sendFrame({ type: 'message_deleted', conversation_id: 'c1', message_id: 'm1', deleted_at: at(5), deleted_by: 2 });
    await act(async () => { slow.resolve(page([msg('m1', 1), msg('m2', 2)])); });
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    expect(screen.queryByText('Text m1')).toBeNull();
    expect(screen.getByText('Text m2')).toBeTruthy();
  });

  it('merges a page against the entry as it was when the page was requested', () => {
    const fromPage = { id: 'm1', body: 'old', reactions: [{ emoji: '👍', count: 2, reacted: true }], thread_last_read_at: 't1' };
    const unchanged = { id: 'm1', body: 'cached' };
    expect(mergePageMessage(unchanged, fromPage, unchanged).body).toBe('old');
    const newer = { id: 'm1', body: 'edited', reactions: [{ emoji: '👍', count: 3 }] };
    const merged = mergePageMessage(newer, fromPage, undefined);
    expect(merged.body).toBe('edited');
    expect(merged.reactions).toEqual([{ emoji: '👍', count: 3, reacted: true }]);
    expect(merged.thread_last_read_at).toBe('t1');
  });

  it('hands out the same message object on every render while nothing changed', () => {
    const windowMessage = msg('m1', 1);
    const cached = { ...windowMessage, reactions: [] };
    const state = { byId: { m1: windowMessage }, hasNewer: false };
    const first = overlayWindowMessages(state, { m1: cached }, 'c1').messages[0];
    expect(overlayWindowMessages(state, { m1: cached }, 'c1').messages[0]).toBe(first);
    expect(first).toBe(cached);
    expect(overlayWindowMessages(state, {}, 'c1').messages[0]).toBe(windowMessage);
  });

  it('judges an announcement by the copy the timeline shows, not by a stale cached one', () => {
    const shown = { id: 'a1', kind: 'announcement', title: 'T', body: 'B', created_at: at(1), deleted_at: at(2), conversation_id: 'c1' };
    const stale = { ...shown, deleted_at: null };
    expect(newestAnnouncement({ messages: [shown], cacheMessages: { a1: stale }, conversationId: 'c1' })).toBeNull();
  });
});

describe('position and loading of the window', () => {
  const olderLatest = () => page([msg('m1', 1), msg('m2', 2), msg('m3', 3, { quote: quote('far', 'far text') })], { has_older: true, older_cursor: 'oc' });

  it('resets the older spinner when a jump overtakes the request and then fails', async () => {
    const slow = deferred();
    const api = makeApi({ latest: olderLatest() });
    api.listMessages.mockImplementation(async (_id, options = {}) => {
      if (options.before) return slow.promise;
      if (options.around) throw new Error('gone');
      return olderLatest();
    });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    scrollUp();
    await screen.findByLabelText('MessagingThread.LOADING');
    fireEvent.click(screen.getByRole('button', { name: /far text/ }));
    await screen.findByText('MessagingThread.JUMP_ERROR');
    expect(screen.getByText('MessagingThread.LOAD_OLDER').closest('button').disabled).toBe(false);
  });

  it('starts nothing while a jump is in flight: no older page on scroll, no catch-up on reconnect', async () => {
    const jump = deferred();
    const api = makeApi({ latest: olderLatest() });
    api.listMessages.mockImplementation(async (_id, options = {}) => (options.around ? jump.promise : olderLatest()));
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    fireEvent.click(screen.getByRole('button', { name: /far text/ }));
    await waitFor(() => expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ around: 'far' })));
    const calls = api.listMessages.mock.calls.length;
    scrollUp();
    await reconnect();
    expect(api.listMessages.mock.calls.length).toBe(calls);
    await act(async () => { jump.resolve(page([msg('f1', 0), msg('far', 1)], { has_newer: true, newer_cursor: 'x' })); });
    await waitFor(() => expect(ids()).toEqual(['f1', 'far']));
  });

  it('forgets an earlier failed jump after a later jump to a loaded message', async () => {
    const latest = page([msg('m1', 1), msg('m2', 2, { quote: quote('m1', 'near text') }), msg('m3', 3, { quote: quote('far', 'far text') })]);
    const api = makeApi({ latest });
    api.listMessages.mockImplementation(async (_id, options = {}) => { if (options.around) throw new Error('gone'); return latest; });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    fireEvent.click(screen.getByRole('button', { name: /far text/ }));
    await screen.findByText('MessagingThread.JUMP_ERROR');
    fireEvent.click(screen.getByRole('button', { name: /near text/ }));
    await waitFor(() => expect(screen.queryByText('MessagingThread.JUMP_ERROR')).toBeNull());
  });

  it('counts a failed catch-up as a hole: older messages can be loaded and no live message is placed behind it', async () => {
    const latest = page([msg('m1', 1), msg('m2', 2)], { newer_cursor: 'nc' });
    const api = makeApi({ latest });
    let afterCalls = 0;
    api.listMessages.mockImplementation(async (_id, options = {}) => {
      if (options.after) { afterCalls += 1; if (afterCalls === 1) throw new Error('offline'); return page([msg('m5', 5)]); }
      return latest;
    });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    await reconnect();
    const button = await screen.findByText('MessagingThread.LOAD_NEWER');
    sendFrame({ type: 'message', conversation_id: 'c1', message: msg('m9', 9) });
    expect(ids()).toEqual(['m1', 'm2']);
    fireEvent.click(button);
    await waitFor(() => expect(ids()).toContain('m5'));
  });

  it('reads on downward from a window with newer messages and places no live message across the gap', async () => {
    const around = page([msg('m1', 1), msg('m2', 2), msg('m3', 3)], { has_newer: true, newer_cursor: 'nc' });
    const api = makeApi({ detail: { first_unread_message_id: 'm2' } });
    api.listMessages.mockImplementation(async (_id, options = {}) => (options.after ? page([msg('m4', 4)]) : around));
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    sendFrame({ type: 'message', conversation_id: 'c1', message: msg('m9', 9) });
    expect(ids()).toEqual(['m1', 'm2', 'm3']);
    fireEvent.click(screen.getByText('MessagingThread.LOAD_NEWER'));
    await waitFor(() => expect(ids()).toContain('m4'));
    expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ after: 'nc' }));
  });

  it('takes an own send from a window with newer messages to the end', async () => {
    const around = page([msg('m1', 1), msg('m2', 2)], { has_newer: true, newer_cursor: 'nc' });
    const end = page([msg('m7', 7), msg('sent', 8, { client_request_id: 'r1', sender: { id: 1, display_name: 'Me' } })]);
    const api = makeApi({ detail: { first_unread_message_id: 'm1' }, overrides: { createMessage: vi.fn().mockResolvedValue({ id: 'sent', conversation_id: 'c1', client_request_id: 'r1' }) } });
    api.listMessages.mockImplementation(async (_id, options = {}) => (options.latest ? end : around));
    function Sender() { const { sendMessage } = useMessaging(); return <button type="button" onClick={() => sendMessage('c1', { body: 'hi' }, { clientRequestId: 'r1' })}>send</button>; }
    renderThread(api, <Sender />);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    fireEvent.click(screen.getByText('send'));
    await waitFor(() => expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ latest: true })));
    await waitFor(() => expect(ids()).toContain('m7'));
  });

  it('drops a page of the previous chat that answers after the chat changed', async () => {
    const slow = deferred();
    const api = makeApi();
    api.listMessages.mockImplementation(async (id, options = {}) => {
      if (id === 'c2') return page([msg('n1', 1, { conversation_id: 'c2' })]);
      return options.before ? slow.promise : page([msg('m1', 1), msg('m2', 2)], { has_older: true, older_cursor: 'oc' });
    });
    const { rerender } = renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2']));
    scrollUp();
    await waitFor(() => expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ before: 'oc' })));
    rerender(tree(api, 'c2'));
    await waitFor(() => expect(ids()).toEqual(['n1']));
    await act(async () => { slow.resolve(page([msg('old', 0)])); });
    expect(ids()).toEqual(['n1']);
  });

  it('asks again for older messages only by the button after a failed page, not on every scroll', async () => {
    const api = makeApi({ latest: olderLatest() });
    api.listMessages.mockImplementation(async (_id, options = {}) => { if (options.before) throw new Error('offline'); return olderLatest(); });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    const beforeCalls = () => api.listMessages.mock.calls.filter(([, options]) => options?.before).length;
    scrollUp();
    await screen.findByText('MessagingThread.LOAD_OLDER_ERROR');
    scrollUp();
    scrollUp();
    expect(beforeCalls()).toBe(1);
    fireEvent.click(screen.getByText('MessagingThread.LOAD_OLDER'));
    await waitFor(() => expect(beforeCalls()).toBe(2));
  });

  it('offers the earlier pages of a chat that was empty when opened and filled up during a break', async () => {
    const filled = page([msg('m51', 51), msg('m52', 52)], { has_older: true, older_cursor: 'oc' });
    const api = makeApi();
    api.listMessages.mockResolvedValueOnce(page([])).mockResolvedValue(filled);
    renderThread(api);
    await screen.findByText('MessagingThread.EMPTY');
    await reconnect();
    await waitFor(() => expect(ids()).toEqual(['m51', 'm52']));
    expect(screen.getByText('MessagingThread.LOAD_OLDER')).toBeTruthy();
  });

  it('opens the next chat at the end after scrolling up in the previous one (server without windows)', async () => {
    const api = makeApi();
    api.listMessages.mockImplementation(async (id) => ({ results: [1, 2, 3].map((n) => msg(`${id}-${n}`, n, { conversation_id: id })), next_cursor: null }));
    const { rerender } = renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['c1-1', 'c1-2', 'c1-3']));
    scrollUp();
    rerender(tree(api, 'c2'));
    await waitFor(() => expect(ids()).toEqual(['c2-1', 'c2-2', 'c2-3']));
    expect(region().scrollTop).toBe(300);
  });
});

describe('breaks, late answers and another person', () => {
  it('keeps following a chat without belonging after one failed catch-up', async () => {
    const latest = page([msg('m1', 1)], { newer_cursor: 'nc' });
    const api = makeApi({ detail: { is_member: false }, latest });
    let afterCalls = 0;
    api.listMessages.mockImplementation(async (_id, options = {}) => {
      if (options.after) { afterCalls += 1; if (afterCalls === 1) throw new Error('offline'); return page([msg('m5', 5)]); }
      return latest;
    });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1']));
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await screen.findByText('MessagingThread.LOAD_NEWER');
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await waitFor(() => expect(ids()).toEqual(['m1', 'm5']));
    expect(screen.queryByText('MessagingThread.LOAD_NEWER')).toBeNull();
  });

  it('keeps the own thumb of the page when a live reaction arrived while the page was loading', async () => {
    const slow = deferred();
    const api = makeApi({ overrides: { removeReaction: vi.fn().mockResolvedValue(undefined), addReaction: vi.fn().mockResolvedValue({}) } });
    api.listMessages.mockImplementation(() => slow.promise);
    renderThread(api);
    await waitFor(() => expect(api.listMessages).toHaveBeenCalled());
    sendFrame({ type: 'reaction', conversation_id: 'c1', message_id: 'm1', reactions: [{ emoji: '👍', count: 2 }] });
    await act(async () => { slow.resolve(page([msg('m1', 1, { reactions: [{ emoji: '👍', count: 2, reacted: true }] })])); });
    fireEvent.click(await screen.findByLabelText(toggle('👍', 2)));
    await waitFor(() => expect(api.removeReaction).toHaveBeenCalledWith('m1', '👍'));
    expect(api.addReaction).not.toHaveBeenCalled();
  });

  it('shows nothing of the previous person after another one signed in', async () => {
    const api = makeApi();
    const own = (userId) => <AuthContext.Provider value={{ user: { id: userId } }}><MessagingProvider api={api} active={false}><Thread conversationId="c1" /></MessagingProvider></AuthContext.Provider>;
    const { rerender } = render(own(1));
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    api.listMessages.mockResolvedValue(page([msg('p1', 1)]));
    rerender(own(7));
    expect(ids()).not.toContain('m1');
    await waitFor(() => expect(ids()).toEqual(['p1']));
  });

  it('remembers the gap when a jump cuts off a catch-up and fails', async () => {
    const latest = page([msg('m2', 2), msg('m3', 3, { quote: quote('m0', 'Early') })], { newer_cursor: 'nc' });
    const api = makeApi({ latest });
    api.listMessages.mockImplementation((_id, options = {}) => {
      if (options.after) return new Promise(() => {});
      if (options.around) return Promise.reject(new Error('offline'));
      return Promise.resolve(latest);
    });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m2', 'm3']));
    await reconnect();
    fireEvent.click(screen.getByRole('button', { name: /Early/ }));
    await screen.findByText('MessagingThread.LOAD_NEWER');
    sendFrame({ type: 'message', conversation_id: 'c1', message: msg('m9', 9) });
    expect(ids()).toEqual(['m2', 'm3']);
  });

  it('asks an older server again for older messages only by the button after a failed page', async () => {
    const api = makeApi();
    api.listMessages.mockImplementation(async (_id, options = {}) => {
      if (options.cursor) throw new Error('offline');
      return { results: [1, 2, 3].map((n) => msg(`m${n}`, n)), next_cursor: 'oc' };
    });
    renderThread(api);
    await waitFor(() => expect(ids()).toEqual(['m1', 'm2', 'm3']));
    const olderCalls = () => api.listMessages.mock.calls.filter(([, options]) => options?.cursor).length;
    await act(async () => { scrollUp(); });
    await act(async () => { scrollUp(); scrollUp(); });
    expect(olderCalls()).toBe(1);
    await act(async () => { fireEvent.click(screen.getByText('MessagingThread.LOAD_OLDER')); });
    expect(olderCalls()).toBe(2);
  });
});
