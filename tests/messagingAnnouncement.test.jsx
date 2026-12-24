// @vitest-environment jsdom
// Announcements: the window, the card in the chat, and the bar that keeps the newest in reach (F07).
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => (options && Object.keys(options).length ? `${key}:${JSON.stringify(options)}` : key), i18n: { language: 'en' } }) }));
const realtime = { subscribe: () => () => {}, onReconnect: () => () => {} };
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => realtime }));

import { AuthContext } from '../src/auth/AuthContext';
import { AnnouncementDialog } from '../src/messaging/AnnouncementDialog';
import { MessageBubble } from '../src/messaging/MessageBubble';
import { MessagingProvider } from '../src/messaging/MessagingProvider';
import { Thread } from '../src/messaging/Thread';

const NOW = '2026-07-31T10:00:00Z';
function announcement(extra = {}) {
  return { id: 'a1', conversation_id: 'c1', kind: 'announcement', title: 'Bus leaves at 8', body: 'Be early', sender: { id: 2, display_name: 'Ava' }, created_at: NOW, ...extra };
}
function wrap(api, children, userId = 1) {
  return <AuthContext.Provider value={{ user: { id: userId } }}><MessagingProvider api={api} active={false}>{children}</MessagingProvider></AuthContext.Provider>;
}
function dialogApi(overrides = {}) {
  return { createMessage: vi.fn().mockResolvedValue({ id: 'new-1', conversation_id: 'c1', kind: 'announcement', title: 'T', body: 'B', created_at: NOW }), ...overrides };
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('the window', () => {
  const open = (api, props = {}) => render(wrap(api, <AnnouncementDialog open onClose={props.onClose || vi.fn()} conversationId="c1" textRequired {...props} />));

  it('needs Titel and Text, and names each missing one at once with its reason', async () => {
    const api = dialogApi();
    open(api);
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.SEND' }));
    expect(screen.getByText('MessagingAnnouncement.TITLE_MISSING')).toBeTruthy();
    expect(screen.getByText('MessagingAnnouncement.BODY_MISSING')).toBeTruthy();
    expect(api.createMessage).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.TITLE/), { target: { value: 'Title' } });
    expect(screen.queryByText('MessagingAnnouncement.TITLE_MISSING')).toBeNull();
    expect(screen.getByText('MessagingAnnouncement.BODY_MISSING')).toBeTruthy();
  });

  it('sends title and text as an announcement and closes', async () => {
    const api = dialogApi();
    const onClose = vi.fn();
    open(api, { onClose });
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.TITLE/), { target: { value: ' Title ' } });
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.BODY/), { target: { value: 'Text' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.SEND' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [conversationId, payload] = api.createMessage.mock.calls[0];
    expect(conversationId).toBe('c1');
    expect(payload).toEqual(expect.objectContaining({ kind: 'announcement', title: 'Title', body: 'Text' }));
    expect(payload.send_mail).toBeUndefined();
  });

  it('shows the box for the mail with the number of people only where the app offers it, and sends it only when ticked', async () => {
    const api = dialogApi({ getAnnouncementMail: vi.fn().mockResolvedValue({ offered: true, recipient_count: 12, default: false }) });
    open(api, { mailKnown: true });
    const box = await screen.findByRole('checkbox', { name: 'MessagingAnnouncement.MAIL:{"count":12}' });
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.TITLE/), { target: { value: 'T' } });
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.BODY/), { target: { value: 'B' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.SEND' }));
    await waitFor(() => expect(api.createMessage).toHaveBeenCalled());
    expect(api.createMessage.mock.calls[0][1].send_mail).toBe(true);
  });

  it('has no box for the mail when the app does not offer it', async () => {
    const api = dialogApi({ getAnnouncementMail: vi.fn().mockResolvedValue({ offered: false }) });
    open(api, { mailKnown: true });
    await waitFor(() => expect(api.getAnnouncementMail).toHaveBeenCalledWith('c1'));
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('keeps the choice about the mail when the window is opened again', async () => {
    const api = dialogApi({ getAnnouncementMail: vi.fn().mockResolvedValue({ offered: true, recipient_count: 3, default: true }) });
    const dialog = (isOpen) => wrap(api, <AnnouncementDialog open={isOpen} onClose={vi.fn()} conversationId="c1" textRequired mailKnown />);
    const { rerender } = render(dialog(true));
    const box = await screen.findByRole('checkbox', { name: 'MessagingAnnouncement.MAIL:{"count":3}' });
    fireEvent.click(box);
    expect(box.checked).toBe(false);
    rerender(dialog(false));
    rerender(dialog(true));
    await waitFor(() => expect(api.getAnnouncementMail).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'MessagingAnnouncement.MAIL:{"count":3}' }).checked).toBe(false));
  });

  it('keeps what was typed and says why when the server refuses', async () => {
    const api = dialogApi({ createMessage: vi.fn().mockRejectedValue({ response: { data: { detail: 'Not allowed.' } } }) });
    const onClose = vi.fn();
    open(api, { onClose });
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.TITLE/), { target: { value: 'T' } });
    fireEvent.change(screen.getByLabelText(/MessagingAnnouncement\.BODY/), { target: { value: 'B' } });
    fireEvent.click(screen.getByRole('button', { name: 'MessagingAnnouncement.SEND' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('MessagingAnnouncement.ERROR');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/MessagingAnnouncement\.TITLE/).value).toBe('T');
  });
});

describe('the card in the chat', () => {
  it('shows icon, author, title and text, and who announced sees that it went by mail', () => {
    const { container, rerender } = render(wrap({}, <MessageBubble message={announcement()} conversation={{ kind: 'group' }} />));
    expect(container.querySelector('[data-testid="CampaignOutlinedIcon"]')).toBeTruthy();
    expect(screen.getByText('MessagingAnnouncement.FROM:{"name":"Ava"}')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Bus leaves at 8' })).toBeTruthy();
    expect(screen.getByText('Be early')).toBeTruthy();
    expect(screen.queryByText('MessagingAnnouncement.MAILED')).toBeNull();
    rerender(wrap({}, <MessageBubble message={announcement({ sender: { id: 1, display_name: 'Me' }, mail_requested: true })} conversation={{ kind: 'group' }} />));
    expect(screen.getByText('MessagingAnnouncement.FROM_SELF')).toBeTruthy();
    expect(screen.getByText('MessagingAnnouncement.MAILED')).toBeTruthy();
  });

  it('asks before deleting and says what a sent mail means', () => {
    render(wrap({ deleteMessage: vi.fn() }, <MessageBubble message={announcement({ sender: { id: 1 }, mail_requested: true })} />));
    fireEvent.click(screen.getByRole('button', { name: 'MessagingActions.MENU' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'MessagingActions.DELETE' }));
    expect(screen.getByText('MessagingActions.DELETE_ANNOUNCEMENT_TITLE')).toBeTruthy();
    expect(screen.getByText('MessagingActions.DELETE_MAIL_SENT')).toBeTruthy();
  });
});

describe('the bar below the header', () => {
  const observers = [];
  class FakeObserver { constructor(callback) { this.callback = callback; observers.push(this); } observe() {} disconnect() {} }
  const seen = (isIntersecting) => act(() => { observers.forEach((observer) => observer.callback([{ isIntersecting }])); });
  const barName = 'MessagingAnnouncement.PINNED_OPEN:{"title":"Bus leaves at 8"}';
  function threadApi({ messages, latestAnnouncement }) {
    const latest = { results: messages, has_older: true, has_newer: false, older_cursor: 'oc', newer_cursor: null };
    const api = {
      listConversations: vi.fn().mockResolvedValue({ results: [] }),
      getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
      getConversation: vi.fn().mockResolvedValue({ id: 'c1', kind: 'group', is_member: true, first_unread_message_id: null, latest_announcement: latestAnnouncement }),
      listMessages: vi.fn().mockImplementation(async (_id, options = {}) => (options.around === 'a1' ? { ...latest, results: [announcement(), ...messages] } : latest)),
      markConversationRead: vi.fn().mockResolvedValue({}),
      getReadStatus: vi.fn().mockResolvedValue({}),
    };
    return api;
  }
  const chat = (id, minutes) => ({ id, conversation_id: 'c1', kind: 'chat', body: `Text ${id}`, sender: { id: 2, display_name: 'Ava' }, created_at: new Date(Date.parse(NOW) + minutes * 60000).toISOString() });

  beforeEach(() => { observers.length = 0; vi.stubGlobal('IntersectionObserver', FakeObserver); });

  it('shows the newest announcement while its card is out of sight, and hides it while the card is in sight', async () => {
    render(wrap(threadApi({ messages: [announcement(), chat('m1', 5)] }), <Thread conversationId="c1" />));
    expect(await screen.findByRole('button', { name: barName })).toBeTruthy();
    seen(true);
    await waitFor(() => expect(screen.queryByTestId('pinned-announcement')).toBeNull());
    seen(false);
    await waitFor(() => expect(screen.getByTestId('pinned-announcement')).toBeTruthy());
  });

  it('shows the bar for an announcement that is not loaded and leads to it', async () => {
    const reported = { id: 'a1', title: 'Bus leaves at 8', excerpt: 'Be early', created_at: NOW };
    const api = threadApi({ messages: [chat('m1', 5)], latestAnnouncement: reported });
    render(wrap(api, <Thread conversationId="c1" />));
    fireEvent.click(await screen.findByRole('button', { name: barName }));
    await waitFor(() => expect(api.listMessages).toHaveBeenCalledWith('c1', expect.objectContaining({ around: 'a1' })));
    await waitFor(() => expect(document.querySelector('article[data-message-id="a1"]')).toBeTruthy());
  });

  it('shows no bar in a chat without announcements', async () => {
    render(wrap(threadApi({ messages: [chat('m1', 5)] }), <Thread conversationId="c1" />));
    await waitFor(() => expect(document.querySelector('article[data-message-id="m1"]')).toBeTruthy());
    expect(screen.queryByTestId('pinned-announcement')).toBeNull();
  });
});
