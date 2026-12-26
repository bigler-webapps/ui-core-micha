// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('@mui/icons-material', () => ({ MoreVert: () => null }));
import ChatWorkspace from '../src/chat/ChatWorkspace';

class Socket {
  static OPEN = 1;
  static instances = [];
  constructor() { this.readyState = 0; this.sent = []; Socket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  push(frame) { this.onmessage?.({ data: JSON.stringify(frame) }); }
  send(data) { this.sent.push(JSON.parse(data)); }
  close(code = 1000) { this.readyState = 3; this.onclose?.({ code }); }
}
const turn = (id, text, extra = {}) => ({ id, seq: id, user_text: `Question ${id}`, assistant_text: text, state: 'completed', sources: [], ...extra });
const protectedTurn = (id, text) => turn(id, text, { protected_response: true });
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
const apiFor = (listTurns) => ({
  getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
  getCatalogue: vi.fn().mockResolvedValue({ entries: [{ id: 'a', driver: 'openai_api', model: 'a', label: 'X', efforts: ['low'] }], default: { model: 'a', effort: 'low' } }),
  listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : [{ id: 7, title: 'Budget', model: 'a', effort: 'low' }], next: null })),
  listTurns,
});
const showFrames = ({ appFrames }) => <span>{appFrames.map((frame) => `${frame.name}:${frame.payload.value}`).join(',')}</span>;
async function start(api) {
  const view = render(<ChatWorkspace api={api} authorizationVersion={1} renderAnswerExtra={showFrames} />);
  fireEvent.click(await screen.findByText('Budget'));
  await waitFor(() => expect(Socket.instances.length).toBe(1));
  const socket = Socket.instances[0];
  act(() => socket.open());
  return { view, socket };
}
beforeEach(() => { globalThis.WebSocket = Socket; });
afterEach(() => { cleanup(); delete globalThis.WebSocket; Socket.instances = []; });

it('revalidates conflicting history and retains its older cursor', async () => {
  const first = deferred();
  const fresh = deferred();
  const list = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(fresh.promise).mockResolvedValue({ results: [turn(1, 'Older')], next: null });
  const { socket } = await start(apiFor(list));
  act(() => socket.push({ type: 'history', turns: [protectedTurn(2, 'Restored old')] }));
  await act(async () => first.resolve({ results: [protectedTurn(2, '[NAME]')], next: 'older' }));
  expect(screen.queryByText('Restored old')).toBeNull();
  expect(screen.queryByText('[NAME]')).toBeNull();
  await act(async () => fresh.resolve({ results: [protectedTurn(2, '[NAME]')], next: 'older' }));
  expect(screen.getByText('[NAME]')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
  expect(await screen.findByText('Older')).toBeTruthy();
});

it.each(['history', 'turn'])('revalidates a %s frame arriving after REST and keeps an empty authoritative answer', async (type) => {
  const fresh = deferred();
  const list = vi.fn().mockResolvedValueOnce({ results: [protectedTurn(2, '[MASK]')], next: null }).mockReturnValueOnce(fresh.promise);
  const { socket } = await start(apiFor(list));
  const staleTurn = protectedTurn(2, 'Restored old');
  const staleFrame = type === 'history' ? { type, turns: [staleTurn] } : { type, turn: staleTurn };
  await screen.findByText('[MASK]');
  act(() => socket.push(staleFrame));
  expect(screen.queryByText('[MASK]')).toBeNull();
  expect(screen.queryByText('Restored old')).toBeNull();
  await act(async () => fresh.resolve({ results: [protectedTurn(2, '')], next: null }));
  act(() => socket.push(staleFrame));
  expect(screen.queryByText('Restored old')).toBeNull();
  expect(list).toHaveBeenCalledTimes(2);
});

it('keeps conflicting text absent when revalidation fails', async () => {
  const fresh = deferred();
  const list = vi.fn().mockResolvedValueOnce({ results: [protectedTurn(2, '[MASK]')], next: null }).mockReturnValueOnce(fresh.promise);
  const { socket } = await start(apiFor(list));
  await screen.findByText('[MASK]');
  act(() => socket.push({ type: 'history', turns: [protectedTurn(2, 'Restored old')] }));
  await act(async () => fresh.resolve(Promise.reject(new Error('offline'))));
  expect(screen.queryByText('[MASK]')).toBeNull();
  expect(screen.queryByText('Restored old')).toBeNull();
});

it('settles protected streaming during authorization refresh and permits a later send', async () => {
  const refresh = deferred(); const terminalRefresh = deferred();
  const list = vi.fn().mockResolvedValueOnce({ results: [protectedTurn(1, 'Restored')], next: null }).mockReturnValueOnce(refresh.promise).mockReturnValueOnce(terminalRefresh.promise).mockResolvedValue({ results: [protectedTurn(1, '[OLD]'), protectedTurn(2, '[FINAL]'), protectedTurn(3, '')], next: null });
  const api = apiFor(list); const { view, socket } = await start(api);
  await screen.findByText('Restored');
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  view.rerender(<ChatWorkspace api={api} authorizationVersion={2} renderAnswerExtra={showFrames} />);
  expect(screen.queryByText('Restored')).toBeNull();
  act(() => { socket.push({ type: 'delta', text: '[MASK]' }); socket.push({ type: 'app', name: 'example', payload: { value: 1 } }); socket.push({ type: 'turn', turn: protectedTurn(2, 'Final') }); });
  await act(async () => refresh.resolve({ results: [protectedTurn(1, '[OLD]')], next: null }));
  await act(async () => terminalRefresh.resolve({ results: [protectedTurn(1, '[OLD]'), protectedTurn(2, '[FINAL]')], next: null }));
  expect(await screen.findByText('[FINAL]')).toBeTruthy();
  expect(screen.getByText('[OLD]')).toBeTruthy();
  expect(screen.getByText('example:1')).toBeTruthy();
  act(() => socket.push({ type: 'history', turns: [protectedTurn(1, 'Buffered stale')] }));
  expect(screen.queryByText('Buffered stale')).toBeNull();
  expect(screen.getByText('[OLD]')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'Second' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  act(() => { socket.push({ type: 'delta', text: 'masked' }); socket.push({ type: 'turn', turn: protectedTurn(3, 'Finished') }); });
  await waitFor(() => expect(list).toHaveBeenCalledTimes(4));
  expect(screen.queryByText('Finished')).toBeNull();
  expect(screen.queryByText('masked')).toBeNull();
  expect(socket.sent).toHaveLength(2);
});

it.each(['generating', 'completed'])('does not merge a REST %s row for a pending local send', async (state) => {
  const refresh = deferred();
  const list = vi.fn()
    .mockResolvedValueOnce({ results: [protectedTurn(1, 'Before')], next: null })
    .mockReturnValueOnce(refresh.promise)
    .mockResolvedValue({ results: [protectedTurn(1, '[BEFORE]'), protectedTurn(2, '[DONE]')], next: null });
  const api = apiFor(list);
  const { view, socket } = await start(api);
  await screen.findByText('Before');
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  view.rerender(<ChatWorkspace api={api} authorizationVersion={2} renderAnswerExtra={showFrames} />);
  act(() => { socket.push({ type: 'delta', text: 'Streaming' }); socket.push({ type: 'app', name: 'example', payload: { value: 1 } }); });
  await act(async () => refresh.resolve({ results: [protectedTurn(1, '[BEFORE]'), turn(2, 'REST answer', { state, protected_response: true })], next: null }));
  expect(screen.getByText('Streaming')).toBeTruthy();
  expect(screen.queryByText('REST answer')).toBeNull();
  act(() => socket.push({ type: 'turn', turn: protectedTurn(2, 'Socket answer') }));
  expect(await screen.findByText('[DONE]')).toBeTruthy();
  expect(screen.getByText('example:1')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'Second' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  expect(socket.sent).toHaveLength(2);
});

it('keeps a delayed initial page from duplicating a local send', async () => {
  const initial = deferred();
  const list = vi.fn().mockReturnValueOnce(initial.promise);
  const { socket } = await start(apiFor(list));
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  act(() => socket.push({ type: 'delta', text: 'Live pending' }));
  await act(async () => initial.resolve({ results: [turn(2, '', { state: 'generating' })], next: null }));
  expect(screen.getByText('Live pending')).toBeTruthy();
  expect(screen.getAllByText('First')).toHaveLength(1);
  act(() => socket.push({ type: 'turn', turn: turn(2, 'Done') }));
  expect(screen.getByText('Done')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'Second' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  expect(socket.sent).toHaveLength(2);
});

it('loads an older page when a streaming delta arrives during the request', async () => {
  const older = deferred();
  const list = vi.fn().mockResolvedValueOnce({ results: [turn(2, 'Recent')], next: 'older' }).mockReturnValueOnce(older.promise);
  const { socket } = await start(apiFor(list));
  await screen.findByText('Recent');
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'Question' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
  act(() => socket.push({ type: 'delta', text: 'Streaming' }));
  await act(async () => older.resolve({ results: [turn(1, 'Older')], next: null }));
  expect(screen.getByText('Older')).toBeTruthy();
  expect(screen.getByText('Streaming')).toBeTruthy();
});

it('revalidates an older page that conflicts with protected socket history', async () => {
  const fresh = deferred();
  const recent = turn(3, 'Recent');
  const older = turn(1, 'Older');
  const masked = protectedTurn(2, '[OLDER]');
  const list = vi.fn()
    .mockResolvedValueOnce({ results: [recent], next: 'older' })
    .mockResolvedValueOnce({ results: [older, masked], next: null })
    .mockReturnValueOnce(fresh.promise);
  const { socket } = await start(apiFor(list));
  await screen.findByText('Recent');
  act(() => socket.push({ type: 'history', turns: [protectedTurn(2, 'Restored old'), recent] }));
  expect(screen.getByText('Restored old')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
  await screen.findByText('Older');
  expect(screen.queryByText('Restored old')).toBeNull();
  await act(async () => fresh.resolve({ results: [older, masked, recent], next: null }));
  expect(screen.getByText('[OLDER]')).toBeTruthy();
  expect(screen.getAllByText('Older')).toHaveLength(1);
});

it('refreshes protected replies on both loaded pages after authorization changes', async () => {
  const list = vi.fn()
    .mockResolvedValueOnce({ results: [protectedTurn(2, 'Recent visible')], next: 'older' })
    .mockResolvedValueOnce({ results: [protectedTurn(1, 'Older visible')], next: null })
    .mockResolvedValueOnce({ results: [protectedTurn(2, '[RECENT]')], next: 'older' })
    .mockResolvedValueOnce({ results: [protectedTurn(1, '[OLDER]')], next: null });
  const api = apiFor(list);
  const { view } = await start(api);
  await screen.findByText('Recent visible');
  fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
  await screen.findByText('Older visible');
  view.rerender(<ChatWorkspace api={api} authorizationVersion={2} renderAnswerExtra={showFrames} />);
  expect(screen.queryByText('Older visible')).toBeNull();
  expect(await screen.findByText('[OLDER]')).toBeTruthy();
  expect(screen.getByText('[RECENT]')).toBeTruthy();
  expect(list).toHaveBeenLastCalledWith(7, { cursor: 'older' });
});

it('invalidates old socket callbacks and older displays on reconnect', async () => {
  const reconnect = deferred();
  const list = vi.fn().mockResolvedValueOnce({ results: [protectedTurn(2, 'Current')], next: 'older' }).mockResolvedValueOnce({ results: [protectedTurn(1, 'Older restored')], next: null }).mockReturnValueOnce(reconnect.promise).mockResolvedValue({ results: [protectedTurn(2, '[FRESH]'), protectedTurn(1, '[OLDER]')], next: null });
  const { socket } = await start(apiFor(list));
  await screen.findByText('Current');
  fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
  await screen.findByText('Older restored');
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'Interrupted' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  const oldCallback = socket.onmessage;
  act(() => socket.close(1006));
  expect(screen.queryByText('Older restored')).toBeNull();
  await waitFor(() => expect(Socket.instances.length).toBe(2), { timeout: 2500 });
  act(() => { Socket.instances[1].open(); Socket.instances[1].push({ type: 'history', turns: [protectedTurn(2, '[FRESH]'), turn(3, 'Stored interrupted')] }); oldCallback({ data: JSON.stringify({ type: 'history', turns: [protectedTurn(1, 'Stale socket')] }) }); });
  await act(async () => reconnect.resolve({ results: [protectedTurn(2, '[CURRENT]'), protectedTurn(1, '[OLDER]')], next: null }));
  expect(await screen.findByText('[OLDER]')).toBeTruthy();
  expect(screen.getByText('[FRESH]')).toBeTruthy();
  expect(screen.getByText('Stored interrupted')).toBeTruthy();
  expect(screen.queryByText('Stale socket')).toBeNull();
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat.message' }), { target: { value: 'After reconnect' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  expect(Socket.instances[1].sent).toHaveLength(1);
  act(() => Socket.instances[1].push({ type: 'error', code: 'protected_content_unavailable' }));
  expect(screen.getByText('Chat.noAnswerTitle')).toBeTruthy();
});

it('shows [MASKED] in a stored answer as the grey protected mark', async () => {
  const { socket } = await start(apiFor(vi.fn().mockResolvedValue({ results: [turn(1, 'Name: [MASKED]')], next: null })));
  expect(socket).toBeTruthy();
  const mark = await waitFor(() => { const found = document.querySelector('mark'); expect(found).toBeTruthy(); return found; });
  expect(mark.textContent).toBe('Chat.protectedMark');
  expect(document.body.textContent).not.toContain('[MASKED]');
});

it('marks only the running turn after the refusal notice: the reason and a new chat, no Retry; other failures keep Retry', async () => {
  const api = { ...apiFor(vi.fn().mockResolvedValue({ results: [], next: null })), createChat: vi.fn().mockResolvedValue({ id: 8, title: 'New chat' }) };
  const { socket } = await start(api);
  const input = () => screen.getByRole('textbox', { name: 'Chat.message' });
  fireEvent.change(input(), { target: { value: 'First question' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  act(() => socket.push({ type: 'error', code: 'provider_error' }));
  expect(screen.getByText('Chat.noAnswerTitle')).toBeTruthy();
  fireEvent.change(input(), { target: { value: 'Second question' } });
  fireEvent.click(screen.getByRole('button', { name: 'Chat.send' }));
  act(() => socket.push({ type: 'notice', code: 'protected_history_unverified' }));
  act(() => socket.push({ type: 'error', code: 'protected_history_unverified' }));
  expect(screen.getAllByText('Chat.historyUnusableTitle')).toHaveLength(1);
  expect(screen.getAllByText('Chat.noAnswerTitle')).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: 'Chat.retry' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Chat.askInNewChat' }));
  await waitFor(() => expect(api.createChat).toHaveBeenCalled());
  // The question waits as an unsent draft in the new chat.
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Chat.message' }).value).toBe('Second question'));
});

it('clears protected content and rejects late pages on access loss', async () => {
  const refresh = deferred();
  const api = apiFor(vi.fn().mockResolvedValueOnce({ results: [protectedTurn(1, 'Visible')], next: 'older' }).mockReturnValueOnce(refresh.promise));
  const { socket } = await start(api);
  await screen.findByText('Visible');
  fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
  expect(screen.getByText('Visible')).toBeTruthy();
  act(() => socket.close(4403));
  expect(screen.queryByText('Visible')).toBeNull();
  await act(async () => refresh.resolve({ results: [protectedTurn(1, 'Late')], next: null }));
  expect(screen.queryByText('Late')).toBeNull();
  expect(screen.getByText('Chat.accessLost')).toBeTruthy();
});

it('accepts the first history after a pre-open transport error', async () => {
  const first = deferred();
  const api = apiFor(vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue({ results: [protectedTurn(1, 'Fresh history')], next: null }));
  render(<ChatWorkspace api={api} />);
  fireEvent.click(await screen.findByText('Budget'));
  await waitFor(() => expect(Socket.instances.length).toBe(1));
  act(() => Socket.instances[0].close(1006));
  await act(async () => first.resolve({ results: [protectedTurn(1, 'Authorized page')], next: null }));
  expect(await screen.findByText('Authorized page')).toBeTruthy();
  await waitFor(() => expect(Socket.instances.length).toBe(2), { timeout: 2500 });
  act(() => { Socket.instances[1].open(); Socket.instances[1].push({ type: 'history', turns: [protectedTurn(1, 'Fresh history')] }); });
  expect(await screen.findByText('Fresh history')).toBeTruthy();
});
