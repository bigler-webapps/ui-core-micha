// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
  ensureCsrfToken: vi.fn(),
}));

vi.mock('../src/auth/apiClient', () => ({ default: api.apiClient, ensureCsrfToken: api.ensureCsrfToken }));

import { providerReturnMessage, rememberProvider } from '../src/auth/providerReturn';
import { confirmProviderSignUp, fetchProviderSignUpEmail } from '../src/auth/providerSignUpApi';

// The key, followed by the provider it names.
const t = (key, values) => (values ? `${key}|${values.provider}` : key);
const BOTH = ['google', 'microsoft'];

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the message after a provider sent the browser back', () => {
  it('names the only provider the app offers', () => {
    expect(providerReturnMessage(t, 'no_account', ['microsoft'])).toBe('Auth.PROVIDER_NO_ACCOUNT|Microsoft');
    expect(providerReturnMessage(t, 'cancelled', ['microsoft'])).toBe('Auth.SOCIAL_RETURN_FAILED|Microsoft');
  });

  it('names the provider the person pressed', () => {
    rememberProvider('microsoft');

    expect(providerReturnMessage(t, 'not_connected', BOTH)).toBe('Auth.PROVIDER_NOT_CONNECTED|Microsoft');
  });

  it('manages without storage', () => {
    const storage = Object.getPrototypeOf(window.sessionStorage);
    const refuse = () => { throw new Error('denied'); };
    vi.spyOn(storage, 'setItem').mockImplementation(refuse);
    vi.spyOn(storage, 'getItem').mockImplementation(refuse);

    expect(() => rememberProvider('google')).not.toThrow();
    expect(providerReturnMessage(t, 'no_account', BOTH)).toBe('Auth.PROVIDER_NO_ACCOUNT|Google/Microsoft');
    expect(providerReturnMessage(t, 'cancelled', BOTH)).toBe('Auth.SOCIAL_LOGIN_FAILED');
    expect(providerReturnMessage(t, 'cancelled', ['google'])).toBe('Auth.SOCIAL_RETURN_FAILED|Google');
  });
});

describe('a started registration with a provider', () => {
  it.each([
    ['the primary address', [{ email: 'a@example.org' }, { email: 'b@example.org', primary: true }], 'b@example.org'],
    ['else the first one', [{ email: 'a@example.org' }, { email: 'b@example.org' }], 'a@example.org'],
    ['else the one of the user', undefined, 'user@example.org'],
  ])('reads %s', async (_name, email, expected) => {
    api.apiClient.get.mockResolvedValue({ data: { data: { email, user: { email: 'user@example.org' } } } });

    await expect(fetchProviderSignUpEmail()).resolves.toBe(expected);
  });

  it('has the CSRF token before it posts the confirmation', async () => {
    const order = [];
    api.ensureCsrfToken.mockImplementation(async () => {
      await Promise.resolve();
      order.push('csrf');
    });
    api.apiClient.post.mockImplementation(async () => {
      order.push('post');
      return {};
    });

    await confirmProviderSignUp();

    expect(order).toEqual(['csrf', 'post']);
  });
});
