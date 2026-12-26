// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({
  t: (key, values) => values ? `${key}:${Object.values(values).join(':')}` : key,
  i18n: { language: 'en' },
}) }));
vi.mock('@mui/icons-material/MoreVert', () => ({ default: () => null }));

import ChatWorkspace from '../src/chat/ChatWorkspace';
import MarkdownReply from '../src/chat/MarkdownReply';
import ModelPicker from '../src/chat/ModelPicker';

class FakeSocket {
  static OPEN = 1;
  static instances = [];
  constructor(url) { this.url = url; this.readyState = 0; this.sent = []; FakeSocket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  push(frame) { this.onmessage?.({ data: JSON.stringify(frame) }); }
  send(data) { this.sent.push(JSON.parse(data)); }
  close(code = 1000) { this.readyState = 3; this.onclose?.({ code }); }
}

const selection = { entry: 'sonnet', effort: 'medium' };
const chat = { id: 7, title: 'Budget', archived_at: null, model: 'sonnet', effort: 'medium' };
const catalogue = { entries: [{ id: 'sonnet', model: 'sonnet', label: 'Claude Sonnet', provider: 'anthropic', level: 'balanced', efforts: ['medium'] }], default: { model: 'sonnet', effort: 'medium' } };

function makeApi(extra = {}) {
  return {
    getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
    getCatalogue: vi.fn().mockResolvedValue(catalogue),
    listChats: vi.fn().mockImplementation(async ({ archived } = {}) => ({ results: archived ? [] : [chat], next: null })),
    listTurns: vi.fn().mockResolvedValue({ results: [], next: null }),
    createChat: vi.fn().mockResolvedValue({ ...chat, id: 8 }),
    updateChat: vi.fn().mockResolvedValue(chat), deleteChat: vi.fn().mockResolvedValue(null),
    ...extra,
  };
}

async function openWorkspace(api, props = {}) {
  render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} {...props} />);
  fireEvent.click(await screen.findByText('Budget'));
  await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
  act(() => FakeSocket.instances[0].open());
  return FakeSocket.instances[0];
}

beforeEach(() => { globalThis.WebSocket = FakeSocket; });
afterEach(() => { cleanup(); delete globalThis.WebSocket; FakeSocket.instances = []; });

describe('ChatWorkspace stored tool steps', () => {
  it('renders stored tool-step labels from the loaded turn', async () => {
    const api = makeApi({ listTurns: vi.fn().mockResolvedValue({ results: [{ id: 5, seq: 1, user_text: 'Question', assistant_text: 'Answer', state: 'completed', tool_steps: [{ name: 'search', label: 'Search files' }, { name: 'read', label: 'Read document' }], sources: [] }], next: null }) });
    await openWorkspace(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Chat.toolCount:2' }));
    expect(await screen.findByText('Search files')).toBeTruthy();
    expect(screen.getByText('Read document')).toBeTruthy();
    expect(screen.getByText('Chat.toolSteps')).toBeTruthy();
  });
});

describe('MarkdownReply links', () => {
  it('routes app links through the callback and opens safe external links in a new tab', () => {
    const onNavigate = vi.fn();
    const { container } = render(<MarkdownReply text={'[a](/projects/1)\n\n[b](https://example.org)'} onNavigate={onNavigate} />);
    const appLink = screen.getByRole('link', { name: 'a' });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    appLink.dispatchEvent(click);
    expect(onNavigate).toHaveBeenCalledWith('/projects/1');
    expect(click.defaultPrevented).toBe(true);
    const external = screen.getByRole('link', { name: 'b' });
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toContain('noopener');
    expect(container.querySelectorAll('a')).toHaveLength(2);
  });

  it('renders unsafe schemes as text', () => {
    const { container } = render(<MarkdownReply text={'[c](javascript:alert(1))'} />);
    expect(container.querySelector('a')).toBeNull();
  });

  it('does not treat a backslash path that resolves to another host as an app link', () => {
    const onNavigate = vi.fn();
    const { container } = render(<MarkdownReply text={'[d](/\\evil.example/x)'} onNavigate={onNavigate} />);
    const anchor = container.querySelector('a');
    if (anchor) {
      expect(new URL(anchor.getAttribute('href'), window.location.origin).origin).toBe(window.location.origin);
      anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
      // Any navigation stays a path inside the app (react-markdown encodes the backslash as %5C).
      onNavigate.mock.calls.forEach(([path]) => {
        expect(path.startsWith('/') && !path.startsWith('//')).toBe(true);
        expect(new URL(path, window.location.origin).origin).toBe(window.location.origin);
      });
    }
  });
});

describe('ModelPicker estimates', () => {
  it('no longer shows the average cost per answer in the picker (UCM-CHAT-12)', async () => {
    const entries = [
      { ...catalogue.entries[0], average_cost_usd_micros: 125000 },
      { ...catalogue.entries[0], id: 'free', label: 'Free model', average_cost_usd_micros: null },
    ];
    render(<ModelPicker entries={entries} selection={selection} />);
    fireEvent.click(screen.getByRole('button', { name: /Sonnet/ }));
    await screen.findByRole('radiogroup');
    expect(screen.getByRole('radiogroup').textContent).not.toMatch(/estimatePerAnswer|USD/);
  });
});

describe('model name in the usage limit notice', () => {
  it('names the model with its short name and version, never the internal id', async () => {
    const byId = { entries: [{ id: 'claude-sonnet-5-5', provider: 'anthropic', level: 'balanced', efforts: ['medium'] }], default: { entry: 'claude-sonnet-5-5', effort: 'medium' } };
    const socket = await openWorkspace(makeApi({ getCatalogue: vi.fn().mockResolvedValue(byId) }));
    act(() => socket.push({ type: 'error', code: 'quota_exceeded' }));
    expect(await screen.findByText('Chat.usageLimit:Sonnet 5.5')).toBeTruthy();
    expect(document.body.textContent).not.toContain('claude-sonnet-5-5');
  });
});
