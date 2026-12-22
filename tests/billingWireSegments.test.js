import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../src/auth/apiClient';
import { createBillingApi } from '../src/billing/api';

afterEach(() => vi.restoreAllMocks());

const spies = () => ['get', 'put', 'delete'].map((method) => vi.spyOn(apiClient, method).mockResolvedValue({ data: {} }));

describe('billing URL path segments', () => {
  it.each(['../members/7', '..', '.', 'a//b', ''])('refuses the project reference "%s" without a request', async (ref) => {
    const requests = spies();
    const api = createBillingApi();

    await expect(api.bindProject(ref)).rejects.toThrow(TypeError);
    await expect(api.unbindProject(ref)).rejects.toThrow(TypeError);
    for (const request of requests) expect(request).not.toHaveBeenCalled();
  });

  it('keeps the slash of a normal project reference as a path separator', async () => {
    const [, put] = spies();

    await createBillingApi().bindProject('project/17');

    expect(put).toHaveBeenCalledWith('/api/billing/team/bindings/project/17/');
  });

  it.each(['..', '.', '', '../../team', 'a/b', 'a b', 'a%2Fb'])('refuses the checkout attempt reference "%s" without a request', async (reference) => {
    const [get] = spies();

    await expect(createBillingApi().resolveCheckoutAttempt(reference)).rejects.toThrow(TypeError);
    expect(get).not.toHaveBeenCalled();
  });
});
