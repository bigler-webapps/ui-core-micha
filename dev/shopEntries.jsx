import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, CssBaseline, GlobalStyles, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { CartButton, CartDrawer, CheckoutPage, OrderResultPage, createShop } from '../src/entries/shop';
import { PREVIEW_SHOPS, buildScene } from './shopScenes';
import { PROTOTYPE_FONTS, createShopTheme } from './shopThemes';

function previewTexts(shop) {
  const texts = createUiCoreTranslations({ germanVariant: shop.germanVariant });
  const translation = Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, value.de]));
  const instance = i18next.createInstance();
  instance.init({
    lng: 'de',
    resources: { de: { translation: { ...translation, ...shop.texts } } },
    keySeparator: false,
    nsSeparator: false,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

// Presses the order button once it is enabled, for the states that only a refused order shows.
function useSubmit(root, wanted) {
  const done = useRef(false);
  useEffect(() => {
    if (!wanted) return undefined;
    const timer = setInterval(() => {
      const button = root.current?.querySelector('button[type="submit"]');
      if (done.current || !button || button.disabled) return;
      done.current = true;
      clearInterval(timer);
      button.click();
    }, 100);
    return () => clearInterval(timer);
  }, [root, wanted]);
}

function Products({ shop }) {
  return (
    <Box component="main" sx={{ maxWidth: 1000, mx: 'auto', px: 2, py: 4 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{shop.title}</Typography>
      {shop.items.map((item) => (
        <Box key={item.id} sx={{ display: 'flex', gap: 2, alignItems: 'center', py: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" component="h2">{item.name}</Typography>
            <Typography variant="body2" color="text.secondary">{item.variant}</Typography>
          </Box>
          <Button variant="outlined" color="inherit">In den Warenkorb</Button>
        </Box>
      ))}
    </Box>
  );
}

function Scene({ scene }) {
  const { shop, instance, view, reference, submits } = scene;
  const root = useRef(null);
  useSubmit(root, submits);
  return (
    <Box ref={root}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 2, py: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Typography variant="h6" component="span">{shop.brand}</Typography>
        <CartButton shop={instance} />
      </Box>
      <CartDrawer shop={instance} />
      {view === 'products' ? <Products shop={shop} /> : null}
      {view === 'form' ? (
        <CheckoutPage
          shop={instance}
          {...shop.form}
          challenge={<Typography variant="body2" color="text.secondary" sx={{ border: 1, borderStyle: 'dashed', borderColor: 'divider', px: 2, py: 2 }}>Sicherheitsprüfung (Turnstile)</Typography>}
          legal={shop.legal}
          onBack={() => {}}
        />
      ) : null}
      {view === 'result' ? (
        <OrderResultPage shop={instance} reference={reference} onBackToShop={() => {}} onCheckout={() => {}} />
      ) : null}
    </Box>
  );
}

export default function ShopEntry() {
  const fixture = new URLSearchParams(window.location.search).get('fixture') ?? 'gu-form';
  const [shopPart, state = 'form'] = fixture.split('-');
  const shopId = PREVIEW_SHOPS[shopPart] ? shopPart : 'gu';
  const [scene] = useState(() => buildScene(createShop, shopId, state));
  const [texts] = useState(() => previewTexts(PREVIEW_SHOPS[shopId]));
  const theme = useMemo(() => createShopTheme(shopId), [shopId]);
  return (
    <I18nextProvider i18n={texts}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <GlobalStyles styles={PROTOTYPE_FONTS} />
        <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
          <Scene scene={scene} />
        </Box>
      </ThemeProvider>
    </I18nextProvider>
  );
}
