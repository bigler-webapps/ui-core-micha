// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, values) => values ? `${key} ${values.client} ${values.project}` : key }) }));
import { ExternalAiConsent } from '../src/externalAi/ExternalAiConsent';
import { ExternalAiConnections } from '../src/externalAi/ExternalAiConnections';

afterEach(cleanup);
const catalogue = (id, label, group) => ({ client: { client_id: 'verified', name: 'Verified client' }, scope_choices: [{ id: '1', label: 'First project' }, { id: '2', label: 'Second project' }], selected_scope: { id, label, groups: [{ id: group, label: group, kind: 'read', members: [{ id: 'm', label: 'Member', available: true }] }] }, selected_group_ids: [] });

it('renders and submits only read groups from the catalogue', async () => {
  const data = catalogue('1', 'First project', 'Schedule');
  data.selected_scope.groups.push({ id: 'write-group', label: 'Write access', kind: 'write', members: [] });
  const { container } = render(<ExternalAiConsent api={{ get: vi.fn().mockResolvedValue({ data }) }} csrfToken="token" search="?project_id=1" />);
  const chip = await screen.findByRole('button', { name: 'Schedule' });
  expect(screen.getByRole('button', { name: 'Schedule' }).getAttribute('aria-pressed')).toBe('false');
  expect(screen.queryByText('Write access')).toBeNull();
  fireEvent.click(chip);
  expect(new FormData(container.querySelector('form')).getAll('group_ids')).toEqual(['Schedule']);
});

it('keeps approval disabled without a CSRF token even with a selected group', async () => {
  const api = { get: vi.fn().mockResolvedValue({ data: catalogue('1', 'First project', 'Schedule') }) };
  render(<ExternalAiConsent api={api} search="?project_id=1" />);
  const chip = await screen.findByRole('button', { name: 'Schedule' });
  fireEvent.click(chip);
  expect(chip.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'ExternalAi.approve' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'ExternalAi.deny' }).disabled).toBe(false);
});

it('ignores an older project response after the newer request resolves', async () => {
  let resolveOlder; let resolveNewer;
  const api = { get: vi.fn()
    .mockResolvedValueOnce({ data: catalogue('1', 'First project', 'Initial') })
    .mockReturnValueOnce(new Promise((resolve) => { resolveOlder = resolve; }))
    .mockReturnValueOnce(new Promise((resolve) => { resolveNewer = resolve; })) };
  render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  await screen.findByRole('button', { name: 'Initial' });
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'Second project' }));
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'First project' }));
  expect(api.get).toHaveBeenCalledTimes(3);
  await act(async () => { resolveNewer({ data: catalogue('1', 'First project', 'Newer group') }); });
  expect(screen.getByRole('button', { name: 'Newer group' })).toBeTruthy();
  await act(async () => { resolveOlder({ data: catalogue('2', 'Second project', 'Older group') }); });
  expect(screen.getByRole('button', { name: 'Newer group' })).toBeTruthy();
  expect(screen.queryByText('Older group')).toBeNull();
});

it('displays and submits the server-selected project instead of the requested project', async () => {
  const api = { get: vi.fn().mockResolvedValue({ data: catalogue('2', 'Second project', 'Budget') }) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search="?project_id=1" />);
  await screen.findByRole('button', { name: 'Budget' });
  expect(new URL(api.get.mock.calls[0][0], 'http://localhost').searchParams.get('project_id')).toBe('1');
  expect(screen.getByRole('combobox').textContent).toContain('Second project');
  expect(new FormData(container.querySelector('form')).get('project_id')).toBe('2');
});

it('uses server catalogues, resets selection on project change and submits a native form', async () => {
  const first = catalogue('1', 'First project', 'Schedule');
  first.selected_scope.groups.push({ id: 'unavailable', label: 'Unavailable', kind: 'read', members: [{ id: 'm', label: 'Member', available: false }] });
  const api = { get: vi.fn().mockResolvedValueOnce({ data: first }).mockResolvedValueOnce({ data: catalogue('2', 'Second project', 'Budget') }) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search="?client_id=untrusted&state=s&project_id=1&group_ids=evil&approved=evil&csrfmiddlewaretoken=evil" groupSummary={(_project, group) => `Summary ${group}`} />);
  expect(await screen.findByText('Verified client')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Schedule' }).getAttribute('aria-description')).toContain('Summary Schedule');
  expect(screen.getByRole('button', { name: 'Unavailable' }).getAttribute('aria-description')).toContain('ExternalAi.memberUnavailable');
  const approve = screen.getByRole('button', { name: 'ExternalAi.approve' });
  expect(approve.disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Schedule' }).getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
  expect(approve.disabled).toBe(false);
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'Second project' }));
  const budget = await screen.findByRole('button', { name: 'Budget' });
  expect(budget.getAttribute('aria-description')).toContain('Summary Budget');
  expect(budget.getAttribute('aria-pressed')).toBe('false');
  expect(screen.getByRole('button', { name: 'ExternalAi.approve' }).disabled).toBe(true);
  fireEvent.click(budget);
  const form = container.querySelector('form');
  expect(form.method).toBe('post'); expect(form.getAttribute('action')).toBe('/api/mcp/authorize/');
  const fields = new FormData(form);
  expect(fields.getAll('group_ids')).toEqual(['Budget']); expect(fields.getAll('effects')).toEqual(['read']); expect(fields.get('project_id')).toBe('2');
  expect(fields.get('csrfmiddlewaretoken')).toBe('token'); expect(fields.get('state')).toBe('s');
  expect(screen.getByRole('button', { name: 'ExternalAi.deny' }).value).toBe('false');
  expect(screen.getByRole('button', { name: 'ExternalAi.approve' }).value).toBe('true');
  expect(api.get).toHaveBeenCalledTimes(2);
  for (const [index, project] of ['1', '2'].entries()) {
    const query = new URL(api.get.mock.calls[index][0], 'http://localhost').searchParams;
    expect(query.get('client_id')).toBe('untrusted'); expect(query.get('state')).toBe('s'); expect(query.get('project_id')).toBe(project);
    expect(query.has('group_ids')).toBe(false); expect(query.has('approved')).toBe(false); expect(query.has('csrfmiddlewaretoken')).toBe(false);
  }
  expect(fields.get('client_id')).toBe('untrusted');
  expect(fields.getAll('approved')).toEqual([]); expect(fields.getAll('csrfmiddlewaretoken')).toEqual(['token']);
  const submit = (button) => { const submitted = new FormData(form, button); fireEvent.submit(form, { preventDefault() {} }); return submitted; };
  const approved = submit(screen.getByRole('button', { name: 'ExternalAi.approve' }));
  expect(approved.get('approved')).toBe('true'); expect(approved.getAll('group_ids')).toEqual(['Budget']);
  const denied = submit(screen.getByRole('button', { name: 'ExternalAi.deny' }));
  expect(denied.get('approved')).toBe('false'); expect(denied.getAll('group_ids')).toEqual(['Budget']);
  fireEvent.click(budget);
  expect(screen.getByRole('button', { name: 'ExternalAi.approve' }).disabled).toBe(true);
  expect(submit(screen.getByRole('button', { name: 'ExternalAi.deny' })).getAll('group_ids')).toEqual([]);
});

it('fails closed for unavailable consent', async () => {
  render(<ExternalAiConsent api={{ get: vi.fn().mockRejectedValue(new Error('expired')) }} csrfToken="token" search="?state=s" />);
  expect((await screen.findByRole('alert')).textContent).toContain('ExternalAi.unavailable');
  expect(screen.queryByRole('button', { name: 'ExternalAi.approve' })).toBeNull();
});

it('keeps a connection after failed revocation and removes it only on success', async () => {
  const api = { get: vi.fn().mockResolvedValue({ data: { connections: [{ id: 3, client_name: 'Client', project_id: 8, group_ids: ['g'] }] } }), post: vi.fn().mockResolvedValueOnce({ data: { revoked: false } }).mockResolvedValueOnce({ data: { revoked: true } }) };
  render(<ExternalAiConnections api={api} resolveProjectLabel={() => 'Project'} resolveGroupLabel={() => 'Group'} />);
  expect(await screen.findByText('Client')).toBeTruthy(); expect(screen.getByText('Project')).toBeTruthy(); expect(screen.getByText('Group')).toBeTruthy();
  const revoke = screen.getByRole('button', { name: 'ExternalAi.revokeFor Client Project' }); revoke.focus(); expect(document.activeElement).toBe(revoke);
  fireEvent.click(revoke); await screen.findByRole('alert'); expect(screen.getByText('Client')).toBeTruthy();
  fireEvent.click(revoke); await waitFor(() => expect(screen.queryByText('Client')).toBeNull());
  expect(screen.getByText('ExternalAi.empty')).toBeTruthy(); expect(screen.getByText('ExternalAi.revoked')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('status')));
  expect(api.post).toHaveBeenCalledWith('/api/mcp/connections/3/revoke/');
});

it('allows an eligible project to be chosen when the server has not selected one', async () => {
  const initial = catalogue('1', 'First project', 'Schedule');
  initial.selected_scope = null;
  const api = { get: vi.fn().mockResolvedValueOnce({ data: initial }).mockResolvedValueOnce({ data: catalogue('1', 'First project', 'Schedule') }) };
  render(<ExternalAiConsent api={api} csrfToken="token" search="?state=s" />);
  await screen.findByText('Verified client');
  expect(screen.getByRole('button', { name: 'ExternalAi.approve' }).disabled).toBe(true);
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'First project' }));
  expect(await screen.findByRole('button', { name: 'Schedule' })).toBeTruthy();
});

it('keeps the project selector mounted and resets selection while a scope loads', async () => {
  let resolveScope;
  const api = { get: vi.fn().mockResolvedValueOnce({ data: catalogue('1', 'First project', 'Schedule') }).mockReturnValueOnce(new Promise((resolve) => { resolveScope = resolve; })) };
  const { container } = render(<ExternalAiConsent api={api} csrfToken="token" search="?client_id=c&state=s" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Schedule' }));
  const form = container.querySelector('form'); const select = screen.getByRole('combobox');
  fireEvent.mouseDown(select); fireEvent.click(screen.getByRole('option', { name: 'Second project' }));
  expect(container.querySelector('form')).toBe(form); expect(screen.getByRole('combobox')).toBe(select);
  expect(screen.getByRole('button', { name: 'ExternalAi.approve' }).disabled).toBe(true);
  expect(screen.getByLabelText('ExternalAi.loading')).toBeTruthy();
  resolveScope({ data: catalogue('2', 'Second project', 'Budget') });
  expect((await screen.findByRole('button', { name: 'Budget' })).getAttribute('aria-pressed')).toBe('false');
});

it('names each revoke action and retries an initial load failure', async () => {
  const api = { get: vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ data: { connections: [
    { id: 1, client_name: 'First', project_id: 'Alpha', group_ids: [] },
    { id: 2, client_name: 'Second', project_id: 'Beta', group_ids: [] },
  ] } }) };
  render(<ExternalAiConnections api={api} />);
  await screen.findByRole('alert'); fireEvent.click(screen.getByRole('button', { name: 'ExternalAi.retry' }));
  expect(await screen.findByRole('button', { name: 'ExternalAi.revokeFor First Alpha' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'ExternalAi.revokeFor Second Beta' })).toBeTruthy();
  expect(api.get).toHaveBeenCalledTimes(2);
});
