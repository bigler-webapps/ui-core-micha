// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { chatTranslations } from '../src/i18n/chatTranslations';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{{${name}}}`, String(value)), chatTranslations[key]?.de || key) }) }));
afterEach(cleanup);
const scope = { id: 's', label: 'Interviews', objects: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }], selection: ['a'] };
const base = { supported: true, grant_revision: 'g', catalogue_revision: 'c', groups: [{ id: 'r', label: 'Read', kind: 'read', enabled: true, editable: true, members: [], object_scope: 's' }] };
async function setup(data) {
  const api = { getGroupGrants: vi.fn().mockResolvedValue(data), saveGroupGrants: vi.fn().mockResolvedValue(data) };
  render(<ChatGroupGrants chatId={1} api={api} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Chat-Freigaben' }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('button', { name: 'Speichern' });
  return { api, dialog };
}
it('expands, searches, selects all and none, and saves an explicit list after unchecking all', async () => {
  const { api, dialog } = await setup({ ...base, object_scopes: [scope] });
  expect(await within(dialog).findByText('1 von 2 ausgewählt')).toBeTruthy();
  expect(within(dialog).getByText('1 Interviews')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: /^Auswählen/ }));
  fireEvent.change(within(dialog).getByLabelText('Suchen'), { target: { value: 'Beta' } });
  expect(within(dialog).queryByLabelText('Alpha')).toBeNull();
  expect(within(dialog).getByLabelText('Beta')).toBeTruthy();
  fireEvent.change(within(dialog).getByLabelText('Suchen'), { target: { value: '' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Keine' }));
  expect(within(dialog).getByText('0 von 2 ausgewählt')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Alle' }));
  expect(within(dialog).getAllByText('Alle Interviews').length).toBeGreaterThan(0);
  fireEvent.click(within(dialog).getByLabelText('Alpha'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, { group_ids: ['r'], grant_revision: 'g', catalogue_revision: 'c', object_selection: { s: ['b'] } }));
});
it('saves an empty list after choosing none', async () => {
  const { api, dialog } = await setup({ ...base, object_scopes: [scope] });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Auswählen/ }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Keine' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, { group_ids: ['r'], grant_revision: 'g', catalogue_revision: 'c', object_selection: { s: [] } }));
});
it('carries the selection of every scope in an untouched save, including an unset one', async () => {
  const other = { id: 't', label: 'Notes', objects: [{ id: 'n', label: 'Note' }], selection: 'all' };
  const unset = { id: 'u', label: 'Files', objects: [{ id: 'f', label: 'File' }] };
  const { api, dialog } = await setup({ ...base, object_scopes: [scope, other, unset] });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, { group_ids: ['r'], grant_revision: 'g', catalogue_revision: 'c', object_selection: { s: ['a'], t: 'all', u: [] } }));
});
it('preserves the existing payload for a catalogue without scopes', async () => {
  const { api, dialog } = await setup({ ...base, groups: [{ ...base.groups[0], object_scope: undefined }] });
  await within(dialog).findByRole('switch', { name: 'Read' });
  expect(within(dialog).queryByRole('button', { name: /^Auswählen/ })).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, { group_ids: ['r'], grant_revision: 'g', catalogue_revision: 'c' }));
});
