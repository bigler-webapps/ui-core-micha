// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';

import { AuthCard } from '../src/layout/AuthCard';

afterEach(cleanup);

/** The declarations of `element` on a screen of this width: jsdom itself does not apply media queries. */
function styleAt(element, width) {
  const styles = {};
  const apply = (rule) => {
    if (!rule.selectorText || !element.matches(rule.selectorText)) return;
    Array.from(rule.style).forEach((name) => { styles[name] = rule.style.getPropertyValue(name); });
  };
  Array.from(document.styleSheets).forEach((sheet) => {
    Array.from(sheet.cssRules).forEach((rule) => {
      if (!rule.media) return apply(rule);
      const from = rule.media.mediaText.match(/min-width:\s*(\d+)px/);
      if (from && Number(from[1]) <= width) Array.from(rule.cssRules).forEach(apply);
      return undefined;
    });
  });
  return styles;
}

const pixels = (...values) => values.reduce((sum, value) => sum + parseFloat(value), 0);

function renderCard() {
  render(
    <ThemeProvider theme={createTheme({ typography: { h4: { fontSize: '31px' } } })}>
      <AuthCard title="Sign in"><div>Form</div></AuthCard>
    </ThemeProvider>,
  );
  const title = screen.getByRole('heading', { level: 1, name: 'Sign in' });
  const card = title.parentElement.parentElement;
  return { title, card, page: card.parentElement };
}

describe('AuthCard', () => {
  it('gives the title the page title step of the theme', () => {
    const { title } = renderCard();
    expect(title.className).toContain('MuiTypography-h4');
    expect(styleAt(title, 375)['font-size']).toBe('31px');
  });

  it.each([
    ['a phone', 375, 24, 32],
    ['a desktop', 1280, 48, 88],
  ])('keeps its insets on %s', (_name, width, side, top) => {
    const { card, page } = renderCard();
    const outer = styleAt(page, width);
    const inner = styleAt(card, width);
    expect(pixels(outer['padding-left'], inner['padding-left'])).toBe(side);
    expect(pixels(outer['padding-right'], inner['padding-right'])).toBe(side);
    expect(pixels(outer['padding-top'], inner['padding-top'])).toBe(top);
  });
});
