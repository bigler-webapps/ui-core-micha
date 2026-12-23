// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ChatWorkspace from '../src/chat/ChatWorkspace';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

const stored = { entry: 'stored', effort: 'low', policy_revision: 4 };
const fallback = { ...stored, entry: 'default' };
const withdrawn = { ...stored, entry: 'withdrawn' };
const entries = [stored, fallback].map((choice) => ({
  id: choice.entry, provider: 'claude', family: 'sonnet', policy_revision: choice.policy_revision,
  route_label: choice === stored ? 'Claude-Abo' : 'Anthropic API', efforts: ['low'],
}));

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

function makeApi(chatFields = { selection: stored }, catalogue = { entries, default: fallback, policy: { revision: 4 } }) {
  return {
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn().mockResolvedValue(catalogue),
    getLimit: vi.fn().mockResolvedValue(null),
    getGroupGrants: vi.fn().mockResolvedValue({ supported: true, groups: [] }),
    listChats: vi.fn(async ({ archived } = {}) => ({ results: archived ? [] : [
      { id: 7, title: 'First conversation', ...chatFields },
      { id: 8, title: 'Second conversation', ...chatFields },
    ] })),
    listTurns: vi.fn().mockResolvedValue({ results: [] }),
    updateChat: vi.fn(),
    createChat: vi.fn(),
  };
}

const wsUrl = (id) => `ws://example.test/${id}`;
const field = (name = 'Chat.message') => screen.getByRole('textbox', { name });
const sendButton = () => screen.getByRole('button', { name: 'Chat.send' });
const modelButton = () => screen.queryByRole('button', { name: /Claude-Abo/ });
const grantsButton = () => screen.queryByRole('button', { name: 'Chat.grants' });
const layoutContainer = () => screen.getByRole('log', { name: 'Chat.thread' }).parentElement;
const failedTurn = (selection) => ({
  id: 5, seq: 1, user_text: 'An earlier question', assistant_text: '', state: 'failed',
  error_code: 'provider_error', selection,
});

async function mountWorkspace(props, api = makeApi(), { fieldDisabled = false } = {}) {
  const defaultProps = { api, wsUrl, activeChatId: 7 };
  const view = render(<ChatWorkspace {...defaultProps} {...props} />);
  await screen.findByRole('textbox', {}, { timeout: 10000 });
  const socket = FakeSocket.instances.at(-1);
  act(() => socket.open());
  await waitFor(() => expect(screen.getByRole('textbox').disabled).toBe(fieldDisabled));
  return { api, socket, update: (changes) => view.rerender(<ChatWorkspace {...defaultProps} {...props} {...changes} />) };
}

beforeEach(() => { vi.stubGlobal('WebSocket', FakeSocket); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  FakeSocket.instances = [];
});

describe.each(['standard', 'compact'])('plain window with the %s composer', (composerLayout) => {
  it.each([
    ['stored', stored, stored], ['missing', null, fallback], ['withdrawn', withdrawn, fallback],
  ])('sends the right managed model when the choice is hidden and the stored model is %s', async (_name, selection, chosen) => {
    const { api, socket } = await mountWorkspace({ composerLayout, hideModelPicker: true }, makeApi({ selection }));
    expect(modelButton()).toBeNull();
    expect(document.querySelector('[aria-haspopup="dialog"]')).toBeNull();
    await screen.findByRole('button', { name: 'Chat.grants' });
    expect(screen.getByRole('navigation', { name: 'Chat.chats' })).toBeTruthy();
    expect(screen.getByText('Chat.emptyTitle')).toBeTruthy();
    expect(getComputedStyle(layoutContainer()).justifyContent).toBe('center');
    fireEvent.change(field(), { target: { value: 'A question' } });
    fireEvent.click(sendButton());
    expect(socket.sent).toEqual([{ type: 'send', message: 'A question', selection: chosen }]);
    expect(api.updateChat).not.toHaveBeenCalled();
  });

  it.each(['stored', '', 'withdrawn'])('lets the server resolve a top-level stored model (%s) on send', async (model) => {
    const catalogue = {
      entries: ['stored', 'default'].map((id) => ({ id, model: id, efforts: ['low'], default_effort: 'low' })),
      default: { model: 'default', effort: 'low' },
    };
    const { api, socket } = await mountWorkspace({ composerLayout, hideModelPicker: true }, makeApi({ model, effort: 'low' }, catalogue));
    fireEvent.change(field(), { target: { value: 'A question' } });
    fireEvent.click(sendButton());
    expect(socket.sent).toEqual([{ type: 'send', message: 'A question' }]);
    expect(api.updateChat).not.toHaveBeenCalled();
  });

  it.each(['stored', undefined, 'withdrawn'])('keeps sending with a legacy selection of %s and no catalogue default', async (entry) => {
    const catalogue = { entries: [{ id: 'stored', model: 'stored', efforts: ['low'] }], default: null };
    const api = makeApi(entry === undefined ? {} : { selection: { entry, effort: 'low' } }, catalogue);
    api.updateChat.mockRejectedValue(new Error('Could not save selection'));
    const { socket } = await mountWorkspace({ composerLayout, hideModelPicker: true }, api);
    expect(document.querySelector('[aria-haspopup="dialog"]')).toBeNull();
    if (entry === 'stored') {
      expect(api.updateChat).not.toHaveBeenCalled();
    } else {
      await screen.findByText('Chat.actionError');
      expect(api.updateChat).toHaveBeenCalledWith(7, { selection: { entry: 'stored', effort: 'low' } });
      expect(field().disabled).toBe(false);
    }
    fireEvent.change(field(), { target: { value: 'A question' } });
    fireEvent.click(sendButton());
    expect(socket.sent).toEqual([{ type: 'send', message: 'A question' }]);
  });

  it('keeps a legacy chat usable when the catalogue fails to load', async () => {
    const api = makeApi({});
    api.getCatalogue.mockRejectedValue(new Error('Catalogue unavailable'));
    const { socket } = await mountWorkspace({ composerLayout, hideModelPicker: true }, api);
    fireEvent.change(field(), { target: { value: 'A question' } });
    fireEvent.click(sendButton());
    expect(socket.sent).toEqual([{ type: 'send', message: 'A question' }]);
  });

  it('retries a failed opaque turn with the default when its model was withdrawn', async () => {
    const api = makeApi();
    api.listTurns.mockResolvedValue({ results: [failedTurn(withdrawn)] });
    const { socket } = await mountWorkspace({ composerLayout, hideModelPicker: true }, api);
    expect(modelButton()).toBeNull();
    expect(socket.sent).toEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Chat.retry' }));
    expect(socket.sent).toEqual([{ type: 'send', message: 'An earlier question', selection: fallback }]);
  });

  it.each(['withdrawn', 'invalidated'])('blocks fresh sends and retries after quota exceeded with a %s choice', async (reason) => {
    const api = makeApi();
    api.listTurns.mockResolvedValue({ results: [failedTurn(stored)] });
    const { socket } = await mountWorkspace({ composerLayout, hideModelPicker: true }, api);
    if (reason === 'withdrawn') {
      api.getCatalogue.mockResolvedValue({ entries: entries.slice(1), default: fallback, policy: { revision: 4 } });
    }
    fireEvent.change(field(), { target: { value: 'A different question' } });
    const catalogueCalls = api.getCatalogue.mock.calls.length;
    await act(async () => socket.push({ type: 'error', code: 'quota_exceeded' }));
    expect(api.getCatalogue.mock.calls.length).toBeGreaterThan(catalogueCalls);
    expect(screen.getByText('Chat.usageLimitWithoutChoice')).toBeTruthy();
    expect(field().disabled).toBe(true);
    expect(sendButton().disabled).toBe(true);
    fireEvent.click(sendButton());
    fireEvent.click(screen.getByRole('button', { name: 'Chat.retry' }));
    expect(socket.sent).toEqual([]);
  });

  it('hides the permissions control independently of model choice and navigation', async () => {
    const { api } = await mountWorkspace({ composerLayout, hideChatPermissions: true });
    expect(grantsButton()).toBeNull();
    expect(api.getGroupGrants).not.toHaveBeenCalled();
    expect(modelButton()).toBeTruthy();
    expect(screen.getByRole('navigation')).toBeTruthy();
  });

  it('uses the selected chat without the title, list, drawer or New chat on narrow and wide layouts', async () => {
    const matchMedia = vi.fn((media) => ({
      media, matches: media.includes('max-width'), addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    const api = makeApi();
    api.listTurns.mockResolvedValue({ results: [{
      id: 5, seq: 1, user_text: 'A long chat', assistant_text: 'Answer', state: 'completed', usage: { context_tokens: 40000 },
    }] });
    const { update } = await mountWorkspace({ composerLayout, hideChatNavigation: true, sidePanel: () => 'Side panel content' }, api);
    expect(matchMedia).toHaveBeenCalledWith(expect.stringContaining('max-width'));
    expect(screen.getByRole('button', { name: 'Chat.sidePanel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chat.chats' })).toBeNull();
    expect(screen.queryByText('First conversation')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chat.newChat' })).toBeNull();
    expect(await screen.findByText('Chat.longChatShort')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chat.newConversation' })).toBeNull();
    expect(modelButton()).toBeTruthy();
    await screen.findByRole('button', { name: 'Chat.grants' });

    update({ hideChatNavigation: false });
    fireEvent.click(screen.getByRole('button', { name: 'Chat.chats' }));
    expect(await screen.findByRole('navigation')).toBeTruthy();
    update({});
    expect(screen.queryByRole('button', { name: 'Chat.chats' })).toBeNull();
    expect(screen.queryByRole('navigation', { hidden: true })).toBeNull();

    matchMedia.mockImplementation((media) => ({
      media, matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    cleanup();
    const wide = await mountWorkspace({ composerLayout, hideChatNavigation: true }, api);
    wide.update({ activeChatId: 8 });
    await waitFor(() => expect(FakeSocket.instances.at(-1).url).toBe('ws://example.test/8'));
    expect(screen.queryByText('Second conversation')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chat.newChat' })).toBeNull();
    wide.update({ activeChatId: null });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('Chat.selectChat')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('places the custom start above the bottom composer and sends through the same turn path', async () => {
    const sendResults = [];
    const renderEmptyChat = ({ chat, send, canSend }) => (
      <button disabled={!canSend} onClick={() => {
        sendResults.push(send(`What is in ${chat.title}?`), send('A second question'));
      }}>Ask a starter question</button>
    );
    const { socket } = await mountWorkspace({ composerLayout, renderEmptyChat });
    const starter = await screen.findByRole('button', { name: 'Ask a starter question' });
    const thread = screen.getByRole('log');
    expect(thread.contains(starter)).toBe(true);
    expect(getComputedStyle(thread).flexGrow).toBe('1');
    expect(getComputedStyle(layoutContainer()).justifyContent).not.toBe('center');
    expect(screen.queryByText('Chat.emptyTitle')).toBeNull();
    expect(field().placeholder).toBe('Chat.message');
    expect(modelButton()).toBeTruthy();
    fireEvent.click(starter);
    expect(sendResults).toEqual([true, false]);
    expect(socket.sent).toEqual([{ type: 'send', message: 'What is in First conversation?', selection: stored }]);
    expect(screen.queryByRole('button', { name: 'Ask a starter question' })).toBeNull();
  });

  it.each(['empty', 'error'])('keeps the composer at the bottom during history loading and centres the default after %s', async (outcome) => {
    let resolveHistory;
    let rejectHistory;
    const history = new Promise((resolve, reject) => { resolveHistory = resolve; rejectHistory = reject; });
    const api = makeApi();
    api.listTurns.mockReturnValue(history);
    const renderEmptyChat = vi.fn(() => null);
    await mountWorkspace({ composerLayout, renderEmptyChat }, api);
    expect(renderEmptyChat).not.toHaveBeenCalled();
    expect(screen.queryByText('Chat.emptyTitle')).toBeNull();
    expect(getComputedStyle(screen.getByRole('log')).flexGrow).toBe('1');
    expect(getComputedStyle(layoutContainer()).justifyContent).not.toBe('center');

    await act(async () => {
      if (outcome === 'empty') resolveHistory({ results: [] });
      else rejectHistory(new Error('Cannot load history'));
    });
    expect(screen.getByText('Chat.emptyTitle')).toBeTruthy();
    expect(getComputedStyle(layoutContainer()).justifyContent).toBe('center');
    if (outcome === 'empty') expect(renderEmptyChat).toHaveBeenCalled();
    else {
      expect(renderEmptyChat).not.toHaveBeenCalled();
      expect(screen.getByText('Chat.loadError')).toBeTruthy();
    }
  });

  it('reports that the custom start cannot send once the usage limit is reached', async () => {
    const api = makeApi();
    api.getLimit.mockResolvedValue({
      period: 'day', limit_usd_micros: 10000, used_usd_micros: 10000, resets_at: '2030-01-01T00:00:00Z',
    });
    const renderEmptyChat = vi.fn(() => <p>Starter questions</p>);
    const { socket } = await mountWorkspace({ composerLayout, renderEmptyChat }, api, { fieldDisabled: true });
    await screen.findByText('Chat.limitReached.day');
    const [{ canSend, send }] = renderEmptyChat.mock.lastCall;
    expect(canSend).toBe(false);
    expect(send('A question')).toBe(false);
    expect(socket.sent).toEqual([]);
  });

  it('sets placeholder and accessible name independently', async () => {
    const { update } = await mountWorkspace({ composerLayout, composerPlaceholder: 'Type a question' });
    expect(screen.getByPlaceholderText('Type a question')).toBe(field());
    update({ composerPlaceholder: undefined, composerAriaLabel: 'Ask the assistant' });
    expect(field('Ask the assistant').placeholder).toBe('Chat.message');
    expect(screen.getByText('Chat.emptyTitle')).toBeTruthy();
    expect(modelButton()).toBeTruthy();
  });

  it('combines the options while keeping failed answers, credit and connection status visible', async () => {
    const { socket } = await mountWorkspace({
      composerLayout, layout: 'compact', hideModelPicker: true, hideChatPermissions: true, hideChatNavigation: true,
      composerPlaceholder: 'Type a question', composerAriaLabel: 'Ask the assistant',
      renderEmptyChat: ({ canSend }) => <button disabled={!canSend}>Starter question</button>,
      sidePanel: () => 'Side panel content',
    });
    const input = field('Ask the assistant');
    expect(input.placeholder).toBe('Type a question');
    expect(screen.getByRole('button', { name: 'Starter question' })).toBeTruthy();
    expect(screen.queryByText('First conversation')).toBeNull();
    expect(grantsButton()).toBeNull();
    expect(modelButton()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chat.chats' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chat.newChat' })).toBeNull();

    fireEvent.change(input, { target: { value: 'A question' } });
    fireEvent.click(sendButton());
    act(() => socket.push({ type: 'error', code: 'provider_error' }));
    expect(screen.getByText('Chat.answerIncomplete')).toBeTruthy();
    act(() => socket.push({ type: 'error', code: 'quota_exceeded' }));
    expect(screen.getByText('Chat.usageLimitWithoutChoice')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chat.changeModel' })).toBeNull();
    expect(document.querySelector('[aria-haspopup="dialog"]')).toBeNull();
    await waitFor(() => expect(input.disabled).toBe(true));
    expect(modelButton()).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(socket.sent).toEqual([{ type: 'send', message: 'A question', selection: stored }]);

    vi.useFakeTimers();
    act(() => socket.close());
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('Chat.reconnecting');
    const panelButton = screen.getByRole('button', { name: 'Chat.sidePanel' });
    expect(status.contains(panelButton)).toBe(false);
    expect(getComputedStyle(panelButton.parentElement).alignItems).toBe('center');
    for (const delay of [1000, 2000, 4000]) {
      act(() => { vi.advanceTimersByTime(delay); FakeSocket.instances.at(-1).close(); });
    }
    expect(screen.getByText('Chat.connectionLost')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chat.reconnect' })).toBeTruthy();
    expect(input.disabled).toBe(true);
  });
});
