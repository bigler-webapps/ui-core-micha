// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.amount != null ? `${key}: ${options.amount}` : key, i18n: { language: 'en' } }) }));
import { SubscriptionSection } from '../src/billing/SubscriptionSection';
import { useBilling } from '../src/billing/useBilling';
afterEach(cleanup);
const preview = { team_uuid: 'team-a', app: 'sample', package_id: 1, revision: 1, term_revision: 1, ends_at: '2099-01-01T00:00:00Z', team_remaining_chf: '0.8', member_limit_tokens: 3, member_remaining_chf: '0.2', available: true, reason: null };
const apiFor = (responses) => ({ getMe: vi.fn().mockImplementation(() => Promise.resolve(responses.shift())), listSeats: vi.fn().mockResolvedValue({ seats: [{ user_id: 1 }] }), addSeat: vi.fn(), removeSeat: vi.fn(), startCheckout: vi.fn() });
it('hides team data and controls on a bare denial and allows a fresh equal revision', async () => {
  const api = apiFor([{ team_billing: preview }, { team_billing: { available: false, reason: 'team_seat_required' } }, { team_billing: preview }]);
  render(<SubscriptionSection api={api} teamSeatCeiling={1} />);
  await screen.findByText('Billing.TEAM_REMAINING: 0.8');
  expect(await screen.findByText('Billing.ERROR_SEAT_LIMIT')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Billing.RETRY' }));
  await screen.findByText('Billing.TEAM_REASON_team_seat_required');
  expect(screen.queryByText('Billing.TEAM_REMAINING: 0.8')).toBeNull();
  expect(screen.queryByText('Billing.SEAT_REMOVE')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Billing.RETRY' }));
  await screen.findByText('Billing.TEAM_REMAINING: 0.8');
  expect(api.startCheckout).not.toHaveBeenCalled();
});
it('hides management when the scoped seat endpoint denies access', async () => {
  const api = apiFor([{ team_billing: preview }]);
  api.listSeats.mockRejectedValue({ response: { status: 403 } });
  render(<SubscriptionSection api={api} />);
  await waitFor(() => expect(api.listSeats).toHaveBeenCalled());
  await act(async () => { await api.listSeats.mock.results[0].value.catch(() => {}); });
  expect(screen.queryByText('Billing.SEAT_REMOVE')).toBeNull();
});

const scopeA = { app: 'sample', team_uuid: 'team-a' };
const scopeB = { app: 'sample', team_uuid: 'team-b' };
const personal = { access: { status: 'active', source: 'subscription', ends_at: null }, tokens: { balance: 999 }, plans: [] };
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };

it('strips personal data for exhaustion, ambiguous bindings and missing team data', async () => {
  const exhausted = { ...preview, available: false, reason: 'member_limit', member_remaining_chf: '0' };
  const api = apiFor([{ ...personal, team_billing: exhausted }, { ...personal, team_billing: { available: false, reason: 'team_ambiguous', package_id: 3 } }, personal]);
  const { result } = renderHook(() => useBilling(api, 'project', scopeA));
  await waitFor(() => expect(result.current.me?.team_billing?.reason).toBe('member_limit'));
  expect(result.current.me).toEqual({ team_billing: exhausted });
  await act(() => result.current.refresh());
  expect(result.current.me).toEqual({ team_billing: { available: false, reason: 'team_ambiguous' } });
  await act(() => result.current.refresh());
  expect(result.current.me.tokens).toBeUndefined();
  expect(result.current.me.team_billing.available).toBe(false);
});

it('retains separate team revisions and rejects older replay after revocation', async () => {
  const a = { ...preview, revision: 3, team_remaining_chf: '0', available: false, reason: 'team_exhausted' };
  const b = { ...preview, team_uuid: 'team-b', package_id: 2, team_remaining_chf: '5' };
  const api = apiFor([{ team_billing: a }, { team_billing: b }, { team_billing: { available: false, reason: 'team_seat_required' } }, { team_billing: { ...preview, revision: 2 } }, { team_billing: a }]);
  const { result, rerender } = renderHook(({ team }) => useBilling(api, team.team_uuid, team), { initialProps: { team: scopeA } });
  await waitFor(() => expect(result.current.me?.team_billing?.revision).toBe(3));
  rerender({ team: scopeB });
  await waitFor(() => expect(result.current.me?.team_billing?.team_remaining_chf).toBe('5'));
  rerender({ team: scopeA });
  await waitFor(() => expect(result.current.me?.team_billing?.reason).toBe('team_seat_required'));
  await act(() => result.current.refresh());
  expect(result.current.me.team_billing.available).toBe(false);
  expect(result.current.me.tokens).toBeUndefined();
  await act(() => result.current.refresh());
  expect(result.current.me.team_billing).toEqual(a);
});

it('makes a bare denial defeat pending responses and permits later reauthorization', async () => {
  const pending = deferred();
  const api = apiFor([{ team_billing: preview }]);
  const { result } = renderHook(() => useBilling(api, 'project', scopeA));
  await waitFor(() => expect(result.current.me?.team_billing?.available).toBe(true));
  api.getMe.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ team_billing: { available: false, reason: 'team_seat_required' } }).mockResolvedValueOnce({ team_billing: preview });
  let old;
  act(() => { old = result.current.refresh(); });
  await act(() => result.current.refresh());
  await act(async () => { pending.resolve({ team_billing: preview }); await old; });
  expect(result.current.me.team_billing.reason).toBe('team_seat_required');
  await act(() => result.current.refresh());
  expect(result.current.me.team_billing.available).toBe(true);
});

it('blocks mismatched teams and expired terms', async () => {
  const api = apiFor([{ team_billing: { ...preview, team_uuid: 'team-b' } }, { team_billing: { ...preview, ends_at: '2020-01-01T00:00:00Z' } }]);
  const { result } = renderHook(() => useBilling(api, 'project', scopeA));
  await waitFor(() => expect(result.current.me?.team_billing?.available).toBe(false));
  await act(() => result.current.refresh());
  expect(result.current.me.team_billing).toEqual({ available: false, reason: 'team_expired' });
});

it('ignores an older denial after a newer success', async () => {
  const old = deferred();
  const api = apiFor([{ team_billing: preview }]);
  const { result } = renderHook(() => useBilling(api, 'project', scopeA));
  await waitFor(() => expect(result.current.me?.team_billing?.available).toBe(true));
  api.getMe.mockReturnValueOnce(old.promise).mockResolvedValueOnce({ team_billing: preview });
  let pending;
  act(() => { pending = result.current.refresh(); });
  await act(() => result.current.refresh());
  await act(async () => { old.resolve({ team_billing: { available: false, reason: 'team_seat_required' } }); await pending; });
  expect(result.current.me.team_billing.available).toBe(true);
});

it('adds and removes seats and hides the add control when full', async () => {
  const api = apiFor([{ team_billing: preview }, { team_billing: preview }, { team_billing: preview }]);
  api.listSeats.mockResolvedValueOnce({ seats: [] }).mockResolvedValueOnce({ seats: [{ user_id: 2 }] }).mockResolvedValue({ seats: [] });
  api.addSeat.mockResolvedValue({}); api.removeSeat.mockResolvedValue({});
  render(<SubscriptionSection api={api} teamSeatCeiling={1} />);
  fireEvent.change(await screen.findByLabelText('Billing.SEAT_USER'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Billing.SEATS_ADD' }));
  await screen.findByText('Billing.ERROR_SEAT_LIMIT');
  expect(api.addSeat).toHaveBeenCalledWith({ userId: '2' });
  fireEvent.click(screen.getByRole('button', { name: 'Billing.SEAT_REMOVE 2' }));
  await screen.findByLabelText('Billing.SEAT_USER');
  expect(api.removeSeat).toHaveBeenCalledWith({ userId: 2 });
});

it('expires a mounted team snapshot without another request', async () => {
  const end = new Date(Date.now() + 500).toISOString();
  const api = apiFor([{ team_billing: { ...preview, ends_at: end } }]);
  const { result } = renderHook(() => useBilling(api, 'project', scopeA));
  await waitFor(() => expect(result.current.me?.team_billing?.available).toBe(true));
  await waitFor(() => expect(result.current.me?.team_billing?.reason).toBe('team_expired'), { timeout: 2000 });
});

it('retains a confirmed snapshot on network failure while removing seat actions', async () => {
  const api = apiFor([{ team_billing: preview }]);
  render(<SubscriptionSection api={api} />);
  await screen.findByRole('button', { name: 'Billing.SEAT_REMOVE 1' });
  api.getMe.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('button', { name: 'Billing.RETRY' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Billing.SEAT_REMOVE 1' })).toBeNull());
  expect(screen.getByText('Billing.TEAM_REMAINING: 0.8')).toBeTruthy();
});


it('shows separate balances and permits seat management when spending is exhausted', async () => {
  const api = apiFor([{ team_billing: { ...preview, available: false, reason: 'team_exhausted' } }]);
  render(<SubscriptionSection api={api} />);
  expect(await screen.findByText('Billing.TEAM_REMAINING: 0.8')).toBeTruthy();
  expect(screen.getByText('Billing.MEMBER_LIMIT: 3')).toBeTruthy();
  expect(screen.getByText('Billing.MEMBER_REMAINING: 0.2')).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Billing.SEAT_REMOVE 1' })).toBeTruthy();
});

it('shows initial and HTTP refresh errors while retaining read-only balances', async () => {
  const api = apiFor([{ team_billing: preview }]);
  const view = render(<SubscriptionSection api={api} teamScope={scopeA} />);
  await screen.findByRole('button', { name: 'Billing.SEAT_REMOVE 1' });
  api.getMe.mockRejectedValueOnce({ response: { status: 503 } });
  fireEvent.click(screen.getByRole('button', { name: 'Billing.RETRY' }));
  await screen.findByText('Billing.ERROR_LOAD');
  expect(screen.getByText('Billing.TEAM_REMAINING: 0.8')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Billing.SEAT_REMOVE 1' })).toBeNull();
  api.getMe.mockRejectedValueOnce({ response: { status: 403 } });
  fireEvent.click(screen.getByRole('button', { name: 'Billing.RETRY' }));
  await waitFor(() => expect(screen.queryByText('Billing.TEAM_REMAINING: 0.8')).toBeNull());
  view.unmount();
  const failed = { getMe: vi.fn().mockRejectedValue({ response: { status: 503 } }) };
  render(<SubscriptionSection api={failed} teamScope={scopeA} />);
  expect(await screen.findByText('Billing.ERROR_LOAD')).toBeTruthy();
});
