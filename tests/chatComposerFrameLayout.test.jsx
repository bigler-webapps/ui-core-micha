// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { composerGrid, declaredStyle } from './chatDeclaredStyle';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'de' } }) }));

import { CHAT_COMPOSER_COMPACT_FIELD_SX, CHAT_COMPOSER_INPUT_ROW_SX, ChatComposer } from '../src/chat/ChatComposer';
import ModelPicker, { CHAT_MODEL_TRIGGER_EFFORT_SX, CHAT_MODEL_TRIGGER_SHORT_SX } from '../src/chat/ModelPicker';

afterEach(cleanup);

const entries = [{ id: 'sonnet', label: 'Claude Sonnet 4.5', level: 'balanced', efforts: ['low', 'medium'], default: true }];
const selection = { entry: 'sonnet', effort: 'medium' };
const field = () => screen.getByRole('textbox', { name: 'Chat.message' });
const props = { value: '', onChange: () => {}, onSend: () => {} };

describe('composer frame layout', () => {
  it('is one grid row (text, then microphone and Send) without settings and model, and two rows with them', () => {
    const view = render(<ChatComposer {...props} />);
    const grid = composerGrid(field());
    expect(grid.contains(screen.getByRole('button', { name: 'Chat.send' }))).toBe(true);
    // A two-row composer would declare a second row here.
    expect(declaredStyle(grid)).toContain('grid-template-areas:"field controls"');
    expect(declaredStyle(grid)).not.toContain('perm');
    expect(declaredStyle(grid.parentElement)).toContain('container-type:inline-size');

    view.rerender(<ChatComposer {...props} permissions={<button type="button">5 Interviews</button>} actions={<ModelPicker entries={entries} selection={selection} />} />);
    const twoRows = declaredStyle(composerGrid(field()));
    expect(twoRows).toContain('"field field field" "perm actions controls"');
    // The settings button gets its width first and can be cut; the model button keeps at least 64 px and gets the rest.
    expect(twoRows).toMatch(/grid-template-columns:minmax\(0,\s*max-content\) minmax\(64px,\s*1fr\) auto/);
  });

  it('centres the text vertically with the microphone and Send, and keeps the controls at the bottom of a growing draft', () => {
    expect(CHAT_COMPOSER_COMPACT_FIELD_SX['& .MuiOutlinedInput-root'].alignItems).toBe('center');
    render(<ChatComposer {...props} />);
    const controls = screen.getByRole('button', { name: 'Chat.send' }).parentElement;
    expect(declaredStyle(controls)).toContain('align-self:end');
  });

  it('is a size container named like the query that hides the effort text', () => {
    expect(CHAT_COMPOSER_INPUT_ROW_SX.containerType).toBe('inline-size');
    const [query, clip] = Object.entries(CHAT_MODEL_TRIGGER_EFFORT_SX)[0];
    expect(query).toBe(`@container ${CHAT_COMPOSER_INPUT_ROW_SX.containerName} (max-width: 520px)`);
    // The clip technique with a real 1px box: a bare 1 would mean 100 %.
    expect(clip).toMatchObject({ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' });
  });
});

describe('model button in a tight footer', () => {
  it('keeps the effort in the accessible name, can shrink and ends in an ellipsis', () => {
    render(<ModelPicker entries={entries} selection={selection} />);
    const button = screen.getByRole('button', { name: 'Sonnet 4.5 · Chat.effort.medium ▾' });
    const effort = screen.getByText('· Chat.effort.medium', { exact: false });
    expect(button.contains(effort)).toBe(true);
    expect(effort.textContent).toBe(' · Chat.effort.medium');
    expect(CHAT_MODEL_TRIGGER_SHORT_SX).toMatchObject({ flexShrink: 1, minWidth: 0, maxWidth: '100%' });
    expect(declaredStyle(effort.parentElement)).toContain('text-overflow:ellipsis');
    // The arrow stays outside the cut text.
    expect(effort.parentElement.contains(screen.getByText('▾', { exact: false }))).toBe(false);
  });

  it('shows a long source or route label as one cut line', () => {
    const long = [{ ...entries[0], source_label: 'Ein sehr langer Name der Quelle', label: 'Claude Sonnet 4.5' }, { ...entries[0], id: 'other', source_label: 'Andere Quelle' }];
    render(<ModelPicker entries={long} selection={selection} />);
    const label = screen.getByText('Sonnet 4.5 · Ein sehr langer Name der Quelle', { exact: false });
    expect(declaredStyle(label)).toMatch(/white-space:nowrap/);
    expect(declaredStyle(label)).toContain('overflow:hidden');
  });
});
