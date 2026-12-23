import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/auth/apiClient', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

import apiClient from '../src/auth/apiClient';
import { createBillingApi } from '../src/billing/api';

const VERBS = ['get', 'post', 'put', 'delete'];

beforeEach(() => {
  for (const verb of VERBS) apiClient[verb].mockReset().mockResolvedValue({ data: { verb } });
});

const requests = () => VERBS.flatMap((verb) => apiClient[verb].mock.calls.map((args) => [verb, ...args]));

describe('billing API contract', () => {
  it.each([
    ['getMe', [], ['get', '/api/billing/me/']],
    ['resolveCheckoutAttempt', ['v1-de-Ab_9'], ['get', '/api/billing/checkout/attempts/v1-de-Ab_9/']],
    ['startTrial', [], ['post', '/api/billing/trial/']],
    ['cancelPurchase', [11], ['post', '/api/billing/purchases/11/cancel/']],
    ['resumePurchase', [11], ['post', '/api/billing/purchases/11/resume/']],
    ['getTeam', [], ['get', '/api/billing/team/']],
    ['renameTeam', ['Forschung Nord'], ['post', '/api/billing/team/name/', { name: 'Forschung Nord' }]],
    ['renameTeam', [''], ['post', '/api/billing/team/name/', { name: '' }]],
    ['invite', ['lea@example.test'], ['post', '/api/billing/team/invitations/', { email: 'lea@example.test' }]],
    ['withdrawInvitation', [31], ['delete', '/api/billing/team/invitations/31/']],
    ['acceptInvitation', [41], ['post', '/api/billing/team/invitations/41/accept/']],
    ['declineInvitation', [41], ['post', '/api/billing/team/invitations/41/decline/']],
    ['removeMember', [7], ['delete', '/api/billing/team/members/7/']],
    ['leaveTeam', [], ['post', '/api/billing/team/leave/']],
    ['getTeamPeople', [], ['get', '/api/billing/team/people/']],
    ['giveSeat', [7], ['post', '/api/billing/team/seats/', { user_id: 7 }]],
    ['bindProject', ['org 1/project?2'], ['put', '/api/billing/team/bindings/org%201/project%3F2/']],
    ['unbindProject', ['project/17'], ['delete', '/api/billing/team/bindings/project/17/']],
    ['getTeamSources', [['project/17', '18']], ['get', '/api/billing/team/sources/', { params: { projects: 'project/17,18' } }]],
    ['getOperatorOverview', [], ['get', '/api/billing/operator/overview/']],
    ['getOperatorOverview', [{ month: '2026-12' }], ['get', '/api/billing/operator/overview/', { params: { month: '2026-12' } }]],
    ['listOperatorAccounts', [{ q: 'a', page: 2, pageSize: 50 }], ['get', '/api/billing/operator/accounts/', { params: { q: 'a', page: 2, page_size: 50 } }]],
    ['listGroups', [], ['get', '/api/ai-policy/groups/']],
    ['setGroup', [7, 'privileged'], ['put', '/api/ai-policy/groups/7/', { group: 'privileged' }]],
  ])('%s sends one request and unwraps the answer', async (method, args, expected) => {
    await expect(createBillingApi()[method](...args)).resolves.toEqual({ verb: expected[0] });
    expect(requests()).toEqual([expected]);
  });

  it('uses the given bases and keeps overrides', async () => {
    const getMe = vi.fn();
    const api = createBillingApi({ getMe }, { apiBase: '/api/maana/billing', groupsBase: '/api/maana/ai-policy' });
    expect(api.getMe).toBe(getMe);
    await api.getTeam();
    await api.listGroups();
    expect(requests()).toEqual([['get', '/api/maana/billing/team/'], ['get', '/api/maana/ai-policy/groups/']]);
  });

  it.each([
    [undefined, undefined],
    ['de', 'de'],
    ['de-CH', 'de'],
    ['de_informal', 'de'],
    ['fr', 'fr'],
    ['en-GB', 'en'],
    ['sw', undefined],
  ])('checkout with locale %s sends %s', async (locale, sent) => {
    await createBillingApi().startCheckout({ productId: 'personal-monthly', currency: 'eur', locale });
    const body = { product_id: 'personal-monthly', currency: 'eur', ...(sent ? { locale: sent } : {}) };
    expect(apiClient.post.mock.calls).toStrictEqual([['/api/billing/checkout/', body]]);
  });

  it('rejects invalid input without a request', async () => {
    const api = createBillingApi();
    const rejected = [
      api.startCheckout(),
      api.startCheckout({ productId: '', currency: 'chf' }),
      api.startCheckout({ productId: 'p', currency: 'gbp' }),
      api.resolveCheckoutAttempt(''),
      api.bindProject(''),
      api.unbindProject(undefined),
      api.getTeamSources(Array.from({ length: 101 }, (_, index) => String(index))),
      api.setGroup(7, 'operator'),
      api.giveSeat(null),
    ];
    for (const promise of rejected) await expect(promise).rejects.toBeInstanceOf(TypeError);
    expect(requests()).toEqual([]);
  });

  it('answers an empty project list without a request', async () => {
    await expect(createBillingApi().getTeamSources([])).resolves.toEqual({ sources: {} });
    expect(requests()).toEqual([]);
  });
});
