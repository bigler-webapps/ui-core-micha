// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { InvitationSection } from '../src/billing/InvitationSection';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { formatCount } from '../src/billing/format';
import {
  PERIOD_END, PAST_PERIOD_END, TRIAL_END, asTeamSubscription, cancelScheduledMe, endedMe, failedRenewalMe, httpError, makeApi, meFixture, memberMe,
  memberTeamFixture, noOffersMe, operatorMe, personalSubscriptionMe, privilegedMe, receivedInvitationFixture, teamBodyFixture, trialActiveMe,
  trialUsedMe,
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

  const SOLO = 'Danach sind Ihre Projekte schreibgeschützt, bis Sie wieder ein Abo haben. Der Export bleibt möglich.';
  const KEPT = 'Gekaufte Token bleiben erhalten.';

  it.each([
    ['somebody who pays with tokens', personalSubscriptionMe(), true],
    ['a privileged user', privilegedMe({ purchases: personalSubscriptionMe().purchases }), false],
  ])('asks %s before cancelling and says what follows only where it is true', async (label, answer, said) => {
    setup({ me: answer });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));
    const text = content(screen.getByRole('dialog', { name: 'Abo kündigen?' }));

    expect(text.includes(SOLO)).toBe(said);
    expect(text.includes(KEPT)).toBe(said);
  });

  it.each([
    ['somebody who pays with tokens', cancelScheduledMe(), true],
    ['a privileged user', privilegedMe({ purchases: cancelScheduledMe().purchases }), false],
  ])('tells %s on the cancelled card what follows only where it is true', async (label, answer, said) => {
    setup({ me: answer });
    const card = await findRegion('Abo');

    expect(content(card).includes(SOLO)).toBe(said);
  });

  const PENDING = 'Das Abo ist gekündigt. Die Anzeige wird noch aktualisiert.';

  it('keeps the notice of a done cancellation when the reload fails, until fresh data arrive', async () => {
    const getMe = vi.fn()
      .mockResolvedValueOnce(personalSubscriptionMe())
      .mockRejectedValueOnce(httpError(500, 'server_error'))
      .mockResolvedValue(cancelScheduledMe());
    setup({ api: { getMe, cancelPurchase: vi.fn().mockResolvedValue({}) } });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));

    fireEvent.click(button('Abo kündigen', screen.getByRole('dialog')));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await act(async () => {});
    expect(screen.getByText(PENDING)).toBeTruthy();

    fireEvent.click(button('Erneut laden'));

    expect(await screen.findByText('Gekündigt per')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(PENDING)).toBeNull());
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

  const HOST_FAILURES = [
    ['throws', () => { throw new Error('host failed'); }],
    ['rejects', () => Promise.reject(new Error('host failed'))],
  ];

  // An unhandled rejection of the host would fail the whole run.
  it.each(HOST_FAILURES)('closes the dialog without a refusal when the host callback %s after a cancellation', async (how, fail) => {
    const cancelPurchase = vi.fn().mockResolvedValue({});
    const onChanged = vi.fn(fail);
    setup({ api: { getMe: me(personalSubscriptionMe(), cancelScheduledMe()), cancelPurchase }, onChanged });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));

    fireEvent.click(button('Abo kündigen', screen.getByRole('dialog')));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(document.activeElement.textContent).toBe('Monatsabo'));
  });

  it('gives up waiting for a reload that does not come and says that the cancellation is done', async () => {
    let arrive;
    const getMe = vi.fn()
      .mockResolvedValueOnce(personalSubscriptionMe())
      .mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    setup({ api: { getMe, cancelPurchase: vi.fn().mockResolvedValue({}) } });
    fireEvent.click(button('Abo kündigen', await findRegion('Abo')));
    const pending = 'Das Abo ist gekündigt. Die Anzeige wird noch aktualisiert.';

    vi.useFakeTimers();
    try {
      fireEvent.click(button('Abo kündigen', screen.getByRole('dialog')));
      await act(async () => { await vi.advanceTimersByTimeAsync(9000); });
      expect(screen.queryByText(pending)).toBeNull();
      await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
      expect(screen.getByText(pending)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // The late answer replaces the notice with the cancelled subscription.
    await act(async () => { arrive(cancelScheduledMe()); });
    expect(await screen.findByText('Gekündigt per')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(pending)).toBeNull());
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

  it.each([
    ['a period end ahead', PERIOD_END, 'Team Team Muster · bis 3. Januar 2099'],
    ['a period end that has passed', PAST_PERIOD_END, 'Team Team Muster'],
  ])('BILL26-07 names the end of an invitation only for %s', (label, periodEnd, line) => {
    render(<InvitationSection api={makeApi()} invitations={[receivedInvitationFixture({ period_end: periodEnd })]} />);

    expect(screen.getByText(line)).toBeTruthy();
    expect(document.body.textContent.includes('2026')).toBe(false);
  });

  // Against the section itself, whose host reload rejects. An unhandled rejection would fail the whole run.
  it.each([
    ['Annehmen', 'acceptInvitation'],
    ['Ablehnen', 'declineInvitation'],
  ])('reports %s as answered and shows a notice although the reload rejects', async (name, method) => {
    const onAnswered = vi.fn();
    render(
      <InvitationSection
        api={makeApi({ [method]: vi.fn().mockResolvedValue({}) })}
        invitations={[receivedInvitationFixture()]}
        onChanged={() => Promise.reject(new Error('reload failed'))}
        onAnswered={onAnswered}
      />,
    );
    fireEvent.click(button(name));

    const notice = await screen.findByText('Die Anzeige konnte nicht aktualisiert werden. Bitte laden Sie die Seite neu.');
    expect(notice.closest('[role="status"]')).toBeTruthy();
    await waitFor(() => expect(onAnswered).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button(name).disabled).toBe(false));
  });

  it.each([
    ['Annehmen', 'acceptInvitation', ...HOST_FAILURES[0]],
    ['Annehmen', 'acceptInvitation', ...HOST_FAILURES[1]],
    ['Ablehnen', 'declineInvitation', ...HOST_FAILURES[1]],
  ])('keeps the reload notice after %s of the last invitation (%s) when the host callback %s', async (name, method, how, fail) => {
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: null, invitations: [receivedInvitationFixture()] })
      .mockResolvedValue({ team: null, invitations: [] });
    const onChanged = vi.fn(fail);
    setup({ api: { getTeam, [method]: vi.fn().mockResolvedValue({}) }, onChanged });

    fireEvent.click(await screen.findByRole('button', { name }));

    await waitFor(() => noRegion('Einladung'));
    expect(screen.getByText('Die Anzeige konnte nicht aktualisiert werden. Bitte laden Sie die Seite neu.')).toBeTruthy();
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

describe('cancelling a failed renewal', () => {
  const ended = () => endedMe();
  const confirm = async (answerAfter) => {
    const cancelPurchase = vi.fn().mockResolvedValue({});
    setup({ api: { getMe: me(failedRenewalMe(), answerAfter), cancelPurchase } });
    const card = await findRegion('Abo');
    fireEvent.click(button('Abo kündigen', card));
    const dialog = screen.getByRole('dialog', { name: 'Abo kündigen?' });
    return { dialog, cancelPurchase };
  };

  it('BILL26-05 says before confirming that the subscription ends immediately, without a date', async () => {
    const { dialog, cancelPurchase } = await confirm(ended());

    expect(content(dialog)).toContain('Monatsabo · wird sofort beendet');
    expect(content(dialog)).toContain('Der Zugang kann damit enden. Ihre Projekte sind dann schreibgeschützt');
    expect(content(dialog)).not.toMatch(/Danach|läuft bis|2099|2026/);
    fireEvent.click(button('Abo kündigen', dialog));

    expect(await screen.findByText('Beendet')).toBeTruthy();
    expect(cancelPurchase).toHaveBeenCalledWith(11);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('BILL26-05 shows Gekündigt with its date when the payment arrived in the meantime', async () => {
    const { dialog } = await confirm(cancelScheduledMe());
    fireEvent.click(button('Abo kündigen', dialog));

    expect(await screen.findByText('Gekündigt per')).toBeTruthy();
    // The page behind the closing dialog is hidden from the accessibility tree until the dialog is gone.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const card = region('Abo');
    expect(within(card).getByText('Gekündigt')).toBeTruthy();
    expect(content(card)).toContain('Gekündigt per3. Januar 2099');
    expect(screen.queryByText('Zahlung fehlgeschlagen')).toBeNull();
  });

  it('BILL26-05 names the team consequence before confirming the end of a failed team renewal', async () => {
    setup({ me: asTeamSubscription(failedRenewalMe()), team: teamBodyFixture() });
    const card = await findRegion('Abo');
    fireEvent.click(button('Abo kündigen', card));
    const dialog = screen.getByRole('dialog', { name: 'Abo kündigen?' });

    expect(content(dialog)).toContain('wird sofort beendet');
    expect(content(dialog)).toContain('Der Zugang kann damit enden. Das Abo gibt dann weder Ihnen noch den anderen mit einem Platz Zugang.');
    expect(content(dialog)).not.toContain('Ihre Projekte sind dann schreibgeschützt');
    expect(content(dialog)).not.toMatch(/Danach|läuft bis|2099|2026/);
  });

  it('BILL26-07 names no date before confirming the cancellation of an active subscription whose period end has passed', async () => {
    const answer = personalSubscriptionMe();
    setup({ me: { ...answer, purchases: [{ ...answer.purchases[0], period_end: PAST_PERIOD_END }] } });
    const card = await findRegion('Abo');
    fireEvent.click(button('Abo kündigen', card));
    const dialog = screen.getByRole('dialog', { name: 'Abo kündigen?' });

    expect(content(dialog)).toContain('Monatsabo');
    expect(content(dialog)).not.toMatch(/läuft bis|2099|2026/);
  });

  it('BILL26-06 names no date at the plans while the subscription is open, and offers them after the end', async () => {
    const { dialog } = await confirm(ended());
    fireEvent.click(button('Zurück', dialog));
    const plans = region('Abo wählen');

    expect(content(plans)).toContain('Das Abo muss zuerst bezahlt oder gekündigt werden, bevor ein neues gewählt werden kann.');
    expect(content(plans)).not.toMatch(/ab \d|2099|2026/);
    expect(within(plans).queryByRole('button')).toBeNull();
    noRegion('Anderes Abo');
  });

  it('BILL26-06 lets the plans be chosen at once after the cancellation', async () => {
    const { dialog } = await confirm(ended());
    fireEvent.click(button('Abo kündigen', dialog));

    await screen.findByText('Beendet');
    // The page behind the closing dialog is hidden from the accessibility tree until the dialog is gone.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const choices = buttons('Abonnieren', region('Abo wählen'));
    expect(choices.length).toBeGreaterThan(0);
    expect(choices.every((entry) => !entry.disabled)).toBe(true);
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
    await findRegion('Abo wählen');

    fireEvent.click(buttons('Kaufen', region('Token kaufen'))[1]);
    let dialog = screen.getByRole('dialog', { name: `${formatCount(2000, 'de-CH')} Token kaufen?` });
    expect(content(dialog)).toContain('CHF 28.00');
    fireEvent.click(button('Zurück', dialog));

    fireEvent.click(buttons('Abonnieren', region('Abo wählen'))[0]);
    dialog = screen.getByRole('dialog', { name: 'Monatsabo abonnieren?' });
    fireEvent.click(button('Weiter zur Zahlung', dialog));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith(PAY_URL));
    expect(startCheckout).toHaveBeenCalledTimes(1);
    expect(startCheckout).toHaveBeenCalledWith({ productId: 'personal-monthly', currency: 'chf', locale: 'de-CH' });
    expect(window.sessionStorage.getItem('ucm.billing.checkoutAttempt')).toBe('attempt-1');
    expect(button('Weiter zur Zahlung', dialog).disabled).toBe(true);
  });

  it.each([
    ['active', personalSubscriptionMe(), 'Aktiv', 'Wählbar, wenn das laufende Abo beendet ist'],
    ['cancel_scheduled', cancelScheduledMe(), 'Gekündigt', 'Wählbar ab 3. Januar 2099'],
  ])('SUB-T5 blocks a second subscription while one is %s', async (status, answer, chip, reason) => {
    setup({ me: answer });
    const other = await findRegion('Anderes Abo');
    expect(within(other).queryByRole('button')).toBeNull();
    expect(within(other).getByText(reason)).toBeTruthy();
    noRegion('Abo wählen');
    expect(within(region('Abo')).getByText(chip)).toBeTruthy();
    expect(buttons('Kaufen', region('Token kaufen')).every((entry) => !entry.disabled)).toBe(true);
  });

  it.each([
    ['a failed request', () => Promise.reject(httpError(502, 'payments_unavailable'))],
    ['a missing link', () => Promise.resolve({ url: null })],
    ['a foreign link', () => Promise.resolve({ url: 'https://example.test/pay', attempt: { reference: 'attempt-0' } })],
  ])('SUB-T5 / SUB-V26 keeps the dialog after %s and retries', async (label, failure) => {
    const startCheckout = vi.fn().mockImplementationOnce(failure).mockResolvedValue(checkoutAnswer);
    const { navigate } = setup({ api: { startCheckout } });
    fireEvent.click(buttons('Abonnieren', await findRegion('Abo wählen'))[0]);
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
    const plans = await findRegion('Abo wählen');
    const select = screen.getByRole('combobox', { name: 'Währung' });
    expect(Array.from(select.options, (option) => option.textContent)).toEqual(['CHF', 'USD', 'EUR']);

    fireEvent.change(select, { target: { value: 'eur' } });
    expect(content(plans)).toContain('EUR 39.00 / Monat');
    fireEvent.change(select, { target: { value: 'usd' } });
    expect(content(plans)).toContain('USD 11.00 / Monat');
    expect(content(plans)).toContain('USD 48.00 / Monat');
    expect(content(region('Token kaufen'))).toContain('USD 10.00');
    expect(screen.getByText('Preise in USD inkl. MWST')).toBeTruthy();

    fireEvent.click(buttons('Abonnieren', plans)[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('USD 11.00')).toBeTruthy();
    expect(content(dialog).match(/USD/g)).toHaveLength(1);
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
    fireEvent.click(buttons('Abonnieren', await findRegion('Abo wählen'))[index]);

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
    fireEvent.click(buttons('Abonnieren', await findRegion('Abo wählen'))[1]);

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
    ['Guthaben', 'Abo wählen', 'Token kaufen', 'Testphase', 'Einladung'].forEach(noRegion);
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
    const offers = await findRegion('Abo wählen');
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
    const meter = screen.getByRole('img', { name: /USD.+10\.00 von USD.+10\.00/ });
    // The same figures stand next to the meter for the eye only, so that they are read out once.
    expect(meter.nextElementSibling.textContent).toBe(meter.getAttribute('aria-label'));
    expect(meter.nextElementSibling.getAttribute('aria-hidden')).toBe('true');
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
    const offers = region('Abo wählen');
    const [personal, team] = buttons('Abonnieren', offers);
    expect(personal.disabled).toBe(false);
    expect(team.disabled).toBe(true);
    expect(content(offers)).toContain('Sie sind Mitglied des Teams Forschung Nord. Verlassen Sie es, um ein Team-Abo zu abonnieren.');
    // The reason is linked to the button it explains.
    const hint = document.getElementById(team.getAttribute('aria-describedby'));
    expect(hint.textContent).toBe('Sie sind Mitglied des Teams Forschung Nord. Verlassen Sie es, um ein Team-Abo zu abonnieren.');
    expect(personal.getAttribute('aria-describedby')).toBeNull();
    expect(buttons('Kaufen', region('Token kaufen')).every((entry) => !entry.disabled)).toBe(true);

    fireEvent.click(button('Team verlassen'));

    await waitFor(() => expect(buttons('Abonnieren', region('Abo wählen'))[1].disabled).toBe(false));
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
    ['Guthaben', 'Abo wählen', 'Token kaufen', 'Testphase'].forEach(noRegion);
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
