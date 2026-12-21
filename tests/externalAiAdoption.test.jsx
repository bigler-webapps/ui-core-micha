// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { chatTranslations } from '../src/i18n/chatTranslations';

vi.mock('react-i18next', () => ({ useTranslation: () => ({
  t: (key, fallback) => chatTranslations[key]?.de || (typeof fallback === 'string' ? fallback : key),
  i18n: { language: 'en' },
}) }));
vi.mock('../src/auth/apiClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../src/auth/authApi', () => ({ fetchAuthPolicy: vi.fn(), updateUserProfile: vi.fn() }));
vi.mock('../src/billing/api', () => ({ defaultBillingApi: {} }));
vi.mock('../src/billing/useBillingUsersColumn', () => ({ useBillingUsersColumn: () => ({ extraColumns: [] }) }));
vi.mock('../src/components/ProfileComponent', () => ({ ProfileComponent: () => null }));
vi.mock('../src/components/SecurityComponent', () => ({ SecurityComponent: () => null }));
vi.mock('../src/components/UserListComponent', () => ({ UserListComponent: () => null }));
vi.mock('../src/components/UserInviteComponent', () => ({ UserInviteComponent: () => null }));
vi.mock('../src/components/AccessCodeManager', () => ({ AccessCodeManager: () => null }));
vi.mock('../src/components/AllowedEmailDomainsManager', () => ({ AllowedEmailDomainsManager: () => null }));
vi.mock('../src/components/RegistrationMethodsManager', () => ({ RegistrationMethodsManager: () => null }));
vi.mock('../src/components/AuthFactorRequirementCard', () => ({ AuthFactorRequirementCard: () => null }));
vi.mock('../src/components/AccessCodeSingleUseToggle', () => ({ AccessCodeSingleUseToggle: () => null }));
vi.mock('../src/components/QrSignupManager', () => ({ QrSignupManager: () => null }));
vi.mock('../src/components/QrSignupValidityManager', () => ({ QrSignupValidityManager: () => null }));
vi.mock('../src/components/SupportRecoveryRequestsTab', () => ({ SupportRecoveryRequestsTab: () => null }));
vi.mock('../src/components/BulkInviteCsvTab', () => ({ BulkInviteCsvTab: () => null }));

import apiClient from '../src/auth/apiClient';
import { AuthContext } from '../src/auth/AuthContext';
import { AccountPage } from '../src/pages/AccountPage';
import ChatGroupGrants from '../src/chat/ChatGroupGrants';
import { ExternalAiConnections } from '../src/externalAi/ExternalAiConnections';

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const emptyResponse = { data: { connections: [] } };
const user = { id: 1, email: 'person@example.test', available_roles: [], ui_permissions: {} };
function account(props = {}) {
  return <MemoryRouter initialEntries={['/?tab=profile']}><AuthContext.Provider value={{ user, login: vi.fn(), loading: false }}>
    <AccountPage {...props} />
  </AuthContext.Provider></MemoryRouter>;
}

it('opts the account page into external AI connections only when requested', async () => {
  apiClient.get.mockResolvedValue(emptyResponse);
  const view = render(account());
  expect(screen.queryByRole('heading', { name: 'ExternalAi.connections' })).toBeNull();
  expect(apiClient.get).not.toHaveBeenCalledWith('/api/mcp/connections/');
  view.rerender(account({ externalAiConnections: true }));
  expect(await screen.findByRole('heading', { name: 'ExternalAi.connections' })).toBeTruthy();
  expect(apiClient.get).toHaveBeenCalledWith('/api/mcp/connections/');
  const section = screen.getByRole('region', { name: 'ExternalAi.connections' });
  expect(await within(section).findByText('ExternalAi.empty')).toBeTruthy();
});

const catalogue = { supported: true, grant_revision: 'g1', catalogue_revision: 'c1', groups: [
  { id: 'plans', label: 'Plans', enabled: false, editable: true,
    members: [{ id: 'a', label: 'Read plans', available: true, effective: true }] },
] };

it.each([false, true])('keeps chat grants independent of external connections (mounted: %s)', async (mounted) => {
  const grants = { getGroupGrants: vi.fn().mockResolvedValue(catalogue), saveGroupGrants: vi.fn().mockResolvedValue(catalogue) };
  const external = { get: vi.fn().mockResolvedValue({ data: { connections: [
    { id: 3, client_name: 'Client', project_id: 8, group_ids: ['g'] },
  ] } }), post: vi.fn().mockResolvedValue({ data: { revoked: true } }) };
  render(<><ChatGroupGrants chatId={1} api={grants} />{mounted && <ExternalAiConnections api={external} />}</>);
  if (mounted) {
    fireEvent.click(await screen.findByRole('button', { name: 'ExternalAi.revokeFor' }));
    await waitFor(() => expect(external.post).toHaveBeenCalledWith('/api/mcp/connections/3/revoke/'));
    await screen.findByText('ExternalAi.revoked');
    expect(grants.saveGroupGrants).not.toHaveBeenCalled();
    const calls = grants.getGroupGrants.mock.calls.length;
    expect(calls).toBe(1);
  }
  fireEvent.click(await screen.findByRole('button', { name: 'Chat-Freigaben' }));
  const dialog = await screen.findByRole('dialog', { name: 'Chat-Freigaben' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Plans' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(grants.saveGroupGrants).toHaveBeenCalledWith(1, {
    group_ids: ['plans'], grant_revision: 'g1', catalogue_revision: 'c1', effects: ['read'],
  }, { language: 'en' }));
});

