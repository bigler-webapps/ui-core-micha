import { describe, expect, it } from 'vitest';
import { chatModelName, entryModelName } from '../src/chat/modelName';
import * as chatEntry from '../src/entries/chat';

describe('chatModelName', () => {
  it('is a public export of the chat entry', () => {
    expect(chatEntry.chatModelName).toBe(chatModelName);
  });

  it('names the released Claude ids with their version', () => {
    expect(chatModelName('claude-sonnet-5-5')).toBe('Sonnet 5.5');
    expect(chatModelName('claude-opus-5-5')).toBe('Opus 5.5');
    expect(chatModelName('claude-haiku-5-5')).toBe('Haiku 5.5');
    expect(chatModelName('claude-fable-5-1')).toBe('Fable 5.1');
  });

  it('names the OpenAI ids', () => {
    expect(chatModelName('gpt-6-luna')).toBe('GPT-6 Luna');
    expect(chatModelName('gpt-6.1-sol')).toBe('GPT-6.1 Sol');
    expect(chatModelName('gpt-6-1-sol')).toBe('GPT-6.1 Sol');
  });

  it('turns an unknown id into readable words, never the raw id', () => {
    const name = chatModelName('acme-quartz-large');
    expect(name).toBe('Acme Quartz Large');
    expect(name).not.toContain('-');
  });

  it('lets a server label win, strips the vendor and keeps the version', () => {
    expect(chatModelName('claude-sonnet-5-5', 'Claude Sonnet 5.5')).toBe('Sonnet 5.5');
    expect(chatModelName('gpt-6-luna', 'OpenAI GPT-6 Luna')).toBe('GPT-6 Luna');
    expect(chatModelName('claude-opus-5-5', 'Anthropic Opus 5.5')).toBe('Opus 5.5');
  });

  it('builds from the id when the label is missing or is the id itself', () => {
    expect(chatModelName('claude-haiku-5-5', '')).toBe('Haiku 5.5');
    expect(chatModelName('claude-haiku-5-5', 'claude-haiku-5-5')).toBe('Haiku 5.5');
  });

  it('drops a date suffix', () => {
    expect(chatModelName('claude-sonnet-4-5-20250929')).toBe('Sonnet 4.5');
    expect(chatModelName('claude-opus-5-20260101')).toBe('Opus 5');
  });

  it('reads the older order with the version before the family', () => {
    expect(chatModelName('claude-3-5-sonnet')).toBe('Sonnet 3.5');
    expect(chatModelName('claude-3-5-sonnet-20241022')).toBe('Sonnet 3.5');
  });

  it('drops an anthropic/ or openai: prefix', () => {
    expect(chatModelName('anthropic/claude-sonnet-5-5')).toBe('Sonnet 5.5');
    expect(chatModelName('openai:gpt-6-luna')).toBe('GPT-6 Luna');
  });

  it('takes a single argument with spaces or capitals as a label, without its vendor', () => {
    expect(chatModelName('Claude Sonnet 5.5')).toBe('Sonnet 5.5');
    expect(chatModelName('OpenAI GPT-6 Luna')).toBe('GPT-6 Luna');
  });

  it('builds the name of an entry from its model when the label is only the id or the model', () => {
    const entry = { id: 'claude-sonnet-5-5', model: 'claude-sonnet-5-5-20260101' };
    expect(entryModelName({ ...entry, label: 'claude-sonnet-5-5' })).toBe('Sonnet 5.5');
    expect(entryModelName({ ...entry, label: 'claude-sonnet-5-5-20260101' })).toBe('Sonnet 5.5');
    expect(entryModelName({ ...entry, label: 'Claude Sonnet 5.5' })).toBe('Sonnet 5.5');
    expect(entryModelName(entry)).toBe('Sonnet 5.5');
  });
});
