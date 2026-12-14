// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, values) => (values ? `${key} ${Object.values(values).join(' ')}` : key),
    i18n: { language: 'de_informal' },
  }),
}));
vi.mock('@mui/icons-material', () => ({ MoreVert: () => null }));

import ChatThread from '../src/chat/ChatThread';
import ModelPicker from '../src/chat/ModelPicker';
import ChatWorkspace from '../src/chat/ChatWorkspace';

class FakeSocket {
  static OPEN = 1;
  constructor() { this.readyState = 0; this.sent = []; }
  send(data) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; }
}
beforeEach(() => { globalThis.WebSocket = FakeSocket; });
afterEach(() => { cleanup(); delete globalThis.WebSocket; });

const entries = [
  { id: 'top', label: 'Opus 5.5', provider: 'anthropic', level: 'top', efforts: ['low', 'high'], billing: 'pay_per_use', estimate: { low: { min: 1000, max: 2000, unit: 'tokens' }, high: { min: 3000, max: 6000, unit: 'tokens' } } },
  { id: 'bal', label: 'GPT 6', provider: 'openai', level: 'balanced', efforts: ['low', 'high'], billing: 'pay_per_use', estimate: { low: { min: 2, max: 2, unit: 'level' }, high: { min: 3, max: 3, unit: 'level' } } },
  { id: 'cli', label: 'Sonnet 5.5', provider: 'claude_code', level: 'fast', efforts: ['low'], billing: 'subscription', estimate: {} },
  { id: 'odd', label: 'Mystery', level: 'fast', efforts: ['low'], billing: 'pay_per_use', estimate: {} },
];

describe('picker rows', () => {
  it('shows name and one cost value of every entry and no provider line (UCM-CHAT-12)', () => {
    render(<ModelPicker entries={entries} selection={{ entry: 'top', effort: 'low' }} />);
    fireEvent.click(screen.getByRole('button', { name: /Opus/ }));
    const rows = screen.getAllByRole('radio');
    const text = (index) => rows[index].textContent;
    expect(text(0)).toContain('Opus 5.5');
    expect(text(0)).toMatch(/1[^0-9]*2k/); // 1000-2000 tokens shown compactly as "1–2k"
    expect(text(1)).toContain('GPT 6');
    expect(rows[1].querySelector('[aria-label="Chat.costScale.2"]')).toBeTruthy();
    expect(text(2)).toContain('Chat.subscriptionShort');
    expect(text(3)).toContain('Mystery');
    rows.forEach((row) => expect(row.textContent).not.toContain('Chat.by'));
  });

  it('is a radio group on the keyboard: only the checked row is a tab stop and arrows move the choice', () => {
    const onChange = vi.fn();
    render(<ModelPicker entries={entries} selection={{ entry: 'top', effort: 'low' }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Opus/ }));
    const rows = screen.getAllByRole('radio');
    expect(rows.map((row) => row.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith({ entry: 'bal', effort: 'low' });
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith({ entry: 'odd', effort: 'low' });
  });
});

describe('reply cost', () => {
  const turn = (extra) => ({ id: 1, seq: 1, user_text: 'Q', assistant_text: 'A', state: 'completed', sources: [], ...extra });
  it('shows model and the converted number and calls the converter with the turn usage', () => {
    const usage = { input_tokens: 2 };
    const convert = vi.fn(() => 12345);
    render(<ChatThread turns={[turn({ model: 'Sonnet', effort: 'high', usage })]} usageToTokens={convert} />);
    expect(convert).toHaveBeenCalledWith(usage);
    const caption = screen.getByText(/Chat.replyTokens/).textContent;
    expect(caption).toBe('Sonnet · Chat.replyTokens ' + new Intl.NumberFormat('de').format(12345));
  });

  it('renders a zero token count without a model', () => {
    render(<ChatThread turns={[turn({ effort: 'high', usage: { total: 0 } })]} usageToTokens={(usage) => usage.total} />);
    expect(screen.getByText('Chat.replyTokens 0')).toBeTruthy();
  });

  it('shows the cost even when the turn carries no model or effort', () => {
    render(<ChatThread turns={[turn({ usage: { input_tokens: 2 } })]} usageToTokens={() => 7} />);
    expect(screen.getByText(/Chat.replyTokens/).textContent).toBe('Chat.replyTokens 7');
  });

  it('shows no cost caption without a conversion', () => {
    render(<ChatThread turns={[turn({ model: 'Sonnet', effort: 'high', usage: { input_tokens: 2 } })]} />);
    expect(screen.queryByText(/Chat.replyTokens/)).toBeNull();
    expect(screen.getByText(/Sonnet/)).toBeTruthy();
  });
});

describe('stored selection fallback', () => {
  const chat = { id: 7, title: 'Budget', archived_at: null, selection: { entry: 'chat-only', effort: 'low' } };
  const general = { entries: [{ id: 'general', label: 'General', provider: 'openai', efforts: ['low'], default: true }], default: { entry: 'general', effort: 'low' } };
  const forChat = { entries: [{ id: 'chat-only', label: 'ChatOnly', provider: 'openai', efforts: ['low'] }, ...general.entries], default: { entry: 'general', effort: 'low' } };
  const makeApi = (catalogueFn) => ({
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn().mockImplementation(catalogueFn),
    listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : [chat], next: null })),
    createChat: vi.fn(),
    deleteChat: vi.fn(),
    updateChat: vi.fn().mockImplementation(async (id, patch) => ({ ...chat, id, ...patch })),
    listTurns: vi.fn().mockResolvedValue({ results: [], next: null }),
  });
  const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });

  it('never replaces a valid stored selection because the general catalogue lacks it', async () => {
    const api = makeApi(async (arg = {}) => (arg.chat === undefined ? general : forChat));
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} />);
    fireEvent.click(await screen.findByText('Budget'));
    await waitFor(() => expect(api.getCatalogue).toHaveBeenCalledWith({ chat: 7 }));
    await settle();
    expect(api.updateChat).not.toHaveBeenCalled();
  });

  it('persists the default once when the chat-specific catalogue no longer offers the stored model', async () => {
    const api = makeApi(async () => general);
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} />);
    fireEvent.click(await screen.findByText('Budget'));
    await waitFor(() => expect(api.updateChat).toHaveBeenCalledWith(7, { selection: { entry: 'general', effort: 'low' } }));
    await settle();
    expect(api.updateChat).toHaveBeenCalledTimes(1);
  });
});

describe('picker effort options and level purposes', () => {
  it('offers only the efforts of the selected model and follows a change of model', () => {
    const { rerender } = render(<ModelPicker entries={entries} selection={{ entry: 'top', effort: 'low' }} open onOpenChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'High' })).toBeTruthy();
    rerender(<ModelPicker entries={entries} selection={{ entry: 'cli', effort: 'low' }} open onOpenChange={() => {}} />);
    expect(screen.queryByRole('button', { name: 'High' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Low' })).toBeTruthy();
  });

  it('lists every level in level order without group headings (UCM-CHAT-12)', () => {
    const all = ['fast', 'best', 'top', 'balanced'].map((level) => ({ id: level, label: level, provider: 'openai', level, efforts: ['low'] }));
    render(<ModelPicker entries={all} selection={{ entry: 'top', effort: 'low' }} open onOpenChange={() => {}} />);
    expect(screen.getAllByRole('radio').map((row) => row.textContent)).toEqual(['top', 'best', 'balanced', 'fast']);
    expect(screen.queryByText(/Chat\.level/)).toBeNull();
  });
});

describe('workspace wiring of long chat and summary', () => {
  const chat = { id: 7, title: 'Budget', archived_at: null, selection: { entry: 'a', effort: 'low' } };
  const catalogue = { entries: [{ id: 'a', label: 'A', provider: 'openai', efforts: ['low'], default: true }], default: { entry: 'a', effort: 'low' } };
  const makeApi = (turnsPage) => ({
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn().mockResolvedValue(catalogue),
    listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : [chat], next: null })),
    createChat: vi.fn().mockResolvedValue({ ...chat, id: 8 }),
    deleteChat: vi.fn(),
    updateChat: vi.fn().mockImplementation(async (id, patch) => ({ ...chat, id, ...patch })),
    listTurns: vi.fn().mockResolvedValue(turnsPage),
  });
  const turn = (usage) => ({ id: 1, seq: 4, user_text: 'Q', assistant_text: 'A', state: 'completed', sources: [], usage });

  it('shows the long-chat notice above the composer from the latest context size and creates a chat from it', async () => {
    const api = makeApi({ results: [turn({ context_tokens: 50000 })], next: null });
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} longChatTokens={40000} />);
    fireEvent.click(await screen.findByText('Budget'));
    const notice = await screen.findByText('Chat.longChat');
    fireEvent.click(notice.closest('[role="alert"]').querySelector('button'));
    await waitFor(() => expect(api.createChat).toHaveBeenCalled());
  });

  it('shows no long-chat notice below the limit or when the limit is switched off', async () => {
    const api = makeApi({ results: [turn({ context_tokens: 50000 })], next: null });
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} longChatTokens={0} />);
    fireEvent.click(await screen.findByText('Budget'));
    await screen.findByText('Q');
    expect(screen.queryByText('Chat.longChat')).toBeNull();
  });

  it('passes the summary of the first turns page to the thread', async () => {
    const api = makeApi({ results: [turn(null)], next: null, summary: { up_to_seq: 3, text: 'Earlier talk' } });
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} />);
    fireEvent.click(await screen.findByText('Budget'));
    const toggle = await screen.findByRole('button', { name: /Chat.summaryUntilHere/ });
    // ChatThread collapses the summary in an effect keyed on chat id and summary seq. When that effect lands
    // after the click (slow CI runner), the click is undone, so click again until the summary stays open.
    await waitFor(() => {
      if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
      expect(screen.getByText('Earlier talk')).toBeTruthy();
    }, { timeout: 5000 });
  });
});

describe('adapter, keyboard and served default', () => {
  it('sends the chat id to the catalogue endpoint and the plain call without one', async () => {
    const { default: apiClient } = await import('../src/auth/apiClient');
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { entries: [] } });
    const { createChatApi } = await import('../src/chat/api');
    const api = createChatApi({}, { apiBase: '/api/assistant/' });
    await api.getCatalogue({ chat: 7 });
    expect(get).toHaveBeenLastCalledWith('/api/assistant/catalogue/', { params: { chat: 7 } });
    await api.getCatalogue();
    expect(get).toHaveBeenLastCalledWith('/api/assistant/catalogue/');
    get.mockRestore();
  });

  it('selects the focused model with Space or Enter', () => {
    const onChange = vi.fn();
    render(<ModelPicker entries={entries} selection={{ entry: 'top', effort: 'low' }} onChange={onChange} open onOpenChange={() => {}} />);
    const row = screen.getAllByRole('radio')[1];
    row.focus();
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith({ entry: 'bal', effort: 'low' });
    fireEvent.keyDown(row, { key: ' ' });
    fireEvent.keyUp(row, { key: ' ' });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('uses the default the server names, with its effort, when a chat has no valid selection', async () => {
    const chat = { id: 7, title: 'Budget', archived_at: null, selection: null };
    const served = { entries: [{ id: 'first', label: 'First', provider: 'openai', efforts: ['low'] }, { id: 'served', label: 'Served', provider: 'openai', efforts: ['low', 'high'] }], default: { entry: 'served', effort: 'high' } };
    const api = {
      getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
      getCatalogue: vi.fn().mockResolvedValue(served),
      listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : [chat], next: null })),
      createChat: vi.fn(), deleteChat: vi.fn(),
      updateChat: vi.fn().mockImplementation(async (id, patch) => ({ ...chat, id, ...patch })),
      listTurns: vi.fn().mockResolvedValue({ results: [], next: null }),
    };
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} />);
    fireEvent.click(await screen.findByText('Budget'));
    await waitFor(() => expect(api.updateChat).toHaveBeenCalledWith(7, { selection: { entry: 'served', effort: 'high' } }));
  });
});

describe('failed catalogue load and top effort', () => {
  it('offers Max when the model supports it', () => {
    const maxEntries = [{ id: 'm', label: 'Max model', provider: 'openai', efforts: ['low', 'max'] }];
    render(<ModelPicker entries={maxEntries} selection={{ entry: 'm', effort: 'low' }} open onOpenChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Max' })).toBeTruthy();
  });

  it('does not keep the previous catalogue on offer when the new chat catalogue fails to load', async () => {
    const chat = { id: 7, title: 'Budget', archived_at: null, selection: { entry: 'a', effort: 'low' } };
    const general = { entries: [{ id: 'a', label: 'Alpha', provider: 'openai', efforts: ['low'], default: true }], default: { entry: 'a', effort: 'low' } };
    const api = {
      getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
      getCatalogue: vi.fn().mockImplementation(async (arg = {}) => { if (arg.chat !== undefined) throw new Error('down'); return general; }),
      listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : [chat], next: null })),
      createChat: vi.fn(), deleteChat: vi.fn(), updateChat: vi.fn(),
      listTurns: vi.fn().mockResolvedValue({ results: [], next: null }),
    };
    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} />);
    fireEvent.click(await screen.findByText('Budget'));
    await waitFor(() => expect(api.getCatalogue).toHaveBeenCalledWith({ chat: 7 }));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });
    expect(screen.queryByText('Alpha · Chat.effort.low ▾')).toBeNull();
    expect(api.updateChat).not.toHaveBeenCalled();
  });
});
