import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('../src/auth/apiClient', () => ({ default: client }));

import { disconnectAccount, fetchConnectedAccounts } from '../src/auth/authApi';
import { HEADLESS_BASE } from '../src/auth/authConfig';

const ACCOUNT = { uid: 'g1', display: 'lina.exempel@example.org', provider: { id: 'google', name: 'Google' } };

describe('connected accounts API', () => {
  beforeEach(() => vi.resetAllMocks());

  it('reads the list from the providers endpoint', async () => {
    client.get.mockResolvedValue({ data: { data: [ACCOUNT] } });

    await expect(fetchConnectedAccounts()).resolves.toEqual([ACCOUNT]);
    expect(client.get).toHaveBeenCalledWith(`${HEADLESS_BASE}/account/providers`);
  });

  it.each([{}, { data: null }, { data: { data: 'nothing' } }])(
    'does not read %o as "none connected"',
    async (response) => {
      client.get.mockResolvedValue(response);

      await expect(fetchConnectedAccounts()).rejects.toMatchObject({ code: 'Auth.CONNECTIONS_LIST_FAILED' });
    },
  );

  it('disconnects one account with provider and account in the body', async () => {
    client.delete.mockResolvedValue({ data: { data: [] } });

    await expect(disconnectAccount('google', 'g1')).resolves.toEqual([]);
    expect(client.delete).toHaveBeenCalledWith(`${HEADLESS_BASE}/account/providers`, {
      data: { provider: 'google', account: 'g1' },
    });
  });

  it('hands the refusal code of the server to the caller', async () => {
    client.delete.mockRejectedValue({
      response: { status: 400, data: { status: 400, errors: [{ code: 'no_password', message: 'Set a password first.' }] } },
    });

    await expect(disconnectAccount('google', 'g1')).rejects.toMatchObject({ code: 'no_password', status: 400 });
  });
});
