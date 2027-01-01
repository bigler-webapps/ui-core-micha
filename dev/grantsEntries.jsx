import React, { useEffect, useMemo, useRef } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import { ExternalAiConsent } from '../src/externalAi/ExternalAiConsent';
import { normalizeEffects } from '../src/externalAi/ConsentControls';
import { createAppTheme } from '../src/theme/createAppTheme';

// Synthetic maana data for the shared grants body (PROP-V1 to PROP-V4); no real project data.
const SCOPED = ['Fragen', 'Antworten', 'Codierungen', 'Interessante Stellen'];
const PROJECT_WIDE = ['Ganzes Codebuch', 'Statistik', 'Alle Cases', 'Alle Attribute', 'Links zu Interviews'];
const scope = { id: 'interviews', label: 'Interviews', objects: Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), label: `Interview ${String(i + 1).padStart(2, '0')}` })), selection: 'all' };
const groups = [...SCOPED, ...PROJECT_WIDE].map((label, i) => ({
  id: `g${i}`, label, editable: true,
  members: [{ id: `m${i}`, label, available: true, effective: true }],
  ...(i < SCOPED.length ? { object_scope: 'interviews' } : {}),
}));
const chatProjection = (offers, effects = ['read']) => ({
  supported: true, grant_revision: '1', catalogue_revision: '1', effects, offers_proposals: offers, object_scopes: [scope],
  groups: groups.map((group) => ({ ...group, enabled: group.label !== 'Links zu Interviews' })),
});
const chatApi = (offers) => ({
  getGroupGrants: async () => chatProjection(offers),
  saveGroupGrants: async (_chatId, payload) => chatProjection(offers, normalizeEffects(payload?.effects)),
});
const chatApis = { true: chatApi(true), false: chatApi(false) };
const consentApi = (offers, effects = ['read']) => ({ get: async () => ({ data: { client: { name: 'Claude' }, scope_choices: [{ id: '1', label: 'Pflege im Alltag' }], selected_scope: { id: '1', offers_proposals: offers, groups, object_scopes: [scope] }, selected_effects: effects } }) });
const consentApis = { true: consentApi(true), false: consentApi(false), both: consentApi(true, ['read', 'propose']) };

const useMaana = () => useMemo(() => createAppTheme({ palette: { mode: 'light', primary: { main: '#3D5A99' } }, typography: { fontFamily: "'DM Sans', sans-serif" } }), []);

function OpenGrants({ offers }) {
  const root = useRef(null);
  useEffect(() => {
    let cancelled = false;
    const open = () => {
      if (cancelled) return;
      const button = root.current?.querySelector('button');
      if (button) button.click(); else setTimeout(open, 30);
    };
    open();
    return () => { cancelled = true; };
  }, []);
  // ?fixture=readonly shows the view-only window.
  const readOnly = new URLSearchParams(window.location.search).get('fixture') === 'readonly';
  return <div ref={root}><ChatGroupGrants chatId={1} api={chatApis[offers]} readOnly={readOnly} /></div>;
}

function Consent({ offers }) {
  const root = useRef(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('fixture') !== 'picker') return undefined;
    const timer = setInterval(() => { const button = [...(root.current?.querySelectorAll('button') || [])].find((item) => item.textContent === 'Auswahl'); if (button) { button.click(); clearInterval(timer); } }, 30);
    return () => clearInterval(timer);
  }, []);
  // ?fixture=both loads the stored-effects state read + propose (PROP-V2) without a click.
  const key = offers && new URLSearchParams(window.location.search).get('fixture') === 'both' ? 'both' : offers;
  return <div ref={root}><ExternalAiConsent api={consentApis[key]} search="?project_id=1" csrfToken="synthetic" /></div>;
}

export function ChatGrantsEntry() { return <ThemeProvider theme={useMaana()}><OpenGrants offers /></ThemeProvider>; }
export function ConsentProposeEntry() { return <ThemeProvider theme={useMaana()}><Consent offers /></ThemeProvider>; }
export function ConsentReadEntry() { return <ThemeProvider theme={useMaana()}><Consent offers={false} /></ThemeProvider>; }
