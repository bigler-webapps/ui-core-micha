// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ChatWorkspace from '../src/chat/ChatWorkspace';
import { dcmEntry, dcmServer } from './chatDcmServer';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

class FakeSocket {
  static OPEN = 1;
  static instances = [];
  readyState = 0;
  sent = [];
  constructor() { FakeSocket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  send(data) { this.sent.push(JSON.parse(data)); }
  push(frame) { this.onmessage?.({ data: JSON.stringify(frame) }); }
  close() { this.readyState = 3; }
}

beforeEach(() => { vi.stubGlobal('WebSocket', FakeSocket); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); FakeSocket.instances = []; });

const entries = [dcmEntry('alpha'), dcmEntry('beta')];
const standard = { model: 'alpha', effort: 'low' };
const chatWith = (model, effort) => ({ id: 7, title: 'Budget', model, effort });
const serverWith = (model = 'beta', effort = 'high') => dcmServer({ entries, standard, chats: [chatWith(model, effort)] });
// The entries carry their id as label, so the shown name is built from the id.
const shown = (model) => model[0].toUpperCase() + model.slice(1);
const trigger = (model, effort) => screen.findByRole('button', { name: `${shown(model)} · Chat.effort.${effort} ▾` }, { timeout: 10000 });

async function mount(api, props = {}) {
  render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} activeChatId={7} {...props} />);
  await screen.findByRole('textbox', {}, { timeout: 10000 });
  act(() => FakeSocket.instances.at(-1).open());
}
async function choose(from, ...picks) {
  fireEvent.click(await trigger(...from));
  picks.forEach((pick) => pick());
  fireEvent.click(screen.getByRole('button', { name: 'Chat.close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}
const pickModel = (name) => () => fireEvent.click(screen.getByRole('radio', { name: shown(name) }));
const pickEffort = (name) => () => fireEvent.click(screen.getByRole('button', { name }));
/** Holds every PATCH back; the returned function lets the server answer the oldest one. */
function holdUpdates(api) {
  const serve = api.updateChat.getMockImplementation();
  const held = [];
  api.updateChat.mockImplementation((...args) => new Promise((resolve, reject) => {
    held.push(() => serve(...args).then(resolve, reject));
  }));
  return async () => {
    await waitFor(() => expect(held.length).toBeGreaterThan(0));
    await act(async () => { await held.shift()(); });
  };
}

describe('stored model choice of a chat', () => {
  it.each([
    ['stored', ['beta', 'high'], ['beta', 'high']],
    ['missing', ['', ''], ['alpha', 'low']],
    ['no longer released', ['gone', 'high'], ['alpha', 'low']],
    ['released model, effort no longer released', ['beta', 'max'], ['alpha', 'low']],
  ])('shows the right choice on opening when it is %s, and writes nothing', async (_name, stored, shown) => {
    const api = serverWith(...stored);
    await mount(api);
    expect(await trigger(...shown)).toBeTruthy();
    expect(api.updateChat).not.toHaveBeenCalled();
    expect(api.getLimit).not.toHaveBeenCalled();
    expect(screen.queryByText('Chat.actionError')).toBeNull();
  });

  it('reads the stored choice of a preloaded chat list', async () => {
    const api = serverWith();
    await mount(api, { preloadedChats: { results: [chatWith('beta', 'high')], next: null } });
    expect(await trigger('beta', 'high')).toBeTruthy();
    expect(api.updateChat).not.toHaveBeenCalled();
  });

  it('stores model and effort, and shows them again after a reload', async () => {
    const api = serverWith();
    await mount(api);
    await choose(['beta', 'high'], pickModel('alpha'));
    expect(api.updateChat).toHaveBeenLastCalledWith(7, { model: 'alpha', effort: 'low' });
    await choose(['alpha', 'low'], pickEffort('High'));
    expect(api.updateChat).toHaveBeenLastCalledWith(7, { model: 'alpha', effort: 'high' });
    expect(await trigger('alpha', 'high')).toBeTruthy();
    cleanup();
    await mount(api);
    expect(await trigger('alpha', 'high')).toBeTruthy();
    expect(api.updateChat).toHaveBeenCalledTimes(2);
    expect(api.getLimit).not.toHaveBeenCalled();
    expect(screen.queryByText('Chat.actionError')).toBeNull();
  });

  it('shows the choice the server answers with', async () => {
    const api = serverWith();
    api.updateChat.mockResolvedValueOnce(chatWith('alpha', 'high'));
    await mount(api);
    await choose(['beta', 'high'], pickModel('alpha'));
    expect(await trigger('alpha', 'high')).toBeTruthy();
  });

  it('keeps the stored choice and says so when a change is refused', async () => {
    const api = serverWith();
    api.refuse('alpha');
    await mount(api);
    await choose(['beta', 'high'], pickModel('alpha'));
    expect(await screen.findByText('Chat.actionError')).toBeTruthy();
    expect(await trigger('beta', 'high')).toBeTruthy();
  });

  it('builds a second change on one that is still being stored', async () => {
    const api = serverWith();
    const answer = holdUpdates(api);
    await mount(api);
    await choose(['beta', 'high'], pickModel('alpha'), pickEffort('High'));
    await answer();
    await answer();
    expect(api.updateChat.mock.calls).toEqual([
      [7, { model: 'alpha', effort: 'low' }],
      [7, { model: 'alpha', effort: 'high' }],
    ]);
    expect(await trigger('alpha', 'high')).toBeTruthy();
  });

  it('shows the earlier change when a later, overlapping one is refused', async () => {
    const api = serverWith();
    api.refuse('alpha');
    const answer = holdUpdates(api);
    await mount(api);
    await choose(['beta', 'high'], pickEffort('Low'), pickModel('alpha'));
    await answer();
    await answer();
    expect(await screen.findByText('Chat.actionError')).toBeTruthy();
    expect(await trigger('beta', 'low')).toBeTruthy();
  });

  it('sends nothing while a change is being stored', async () => {
    const api = serverWith();
    const answer = holdUpdates(api);
    await mount(api, { renderEmptyChat: ({ send }) => <button type="button" onClick={() => send('Hello')}>Ask</button> });
    await choose(['beta', 'high'], pickModel('alpha'));
    const socket = FakeSocket.instances.at(-1);
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(socket.sent).toEqual([]);
    await answer();
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(socket.sent).toEqual([{ type: 'send', message: 'Hello' }]);
  });

  it('shows the stored choice of a new chat without writing it', async () => {
    const api = dcmServer({ entries, standard, chats: [], newChoice: { model: 'beta', effort: 'high' } });
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Chat.newChat' }, { timeout: 10000 }))[0]);
    expect(await trigger('beta', 'high')).toBeTruthy();
    expect(api.createChat).toHaveBeenCalledTimes(1);
    expect(api.updateChat).not.toHaveBeenCalled();
  });

  it('stays usable after a quota error and reads no limit', async () => {
    const api = serverWith();
    await mount(api);
    await trigger('beta', 'high');
    const socket = FakeSocket.instances.at(-1);
    const write = (text) => {
      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: 'Enter' });
    };
    write('Hello');
    act(() => socket.push({ type: 'error', code: 'quota_exceeded' }));
    expect(await screen.findByText('Chat.usageLimit')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('textbox').disabled).toBe(false));
    write('Again');
    expect(socket.sent.map((frame) => frame.message)).toEqual(['Hello', 'Again']);
    expect(api.getLimit).not.toHaveBeenCalled();
  });
});
