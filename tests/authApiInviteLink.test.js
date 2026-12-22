import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('../src/auth/apiClient', () => ({ default: client }));

import { fetchInviteLink } from '../src/auth/authApi';

const refused = (data) => Object.assign(new Error('refused'), { response: { status: 409, data } });

describe('the invitation link call', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads the link of the person', async () => {
    client.get.mockResolvedValue({ data: { invite_link: 'https://example.org/invite/token' } });

    await expect(fetchInviteLink(7)).resolves.toBe('https://example.org/invite/token');
    expect(client.get).toHaveBeenCalledWith('/api/users/7/invite-link/');
  });

  it('keeps the code of the server', async () => {
    client.get.mockRejectedValue(refused({ code: 'Auth.USE_PASSWORD_RESET' }));

    await expect(fetchInviteLink(7)).rejects.toMatchObject({ code: 'Auth.USE_PASSWORD_RESET' });
  });

  it.each([{}, { invite_link: '' }, { invite_link: '  ' }])('rejects a successful response without a link (%j)', async (data) => {
    client.get.mockResolvedValue({ data });

    await expect(fetchInviteLink(7)).rejects.toMatchObject({ code: 'Auth.INVITE_LINK_FAILED' });
  });

  it('names its own failure when the server gives no code', async () => {
    client.get.mockRejectedValue(new Error('offline'));

    await expect(fetchInviteLink(7)).rejects.toMatchObject({ code: 'Auth.INVITE_LINK_FAILED' });
  });
});
