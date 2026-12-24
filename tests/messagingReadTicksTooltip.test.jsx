// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.read != null ? `${key}:${options.read}/${options.total}` : key }) }));

let frameHandlers;
vi.mock('../src/notifications/realtime', () => ({
  useRealtime: () => ({ subscribe: (_envelope, handler) => { frameHandlers.add(handler); return () => frameHandlers.delete(handler); }, onReconnect: () => () => {} }),
}));
const sendFrame = (frame) => act(() => frameHandlers.forEach((handler) => handler(frame)));

import { MessagingProvider } from '../src/messaging/MessagingProvider';
import { ReadTicks } from '../src/messaging/ReadTicks';

function makeApi(status) {
  return {
    getReadStatus: vi.fn().mockResolvedValue(status),
    getAttachment: vi.fn(), getAttachmentThumbnail: vi.fn(), addReaction: vi.fn(), removeReaction: vi.fn(),
    votePoll: vi.fn(), closePoll: vi.fn(),
  };
}
const GREEN = /^(#2e7d32|rgb\(46, 125, 50\))$/i;
const GREY = /^(#9e9e9e|rgb\(158, 158, 158\))$/i;

beforeEach(() => { frameHandlers = new Set(); });
afterEach(cleanup);

describe('message read ratio marker', () => {
  it('gives the visible ratio an explanatory tooltip', async () => {
    render(<MessagingProvider api={makeApi({ read_count: 2, recipient_count: 5 })} active={false}><ReadTicks messageId={7} conversation={{ kind: 'group' }} /></MessagingProvider>);
    expect(await screen.findByTitle('MessagingReadTicks.READ_RATIO:2/5')).toBeTruthy();
  });

  it('hides a ratio when there are no recipients', async () => {
    let resolveStatus;
    const api = { ...makeApi({}), getReadStatus: vi.fn().mockReturnValue(new Promise((resolve) => { resolveStatus = resolve; })) };
    const { container } = render(<MessagingProvider api={api} active={false}><ReadTicks messageId={7} conversation={{ kind: 'group' }} /></MessagingProvider>);
    await waitFor(() => expect(api.getReadStatus).toHaveBeenCalled());
    await act(async () => resolveStatus({ read_count: 0, recipient_count: 0 }));
    expect(container.textContent).toBe('');
  });
});

describe('read marks by kind of chat', () => {
  const direct = { id: 'c1', kind: 'direct', other_user_id: 'u2' };
  const message = { id: 7, created_at: '2026-08-03T10:00:00Z' };

  it('between two people shows one grey tick for sent and no numbers', async () => {
    render(<MessagingProvider api={makeApi({ all_read: false })} active={false}><ReadTicks messageId={7} conversation={direct} message={message} /></MessagingProvider>);
    const tick = await screen.findByRole('img', { name: 'MessagingReadTicks.SENT' });
    expect(getComputedStyle(tick).color).toMatch(GREY);
    expect(tick.getAttribute('data-testid')).toBe('DoneOutlinedIcon');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('between two people shows two green ticks once the server says read', async () => {
    render(<MessagingProvider api={makeApi({ all_read: true })} active={false}><ReadTicks messageId={7} conversation={direct} message={message} /></MessagingProvider>);
    const ticks = await screen.findByRole('img', { name: 'MessagingReadTicks.ALL_READ' });
    expect(getComputedStyle(ticks).color).toMatch(GREEN);
    expect(ticks.getAttribute('data-testid')).toBe('DoneAllOutlinedIcon');
  });

  it('changes live: a read mark of the other person turns the grey tick into two green ones without another request', async () => {
    const api = makeApi({ all_read: false });
    render(<MessagingProvider api={api} active={false}><ReadTicks messageId={7} conversation={direct} message={message} /></MessagingProvider>);
    await screen.findByRole('img', { name: 'MessagingReadTicks.SENT' });
    sendFrame({ type: 'read_state', conversation_id: 'c1', user_id: 'u2', last_read_at: '2026-08-03T11:00:00Z' });
    expect(await screen.findByRole('img', { name: 'MessagingReadTicks.ALL_READ' })).toBeTruthy();
    expect(api.getReadStatus).toHaveBeenCalledTimes(1);
  });

  it('in another chat shows nothing at all where the server gives no numbers', async () => {
    const api = makeApi({ all_read: false });
    const { container } = render(<MessagingProvider api={api} active={false}><ReadTicks messageId={7} conversation={{ id: 'c2', kind: 'group' }} message={message} /></MessagingProvider>);
    await waitFor(() => expect(api.getReadStatus).toHaveBeenCalled());
    await act(async () => {});
    expect(container.textContent).toBe('');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('in another chat shows the double tick with read and total, grey while somebody has not read', async () => {
    render(<MessagingProvider api={makeApi({ read_count: 2, recipient_count: 5 })} active={false}><ReadTicks messageId={7} conversation={{ id: 'c2', kind: 'group' }} message={message} /></MessagingProvider>);
    const button = await screen.findByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL:2/5' });
    expect(button.textContent).toBe('2/5');
    expect(button.querySelector('[data-testid="DoneAllOutlinedIcon"]')).toBeTruthy();
    expect(getComputedStyle(button.firstElementChild).color).toMatch(GREY);
  });

  it('turns green when everybody has read', async () => {
    render(<MessagingProvider api={makeApi({ read_count: 5, recipient_count: 5 })} active={false}><ReadTicks messageId={7} conversation={{ id: 'c2', kind: 'group' }} message={message} /></MessagingProvider>);
    const button = await screen.findByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL:5/5' });
    expect(getComputedStyle(button.firstElementChild).color).toMatch(GREEN);
  });

  it('opens a window with the names, those who have not read first, and gives focus back to the ticks', async () => {
    const status = {
      read_count: 1, recipient_count: 2,
      recipient_detail: [
        { user_id: 'u1', display_name: 'Ava', last_read_at: '2026-08-03T11:00:00Z' },
        { user_id: 'u2', display_name: 'Ben', last_read_at: null },
      ],
    };
    render(<MessagingProvider api={makeApi(status)} active={false}><ReadTicks messageId={7} conversation={{ id: 'c2', kind: 'group' }} message={message} /></MessagingProvider>);
    const button = await screen.findByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL:1/2' });
    button.focus();
    fireEvent.click(button);
    const dialog = await screen.findByRole('dialog');
    const sections = await within(dialog).findAllByRole('region');
    expect(sections).toHaveLength(2);
    expect(within(sections[0]).getByText('Ben')).toBeTruthy();
    expect(within(sections[1]).getByText('Ava')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'MessagingReadTicks.CLOSE' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL:1/2' })));
  });

  it('moves a name in the window from not read to read when a read mark arrives live', async () => {
    const status = { read_count: 0, recipient_count: 1, recipient_detail: [{ user_id: 'u2', display_name: 'Ben', last_read_at: null }] };
    render(<MessagingProvider api={makeApi(status)} active={false}><ReadTicks messageId={7} conversation={{ id: 'c2', kind: 'group' }} message={message} /></MessagingProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'MessagingReadTicks.OPEN_DETAIL:0/1' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Ben');
    sendFrame({ type: 'read_state', conversation_id: 'c2', user_id: 'u2', last_read_at: '2026-08-03T12:00:00Z' });
    await waitFor(() => {
      const sections = within(dialog).getAllByRole('region');
      expect(within(sections[0]).queryByText('Ben')).toBeNull();
      expect(within(sections[1]).getByText('Ben')).toBeTruthy();
    });
  });
});
