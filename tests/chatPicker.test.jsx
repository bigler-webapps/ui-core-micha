// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values) => { const translations = { 'Chat.estimateTokensShort': `Chat.estimateTokensShort:${values?.lo}–${values?.hi} tokens`, 'Chat.balanceLabel': `Chat.balanceLabel:${values?.n}`, 'Chat.effortLabel': 'Effort' }; return translations[key] || key; }, i18n: { language: 'en' } }) }));
import ModelPicker from '../src/chat/ModelPicker';
afterEach(() => { cleanup(); delete window.matchMedia; });
const entries = [
  { id: 'sonnet', label: 'Claude Sonnet 4.5', provider: 'anthropic', level: 'balanced', efforts: ['low', 'medium', 'high'], default: true, estimate: { high: { min: 100, max: 240, unit: 'tokens' } }, billing: 'pay_per_use' },
  { id: 'astra', label: 'GPT-6 Astra', provider: 'openai', level: 'top', efforts: ['medium', 'max'], estimate: { medium: { min: 3, max: 3, unit: 'level' } } },
  { id: 'subscription', label: 'Claude Code', provider: 'claude_code', level: 'fast', efforts: ['low'], billing: 'subscription' },
  { id: 'other', label: 'Other', provider: 'openai', level: '', efforts: ['low'], estimate: {} },
];
const selection = { entry: 'sonnet', effort: 'high' };
const show = (props = {}) => { render(<ModelPicker entries={entries} selection={selection} {...props} />); fireEvent.click(screen.getByRole('button', { name: /Sonnet 4\.5 ·/ })); };

describe('ModelPicker', () => {
  it('accepts opaque colons, rejects legacy identities and stale revisions', () => {
    const route = { id: 'issued:route', provider: 'claude', family: 'sonnet', route_label: 'Claude-Abo', policy_revision: 4, efforts: ['low'], estimate: { low: { min: 1, max: 2, unit: 'tokens' } } };
    render(<ModelPicker managed entries={[route, { ...route, id: 'claude:sonnet' }, { ...route, id: 'bad', route_label: 'ChatGPT-Abo' }]} selection={{ entry: route.id, effort: 'low', policy_revision: 3 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chat.unavailable' }));
    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.getByRole('radio').dataset.modelEntry).toBe('issued:route');
    expect(screen.getByRole('radio').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Chat.estimateTokensShort:1–2 tokens')).toBeTruthy();
  });
  it('shows only the commercial chat catalogue when a subscription is completion-only', () => {
    const api = { id: 'api', provider: 'claude', family: 'sonnet', route_label: 'Anthropic API', policy_revision: 6, efforts: ['high'] };
    const entries = [api, { ...api, id: 'lab', provider: 'scicore', family: 'private' },
      { ...api, id: 'future', provider: 'google', family: 'gemini' }, { ...api, id: 'new', family: 'unknown' }];
    render(<ModelPicker managed open entries={entries} selection={{ entry: 'api', policy_revision: 6, effort: 'high' }} />);
    expect(screen.getAllByRole('radio').map((item) => item.dataset.modelEntry)).toEqual(['api']);
    expect(document.body.textContent).not.toMatch(/Claude-Abo|scicore|gemini|private/i);
  });
  it('keeps opaque funding routes distinct and sends their public revision', () => {
    const routes = ['Claude-Abo', 'Anthropic API'].map((route_label, index) => ({ id: `opaque-${index}`, provider: 'claude', family: 'sonnet', label: 'Sonnet', route_label, policy_revision: 4, efforts: ['low', 'high'] }));
    const onChange = vi.fn();
    render(<ModelPicker managed entries={routes} selection={{ entry: 'opaque-0', policy_revision: 4, effort: 'low' }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Sonnet · Claude-Abo/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Claude Sonnet · Anthropic API' }));
    expect(onChange).toHaveBeenCalledWith({ entry: 'opaque-1', policy_revision: 4, effort: 'low' });
  });
  it('rejects ambiguous, mixed and unapproved opaque routes', () => {
    const route = { id: 'issued', provider: 'claude', family: 'sonnet', route_label: 'Claude-Abo', policy_revision: 4, efforts: ['low'] };
    render(<ModelPicker managed entries={[route, { ...route, route_label: 'Anthropic API' }, { ...route, id: 'bad', route_label: 'Private account' }, { id: 'claude:sonnet', provider: 'claude', family: 'sonnet', efforts: ['low'] }]} selection={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chat.unavailable' }));
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
  it('lists server entries directly without provider lines or billing chips', () => {
    show();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.queryByRole('group', { name: /driver/i })).toBeNull();
    expect(screen.queryByText('Chat.payPerUse')).toBeNull();
    expect(within(screen.getByRole('radiogroup')).getByText('Sonnet 4.5')).toBeTruthy();
    expect(screen.queryByText(/Chat\.by:/)).toBeNull();
  });
  it('orders levels, hides empty levels, and leaves unknown levels last without a heading', () => {
    show({ entries: entries.filter((entry) => entry.id !== 'subscription') });
    const allText = screen.getByRole('radiogroup').textContent;
    expect(allText).not.toContain('Chat.level.');
    expect(allText.indexOf('Other')).toBeGreaterThan(allText.indexOf('Sonnet 4.5'));
  });
  it('shows approximate token ranges, relative cost with accessible name, and subscription label', () => {
    show();
    expect(screen.getByText('Chat.estimateTokensShort:100–240 tokens')).toBeTruthy();
    expect(screen.getByLabelText('Chat.costScale.3')).toBeTruthy();
    expect(screen.getByText('Chat.subscriptionShort')).toBeTruthy();
  });
  it('offers supported effort words, calls changes, and falls back effort on model change', () => {
    const onChange = vi.fn(); show({ onChange });
    expect(screen.getByRole('button', { name: 'Low' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Max' })).toBeNull();
    fireEvent.click(screen.getByText('GPT-6 Astra'));
    expect(onChange).toHaveBeenCalledWith({ entry: 'astra', effort: 'medium' });
  });
  it('starts another free model with its default effort and shows that value in its row', () => {
    const estimate = { low: { min: 1, max: 2, unit: 'tokens' }, high: { min: 7, max: 8, unit: 'tokens' } };
    const other = { id: 'b', label: 'Other', level: 'fast', efforts: ['low', 'high'], default_effort: 'high', estimate };
    const onChange = vi.fn();
    // The current effort "low" exists on the other model too, so only its default can lead to "high".
    show({ entries: [entries[0], other], selection: { entry: 'sonnet', effort: 'low' }, onChange });
    expect(screen.getByText('Chat.estimateTokensShort:7–8 tokens')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Other/ }));
    expect(onChange).toHaveBeenCalledWith({ entry: 'b', effort: 'high' });
  });
  it('preselects the default effort, keeps a saved one and ignores an unreleased default', () => {
    const model = { id: 'm', label: 'Model', level: 'fast', efforts: ['low', 'medium'], default_effort: 'medium' };
    const trigger = (entry, saved = null) => {
      render(<ModelPicker entries={[entry]} selection={saved} />);
      const text = screen.getByRole('button').textContent;
      cleanup();
      return text;
    };
    expect(trigger(model)).toContain('Chat.effort.medium');
    expect(trigger(model, { entry: 'm', effort: 'low' })).toContain('Chat.effort.low');
    expect(trigger({ ...model, default_effort: 'max' })).toContain('Chat.effort.low');
  });
  it('applies the default effort on a managed first choice and switch', () => {
    const route = { id: 'one', provider: 'claude', family: 'sonnet', route_label: 'Claude-Abo', policy_revision: 4, efforts: ['low', 'high'], default_effort: 'high' };
    const routes = [route, { ...route, id: 'two', route_label: 'Anthropic API' }];
    const onChange = vi.fn();
    const { rerender } = render(<ModelPicker managed open entries={routes} selection={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Claude Sonnet · Claude-Abo' }));
    expect(onChange).toHaveBeenLastCalledWith({ entry: 'one', policy_revision: 4, effort: 'high' });
    rerender(<ModelPicker managed open entries={routes} selection={{ entry: 'one', policy_revision: 4, effort: 'low' }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Claude Sonnet · Claude-Abo' }));
    expect(onChange).toHaveBeenLastCalledWith({ entry: 'one', policy_revision: 4, effort: 'low' });
    fireEvent.click(screen.getByRole('radio', { name: 'Claude Sonnet · Anthropic API' }));
    expect(onChange).toHaveBeenLastCalledWith({ entry: 'two', policy_revision: 4, effort: 'high' });
  });
  it('shows balance; supports controlled open; a sheet prop no longer forces the bottom sheet (UCM-CHAT-12)', () => {
    const onOpenChange = vi.fn();
    const { rerender, baseElement } = render(<ModelPicker entries={entries} selection={selection} open={false} onOpenChange={onOpenChange} balance={1200} />);
    fireEvent.click(screen.getByRole('button', { name: /Sonnet 4\.5/ }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    rerender(<ModelPicker entries={entries} selection={selection} open balance={1200} sheet />);
    expect(screen.queryByText('Chat.longChatShort')).toBeNull();
    expect(screen.getByText('Chat.balanceLabel:1,200')).toBeTruthy();
    expect(baseElement.querySelector('.MuiDrawer-paperAnchorBottom')).toBeNull();
  });
  it('falls back from an unsupported selection to a default entry', () => {
    render(<ModelPicker entries={entries} selection={{ entry: 'gone', effort: 'high' }} />);
    expect(screen.getByRole('button', { name: /Sonnet 4\.5 · Chat.effort.low/ })).toBeTruthy();
  });
  it('writes the same short name with its version on the button and in the row, never an internal id', () => {
    const ids = [
      { id: 'claude-sonnet-5-5', provider: 'anthropic', level: 'balanced', efforts: ['low'] },
      { id: 'gpt-6-luna', label: 'OpenAI GPT-6 Luna', provider: 'openai', level: 'fast', efforts: ['low'] },
    ];
    render(<ModelPicker entries={ids} selection={{ entry: 'claude-sonnet-5-5', effort: 'low' }} open />);
    // The open picker hides the page behind it from the accessibility tree; the trigger is still there.
    expect(screen.getByRole('button', { name: /^Sonnet 5\.5 · Chat\.effort\.low/, hidden: true })).toBeTruthy();
    expect(screen.getAllByText('Sonnet 5.5').length).toBeGreaterThan(0);
    expect(screen.getByText('GPT-6 Luna')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/claude-sonnet-5-5|gpt-6-luna/);
  });
});
