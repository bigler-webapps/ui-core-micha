// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{{${name}}}`, String(value)), chatTranslations[key]?.de || externalAiTranslations[key]?.de || key) }) }));
afterEach(cleanup);
const scope = { id: 's', label: 'Interviews', objects: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }], selection: ['a'] };
const base = { supported: true, grant_revision: 'g', catalogue_revision: 'c', effects: ['read'], offers_proposals: false, groups: [{ id: 'r', label: 'Read', enabled: true, editable: true, members: [], object_scope: 's' }] };
async function setup(data) {
  const api = { getGroupGrants: vi.fn().mockResolvedValue(data), saveGroupGrants: vi.fn().mockResolvedValue(data) };
  render(<ChatGroupGrants chatId={1} api={api} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Chat-Freigaben' }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('button', { name: 'Speichern' });
  return { api, dialog };
}
const saved = (extra) => ({ group_ids: ['r'], grant_revision: 'g', catalogue_revision: 'c', effects: ['read'], ...extra });

it('shows the scope toggle and list in the dialog, searches and saves an explicit selection', async () => {
  const { api, dialog } = await setup({ ...base, object_scopes: [scope] });
  expect(within(dialog).getByText('1 von 2 ausgewählt')).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Auswahl' }).getAttribute('aria-pressed')).toBe('true');
  expect(within(dialog).getByLabelText('Alpha').checked).toBe(true);
  fireEvent.change(within(dialog).getByLabelText('Suchen'), { target: { value: 'Beta' } });
  expect(within(dialog).queryByLabelText('Alpha')).toBeNull();
  fireEvent.change(within(dialog).getByLabelText('Suchen'), { target: { value: '' } });
  fireEvent.click(within(dialog).getByLabelText('Alpha'));
  fireEvent.click(within(dialog).getByLabelText('Beta'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, saved({ object_selection: { s: ['b'] } })));
});

it('saves all objects after choosing the all toggle', async () => {
  const { api, dialog } = await setup({ ...base, object_scopes: [scope] });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Alle' }));
  expect(within(dialog).queryByLabelText('Alpha')).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, saved({ object_selection: { s: 'all' } })));
});

it('saves an empty list after switching from all to the selection toggle', async () => {
  const { api, dialog } = await setup({ ...base, object_scopes: [{ ...scope, selection: 'all' }] });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Auswahl' }));
  expect(within(dialog).getByLabelText('Alpha').checked).toBe(false);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, saved({ object_selection: { s: [] } })));
});

it('carries the selection of every scope in an untouched save, including an unset one', async () => {
  const other = { id: 't', label: 'Notes', objects: [{ id: 'n', label: 'Note' }], selection: 'all' };
  const unset = { id: 'u', label: 'Files', objects: [{ id: 'f', label: 'File' }] };
  const { api, dialog } = await setup({ ...base, object_scopes: [scope, other, unset] });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, saved({ object_selection: { s: ['a'], t: 'all', u: [] } })));
});

it('sends no object selection for a catalogue without scopes', async () => {
  const { api, dialog } = await setup({ ...base, groups: [{ ...base.groups[0], object_scope: undefined }] });
  expect(within(dialog).queryByRole('button', { name: 'Auswahl' })).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, saved()));
});
