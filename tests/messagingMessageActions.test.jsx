// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.message ? `${key}:${options.message}` : key }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: () => () => {}, onReconnect: () => () => {} }) }));

import { AuthContext } from '../src/auth/AuthContext';
import { Composer } from '../src/messaging/Composer';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { MessagingProvider } from '../src/messaging/MessagingProvider';

function makeApi() {
  return {
    patchMessage: vi.fn().mockImplementation(async (id, patch) => ({ id, ...patch, edited_at: '2026-07-31T10:01:00Z' })),
    deleteMessage: vi.fn().mockImplementation(async (id) => ({ id, deleted_at: '2026-07-31T10:01:00Z' })),
  };
}
function renderBubble(message, { userId = 1, canModerateMessages = false, api = makeApi(), onReply } = {}) {
  const result = render(<AuthContext.Provider value={{ user: { id: userId } }}><MessagingProvider api={api} active={false}><MessageBubble message={message} canModerateMessages={canModerateMessages} onReply={onReply} /></MessagingProvider></AuthContext.Provider>);
  return { ...result, api };
}
function openActions() { fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' })); }

afterEach(cleanup);

describe('message actions', () => {
  it('offers Reply, React and Copy for incoming messages, adding Edit and Delete only for authors or moderators', () => {
    const mine = { id: 1, body: 'Mine', sender: { id: 1 } };
    const theirs = { id: 2, body: 'Theirs', sender: { id: 2 } };
    const onReply = vi.fn();
    const { unmount } = renderBubble(mine, { onReply });
    expect(screen.getByRole('button', { name: 'MessagingActions.MENU' })).toBeTruthy();
    openActions();
    ['MessagingThread.REPLY', 'MessagingActions.REACT', 'MessagingActions.EDIT', 'MessagingActions.DELETE', 'MessagingActions.COPY'].forEach((name) => expect(screen.getByRole('menuitem', { name })).toBeTruthy());
    unmount();
    renderBubble(theirs, { onReply });
    expect(screen.getByRole('button', { name: 'MessagingActions.MENU' })).toBeTruthy();
    openActions();
    ['MessagingThread.REPLY', 'MessagingActions.REACT', 'MessagingActions.COPY'].forEach((name) => expect(screen.getByRole('menuitem', { name })).toBeTruthy());
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.EDIT' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.DELETE' })).toBeNull();
    cleanup();
    renderBubble(theirs, { canModerateMessages: true, onReply });
    openActions();
    expect(screen.getByRole('menuitem', { name: 'MessagingActions.DELETE' })).toBeTruthy();
    cleanup();
    renderBubble({ ...mine, deleted_at: '2026-07-31T10:00:00Z' });
    expect(screen.queryByRole('button', { name: 'MessagingActions.MENU' })).toBeNull();
    cleanup();
    renderBubble({ ...mine, kind: 'poll' });
    expect(screen.getByRole('button', { name: 'MessagingActions.MENU' })).toBeTruthy();
  });

  it('always shows the menu button without any tap or hover, and a keyboard user can operate it', () => {
    const onReply = vi.fn();
    renderBubble({ id: 3, body: 'Touch me', sender: { id: 2 } }, { onReply });
    // No reveal step: the button is there at rest and is a real, focusable button.
    const actions = screen.getByRole('button', { name: 'MessagingActions.MENU' });
    expect(actions.getAttribute('aria-haspopup')).toBe('menu');
    expect(actions.getAttribute('aria-expanded')).toBe('false');
    actions.focus();
    expect(document.activeElement).toBe(actions);
    fireEvent.click(actions);
    expect(actions.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingThread.REPLY' }));
    expect(onReply).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });

  it('opens the same menu from a right click, and keeps each bubble\'s menu independent', () => {
    const api = makeApi();
    const { container } = render(
      <AuthContext.Provider value={{ user: { id: 1 } }}>
        <MessagingProvider api={api} active={false}>
          <MessageBubble message={{ id: 10, body: 'First', sender: { id: 2 } }} />
          <MessageBubble message={{ id: 11, body: 'Second', sender: { id: 2 } }} />
        </MessagingProvider>
      </AuthContext.Provider>
    );
    expect(screen.getAllByRole('button', { name: 'MessagingActions.MENU' }).length).toBe(2);
    fireEvent.contextMenu(container.querySelector('[data-message-id="10"] .MuiPaper-root'));
    expect(screen.getAllByRole('button', { name: 'MessagingActions.MENU', hidden: true })[0].getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('button', { name: 'MessagingActions.MENU', hidden: true })[1].getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('menuitem', { name: 'MessagingActions.COPY' })).toBeTruthy();
  });

  it('puts "Who has read?" into the menu only where read numbers exist, and "End poll" only for the creator', () => {
    renderBubble({ id: 12, body: 'Hello', sender: { id: 2 } }, { onReply: vi.fn() });
    openActions();
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.READERS' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.END_POLL' })).toBeNull();
    cleanup();
    const message = { id: 14, body: 'Hello', sender: { id: 1 } };
    const group = { id: 'c1', kind: 'group', can_see_read_receipts: true };
    const direct = { id: 'c2', kind: 'direct', can_see_read_receipts: true };
    const bubble = (conversation) => <AuthContext.Provider value={{ user: { id: 1 } }}><MessagingProvider api={makeApi()} active={false}><MessageBubble message={message} conversation={conversation} /></MessagingProvider></AuthContext.Provider>;
    render(bubble(group));
    openActions();
    expect(screen.getByRole('menuitem', { name: 'MessagingActions.READERS' })).toBeTruthy();
    cleanup();
    render(bubble(direct));
    openActions();
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.READERS' })).toBeNull();
  });

  it('asks before deleting an announcement and says what a sent mail means', () => {
    renderBubble({ id: 13, kind: 'announcement', title: 'T', body: 'B', mail_requested: true, sender: { id: 1 } });
    openActions();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.DELETE' }));
    expect(screen.getByText('MessagingActions.DELETE_MAIL_SENT')).toBeTruthy();
  });

  it('edits an author message through the API and auto-cancels when deleted elsewhere', async () => {
    const api = makeApi();
    const message = { id: 4, body: 'Before', sender: { id: 1 } };
    const { rerender } = renderBubble(message, { api });
    openActions();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.EDIT' }));
    const field = screen.getByRole('textbox', { name: 'MessagingActions.EDIT' });
    fireEvent.change(field, { target: { value: 'After' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.SAVE' }));
    await waitFor(() => expect(api.patchMessage).toHaveBeenCalledWith(4, { body: 'After' }));
    openActions();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.EDIT' }));
    expect(screen.getByRole('textbox', { name: 'MessagingActions.EDIT' })).toBeTruthy();
    rerender(<AuthContext.Provider value={{ user: { id: 1 } }}><MessagingProvider api={api} active={false}><MessageBubble message={{ ...message, deleted_at: '2026-07-31T10:02:00Z' }} /></MessagingProvider></AuthContext.Provider>);
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'MessagingActions.EDIT' })).toBeNull());
  });

  it('requires confirmation before author or moderator deletion reaches the API', async () => {
    const api = makeApi();
    const { rerender } = renderBubble({ id: 5, body: 'Delete me', sender: { id: 1 } }, { api });
    openActions();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.DELETE' }));
    expect(api.deleteMessage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.DELETE' }));
    await waitFor(() => expect(api.deleteMessage).toHaveBeenCalledWith(5));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const moderatorApi = makeApi();
    rerender(<AuthContext.Provider value={{ user: { id: 1 } }}><MessagingProvider api={moderatorApi} active={false}><MessageBubble message={{ id: 6, body: 'Moderator delete', sender: { id: 2 } }} canModerateMessages /></MessagingProvider></AuthContext.Provider>);
    openActions();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.DELETE' }));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.DELETE' }));
    await waitFor(() => expect(moderatorApi.deleteMessage).toHaveBeenCalledWith(6));
  });

  it('clears a deleted reply target and copies the exact message body', async () => {
    const onReplyTargetChange = vi.fn();
    const replyTarget = { id: 7, body: 'Reply source', sender: { display_name: 'Ava' } };
    const { rerender } = render(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={1} replyTarget={replyTarget} onReplyTargetChange={onReplyTargetChange} /></MessagingProvider>);
    onReplyTargetChange.mockClear();
    rerender(<MessagingProvider api={makeApi()} active={false}><Composer conversationId={1} replyTarget={{ ...replyTarget, deleted_at: '2026-07-31T10:00:00Z' }} onReplyTargetChange={onReplyTargetChange} /></MessagingProvider>);
    await waitFor(() => expect(onReplyTargetChange).toHaveBeenCalledWith(null));

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderBubble({ id: 8, body: 'Copy exactly this', sender: { id: 1 } });
    openActions();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.COPY' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Copy exactly this'));
  });
});
