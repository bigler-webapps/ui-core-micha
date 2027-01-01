import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { MemoryRouter } from 'react-router-dom';
import { Box, Button, ButtonGroup, CssBaseline, FormControl, InputLabel, MenuItem, Paper, Select, Stack, ThemeProvider, Typography, createTheme } from '@mui/material';

import { chartsTranslations } from '../src/i18n/chartsTranslations';
import { notificationsTranslations } from '../src/i18n/notificationsTranslations';
import { messagingTranslations } from '../src/i18n/messagingTranslations';
import { sectionNavTranslations } from '../src/i18n/sectionNavTranslations';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { receiptsTranslations } from '../src/i18n/receiptsTranslations';
import { billingTranslations } from '../src/i18n/billingTranslations';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import { createAppTheme } from '../src/theme/createAppTheme';
import { entries } from './entries';
import { MockTransportProvider } from './mockTransport';

const bundles = {
  ...notificationsTranslations,
  ...chartsTranslations,
  ...messagingTranslations,
  ...sectionNavTranslations,
  ...chatTranslations,
  ...receiptsTranslations,
  ...billingTranslations,
  ...externalAiTranslations,
};
const translationsFor = (language) => Object.fromEntries(Object.entries(bundles).map(([key, value]) => [key, value[language] ?? value.en]));
const translations = translationsFor('en');
// The object-scope prototype scenes are drawn in German.
const harnessLanguage = ['#chat-grants-propose', '#external-ai-consent-propose', '#external-ai-consent-read', '#billing-subscription', '#billing-team', '#billing-users', '#billing-operator', '#account-signin', '#account-self', '#account-people', '#account-rules'].includes(window.location.hash) ? 'de' : 'en';
Object.assign(translations, {
  'harness.caseUpdated': 'Case updated',
  'harness.caseUpdatedBody': 'The case is ready for review.',
  'harness.caseAssigned': 'Case assigned',
  'harness.caseAssignedBody': 'A case was assigned to you.',
});

const i18n = i18next.createInstance();
i18n.init({ lng: harnessLanguage, fallbackLng: 'en', resources: { en: { translation: translations }, de: { translation: translationsFor('de') } }, interpolation: { escapeValue: false } });

// `#<entry id>` opens that entry alone at the real browser viewport, without the
// harness controls, for rendered comparisons at exact widths (e.g. #setup-wizard).
const FULL_VIEWPORT_ENTRY = entries.find((item) => `#${item.id}` === window.location.hash && item.fullViewport);

function FullViewport({ entry }) {
  const theme = useMemo(() => createAppTheme({ palette: { mode: 'light', primary: { main: '#3D5A99' } } }), []);
  const Entry = entry.Component;
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', px: entry.bare ? 0 : 2 }}>
        <Entry />
      </Box>
    </ThemeProvider>
  );
}

function Harness() {
  const [entryId, setEntryId] = useState(entries[0].id);
  const [mode, setMode] = useState('light');
  const [width, setWidth] = useState('desktop');
  const entry = entries.find((item) => item.id === entryId) || entries[0];
  const usesBaselineTheme = ['theme-baseline', 'mobile-bottom-nav', 'setup-wizard', 'theme-fields'].includes(entry.id);
  const usesBrowserViewport = entry.id === 'mobile-bottom-nav';
  const effectiveMode = mode;
  const theme = useMemo(
    () => usesBaselineTheme
      ? createAppTheme({ palette: { mode, primary: { main: '#3D5A99' } } })
      : createTheme({ palette: { mode } }),
    [mode, usesBaselineTheme],
  );
  const viewportWidth = width === 'mobile' ? 390 : width === 'tablet' ? 768 : 1180;
  const Entry = entry.Component;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh', p: 3, bgcolor: 'background.default' }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3 }} alignItems={{ md: 'center' }}>
          <Typography variant="h5" sx={{ mr: 'auto' }}>ui-core-micha harness</Typography>
          <FormControl size="small" sx={{ minWidth: 220 }}><InputLabel id="entry-label">Entry</InputLabel><Select labelId="entry-label" label="Entry" value={entryId} onChange={(event) => setEntryId(event.target.value)}>{entries.map((item) => <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>)}</Select></FormControl>
          <ButtonGroup size="small"><Button variant={effectiveMode === 'light' ? 'contained' : 'outlined'} onClick={() => setMode('light')}>Light</Button><Button variant={effectiveMode === 'dark' ? 'contained' : 'outlined'} onClick={() => setMode('dark')}>Dark</Button></ButtonGroup>
          {usesBrowserViewport ? (
            <Typography variant="caption" color="text.secondary">Use the browser viewport for this specimen</Typography>
          ) : (
            <ButtonGroup size="small">{['mobile', 'tablet', 'desktop'].map((size) => <Button key={size} variant={width === size ? 'contained' : 'outlined'} onClick={() => setWidth(size)}>{size}</Button>)}</ButtonGroup>
          )}
        </Stack>
        <Paper variant="outlined" sx={{ width: viewportWidth, maxWidth: '100%', mx: 'auto', p: 3, overflow: 'hidden', containerType: 'inline-size' }}>
          <Entry />
        </Paper>
      </Box>
    </ThemeProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode><I18nextProvider i18n={i18n}><MemoryRouter><MockTransportProvider>{FULL_VIEWPORT_ENTRY ? <FullViewport entry={FULL_VIEWPORT_ENTRY} /> : <Harness />}</MockTransportProvider></MemoryRouter></I18nextProvider></StrictMode>,
);
