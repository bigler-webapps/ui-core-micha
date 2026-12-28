import React, { useEffect, useRef } from 'react';
import { Box, CssBaseline } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { ChatFixtureFrame, chatFixtureChats, chatFixtureEntries, chatFixtureGrants, chatFixtureOf, chatFixtureProps, chatFixtureStatus } from './chatSurfaceFixtures';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import ChatWorkspace from '../src/chat/ChatWorkspace';
import { driveReadAloudFixture, installReadAloudSimulation, readAloudStateOf, readAloudTurnsOf } from './chatReadAloudFixtures';
import { DICTATION_FIXTURE_APP_NAME, dictationStateOf, driveDictationFixture, installDictationSimulation } from './chatDictationFixtures';

const translations = createUiCoreTranslations();
const language = i18next.createInstance();
language.init({ lng: 'en', resources: { en: { translation: Object.fromEntries(Object.entries(translations).map(([key, value]) => [key, value.en])) } }, interpolation: { escapeValue: false } });
// The dictation fixtures are drawn in German with the informal variant, like the prototype.
const informalTranslations = createUiCoreTranslations({ germanVariant: 'informal' });
const germanLanguage = i18next.createInstance();
germanLanguage.init({ lng: 'de', resources: { de: { translation: Object.fromEntries(Object.entries(informalTranslations).map(([key, value]) => [key, value.de])) } }, interpolation: { escapeValue: false } });
const daysAgo = (days) => { const date = new Date(); date.setDate(date.getDate() - days); return date.toISOString(); };
const chats = ['Project overview', 'Research notes', 'Planning questions', 'Earlier discussion'].map((title, index) => ({ id: index + 1, title, updated_at: daysAgo([0, 1, 4, 12][index]), selection: { entry: 'demo', effort: 'medium' } }));
const turn = { id: 1, seq: 1, user_text: 'What did the research find?', assistant_text: 'The research identified several themes across the documents.', state: 'completed', sources: [{ label: 'Research notes', folder: 'Documents', reference: 'Documents/Research notes' }, { label: 'Project overview', folder: 'Documents', reference: 'Documents/Project overview' }], tool_steps: [{ label: 'Searched the knowledge base' }] };
const germanTurn = { id: 1, seq: 1, user_text: 'Welche Themen kommen in den Interviews häufig vor?', assistant_text: 'In den freigegebenen Passagen geht es vor allem um Zugang und Kosten. Ich kann die Fundstellen zusammenstellen.', state: 'completed', sources: [] };
const entries = [{ id: 'demo', label: 'Sonnet', model: 'Sonnet', driver: 'api', efforts: ['medium'] }];
const grants = { supported: true, grant_revision: '1', catalogue_revision: '1', groups: [{ id: 'read', kind: 'read', label: 'Knowledge base', enabled: true, editable: true, members: [] }] };

export default function ChatSurfaceEntry() {
  const fixture = new URLSearchParams(window.location.search).get('fixture');
  const dictation = dictationStateOf(fixture);
  // Installed during the first render, before the workspace opens its connection.
  const simulation = React.useMemo(() => (dictation ? installDictationSimulation(dictation) : null), [dictation]);
  const readAloud = readAloudStateOf(fixture);
  React.useMemo(() => { if (readAloud) installReadAloudSimulation(readAloud); }, [readAloud]);
  const root = useRef(null);
  useEffect(() => {
    if (readAloud) driveReadAloudFixture(root.current, readAloud).catch((error) => console.error(error));
  }, [readAloud]);
  useEffect(() => {
    if (dictation) driveDictationFixture(root.current, dictation, simulation).catch((error) => console.error(error));
  }, [dictation, simulation]);
  // jsdom cannot measure layout. Check the embedded height before the full-size capture.
  useEffect(() => {
    if (fixture !== 'empty') return undefined;
    const host = root.current;
    const measure = () => {
      host.removeAttribute('aria-label');
      const heading = host.querySelector('[role="log"] h6');
      const input = host.querySelector('textarea[aria-label]');
      if (!heading || !input) return;
      host.style.height = '320px';
      const bounds = host.getBoundingClientRect();
      const title = heading.getBoundingClientRect();
      const field = input.getBoundingClientRect();
      const composer = host.querySelector('[role="log"]').parentElement.lastElementChild.getBoundingClientRect();
      host.style.height = '';
      if (bounds.height === 320 && title.height > 0 && field.height > 0 && title.top >= bounds.top
        && title.bottom <= field.top && field.bottom <= composer.bottom && composer.bottom <= bounds.bottom) {
        host.setAttribute('aria-label', 'Short host fits');
      }
    };
    const observer = new MutationObserver(measure);
    observer.observe(host, { childList: true, subtree: true });
    measure();
    return () => observer.disconnect();
  }, [fixture]);
  const drawn = chatFixtureOf(fixture);
  const api = React.useMemo(() => ({
    getStatus: async () => (drawn ? chatFixtureStatus : { status: 'available' }),
    getCatalogue: async () => (drawn
      ? { entries: chatFixtureEntries, default: { entry: chatFixtureEntries[0].id, effort: 'medium' } }
      : { entries, default: { entry: 'demo', effort: 'medium' } }),
    listChats: async ({ archived } = {}) => ({ results: archived ? [{ ...chats[0], id: 5, title: 'Archived notes', archived_at: daysAgo(3) }] : drawn ? chatFixtureChats(drawn) : chats, next: null }),
    listTurns: async () => ({ results: drawn ? drawn.turns : readAloud ? readAloudTurnsOf(readAloud) : fixture === 'empty' ? [] : [dictation ? germanTurn : turn], next: null }),
    getGroupGrants: async () => (drawn ? chatFixtureGrants(drawn) : grants),
    saveGroupGrants: async () => (drawn ? chatFixtureGrants(drawn) : grants),
    updateChat: async (id, patch) => ({ ...chats.find((item) => item.id === id), ...patch }),
    ...(simulation ? { getStatus: async () => simulation.status, transcribeDictation: (_id, blob, options) => simulation.transcribe(blob, options) } : {}),
  }), [fixture, simulation, drawn, readAloud]);
  // The settings window is drawn open in two fixtures.
  useEffect(() => {
    if (!drawn || !['einstellungen', 'auswahl'].includes(drawn.state)) return undefined;
    const tryOpen = () => {
      const button = [...(root.current?.querySelectorAll('button') || [])].find((item) => item.textContent.includes('Interview') && item.textContent.includes('Codebuch'));
      if (button) { observer.disconnect(); button.click(); }
    };
    const observer = new MutationObserver(tryOpen);
    observer.observe(root.current, { childList: true, subtree: true });
    tryOpen();
    return () => observer.disconnect();
  }, [drawn]);
  useEffect(() => {
    if (!['sources', 'list'].includes(fixture)) return undefined;
    const tryOpen = () => {
      const buttons = [...(root.current?.querySelectorAll('button') || [])];
      const button = fixture === 'sources' ? buttons.find((item) => item.textContent.includes('2 sources')) : buttons.find((item) => item.getAttribute('aria-label') === 'Chats');
      if (button && (fixture !== 'list' || window.matchMedia('(max-width:719.95px)').matches)) { button.click(); observer.disconnect(); }
    };
    const observer = new MutationObserver(tryOpen);
    observer.observe(root.current, { childList: true, subtree: true });
    tryOpen();
    return () => observer.disconnect();
  }, [fixture]);
  if (drawn) {
    return <I18nextProvider i18n={germanLanguage}><ThemeProvider theme={drawn.theme}><CssBaseline />
      <ChatFixtureFrame fixture={drawn}>
        <Box ref={root} role="region" sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <ChatWorkspace api={api} activeChatId={1} appName={drawn.app === 'maana' ? 'Maana' : undefined} sx={{ minHeight: 0, flex: 1 }} {...chatFixtureProps(drawn)} />
        </Box>
      </ChatFixtureFrame>
    </ThemeProvider></I18nextProvider>;
  }
  return <I18nextProvider i18n={dictation || readAloud ? germanLanguage : language}><Box ref={root} role="region" sx={{ height: '100vh', minWidth: 0 }}><ChatWorkspace api={api} activeChatId={1} appName={dictation ? DICTATION_FIXTURE_APP_NAME : undefined} sx={{ minHeight: 0 }} /></Box></I18nextProvider>;
}
