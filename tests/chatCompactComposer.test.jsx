// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => ({
  'Chat.effort.medium': 'Gründlich', 'Chat.longChatShort': 'Lange Unterhaltung: ältere Teile werden zusammengefasst.',
  'Chat.newChat': 'Neuer Chat', 'Chat.send': 'Senden',
  'Chat.stop': 'Stoppen', 'Chat.stopAnswer': 'Antwort stoppen', 'Chat.dismissNotice': 'Hinweis schliessen',
  'Chat.message': 'Nachricht', 'Chat.chooseModel': 'Modell wählen',
}[key] || key), i18n: { language: 'de' } }) }));
vi.mock('@mui/icons-material/MoreVert', () => ({ default: () => null }));

import { ChatComposer } from '../src/chat/ChatComposer';
import { createAppTheme } from '../src/theme/createAppTheme';
import { ThemeProvider } from '@mui/material';

it.each(['light', 'dark'])('draws no outline around the focused message field in the %s kit theme (UCM-CHAT-27-T1)', (mode) => {
  render(<ThemeProvider theme={createAppTheme({ palette: { mode, primary: { main: '#3D5A99' } } })}><ChatComposer /></ThemeProvider>);
  const input = screen.getByRole('textbox', { name: 'Nachricht' });
  act(() => input.focus());
  const root = input.closest('.MuiOutlinedInput-root');
  expect(root.className).toContain('Mui-focused');
  expect(getComputedStyle(root.querySelector('.MuiOutlinedInput-notchedOutline')).display).toBe('none');
});

it.each(['standard', 'compact'])('gates the single send action and keeps Shift+Enter for line breaks (layout "%s" has no effect)', (layout) => {
  const onSend = vi.fn();
  const onStop = vi.fn();
  const composer = (props) => <ChatComposer layout={layout} value="hello" onSend={onSend} onStop={onStop} {...props} />;
  const view = render(composer({}));
  for (const props of [{ value: ' ' }, { archived: true }, { connected: false },
    { usageLimit: { usedUsdMicros: 1, limitUsdMicros: 1, period: 'month', resetsAt: '2027-01-01' } }]) {
    view.rerender(composer(props));
    expect(screen.getByRole('button', { name: 'Senden' }).disabled).toBe(true);
  }
  view.rerender(composer({}));
  const input = screen.getByRole('textbox', { name: 'Nachricht' });
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onSend.mock.calls).toEqual([[]]); // In controlled mode the host already owns the text.
  view.rerender(composer({ running: true }));
  expect(screen.queryByRole('button', { name: 'Senden' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Antwort stoppen' }));
  expect(onStop).toHaveBeenCalledOnce();
});
import ChatWorkspace from '../src/chat/ChatWorkspace';
import ModelPicker from '../src/chat/ModelPicker';

const entries = [{ id: 'sonnet', label: 'Claude Sonnet 4.5', provider: 'anthropic', level: 'balanced', efforts: ['low', 'medium'], default: true }];
const selection = { entry: 'sonnet', effort: 'medium' };

class FakeSocket {
  static instances = [];
  constructor() { this.readyState = 0; this.sent = []; FakeSocket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  send(data) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
}

const chats = [
  { id: 7, title: 'Budget', archived_at: null, model: 'sonnet', effort: 'medium' },
  { id: 8, title: 'Planning', archived_at: null, model: 'sonnet', effort: 'medium' },
];
function makeApi(extra = {}) {
  return {
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn().mockResolvedValue({ entries, default: { model: 'sonnet', effort: 'medium' } }),
    listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : chats, next: null })),
    listTurns: vi.fn().mockResolvedValue({ results: [{ id: 21, seq: 1, usage: { context_tokens: 100 } }], next: null }),
    createChat: vi.fn().mockResolvedValue({ ...chats[0], id: 9, title: 'New chat' }),
    updateChat: vi.fn().mockResolvedValue(chats[0]), deleteChat: vi.fn().mockResolvedValue(null),
    ...extra,
  };
}

async function openWorkspace(api, props = {}) {
  const result = render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} longChatTokens={1} {...props} />);
  fireEvent.click(await screen.findByText('Budget'));
  await waitFor(() => expect(FakeSocket.instances.length).toBeGreaterThan(0));
  act(() => FakeSocket.instances.at(-1).open());
  await screen.findByText('Lange Unterhaltung: ältere Teile werden zusammengefasst.');
  return result;
}

beforeEach(() => { globalThis.WebSocket = FakeSocket; });
afterEach(() => { cleanup(); delete globalThis.WebSocket; FakeSocket.instances = []; });

const frameOf = () => screen.getByRole('textbox', { name: 'Nachricht' }).closest('.MuiTextField-root').parentElement;
const follows = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('one chat composer', () => {
  const settings = <button type="button">5 Interviews</button>;
  const picker = <ModelPicker entries={entries} selection={selection} />;

  it('puts the released context on top, then the text, then settings, model, microphone and Send', () => {
    const { container } = render(<ChatComposer value="" onChange={() => {}} onSend={() => {}} context={<span>Excerpt A</span>} permissions={settings} actions={picker}
      dictation={{ provider: 'openai', maxSeconds: 60, ready: true, appName: 'App', transcribe: vi.fn() }} />);
    const context = screen.getByText('Excerpt A');
    const input = screen.getByRole('textbox', { name: 'Nachricht' });
    const settingsButton = screen.getByRole('button', { name: '5 Interviews' });
    const model = screen.getByRole('button', { name: /Sonnet 4\.5/ });
    const send = screen.getByRole('button', { name: 'Senden' });
    expect(follows(context, input)).toBe(true);
    expect(follows(input, settingsButton)).toBe(true);
    expect(follows(settingsButton, model)).toBe(true);
    expect(follows(model, send)).toBe(true);
    // One bordered frame holds all of it; no gear and no number.
    const frame = input.closest('.MuiTextField-root').parentElement.parentElement;
    for (const part of [context, settingsButton, model, send]) expect(frame.contains(part)).toBe(true);
    expect(container.querySelector('[data-testid="SettingsOutlinedIcon"]')).toBeNull();
    expect(getComputedStyle(frame).borderTopStyle).toBe('solid');
    // The settings slot is visible and may shrink; the model slot keeps its size.
    const slot = settingsButton.parentElement;
    expect(getComputedStyle(slot).display).not.toBe('none');
    expect(getComputedStyle(slot).minWidth).toMatch(/^0(px)?$/);
    expect(getComputedStyle(slot).overflow).toBe('hidden');
    expect(follows(frame.firstElementChild, input)).toBe(true);
  });

  it('is one line when neither settings nor model are offered, also with a mounted control that shows nothing', () => {
    const view = render(<ChatComposer value="" onChange={() => {}} onSend={() => {}} />);
    expect(frameOf().contains(screen.getByRole('button', { name: 'Senden' }))).toBe(true);
    view.rerender(<ChatComposer value="" onChange={() => {}} onSend={() => {}} permissions={settings} hasPermissions={false} />);
    // The control stays mounted (it has to learn whether settings exist) but takes no row.
    expect(frameOf().contains(screen.getByRole('button', { name: 'Senden' }))).toBe(true);
    expect(getComputedStyle(screen.getByText('5 Interviews', { selector: 'button' }).parentElement).display).toBe('none');
    view.rerender(<ChatComposer value="" onChange={() => {}} onSend={() => {}} permissions={settings} />);
    expect(getComputedStyle(screen.getByRole('button', { name: '5 Interviews' }).parentElement).display).not.toBe('none');
  });

  it('treats a rendered 0 as context', () => {
    render(<ChatComposer value="" onChange={() => {}} onSend={() => {}} context={0} actions={picker} />);
    // The context comes before the text box in document order, inside the same frame.
    const zero = screen.getByText('0');
    const input = screen.getByRole('textbox', { name: 'Nachricht' });
    expect(follows(zero, input)).toBe(true);
    expect(frameOf().parentElement.contains(zero)).toBe(true);
  });

  it('sends on Enter, inserts a line break on Shift+Enter, and swaps Send for Stop in the same place', () => {
    const onSend = vi.fn(); const onStop = vi.fn();
    const { rerender } = render(<ChatComposer value="Hallo" onChange={() => {}} onSend={onSend} onStop={onStop} permissions={settings} actions={picker} />);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nachricht' }), { key: 'Enter', code: 'Enter' });
    expect(onSend).toHaveBeenCalledTimes(1);
    // Shift+Enter is left to the textarea (not prevented), which inserts the line break.
    expect(fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nachricht' }), { key: 'Enter', code: 'Enter', shiftKey: true })).toBe(true);
    expect(onSend).toHaveBeenCalledTimes(1);
    const sendParent = screen.getByRole('button', { name: 'Senden' }).parentElement;
    rerender(<ChatComposer value="Hallo" onChange={() => {}} onSend={onSend} onStop={onStop} permissions={settings} actions={picker} running />);
    expect(screen.queryByRole('button', { name: 'Senden' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Antwort stoppen' }).parentElement).toBe(sendParent);
    fireEvent.click(screen.getByRole('button', { name: 'Antwort stoppen' }));
    expect(onStop).toHaveBeenCalledTimes(1);
    rerender(<ChatComposer value="Hallo" onChange={() => {}} onSend={onSend} onStop={onStop} permissions={settings} actions={picker} />);
    expect(screen.getByRole('button', { name: 'Senden' })).toBeTruthy();
  });

  it('writes the model on the button with its short name and version', () => {
    render(<ModelPicker entries={entries} selection={selection} />);
    expect(screen.getByRole('button', { name: 'Sonnet 4.5 · Gründlich ▾' })).toBeTruthy();
  });
});

describe('long chat notice in the one composer', () => {
  it('closes the notice for one chat across renders and shows it for another chat', async () => {
    const api = makeApi();
    const result = await openWorkspace(api);
    fireEvent.click(screen.getByRole('button', { name: 'Hinweis schliessen' }));
    expect(screen.queryByText('Lange Unterhaltung: ältere Teile werden zusammengefasst.')).toBeNull();
    result.rerender(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} longChatTokens={1} />);
    expect(screen.queryByText('Lange Unterhaltung: ältere Teile werden zusammengefasst.')).toBeNull();
    fireEvent.click(await screen.findByText('Planning'));
    await screen.findByText('Lange Unterhaltung: ältere Teile werden zusammengefasst.');
  });

  it('shows the same composer and notice whatever composerLayout the app still passes', async () => {
    await openWorkspace(makeApi(), { composerLayout: 'standard' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Nachricht' }), { target: { value: 'Hallo' } });
    expect(screen.getByRole('button', { name: 'Senden' }).className).toContain('MuiIconButton-root');
    expect(screen.getByRole('button', { name: 'Hinweis schliessen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Antwort stoppen' })).toBeNull();
  });
});
