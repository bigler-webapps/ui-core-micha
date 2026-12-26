// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('@mui/icons-material', () => ({ MoreVert: () => null }));

import ChatThread from '../src/chat/ChatThread';
import ChatWorkspace from '../src/chat/ChatWorkspace';

afterEach(cleanup);

const makeTurn = (extra = {}) => ({
  id: 1, seq: 1, user_text: 'Question', assistant_text: '', state: 'failed',
  error_code: 'provider_error', sources: [], driver: 'claude_cli', model: 'Sonnet', effort: 'high', ...extra,
});

describe('ChatThread failed-turn message', () => {
  it('replaces the generic alert when the callback handles the error code', () => {
    const failedTurn = makeTurn({ error_code: 'prompt_too_long' });
    const chat = { id: 12 };
    const renderTurnError = vi.fn(({ turn, chat: receivedChat }) => (
      turn.error_code === 'prompt_too_long' && receivedChat === chat ? <div>Freigaben verkleinern</div> : null
    ));

    render(<ChatThread turns={[failedTurn]} chat={chat} renderTurnError={renderTurnError} />);

    expect(screen.getByText('Freigaben verkleinern')).toBeTruthy();
    expect(screen.queryByText('Chat.noAnswerTitle')).toBeNull();
    expect(renderTurnError).toHaveBeenCalledWith({ turn: failedTurn, chat, retry: undefined });
  });

  it('falls back to the quiet note when the callback returns null', () => {
    render(<ChatThread turns={[makeTurn({ error_code: 'provider_error' })]} renderTurnError={() => null} />);
    expect(screen.getByText('Chat.noAnswerTitle')).toBeTruthy();
  });

  it('passes a retry action that retries this turn and omits it in read-only mode', () => {
    const failedTurn = makeTurn();
    const onRetry = vi.fn();
    const renderTurnError = vi.fn(({ retry }) => <button onClick={retry}>Retry custom error</button>);
    const { rerender } = render(<ChatThread turns={[failedTurn]} onRetry={onRetry} renderTurnError={renderTurnError} />);

    fireEvent.click(screen.getByRole('button', { name: 'Retry custom error' }));
    expect(onRetry).toHaveBeenCalledWith(failedTurn);

    rerender(<ChatThread turns={[failedTurn]} onRetry={onRetry} renderTurnError={renderTurnError} readOnly />);
    expect(renderTurnError.mock.calls.at(-1)[0].retry).toBeUndefined();
  });

  it('shows a quiet bordered note with the reason and Retry without the callback, no red alert area', () => {
    const failedTurn = makeTurn();
    const onRetry = vi.fn();
    const { container } = render(<ChatThread turns={[failedTurn]} onRetry={onRetry} />);

    expect(screen.getByText('Chat.noAnswerTitle')).toBeTruthy();
    expect(screen.getByText('Chat.noAnswerReason')).toBeTruthy();
    expect(container.querySelector('.MuiAlert-root')).toBeNull();
    expect(getComputedStyle(screen.getByRole('alert')).borderStyle).toBe('solid');
    fireEvent.click(screen.getByRole('button', { name: 'Chat.retry' }));
    expect(onRetry).toHaveBeenCalledWith(failedTurn);
  });

  it('after the refusal shows the reason and "ask in a new chat", never Retry', () => {
    const refused = makeTurn({ refusal: 'protected_history_unverified' });
    const onRetry = vi.fn();
    const onAskInNewChat = vi.fn();
    render(<ChatThread turns={[refused]} onRetry={onRetry} onAskInNewChat={onAskInNewChat} />);

    expect(screen.getByText('Chat.historyUnusableTitle')).toBeTruthy();
    expect(screen.getByText('Chat.historyUnusableReason')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chat.retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Chat.askInNewChat' }));
    expect(onAskInNewChat).toHaveBeenCalledWith(refused);
  });

  it('offers no new-chat action where the app does not pass one, and marks no other turn', () => {
    const other = makeTurn({ id: 2, seq: 2 });
    render(<ChatThread turns={[makeTurn({ refusal: 'protected_history_unverified' }), other]} onRetry={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Chat.askInNewChat' })).toBeNull();
    // The earlier refused turn has no Retry; the later plain failure keeps it.
    expect(screen.getAllByRole('button', { name: 'Chat.retry' })).toHaveLength(1);
  });

  it('does not call the callback or alter an interrupted turn', () => {
    const renderTurnError = vi.fn(() => <div>Custom error</div>);
    render(<ChatThread turns={[makeTurn({ state: 'interrupted', error_code: 'provider_error' })]} renderTurnError={renderTurnError} />);

    expect(screen.getByText('Chat.interrupted')).toBeTruthy();
    expect(screen.queryByText('Custom error')).toBeNull();
    expect(screen.queryByText('Chat.noAnswerTitle')).toBeNull();
    expect(renderTurnError).not.toHaveBeenCalled();
  });
});

class FakeSocket {
  static instances = [];
  constructor(url) { this.url = url; this.readyState = 0; FakeSocket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  send() {}
  close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
}
FakeSocket.OPEN = 1;

describe('ChatWorkspace renderTurnError', () => {
  beforeEach(() => { globalThis.WebSocket = FakeSocket; });
  afterEach(() => { delete globalThis.WebSocket; FakeSocket.instances = []; });

  it('passes the callback to the thread with the current turn and chat', async () => {
    const failedTurn = makeTurn({ id: 5, error_code: 'prompt_too_long' });
    const chat = { id: 7, title: 'Budget', archived_at: null, model: 'cli-sonnet', effort: 'high' };
    const api = {
      getStatus: vi.fn().mockResolvedValue({ status: 'available' }),
      getCatalogue: vi.fn().mockResolvedValue({ entries: [{ id: 'cli-sonnet', driver: 'claude_cli', model: 'cli-sonnet', label: 'Sonnet', efforts: ['high'] }], default: { model: 'cli-sonnet', effort: 'high' } }),
      listChats: vi.fn().mockResolvedValue({ results: [chat], next: null }),
      listTurns: vi.fn().mockResolvedValue({ results: [failedTurn], next: null }),
    };
    const renderTurnError = vi.fn(({ turn, chat: currentChat }) => (
      turn.error_code === 'prompt_too_long' && currentChat?.id === chat.id ? <div>Custom workspace error</div> : null
    ));

    render(<ChatWorkspace api={api} wsUrl={(id) => `ws://test/${id}`} renderTurnError={renderTurnError} />);
    fireEvent.click(await screen.findByText('Budget'));
    await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
    act(() => FakeSocket.instances[0].open());

    expect(await screen.findByText('Custom workspace error')).toBeTruthy();
    expect(screen.queryByText('Chat.noAnswerTitle')).toBeNull();
    expect(renderTurnError).toHaveBeenCalledWith(expect.objectContaining({
      turn: expect.objectContaining({ id: failedTurn.id, error_code: failedTurn.error_code }),
      chat: expect.objectContaining(chat),
      retry: expect.any(Function),
    }));
  });
});
