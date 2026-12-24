// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: () => () => {}, onReconnect: () => () => {} }) }));

import { AuthContext } from '../src/auth/AuthContext';
import { Composer } from '../src/messaging/Composer';
import { readComposerDraft, resetComposerDrafts } from '../src/messaging/composerDrafts';
import { MessagingProvider } from '../src/messaging/MessagingProvider';

const api = {
  listConversations: vi.fn().mockResolvedValue({ results: [] }),
  listMessages: vi.fn().mockResolvedValue({ results: [] }),
  getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
};
const tree = (auth) => (
  <AuthContext.Provider value={auth}>
    <MessagingProvider api={api} active={false}><Composer conversationId={7} /></MessagingProvider>
  </AuthContext.Provider>
);
const field = () => screen.getByLabelText('MessagingComposer.MESSAGE');

beforeEach(() => { resetComposerDrafts(); });
afterEach(cleanup);

describe('drafts belong to the signed-in person', () => {
  it('are empty after the user of the auth context changes', async () => {
    const view = render(tree({ user: { id: 1 } }));
    fireEvent.change(field(), { target: { value: 'private words' } });
    expect(field().value).toBe('private words');
    view.rerender(tree({ user: { id: 2 } }));
    await waitFor(() => expect(field().value).toBe(''));
    expect(readComposerDraft(7).body).toBe('');
  });

  it('stay for the same person, also while the sign-in is still loading', async () => {
    const view = render(tree({ user: { id: 1 }, loading: false }));
    fireEvent.change(field(), { target: { value: 'my words' } });
    view.rerender(tree({ user: null, loading: true }));
    view.rerender(tree({ user: { id: 1 }, loading: false }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(field().value).toBe('my words');
  });
});
