import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
}));

vi.mock('../src/auth/apiClient', () => ({ default: client }));

import { setNewPassword, verifyResetToken } from '../src/auth/authApi';

describe('reset link API paths', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.get.mockResolvedValue({ data: {} });
    client.post.mockResolvedValue({ data: {} });
  });

  it('encodes uid and token when verifying a reset token', async () => {
    await verifyResetToken('a/b', 't?x=1');

    expect(client.get).toHaveBeenCalledWith('/api/users/password-reset/a%2Fb/t%3Fx%3D1/');
  });

  it('encodes uid and token when setting a new password', async () => {
    await setNewPassword('a/b', 't?x=1', 'new-password');

    expect(client.post).toHaveBeenCalledWith(
      '/api/users/password-reset/a%2Fb/t%3Fx%3D1/',
      { new_password: 'new-password' },
    );
  });

  it.each([
    ['a ".." token', 'uid', '..'],
    ['a "." uid', '.', 'token'],
    ['an empty token', 'uid', ''],
    ['an undefined uid', undefined, 'token'],
    ['a null token', 'uid', null],
  ])('rejects %s without sending a request', async (_label, uid, token) => {
    await expect(verifyResetToken(uid, token)).rejects.toMatchObject({ code: 'Auth.RESET_LINK_INVALID' });
    await expect(setNewPassword(uid, token, 'new-password')).rejects.toMatchObject({
      code: 'Auth.RESET_PASSWORD_FAILED',
    });

    expect(client.get).not.toHaveBeenCalled();
    expect(client.post).not.toHaveBeenCalled();
  });

  it('keeps the path unchanged for a plain valid uid and token', async () => {
    await verifyResetToken('MQ_a-b', 'c1x2-0123abcdef');
    await setNewPassword('MQ_a-b', 'c1x2-0123abcdef', 'new-password');

    expect(client.get).toHaveBeenCalledWith('/api/users/password-reset/MQ_a-b/c1x2-0123abcdef/');
    expect(client.post).toHaveBeenCalledWith(
      '/api/users/password-reset/MQ_a-b/c1x2-0123abcdef/',
      { new_password: 'new-password' },
    );
  });
});
