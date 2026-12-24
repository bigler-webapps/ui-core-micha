// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.message ? `${key}:${options.message}` : key }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: () => () => {}, onReconnect: () => () => {} }) }));

import { AuthContext } from '../src/auth/AuthContext';
import { Composer } from '../src/messaging/Composer';
import { resetComposerDrafts } from '../src/messaging/composerDrafts';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { MessagingProvider, useMessaging } from '../src/messaging/MessagingProvider';
import { PollCard } from '../src/messaging/PollCard';
import { ReactionBar } from '../src/messaging/ReactionBar';
import { MessagingScopeConfig } from '../src/messaging/MessagingScopeConfig';

function CacheState() { const { cache } = useMessaging(); return <output data-testid="cache">{JSON.stringify(cache)}</output>; }

const baseApi = () => ({ listConversations: vi.fn().mockResolvedValue({ results: [] }), listMessages: vi.fn().mockResolvedValue({ results: [] }), getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }), addReaction: vi.fn(), removeReaction: vi.fn(), votePoll: vi.fn(), closePoll: vi.fn(), createPoll: vi.fn() });
function chooseFromPlus(itemName) {
  fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.ADD' }));
  fireEvent.click(screen.getByRole('menuitem', { name: itemName }));
}
beforeEach(() => { resetComposerDrafts(); });
afterEach(cleanup);

describe('messaging reactions and polls', () => {
  it('round-trips add and remove reactions through the cache-backed API', async () => {
    // serialize_reactions (dcm) never returns a per-viewer `reacted` flag —
    // {emoji, count} only, in every context.
    const api = baseApi(); api.addReaction.mockResolvedValue({ reactions: [{ emoji: '👍', count: 1 }] }); api.removeReaction.mockResolvedValue({ reactions: [] });
    const { rerender } = render(<MessagingProvider api={api} active={false}><ReactionBar message={{ id: 7, reactions: [{ emoji: '👍', count: 1, reacted: false }] }} /></MessagingProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingReactions.TOGGLE' })); await waitFor(() => expect(api.addReaction).toHaveBeenCalledWith(7, '👍'));
    rerender(<MessagingProvider api={api} active={false}><ReactionBar message={{ id: 7, reactions: [{ emoji: '👍', count: 1, reacted: true }] }} /></MessagingProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingReactions.TOGGLE' })); await waitFor(() => expect(api.removeReaction).toHaveBeenCalledWith(7, '👍'));
  });

  it('taps vote immediately (no submit step): single-choice uses radios and only ever sends the last-tapped option, multi-select uses checkboxes and accumulates', async () => {
    // MSG-6g: tap-to-vote, no separate "Abstimmen" button.
    const single = baseApi(); single.votePoll.mockResolvedValue({ poll: { id: 1, options: [] } });
    const { unmount } = render(<MessagingProvider api={single} active={false}><PollCard message={{ id: 7, poll: { id: 1, question: 'One', options: [{ id: 1, text: 'A' }, { id: 2, text: 'B' }], allow_multiple: false }}} /></MessagingProvider>);
    const radios = screen.getAllByRole('radio');
    fireEvent.click(radios[0]); await waitFor(() => expect(single.votePoll).toHaveBeenCalledWith(1, [1]));
    fireEvent.click(radios[1]); await waitFor(() => expect(single.votePoll).toHaveBeenCalledWith(1, [2]));
    expect(single.votePoll).toHaveBeenCalledTimes(2);
    unmount();
    const multiple = baseApi(); multiple.votePoll.mockResolvedValue({ poll: { id: 2, options: [] } }); render(<MessagingProvider api={multiple} active={false}><PollCard message={{ id: 8, poll: { id: 2, question: 'Many', options: [{ id: 1, text: 'A' }, { id: 2, text: 'B' }], allow_multiple: true }}} /></MessagingProvider>);
    const multiChoices = screen.getAllByRole('checkbox');
    fireEvent.click(multiChoices[0]); await waitFor(() => expect(multiple.votePoll).toHaveBeenCalledWith(2, [1]));
    fireEvent.click(multiChoices[1]); await waitFor(() => expect(multiple.votePoll).toHaveBeenCalledWith(2, [1, 2]));
  });

  it('offers ending a poll in the message menu only to the creator, and surfaces a forbidden end', async () => {
    const api = baseApi(); api.closePoll.mockRejectedValue({ response: { data: { detail: 'Not permitted' } } });
    const message = { id: 7, kind: 'poll', sender: { id: 2 }, poll: { id: 1, question: 'Q', options: [], created_by_id: 2 } };
    const bubble = (userId) => <AuthContext.Provider value={{ user: { id: userId } }}><MessagingProvider api={api} active={false}><MessageBubble message={message} /></MessagingProvider></AuthContext.Provider>;
    const other = render(bubble(3));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' }));
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.END_POLL' })).toBeNull();
    other.unmount();
    render(bubble(2));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'MessagingActions.END_POLL' }));
    await screen.findByRole('alert');
  });

  it('creates polls with an idempotency key', async () => {
    const api = baseApi(); api.createPoll.mockResolvedValue({ id: 70, conversation_id: 4, poll: { id: 1 } });
    render(<MessagingProvider api={api} active={false}><Composer conversationId={4} /></MessagingProvider>);
    chooseFromPlus('MessagingComposer.MENU_POLL'); fireEvent.change(screen.getByLabelText(/^MessagingPoll\.QUESTION/), { target: { value: 'Where?' } });
    const options = screen.getAllByLabelText(/MessagingPoll.OPTION/); fireEvent.change(options[0], { target: { value: 'Here' } }); fireEvent.change(options[1], { target: { value: 'There' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingPoll.SEND' })); await waitFor(() => expect(api.createPoll).toHaveBeenCalled());
    expect(api.createPoll.mock.calls[0][2].idempotencyKey).toBeTruthy();
  });

  it('mounts the scope config as an independent provider collaborator', async () => {
    const api = baseApi(); api.getConversationConfig = vi.fn().mockResolvedValue({ dm_policy: 'all', group_chat_enabled: true, everyone_can_post: false });
    render(<MessagingProvider api={api} active={false}><MessagingScopeConfig conversationId={4} /></MessagingProvider>);
    await screen.findByLabelText('MessagingConfig.LABEL');
    expect(api.getConversationConfig).toHaveBeenCalledWith(4);
  });

  it('creates an announcement with a title, body and host-supplied link target', async () => {
    const api = baseApi(); api.createMessage = vi.fn().mockResolvedValue({ id: 90, conversation_id: 4, kind: 'announcement', title: 'Heads up' });
    render(<MessagingProvider api={api} active={false}><Composer conversationId={4} allowAnnouncement linkTarget="/events/4/info" /></MessagingProvider>);
    chooseFromPlus('MessagingComposer.MENU_ANNOUNCEMENT');
    fireEvent.change(screen.getByLabelText(/^MessagingAnnouncement\.TITLE/), { target: { value: 'Heads up' } });
    fireEvent.change(screen.getByLabelText(/^MessagingAnnouncement\.BODY/), { target: { value: 'Schedule changed.' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.SEND' }));
    await waitFor(() => expect(api.createMessage).toHaveBeenCalled());
    const [, payload] = api.createMessage.mock.calls[0];
    expect(payload).toMatchObject({ kind: 'announcement', title: 'Heads up', body: 'Schedule changed.', link_target: '/events/4/info' });
  });

  it('carries title and link_target into the optimistic row, not just the final REST payload', async () => {
    const api = baseApi(); api.createMessage = vi.fn().mockReturnValue(new Promise(() => {}));
    render(<MessagingProvider api={api} active={false}><Composer conversationId={4} allowAnnouncement linkTarget="/events/4/info" /><CacheState /></MessagingProvider>);
    chooseFromPlus('MessagingComposer.MENU_ANNOUNCEMENT');
    fireEvent.change(screen.getByLabelText(/^MessagingAnnouncement\.TITLE/), { target: { value: 'Heads up' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.SEND' }));
    await waitFor(() => {
      const [optimistic] = Object.values(JSON.parse(screen.getByTestId('cache').textContent).messages);
      expect(optimistic.status).toBe('pending');
      expect(optimistic.title).toBe('Heads up');
      expect(optimistic.link_target).toBe('/events/4/info');
    });
  });

  it('does not offer announcement composing unless the host opts in', () => {
    const api = baseApi();
    render(<MessagingProvider api={api} active={false}><Composer conversationId={4} /></MessagingProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.ADD' }));
    expect(screen.queryByRole('menuitem', { name: 'MessagingComposer.MENU_ANNOUNCEMENT' })).toBeNull();
  });

  it('never offers announcement composing in a direct conversation, even when the host allows it', () => {
    // A host's allowAnnouncement is typically an event-manager permission check
    // with no notion of which conversation is currently open — broadcasting to
    // a 1:1 direct chat is never meaningful regardless of that permission.
    const api = baseApi();
    render(<MessagingProvider api={api} active={false}><Composer conversationId={4} allowAnnouncement conversation={{ kind: 'direct' }} /></MessagingProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.ADD' }));
    expect(screen.queryByRole('menuitem', { name: 'MessagingComposer.MENU_ANNOUNCEMENT' })).toBeNull();
  });

  it('still offers announcement composing for a non-direct conversation when the host allows it', () => {
    const api = baseApi();
    render(<MessagingProvider api={api} active={false}><Composer conversationId={4} allowAnnouncement conversation={{ kind: 'group' }} /></MessagingProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingComposer.ADD' }));
    expect(screen.getByRole('menuitem', { name: 'MessagingComposer.MENU_ANNOUNCEMENT' })).toBeTruthy();
  });

  it('disables the chip while pending, then rolls back and re-enables it on API failure', async () => {
    let rejectAdd; const api = baseApi(); api.addReaction.mockReturnValue(new Promise((_, reject) => { rejectAdd = reject; }));
    render(<MessagingProvider api={api} active={false}><ReactionBar message={{ id: 7, reactions: [{ emoji: '👍', count: 1, reacted: false }] }} /></MessagingProvider>);
    const chip = screen.getByRole('button', { name: 'MessagingReactions.TOGGLE' });
    fireEvent.click(chip);
    await waitFor(() => expect(chip.className.includes('Mui-disabled')).toBe(true));
    rejectAdd({ response: { data: { detail: 'Reactions disabled' } } });
    await screen.findByRole('alert');
    expect(chip.className.includes('Mui-disabled')).toBe(false);
  });

  it('ignores a second click on the same reaction while the first toggle is still in flight', async () => {
    let resolveAdd; const api = baseApi(); api.addReaction.mockReturnValue(new Promise((resolve) => { resolveAdd = resolve; }));
    render(<MessagingProvider api={api} active={false}><ReactionBar message={{ id: 7, reactions: [{ emoji: '👍', count: 1, reacted: false }] }} /></MessagingProvider>);
    const chip = screen.getByRole('button', { name: 'MessagingReactions.TOGGLE' });
    fireEvent.click(chip); fireEvent.click(chip);
    resolveAdd({ reactions: [{ emoji: '👍', count: 2, reacted: true }] });
    await waitFor(() => expect(api.addReaction).toHaveBeenCalledTimes(1));
  });
});
