// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { chatTranslations } from '../src/i18n/chatTranslations';
import { externalAiTranslations } from '../src/i18n/externalAiTranslations';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import { ExternalAiConsent } from '../src/externalAi/ExternalAiConsent';
import { normalizeEffects } from '../src/externalAi/ConsentControls';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{{${name}}}`, String(value)), chatTranslations[key]?.de || externalAiTranslations[key]?.de || key) }) }));
afterEach(cleanup);

const scope = { id: 's', label: 'Interviews', objects: [{ id: 'a', label: 'Alpha' }], selection: 'all' };
const groups = (enabled = true) => [
  { id: 'q', label: 'Fragen', enabled, editable: true, object_scope: 's', members: [{ id: 'm1', label: 'Fragen lesen', available: true, effective: true }] },
  { id: 'c', label: 'Ganzes Codebuch', enabled, editable: true, members: [{ id: 'm2', label: 'Codebuch lesen', available: true, effective: true }] },
];
const projection = (offers, extra = {}) => ({ supported: true, grant_revision: 'g1', catalogue_revision: 'c1', effects: ['read'], offers_proposals: offers, object_scopes: [scope], groups: groups(), ...extra });
const consentData = (offers) => ({ client: { name: 'Claude' }, scope_choices: [{ id: '1', label: 'Pflege' }], selected_effects: ['read'], selected_scope: { id: '1', offers_proposals: offers, object_scopes: [scope], groups: groups(false).map(({ enabled, ...group }) => group) } });

async function consent(offers, { data = consentData(offers), search = '?project_id=1' } = {}) {
  const api = { get: vi.fn().mockResolvedValue({ data }) };
  const view = render(<ExternalAiConsent api={api} csrfToken="token" search={search} />);
  await screen.findByRole('button', { name: 'Fragen' });
  return view;
}
const approve = () => screen.getByRole('button', { name: 'Zugriff freigeben' });
const effectsOf = (container) => new FormData(container.querySelector('form'), approve()).getAll('effects');
const pressed = (name) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

async function openDialog(api) {
  fireEvent.click(await screen.findByRole('button', { name: 'Einstellungen' }));
  const dialog = await screen.findByRole('dialog', { name: 'Einstellungen für diesen Chat' });
  await within(dialog).findByRole('button', { name: 'Fragen' });
  return dialog;
}
const chatApi = (value) => ({ getGroupGrants: vi.fn().mockResolvedValue(value), saveGroupGrants: vi.fn() });

describe('normalizeEffects', () => {
  it('orders read before propose, drops unknown values and reads a non-array as read', () => {
    expect(normalizeEffects(['propose', 'read'])).toEqual(['read', 'propose']);
    expect(normalizeEffects(['write', 'propose', 'x'])).toEqual(['propose']);
    expect(normalizeEffects(undefined)).toEqual(['read']);
    expect(normalizeEffects('propose')).toEqual(['read']);
  });
});

describe('access chips on the consent page', () => {
  it('loads with Lesen only, toggles the chips independently and posts the selected effects', async () => {
    const { container } = await consent(true);
    expect(pressed('Lesen')).toBe('true');
    expect(pressed('Vorschlagen')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Fragen' }));
    expect(approve().disabled).toBe(false);
    expect(effectsOf(container)).toEqual(['read']);
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlagen' }));
    expect(effectsOf(container)).toEqual(['read', 'propose']);
    fireEvent.click(screen.getByRole('button', { name: 'Lesen' }));
    expect(effectsOf(container)).toEqual(['propose']);
    expect(approve().disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlagen' }));
    expect(effectsOf(container)).toEqual([]);
    expect(approve().disabled).toBe(true);
    expect(screen.queryByText('Nur lesen')).toBeNull();
    expect(screen.getByText('Namen maskiert')).toBeTruthy();
  });

  it('keeps approval disabled without a functional right even with an access chip', async () => {
    await consent(true);
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlagen' }));
    expect(pressed('Lesen')).toBe('true');
    expect(pressed('Vorschlagen')).toBe('true');
    expect(approve().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Fragen' }));
    expect(approve().disabled).toBe(false);
  });

  it.each([
    [['propose'], 'false', 'true'],
    [['read', 'propose'], 'true', 'true'],
    [undefined, 'true', 'false'],
  ])('loads selected_effects %j as the matching chip states', async (selected, read, propose) => {
    const data = { ...consentData(true), selected_effects: selected };
    if (!selected) delete data.selected_effects;
    await consent(true, { data });
    expect(pressed('Lesen')).toBe(read);
    expect(pressed('Vorschlagen')).toBe(propose);
  });

  it('does not render an effects key from the OAuth search string as a hidden field', async () => {
    const { container } = await consent(true, { search: '?project_id=1&effects=propose&state=abc' });
    fireEvent.click(screen.getByRole('button', { name: 'Fragen' }));
    expect(container.querySelector('input[name="state"]').value).toBe('abc');
    expect(effectsOf(container)).toEqual(['read']);
    expect(container.querySelectorAll('input[type="hidden"][name="effects"]')).toHaveLength(1);
  });

  it('shows no Zugriff row and keeps the read-only header without proposal tools', async () => {
    const { container } = await consent(false);
    expect(screen.queryByRole('group', { name: 'Zugriff' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Vorschlagen' })).toBeNull();
    expect(screen.getByText('Nur lesen')).toBeTruthy();
    expect(screen.getByText('Namen maskiert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fragen' }));
    expect(effectsOf(container)).toEqual(['read']);
  });
});

describe('access chips in the chat permissions dialog', () => {
  it('saves the selected effects with the group ids, closes, and shows both chips when reopened', async () => {
    const api = chatApi(projection(true));
    const saved = projection(true, { effects: ['read', 'propose'] });
    api.saveGroupGrants.mockResolvedValue(saved);
    render(<ChatGroupGrants chatId={1} api={api} />);
    const trigger = await screen.findByRole('button', { name: 'Einstellungen' });
    expect(trigger.textContent).toBe('Einstellungen');
    const dialog = await openDialog(api);
    expect(pressed('Lesen')).toBe('true');
    expect(pressed('Vorschlagen')).toBe('false');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vorschlagen' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalledWith(1, { group_ids: ['q', 'c'], grant_revision: 'g1', catalogue_revision: 'c1', effects: ['read', 'propose'], object_selection: { s: 'all' } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    api.getGroupGrants.mockResolvedValue(saved);
    await openDialog(api);
    expect(pressed('Lesen')).toBe('true');
    expect(pressed('Vorschlagen')).toBe('true');
    expect(trigger.textContent).toBe('Einstellungen');
  });

  it('reloads a stored propose grant, saves propose only and disables saving without any access chip', async () => {
    const api = chatApi(projection(true, { effects: ['propose'] }));
    api.saveGroupGrants.mockResolvedValue(projection(true, { effects: ['propose'] }));
    render(<ChatGroupGrants chatId={1} api={api} />);
    let dialog = await openDialog(api);
    expect(pressed('Lesen')).toBe('false');
    expect(pressed('Vorschlagen')).toBe('true');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants.mock.calls[0][1].effects).toEqual(['propose']));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    dialog = await openDialog(api);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vorschlagen' }));
    expect(within(dialog).getByRole('button', { name: 'Speichern' }).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lesen' }));
    expect(within(dialog).getByRole('button', { name: 'Speichern' }).disabled).toBe(false);
  });

  it('disables saving without a functional right', async () => {
    const api = chatApi(projection(true, { groups: groups(false) }));
    render(<ChatGroupGrants chatId={1} api={api} />);
    const dialog = await openDialog(api);
    expect(within(dialog).getByRole('button', { name: 'Speichern' }).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fragen' }));
    expect(within(dialog).getByRole('button', { name: 'Speichern' }).disabled).toBe(false);
  });

  it('shows no Zugriff row and no confirmation caption without proposal tools, and always sends read', async () => {
    const api = chatApi(projection(false));
    api.saveGroupGrants.mockResolvedValue(projection(false));
    render(<ChatGroupGrants chatId={1} api={api} />);
    const dialog = await openDialog(api);
    expect(within(dialog).queryByRole('group', { name: 'Zugriff' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Vorschlagen' })).toBeNull();
    expect(within(dialog).queryByText(/Bestätigung|Direkt bei/)).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants.mock.calls[0][1].effects).toEqual(['read']));
  });

  it('treats a missing effects field as read', async () => {
    const withoutEffects = projection(true);
    delete withoutEffects.effects;
    const api = chatApi(withoutEffects);
    api.saveGroupGrants.mockResolvedValue(projection(true));
    render(<ChatGroupGrants chatId={1} api={api} />);
    const dialog = await openDialog();
    expect(pressed('Lesen')).toBe('true');
    expect(pressed('Vorschlagen')).toBe('false');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants.mock.calls[0][1].effects).toEqual(['read']));
  });

  it.each([[['propose']], [['read']]])('sends the stored effects %j when proposals are not offered', async (stored) => {
    const api = chatApi(projection(false, { effects: stored }));
    api.saveGroupGrants.mockResolvedValue(projection(false, { effects: stored }));
    render(<ChatGroupGrants chatId={1} api={api} />);
    const dialog = await openDialog(api);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants.mock.calls[0][1].effects).toEqual(stored));
  });
});

describe('one shared grants body', () => {
  const structure = (root) => ({
    access: within(root).getByRole('group', { name: 'Zugriff' }).textContent,
    // The settings window sets its section headings one level below its own title; the text and order must match the consent page.
    headings: within(root).getAllByRole('heading').filter((heading) => ['H2', 'H3'].includes(heading.tagName)).map((heading) => heading.textContent).filter((text) => !['Zugriff freigeben', 'Einstellungen für diesen Chat'].includes(text)),
    scope: within(root).getByRole('group', { name: 'Interviews' }).textContent,
    rights: ['Fragen', 'Ganzes Codebuch'].map((name) => within(root).getByRole('button', { name }).getAttribute('aria-pressed')),
    effects: ['Lesen', 'Vorschlagen'].map((name) => within(root).getByRole('button', { name }).getAttribute('aria-pressed')),
  });

  it('renders the same access row, scope toggle and sections on both surfaces from different defaults and sends no reauthorize field', async () => {
    const chatStart = projection(true, { effects: ['propose'], groups: groups().map((group) => ({ ...group, enabled: group.id === 'c' })) });
    const api = chatApi(chatStart);
    api.saveGroupGrants.mockResolvedValue(projection(true));
    const view = await consent(true);
    expect(structure(view.container).effects).toEqual(['true', 'false']);
    expect(structure(view.container).rights).toEqual(['false', 'false']);
    fireEvent.click(screen.getByRole('button', { name: 'Vorschlagen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fragen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ganzes Codebuch' }));
    const onConsent = structure(view.container);
    view.unmount();
    render(<ChatGroupGrants chatId={1} api={api} />);
    const dialog = await openDialog(api);
    expect(structure(dialog).effects).toEqual(['false', 'true']);
    expect(structure(dialog).rights).toEqual(['false', 'true']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lesen' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fragen' }));
    expect(structure(dialog)).toEqual(onConsent);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(api.saveGroupGrants).toHaveBeenCalled());
    expect(Object.keys(api.saveGroupGrants.mock.calls[0][1]).sort()).toEqual(['catalogue_revision', 'effects', 'grant_revision', 'group_ids', 'object_selection']);
  });
});
