// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ChatWorkspace from '../src/chat/ChatWorkspace';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));
vi.mock('@mui/icons-material', () => ({ MoreVert: () => null }));
class Socket {
  static OPEN = 1;
  static instances = [];
  constructor() { this.readyState = 0; Socket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  push(frame) { this.onmessage?.({ data: JSON.stringify(frame) }); }
  send() {}
  close() { this.readyState = 3; }
}
beforeEach(() => { globalThis.WebSocket = Socket; });
afterEach(() => { cleanup(); delete globalThis.WebSocket; Socket.instances = []; });

function workspace(props = {}, archived = false) {
  const chat = { id: 1, title: 'Topic', title_source: 'automatic', archived_at: archived ? '2026-01-01' : null };
  const turns = ['Alpha', 'Beta'].map((label, i) => ({
    id: i + 1, seq: i + 1, state: 'completed', user_text: 'Question', assistant_text: 'Answer', sources: [{ label }],
  }));
  const api = {
    getStatus: async () => ({ status: 'available' }),
    getCatalogue: async () => ({ entries: [], default: null }),
    listChats: async (options) => ({ results: Boolean(options?.archived) === archived ? [chat] : [], next: null }),
    listTurns: async () => ({ results: turns, next: null }),
  };
  render(<ChatWorkspace api={api} activeChatId={1} wsUrl={() => 'ws://test'} {...props} />);
}

it('updates the archived list and read-only title together', async () => {
  workspace({}, true);
  await screen.findByRole('button', { name: 'Chat.restore' });
  fireEvent.click(screen.getByRole('button', { name: /Chat.archived/ }));
  act(() => Socket.instances[0].push({ type: 'chat', chat: { id: 1, title: 'Archived title', title_source: 'automatic' } }));
  expect(await screen.findAllByText('Archived title')).toHaveLength(2);
  expect(screen.queryByRole('textbox', { name: 'Chat.message' })).toBeNull();
});

it('replaces and restores the host column and toggles the desktop list', async () => {
  workspace({ sidePanel: () => <div>Host details</div> });
  const triggers = await screen.findAllByRole('button', { name: 'Chat.sourceCountOne' });
  expect(screen.getByText('Host details')).toBeTruthy();
  fireEvent.click(triggers[0]);
  expect(screen.queryByText('Host details')).toBeNull();
  const first = screen.getByText(/^(Alpha|Beta)$/).textContent;
  fireEvent.click(triggers[1]);
  expect(screen.getByText(/^(Alpha|Beta)$/).textContent).not.toBe(first);
  fireEvent.click(screen.getByRole('button', { name: 'Chat.close' }));
  expect(screen.getByText('Host details')).toBeTruthy();
  const toggle = screen.getByRole('button', { name: 'Chat.chats' });
  fireEvent.click(toggle);
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.getByRole('button', { name: 'Chat.newChat' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Chat.chats' }));
  expect(screen.getByRole('navigation')).toBeTruthy();
});

it('closes the compact list on selection and shows sources in a bottom sheet', async () => {
  workspace({ layout: 'compact' });
  await screen.findByText('Topic');
  fireEvent.click(screen.getByRole('button', { name: 'Chat.chats' }));
  fireEvent.click((await screen.findByRole('navigation')).querySelector('.MuiListItemButton-root'));
  await waitFor(() => expect(screen.queryByRole('navigation')).toBeNull());
  fireEvent.click((await screen.findAllByRole('button', { name: 'Chat.sourceCountOne' }))[0]);
  expect((await screen.findByText('Chat.sourcesAndTools')).closest('.MuiDrawer-anchorBottom')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Chat.close' }));
  await waitFor(() => expect(screen.queryByText('Chat.sourcesAndTools')).toBeNull());
});
it('applies a generated title to the matching chat only and preserves a user title', async () => {
  const chats = [{ id: 1, title: 'First', title_source: 'automatic' }, { id: 2, title: 'Second', title_source: 'user' }];
  const api = { getStatus: async () => ({ status: 'available' }), getCatalogue: async () => ({ entries: [], default: null }), listChats: async ({ archived } = {}) => ({ results: archived ? [] : chats, next: null }), listTurns: async () => ({ results: [], next: null }) };
  render(<ChatWorkspace api={api} activeChatId={1} wsUrl={() => 'ws://test'} />);
  await waitFor(() => expect(Socket.instances).toHaveLength(1));
  act(() => { Socket.instances[0].open(); Socket.instances[0].push({ type: 'chat', chat: { id: 1, title: 'Generated', title_source: 'automatic' } }); });
  await waitFor(() => expect(screen.getAllByText('Generated')).toHaveLength(2));
  act(() => Socket.instances[0].push({ type: 'chat', chat: { id: 2, title: 'Wrong', title_source: 'automatic' } }));
  expect(screen.getByText('Second')).toBeTruthy();
  expect(screen.queryByText('Wrong')).toBeNull();
});


it('preserves a pending rename against automatic frames', async () => {
  let resolveRename;
  const chat = { id: 1, title: 'Mine', title_source: 'automatic', updated_at: new Date().toISOString() };
  const api = { getStatus: async () => ({ status: 'available' }), getCatalogue: async () => ({ entries: [], default: null }), listChats: async ({ archived } = {}) => ({ results: archived ? [] : [chat], next: null }), listTurns: async () => ({ results: [{ id: 1, user_text: 'Q', assistant_text: 'A' }], next: null }), updateChat: () => new Promise((resolve) => { resolveRename = resolve; }) };
  render(<ChatWorkspace api={api} activeChatId={1} wsUrl={() => 'ws://test'} />);
  await waitFor(() => expect(Socket.instances).toHaveLength(1));
  act(() => Socket.instances[0].open());
  fireEvent.click((await screen.findAllByRole('button', { name: 'Chat.actions' }))[0]);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.rename' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.renameLabel' }), { target: { value: 'Renamed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.save' }));
  act(() => Socket.instances[0].push({ type: 'chat', chat: { id: 1, title: 'Late automatic', title_source: 'automatic' } }));
  expect(screen.queryByText('Late automatic')).toBeNull();
  await act(async () => resolveRename({ ...chat, title: 'Renamed' }));
  expect(screen.getAllByText('Renamed')).toHaveLength(2);
  act(() => Socket.instances[0].push({ type: 'chat', chat: { id: 1, title: 'Automatic', title_source: 'automatic' } }));
  expect(screen.queryByText('Automatic')).toBeNull();
});
