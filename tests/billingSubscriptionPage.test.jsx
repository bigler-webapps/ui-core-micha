// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { InvitationSection } from '../src/billing/InvitationSection';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { formatCount } from '../src/billing/format';
import {
  PERIOD_END, TRIAL_END, cancelScheduledMe, httpError, makeApi, meFixture, memberMe, memberTeamFixture, noOffersMe,
  operatorMe, personalSubscriptionMe, privilegedMe, receivedInvitationFixture, trialActiveMe, trialUsedMe,
} from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const PAY_URL = 'https://checkout.stripe.com/c/pay/session-1';
const checkoutAnswer = { url: PAY_URL, attempt: { reference: 'attempt-1' } };

function setup({ me = meFixture(), team = null, invitations = [], api: methods = {}, ...props } = {}) {
  const api = makeApi({
    getMe: vi.fn().mockResolvedValue(me),
    getTeam: vi.fn().mockResolvedValue({ team, invitations }),
    ...methods,
  });
  const navigate = vi.fn();
  render(<SubscriptionPage api={api} navigate={navigate} {...props} />);
  return { api, navigate };
}

const content = (element) => element.textContent.replace(/\s+/g, ' ');
const region = (name) => screen.getByRole('region', { name });
const findRegion = (name) => screen.findByRole('region', { name });
const noRegion = (name) => expect(screen.queryByRole('region', { name })).toBeNull();
const button = (name, scope) => (scope ? within(scope) : screen).getByRole('button', { name });
// Offer buttons are named "<action>: <product>".
const buttons = (name, scope) => within(scope).getAllByRole('button', { name: new RegExp(`^${name}:`) });
const precedes = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const me = (first, later) => vi.fn().mockResolvedValueOnce(first).mockResolvedValue(later);

describe('cancelling and resuming', () => {
  it('SUB-T1 cancels after one confirmation and then offers to resume, without leaving the app', async () => {
    const cancelPurchase = vi.fn().mockResolvedValue({});
    const onChanged = vi.fn();
    const { navigate } = setup({ api: { getMe: me(personalSubscriptionMe(), cancelScheduledMe()), cancelPurchase }, onChanged });
    const card = await findRegion('Abo');

    fireEvent.click(button('Abo kündigen', card));
    const dialog = screen.getByRole('dialog', { name: 'Abo kündigen?' });
    expect(content(dialog)).toContain('Monatsabo · läuft bis 3. Januar 2099');
    fireEvent.click(button('Abo kündigen', dialog));

    expect(await screen.findByText('Gekündigt per')).toBeTruthy();
    expect(cancelPurchase).toHaveBeenCalledWith(11);
    // The dialog leaves with a transition; the page behind it is hidden from the accessibility tree until then.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(button('Kündigung zurücknehmen', region('Abo'))).toBeTruthy());
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('SUB-T2 / SUB-V7 changes nothing on Zurück or Escape and keeps the dialog on a refusal', async () => {
    const cancelPurchase = vi.fn().mockRejectedValueOnce(httpError(409, 'not_cancellable')).mockResolvedValue({});
    setup({ api: { getMe: me(personalSubscriptionMe(), cancelScheduledMe()), cancelPurchase } });
    const card = await findRegion('Abo');

    fireEvent.click(button('Abo kündigen', card));
    fireEvent.click(button('Zurück', screen.getByRole('dialog')));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(button('Abo kündigen', region('Abo')));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cancelPurchase).not.toHaveBeenCalled();

    fireEvent.click(button('Abo kündigen', region('Abo')));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(button('Abo kündigen', dialog));
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Kündigung nicht möglich. Bitte erneut versuchen.');
    expect(screen.getByText('Verlängert am')).toBeTruthy();

    fireEvent.click(button('Abo kündigen', dialog));
    expect(await screen.findByText('Gekündigt per')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('SUB-T3 / SUB-V29 keeps Gekündigt with a notice when resuming fails, then resumes', async () => {
    const resumePurchase = vi.fn().mockRejectedValueOnce(httpError(502, 'payments_unavailable')).mockResolvedValue({});
    setup({ api: { getMe: me(cancelScheduledMe(), personalSubscriptionMe()), resumePurchase } });
    const card = await findRegion('Abo');

    fireEvent.click(button('Kündigung zurücknehmen', card));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Kündigung konnte nicht zurückgenommen werden');
    expect(precedes(alert, region('Guthaben'))).toBe(true);
    expect(screen.getByText('Gekündigt per')).toBeTruthy();

    fireEvent.click(button('Kündigung zurücknehmen', region('Abo')));
    expect(await screen.findByText('Verlängert am')).toBeTruthy();
    expect(resumePurchase).toHaveBeenLastCalledWith(11);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('focus after an action', () => {
  it('moves to the subscription heading once the cancelled subscription is shown', async () => {
    const cancelPurchase = vi.fn().mockResolvedValue({});
    setup({ api: { getMe: me(personalSubscriptionMe(), cancelScheduledMe()), cancelPurchase } });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));

    fireEvent.click(button('Abo kündigen', screen.getByRole('dialog')));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Gekündigt per')).toBeTruthy();
    await waitFor(() => expect(document.activeElement.textContent).toBe('Monatsabo'));
  });

  it('closes the dialog without a refusal when the host callback fails after a cancellation', async () => {
    const cancelPurchase = vi.fn().mockResolvedValue({});
    // Thrown synchronously: the page does not await a promise returned by the host.
    const onChanged = vi.fn(() => { throw new Error('host failed'); });
    setup({ api: { getMe: me(personalSubscriptionMe(), cancelScheduledMe()), cancelPurchase }, onChanged });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));

    fireEvent.click(button('Abo kündigen', screen.getByRole('dialog')));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(document.activeElement.textContent).toBe('Monatsabo'));
  });

  it('keeps the cancel dialog open until the reload of me has resolved', async () => {
    let arrive;
    const getMe = vi.fn()
      .mockResolvedValueOnce(personalSubscriptionMe())
      .mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    setup({ api: { getMe, cancelPurchase: vi.fn().mockResolvedValue({}) } });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));

    fireEvent.click(button('Abo kündigen', screen.getByRole('dialog')));
    await waitFor(() => expect(getMe).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(screen.getByRole('dialog', { name: 'Abo kündigen?' })).toBeTruthy();

    await act(async () => { arrive(cancelScheduledMe()); });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Gekündigt per')).toBeTruthy();
  });

  // Against the section itself: the click handler passes the rejection on, so the test has to receive it.
  it.each([
    ['Annehmen', 'acceptInvitation'],
    ['Ablehnen', 'declineInvitation'],
  ])('reports %s as answered although the reload rejects', async (name, method) => {
    const failure = new Error('reload failed');
    const onAnswered = vi.fn();
    const rejections = [];
    const listeners = process.listeners('unhandledRejection');
    process.removeAllListeners('unhandledRejection');
    process.on('unhandledRejection', (reason) => rejections.push(reason));
    try {
      render(
        <InvitationSection
          api={makeApi({ [method]: vi.fn().mockResolvedValue({}) })}
          invitations={[receivedInvitationFixture()]}
          onChanged={() => Promise.reject(failure)}
          onAnswered={onAnswered}
        />,
      );
      fireEvent.click(button(name));

      await waitFor(() => expect(rejections).toEqual([failure]));
      expect(onAnswered).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(button(name).disabled).toBe(false));
    } finally {
      process.removeAllListeners('unhandledRejection');
      listeners.forEach((listener) => process.on('unhandledRejection', listener));
    }
  });

  it.each([
    ['Annehmen', 'acceptInvitation'],
    ['Ablehnen', 'declineInvitation'],
  ])('moves to the page heading after %s', async (name, method) => {
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: null, invitations: [receivedInvitationFixture()] })
      .mockResolvedValue({ team: null, invitations: [] });
    setup({ api: { getTeam, [method]: vi.fn().mockResolvedValue({}) } });

    fireEvent.click(await screen.findByRole('button', { name }));

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
    noRegion('Einladung');
  });
});

describe('trial', () => {
  it('SUB-T4 / SUB-V28 starts the trial without payment data and keeps the button after a failure', async () => {
    const startTrial = vi.fn().mockRejectedValueOnce(httpError(500, 'server_error')).mockResolvedValue({});
    const { api } = setup({ api: { getMe: me(meFixture(), trialActiveMe()), startTrial } });
    await findRegion('Testphase');

    fireEvent.click(button('Testphase starten'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Testphase konnte nicht gestartet werden');
    expect(precedes(alert, region('Guthaben'))).toBe(true);

    fireEvent.click(button('Testphase starten'));
    expect(await screen.findByText('Aktiv bis')).toBeTruthy();
    expect(within(region('Testphase')).queryByRole('button')).toBeNull();
    expect(startTrial).toHaveBeenCalledTimes(2);
    expect(startTrial).toHaveBeenLastCalledWith();
    expect(api.startCheckout).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('SUB-T4 shows a second attempt as already used', async () => {
    const startTrial = vi.fn().mockRejectedValue(httpError(409, 'trial_already_used'));
    setup({ api: { getMe: me(meFixture(), trialUsedMe()), startTrial } });
    await findRegion('Testphase');

    fireEvent.click(button('Testphase starten'));

    expect(await screen.findByText('Testphase bereits genutzt')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Testphase starten' })).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Testphase konnte nicht gestartet werden');
  });
});

describe('checkout', () => {
  it('SUB-T5 confirms the product shown and hands it to the payment page', async () => {
    const startCheckout = vi.fn().mockResolvedValue(checkoutAnswer);
    const { navigate } = setup({ api: { startCheckout } });
    const offers = await findRegion('Angebote');

    fireEvent.click(buttons('Kaufen', offers)[1]);
    let dialog = screen.getByRole('dialog', { name: `${formatCount(2000, 'de-CH')} Token kaufen?` });
    expect(content(dialog)).toContain('CHF 28.00');
    fireEvent.click(button('Zurück', dialog));

    fireEvent.click(buttons('Abonnieren', region('Angebote'))[0]);
    dialog = screen.getByRole('dialog', { name: 'Monatsabo abonnieren?' });
    fireEvent.click(button('Weiter zur Zahlung', dialog));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith(PAY_URL));
    expect(startCheckout).toHaveBeenCalledTimes(1);
    expect(startCheckout).toHaveBeenCalledWith({ productId: 'personal-monthly', currency: 'chf', locale: 'de-CH' });
    expect(window.sessionStorage.getItem('ucm.billing.checkoutAttempt')).toBe('attempt-1');
    expect(button('Weiter zur Zahlung', dialog).disabled).toBe(true);
  });

  it.each([
    ['active', personalSubscriptionMe(), 'Aktiv'],
    ['cancel_scheduled', cancelScheduledMe(), 'Gekündigt'],
  ])('SUB-T5 blocks a second subscription while one is %s', async (status, answer, chip) => {
    setup({ me: answer });
    const offers = await findRegion('Angebote');
    const subscribe = buttons('Abonnieren', offers);
    expect(subscribe).toHaveLength(1);
    expect(subscribe[0].disabled).toBe(true);
    expect(within(offers).getByText(chip)).toBeTruthy();
    expect(buttons('Kaufen', offers).every((entry) => !entry.disabled)).toBe(true);
  });

  it.each([
    ['a failed request', () => Promise.reject(httpError(502, 'payments_unavailable'))],
    ['a missing link', () => Promise.resolve({ url: null })],
    ['a foreign link', () => Promise.resolve({ url: 'https://example.test/pay', attempt: { reference: 'attempt-0' } })],
  ])('SUB-T5 / SUB-V26 keeps the dialog after %s and retries', async (label, failure) => {
    const startCheckout = vi.fn().mockImplementationOnce(failure).mockResolvedValue(checkoutAnswer);
    const { navigate } = setup({ api: { startCheckout } });
    fireEvent.click(buttons('Abonnieren', await findRegion('Angebote'))[0]);
    const dialog = screen.getByRole('dialog');

    fireEvent.click(button('Weiter zur Zahlung', dialog));
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Zahlung nicht möglich. Bitte erneut versuchen.');
    expect(navigate).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('ucm.billing.checkoutAttempt')).toBeNull();

    fireEvent.click(button('Weiter zur Zahlung', dialog));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(PAY_URL));
  });

  it('SUB-T7 charges and shows the chosen currency everywhere', async () => {
    const startCheckout = vi.fn().mockResolvedValue(checkoutAnswer);
    const { navigate } = setup({ api: { startCheckout } });
    const offers = await findRegion('Angebote');
    const select = within(offers).getByRole('combobox', { name: 'Währung' });
    expect(Array.from(select.options, (option) => option.textContent)).toEqual(['CHF', 'USD', 'EUR']);

    fireEvent.change(select, { target: { value: 'eur' } });
    expect(content(offers)).toContain('EUR 39.00 / Monat');
    fireEvent.change(select, { target: { value: 'usd' } });
    expect(content(offers)).toContain('USD 11.00 / Monat');
    expect(content(offers)).toContain('USD 48.00 / Monat');
    expect(content(offers)).toContain('USD 10.00');
    expect(screen.getByText('Preise in USD inkl. MWST')).toBeTruthy();

    fireEvent.click(buttons('Abonnieren', offers)[0]);
    const dialog = screen.getByRole('dialog');
    expect(content(dialog)).toContain('USD 11.00 / Monat');
    expect(content(dialog)).toContain('Zahlung in USD');
    fireEvent.click(button('Weiter zur Zahlung', dialog));

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(startCheckout).toHaveBeenCalledWith({ productId: 'personal-monthly', currency: 'usd', locale: 'de-CH' });
  });

  it.each([
    ['SUB-V34', 0, 'personal_monthly', 'personal-monthly'],
    ['SUB-V35', 1, 'team_monthly', 'team-monthly'],
  ])('SUB-T11 / %s reports an existing subscription and shows it', async (row, index, kind, productId) => {
    const startCheckout = vi.fn().mockRejectedValue(httpError(409, 'already_subscribed'));
    const existing = meFixture({ purchases: [{ id: 12, kind, status: 'active', period_end: PERIOD_END, product_id: productId }] });
    const { navigate } = setup({ api: { getMe: me(meFixture(), existing), startCheckout }, onManageTeam: vi.fn() });
    fireEvent.click(buttons('Abonnieren', await findRegion('Angebote'))[index]);

    fireEvent.click(button('Weiter zur Zahlung'));

    const card = await findRegion('Abo');
    expect(screen.queryByRole('dialog')).toBeNull();
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Sie haben bereits ein Abo · es wurde nichts belastet');
    expect(precedes(alert, region('Guthaben'))).toBe(true);
    expect(within(card).getByText('Aktiv')).toBeTruthy();
    expect(within(card).getByText('Verlängert am')).toBeTruthy();
    expect(within(card).queryByRole('button', { name: 'Team verwalten' }) !== null).toBe(kind === 'team_monthly');
    expect(startCheckout).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('reports a team purchase by someone who joined a team in the meantime', async () => {
    const startCheckout = vi.fn().mockRejectedValue(httpError(409, 'already_in_team'));
    const { api } = setup({ api: { startCheckout } });
    fireEvent.click(buttons('Abonnieren', await findRegion('Angebote'))[1]);

    fireEvent.click(button('Weiter zur Zahlung'));

    expect((await screen.findByRole('alert')).textContent).toContain('Sie sind bereits in einem Team · es wurde nichts belastet');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(api.getMe).toHaveBeenCalledTimes(2));
  });
});

describe('groups and the Monatsdeckel', () => {
  it.each([
    ['privileged', privilegedMe(), 'Nutzung diesen Monat'],
    ['operator', operatorMe(), 'Nutzung diesen Monat'],
  ])('SUB-T6 shows a %s user the USD consumption only', async (group, answer, title) => {
    setup({ me: answer, invitations: [receivedInvitationFixture()] });
    await findRegion(title);
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Nutzung');
    expect(screen.getByRole('img', { name: /USD.+ von USD/ })).toBeTruthy();
    expect(screen.queryByText(/Token/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    ['Guthaben', 'Angebote', 'Testphase', 'Einladung'].forEach(noRegion);
  });

  it('SUB-T6 shows Nutzung and no offers in an app without offers', async () => {
    setup({ me: noOffersMe() });
    await findRegion('Nutzung');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Nutzung');
    expect(within(region('Angebote')).getByText('Keine Angebote verfügbar')).toBeTruthy();
    expect(screen.queryByText(/Token|Preise in/)).toBeNull();
    ['Guthaben', 'Testphase', 'Tokenpreise'].forEach(noRegion);
  });

  const reached = (group, paysWithTokens) => ({
    group, cap_usd: 10, used_usd: 10, remaining_usd: 0, pays_with_tokens: paysWithTokens,
  });

  it('SUB-T9 neither shows nor enforces a cap for a user who pays with tokens', async () => {
    setup({ me: meFixture({ usage_state: reached('user', true) }) });
    const offers = await findRegion('Angebote');
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText(/Monatsdeckel/)).toBeNull();
    expect(buttons('Abonnieren', offers).every((entry) => !entry.disabled)).toBe(true);
  });

  it.each([
    ['privileged', privilegedMe({ usage_state: reached('privileged', false) })],
    ['operator', operatorMe({ usage_state: reached('operator', false) })],
    ['user without offers', noOffersMe({ usage_state: reached('user', false) })],
  ])('SUB-T9 keeps the cap and its notice for a %s', async (group, answer) => {
    setup({ me: answer });
    expect((await screen.findByRole('alert')).textContent).toContain('Monatsdeckel erreicht · wieder verfügbar ab');
    expect(screen.getByRole('img', { name: /USD.+10\.00 von USD.+10\.00/ })).toBeTruthy();
  });
});

describe('expiry', () => {
  it('SUB-T10 lists the expiring tokens per date and never the lasting ones', async () => {
    const grants = [
      { remaining: 20, expires_at: TRIAL_END },
      { remaining: 150, expires_at: PERIOD_END },
      { remaining: 500, expires_at: null },
    ];
    setup({ me: meFixture({ balance: 670, tokens: { balance: 670, grants, pool: null } }) });
    const card = await findRegion('Guthaben');

    expect(within(card).getAllByText(/^davon/).map((line) => line.textContent)).toEqual([
      'davon 150 Token verfallen am 3. Januar 2099',
      'davon 20 Token verfallen am 5. Januar 2099',
    ]);
  });

  it('SUB-T10 shows no line without expiring tokens', async () => {
    setup({ me: memberMe() });
    const card = await findRegion('Guthaben');
    expect(within(card).getByText('40 Token')).toBeTruthy();
    expect(within(card).queryByText(/davon/)).toBeNull();
  });
});

describe('team and invitation in the page', () => {
  const ownTeam = memberTeamFixture({ name: 'Forschung Nord' });

  it('SUB-T8 blocks the team offer for a member until they left the team', async () => {
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: ownTeam, invitations: [] })
      .mockResolvedValue({ team: null, invitations: [] });
    setup({ me: memberMe(), api: { getTeam, leaveTeam: vi.fn().mockResolvedValue({}) } });
    await findRegion('Team');
    const offers = region('Angebote');
    const [personal, team] = buttons('Abonnieren', offers);
    expect(personal.disabled).toBe(false);
    expect(team.disabled).toBe(true);
    expect(content(offers)).toContain('Sie sind Mitglied des Teams Forschung Nord. Verlassen Sie es, um ein Team-Abo zu abonnieren.');
    expect(buttons('Kaufen', offers).every((entry) => !entry.disabled)).toBe(true);

    fireEvent.click(button('Team verlassen'));

    await waitFor(() => expect(buttons('Abonnieren', region('Angebote'))[1].disabled).toBe(false));
    noRegion('Team');
  });

  it('SUB-V19 shows only the load error and recovers with Erneut laden', async () => {
    const getMe = vi.fn().mockRejectedValueOnce(httpError(500, 'server_error')).mockResolvedValue(meFixture());
    setup({ api: { getMe } });
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Abo konnte nicht geladen werden');
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();

    fireEvent.click(button('Erneut laden'));

    expect(await findRegion('Guthaben')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows an error with a retry in place of the team parts when the team request fails', async () => {
    const getTeam = vi.fn()
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue({ team: ownTeam, invitations: [] });
    setup({ me: memberMe(), api: { getTeam } });
    await findRegion('Guthaben');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Team konnte nicht geladen werden');
    noRegion('Team');
    noRegion('Einladung');

    fireEvent.click(button('Erneut versuchen', alert));

    await findRegion('Team');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('warns with a retry when the reload after a successful write fails', async () => {
    const getMe = vi.fn()
      .mockResolvedValueOnce(cancelScheduledMe())
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue(personalSubscriptionMe());
    setup({ api: { getMe, resumePurchase: vi.fn().mockResolvedValue({}) } });

    fireEvent.click(button('Kündigung zurücknehmen', await findRegion('Abo')));
    const warning = (await screen.findByText('Abo konnte nicht geladen werden')).closest('[role="status"]');
    expect(precedes(warning, region('Guthaben'))).toBe(true);

    fireEvent.click(button('Erneut laden', warning));

    expect(await screen.findByText('Verlängert am')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Abo konnte nicht geladen werden')).toBeNull());
  });

  it('keeps the subscription card and the team entry point for a privileged user', async () => {
    const onManageTeam = vi.fn();
    const answer = privilegedMe({
      purchases: [{ id: 21, kind: 'team_monthly', status: 'active', period_end: PERIOD_END, product_id: 'team-monthly' }],
    });
    setup({ me: answer, onManageTeam });
    const card = await findRegion('Abo');

    expect(button('Abo kündigen', card)).toBeTruthy();
    fireEvent.click(button('Team verwalten', card));
    expect(onManageTeam).toHaveBeenCalled();
    fireEvent.click(button('Abo kündigen', card));
    expect(screen.getByRole('dialog', { name: 'Abo kündigen?' })).toBeTruthy();
    ['Guthaben', 'Angebote', 'Testphase'].forEach(noRegion);
  });

  it('SUB-V23 reports a failed leave above Guthaben and keeps the button', async () => {
    const leaveTeam = vi.fn().mockRejectedValueOnce(httpError(500, 'server_error')).mockResolvedValue({});
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: ownTeam, invitations: [] })
      .mockResolvedValue({ team: null, invitations: [] });
    setup({ me: memberMe(), api: { getTeam, leaveTeam } });
    await findRegion('Team');

    fireEvent.click(button('Team verlassen'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Team konnte nicht verlassen werden');
    expect(precedes(alert, region('Guthaben'))).toBe(true);

    fireEvent.click(button('Team verlassen', region('Team')));
    expect(await screen.findByText('Team Forschung Nord verlassen · Zahlung mit eigenen Tokens')).toBeTruthy();
    await waitFor(() => noRegion('Team'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('INV-V2 shows a withdrawn invitation as no longer valid and closes it', async () => {
    const acceptInvitation = vi.fn().mockRejectedValue(httpError(410, 'invitation_gone'));
    setup({ invitations: [receivedInvitationFixture()], api: { acceptInvitation } });

    fireEvent.click(await screen.findByRole('button', { name: 'Annehmen' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Einladung nicht mehr gültig');
    expect(screen.queryByRole('button', { name: 'Annehmen' })).toBeNull();
    fireEvent.click(button('Schliessen'));
    await waitFor(() => noRegion('Einladung'));
  });

  it('INV-V6 keeps the invitation open after already_in_team and still declines it', async () => {
    const invitation = receivedInvitationFixture();
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: null, invitations: [invitation] })
      .mockResolvedValueOnce({ team: ownTeam, invitations: [{ ...invitation, can_accept: false }] })
      .mockResolvedValue({ team: ownTeam, invitations: [] });
    const acceptInvitation = vi.fn().mockRejectedValue(httpError(409, 'already_in_team'));
    const declineInvitation = vi.fn().mockResolvedValue({});
    const onChanged = vi.fn();
    setup({ api: { getTeam, acceptInvitation, declineInvitation }, onChanged });

    fireEvent.click(await screen.findByRole('button', { name: 'Annehmen' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Annehmen nicht möglich: Sie sind bereits in einem Team');
    expect(precedes(alert, region('Einladung'))).toBe(true);
    await findRegion('Team');
    expect(button('Annehmen').disabled).toBe(true);

    await waitFor(() => expect(button('Ablehnen').disabled).toBe(false));
    fireEvent.click(button('Ablehnen'));
    await waitFor(() => noRegion('Einladung'));
    expect(declineInvitation).toHaveBeenCalledWith(41);
    expect(onChanged).toHaveBeenCalled();
  });
});
