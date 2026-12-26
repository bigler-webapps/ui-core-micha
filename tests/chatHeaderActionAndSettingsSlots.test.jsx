// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import ChatWorkspace from '../src/chat/ChatWorkspace';

class FakeSocket {
  static OPEN = 1;
  static instances = [];
  readyState = 0;
  sent = [];
  constructor(url) { this.url = url; FakeSocket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  push(frame) { this.onmessage?.({ data: JSON.stringify(frame) }); }
  send(data) { this.sent.push(JSON.parse(data)); }
  close(code = 1006) { this.readyState = 3; this.onclose?.({ code }); }
}

const grants = { supported: true, grant_revision: '1', catalogue_revision: '1', effects: ['read'], offers_proposals: false, groups: [{ id: 'g', kind: 'read', label: 'Group', enabled: true, editable: true, members: [] }] };
function makeApi(turns = []) {
  return {
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn().mockResolvedValue({ entries: [], default: null }),
    getGroupGrants: vi.fn().mockResolvedValue(grants),
    listChats: vi.fn(async ({ archived } = {}) => ({ results: archived ? [] : [{ id: 7, title: 'First conversation' }], next: null })),
    listTurns: vi.fn().mockResolvedValue({ results: turns, next: null }),
    updateChat: vi.fn(),
    createChat: vi.fn(),
  };
}

async function mountWorkspace(props, api = makeApi()) {
  render(<ChatWorkspace api={api} wsUrl={(id) => `ws://example.test/${id}`} activeChatId={7} {...props} />);
  await screen.findByRole('textbox', {}, { timeout: 10000 });
  const socket = FakeSocket.instances.at(-1);
  act(() => socket.open());
  await waitFor(() => expect(screen.getByRole('textbox').disabled).toBe(false));
  return { api, socket };
}

beforeEach(() => { vi.stubGlobal('WebSocket', FakeSocket); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); FakeSocket.instances = []; });

// The row above the thread, if any: the first child of the column that also holds the thread.
const thread = () => screen.getByRole('log', { name: 'Chat.thread' }).parentElement;
const headerRow = () => (thread().parentElement.firstElementChild === thread() ? null : thread().parentElement.firstElementChild);

describe('renderHeaderAction', () => {
  it.each([false, true])('is called with the chat and its result is shown (hideChatNavigation: %s)', async (hideChatNavigation) => {
    const renderHeaderAction = vi.fn(() => <button type="button">Close window</button>);
    await mountWorkspace({ hideChatNavigation, renderHeaderAction });
    expect(renderHeaderAction).toHaveBeenCalledWith({ chat: expect.objectContaining({ id: 7 }) });
    expect(headerRow().contains(screen.getByRole('button', { name: 'Close window' }))).toBe(true);
  });

  it('leaves no header row when the callback returns null and navigation is hidden', async () => {
    const renderHeaderAction = vi.fn(() => null);
    await mountWorkspace({ hideChatNavigation: true, renderHeaderAction });
    expect(renderHeaderAction).toHaveBeenCalled();
    expect(headerRow()).toBeNull();
  });

  it('keeps the normal header, with its title, when the callback returns null', async () => {
    await mountWorkspace({ renderHeaderAction: () => null });
    expect(within(headerRow()).getByRole('heading', { name: 'First conversation' })).toBeTruthy();
  });
});

describe('failed answer after the notice protected_history_unverified', () => {
  async function refuse(props) {
    const { socket } = await mountWorkspace(props);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'A question' } });
    fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
    act(() => socket.push({ type: 'notice', code: 'protected_history_unverified' }));
    act(() => socket.push({ type: 'error', code: 'provider_error' }));
    expect(await screen.findByText('Chat.historyUnusableTitle')).toBeTruthy();
  }

  it('offers "ask in a new chat" and no Retry where the app lets the person choose chats', async () => {
    await refuse({});
    expect(screen.getByRole('button', { name: 'Chat.askInNewChat' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chat.retry' })).toBeNull();
  });

  it('shows no "ask in a new chat" button with hideChatNavigation', async () => {
    await refuse({ hideChatNavigation: true });
    expect(screen.queryByRole('button', { name: 'Chat.askInNewChat' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chat.retry' })).toBeNull();
  });

  it('shows the general note with Retry for a reloaded failed turn that has no in-memory refusal', async () => {
    const failed = { id: 5, seq: 1, user_text: 'An earlier question', assistant_text: '', state: 'failed', error_code: 'provider_error' };
    await mountWorkspace({}, makeApi([failed]));
    expect(await screen.findByText('Chat.noAnswerTitle')).toBeTruthy();
    expect(screen.queryByText('Chat.historyUnusableTitle')).toBeNull();
    expect(screen.getByRole('button', { name: 'Chat.retry' })).toBeTruthy();
  });
});

describe('settings window', () => {
  const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  it('hands the workspace slot the chat and a close that closes the window', async () => {
    const renderSettingsExtra = vi.fn(({ close }) => <button type="button" onClick={close}>Done</button>);
    await mountWorkspace({ renderSettingsExtra });
    fireEvent.click(await screen.findByRole('button', { name: 'Chat.settings' }));
    await screen.findByRole('dialog');
    expect(renderSettingsExtra).toHaveBeenCalledWith({ chat: expect.objectContaining({ id: 7 }), close: expect.any(Function) });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await closed();
  });

  it('hands the grants slot a close that closes the window', async () => {
    const renderExtra = vi.fn(({ close }) => <button type="button" onClick={close}>Done</button>);
    render(<ChatGroupGrants chatId={1} api={{ getGroupGrants: vi.fn().mockResolvedValue(grants), saveGroupGrants: vi.fn() }} renderExtra={renderExtra} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chat.settings' }));
    await screen.findByRole('dialog');
    expect(renderExtra).toHaveBeenCalledWith({ close: expect.any(Function) });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await closed();
  });

  it('names the heading with the title only; the close button sits beside it and the dialog keeps its name', async () => {
    render(<ChatGroupGrants chatId={1} api={{ getGroupGrants: vi.fn().mockResolvedValue(grants), saveGroupGrants: vi.fn() }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chat.settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Chat.settingsTitle' });
    const heading = within(dialog).getByRole('heading', { name: 'Chat.settingsTitle' });
    const close = within(dialog).getByRole('button', { name: 'Chat.close' });
    expect(heading.contains(close)).toBe(false);
    expect(heading.textContent).toBe('Chat.settingsTitle');
  });
});

describe('onSupportChange', () => {
  const api = (answer) => ({ getGroupGrants: vi.fn().mockResolvedValue(answer), saveGroupGrants: vi.fn() });

  it('says false again once the answer is "unsupported", and shows no button', async () => {
    const onSupportChange = vi.fn();
    const source = api({ supported: false });
    render(<ChatGroupGrants chatId={1} api={source} onSupportChange={onSupportChange} />);
    // First "loading", then "unsupported": two reports, none of them true.
    await waitFor(() => expect(onSupportChange).toHaveBeenCalledTimes(2));
    expect(onSupportChange.mock.calls).toEqual([[false], [false]]);
    expect(screen.queryByRole('button', { name: 'Chat.settings' })).toBeNull();
  });

  it('says false when the supported control unmounts', async () => {
    const onSupportChange = vi.fn();
    const view = render(<ChatGroupGrants chatId={1} api={api(grants)} onSupportChange={onSupportChange} />);
    await waitFor(() => expect(onSupportChange).toHaveBeenLastCalledWith(true));
    view.unmount();
    expect(onSupportChange).toHaveBeenLastCalledWith(false);
  });
});
