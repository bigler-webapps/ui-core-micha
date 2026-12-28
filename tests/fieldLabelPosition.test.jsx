// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Autocomplete, FormControl, InputLabel, MenuItem, OutlinedInput, Select, TextField, ThemeProvider,
} from '@mui/material';

import { createAppTheme } from '../src/theme/createAppTheme';
import { LABEL_REST_OFFSET_VAR } from '../src/theme/tokens';

afterEach(cleanup);

const PALETTE = { primary: { main: '#3D5A99' } };
const theme = createAppTheme({ palette: PALETTE });

const mediaApplies = (rule, touch) => /any-pointer:\s*coarse/.test(rule.media?.mediaText ?? rule.conditionText ?? '') && touch;

// Specificity of one selector (ids, then classes, attributes and pseudo-classes; `:where` counts nothing).
function withoutWhere(selector) {
  let rest = selector;
  for (let start = rest.indexOf(':where('); start !== -1; start = rest.indexOf(':where(')) {
    let depth = 0;
    let end = start + ':where'.length;
    for (; end < rest.length; end += 1) {
      if (rest[end] === '(') depth += 1;
      if (rest[end] === ')') { depth -= 1; if (depth === 0) break; }
    }
    rest = rest.slice(0, start) + rest.slice(end + 1);
  }
  return rest;
}

function specificity(selector) {
  const plain = withoutWhere(selector).replace(/:not\(([^)]*)\)/g, ' $1');
  const ids = (plain.match(/#[\w-]+/g) || []).length;
  const classes = (plain.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) || []).length;
  return ids * 100 + classes * 10;
}

// What the browser would declare for `property` on `element`: the matching rule with the highest specificity, the later
// one on a tie (rules are written in cascade order); a touch device also applies `(any-pointer: coarse)` rules.
function declared(element, property, touch) {
  let value;
  let best = -1;
  const visit = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules && rule.media) {
        if (mediaApplies(rule, touch)) visit(rule.cssRules);
      } else if (rule.selectorText) {
        const found = rule.style.getPropertyValue(property);
        if (!found) continue;
        for (const selector of rule.selectorText.split(',')) {
          let hit = false;
          try { hit = element.matches(selector); } catch { hit = false; }
          const weight = specificity(selector);
          if (hit && weight >= best) { value = found.trim(); best = weight; }
        }
      }
    }
  };
  for (const sheet of document.styleSheets) visit(sheet.cssRules);
  return value;
}

// The custom property reaches the label from the nearest ancestor that declares it.
function inherited(element, property, touch) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const value = declared(node, property, touch);
    if (value) return value;
  }
  return undefined;
}

// Resolves `var(--name, fallback)` from the inside out (a fallback may be a `var()` itself).
function resolveVars(expression, lookup) {
  let rest = expression;
  for (let start = rest.lastIndexOf('var('); start !== -1; start = rest.lastIndexOf('var(')) {
    let depth = 0;
    let end = start + 'var'.length;
    for (; end < rest.length; end += 1) {
      if (rest[end] === '(') depth += 1;
      if (rest[end] === ')') { depth -= 1; if (depth === 0) break; }
    }
    const inner = rest.slice(start + 'var('.length, end);
    const comma = inner.indexOf(',');
    const value = lookup(inner.slice(0, comma).trim()) ?? inner.slice(comma + 1).trim();
    rest = rest.slice(0, start) + value + rest.slice(end + 1);
  }
  return rest;
}

// The transform the label ends up with, with the custom properties resolved.
function labelTransform(label, touch = false) {
  const transform = declared(label, 'transform', touch);
  return resolveVars(transform, (name) => inherited(label, name, touch)).replace(/,\s*/g, ', ');
}

const toPx = (value) => (value.endsWith('rem') ? parseFloat(value) * 16 : parseFloat(value));

// The label's effective font size and line box in px, as the cascade declares them (a unitless or `em` line height
// is relative to the label's own font size).
function labelBox(label, touch) {
  const fontSize = toPx(declared(label, 'font-size', touch));
  const lineHeight = declared(label, 'line-height', touch);
  const line = lineHeight.endsWith('px') ? parseFloat(lineHeight) : parseFloat(lineHeight) * fontSize;
  return { fontSize, line };
}

// Evaluates a length made of px, em and calc(); `em` is the label's font size.
function lengthPx(expression, fontSize) {
  const arithmetic = expression
    .replace(/calc/g, '')
    .replace(/([\d.]+)em/g, (_, number) => String(Number(number) * fontSize))
    .replace(/px/g, '');
  if (!/^[\d.+\-*/() ]+$/.test(arithmetic)) throw new Error(`cannot evaluate ${expression}`);
  return Function(`return (${arithmetic});`)();
}

// The distance from the top of the field to the top of the resting label.
const restingY = (label, touch) => {
  const match = labelTransform(label, touch).match(/^translate\(14px,\s*(.+)\)\s*scale\(1\)$/);
  return match ? lengthPx(match[1], labelBox(label, touch).fontSize) : null;
};

// Space above and below the resting label inside a field of `height` px.
function spaceAroundLabel(label, touch, height) {
  const above = restingY(label, touch);
  return { above, below: height - above - labelBox(label, touch).line };
}

const heightOf = (appTheme, touch) => (touch
  ? appTheme.components.MuiOutlinedInput.styleOverrides.root['@media (any-pointer: coarse)'].minHeight
  : appTheme.components.MuiOutlinedInput.variants.find(({ props }) => props?.multiline === false).style.height);

function expectCentred(label, touch, appTheme = theme) {
  const height = heightOf(appTheme, touch);
  expect(height).toBe(touch ? 44 : 40);
  const { above, below } = spaceAroundLabel(label, touch, height);
  expect(Math.abs(above - below)).toBeLessThanOrEqual(0.01);
  expect(above).toBeGreaterThan(0);
}

const field = (element, appTheme = theme) => render(<ThemeProvider theme={appTheme}>{element}</ThemeProvider>);
const labelOf = (container) => container.querySelector('label.MuiInputLabel-root');
const OPTIONS = ['Alpha', 'Beta'];

const selection = (props) => (
  <TextField select fullWidth label="Role" {...props}>
    {OPTIONS.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
  </TextField>
);

describe('the resting label of an outlined field with one line', () => {
  const cases = {
    'text field': () => <TextField label="Name" />,
    'selection': () => selection({ defaultValue: '' }),
    'selection with FormControl and Select': () => (
      <FormControl>
        <InputLabel id="role">Role</InputLabel>
        <Select labelId="role" label="Role" value="" />
      </FormControl>
    ),
    'field with suggestions': () => (
      <Autocomplete options={OPTIONS} renderInput={(params) => <TextField {...params} label="Name" />} />
    ),
  };

  it.each(Object.keys(cases))('stands in the middle of 40 px with a mouse: %s', (name) => {
    const { container } = field(cases[name]());

    expectCentred(labelOf(container), false);
  });

  it.each(Object.keys(cases))('stands in the middle of 44 px on a touch device: %s', (name) => {
    const { container } = field(cases[name]());

    expectCentred(labelOf(container), true);
  });

  it.each([
    ['a larger body1 font size', { body1: { fontSize: '18px' } }],
    ['a smaller body1 font size in rem', { body1: { fontSize: '0.8rem' } }],
    ['another body1 line height', { body1: { fontSize: '16px', lineHeight: 2 } }],
  ])('stays in the middle in an app theme with %s', (_, typography) => {
    const appTheme = createAppTheme({ palette: PALETTE, typography });
    const { container } = field(<TextField label="Name" />, appTheme);

    expectCentred(labelOf(container), false, appTheme);
    expectCentred(labelOf(container), true, appTheme);
  });

  it('leaves the height at 40 px and 44 px', () => {
    const outlined = theme.components.MuiOutlinedInput;
    expect(outlined.variants.find(({ props }) => props?.multiline === false).style.height).toBe(40);
    expect(outlined.styleOverrides.root.minHeight).toBe(40);
    expect(outlined.styleOverrides.root['@media (any-pointer: coarse)'].minHeight).toBe(44);
    expect(theme.components.MuiTextField.styleOverrides.root['@media (any-pointer: coarse)'].minHeight).toBe(44);
  });
});

describe('a raised label', () => {
  it('stays where it is when the field is filled', () => {
    const { container } = field(<TextField label="Name" defaultValue="Ada" />);

    expect(labelTransform(labelOf(container))).toBe('translate(14px, -9px) scale(0.75)');
  });

  it('stays where it is when the field is in focus', () => {
    const { container } = field(<TextField label="Name" />);
    expectCentred(labelOf(container), false);

    fireEvent.focus(container.querySelector('input'));

    expect(labelTransform(labelOf(container))).toBe('translate(14px, -9px) scale(0.75)');
  });

  it('stays where it is in a filled selection', () => {
    const { container } = field(selection({ defaultValue: 'Beta' }));

    expect(labelTransform(labelOf(container), true)).toBe('translate(14px, -9px) scale(0.75)');
  });
});

describe('what is right today does not move', () => {
  it.each([false, true])('keeps the label of a field with several lines at 16 px (touch: %s)', (touch) => {
    const { container } = field(<TextField label="Message" multiline minRows={3} />);

    expect(restingY(labelOf(container), touch)).toBe(16);
  });

  it.each([false, true])('keeps the label of a FormControl with several lines at 16 px (touch: %s)', (touch) => {
    const { container } = field(
      <FormControl>
        <InputLabel htmlFor="message">Message</InputLabel>
        <OutlinedInput id="message" label="Message" multiline minRows={3} />
      </FormControl>,
    );

    expect(restingY(labelOf(container), touch)).toBe(16);
  });

  it.each([false, true])('keeps the label of a small text field at 9 px (touch: %s)', (touch) => {
    const { container } = field(<TextField label="Name" size="small" />);

    expect(labelTransform(labelOf(container), touch)).toBe('translate(14px, 9px) scale(1)');
  });

  it('keeps the label of a small selection at 9 px', () => {
    const { container } = field(selection({ size: 'small', defaultValue: '' }));

    expect(labelTransform(labelOf(container), true)).toBe('translate(14px, 9px) scale(1)');
  });

  it('keeps the labels of the filled and the standard variant', () => {
    const filled = field(<TextField label="Name" variant="filled" />);
    expect(labelTransform(labelOf(filled.container))).toBe('translate(12px, 16px) scale(1)');
    filled.unmount();

    const standard = field(<TextField label="Name" variant="standard" />);
    // jsdom 31 serialises the zero offset with its unit.
    expect(labelTransform(labelOf(standard.container))).toBe('translate(0px, 20px) scale(1)');
  });
});

describe('an app can decide otherwise', () => {
  it('wins with a position set at the field', () => {
    const { container } = field(
      <TextField label="Name" slotProps={{ inputLabel: { sx: { transform: 'translate(14px, 4px) scale(1)' } } }} />,
    );

    expect(labelTransform(labelOf(container), true)).toBe('translate(14px, 4px) scale(1)');
  });

  it('wins with a position set in the variants of its own theme', () => {
    const appTheme = createAppTheme({
      palette: PALETTE,
      components: {
        MuiInputLabel: {
          variants: [{
            props: ({ ownerState }) => ownerState.variant === 'outlined' && !ownerState.shrink,
            style: { transform: 'translate(14px, 12px) scale(1)' },
          }],
        },
      },
    });
    const { container } = field(<TextField label="Name" />, appTheme);

    expect(labelTransform(labelOf(container))).toBe('translate(14px, 12px) scale(1)');
  });

  const OWN_OFFSET = { [LABEL_REST_OFFSET_VAR]: '12px' };

  it.each([
    ['one line, set in variants', <TextField label="Name" />, { variants: [{ props: {}, style: OWN_OFFSET }] }],
    ['several lines, set in variants', <TextField label="Message" multiline minRows={3} />, { variants: [{ props: {}, style: OWN_OFFSET }] }],
    ['one line, set in styleOverrides', <TextField label="Name" />, { styleOverrides: { root: OWN_OFFSET } }],
    ['several lines, set in styleOverrides', <TextField label="Message" multiline minRows={3} />, { styleOverrides: { root: OWN_OFFSET } }],
  ])('wins with a value of its own for the custom property: %s', (_, element, MuiFormControl) => {
    const appTheme = createAppTheme({ palette: PALETTE, components: { MuiFormControl } });
    const { container } = field(element, appTheme);

    expect(restingY(labelOf(container))).toBe(12);
    expect(restingY(labelOf(container), true)).toBe(12);
  });

  const APP_POSITION = 'translate(14px, 12px) scale(1)';
  const inputLabelTheme = (styleOverrides) => createAppTheme({
    palette: PALETTE,
    components: { MuiInputLabel: { styleOverrides } },
  });

  it.each([
    ['root', { root: { transform: APP_POSITION } }],
    ['outlined', { outlined: { transform: APP_POSITION } }],
    ['formControl', { formControl: { transform: APP_POSITION } }],
    ['animated', { animated: { transform: APP_POSITION } }],
    ['outlined with a nested selector', { outlined: { '&:not(.MuiInputLabel-shrink)': { transform: APP_POSITION } } }],
  ])('wins with a position in the styleOverrides of its own theme: %s', (_, styleOverrides) => {
    const { container } = field(<TextField label="Name" />, inputLabelTheme(styleOverrides));

    expect(labelTransform(labelOf(container))).toBe(APP_POSITION);
    expect(labelTransform(labelOf(container), true)).toBe(APP_POSITION);
  });

  it.each(['root', 'outlined', 'formControl', 'animated'])(
    'wins with a position in a media block of its own styleOverrides: %s',
    (slot) => {
      const media = { '@media (any-pointer: coarse)': { transform: APP_POSITION } };
      const { container } = field(<TextField label="Name" />, inputLabelTheme({ [slot]: media }));

      expect(labelTransform(labelOf(container), true)).toBe(APP_POSITION);
    },
  );

  it('wins with a position at the label of its own MuiTextField styleOverrides', () => {
    const appTheme = createAppTheme({
      palette: PALETTE,
      components: { MuiTextField: { styleOverrides: { root: { '& .MuiInputLabel-root': { transform: APP_POSITION } } } } },
    });
    const { container } = field(<TextField label="Name" />, appTheme);

    expect(labelTransform(labelOf(container))).toBe(APP_POSITION);
  });

  it('keeps the default when the app sets other things on the label', () => {
    const appTheme = createAppTheme({
      palette: PALETTE,
      components: {
        MuiInputLabel: {
          styleOverrides: { root: { fontWeight: 500 }, outlined: { letterSpacing: '0.1px' } },
          variants: [{ props: { size: 'small' }, style: { fontWeight: 600 } }],
        },
      },
    });
    const { container } = field(<TextField label="Name" />, appTheme);

    expectCentred(labelOf(container), false);
    expectCentred(labelOf(container), true);
    expect(declared(labelOf(container), 'font-weight')).toBe('500');
    expect(declared(labelOf(container), 'letter-spacing')).toBe('0.1px');
  });

  it('keeps the variants of its own MuiInputLabel and the kit position of a small field', () => {
    const appTheme = createAppTheme({
      palette: PALETTE,
      components: {
        MuiInputLabel: {
          styleOverrides: { root: { fontWeight: 500 } },
          variants: [{ props: { size: 'small' }, style: { fontWeight: 600 } }],
        },
      },
    });
    const { container } = field(<TextField label="Name" size="small" />, appTheme);

    expect(declared(labelOf(container), 'font-weight')).toBe('600');
    expect(labelTransform(labelOf(container))).toBe('translate(14px, 9px) scale(1)');
  });
});

describe('an app theme with variants of its own', () => {
  const appTheme = createAppTheme({
    palette: PALETTE,
    components: {
      MuiTextField: { variants: [{ props: { size: 'small' }, style: { marginTop: 4 } }] },
      MuiFormControl: { variants: [{ props: { margin: 'dense' }, style: { marginBottom: 2 } }] },
    },
  });

  it.each([false, true])('keeps the label of a field with several lines at 16 px (touch: %s)', (touch) => {
    const { container } = field(<TextField label="Message" multiline minRows={3} />, appTheme);

    expect(restingY(labelOf(container), touch)).toBe(16);
  });

  it.each([false, true])('keeps the label of a FormControl with several lines at 16 px (touch: %s)', (touch) => {
    const { container } = field(
      <FormControl>
        <InputLabel htmlFor="message">Message</InputLabel>
        <OutlinedInput id="message" label="Message" multiline minRows={3} />
      </FormControl>,
      appTheme,
    );

    expect(restingY(labelOf(container), touch)).toBe(16);
  });

  it('keeps the middle position of a field with one line and the small field', () => {
    const one = field(<TextField label="Name" />, appTheme);
    expectCentred(labelOf(one.container), false);
    expectCentred(labelOf(one.container), true);
    one.unmount();

    const small = field(<TextField label="Name" size="small" />, appTheme);
    expect(labelTransform(labelOf(small.container))).toBe('translate(14px, 9px) scale(1)');
  });

  it('still applies the variants of the app theme', () => {
    const small = field(<TextField label="Name" size="small" />, appTheme);
    expect(declared(small.container.querySelector('.MuiTextField-root'), 'margin-top')).toBe('4px');
    small.unmount();

    const dense = field(<TextField label="Name" margin="dense" />, appTheme);
    expect(declared(dense.container.querySelector('.MuiTextField-root'), 'margin-bottom')).toBe('2px');
  });
});
