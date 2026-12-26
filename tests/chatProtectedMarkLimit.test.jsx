// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

import MarkdownReply, { MARKDOWN_LIMIT } from '../src/chat/MarkdownReply';

afterEach(cleanup);

it.each([['below', 0], ['above', MARKDOWN_LIMIT]])('shows [MASKED] as the grey mark in a reply %s the markdown limit', (_where, padding) => {
  const text = `Name: [MASKED] und ${'x'.repeat(padding)} Ort: [MASKED]`;
  expect(text.length > MARKDOWN_LIMIT).toBe(padding > 0);
  const { container } = render(<MarkdownReply text={text} />);
  const marks = container.querySelectorAll('mark');
  expect(marks).toHaveLength(2);
  marks.forEach((mark) => expect(mark.textContent).toBe('Chat.protectedMark'));
  expect(container.textContent).not.toContain('[MASKED]');
});
