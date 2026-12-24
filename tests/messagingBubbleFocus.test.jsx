// @vitest-environment jsdom
// The bubble: the name above the quote, where focus goes after editing and deleting, and the
// browser's own menu for links and selected text.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => (options && Object.keys(options).length ? `${key}:${JSON.stringify(options)}` : key), i18n: { language: 'en' } }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: () => () => {}, onReconnect: () => () => {} }) }));

import { AuthContext } from '../src/auth/AuthContext';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { MessagingProvider } from '../src/messaging/MessagingProvider';

function makeApi() {
  return {
    patchMessage: vi.fn().mockImplementation(async (id, patch) => ({ id, ...patch })),
    deleteMessage: vi.fn().mockImplementation(async (id) => ({ id, deleted_at: '2026-07-31T10:01:00Z' })),
  };
}
function renderBubble(message, { userId = 1 } = {}) {
  return render(
    <AuthContext.Provider value={{ user: { id: userId } }}>
      <MessagingProvider api={makeApi()} active={false}>
        <div role="region" tabIndex={0} aria-label="timeline"><MessageBubble message={message} onReply={vi.fn()} /></div>
      </MessagingProvider>
    </AuthContext.Provider>,
  );
}
const menuButton = () => screen.getByRole('button', { name: 'MessagingActions.MENU' });

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('the bubble of a message of another person', () => {
  it('puts the name first, then the quote, then the text', () => {
    renderBubble({ id: 4, body: 'The answer', sender: { id: 2, display_name: 'Ava' }, quote: { id: 'q1', sender: { id: 3, display_name: 'Bo' }, excerpt: 'quoted words' } });
    const name = screen.getByText('Ava');
    const quote = screen.getByRole('button', { name: /MessagingThread\.QUOTE_OPEN/ });
    const text = screen.getByText('The answer');
    expect(name.compareDocumentPosition(quote) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(quote.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('focus after the menu', () => {
  it('ends in the edit field after choosing Bearbeiten, not on the menu button', async () => {
    renderBubble({ id: 1, body: 'Mine', sender: { id: 1 } });
    fireEvent.click(menuButton());
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.EDIT' }));
    const field = await screen.findByLabelText('MessagingActions.EDIT');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(field));
  });

  it('goes to the timeline region after a confirmed delete, not to the page body', async () => {
    renderBubble({ id: 1, body: 'Mine', sender: { id: 1 } });
    fireEvent.click(menuButton());
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.DELETE' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'MessagingActions.DELETE' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('region', { name: 'timeline' })));
  });
});

describe('the browser\'s own menu', () => {
  const message = { id: 5, body: 'Read https://example.com/page now', sender: { id: 2, display_name: 'Ava' } };

  it('is kept on a link and for selected text, and replaced by the message menu elsewhere', () => {
    const { container } = renderBubble(message);
    const paper = container.querySelector('.MuiPaper-root');
    const link = container.querySelector('a');
    const button = menuButton();
    expect(link).toBeTruthy();
    // fireEvent answers false when the handler prevented the default (took the menu away).
    expect(fireEvent.contextMenu(link)).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    vi.spyOn(globalThis, 'getSelection').mockReturnValue({ toString: () => 'selected words' });
    expect(fireEvent.contextMenu(paper)).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    globalThis.getSelection.mockReturnValue({ toString: () => '' });
    expect(fireEvent.contextMenu(paper)).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});
