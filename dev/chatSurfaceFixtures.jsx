// Chat surface fixtures drawn from the design prototype: `/?fixture=chat-<app>-<state>#chat-surface`.
// Each one is German (informal variant), themed per app, and shown inside an imitated app frame.
import React from 'react';
import { Box, Button, Chip, IconButton, Stack, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { createAppTheme } from '../src/theme/createAppTheme';
import { CHAT_WORKSPACE_HEADER_BUTTON_SX } from '../src/chat/ChatWorkspace';

const MASKED_TURN = 'Mein Name ist [MASKED]. Ich wohne in [MASKED] und arbeite seit acht Jahren in der Pflege.';
const interviewSource = [{ label: 'Interview_02', folder: 'Interviews', reference: 'Interviews/Interview_02' }];
const maanaTurns = [
  { id: 1, seq: 1, user_text: 'Worum geht es in dieser Stelle?', assistant_text: 'Die Person stellt sich kurz vor und sagt, wo sie wohnt.', state: 'completed', sources: interviewSource },
  { id: 2, seq: 2, user_text: 'Welche Wörter stehen genau dort?', assistant_text: `«${MASKED_TURN}»`, state: 'completed', sources: interviewSource },
];
const MAANA_ASK = 'Kannst du mir eine Codierung vorschlagen?';
const failed = (extra) => ({ id: 3, seq: 3, user_text: MAANA_ASK, assistant_text: '', state: 'failed', sources: [], ...extra });
// The tool line ("Liest Interview_02 …") arrives as a socket frame; the harness has no socket that sends one, so this state shows the generic line.
const generating = { id: 3, seq: 3, user_text: MAANA_ASK, assistant_text: '', state: 'generating', sources: [], tool_steps: [] };

const cineviaTurns = [
  { id: 1, seq: 1, user_text: 'Welche Drehtage sind im März geplant?', assistant_text: 'Im März sind drei Drehtage geplant: am 4., 5. und 11. März.', state: 'completed', sources: [] },
  { id: 2, seq: 2, user_text: 'An welchen Orten?', assistant_text: 'Am 4. und 5. März im Studio, am 11. März aussen am Hafen.', state: 'completed', sources: [] },
];
const jgTurns = [
  { id: 1, seq: 1, user_text: 'Welche Anlässe kommen als Nächstes?', assistant_text: 'Als Nächstes kommt das Sommerlager. Die Anmeldung ist offen.', state: 'completed', sources: [] },
  { id: 2, seq: 2, user_text: 'Wie melde ich mich an?', assistant_text: 'Öffne den Anlass und wähle «Anmelden».', state: 'completed', sources: [] },
];

const TURNS = {
  gespraech: maanaTurns, verlauf: [...maanaTurns, failed({ error_code: 'provider_error', refusal: 'protected_history_unverified' })],
  fehler: [...maanaTurns, failed({ error_code: 'provider_error' })], antwortet: [...maanaTurns, generating], leer: [], mehrere: maanaTurns,
  einstellungen: maanaTurns, auswahl: maanaTurns,
};

const read = { id: 'read', kind: 'read', label: 'Interviews lesen', enabled: true, editable: true, members: [], object_scope: 'interviews' };
const grantsFor = (state) => ({
  supported: true, grant_revision: '1', catalogue_revision: '1', effects: ['read'], offers_proposals: true,
  object_scopes: [{
    id: 'interviews', label: 'Interviews',
    objects: ['Interview_01', 'Interview_02', 'Interview_03', 'Interview_04', 'Interview_05'].map((label) => ({ id: label, label })),
    selection: state === 'auswahl' ? ['Interview_02'] : 'all',
  }],
  groups: [
    read,
    { id: 'codes', kind: 'read', label: 'Codes', enabled: true, editable: true, members: [], object_scope: 'interviews' },
    { id: 'passages', kind: 'read', label: 'Interessante Stellen', enabled: false, editable: false, unavailable_reason: 'benötigt Antworten und Codierungen.', members: [], object_scope: 'interviews' },
    { id: 'project', kind: 'read', label: 'Codebuch', enabled: true, editable: true, members: [] },
  ],
});

const THEMES = {
  maana: createAppTheme({ palette: { mode: 'light', primary: { main: '#3D5A99' } } }),
  jg: createAppTheme({ palette: { mode: 'light', primary: { main: '#367964' } } }),
  cinevia: createAppTheme({ palette: { mode: 'dark', primary: { main: '#fffaf2' }, background: { default: '#16130f', paper: '#1f1b16' }, text: { primary: '#fffaf2' } } }),
};

/** Reads `chat-<app>-<state>` into its parts, or null for any other fixture. */
export function chatFixtureOf(fixture) {
  const match = typeof fixture === 'string' ? /^chat-(maana|jg|cinevia)-([a-z]+)$/.exec(fixture) : null;
  if (!match) return null;
  const [, app, state] = match;
  if (app === 'maana' && !TURNS[state]) return null;
  if (app !== 'maana' && state !== 'gespraech') return null;
  return { app, state, theme: THEMES[app], turns: app === 'maana' ? TURNS[state] : app === 'jg' ? jgTurns : cineviaTurns };
}

export const chatFixtureEntries = [{ id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', model: 'claude-sonnet-5-5', driver: 'api', efforts: ['medium'] }];
export const chatFixtureGrants = (fixture) => grantsFor(fixture.state);
// The server offers dictation in every drawn state (the microphone beside Send).
export const chatFixtureStatus = { status: 'available', dictation: { available: true, provider: 'elevenlabs', max_seconds: 60 } };

const LONG_TITLE = 'Vergleich der Aussagen zu Wartezeiten und Kosten in allen Interviews';
const daysAgo = (days) => { const date = new Date(); date.setDate(date.getDate() - days); return date.toISOString(); };
/** The chats the list returns; the open one (id 1) carries the drawn title. */
export function chatFixtureChats(fixture) {
  const { app, state } = fixture;
  const title = app === 'cinevia' ? 'Drehtage im März' : state === 'leer' ? 'Neuer Chat' : state === 'mehrere' ? LONG_TITLE : 'Vorstellung der Person';
  const others = app === 'cinevia' ? ['Offene Punkte vor dem ersten Drehtag', 'Verschobene Nachtdrehs'] : [];
  return [title, ...others].map((text, index) => ({ id: index + 1, title: text, updated_at: daysAgo([0, 3, 5][index]), selection: { entry: chatFixtureEntries[0].id, effort: 'medium' } }));
}

// The context above the text: a filled chip with a remove "x"; further passages count as "+2".
const chip = (label) => <Chip key={label} size="small" label={label} onDelete={() => {}} sx={{ minWidth: 0, maxWidth: '100%' }} />;
const EXAMPLES = ['Welche Anlässe kommen als Nächstes?', 'Was muss ich mitnehmen?', 'Wie melde ich mich an?'];
// "und Codebuch" only from the md breakpoint up.
const settingsText = (count) => <>{count}<Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}> und Codebuch</Box></>;

/** Host slots per app. */
export function chatFixtureProps(fixture) {
  const { app, state } = fixture;
  if (app === 'jg') {
    return {
      hideModelPicker: true, hideChatPermissions: true, hideChatNavigation: true, composerPlaceholder: 'Frage stellen',
      renderEmptyChat: ({ send: sendText }) => <Stack spacing={1} alignItems="center" sx={{ p: 2 }}>
        <Typography variant="h6">Wobei kann ich dir helfen?</Typography>
        {EXAMPLES.map((text) => <Button key={text} variant="outlined" onClick={() => sendText?.(text)}>{text}</Button>)}
      </Stack>,
    };
  }
  if (app === 'cinevia') return { settingsLabel: 'Drehplanung' };
  const many = state === 'mehrere';
  return {
    // Maana is a side window: the real app asks for the compact layout.
    layout: 'compact',
    settingsLabel: settingsText(many ? '12 Interviews' : state === 'auswahl' ? '1 Interview' : '5 Interviews'),
    renderHeaderAction: () => <IconButton aria-label="Schliessen" title="Schliessen" sx={CHAT_WORKSPACE_HEADER_BUTTON_SX}><CloseIcon /></IconButton>,
    renderComposerContext: () => (state === 'leer' ? null : <>
      {chip(many ? 'Interview_02_Pflegefachfrau_Spitex_Zürich · 1140–1382' : 'Interview_02 · 0–120')}
      {many ? <Button size="small" sx={{ flex: 'none', minWidth: 0 }}>+2</Button> : null}
    </>),
    renderEmptyChat: () => <Stack spacing={0.5} sx={{ p: 2 }}>
      <Typography variant="h6" component="h3">Wie kann ich helfen?</Typography>
      <Typography variant="body2" color="text.secondary">Frag etwas zu den Interviews dieses Projekts.</Typography>
    </Stack>,
    renderSettingsExtra: () => <Button size="small" sx={{ mt: 1 }}>Genau ansehen, was gesendet wird</Button>,
  };
}

/** The app frame: top bar, a placeholder area, and the chat as a 440px side window (Maana, jg-ferien) or the full page (Cinevia). */
export function ChatFixtureFrame({ fixture, children }) {
  const side = fixture.app === 'maana' || fixture.app === 'jg';
  const names = { maana: 'Maana', jg: 'Jobguide', cinevia: 'Cinevia' };
  return <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default', color: 'text.primary' }}>
    {/* Below md the side window fills the screen: no app bar and no placeholder beside it. */}
    <Stack direction="row" alignItems="center" gap={3} sx={{ height: 56, px: 2, borderBottom: 1, borderColor: 'divider', flexShrink: 0, display: { xs: side ? 'none' : 'flex', md: 'flex' } }}>
      <Typography fontWeight={600}>{names[fixture.app]}</Typography>
      {['Übersicht', 'Material', 'Auswertung'].map((tab) => <Typography key={tab} variant="body2" color="text.secondary">{tab}</Typography>)}
    </Stack>
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      {side ? <Box sx={{ flex: 1, minWidth: 0, p: 3, color: 'text.secondary', display: { xs: 'none', md: 'block' } }}><Typography variant="body2">Platz für die Seite der App</Typography></Box> : null}
      <Box sx={{ width: side ? { xs: '100%', md: 440 } : '100%', maxWidth: '100%', minWidth: 0, borderLeft: side ? { xs: 0, md: 1 } : 0, borderColor: 'divider', display: 'flex', flexDirection: 'column' }}>
        {/* The app draws this header itself around the chat; it is not part of the shared chat. */}
        {fixture.app === 'jg' ? <Stack direction="row" alignItems="center" sx={{ height: 52, pl: 1.5, pr: 0.5, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
          <Typography component="h2" variant="subtitle1" fontWeight={600} sx={{ flex: 1 }}>Assistent</Typography>
          <IconButton aria-label="Schliessen" title="Schliessen"><CloseIcon /></IconButton>
        </Stack> : null}
        {children}
      </Box>
    </Box>
  </Box>;
}
