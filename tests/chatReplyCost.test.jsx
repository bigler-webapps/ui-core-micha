// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ChatThread from '../src/chat/ChatThread';
afterEach(cleanup);
const turn = (usage) => ({ id: 1, seq: 1, user_text: 'Q', assistant_text: 'A', state: 'completed', sources: [], model: 'Sonnet', effort: 'high', usage });
it('shows converted cost for a finished reply and falls back for invalid or absent conversions', () => {
  const convert = vi.fn(() => 6);
  const { rerender } = render(<ChatThread turns={[turn({ input_tokens: 2 })]} usageToTokens={convert} />);
  expect(screen.queryByText(/Sonnet|Chat.replyTokens/)).toBeNull();
  rerender(<ChatThread turns={[turn({ input_tokens: 2 })]} usageToTokens={() => NaN} />);
  expect(screen.queryByText(/Sonnet|Chat.replyTokens/)).toBeNull();
  rerender(<ChatThread turns={[turn(null)]} usageToTokens={convert} />);
  expect(screen.queryByText(/Sonnet|Chat.replyTokens/)).toBeNull();
});

it('hides the model line under a reply only when the host switches it off', () => {
  const { rerender } = render(<ChatThread turns={[turn({ input_tokens: 2 })]} usageToTokens={() => 6} />);
  expect(screen.queryByText(/Sonnet|Chat.replyTokens/)).toBeNull();
  rerender(<ChatThread turns={[turn({ input_tokens: 2 })]} usageToTokens={() => 6} showReplyCaption={false} />);
  expect(screen.queryByText(/Sonnet/)).toBeNull();
  expect(screen.getByText('A')).toBeTruthy();
});

it('omits captions and spacing for two effort-only managed replies', () => {
  const managed = { ...turn(null), model: undefined, provider: 'openai', family: 'sol' };
  const { container } = render(<ChatThread turns={[managed, { ...managed, id: 2, seq: 2 }]} />);
  expect(container.querySelectorAll('.MuiTypography-caption')).toHaveLength(0);
  expect(container.textContent).not.toMatch(/Chat\.effort|·/);
});

it('shows tokens alone including zero, and omits invalid or missing usage', () => {
  const managed = { ...turn({ total: 0 }), model: undefined };
  const { rerender, container } = render(<ChatThread turns={[managed]} usageToTokens={(usage) => usage.total} />);
  expect(screen.queryByText('Chat.replyTokens')).toBeNull();
  for (const value of [NaN, -1, 1.5, Infinity, undefined]) {
    rerender(<ChatThread turns={[{ ...managed, usage: { total: value } }]} usageToTokens={(usage) => usage.total} />);
    expect(container.querySelector('.MuiTypography-caption')).toBeNull();
  }
  rerender(<ChatThread turns={[{ ...managed, usage: null }]} usageToTokens={() => 0} />);
  expect(container.querySelector('.MuiTypography-caption')).toBeNull();
});

it('omits captions while generating', () => {
  const { container } = render(<ChatThread turns={[{ ...turn({ total: 2 }), state: 'generating' }]} usageToTokens={(usage) => usage.total} />);
  expect(container.querySelector('.MuiTypography-caption')).toBeNull();
});
