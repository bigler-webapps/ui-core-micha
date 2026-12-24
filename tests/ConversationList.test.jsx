// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// The preview texts carry their interpolation (`name`, `text`): the test sees what is filled in.
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => (options && ('text' in options || 'name' in options) ? `${key}:${JSON.stringify(options)}` : key) }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: () => () => {}, onReconnect: () => () => {} }) }));

import { AuthContext } from '../src/auth/AuthContext';
import { ConversationList } from '../src/messaging/ConversationList';
import { MessagingProvider } from '../src/messaging/MessagingProvider';

function renderList(api, props = {}) {
  return render(<MessagingProvider api={api}><ConversationList onOpen={props.onOpen} {...props} /></MessagingProvider>);
}

describe('ConversationList', () => {
  let api;
  beforeEach(() => {
    api = {
      listConversations: vi.fn().mockResolvedValue({ results: [{ id: 1, title: 'First', unread_count: 2, last_message: { excerpt: 'Hello' } }], next_cursor: 'opaque-cursor' }),
      getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 2, by_conversation: { 1: 2 } }),
      listMessages: vi.fn().mockResolvedValue({ results: [] }),
      archiveConversation: vi.fn().mockResolvedValue({ id: 1, archived: true }),
      patchConversationPreferences: vi.fn().mockResolvedValue({ id: 1, muted: true }),
      createGroupConversation: vi.fn().mockResolvedValue({ id: 4, title: 'Volunteers', kind: 'group' }),
      createBroadcastConversation: vi.fn().mockResolvedValue({ id: 5, title: 'Announcements', kind: 'broadcast' }),
    };
  });
  afterEach(cleanup);

  it('loads the next opaque cursor page without offset assumptions', async () => {
    api.listConversations.mockResolvedValueOnce({ results: [{ id: 1, title: 'First' }], next_cursor: 'opaque-cursor' }).mockResolvedValueOnce({ results: [{ id: 2, title: 'Second' }], next_cursor: null });
    renderList(api);
    await screen.findByText('First');
    fireEvent.click(screen.getByRole('button', { name: 'MessagingList.LOAD_MORE' }));
    await screen.findByText('Second');
    // Append, not replace: the first page's item must still be present.
    expect(screen.getByText('First')).toBeTruthy();
    expect(api.listConversations).toHaveBeenLastCalledWith({ cursor: 'opaque-cursor' });
  });

  it('opens host-provided group and broadcast launchers into normalized list state', async () => {
    const onOpen = vi.fn();
    renderList(api, { onOpen, groupLaunchers: [{ id: 'volunteers', label: 'Volunteers', payload: { title: 'Volunteers' } }], broadcastLauncher: { label: 'Announcements', payload: {} } });
    await screen.findByText('First');
    fireEvent.click(screen.getByRole('button', { name: 'Volunteers' }));
    await waitFor(() => expect(api.createGroupConversation).toHaveBeenCalledWith({ title: 'Volunteers' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }));
    fireEvent.click(screen.getByRole('button', { name: 'Announcements' }));
    await waitFor(() => expect(api.createBroadcastConversation).toHaveBeenCalled());
    // Once opened it becomes a normal (unread/preview-bearing) list row; the
    // static launcher button must not keep showing it a second time.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Announcements' })).toBeNull());
  });

  it('resolves a direct conversation\'s title via the host-supplied resolveDirectUserName, falling back to the generic label when absent', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 6, kind: 'direct', other_user_id: 42, last_message: { excerpt: 'Hi' } },
        { id: 7, kind: 'direct', other_user_id: 99, last_message: { excerpt: 'Hey' } },
      ],
      next_cursor: null,
    });
    const resolveDirectUserName = vi.fn((userId) => (userId === 42 ? 'Alex' : null));
    renderList(api, { resolveDirectUserName });
    await screen.findByText('Alex');
    expect(resolveDirectUserName).toHaveBeenCalledWith(42);
    expect(screen.getByText('MessagingList.UNTITLED')).toBeTruthy();
  });

  it('does not call resolveDirectUserName for non-direct conversations', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [{ id: 8, kind: 'group', title: 'Ops', other_user_id: 42, last_message: { excerpt: 'Hi' } }],
      next_cursor: null,
    });
    const resolveDirectUserName = vi.fn(() => 'Should not be used');
    renderList(api, { resolveDirectUserName });
    await screen.findByText('Ops');
    expect(resolveDirectUserName).not.toHaveBeenCalled();
  });

  it('calls resolveManagedLabel for a broadcast conversation, not just managed -- must fail against the kind-gated code (MSG-6f scope A)', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [{ id: 9, kind: 'broadcast', external_key: 'broadcast', title: null, last_message: { excerpt: 'Hi all' } }],
      next_cursor: null,
    });
    const resolveManagedLabel = vi.fn((conversation) => (conversation.kind === 'broadcast' ? 'Event-Ankündigungen' : null));
    renderList(api, { resolveManagedLabel });
    await screen.findByText('Event-Ankündigungen');
    expect(resolveManagedLabel).toHaveBeenCalledWith(expect.objectContaining({ id: 9, kind: 'broadcast' }));
  });

  it('falls through to the existing title chain unchanged when resolveManagedLabel returns null, for any kind', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [{ id: 10, kind: 'broadcast', title: null, last_message: { excerpt: 'Hi' } }],
      next_cursor: null,
    });
    const resolveManagedLabel = vi.fn(() => null);
    renderList(api, { resolveManagedLabel });
    await screen.findByText('MessagingList.UNTITLED');
    expect(resolveManagedLabel).toHaveBeenCalled();
  });

  it('a truthy resolveManagedLabel wins over resolveDirectUserName for a direct conversation -- documents the new precedence, not previously reachable when the gate excluded every kind but managed', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [{ id: 12, kind: 'direct', other_user_id: 42, title: null, last_message: { excerpt: 'Hi' } }],
      next_cursor: null,
    });
    const resolveManagedLabel = vi.fn(() => 'Host label wins');
    const resolveDirectUserName = vi.fn(() => 'Alex');
    renderList(api, { resolveManagedLabel, resolveDirectUserName });
    await screen.findByText('Host label wins');
    // resolveManagedLabel is checked first, unconditionally -- a host whose
    // resolver ever returns non-null for kind: 'direct' pre-empts the
    // id-based resolveDirectUserName lookup entirely. Deliberate per the
    // WO's delegation contract (a host is trusted to return null for kinds
    // it doesn't handle), but was structurally impossible before this WO
    // (the old kind === 'managed' gate excluded every other kind), so it is
    // now a real, if host-controlled, precedence a resolver author must know.
    expect(resolveDirectUserName).not.toHaveBeenCalled();
  });

  it('keeps managed event_all/event_team labelling unchanged (regression guard)', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [{ id: 11, kind: 'managed', external_key: 'event_all', title: null, last_message: { excerpt: 'Hi' } }],
      next_cursor: null,
    });
    const resolveManagedLabel = vi.fn((conversation) => (conversation.external_key === 'event_all' ? 'Alle - Sommerlager' : null));
    renderList(api, { resolveManagedLabel });
    await screen.findByText('Alle - Sommerlager');
    expect(resolveManagedLabel).toHaveBeenCalledWith(expect.objectContaining({ id: 11, kind: 'managed', external_key: 'event_all' }));
  });

  it('takes the name of the other person from the server, and asks the app only where the server gives none', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 20, kind: 'direct', other_user: { id: 3, display_name: 'Ava Berger' }, last_message: { excerpt: 'Hi' } },
        { id: 21, kind: 'direct', other_user_id: 4, last_message: { excerpt: 'Hey' } },
      ],
      next_cursor: null,
    });
    const resolveDirectUserName = vi.fn((userId) => (userId === 4 ? 'Ben Frei' : null));
    renderList(api, { resolveDirectUserName });
    await screen.findByText('Ava Berger');
    expect(screen.getByText('Ben Frei')).toBeTruthy();
    expect(resolveDirectUserName).toHaveBeenCalledTimes(1);
    expect(resolveDirectUserName).toHaveBeenCalledWith(4);
  });

  it('shows a picture where the app has one and an icon of the kind of chat otherwise', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 30, kind: 'direct', other_user: { display_name: 'Pic' }, last_message: { excerpt: 'a' } },
        { id: 31, kind: 'group', title: 'Crew', last_message: { excerpt: 'b' } },
        { id: 32, kind: 'direct', other_user: { display_name: 'Plain' }, last_message: { excerpt: 'c' } },
      ],
      next_cursor: null,
    });
    const resolveConversationPicture = (conversation) => (conversation.id === 30 ? '/media/pic.png' : null);
    const { container } = renderList(api, { resolveConversationPicture });
    await screen.findByText('Pic');
    expect(container.querySelector('img').getAttribute('src')).toBe('/media/pic.png');
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(container.querySelector('[data-testid="GroupsIcon"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="PersonIcon"]')).toBeTruthy();
  });

  it('says the last message in words: who, what kind, deleted, or the plain text in a direct chat', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 40, kind: 'group', title: 'G1', last_message: { excerpt: 'Bring tents', sender: { id: 9, display_name: 'Anna Keller' } } },
        { id: 41, kind: 'group', title: 'G2', last_message: { kind: 'announcement', excerpt: 'Meeting moved' } },
        { id: 42, kind: 'group', title: 'G3', last_message: { kind: 'poll', excerpt: 'Which day?' } },
        { id: 43, kind: 'group', title: 'G4', last_message: { deleted_at: '2026-08-01T00:00:00Z' } },
        { id: 44, kind: 'direct', other_user: { display_name: 'D1' }, last_message: { excerpt: 'See you at six' } },
        { id: 45, kind: 'group', title: 'G5' },
        { id: 46, kind: 'group', title: 'G6', last_message: { excerpt: 'On my way', sender: { id: 1, display_name: 'Me Myself' } } },
        { id: 47, kind: 'group', title: 'G7', last_message: { kind: 'chat', sender: { id: 9, display_name: 'Bo Frei' } } },
      ],
      next_cursor: null,
    });
    render(<AuthContext.Provider value={{ user: { id: 1 } }}><MessagingProvider api={api}><ConversationList /></MessagingProvider></AuthContext.Provider>);
    await screen.findByText('G1');
    expect(screen.getByText('MessagingList.PREVIEW_NAMED:{"name":"Anna","text":"Bring tents"}')).toBeTruthy();
    expect(screen.getByText('MessagingList.PREVIEW_ANNOUNCEMENT:{"text":"Meeting moved"}')).toBeTruthy();
    expect(screen.getByText('MessagingList.PREVIEW_POLL:{"text":"Which day?"}')).toBeTruthy();
    expect(screen.getByText('MessagingList.PREVIEW_DELETED')).toBeTruthy();
    expect(screen.getByText('See you at six')).toBeTruthy();
    expect(screen.getByText('MessagingList.NO_MESSAGES')).toBeTruthy();
    // Own last message: "Du: ..." (the person's own words, no name); one without words: the word for a file.
    expect(screen.getByText('MessagingList.PREVIEW_SELF:{"text":"On my way"}')).toBeTruthy();
    expect(screen.getByText('MessagingList.PREVIEW_NAMED:{"name":"Bo","text":"MessagingList.PREVIEW_FILE"}')).toBeTruthy();
  });

  it('arranges rows into groups: a heading with a count, collapse and expand, a start collapsed, a group without a label', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 90, title: 'Fresh', last_message_at: '2026-08-01T11:00:00Z', last_message: { excerpt: 'f' } },
        { id: 91, title: 'Mid', last_message_at: '2026-08-01T09:00:00Z', last_message: { excerpt: 'm' } },
        { id: 92, title: 'Old', last_message_at: '2026-08-01T08:00:00Z', last_message: { excerpt: 'o' } },
      ],
      next_cursor: null,
    });
    const arrangeRows = (rows) => [
      { key: 'open', label: 'Open', conversations: rows.filter((row) => row.title === 'Fresh') },
      { key: 'closed', label: 'Closed', defaultCollapsed: true, conversations: rows.filter((row) => row.title === 'Old') },
      { key: 'plain', conversations: rows.filter((row) => row.title === 'Mid') },
    ];
    const { container } = renderList(api, { arrangeRows });
    await screen.findByText('Fresh');
    // Only the two groups with a label have a heading button; the group without a label has none.
    expect(container.querySelectorAll('button[aria-expanded]')).toHaveLength(2);
    expect(screen.getByText('Mid')).toBeTruthy();
    expect(screen.queryByText('Old')).toBeNull();
    const closed = screen.getByRole('button', { name: /Closed \(1\)/ });
    expect(closed.getAttribute('aria-expanded')).toBe('false');
    // The button names the region it opens, and that region is in the page.
    expect(document.getElementById(closed.getAttribute('aria-controls'))).toBeTruthy();
    fireEvent.click(closed);
    await screen.findByText('Old');
    expect(closed.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Open \(1\)/ }));
    await waitFor(() => expect(screen.queryByText('Fresh')).toBeNull());
    expect(screen.getByText('Old')).toBeTruthy();
  });

  it('shows the number of new messages, and "muted" instead of a number for a muted chat', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 50, title: 'Loud', unread_count: 3, last_message_at: '2026-08-01T10:00:00Z', last_message: { excerpt: 'x' } },
        { id: 51, title: 'Quiet', unread_count: 4, muted: true, last_message_at: '2026-08-01T09:00:00Z', last_message: { excerpt: 'y' } },
        { id: 52, title: 'Read', unread_count: 0, last_message_at: '2026-08-01T08:00:00Z', last_message: { excerpt: 'z' } },
      ],
      next_cursor: null,
    });
    renderList(api);
    await screen.findByText('Loud');
    expect(screen.getAllByLabelText('MessagingList.UNREAD')).toHaveLength(1);
    expect(screen.getByLabelText('MessagingList.UNREAD').textContent).toBe('3');
    expect(screen.getAllByText('MessagingList.MUTED')).toHaveLength(1);
    expect(screen.queryByText('4')).toBeNull();
  });

  it('shows the time of the last message: clock time today, the word for yesterday, else the date', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 7, 10, 15, 0, 0));
      api.listConversations.mockResolvedValueOnce({
        results: [
          { id: 60, title: 'T1', last_message_at: new Date(2026, 7, 10, 8, 30).toISOString(), last_message: { excerpt: 'a' } },
          { id: 61, title: 'T2', last_message_at: new Date(2026, 7, 9, 20, 0).toISOString(), last_message: { excerpt: 'b' } },
          { id: 62, title: 'T3', last_message_at: new Date(2026, 7, 1, 12, 0).toISOString(), last_message: { excerpt: 'c' } },
        ],
        next_cursor: null,
      });
      renderList(api);
      await screen.findByText('T1');
      expect(screen.getByText(new Date(2026, 7, 10, 8, 30).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }))).toBeTruthy();
      expect(screen.getByText('MessagingThread.YESTERDAY')).toBeTruthy();
      expect(screen.getByText(new Date(2026, 7, 1).toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' }))).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });

  it('lets the app build its own order and groups from the rows, newest first, with the number of new messages', async () => {
    api.listConversations.mockResolvedValueOnce({
      results: [
        { id: 70, title: 'Old', unread_count: 0, last_message_at: '2026-08-01T08:00:00Z', last_message: { excerpt: 'o' } },
        { id: 71, title: 'Fresh', unread_count: 2, last_message_at: '2026-08-01T11:00:00Z', last_message: { excerpt: 'f' } },
        { id: 72, title: 'Mid', unread_count: 0, last_message_at: '2026-08-01T09:00:00Z', last_message: { excerpt: 'm' } },
      ],
      next_cursor: null,
    });
    const arrangeRows = vi.fn((rows, { unreadFor }) => [
      { key: 'new', label: 'Neu', conversations: rows.filter((row) => unreadFor(row) > 0), collapsible: false },
      { key: 'rest', label: 'Rest', conversations: rows.filter((row) => unreadFor(row) === 0) },
    ]);
    renderList(api, { arrangeRows });
    await screen.findByText('Fresh');
    expect(screen.getByText('Neu (1)')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Rest \(2\)/ })).toBeTruthy();
    const received = arrangeRows.mock.calls.at(-1)[0].map((row) => row.id);
    expect(received).toEqual([71, 72, 70]);
    const names = screen.getAllByRole('button').map((element) => element.textContent).filter((text) => /Fresh|Mid|Old/.test(text));
    expect(names[0]).toMatch(/Fresh/);
    expect(names[1]).toMatch(/Mid/);
    expect(names[2]).toMatch(/Old/);
  });

  it('keeps put-away chats out of the list, shows them on request, and brings one back', async () => {
    api.listConversations.mockResolvedValue({
      results: [
        { id: 80, title: 'Active', last_message: { excerpt: 'a' } },
        { id: 81, title: 'Away', archived: true, last_message: { excerpt: 'b' } },
      ],
      next_cursor: null,
    });
    api.archiveConversation.mockResolvedValue({ id: 81, archived: false });
    const hidden = renderList(api);
    await screen.findByText('Active');
    expect(screen.queryByText('Away')).toBeNull();
    hidden.unmount();
    renderList(api, { includeArchived: true });
    await screen.findByText('Away');
    expect(api.listConversations).toHaveBeenCalledWith(expect.objectContaining({ include_archived: true }));
    const actions = screen.getAllByRole('button', { name: 'MessagingList.ACTIONS' });
    // newest first without dates keeps the order of the answer: Active, then Away.
    // A put-away row says so to a screen reader, and its menu button is tied to the row's name.
    expect(screen.getByText(/MessagingList\.ARCHIVED/)).toBeTruthy();
    expect(document.getElementById(actions[1].getAttribute('aria-describedby')).textContent).toContain('Away');
    fireEvent.click(actions[1]);
    fireEvent.click(screen.getByText('MessagingList.UNARCHIVE'));
    await waitFor(() => expect(api.archiveConversation).toHaveBeenCalledWith(81, false));
    // Afterwards the row is an ordinary one again: no mark, and its menu offers to put it away.
    await waitFor(() => expect(screen.queryByText(/MessagingList\.ARCHIVED/)).toBeNull());
    expect(screen.getByText('Away')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'MessagingList.ACTIONS' })[1]);
    expect(screen.getByText('MessagingList.ARCHIVE')).toBeTruthy();
    expect(screen.queryByText('MessagingList.UNARCHIVE')).toBeNull();
  });

  it('says so and keeps the row put away when bringing a chat back fails', async () => {
    api.listConversations.mockResolvedValue({
      results: [
        { id: 80, title: 'Active', last_message: { excerpt: 'a' } },
        { id: 81, title: 'Away', archived: true, last_message: { excerpt: 'b' } },
      ],
      next_cursor: null,
    });
    api.archiveConversation.mockRejectedValue(new Error('offline'));
    renderList(api, { includeArchived: true });
    await screen.findByText('Away');
    fireEvent.click(screen.getAllByRole('button', { name: 'MessagingList.ACTIONS' })[1]);
    fireEvent.click(screen.getByText('MessagingList.UNARCHIVE'));
    expect((await screen.findByRole('alert')).textContent).toBe('MessagingList.UNARCHIVE_ERROR');
    expect(screen.getByText(/MessagingList\.ARCHIVED/)).toBeTruthy();
  });

  it('wires mute and archive through participant APIs', async () => {
    renderList(api);
    await screen.findByText('First');
    fireEvent.click(screen.getByRole('button', { name: 'MessagingList.ACTIONS' }));
    fireEvent.click(screen.getByText('MessagingList.MUTE'));
    await waitFor(() => expect(api.patchConversationPreferences).toHaveBeenCalledWith(1, { muted: true }));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingList.ACTIONS' }));
    fireEvent.click(screen.getByText('MessagingList.ARCHIVE'));
    await waitFor(() => expect(api.archiveConversation).toHaveBeenCalledWith(1, true));
  });
});
