// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import ChatWorkspace from '../src/chat/ChatWorkspace';
import { composerGrid, declaredStyle } from './chatDeclaredStyle';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values = {}) => {
  let text = chatTranslations[key]?.de || externalAiTranslations[key]?.de || key;
  Object.entries(values).forEach(([name, value]) => { text = text.replace(`{{${name}}}`, String(value)); });
  return text;
} }) }));

const member = (id, label, extra = {}) => ({ id, label, available: true, effective: true, ...extra });
const group = (id, label, members, extra = {}) => ({ id, label, members, enabled: false, editable: true, ...extra });
const planning = {
  supported: true, grant_revision: 'g1', catalogue_revision: 'c1', effects: ['read'], offers_proposals: false, groups: [
    group('plans', 'Planungsgrundlagen', [member('a', 'Pläne lesen'), member('b', 'Prüfung lesen', { available: false, effective: false, unavailable_reason: 'App-Recht fehlt' })], { enabled: true }),
    group('rounds', 'Runden', [member('c', 'Runden lesen', { available: false, effective: false })], { editable: false }),
  ],
};
const library = {
  supported: true, grant_revision: 'g2', catalogue_revision: 'c2', effects: ['read'], offers_proposals: false, groups: [
    group('books', 'Bibliothek', [member('book', 'Bücher lesen')]),
    group('notes', 'Notizen', [member('note', 'Notiz lesen')], { enabled: true }),
  ],
};
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
const apiFor = (value) => ({ getGroupGrants: vi.fn().mockResolvedValue(value), saveGroupGrants: vi.fn().mockResolvedValue(value) });
async function open() { const trigger = await screen.findByRole('button', { name: 'Einstellungen' }); trigger.focus(); fireEvent.click(trigger); return screen.findByRole('dialog', { name: 'Einstellungen für diesen Chat' }); }
const chip = (dialog, name) => within(dialog).getByRole('button', { name });
afterEach(cleanup);

describe('catalogue driven chat grants', () => {
  it('renders functional rights as chips with members and unavailable reasons in the tooltip, without the removed controls', async () => {
    render(<ChatGroupGrants chatId={1} api={apiFor(planning)} />);
    const dialog = await open();
    expect(within(dialog).queryAllByRole('switch')).toHaveLength(0);
    expect(chip(dialog, 'Planungsgrundlagen').getAttribute('aria-pressed')).toBe('true');
    expect(chip(dialog, 'Planungsgrundlagen').getAttribute('aria-description')).toContain('Prüfung lesen (App-Recht fehlt)');
    expect(chip(dialog, 'Runden').disabled).toBe(true);
    expect(chip(dialog, 'Runden').getAttribute('aria-pressed')).toBe('false');
    expect(within(dialog).queryByText('Schreiben')).toBeNull();
    expect(within(dialog).queryByText(/verfügbar/)).toBeNull();
    expect(within(dialog).queryByText(/Keine (Lese|Schreib)aktionen/)).toBeNull();
    expect(within(dialog).getByRole('heading', { name: /Einstellungen für diesen Chat/ })).toBeTruthy();
  });

  it('says in readable text under the section why an item cannot be chosen', async () => {
    const value = { ...planning, groups: [group('rounds', 'Runden', [member('c', 'Runden lesen', { available: false })], { editable: false, unavailable_reason: 'Benötigt Antworten und Codierungen.' })] };
    render(<ChatGroupGrants chatId={1} api={apiFor(value)} />);
    const dialog = await open();
    expect(within(dialog).getByText('Runden: Benötigt Antworten und Codierungen.')).toBeTruthy();
    expect(chip(dialog, 'Runden').disabled).toBe(true);
  });

  it('names the button with the host text, else "Einstellungen", without a gear number', async () => {
    const view = render(<ChatGroupGrants chatId={2} api={apiFor(library)} />);
    expect((await screen.findByRole('button', { name: 'Einstellungen' })).textContent).toBe('Einstellungen');
    view.unmount();
    render(<ChatGroupGrants chatId={2} api={apiFor(library)} settingsLabel="5 Interviews" />);
    expect((await screen.findByRole('button', { name: '5 Interviews' })).textContent).toBe('5 Interviews');
  });

  it('opens the settings only through that button and tells the caller whether settings are offered', async () => {
    const onSupportChange = vi.fn();
    render(<ChatGroupGrants chatId={2} api={apiFor(library)} onSupportChange={onSupportChange} />);
    await screen.findByRole('button', { name: 'Einstellungen' });
    expect(onSupportChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers "Alle wählen" / "Alle abwählen" per section and an opt-in link slot at the end', async () => {
    const api = apiFor(library);
    render(<ChatGroupGrants chatId={2} api={api} renderExtra={() => <a href="#sent">Genau ansehen, was gesendet wird</a>} />);
    const dialog = await open();
    const all = within(dialog).getByRole('button', { name: /Alle wählen/ });
    fireEvent.click(all);
    expect(chip(dialog, 'Bibliothek').getAttribute('aria-pressed')).toBe('true');
    expect(within(dialog).getByRole('button', { name: /Alle abwählen/ })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: /Alle abwählen/ }));
    expect(chip(dialog, 'Notizen').getAttribute('aria-pressed')).toBe('false');
    const link = within(dialog).getByRole('link', { name: 'Genau ansehen, was gesendet wird' });
    expect(link.compareDocumentPosition(within(dialog).getByRole('button', { name: 'Speichern' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('discards cancelled and escaped drafts and returns focus to the settings button', async () => {
    const api = apiFor(library);
    render(<ChatGroupGrants chatId={2} api={api} />);
    let dialog = await open();
    fireEvent.click(chip(dialog, 'Bibliothek'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Einstellungen' })));
    dialog = await open();
    expect(chip(dialog, 'Bibliothek').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip(dialog, 'Bibliothek'));
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Einstellungen' }));
    expect(api.saveGroupGrants).not.toHaveBeenCalled();
  });

  it('keeps the window and the selection after a failed save, and closes after a successful one', async () => {
    const api = apiFor(library);
    api.saveGroupGrants.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...library, groups: library.groups.map((g) => ({ ...g, enabled: g.id === 'books' })) });
    render(<ChatGroupGrants chatId={2} api={api} />);
    const dialog = await open();
    fireEvent.click(chip(dialog, 'Bibliothek'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(await within(dialog).findByText('Chat-Freigaben konnten nicht gespeichert werden.')).toBeTruthy();
    expect(chip(dialog, 'Bibliothek').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.saveGroupGrants).toHaveBeenLastCalledWith(2, { group_ids: ['notes', 'books'], grant_revision: 'g2', catalogue_revision: 'c2', effects: ['read'] });
  });

  it('offers reload after a stale save and keeps saving disabled until reloaded', async () => {
    const api = apiFor(planning);
    const refreshed = { ...planning, grant_revision: 'g3', catalogue_revision: 'c3', groups: planning.groups.map((g) => ({ ...g, enabled: false })) };
    api.getGroupGrants.mockResolvedValueOnce(planning).mockResolvedValueOnce(planning).mockResolvedValueOnce(refreshed);
    api.saveGroupGrants.mockRejectedValueOnce({ response: { data: { code: 'stale_grants' } } }).mockResolvedValueOnce(refreshed);
    render(<ChatGroupGrants chatId={1} api={api} />);
    const dialog = await open();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(await within(dialog).findByText('Die Freigaben wurden geändert. Neu laden.')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Speichern' }).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Neu laden' }));
    await waitFor(() => expect(chip(dialog, 'Planungsgrundlagen').getAttribute('aria-pressed')).toBe('false'));
    expect(within(dialog).getByRole('button', { name: 'Speichern' }).disabled).toBe(true);
    fireEvent.click(chip(dialog, 'Planungsgrundlagen'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants).toHaveBeenLastCalledWith(1, { group_ids: ['plans'], grant_revision: 'g3', catalogue_revision: 'c3', effects: ['read'] }));
  });

  it('disables the effects chips and the scope toggle while the grants are stale', async () => {
    const scoped = { ...library, offers_proposals: true, object_scopes: [{ id: 's', label: 'Interviews', objects: [{ id: 'a', label: 'Alpha' }], selection: 'all' }], groups: library.groups.map((g) => ({ ...g, object_scope: 's' })) };
    const api = apiFor(scoped);
    api.saveGroupGrants.mockRejectedValueOnce({ response: { data: { code: 'stale_grants' } } });
    render(<ChatGroupGrants chatId={2} api={api} />);
    const dialog = await open();
    expect(chip(dialog, 'Vorschlagen').disabled).toBe(false);
    within(within(dialog).getByRole('group', { name: 'Interviews' })).getAllByRole('button').forEach((toggle) => expect(toggle.disabled).toBe(false));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(await within(dialog).findByText('Die Freigaben wurden geändert. Neu laden.')).toBeTruthy();
    expect(chip(dialog, 'Lesen').disabled).toBe(true);
    expect(chip(dialog, 'Vorschlagen').disabled).toBe(true);
    const toggles = within(within(dialog).getByRole('group', { name: 'Interviews' })).getAllByRole('button');
    expect(toggles.length).toBeGreaterThan(0);
    toggles.forEach((toggle) => expect(toggle.disabled).toBe(true));
  });

  it.each([[['propose']], [['read']]])('sends the stored effects %j unchanged when proposals are not offered', async (stored) => {
    const value = { ...library, effects: stored, offers_proposals: false };
    const api = apiFor(value);
    render(<ChatGroupGrants chatId={2} api={api} />);
    const dialog = await open();
    expect(within(dialog).queryByRole('button', { name: 'Vorschlagen' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants.mock.calls[0][1].effects).toEqual(stored));
  });

  it('shows no unavailable text for a locked group with available members and no repeated reason for a member list', async () => {
    const value = { ...library, groups: [
      group('locked', 'Gesperrt', [member('l', 'Sperre lesen')], { editable: false }),
      group('multi', 'Mehrere', [member('x', 'Eins', { available: false, unavailable_reason: 'Grund A' }), member('y', 'Zwei', { available: false, unavailable_reason: 'Grund B' })]),
    ] };
    render(<ChatGroupGrants chatId={2} api={apiFor(value)} />);
    const dialog = await open();
    expect(chip(dialog, 'Gesperrt').disabled).toBe(true);
    expect(chip(dialog, 'Gesperrt').getAttribute('aria-description')).toBeNull();
    expect(chip(dialog, 'Mehrere').getAttribute('aria-description')).toBe('Eins (Grund A), Zwei (Grund B)');
  });

  it.each(['read', 'save'])('ignores a late %s response after switching chats', async (operation) => {
    const pending = deferred();
    const api = apiFor(planning);
    api.getGroupGrants.mockImplementation((id) => id === 2 ? Promise.resolve(library) : operation === 'read' && api.getGroupGrants.mock.calls.filter(([chat]) => chat === 1).length > 1 ? pending.promise : Promise.resolve(planning));
    if (operation === 'save') api.saveGroupGrants.mockReturnValue(pending.promise);
    const view = render(<ChatGroupGrants key="1" chatId={1} api={api} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einstellungen' }));
    if (operation === 'save') fireEvent.click(await screen.findByRole('button', { name: 'Speichern' }));
    view.rerender(<ChatGroupGrants key="2" chatId={2} api={api} />);
    const dialog = await open();
    expect(await within(dialog).findByRole('button', { name: 'Bibliothek' })).toBeTruthy();
    await act(async () => pending.resolve(planning));
    expect(within(dialog).getByRole('button', { name: 'Bibliothek' })).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Planungsgrundlagen' })).toBeNull();
  });

  it('keeps the shared workspace usable when the app has no catalogue support', async () => {
    const api = { getStatus: vi.fn().mockResolvedValue({ status: 'available' }), getCatalogue: vi.fn().mockResolvedValue({ entries: [], default: null }), listChats: vi.fn().mockResolvedValue({ results: [{ id: 1, title: 'Existing', archived_at: null }], next: null }), listTurns: vi.fn().mockResolvedValue({ results: [{ id: 1, seq: 1, user_text: 'Hello', state: 'completed' }], next: null }), getGroupGrants: vi.fn().mockResolvedValue({ supported: false }) };
    render(<ChatWorkspace api={api} wsUrl={() => 'ws://localhost/test'} hideModelPicker />);
    fireEvent.click(await screen.findByText('Existing'));
    await waitFor(() => expect(api.getGroupGrants).toHaveBeenCalledWith(1));
    expect(screen.queryByRole('button', { name: 'Einstellungen' })).toBeNull();
    expect(screen.getByRole('textbox', { name: chatTranslations['Chat.message'].de })).toBeTruthy();
    // Neither settings nor model are offered: the frame is one line, the text beside the microphone-free Send.
    const field = screen.getByRole('textbox', { name: chatTranslations['Chat.message'].de });
    expect(field.closest('.MuiTextField-root').parentElement.contains(screen.getByRole('button', { name: chatTranslations['Chat.send'].de }))).toBe(true);
    // One row: a two-row composer would declare "perm actions controls" below the field.
    expect(declaredStyle(composerGrid(field))).toContain('grid-template-areas:"field controls"');
  });

  it('shows the settings button in an existing active workspace chat with a supported catalogue, with the host text and link slot', async () => {
    const api = { getStatus: vi.fn().mockResolvedValue({ status: 'available' }), getCatalogue: vi.fn().mockResolvedValue({ entries: [], default: null }), listChats: vi.fn().mockResolvedValue({ results: [{ id: 1, title: 'Existing', archived_at: null }], next: null }), listTurns: vi.fn().mockResolvedValue({ results: [], next: null }), getGroupGrants: vi.fn().mockResolvedValue(planning) };
    render(<ChatWorkspace api={api} wsUrl={() => 'ws://localhost/test'} settingsLabel="3 Pläne" renderSettingsExtra={() => <a href="#sent">Genau ansehen</a>} />);
    fireEvent.click(await screen.findByText('Existing'));
    expect(await screen.findByRole('button', { name: '3 Pläne' })).toBeTruthy();
    expect(api.getGroupGrants).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByRole('button', { name: '3 Pläne' }));
    expect(await screen.findByRole('button', { name: 'Planungsgrundlagen' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Genau ansehen' })).toBeTruthy();
  });
});
