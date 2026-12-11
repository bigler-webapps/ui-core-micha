// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import { ExternalAiConsent } from '../src/externalAi/ExternalAiConsent';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{{${name}}}`, String(value)), externalAiTranslations[key]?.de || key) }) }));
afterEach(cleanup);
const groups = [
  { id: 'a', label: 'Alpha', kind: 'read', object_scope: 's', members: [{ available: true }] },
  { id: 'b', label: 'Beta', kind: 'read', object_scope: 's', members: [{ available: false, unavailable_reason: 'Unavailable reason' }] },
  { id: 'c', label: 'Gamma', kind: 'read', members: [{ available: true }] },
  { id: 'd', label: 'Delta', kind: 'read', object_scope: 's', members: [{ available: true }] },
];
const makeData = (id = '1', scopes = [{ id: 's', label: 'Interviews', objects: [] }]) => ({ client: { name: 'Client' }, scope_choices: [{ id: '1', label: 'First' }, { id: '2', label: 'Second' }], selected_scope: { id, object_scopes: scopes, groups: scopes.length ? groups : [groups[2]] } });

it('shows sections, selects available chips and submits denial', async () => {
  const { container } = render(<ExternalAiConsent api={{ get: async () => ({ data: makeData() }) }} csrfToken="token" search="" />);
  await screen.findByRole('button', { name: 'Alpha' });
  expect(screen.getByText('Nur lesen')).toBeTruthy();
  expect(screen.getByText('Namen maskiert')).toBeTruthy();
  expect(screen.getByText('Aus den Interviews')).toBeTruthy();
  expect(screen.getByText('Projektweit')).toBeTruthy();
  const approve = screen.getByRole('button', { name: 'Zugriff freigeben' });
  expect(approve.disabled).toBe(true);
  const beta = screen.getByRole('button', { name: 'Beta' });
  expect(beta.disabled).toBe(true);
  expect(beta.getAttribute('aria-description')).toContain('Unavailable reason');
  fireEvent.click(screen.getByRole('button', { name: 'Alle: Aus den Interviews' }));
  expect(screen.getByRole('button', { name: 'Alpha' }).getAttribute('aria-pressed')).toBe('true');
  expect(approve.disabled).toBe(false);
  expect(new FormData(container.querySelector('form')).getAll('group_ids')).toEqual(['a', 'd']);
  fireEvent.click(screen.getByRole('button', { name: 'Keine: Aus den Interviews' }));
  expect(approve.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Gamma' }));
  expect(new FormData(container.querySelector('form'), screen.getByRole('button', { name: 'Ablehnen' })).get('approved')).toBe('false');
});

it('renders a single untitled list without scopes', async () => {
  render(<ExternalAiConsent api={{ get: async () => ({ data: makeData('1', []) }) }} csrfToken="token" search="" />);
  await screen.findByRole('button', { name: 'Gamma' });
  expect(screen.queryByText('Namen maskiert')).toBeNull();
  expect(screen.queryByText('Projektweit')).toBeNull();
  expect(screen.getByText('Nur lesen')).toBeTruthy();
});

it('clears selected groups on project switch', async () => {
  const api = { get: vi.fn().mockResolvedValueOnce({ data: makeData() }).mockResolvedValueOnce({ data: makeData('2') }) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Alpha' }));
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Second' }));
  await screen.findByRole('button', { name: 'Alpha' });
  expect(screen.getByRole('button', { name: 'Alpha' }).getAttribute('aria-pressed')).toBe('false');
  expect(screen.getByRole('button', { name: 'Zugriff freigeben' }).disabled).toBe(true);
  expect(new FormData(container.querySelector('form')).getAll('group_ids')).toEqual([]);
});
