// The two shop themes of the prototype (`.gu`, `.gs`): values of the apps, for the preview only.
import prototype from '../work-orders/assets/shop-checkout-prototype.html?raw';
import { createAppTheme } from '../src/theme/createAppTheme';

// The embedded web fonts of the prototype, so the preview is set in the same type.
export const PROTOTYPE_FONTS = (prototype.match(/@font-face\s*\{[^}]*\}/g) ?? []).join('\n');

const SHOPS = {
  gu: {
    colours: {
      bg: '#FAF6EE', paper: '#FFFDF7', sel: 0.14, ink: '#261508', muted: '#5C3A1E', line: '#DDD0B8', ctl: 'rgba(38,21,8,0.48)',
      accent: '#C8771A', on: '#FFFDF7', link: '#7A3F08', err: '#8E2A12', errbg: '#F6E1D7', ok: '#4A5A22',
    },
    body: "'Jost', sans-serif",
    head: "'Cormorant Garamond', serif",
    weight: 300,
    strong: 500,
    headWeight: 300,
    h1: '2rem',
    h2: '1.4rem',
    h2Weight: 400,
    radius: 0,
    cardRadius: 0,
    button: { textTransform: 'uppercase', fontSize: '0.84rem', letterSpacing: '0.08em' },
    secondButton: { fontSize: '0.78rem', letterSpacing: '0.12em' },
    section: {},
  },
  gs: {
    colours: {
      bg: '#f4f6f3', paper: '#ffffff', sel: 0.07, ink: '#17212b', muted: '#5f6a66', line: '#dfe5dc', ctl: '#8a958f',
      accent: '#b00000', on: '#ffffff', link: '#b00000', err: '#a93224', errbg: '#fbecea', ok: '#35794a',
    },
    body: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    head: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    weight: 400,
    strong: 600,
    headWeight: 700,
    h1: '1.6rem',
    h2: '1.05rem',
    h2Weight: 700,
    radius: 6,
    cardRadius: 8,
    button: { textTransform: 'none', fontSize: '0.9375rem', letterSpacing: 0 },
    secondButton: {},
    section: {
      padding: 20, borderStyle: 'solid', borderWidth: 1, borderRadius: 8, boxShadow: '0 2px 10px rgba(28,38,34,0.045)',
    },
  },
};

export function createShopTheme(shopId) {
  const shop = SHOPS[shopId];
  const { colours } = shop;
  const heading = (size, weight, lineHeight) => ({ fontFamily: shop.head, fontSize: size, fontWeight: weight, lineHeight });
  const text = (size) => ({ fontFamily: shop.body, fontSize: size, fontWeight: shop.weight, lineHeight: 1.55 });
  return createAppTheme({
    palette: {
      mode: 'light',
      primary: { main: colours.accent, contrastText: colours.on, dark: colours.link },
      error: { main: colours.err, bg: colours.errbg, text: colours.err },
      success: { main: colours.ok },
      background: { default: colours.bg, paper: colours.paper },
      text: { primary: colours.ink, secondary: colours.muted },
      divider: colours.line,
      controlBorder: { main: colours.ctl },
      action: { selectedOpacity: colours.sel },
    },
    shape: { borderRadius: shop.radius },
    typography: {
      fontFamily: shop.body,
      fontWeightRegular: shop.weight,
      fontWeightMedium: shop.strong,
      h4: heading(shop.h1, shop.headWeight, 1.2),
      h6: heading(shop.h2, shop.h2Weight, 1.3),
      subtitle1: shop.cardRadius ? { ...text('0.9375rem'), fontWeight: shop.strong } : heading('1.25rem', 400, 1.3),
      body1: text('0.9375rem'),
      body2: text('0.8125rem'),
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { minHeight: 48, paddingLeft: 24, paddingRight: 24, borderRadius: shop.radius, fontWeight: shop.strong, ...shop.button },
          outlined: { borderColor: colours.ctl, ...shop.secondButton },
        },
      },
      MuiLink: { styleOverrides: { root: { color: colours.link } } },
      MuiPaper: { styleOverrides: { rounded: { borderRadius: shop.cardRadius } } },
      MuiCard: { styleOverrides: { root: { borderRadius: shop.cardRadius } } },
      MuiOutlinedInput: { styleOverrides: { root: { minHeight: 48, backgroundColor: colours.paper, borderRadius: shop.radius } } },
      UcmShopSection: {
        styleOverrides: {
          root: shop.cardRadius ? { ...shop.section, borderColor: colours.line, backgroundColor: colours.paper } : {},
        },
      },
    },
  });
}
