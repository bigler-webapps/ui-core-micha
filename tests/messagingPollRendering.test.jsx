// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options && Object.keys(options).length ? `${key}:${JSON.stringify(options)}` : key }) }));

const realtimeSubscribers = new Map();
vi.mock('../src/notifications/realtime', () => ({
  useRealtime: () => ({
    subscribe: (envelope, handler) => { realtimeSubscribers.set(envelope, handler); return () => realtimeSubscribers.delete(envelope); },
    onReconnect: () => () => {},
  }),
}));
function dispatchMessagingFrame(frame) { realtimeSubscribers.get('messaging')?.(frame); }

import { AuthContext } from '../src/auth/AuthContext';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { PollCard } from '../src/messaging/PollCard';
import { MessagingProvider, useMessaging } from '../src/messaging/MessagingProvider';

function baseApi(overrides = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }), listMessages: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    votePoll: vi.fn(), closePoll: vi.fn(),
    ...overrides,
  };
}

// A genuinely server-shaped serialize_poll payload (django_core_micha
// serializers.py:52-64): id/question/allow_multiple/closed_at/created_by_id,
// options carry {id,text,order,vote_count,voters} — never selected/voted
// flags, never created_by as an object. voted_option_ids is added ONLY on
// the vote/create/close REST responses (views.py _poll_response), never here.
function serverPoll(overrides = {}) {
  return {
    id: 'poll-1', question: 'Where should we meet?', allow_multiple: false, closed_at: null, created_by_id: 'user-9',
    options: [
      { id: 'opt-a', text: 'Library', order: 0, vote_count: 2, voters: ['user-1', 'user-2'] },
      { id: 'opt-b', text: 'Cafe', order: 1, vote_count: 1, voters: ['user-3'] },
    ],
    ...overrides,
  };
}
function State() { const { cache } = useMessaging(); return <output data-testid="cache">{JSON.stringify(cache)}</output>; }
// PollCard is a "dumb" prop-driven component (matches Thread.jsx's usage,
// which passes down cache.messages[id] directly) — it does not subscribe to
// the cache itself. A live-frame test must read the message back out of the
// cache, not hold a static prop, or it can never observe a frame update.
function ConnectedPollCard({ messageId }) {
  const { cache } = useMessaging();
  return <PollCard message={cache.messages[messageId]} />;
}

afterEach(() => { cleanup(); realtimeSubscribers.clear(); });

describe('poll rendering against the real server contract', () => {
  it('shows no numbers or bars before the own vote, and no results for a poll that was not voted on', () => {
    render(<MessagingProvider api={baseApi()} active={false}><PollCard message={{ id: 'msg-1', poll: serverPoll() }} /></MessagingProvider>);
    expect(screen.getByText('Where should we meet?')).toBeTruthy();
    expect(screen.getByText('Library')).toBeTruthy();
    expect(screen.queryByText(/MessagingPoll\.OPTION_RESULT/)).toBeNull();
    expect(screen.queryByRole('progressbar', { hidden: true })).toBeNull();
    expect(screen.getByText(/MessagingPoll\.FOOT_OPEN/)).toBeTruthy();
  });

  it('renders question, options and proportional vote counts after the own vote', () => {
    // 3 distinct respondents -> Library 67%, Cafe 33%.
    render(<MessagingProvider api={baseApi()} active={false}><PollCard message={{ id: 'msg-1', poll: serverPoll({ voted_option_ids: ['opt-a'] }) }} /></MessagingProvider>);
    expect(screen.getByText('Where should we meet?')).toBeTruthy();
    expect(screen.getByText('Library')).toBeTruthy();
    expect(screen.getByText(/MessagingPoll\.OPTION_RESULT.*"count":2.*"percent":67/)).toBeTruthy();
    expect(screen.getByText('Cafe')).toBeTruthy();
    expect(screen.getByText(/MessagingPoll\.OPTION_RESULT.*"count":1.*"percent":33/)).toBeTruthy();
  });

  it('derives selection from voted_option_ids (REST-only) and marks the viewer\'s own vote', () => {
    // Single-choice (allow_multiple: false) renders radios, not checkboxes --
    // native radio semantics match the WO's "tapping a different option moves
    // the vote, tapping the same one is a no-op" design directly.
    const poll = serverPoll({ voted_option_ids: ['opt-a'] });
    render(<MessagingProvider api={baseApi()} active={false}><PollCard message={{ id: 'msg-1', poll }} /></MessagingProvider>);
    const radios = screen.getAllByRole('radio');
    expect(radios[0].checked).toBe(true);
    expect(radios[1].checked).toBe(false);
    // Count/percent and the viewer's own vote both live in the accessible
    // name, not conveyed by the bar's width alone (WO accessibility risk).
    expect(radios[0].getAttribute('aria-label')).toMatch(/Library.*MessagingPoll\.OPTION_RESULT.*MessagingPoll\.YOU_VOTED/);
    expect(radios[1].getAttribute('aria-label')).not.toMatch(/YOU_VOTED/);
  });

  it('does not clear or invert the viewer\'s own vote when a poll_updated frame carries no voted_option_ids', async () => {
    const api = baseApi();
    const votedPoll = serverPoll({ voted_option_ids: ['opt-a'] });
    render(<MessagingProvider api={api} active={false}><ConnectedPollCard messageId="msg-1" /><State /></MessagingProvider>);
    // Seed the cache the way a real poll message arrives: a `message` frame
    // (kind: 'poll') carrying the just-voted poll, exactly as this viewer's
    // own castPollVote reconciliation would leave it — not a static prop the
    // component can never observe a later frame update against.
    dispatchMessagingFrame({ envelope: 'messaging', type: 'message', event_id: 'seed', conversation_id: 'conv-1', message: { id: 'msg-1', conversation_id: 'conv-1', kind: 'poll', poll: votedPoll } });
    await waitFor(() => expect(screen.getAllByRole('radio')[0].checked).toBe(true));
    // The real poll_updated frame shape: payload.poll is a bare serialize_poll
    // result (verified against services.py's _poll_updated_payload) — never
    // carries voted_option_ids. A vote_count bump from another viewer must
    // not touch this viewer's own selection.
    dispatchMessagingFrame({
      envelope: 'messaging', type: 'poll_updated', event_id: 'evt-1', conversation_id: 'conv-1', message_id: 'msg-1', poll_id: 'poll-1',
      poll: { ...serverPoll(), options: [{ id: 'opt-a', text: 'Library', order: 0, vote_count: 3, voters: ['user-1', 'user-2', 'user-4'] }, { id: 'opt-b', text: 'Cafe', order: 1, vote_count: 1, voters: ['user-3'] }] },
    });
    await waitFor(() => expect(screen.getByText(/MessagingPoll\.OPTION_RESULT.*"count":3/)).toBeTruthy());
    // The frame carries no voted_option_ids at all — the viewer's REST-known
    // vote must be carried forward, not wiped, by this update.
    expect(screen.getAllByRole('radio')[0].checked).toBe(true);
  });

  it('offers "end poll" in the menu of the message only to the poll creator or a moderator, and ends it', async () => {
    const poll = serverPoll({ created_by_id: 'user-9' });
    const message = { id: 'msg-1', kind: 'poll', sender: { id: 'user-9' }, poll };
    const bubble = (userId, api, canModerateMessages = false) => <AuthContext.Provider value={{ user: { id: userId } }}><MessagingProvider api={api} active={false}><MessageBubble message={message} canModerateMessages={canModerateMessages} /></MessagingProvider></AuthContext.Provider>;
    const closeApi = baseApi({ closePoll: vi.fn().mockResolvedValue({ ...poll, closed_at: '2026-07-31T10:00:00Z' }) });
    const { rerender } = render(bubble('user-9', closeApi));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' }));
    expect(screen.getByRole('menuitem', { name: 'MessagingActions.END_POLL' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.END_POLL' }));
    await waitFor(() => expect(closeApi.closePoll).toHaveBeenCalledWith('poll-1'));
    rerender(bubble('user-2', baseApi()));
    // Not the creator: the menu still has Copy, but no way to end the poll.
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' }));
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.END_POLL' })).toBeNull();
  });

  it('shows no "end poll" for a poll that is already closed', () => {
    const message = { id: 'msg-1', kind: 'poll', sender: { id: 'user-9' }, poll: serverPoll({ created_by_id: 'user-9', closed_at: '2026-07-31T10:00:00Z' }) };
    render(<AuthContext.Provider value={{ user: { id: 'user-9' } }}><MessagingProvider api={baseApi()} active={false}><MessageBubble message={message} /></MessagingProvider></AuthContext.Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' }));
    expect(screen.queryByRole('menuitem', { name: 'MessagingActions.END_POLL' })).toBeNull();
  });

  it('disables voting once the poll is closed, shows the results and a foot text instead of a chip', () => {
    const poll = serverPoll({ closed_at: '2026-07-31T10:00:00Z' });
    render(<MessagingProvider api={baseApi()} active={false}><PollCard message={{ id: 'msg-1', poll }} /></MessagingProvider>);
    screen.getAllByRole('radio').forEach((radio) => expect(radio.disabled).toBe(true));
    expect(screen.getAllByText(/MessagingPoll\.OPTION_RESULT/).length).toBe(2);
    expect(screen.getByText(/MessagingPoll\.FOOT_CLOSED/)).toBeTruthy();
    expect(screen.queryByText('MessagingPoll.CLOSED')).toBeNull();
  });

  it('single choice: a tap votes, a second tap takes it back, a tap on another answer changes the vote', async () => {
    const votePoll = vi.fn().mockImplementation(async (_id, ids) => ({ ...serverPoll(), voted_option_ids: ids }));
    render(<MessagingProvider api={baseApi({ votePoll })} active={false}><ConnectedPollCard messageId="msg-1" /></MessagingProvider>);
    act(() => { dispatchMessagingFrame({ envelope: 'messaging', type: 'message', event_id: 'seed', conversation_id: 'conv-1', message: { id: 'msg-1', conversation_id: 'conv-1', kind: 'poll', poll: serverPoll() } }); });
    await waitFor(() => expect(screen.getAllByRole('radio').length).toBe(2));
    fireEvent.click(screen.getAllByRole('radio')[0]);
    await waitFor(() => expect(votePoll).toHaveBeenLastCalledWith('poll-1', ['opt-a']));
    await waitFor(() => expect(screen.getAllByText(/MessagingPoll\.OPTION_RESULT/).length).toBe(2));
    fireEvent.click(screen.getAllByRole('radio')[0]);
    await waitFor(() => expect(votePoll).toHaveBeenLastCalledWith('poll-1', []));
    fireEvent.click(screen.getAllByRole('radio')[0]);
    await waitFor(() => expect(votePoll).toHaveBeenLastCalledWith('poll-1', ['opt-a']));
    fireEvent.click(screen.getAllByRole('radio')[1]);
    await waitFor(() => expect(votePoll).toHaveBeenLastCalledWith('poll-1', ['opt-b']));
  });

  it('several answers allowed: each tap counts by itself', async () => {
    const votePoll = vi.fn().mockImplementation(async (_id, ids) => ({ ...serverPoll({ allow_multiple: true }), voted_option_ids: ids }));
    render(<MessagingProvider api={baseApi({ votePoll })} active={false}><PollCard message={{ id: 'msg-1', poll: serverPoll({ allow_multiple: true }) }} /></MessagingProvider>);
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    await waitFor(() => expect(votePoll).toHaveBeenLastCalledWith('poll-1', ['opt-a', 'opt-b']));
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    await waitFor(() => expect(votePoll).toHaveBeenLastCalledWith('poll-1', ['opt-b']));
  });

  it('gives the card a minimum width so a short question/option set is not squeezed narrower than comfortable (MSG-6j)', () => {
    render(<MessagingProvider api={baseApi()} active={false}><PollCard message={{ id: 'msg-1', poll: serverPoll() }} /></MessagingProvider>);
    const card = screen.getByLabelText('MessagingPoll.LABEL');
    // jsdom resolves min() against its 1024px window.
    expect(getComputedStyle(card).minWidth).toBe('260px');
  });

  it('keeps a real gap between an option label and its vote-count/percent text, not merely space-between with nothing to distribute (MSG-6j)', () => {
    // Regression test for the reported bug: `justifyContent: 'space-between'` alone only
    // distributes LEFTOVER width, and this row sits inside a `width: fit-content` bubble
    // sized around this exact content -- there is never leftover width, so space-between
    // reserved a zero-width gap and the option text ran directly into "2 (100 %)". Must
    // fail if the row's own `spacing` is removed.
    render(<MessagingProvider api={baseApi()} active={false}><PollCard message={{ id: 'msg-1', poll: serverPoll({ voted_option_ids: ['opt-a'] }) }} /></MessagingProvider>);
    const resultText = screen.getByText(/MessagingPoll\.OPTION_RESULT.*"count":2.*"percent":67/);
    expect(getComputedStyle(resultText).marginLeft).not.toBe('0px');
  });
});
