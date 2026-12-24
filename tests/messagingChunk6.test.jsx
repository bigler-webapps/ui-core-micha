// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

// Thread.jsx (MSG-6f scope C) now subscribes to the messaging envelope
// independently of MessagingProvider's own subscription -- a Set of handlers,
// not a single captured variable, so frameHandler(...) still reaches every
// current subscriber, matching the real registry's multi-handler support.
let frameHandlers;
function frameHandler(frame) { frameHandlers.forEach((handler) => handler(frame)); }
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.count != null ? `${key}:${options.count}` : key, i18n: { language: 'en' } }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: (_envelope, handler) => { frameHandlers.add(handler); return () => frameHandlers.delete(handler); }, onReconnect: () => () => {} }) }));

import { Composer } from '../src/messaging/Composer';
import { ConversationList } from '../src/messaging/ConversationList';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { MessagingProvider } from '../src/messaging/MessagingProvider';
import { ReadTicks } from '../src/messaging/ReadTicks';
import { Thread } from '../src/messaging/Thread';

function makeApi(overrides = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }),
    listMessages: vi.fn().mockResolvedValue({ results: [] }),
    listThread: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    getReadStatus: vi.fn().mockResolvedValue({ all_read: false }),
    markConversationRead: vi.fn().mockResolvedValue({}), markThreadRead: vi.fn().mockResolvedValue({}),
    createPoll: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}

beforeEach(() => { frameHandlers = new Set(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); frameHandlers = new Set(); });

describe('MSG-3b chunk 6', () => {
  it('renders list times as clock time today, the word for yesterday, and the date before that', async () => {
    // Only Date is faked, so the waiting of the test library keeps working.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 6, 31, 12, 0, 0));
    const at = (...parts) => new Date(...parts).toISOString();
    const api = makeApi({ listConversations: vi.fn().mockResolvedValue({ results: [
      { id: 1, title: 'Today', last_message_at: at(2026, 6, 31, 9, 5) },
      { id: 2, title: 'Yesterday', last_message_at: at(2026, 6, 30, 22, 0) },
      { id: 3, title: 'Earlier', last_message_at: at(2026, 6, 20, 10, 0) },
    ] }) });
    render(<MessagingProvider api={api}><ConversationList /></MessagingProvider>);
    await screen.findByText('Today');
    const clock = new Date(2026, 6, 31, 9, 5).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
    expect(screen.getByText(clock)).toBeTruthy();
    expect(screen.getByText('MessagingThread.YESTERDAY')).toBeTruthy();
    expect(screen.getByText(new Date(2026, 6, 20).toLocaleDateString('en', { day: 'numeric', month: 'numeric' }))).toBeTruthy();
  });

  it('auto-scrolls only for active-conversation messages when the reader was near the bottom', async () => {
    const api = makeApi({ listConversations: vi.fn().mockResolvedValue({ results: [{ id: 1, kind: 'group' }] }), listMessages: vi.fn().mockResolvedValue({ results: [{ id: 1, conversation_id: 1, body: 'First' }] }) });
    render(<MessagingProvider api={api} activeConversationId={1}><Thread conversationId={1} /></MessagingProvider>);
    const timeline = await screen.findByLabelText('MessagingThread.TIMELINE');
    Object.defineProperties(timeline, { scrollHeight: { configurable: true, value: 1000 }, clientHeight: { configurable: true, value: 300 }, scrollTop: { configurable: true, writable: true, value: 690 } });
    fireEvent.scroll(timeline);
    frameHandler({ type: 'message', conversation_id: 1, message: { id: 2, body: 'Near bottom' } });
    // The timeline is placed by scrollTop: whoever was at the end is carried to the end.
    await waitFor(() => expect(timeline.scrollTop).toBe(1000));
    timeline.scrollTop = 100;
    fireEvent.scroll(timeline);
    frameHandler({ type: 'message', conversation_id: 1, message: { id: 3, body: 'Reading history' } });
    await screen.findByText('Reading history');
    expect(timeline.scrollTop).toBe(100);
  });

  it('renders announcement deep links only with a host handler and supplies its exact target', () => {
    const onAnnouncementLink = vi.fn();
    const message = { id: 3, kind: 'announcement', title: 'Notice', body: 'Read this', link_target: '/events/7' };
    const bubble = (props) => <MessagingProvider api={makeApi()} active={false}><MessageBubble {...props} /></MessagingProvider>;
    const view = render(bubble({ message, onAnnouncementLink }));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.OPEN_LINK' }));
    expect(onAnnouncementLink).toHaveBeenCalledWith('/events/7');
    view.rerender(bubble({ message }));
    expect(screen.queryByRole('button', { name: 'MessagingAnnouncement.OPEN_LINK' })).toBeNull();
    view.rerender(bubble({ message: { ...message, link_target: null }, onAnnouncementLink }));
    expect(screen.queryByRole('button', { name: 'MessagingAnnouncement.OPEN_LINK' })).toBeNull();
  });

  it('shows senders for group messages and suppresses them for direct messages', () => {
    const message = { id: 4, body: 'Hi', sender: { display_name: 'Ava' } };
    const bubble = (conversation) => <MessagingProvider api={makeApi()} active={false}><MessageBubble message={message} conversation={conversation} /></MessagingProvider>;
    const view = render(bubble({ kind: 'group' }));
    expect(screen.getByText('Ava')).toBeTruthy();
    view.rerender(bubble({ kind: 'direct' }));
    expect(screen.queryByText('Ava')).toBeNull();
  });

  it('opens receipt recipients by click for non-direct conversations with counts, and never exposes direct details', async () => {
    const api = makeApi({ getReadStatus: vi.fn().mockResolvedValue({ all_read: false, read_count: 1, recipient_count: 2, recipient_detail: [{ user_id: 1, display_name: 'Ava' }, { user_id: 2, display_name: 'Bo', last_read_at: '2026-08-01T10:00:00Z' }] }) });
    const view = render(<MessagingProvider api={api} active={false}><ReadTicks messageId={7} conversation={{ kind: 'group' }} /></MessagingProvider>);
    const detail = await screen.findByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL' });
    fireEvent.click(detail);
    expect(await screen.findByRole('dialog')).toBeTruthy();
    // Who has not read stands under the list of those who have not, who has read under the other one.
    const notRead = await screen.findByRole('region', { name: 'MessagingReadTicks.UNREAD_LIST:1' });
    const read = screen.getByRole('region', { name: 'MessagingReadTicks.READ_LIST:1' });
    expect(within(notRead).getByText('Ava')).toBeTruthy();
    expect(within(notRead).queryByText('Bo')).toBeNull();
    expect(within(read).getByText('Bo')).toBeTruthy();
    expect(within(read).queryByText('Ava')).toBeNull();
    view.unmount();
    api.getReadStatus.mockResolvedValue({ all_read: false, recipient_detail: [{ display_name: 'Ava' }] });
    render(<MessagingProvider api={api} active={false}><ReadTicks messageId={7} conversation={{ kind: 'direct' }} /></MessagingProvider>);
    await screen.findByLabelText('MessagingReadTicks.SENT');
    expect(screen.queryByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL' })).toBeNull();
    expect(screen.queryByText('Ava')).toBeNull();
  });

  it('caps poll composer options at ten without changing the existing two-option start', () => {
    render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={1} /></MessagingProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.ADD' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingComposer.MENU_POLL' }));
    const addOption = screen.getByRole('button', { name: 'MessagingPoll.ADD_OPTION_LABEL' });
    expect(screen.getAllByLabelText(/MessagingPoll.OPTION/)).toHaveLength(2);
    for (let count = 0; count < 8; count += 1) fireEvent.click(addOption);
    expect(screen.getAllByLabelText(/MessagingPoll.OPTION/)).toHaveLength(10);
    expect(addOption.disabled).toBe(true);
  });
});
