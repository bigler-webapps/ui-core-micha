import { describe, expect, it } from 'vitest';

import { orderedWays, readReauthWays } from '../src/auth/reauthWays';

const body = (...flows) => ({ status: 401, data: { flows } });

describe('readReauthWays on raw server payloads', () => {
  it('reads recipients given as objects and as text, and drops doubles', () => {
    const ways = readReauthWays(401, body(
      { id: 'reauthenticate_by_code', recipients: [{ email: 'a@example.org' }, 'a@example.org', { email: 'b@example.org' }, {}] },
      { id: 'reauthenticate_by_code', recipients: ['b@example.org', 'c@example.org'] },
    ));
    expect(ways.recipients).toEqual(['a@example.org', 'b@example.org', 'c@example.org']);
  });

  it('reads the password', () => {
    expect(readReauthWays(401, body({ id: 'reauthenticate' }))).toMatchObject({ password: true, app: false, passkey: false });
  });

  it('reads the app from totp, with or without recovery codes', () => {
    const ways = readReauthWays(401, body({ id: 'mfa_reauthenticate', types: ['totp', 'recovery_codes'] }));
    expect(ways).toMatchObject({ app: true, recovery: false, passkey: false });
  });

  it('offers recovery codes alone as their own way after the passkey', () => {
    const ways = readReauthWays(401, body({ id: 'mfa_reauthenticate', types: ['recovery_codes', 'webauthn'] }));
    expect(ways).toMatchObject({ app: false, recovery: true, passkey: true });
    expect(orderedWays(ways)).toEqual(['passkey', 'recovery']);
  });

  it('reads a passkey', () => {
    expect(readReauthWays(401, body({ id: 'mfa_reauthenticate', types: ['webauthn'] }))).toMatchObject({ passkey: true, app: false });
  });

  it('finds the flows under data.data.flows and under data.flows', () => {
    const flow = { id: 'reauthenticate' };
    expect(readReauthWays(401, { data: { flows: [flow] } }).password).toBe(true);
    expect(readReauthWays(401, { flows: [flow] }).password).toBe(true);
  });

  it('is not a request to confirm when only other flows are named', () => {
    expect(readReauthWays(401, body({ id: 'login' }, { id: 'signup' }))).toBeNull();
  });

  it('is a request with nothing to offer for an empty list of flows', () => {
    const ways = readReauthWays(401, body());
    expect(ways).toEqual({ password: false, recipients: [], app: false, recovery: false, passkey: false });
    expect(orderedWays(ways)).toEqual([]);
  });

  it('is signed out for the code not_authenticated with an empty list, in each place the server puts it', () => {
    expect(readReauthWays(401, { code: 'not_authenticated', data: { flows: [] } })).toBeNull();
    expect(readReauthWays(401, { i18nKey: 'auth.not_authenticated', flows: [] })).toBeNull();
    expect(readReauthWays(401, { errors: [{ code: 'not_authenticated' }], data: { flows: [] } })).toBeNull();
  });

  it('is a request when a way is named, whatever the code says', () => {
    expect(readReauthWays(401, { code: 'not_authenticated', data: { flows: [{ id: 'reauthenticate' }] } }).password).toBe(true);
  });

  it('is nothing for any status but 401, and for a body without a list', () => {
    expect(readReauthWays(403, body({ id: 'reauthenticate' }))).toBeNull();
    expect(readReauthWays(500, body({ id: 'reauthenticate' }))).toBeNull();
    expect(readReauthWays(401, {})).toBeNull();
    expect(readReauthWays(401, undefined)).toBeNull();
  });
});
