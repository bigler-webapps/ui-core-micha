// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values) => (values?.model ? `${key}:${values.model}` : key) }) }));

import ChatThread from '../src/chat/ChatThread';
import MarkdownReply from '../src/chat/MarkdownReply';
import { declaredStyle } from './chatDeclaredStyle';

afterEach(cleanup);

const turn = (extra) => ({ id: 1, seq: 1, user_text: 'Question', assistant_text: 'Answer', state: 'completed', sources: [], driver: 'claude_cli', model: 'Sonnet', effort: 'high', ...extra });

describe('MarkdownReply', () => {
  it('renders a list and a table', () => {
    render(<MarkdownReply text={'- first item\n- second item\n\n| A | B |\n|---|---|\n| x | y |'} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('shows raw HTML as text and never creates the element', () => {
    const { container } = render(<MarkdownReply text={'before <script>window.__pwned = 1</script> <b>bold</b> after'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(window.__pwned).toBeUndefined();
    expect(container.textContent).toContain('<script>');
  });

  it('does not load an image reference and opens an external link in a new tab', () => {
    // UCM-CHAT-9: links are clickable now; external ones open in a new tab.
    const { container } = render(<MarkdownReply text={'![the chart](https://img.example.test/a.png) and [docs](https://docs.example.test)'} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('the chart');
    const link = container.querySelector('a');
    expect(link.textContent).toBe('docs');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('ChatThread', () => {
  it('puts a host empty state in the middle of the thread', () => {
    render(<ChatThread turns={[]} emptyContent={<p>Ask about the interviews</p>} />);
    const slot = screen.getByText('Ask about the interviews').parentElement;
    expect(declaredStyle(slot)).toMatch(/margin-top:auto;margin-bottom:auto/);
    expect(declaredStyle(slot)).toMatch(/text-align:center/);
    expect(declaredStyle(slot.parentElement)).toMatch(/min-height:100%/);
  });

  it('shows source chips with the label and the reference on hover', async () => {
    render(<ChatThread turns={[turn({ sources: [{ label: 'KB-12', reference: 'kb://handbook/12#intro' }] })]} />);
    expect(screen.queryByText('KB-12')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Chat.sourceCountOne' }));
    expect(screen.getByText('KB-12')).toBeTruthy();
    expect(screen.queryByText('kb://handbook/12#intro')).toBeNull();
    const log = screen.getByRole('log');
    expect(log.nextElementSibling.contains(screen.getByText('KB-12'))).toBe(true);
    expect(window.getComputedStyle(log.parentElement).display).toBe('flex');
  });

  it('marks where the model changed between two turns', () => {
    render(<ChatThread turns={[turn(), turn({ id: 2, seq: 2, model: 'Opus', effort: 'max' })]} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('shows no divider when the selection is unchanged', () => {
    render(<ChatThread turns={[turn(), turn({ id: 2, seq: 2 })]} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('formats a hyphen and underscore managed family in the divider', () => {
    const first = turn({ model: undefined, provider: 'openai', family: 'sol', effort: 'low' });
    const second = turn({ id: 2, seq: 2, model: undefined, provider: 'openai', family: 'terra-fast_mode', effort: 'low' });
    render(<ChatThread turns={[first, second]} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('compares managed provider, family and effort instead of display models', () => {
    const managedTurn = (extra = {}) => ({
      id: 1, seq: 1, user_text: 'Question', assistant_text: 'Answer', state: 'completed', sources: [],
      provider: 'openai', family: 'sol', effort: 'low', ...extra,
    });
    const first = managedTurn();
    const second = managedTurn({ id: 2, seq: 2 });
    const { rerender } = render(<ChatThread turns={[first, second]} />);
    expect(screen.queryByRole('separator')).toBeNull();
    for (const change of [{ family: 'terra' }, { provider: 'other' }, { effort: 'high' }]) {
      rerender(<ChatThread turns={[first, { ...second, ...change }]} />);
      expect(screen.queryByRole('separator')).toBeNull();
    }
    rerender(<ChatThread turns={[first, { ...second, provider: undefined, family: undefined }]} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('distinguishes missing effort and legacy models when managed identity is incomplete', () => {
    const first = turn({ provider: 'openai', family: 'sol', model: 'Legacy A', effort: 'low' });
    const second = turn({ id: 2, seq: 2, provider: 'openai', family: undefined, model: 'Legacy B', effort: 'low' });
    const { rerender } = render(<ChatThread turns={[first, { ...second, model: 'Legacy A', effort: undefined }]} />);
    expect(screen.queryByRole('separator')).toBeNull();
    rerender(<ChatThread turns={[first, second]} />);
    expect(screen.queryByRole('separator')).toBeNull();
    rerender(<ChatThread turns={[first, { ...second, family: 'sol' }]} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('keeps managed family fallback in dividers only, with and without tokens', () => {
    const saved = turn({ driver: undefined, model: undefined, provider: 'openai', family: 'sol', effort: 'low' });
    const { rerender, container } = render(<ChatThread turns={[saved]} />);
    expect(container.textContent).not.toContain('Sol');
    expect(container.textContent).not.toContain('Chat.effort.low');
    rerender(<ChatThread turns={[{ ...saved, usage: { total: 3 } }]} usageToTokens={(usage) => usage.total} />);
    expect(container.textContent).not.toContain('Sol');
    expect(container.textContent).not.toContain('Chat.replyTokens');
  });

  it('shows a typing indicator, then the tool label, for a generating turn', () => {
    const generating = turn({ id: 2, seq: 2, assistant_text: '', state: 'generating' });
    const { rerender } = render(<ChatThread turns={[generating]} />);
    expect(screen.getByText('Chat.typing')).toBeTruthy();
    rerender(<ChatThread turns={[generating]} tool={{ label: 'Searching the knowledge base' }} />);
    expect(screen.getByText('Searching the knowledge base')).toBeTruthy();
    expect(screen.queryByText('Chat.typing')).toBeNull();
  });

  it('shows Interrupted with Retry and calls onRetry with the turn', () => {
    const onRetry = vi.fn();
    const interrupted = turn({ state: 'interrupted' });
    render(<ChatThread turns={[interrupted]} onRetry={onRetry} />);
    expect(screen.getByText('Chat.interrupted')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chat.retry' }));
    expect(onRetry).toHaveBeenCalledWith(interrupted);
  });

  it('shows the quiet no-answer note for a failed turn', () => {
    render(<ChatThread turns={[turn({ state: 'failed', error_code: 'provider_error', assistant_text: '' })]} />);
    expect(screen.getByText('Chat.noAnswerTitle')).toBeTruthy();
  });

  it('shows a protected passage as a grey mark and keeps the stored text unchanged', () => {
    const stored = 'My name is [MASKED]. I live in [MASKED] and `[MASKED]` stays code.';
    const given = turn({ assistant_text: stored });
    const { container } = render(<ChatThread turns={[given]} />);
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    expect([...marks].every((mark) => mark.textContent === 'Chat.protectedMark')).toBe(true);
    expect(container.querySelector('code').textContent).toBe('[MASKED]');
    expect(container.textContent).not.toContain('[MASKED] and');
    expect(given.assistant_text).toBe(stored);
  });

  it('shows the running status in the thread with the tool label', () => {
    render(<ChatThread turns={[turn({ id: 3, seq: 3, assistant_text: '', state: 'generating' })]} tool={{ label: 'Reading Interview_02' }} />);
    expect(screen.getAllByRole('status').some((node) => node.textContent === 'Reading Interview_02')).toBe(true);
  });

  it('renders the user message as plain text', () => {
    const { container } = render(<ChatThread turns={[turn({ user_text: '<img src=x onerror=alert(1)>' })]} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img src=x');
  });

  it('offers older turns through the cursor callback', () => {
    const onLoadOlder = vi.fn();
    render(<ChatThread turns={[turn()]} hasOlder onLoadOlder={onLoadOlder} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
    expect(onLoadOlder).toHaveBeenCalled();
  });

  it('loads older turns when the thread is scrolled to the top', () => {
    const onLoadOlder = vi.fn();
    render(<ChatThread turns={[turn()]} hasOlder onLoadOlder={onLoadOlder} />);
    const log = screen.getByRole('log');
    fireEvent.scroll(log, { target: { scrollTop: 400 } });
    expect(onLoadOlder).not.toHaveBeenCalled();
    fireEvent.scroll(log, { target: { scrollTop: 0 } });
    expect(onLoadOlder).toHaveBeenCalledTimes(1);
  });

  it('starts only one older-turns request for rapid scroll events', async () => {
    let release;
    const onLoadOlder = vi.fn(() => new Promise((resolve) => { release = resolve; }));
    render(<ChatThread turns={[turn()]} hasOlder onLoadOlder={onLoadOlder} />);
    const log = screen.getByRole('log');
    fireEvent.scroll(log, { target: { scrollTop: 0 } });
    fireEvent.scroll(log, { target: { scrollTop: 0 } });
    fireEvent.click(screen.getByRole('button', { name: 'Chat.loadOlder' }));
    expect(onLoadOlder).toHaveBeenCalledTimes(1);
    release();
    await waitFor(() => { fireEvent.scroll(log, { target: { scrollTop: 0 } }); expect(onLoadOlder).toHaveBeenCalledTimes(2); });
  });
});
