// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

const authApi = vi.hoisted(() => ({ fetchUsersList: vi.fn() }));
vi.mock('../src/auth/authApi', () => authApi);

const translation = vi.hoisted(() => ({ t: (key) => key, i18n: { t: (key) => key, exists: () => true } }));
vi.mock('react-i18next', () => ({ useTranslation: () => translation }));

import { usePeopleUsers } from '../src/people/usePeopleUsers';

const lina = { id: 1, first_name: 'Lina' };
const mia = { id: 2, first_name: 'Mia' };

// Every read waits until the test answers it.
let reads;
beforeEach(() => {
  reads = [];
  authApi.fetchUsersList.mockReset();
  authApi.fetchUsersList.mockImplementation(() => new Promise((resolve, reject) => { reads.push({ resolve, reject }); }));
});
afterEach(cleanup);

const show = () => renderHook(({ trigger }) => usePeopleUsers(trigger), { initialProps: { trigger: 0 } });

describe('reading the people', () => {
  it('does not let an older read that answers late overwrite a newer one', async () => {
    const { result } = show();
    act(() => { result.current.reload(); });
    expect(reads).toHaveLength(2);

    await act(async () => reads[1].resolve([mia]));
    await act(async () => reads[0].resolve([lina]));

    expect(result.current.users).toEqual([mia]);
    expect(result.current.status).toBe('ready');
  });

  it('keeps the rows when reading again fails', async () => {
    const { result } = show();
    await act(async () => reads[0].resolve([mia]));
    act(() => { result.current.reload(); });
    await act(async () => reads[1].reject(Object.assign(new Error('x'), { code: 'Auth.USER_LIST_FAILED' })));

    expect(result.current.status).toBe('error');
    expect(result.current.users).toEqual([mia]);
  });

  it('resolves reload() with undefined when reading fails', async () => {
    const { result } = show();
    await act(async () => reads[0].resolve([mia]));
    let again;
    act(() => { again = result.current.reload(); });
    await act(async () => reads[1].reject(Object.assign(new Error('x'), { code: 'Auth.USER_LIST_FAILED' })));

    await expect(again).resolves.toBeUndefined();
  });

  it('resolves an overtaken read that settles late with the newer list', async () => {
    const { result } = show();
    let older;
    act(() => { older = result.current.reload(); });
    act(() => { result.current.reload(); });
    await act(async () => reads[2].resolve([mia]));
    await act(async () => reads[1].resolve([lina]));

    await expect(older).resolves.toEqual([mia]);
  });

  it('reads again for a changed trigger without the loading state once a list is there', async () => {
    const { result, rerender } = show();
    expect(result.current.status).toBe('loading');
    await act(async () => reads[0].resolve([mia]));

    rerender({ trigger: 1 });
    await waitFor(() => expect(reads).toHaveLength(2));
    expect(result.current.status).toBe('ready');

    act(() => { result.current.retry(); });
    expect(result.current.status).toBe('loading');
  });
});
