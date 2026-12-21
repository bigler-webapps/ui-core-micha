// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import { ExternalAiConsent } from '../src/externalAi/ExternalAiConsent';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{{${name}}}`, String(value)), chatTranslations[key]?.de || externalAiTranslations[key]?.de || key) }) }));
afterEach(cleanup);
const scope = { id: 's', label: 'Interviews', objects: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }] };
const data = { client: { name: 'Client' }, scope_choices: [{ id: '1', label: 'First' }, { id: '2', label: 'Second' }], selected_scope: { id: '1', object_scopes: [scope], groups: [{ id: 'r', label: 'Read', kind: 'read', object_scope: 's', members: [] }] } };
it('submits the approval and object selections in the native form', async () => {
  const api = { get: vi.fn().mockResolvedValue({ data }) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search={'?state=xyz&object_selection=%7B%22s%22%3A%22all%22%7D'} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Read' }));
  expect(screen.getByText('Namen maskiert')).toBeTruthy();
  expect(JSON.parse(new FormData(container.querySelector('form')).get('object_selection'))).toEqual({ s: 'all' });
  fireEvent.click(screen.getByRole('button', { name: 'Auswahl' }));
  expect(screen.getByLabelText('Alpha').checked).toBe(false);
  fireEvent.click(screen.getByLabelText('Alpha'));
  const form = container.querySelector('form');
  const approve = screen.getByRole('button', { name: 'Zugriff freigeben' });
  const fields = new FormData(form, approve);
  expect(form.method).toBe('post');
  expect(form.getAttribute('action')).toBe('/api/mcp/authorize/');
  expect(fields.get('approved')).toBe('true');
  expect(fields.get('csrfmiddlewaretoken')).toBe('token');
  expect(fields.getAll('group_ids')).toEqual(['r']);
  expect(JSON.parse(fields.get('object_selection'))).toEqual({ s: ['a'] });
  expect(fields.getAll('object_selection')).toHaveLength(1);
  expect(fields.get('state')).toBe('xyz');
  fireEvent.click(screen.getByRole('button', { name: 'Alle' }));
  expect(JSON.parse(new FormData(form).get('object_selection'))).toEqual({ s: 'all' });
  fireEvent.click(screen.getByRole('button', { name: 'Auswahl' }));
  fireEvent.click(screen.getByLabelText('Alpha'));
  const sent = [];
  form.addEventListener('submit', (event) => { event.preventDefault(); sent.push(Object.fromEntries(new FormData(form, event.submitter))); });
  fireEvent.click(approve);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ approved: 'true', group_ids: 'r', effects: 'read', project_id: '1', csrfmiddlewaretoken: 'token', state: 'xyz' });
  expect(JSON.parse(sent[0].object_selection)).toEqual({ s: ['a'] });
});
it('offers retry after a failed project load', async () => {
  const next = { ...data, selected_scope: { ...data.selected_scope, id: '2' } };
  const api = { get: vi.fn().mockResolvedValueOnce({ data }).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: next }) };
  render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  await screen.findByRole('button', { name: 'Read' });
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'Second' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
  await waitFor(() => expect(api.get).toHaveBeenCalledTimes(3));
  await screen.findByRole('button', { name: 'Read' });
  expect(new URL(api.get.mock.calls[2][0], 'http://localhost').searchParams.get('project_id')).toBe('2');
});

it('does not submit a previous project selection after switching', async () => {
  const next = { ...data, selected_scope: { ...data.selected_scope, id: '2' } };
  const api = { get: vi.fn().mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: next }) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Read' }));
  fireEvent.click(screen.getByRole('button', { name: 'Auswahl' }));
  fireEvent.click(screen.getByLabelText('Alpha'));
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'Second' }));
  await waitFor(() => expect(container.querySelector('[name="project_id"]').value).toBe('2'));
  const fields = new FormData(container.querySelector('form'));
  expect(fields.getAll('group_ids')).toEqual([]);
  expect(JSON.parse(fields.get('object_selection'))).toEqual({ s: 'all' });
});

it('filters the object checklist by the search text', async () => {
  const api = { get: vi.fn().mockResolvedValue({ data }) };
  render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  await screen.findByRole('button', { name: 'Read' });
  fireEvent.click(screen.getByRole('button', { name: 'Auswahl' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'bet' } });
  expect(screen.queryByLabelText('Alpha')).toBeNull();
  expect(screen.getByLabelText('Beta')).toBeTruthy();
});

it('keeps a server-provided object selection and puts groups of an unknown scope in the project-wide section', async () => {
  const restricted = { ...data, selected_scope: { ...data.selected_scope, object_scopes: [{ ...scope, selection: ['b'] }], groups: [...data.selected_scope.groups, { id: 'x', label: 'Orphan', kind: 'read', object_scope: 'missing', members: [] }] } };
  const api = { get: vi.fn().mockResolvedValue({ data: restricted }) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Orphan' }));
  expect(screen.getByText('Projektweit')).toBeTruthy();
  expect(JSON.parse(new FormData(container.querySelector('form')).get('object_selection'))).toEqual({ s: ['b'] });
  expect(screen.getByLabelText('Beta').checked).toBe(true);
});
