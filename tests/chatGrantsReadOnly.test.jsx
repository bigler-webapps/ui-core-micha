// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import ChatWorkspace from '../src/chat/ChatWorkspace';

class FakeSocket {
  static OPEN = 1;
  readyState = 0;
  send() {}
  close() {}
}

const grants = {
  supported: true, grant_revision: '1', catalogue_revision: '1', effects: ['read'], offers_proposals: true,
  object_scopes: [{ id: 's', label: 'Interviews', selection: ['a'], objects: [{ id: 'a', label: 'Alpha' }] }],
  groups: [
    { id: 'one', label: 'One', enabled: true, editable: true, object_scope: 's', members: [] },
    { id: 'two', label: 'Two', enabled: false, editable: true, members: [] },
  ],
};
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
const grantsApi = () => ({ getGroupGrants: vi.fn().mockResolvedValue(grants), saveGroupGrants: vi.fn().mockResolvedValue(grants) });
const workspaceApi = () => ({
  ...grantsApi(),
  getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
  getCatalogue: vi.fn().mockResolvedValue({ entries: [], default: null }),
  listChats: vi.fn(async ({ archived } = {}) => ({
    results: archived ? [{ id: 9, title: 'Old', archived_at: '2026-01-01' }] : [{ id: 7, title: 'First' }, { id: 8, title: 'Second' }],
    next: null,
  })),
  listTurns: vi.fn().mockResolvedValue({ results: [{ id: 1, seq: 1, user_text: 'Hello', state: 'completed' }], next: null }),
  updateChat: vi.fn(),
  createChat: vi.fn(),
});

const wsUrl = (id) => `ws://example.test/${id}`;
const chip = (name) => within(screen.getByRole('dialog')).getByRole('button', { name });
const pressed = (name) => chip(name).getAttribute('aria-pressed');
const actions = () => within(screen.getByRole('dialog').querySelector('.MuiDialogActions-root')).getAllByRole('button').map((button) => button.textContent);
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const settingsButton = () => screen.findByRole('button', { name: 'Chat.settings' });

beforeEach(() => { vi.stubGlobal('WebSocket', FakeSocket); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('view-only chat permissions', () => {
  it('shows the server state locked, keeps the link, and has one button that closes', async () => {
    const api = grantsApi();
    render(<ChatGroupGrants chatId={1} api={api} readOnly renderExtra={({ close }) => <button type="button" onClick={close}>Details</button>} />);
    fireEvent.click(await settingsButton());
    await screen.findByRole('button', { name: 'One' });
    expect(pressed('One')).toBe('true');
    expect(pressed('Two')).toBe('false');
    const dialog = screen.getByRole('dialog');
    within(dialog).getAllByRole('checkbox').forEach((box) => expect(box.disabled).toBe(true));
    ['One', 'Two', 'ExternalAi.accessRead', 'ExternalAi.accessPropose', 'ExternalAi.objectsAll'].forEach((name) => expect(chip(name).disabled).toBe(true));
    expect(actions()).toEqual(['Chat.close']);
    expect(within(dialog).queryByRole('button', { name: 'Chat.save' })).toBeNull();
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    await closed();
    fireEvent.click(await settingsButton());
    fireEvent.click(await screen.findByRole('button', { name: 'Details' }));
    await closed();
    expect(api.saveGroupGrants).not.toHaveBeenCalled();
  });

  it('drops an unsaved draft from view when switched on while the window is open, and sends nothing', async () => {
    const api = grantsApi();
    const view = render(<ChatGroupGrants chatId={1} api={api} />);
    fireEvent.click(await settingsButton());
    fireEvent.click(await screen.findByRole('button', { name: 'Two' }));
    expect(pressed('Two')).toBe('true');
    view.rerender(<ChatGroupGrants chatId={1} api={api} readOnly />);
    expect(pressed('Two')).toBe('false');
    expect(actions()).toEqual(['Chat.close']);
    fireEvent.click(within(screen.getByRole('dialog').querySelector('.MuiDialogActions-root')).getByRole('button'));
    await closed();
    expect(api.saveGroupGrants).not.toHaveBeenCalled();
  });

  it('replaces a stale notice with the reloaded server state', async () => {
    const api = grantsApi();
    api.saveGroupGrants.mockRejectedValue({ response: { data: { code: 'stale_grants' } } });
    const view = render(<ChatGroupGrants chatId={1} api={api} />);
    fireEvent.click(await settingsButton());
    await screen.findByRole('button', { name: 'Two' });
    fireEvent.click(chip('Chat.save'));
    await screen.findByText('Chat.grantsStale');
    api.getGroupGrants.mockResolvedValue({ ...grants, grant_revision: '2', groups: grants.groups.map((group) => ({ ...group, enabled: true })) });
    view.rerender(<ChatGroupGrants chatId={1} api={api} readOnly />);
    await waitFor(() => expect(pressed('Two')).toBe('true'));
    expect(screen.queryByText('Chat.grantsStale')).toBeNull();
    expect(api.saveGroupGrants).toHaveBeenCalledTimes(1);
  });
});

describe('opening the chat permissions from the app', () => {
  function mount(props = {}, api = workspaceApi()) {
    const onHandled = vi.fn();
    const element = (extra) => (
      <>
        <button type="button">App button</button>
        <ChatWorkspace api={api} wsUrl={wsUrl} activeChatId={7} onChatPermissionsRequestHandled={onHandled} {...props} {...extra} />
      </>
    );
    const view = render(element());
    return { api, onHandled, update: (extra) => view.rerender(element(extra)) };
  }

  it('waits for the settings support, opens once, and returns the focus', async () => {
    const api = workspaceApi();
    const support = deferred();
    api.getGroupGrants.mockReturnValueOnce(support.promise);
    const { onHandled, update } = mount({}, api);
    const appButton = screen.getByRole('button', { name: 'App button' });
    appButton.focus();
    update({ chatPermissionsRequest: { id: 1, chatId: 7 } });
    await waitFor(() => expect(api.getGroupGrants).toHaveBeenCalled());
    expect(onHandled).not.toHaveBeenCalled();
    await act(async () => support.resolve(grants));
    await screen.findByRole('dialog');
    update({ chatPermissionsRequest: { id: 1, chatId: 7 } });
    expect(onHandled.mock.calls).toEqual([[{ id: 1, opened: true }]]);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    await closed();
    expect(document.activeElement).toBe(appButton);
    update({ chatPermissionsRequest: { id: 1, chatId: 7 } });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Away and back: the window is mounted anew, the handled id is not.
    update({ activeChatId: 8, chatPermissionsRequest: { id: 1, chatId: 7 } });
    await screen.findByRole('heading', { name: 'Second' });
    await settingsButton();
    update({ activeChatId: 7, chatPermissionsRequest: { id: 1, chatId: 7 } });
    await screen.findByRole('heading', { name: 'First' });
    await settingsButton();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onHandled).toHaveBeenCalledTimes(1);
  });

  it('waits for the chat that activeChatId already names', async () => {
    const { onHandled } = mount({ activeChatId: 8, chatPermissionsRequest: { id: 2, chatId: 8 } });
    await screen.findByRole('dialog');
    expect(onHandled.mock.calls).toEqual([[{ id: 2, opened: true }]]);
  });

  it('opens nothing further while the window is open', async () => {
    const { api, onHandled, update } = mount();
    fireEvent.click(await settingsButton());
    await screen.findByRole('button', { name: 'Two' });
    const reads = api.getGroupGrants.mock.calls.length;
    update({ chatPermissionsRequest: { id: 3, chatId: 7 } });
    await waitFor(() => expect(onHandled).toHaveBeenCalledTimes(1));
    expect(onHandled.mock.calls).toEqual([[{ id: 3, opened: true }]]);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(api.getGroupGrants).toHaveBeenCalledTimes(reads);
  });

  it('answers a withdrawn or replaced waiting request once and never again', async () => {
    const api = workspaceApi();
    const support = deferred();
    api.getGroupGrants.mockReturnValueOnce(support.promise);
    const { onHandled, update } = mount({}, api);
    const ask = (id) => update({ chatPermissionsRequest: id === undefined ? undefined : { id, chatId: 7 } });
    ask(1);
    await waitFor(() => expect(api.getGroupGrants).toHaveBeenCalled());
    expect(onHandled).not.toHaveBeenCalled();
    ask(undefined);
    expect(onHandled.mock.calls).toEqual([[{ id: 1, opened: false }]]);
    ask(1);
    ask(2);
    ask(3);
    expect(onHandled.mock.calls).toEqual([[{ id: 1, opened: false }], [{ id: 2, opened: false }]]);
    await act(async () => support.resolve(grants));
    await screen.findByRole('dialog');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    await closed();
    ask(2);
    ask(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onHandled.mock.calls).toEqual([[{ id: 1, opened: false }], [{ id: 2, opened: false }], [{ id: 3, opened: true }]]);
  });

  it('opens the window of a chat whose settings request failed', async () => {
    const api = workspaceApi();
    api.getGroupGrants.mockRejectedValue({ response: { status: 500 } });
    const { onHandled } = mount({ chatPermissionsRequest: { id: 7, chatId: 7 } }, api);
    await screen.findByRole('dialog');
    expect(onHandled.mock.calls).toEqual([[{ id: 7, opened: true }]]);
  });

  it.each(['not_configured', 'unavailable'])('answers opened: false when the workspace is %s', async (status) => {
    const api = workspaceApi();
    api.getStatus.mockResolvedValue({ status });
    const { onHandled } = mount({ chatPermissionsRequest: { id: 8, chatId: 7 } }, api);
    await waitFor(() => expect(onHandled.mock.calls).toEqual([[{ id: 8, opened: false }]]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['another chat', { chatPermissionsRequest: { id: 4, chatId: 8 } }],
    ['a chat that cannot be loaded', { activeChatId: 99, chatPermissionsRequest: { id: 4, chatId: 99 } }],
    ['an archived chat', { activeChatId: 9, chatPermissionsRequest: { id: 4, chatId: 9 } }],
    ['hidden permissions', { hideChatPermissions: true, chatPermissionsRequest: { id: 4, chatId: 7 } }],
  ])('answers opened: false for %s and drops it', async (_name, props) => {
    const { onHandled, update } = mount(props);
    await waitFor(() => expect(onHandled).toHaveBeenCalled());
    update({ activeChatId: 8, hideChatPermissions: false });
    await settingsButton();
    expect(onHandled.mock.calls).toEqual([[{ id: 4, opened: false }]]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('answers opened: false for a chat without settings', async () => {
    const api = workspaceApi();
    api.getGroupGrants.mockResolvedValue({ supported: false });
    const { onHandled } = mount({ chatPermissionsRequest: { id: 5, chatId: 7 } }, api);
    await waitFor(() => expect(onHandled.mock.calls).toEqual([[{ id: 5, opened: false }]]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens view only and sends nothing', async () => {
    const { api } = mount({ chatPermissionsReadOnly: true, chatPermissionsRequest: { id: 6, chatId: 7 } });
    await screen.findByRole('button', { name: 'Two' });
    expect(actions()).toEqual(['Chat.close']);
    expect(api.saveGroupGrants).not.toHaveBeenCalled();
  });
});
