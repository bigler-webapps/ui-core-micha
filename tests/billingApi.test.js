import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/auth/apiClient', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

import apiClient from '../src/auth/apiClient';
import { createBillingApi } from '../src/billing/api';
import { billingApiUrls } from '../src/billing/wire';
import { formatTokens } from '../src/billing/format';
import { isPublishedOffer, publishedPrice, publishedTerm, validatePublishedSelection, isStalePublishedCatalogue } from '../src/billing/publishedOffers';

beforeEach(() => {
  for (const method of ['get', 'post', 'delete']) apiClient[method].mockReset().mockResolvedValue({ data: { method } });
});

it('scopes recurring checkout and excludes browser amounts and roles', async () => {
  const api = createBillingApi({}, { apiBase: '/api/maana/billing/' });
  await api.getTeamSubscription();
  expect(apiClient.get).toHaveBeenCalledWith('/api/maana/billing/me/', { params: { team_subscriptions: 1 } });
  const request = { key: 'team_5', interval: 'year', currency: 'chf', locale: 'de', offer_revision: 7,
    team_uuid: '11111111-1111-4111-8111-111111111111', idempotencyKey: '0123456789abcdef', amount: 42, role: 'admin' };
  await api.startTeamSubscription(request);
  expect(apiClient.post).toHaveBeenCalledWith('/api/maana/billing/checkout/', {
    plan_key: 'team_5', term: 'year', currency: 'chf', locale: 'de', offer_revision: 7,
    team_uuid: request.team_uuid, idempotency_key: request.idempotencyKey,
  });
  await expect(api.startTeamSubscription({ ...request, team_uuid: undefined })).rejects.toThrow();
  expect(apiClient.post).toHaveBeenCalledTimes(1);
});

describe('published offer helpers', () => {
  const row = { key: 'annual', kind: 'subscription', interval: 'year', prices: { chf: 1000, eur: 900 }, offer_revision: 3, token_allowance: 20, credit_per_month: 20 };
  const me = { plans: [row], effective: { group: 'user', purchase_allowed: true } };
  it('requires exact price, term, fresh row and purchase rights', () => {
    expect(isPublishedOffer(row)).toBe(true);
    expect(publishedTerm(row)).toBe('year');
    expect(publishedPrice(row, 'eur')).toBe(900);
    expect(publishedPrice(row, 'usd')).toBeNull();
    expect(publishedPrice({ ...row, prices: { chf: 1000 } }, 'eur')).toBeNull();
    expect(validatePublishedSelection(me, row, 'eur')).toBe(true);
    expect(validatePublishedSelection(me, { ...row, offer_revision: 2 }, 'eur')).toBe(false);
    expect(validatePublishedSelection(me, row, 'usd')).toBe(false);
    expect(validatePublishedSelection({ ...me, effective: { group: 'privileged', purchase_allowed: true } }, row, 'chf')).toBe(true);
    expect(validatePublishedSelection({ ...me, effective: { group: 'operator', purchase_allowed: true } }, row, 'chf')).toBe(false);
    expect(validatePublishedSelection({ ...me, subscription: { plan_key: 'old' } }, row, 'chf')).toBe(false);
    const object = { ...row, kind: 'object_subscription' };
    expect(validatePublishedSelection({ plans: [object] }, object, 'chf')).toBe(false);
    expect(validatePublishedSelection({ plans: [object] }, object, 'chf', { objectPurchaseAllowed: true })).toBe(true);
  });
  it('rejects older, conflicting and removed rows independently per family', () => {
    const pack = { key: 'tokens', kind: 'token_package', prices: { chf: 200 }, offer_revision: 1, tokens: 50 };
    expect(publishedTerm(pack)).toBe('once');
    expect(isStalePublishedCatalogue([row, pack], [{ ...row }, { ...pack, offer_revision: 2 }], 'offers')).toBe(false);
    expect(isStalePublishedCatalogue([row], [{ ...row, offer_revision: 2 }], 'offers')).toBe(true);
    expect(isStalePublishedCatalogue([row], [{ ...row, prices: { chf: 1001, eur: 900 } }], 'offers')).toBe(true);
    expect(isStalePublishedCatalogue([row], [], 'offers')).toBe(true);
    expect(isStalePublishedCatalogue([row], [{ ...row, offer_revision: 4 }], 'offers')).toBe(false);
    expect(isStalePublishedCatalogue([row], [row], 'offers')).toBe(false);
    expect(isStalePublishedCatalogue([row, pack], [row], 'packages')).toBe(true);
  });
  it('preserves integer token formatting unless fractions are requested', () => {
    expect(formatTokens(1.25, 'en')).toBe('1');
    expect(formatTokens(1.25, 'en', { maximumFractionDigits: 2 })).toBe('1.25');
  });
});

describe('billing API client', () => {
  it('builds URLs and unwraps each contract response', async () => {
    const urls = billingApiUrls('/v2/billing');
    expect(urls).toMatchObject({ me: '/v2/billing/me/', checkout: '/v2/billing/checkout/', portal: '/v2/billing/portal/', seats: '/v2/billing/team/seats/', withdrawals: '/v2/billing/withdrawal/' });
    expect(urls.withdrawalPreview(7)).toBe('/v2/billing/withdrawal/7/preview/');
    expect(urls.withdrawalConfirm(7)).toBe('/v2/billing/withdrawal/7/');
    const api = createBillingApi();
    expect(await api.getMe()).toEqual({ method: 'get' });
    expect(apiClient.get).toHaveBeenLastCalledWith('/api/billing/me/');
    await api.startCheckout('annual');
    expect(apiClient.post).toHaveBeenLastCalledWith('/api/billing/checkout/', { plan_key: 'annual' });
    await api.openPortal();
    expect(apiClient.post).toHaveBeenLastCalledWith('/api/billing/portal/');
    await api.listSeats();
    expect(apiClient.get).toHaveBeenLastCalledWith('/api/billing/team/seats/');
    await api.addSeat({ userId: 12 });
    expect(apiClient.post).toHaveBeenLastCalledWith('/api/billing/team/seats/', { user_id: 12 });
    await api.addSeat({ email: 'person@example.test' });
    expect(apiClient.post).toHaveBeenLastCalledWith('/api/billing/team/seats/', { email: 'person@example.test' });
    await api.removeSeat({ userId: 12 });
    expect(apiClient.delete).toHaveBeenLastCalledWith('/api/billing/team/seats/', { data: { user_id: 12 } });
    await api.removeSeat({ email: 'person@example.test' });
    expect(apiClient.delete).toHaveBeenLastCalledWith('/api/billing/team/seats/', { data: { email: 'person@example.test' } });
  });

  it('keeps every other default when one API function is overridden', async () => {
    const defaults = createBillingApi({}, { apiBase: '/v2/billing' });
    for (const name of ['getMe', 'startCheckout', 'openPortal', 'listSeats', 'addSeat', 'removeSeat']) {
      const replacement = vi.fn();
      const api = createBillingApi({ [name]: replacement }, { apiBase: '/v2/billing' });
      expect(api[name]).toBe(replacement);
      for (const other of Object.keys(defaults).filter((key) => key !== name)) expect(String(api[other])).toBe(String(defaults[other]));
    }
    const api = createBillingApi({ getMe: vi.fn() }, { apiBase: '/v2/billing' });
    await api.startCheckout('p');
    expect(apiClient.post).toHaveBeenLastCalledWith('/v2/billing/checkout/', { plan_key: 'p' });
  });
});
