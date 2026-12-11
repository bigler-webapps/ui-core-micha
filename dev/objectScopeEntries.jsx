import React, { useEffect, useRef } from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import { ExternalAiConsent } from '../src/externalAi/ExternalAiConsent';

const theme = createTheme({ palette: { primary: { main: '#3D5A99' } } });
const scope = { id: 'interviews', label: 'Interviews', objects: Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), label: `Interview ${String(i + 1).padStart(2, '0')}` })), selection: ['1', '2', '4'] };
const groups = ['Ganzes Codebuch', 'Fragen', 'Antworten', 'Codierungen', 'Interessante Stellen', 'Statistik', 'Alle Cases'].map((label, i) => ({ id: String(i), label, kind: 'read', enabled: i < 4, editable: true, members: [i === 4 ? { id: 'm', label, available: false, effective: false, unavailable_reason: 'Benötigt Antworten und Codings' } : { id: 'm', label, available: true, effective: true }], ...(i > 0 && i < 5 ? { object_scope: 'interviews' } : {}) }));
const projection = { supported: true, grant_revision: '1', catalogue_revision: '1', object_scopes: [scope], groups };
const api = { getGroupGrants: async () => projection, saveGroupGrants: async () => projection };
const consent = { client: { name: 'Claude' }, scope_choices: [{ id: '1', label: 'Pflege im Alltag' }], selected_scope: { id: '1', groups, object_scopes: [{ ...scope, selection: 'all' }] } };
const consentApi = { get: async () => ({ data: consent }) };

function Grants({ expanded }) {
  const root = useRef(null);
  useEffect(() => {
    let cancelled = false;
    const open = () => {
      if (cancelled) return;
      const button = root.current?.querySelector('button');
      if (!button) { setTimeout(open, 30); return; }
      button.click();
      if (!expanded) {
        const showRequirement = () => {
          if (cancelled) return;
          const toggle = document.querySelector('[role="dialog"] button[aria-label="Interessante Stellen"]');
          if (toggle) toggle.click(); else setTimeout(showRequirement, 30);
        };
        showRequirement();
      }
      if (expanded) {
        const expand = () => {
          if (cancelled) return;
          const choose = [...document.querySelectorAll('[role="dialog"] button')].find((item) => item.textContent === 'Auswählen');
          if (choose) choose.click(); else setTimeout(expand, 30);
        };
        expand();
      }
    };
    open();
    return () => { cancelled = true; };
  }, [expanded]);
  return <div ref={root}><ChatGroupGrants chatId={1} api={api} /></div>;
}
export function ObjectGrantsEntry() {
  const expanded = new URLSearchParams(window.location.search).get('fixture') === 'picker';
  return <ThemeProvider theme={theme}><Grants expanded={expanded} /></ThemeProvider>;
}
export function ObjectConsentEntry() {
  const root = useRef(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('fixture') !== 'picker') return;
    const timer = setInterval(() => { const button = [...(root.current?.querySelectorAll('button') || [])].find((item) => item.textContent === 'Auswahl'); if (button) { button.click(); clearInterval(timer); } }, 30);
    return () => clearInterval(timer);
  }, []);
  return <ThemeProvider theme={theme}><div ref={root}><ExternalAiConsent api={consentApi} search="?project_id=1" csrfToken="synthetic" /></div></ThemeProvider>;
}
