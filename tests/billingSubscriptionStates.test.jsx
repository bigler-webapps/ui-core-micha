// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { monthResetDate } from '../src/billing/billingState';
import { formatCount, formatDate } from '../src/billing/format';
import {
  PERIOD_END, PAST_PERIOD_END, asTeamSubscription, cancelScheduledMe, endedMe, expectWarningTone, failedRenewalMe, makeApi, withoutRenewalKeys, meFixture, memberMe, memberTeamFixture, noOffersMe, operatorMe,
  personalSubscriptionMe, privilegedMe, receivedInvitationFixture, refundedMe, teamBodyFixture, trialActiveMe,
  purchaseFacts, trialUsedMe,
} from './billingTestKit';
import { describePurchaseForms } from './billingPurchaseFormCases';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function setup({ me = meFixture(), team = null, invitations = [], api: methods = {}, ...props } = {}) {
  const api = makeApi({
    getMe: vi.fn().mockResolvedValue(me),
    getTeam: vi.fn().mockResolvedValue({ team, invitations }),
    ...methods,
  });
  render(<SubscriptionPage api={api} navigate={vi.fn()} {...props} />);
  return { api };
}

const content = (element) => element.textContent.replace(/\s+/g, ' ');
const count = (value) => formatCount(value, 'de-CH');
const region = (name) => screen.getByRole('region', { name });
const findRegion = (name) => screen.findByRole('region', { name });
const noRegion = (name) => expect(screen.queryByRole('region', { name })).toBeNull();
// Offer buttons are named "<action>: <product>".
const buttons = (name, scope) => within(scope).getAllByRole('button', { name: new RegExp(`^${name}:`) });
const precedes = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

const teamPayerMe = () => meFixture({
  purchases: [{ id: 21, kind: 'team_monthly', status: 'active', period_end: PERIOD_END, product_id: 'team-monthly' }],
  trial: { state: 'used' },
});

describe('tokens and trial', () => {
  it('SUB-V1 shows a new user the empty balance, the trial and the offers', async () => {
    setup();
    const balance = await findRegion('Guthaben');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Abo und Token');
    expect(within(balance).getByText('0 Token')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText(/Tokens aufgebraucht/)).toBeNull();
    const trial = region('Testphase');
    expect(within(trial).getByText('30 Token · 14 Tage')).toBeTruthy();
    expect(within(trial).getByText('Gratis · keine Kreditkarte · einmal pro Konto')).toBeTruthy();
    expect(within(trial).getByRole('button', { name: 'Testphase starten' })).toBeTruthy();
    const plans = await findRegion('Abo wählen');
    expect(content(plans)).toContain('CHF 9.00 / Monat');
    expect(content(plans)).toContain('CHF 39.00 / Monat');
    expect(buttons('Abonnieren', plans)).toHaveLength(2);
    expect(buttons('Kaufen', region('Token kaufen'))).toHaveLength(2);
    noRegion('Abo');
  });

  it('SUB-V3 shows the running trial with its end and the remaining tokens', async () => {
    setup({ me: trialActiveMe() });
    const trial = await findRegion('Testphase');

    expect(within(trial).getByText('Aktiv')).toBeTruthy();
    expect(content(trial)).toContain('Aktiv bis5. Januar 2099');
    expect(content(trial)).toContain('Verbleibend18 Token');
    expect(within(trial).queryByRole('button')).toBeNull();
    expect(within(region('Guthaben')).getByText('davon 18 Token verfallen am 5. Januar 2099')).toBeTruthy();
  });

  it.each([
    ['has passed', PAST_PERIOD_END],
    ['is missing', null],
    ['is unusable', 'not a date'],
  ])('BILL26-07 names no end of the running trial whose end %s, and keeps Aktiv', async (label, endsAt) => {
    setup({ me: trialActiveMe({ trial: { state: 'active', ends_at: endsAt, tokens_remaining: 18 } }) });
    const trial = await findRegion('Testphase');

    expect(within(trial).getByText('Aktiv')).toBeTruthy();
    expect(within(trial).queryByText('Aktiv bis')).toBeNull();
    expect(content(trial)).not.toMatch(/2026|Aktiv bis/);
    expect(content(trial)).toContain('Verbleibend18 Token');
  });

  it('SUB-V4 shows a used trial without a start button', async () => {
    setup({ me: trialUsedMe() });
    const trial = await findRegion('Testphase');
    expect(within(trial).getByText('Testphase bereits genutzt')).toBeTruthy();
    expect(within(trial).queryByRole('button')).toBeNull();
    expect(buttons('Abonnieren', await findRegion('Abo wählen')).every((entry) => !entry.disabled)).toBe(true);
  });

  it('SUB-V11 announces used-up tokens with the next credit of an active subscription', async () => {
    setup({ me: personalSubscriptionMe({ balance: 0, tokens: { balance: 0, grants: [], pool: null } }) });
    const balance = await findRegion('Guthaben');
    expect(within(balance).getByText('Tokens aufgebraucht · nächste Gutschrift am 3. Januar 2099')).toBeTruthy();
  });

  it('SUB-V11 names no next credit once the subscription is cancelled', async () => {
    setup({ me: cancelScheduledMe({ balance: 0, tokens: { balance: 0, grants: [], pool: null } }) });
    const balance = await findRegion('Guthaben');
    expect(within(balance).getByText('Tokens aufgebraucht')).toBeTruthy();
    expect(within(balance).queryByText(/Gutschrift/)).toBeNull();
  });
});

describe('failed team load', () => {
  // Everything the page says about access once it knows about seats and memberships.
  // The one statement left is the note that tokens alone give no access, for who has neither subscription nor trial.
  const STATEMENTS = /Kein Abo|Ohne Abo|Das Guthaben ruht|Mit der Testphase erhalten|sobald die Testphase/;
  const NOTE = 'Token allein geben keinen Zugang. Dafür braucht es die Testphase, ein Abo oder einen Platz.';
  const own = { balance: 40, tokens: { balance: 40, grants: [{ remaining: 40, expires_at: null }] } };

  it.each([
    ['an ended subscription', endedMe(own), true],
    ['neither subscription nor trial', meFixture({ trial: null, ...own }), true],
    ['an unused trial', meFixture(), true],
    ['an unused trial and own tokens', meFixture(own), true],
    ['a running subscription', personalSubscriptionMe(), false],
  ])('says nothing more about the access than the note on tokens and offers no subscription with %s', async (label, answer, note) => {
    setup({ me: answer, api: { getTeam: vi.fn().mockRejectedValue({ response: { status: 500 } }) } });
    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain('Team konnte nicht geladen werden');
    expect(within(alert).getByRole('button', { name: 'Erneut versuchen' })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(STATEMENTS);
    expect(document.body.textContent.includes(NOTE)).toBe(note);
    noRegion('Abo wählen');
    noRegion('Anderes Abo');
    fireEvent.click(buttons('Kaufen', region('Token kaufen'))[0]);
    const dialog = screen.getByRole('dialog').textContent;
    if (note) expect(dialog).toContain(NOTE);
    else expect(dialog).not.toContain('keinen Zugang');
  });

  it('offers no way to a team it knows nothing about', async () => {
    const getTeam = vi.fn().mockRejectedValue({ response: { status: 500 } });
    setup({ me: teamPayerMe(), api: { getTeam }, onManageTeam: vi.fn() });

    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Team verwalten' })).toBeNull();
  });
});

describe('subscription card', () => {
  it('SUB-V5 / SUB-V12 shows the active subscription and no cap or trial', async () => {
    const usage = { group: 'user', cap_usd: 10, used_usd: 10, remaining_usd: 0, pays_with_tokens: true };
    setup({ me: personalSubscriptionMe({ usage_state: usage }) });
    const card = await findRegion('Abo');

    expect(within(card).getByRole('heading').textContent).toBe('Monatsabo');
    expect(within(card).getByText('Aktiv')).toBeTruthy();
    expect(content(card)).not.toContain('CHF');
    expect(content(card)).toContain('300 Token pro Monat');
    expect(content(card)).toContain('Verlängert am3. Januar 2099');
    expect(within(card).queryByText('Rückerstattung über Stripe/Link')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Abo kündigen' })).toBeTruthy();
    noRegion('Testphase');
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(within(region('Guthaben')).getByText('davon 300 Token verfallen am 3. Januar 2099')).toBeTruthy();
  });

  it('SUB-V8 shows the scheduled cancellation with the way back', async () => {
    setup({ me: cancelScheduledMe() });
    const card = await findRegion('Abo');
    expect(within(card).getByText('Gekündigt')).toBeTruthy();
    expect(content(card)).toContain('Gekündigt per3. Januar 2099');
    expect(within(card).getByRole('button', { name: 'Kündigung zurücknehmen' })).toBeTruthy();
    expect(within(card).queryByRole('button', { name: 'Abo kündigen' })).toBeNull();
  });

  it.each([
    ['SUB-V9', endedMe(), 'Beendet', 'Beendet am3. November 2026'],
    ['SUB-V10', refundedMe(), 'Erstattet', null],
  ])('%s shows a finished subscription without actions', async (row, answer, status, dateLine) => {
    setup({ me: answer });
    const card = await findRegion('Abo');

    expect(within(card).getByText(status)).toBeTruthy();
    if (dateLine) expect(content(card)).toContain(dateLine);
    else expect(content(card)).not.toMatch(/2026| am/);
    expect(within(card).queryByRole('button')).toBeNull();
    expect(buttons('Abonnieren', await findRegion('Abo wählen')).every((entry) => !entry.disabled)).toBe(true);
  });

  it('SUB-V13 shows the payer the members and the way to the team', async () => {
    const onManageTeam = vi.fn();
    setup({ me: teamPayerMe(), team: teamBodyFixture(), onManageTeam });
    const card = await findRegion('Abo');
    await waitFor(() => expect(content(card)).toContain('Mitglieder2 von 5'));

    expect(content(card)).not.toContain('CHF');
    expect(content(card)).toContain(`${count(2000)} Token pro Monat`);
    expect(within(card).getByRole('button', { name: 'Abo kündigen' })).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Team verwalten' }));
    expect(onManageTeam).toHaveBeenCalled();
    noRegion('Team');
  });
});

describe('failed renewal', () => {
  const NO_TOKENS = { balance: 0, tokens: { balance: 0, grants: [], pool: null } };
  const RESTS = 'Ohne Abo sind Ihre Projekte schreibgeschützt. Der Export bleibt möglich.';
  const teamFailed = (fields) => asTeamSubscription(failedRenewalMe(fields, NO_TOKENS));
  const OWN_40 = { balance: 40, tokens: { balance: 40, grants: [{ remaining: 40, expires_at: null }] } };
  // The same answer for a person with a subscription of their own and for the payer of a team subscription.
  const KINDS = [['personal', (answer) => answer, null], ['team payer', asTeamSubscription, teamBodyFixture()]];

  it.each([
    ['personal', failedRenewalMe({}, NO_TOKENS)],
    ['team', teamFailed()],
  ])('BILL26-01/-02/-03 shows the failed %s renewal with its access, the hint and no credit', async (kind, answer) => {
    setup({ me: answer });
    const card = await findRegion('Abo');

    expect(within(card).getByText('Zahlung fehlgeschlagen')).toBeTruthy();
    await expectWarningTone(within(card).getByText('Zahlung fehlgeschlagen'));
    expect(within(card).queryByText('Aktiv')).toBeNull();
    expect(content(card)).not.toContain('Verlängert am');
    expect(content(card)).toContain('Zugang bis3. Januar 2099');
    const link = within(card).getByRole('link', { name: 'Link' });
    expect(link.getAttribute('href')).toBe('https://link.com');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(within(card).getByRole('button', { name: 'Abo kündigen' })).toBeTruthy();
    const balance = region('Guthaben');
    expect(within(balance).getByText('Tokens aufgebraucht')).toBeTruthy();
    expect(content(balance)).not.toMatch(/Gutschrift|Neue \d/);
    expect(content(document.body)).not.toContain(RESTS);
  });

  it.each(KINDS)('BILL26-04 treats the %s subscription as giving no access once access_until has passed', async (kind, convert, team) => {
    setup({ me: convert(failedRenewalMe({ access_until: PAST_PERIOD_END }, OWN_40)), team });
    const card = await findRegion('Abo');

    expect(within(card).getByText('Zahlung fehlgeschlagen')).toBeTruthy();
    expect(content(card)).not.toContain('Zugang bis');
    expect(within(card).getByRole('link', { name: 'Link' })).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Abo kündigen' })).toBeTruthy();
    await waitFor(() => expect(content(document.body)).toContain(RESTS));
    expect(content(region('Guthaben'))).toContain('Das Guthaben ruht, bis Sie wieder ein Abo haben.');
  });

  it('BILL26-01 names no end of the access when access_until is missing, and still warns', async () => {
    setup({ me: failedRenewalMe({ access_until: null }) });
    const card = await findRegion('Abo');
    expect(within(card).getByText('Zahlung fehlgeschlagen')).toBeTruthy();
    expect(content(card)).not.toContain('Zugang bis');
  });

  it.each(KINDS)('BILL26-07 keeps Aktiv and announces no past date for a %s subscription without a failed renewal', async (kind, convert, team) => {
    setup({
      me: convert(personalSubscriptionMe({ ...NO_TOKENS, purchases: [{ id: 11, kind: 'personal_monthly', status: 'active', period_end: PAST_PERIOD_END, product_id: 'personal-monthly' }] })),
      team,
    });
    const card = await findRegion('Abo');
    if (team) await waitFor(() => expect(content(card)).toContain('Mitglieder2 von 5'));

    expect(within(card).getByText('Aktiv')).toBeTruthy();
    expect(content(card)).not.toMatch(/Verlängert am|2026/);
    expect(within(card).queryByRole('link')).toBeNull();
    // The shared balance of a payer is not used up.
    if (!team) expect(within(region('Guthaben')).getByText('Tokens aufgebraucht')).toBeTruthy();
    expect(content(region('Guthaben'))).not.toMatch(/Gutschrift|Neue \d/);
  });

  it.each([
    ...KINDS.flatMap(([kind, convert, team]) => [
      [`a ${kind} subscription with both values null`, convert(failedRenewalMe({ renewal_failed_at: null, access_until: null, period_end: PERIOD_END })), team],
      [`a ${kind} subscription with both keys absent`, convert(withoutRenewalKeys(failedRenewalMe({ period_end: PERIOD_END }))), team],
    ]),
  ])('BILL26-08 behaves as before for %s', async (label, answer, team) => {
    setup({ me: answer, team });
    const card = await findRegion('Abo');
    expect(within(card).getByText('Aktiv')).toBeTruthy();
    expect(within(card).queryByText('Zahlung fehlgeschlagen')).toBeNull();
    expect(content(card)).toContain('Verlängert am3. Januar 2099');
  });

  it('BILL26-03 announces no next credit and no new amount for remaining plan tokens of a failed renewal', async () => {
    const plan = { balance: 300, tokens: { balance: 300, grants: [{ remaining: 300, amount: 300, origin: 'plan', expires_at: PERIOD_END }] } };
    setup({ me: failedRenewalMe({}, plan) });
    const balance = await findRegion('Guthaben');

    expect(within(balance).getByText('Token aus dem Abo')).toBeTruthy();
    expect(within(balance).queryByText('Tokens aufgebraucht')).toBeNull();
    expect(content(balance)).not.toMatch(/Gutschrift|Neue \d/);
  });

  it.each([
    ['ahead', PERIOD_END, true],
    ['passed', PAST_PERIOD_END, false],
  ])('BILL26-07 tells the payer of a cancelled team subscription when the shared balance expires only if the end is %s', async (label, periodEnd, says) => {
    const answer = asTeamSubscription(cancelScheduledMe());
    answer.purchases = [{ ...answer.purchases[0], period_end: periodEnd }];
    setup({ me: answer, team: teamBodyFixture() });
    const card = await findRegion('Abo');
    await waitFor(() => expect(content(card)).toContain('Mitglieder2 von 5'));

    expect(content(region('Guthaben')).includes('Verfällt am')).toBe(says);
  });

  it('BILL26-07 names no past date as the start for the other subscription of a cancelled one', async () => {
    const answer = cancelScheduledMe();
    setup({ me: { ...answer, purchases: [{ ...answer.purchases[0], period_end: PAST_PERIOD_END }] } });
    const other = await findRegion('Anderes Abo');

    expect(content(other)).not.toMatch(/Wählbar ab|2026/);
    expect(content(other)).toContain('Wählbar, wenn das laufende Abo beendet ist');
  });

  it('BILL26-07 announces no past date for a cancelled subscription', async () => {
    const answer = cancelScheduledMe();
    setup({ me: { ...answer, purchases: [{ ...answer.purchases[0], period_end: PAST_PERIOD_END }] } });
    const card = await findRegion('Abo');
    expect(within(card).getByText('Gekündigt')).toBeTruthy();
    expect(content(card)).not.toMatch(/Gekündigt per|2026|Danach/);
  });
});

describe('billing details of the core', () => {
  const withPurchase = (answer, fields) => ({ ...answer, purchases: [{ ...answer.purchases[0], ...fields }] });

  it('shows the paid price per month, not the catalogue price', async () => {
    setup({ me: withPurchase(personalSubscriptionMe(), { currency: 'eur', amount_minor: 750 }) });
    const card = await findRegion('Abo');
    expect(content(card)).toContain('PreisEUR 7.50 / Monat');
  });

  it('dates a refunded subscription with the refund date', async () => {
    const fields = { currency: 'chf', amount_minor: 900, refunded_at: '2026-12-05T00:00:00Z' };
    setup({ me: withPurchase(refundedMe(), fields) });
    const card = await findRegion('Abo');
    expect(content(card)).toContain('Erstattet am5. Dezember 2026');
    expect(within(card).queryByRole('button')).toBeNull();
  });

  it.each([
    ['active', personalSubscriptionMe()],
    ['refunded', refundedMe()],
  ])('adds no line to an %s subscription without the fields', async (status, answer) => {
    setup({ me: answer });
    const card = await findRegion('Abo');
    expect(content(card)).not.toMatch(/Preis|Erstattet am|Invalid Date/);
  });

  it('prices a speech route for 30 minutes of audio', async () => {
    const price_card_audio = { speechmatics: { usd_per_audio_second: 0.0000667, tokens_per_audio_second: 60 / 1800 } };
    setup({ me: meFixture({ price_card_audio }), tokenPriceLabels: { speechmatics: 'Speechmatics' } });
    const prices = await findRegion('Tokenpreise');
    const row = within(prices).getByRole('rowheader', { name: 'Speechmatics' }).closest('tr');
    expect(within(row).getByRole('cell').textContent).toBe('60 Token');
  });

  const oneTeamProduct = meFixture();
  const noTeamProduct = meFixture({ catalogue: oneTeamProduct.catalogue.filter((row) => row.kind !== 'team_monthly') });
  const twoTeamProducts = meFixture({
    catalogue: [...oneTeamProduct.catalogue, { id: 'team-large', kind: 'team_monthly', name: 'Monatsabo Gross', prices: {} }],
  });

  it.each([
    ['no team product', noTeamProduct, PERIOD_END, 'Team Forschung Nord · bis 3. Januar 2099'],
    ['one team product', oneTeamProduct, PERIOD_END, 'Team Forschung Nord · Monatsabo Team bis 3. Januar 2099'],
    ['two team products', twoTeamProducts, PERIOD_END, 'Team Forschung Nord · bis 3. Januar 2099'],
    ['no period end', oneTeamProduct, undefined, 'Team Forschung Nord'],
  ])('shows the invitation line with %s', async (label, answer, periodEnd, line) => {
    setup({ me: answer, invitations: [receivedInvitationFixture({ team_name: 'Forschung Nord', period_end: periodEnd })] });
    const section = await findRegion('Einladung');
    expect(within(section).getByText(/^Team Forschung Nord/).textContent).toBe(line);
  });
});

describe('member', () => {
  it('SUB-V14 / SUB-V21 / SUB-V30 shows the membership, leaving it and the blocked team offer', async () => {
    setup({ me: memberMe(), team: memberTeamFixture({ name: 'Forschung Nord' }), projectLabel: () => 'Projekt Imara' });
    const section = await findRegion('Team');

    expect(within(section).getByText('Mitglied')).toBeTruthy();
    expect(within(section).getByText('Forschung Nord')).toBeTruthy();
    expect(within(section).getByText('Maria Muster')).toBeTruthy();
    expect(within(section).getByText(`${count(1450)} Token`)).toBeTruthy();
    expect(within(section).getByText('Projekt Imara')).toBeTruthy();
    expect(within(section).getByRole('button', { name: 'Team verlassen' })).toBeTruthy();
    expect(precedes(region('Guthaben'), section)).toBe(true);
    expect(buttons('Abonnieren', region('Abo wählen')).map((entry) => entry.disabled)).toEqual([false, true]);
    noRegion('Abo');
  });

  it('SUB-V22 confirms leaving above Guthaben', async () => {
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: memberTeamFixture({ name: 'Forschung Nord' }), invitations: [] })
      .mockResolvedValue({ team: null, invitations: [] });
    setup({ me: memberMe(), api: { getTeam, leaveTeam: vi.fn().mockResolvedValue({}) } });
    await findRegion('Team');

    fireEvent.click(screen.getByRole('button', { name: 'Team verlassen' }));

    const notice = await screen.findByText('Team Forschung Nord verlassen · Zahlung mit eigenen Tokens');
    expect(precedes(notice, region('Guthaben'))).toBe(true);
    await waitFor(() => noRegion('Team'));
  });
});

describe('usage', () => {
  it.each([
    ['SUB-V15', privilegedMe(), 'Nutzung diesen Monat', 'Privilegiert', /USD.4\.50 von USD.20\.00/],
    ['SUB-V17', operatorMe(), 'Nutzung diesen Monat', 'Operator', /USD.12\.25 von USD.50\.00/],
    ['SUB-V18', noOffersMe(), 'Nutzung', 'User', /USD.1\.25 von USD.5\.00/],
  ])('%s shows the consumption against the cap', async (row, answer, title, group, consumption) => {
    setup({ me: answer });
    const card = await findRegion(title);
    expect(within(card).getByText(group)).toBeTruthy();
    expect(within(card).getByRole('img', { name: consumption })).toBeTruthy();
    expect(within(card).queryByText('Neuer Monat ab') !== null).toBe(group !== 'User');
    expect(within(card).queryByRole('alert')).toBeNull();
  });

  it('SUB-V16 reports the reached cap with the date of the next month', async () => {
    const usage = { group: 'privileged', cap_usd: 50, used_usd: 50, remaining_usd: 0, pays_with_tokens: false };
    setup({ me: privilegedMe({ usage_state: usage }) });
    const card = await findRegion('Nutzung diesen Monat');
    const date = formatDate(monthResetDate().toISOString(), 'de-CH');
    expect(within(card).getByRole('alert').textContent).toBe(`Monatsdeckel erreicht · wieder verfügbar ab ${date}`);
  });
});

describe('prices and legal footer', () => {
  it('SUB-V20 lists the token prices and the legal lines', async () => {
    setup({
      tokenPriceLabels: { 'text-standard': 'Assistent' },
      legal: { seller: 'Beispiel AG, Basel', termsHref: '/agb', privacyHref: 'https://example.test/datenschutz' },
    });
    const prices = await findRegion('Tokenpreise');

    expect(within(prices).getByText('Assistent')).toBeTruthy();
    expect(within(prices).getByText('Text small')).toBeTruthy();
    expect(within(prices).queryByText('audio-transcribe')).toBeNull();
    const row = within(prices).getByRole('rowheader', { name: 'Assistent' }).closest('tr');
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['300 Token', `${count(1500)} Token`]);
    expect(screen.getByText('Preise in CHF inkl. MWST')).toBeTruthy();
    expect(screen.getByText('Verkäuferin: Beispiel AG, Basel')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'AGB' }).getAttribute('href')).toBe('/agb');
    expect(screen.getByRole('link', { name: 'Datenschutz' }).getAttribute('href')).toBe('https://example.test/datenschutz');
  });

  it('omits the price card without priced models and never links an unsafe address', async () => {
    setup({ me: meFixture({ price_card: {} }), legal: { termsHref: 'javascript:alert(1)' } });
    await findRegion('Abo wählen');
    noRegion('Tokenpreise');
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('purchase dialog', () => {
  const withTeamLimit = () => {
    const answer = meFixture();
    answer.catalogue = answer.catalogue.map((row) => (row.kind === 'team_monthly' ? { ...row, max_members: 5 } : row));
    return answer;
  };

  const NOTICE = 'jederzeit, auf das Ende des Abrechnungsmonats';

  it.each([
    ['SUB-V24', 'chf', 'Abonnieren', 0, 'Monatsabo abonnieren?', 'CHF 9.00', [['Token', '300 pro Monat'], ['Kündigung', NOTICE]]],
    ['SUB-V25', 'usd', 'Abonnieren', 1, 'Monatsabo Team abonnieren?', 'USD 48.00',
      [['Token', `${formatCount(2000, 'de-CH')} pro Monat`], ['Mitglieder', 'bis 5'], ['Kündigung', NOTICE]]],
    ['SUB-V27', 'chf', 'Kaufen', 0, '500 Token kaufen?', 'CHF 8.00', [['Token', '500'], ['Gutschrift auf', 'Eigene Token']]],
  ])('%s describes the product before paying', async (row, currency, action, index, title, price, expectedRows) => {
    setup({ me: withTeamLimit(), defaultCurrency: currency });
    fireEvent.click(buttons(action, await findRegion(action === 'Kaufen' ? 'Token kaufen' : 'Abo wählen'))[index]);

    const dialog = screen.getByRole('dialog', { name: title });
    expect(within(dialog).getByText(price)).toBeTruthy();
    expect(within(dialog).getByText('inkl. MWST')).toBeTruthy();
    expect(purchaseFacts(dialog)).toEqual(expectedRows);
    expect(content(dialog)).not.toContain('Zahlung in');
    // The currency stands once in the dialog, in the price.
    expect(content(dialog).match(/CHF|USD|EUR/g)).toHaveLength(1);
    expect(within(dialog).getByRole('button', { name: 'Zurück' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Weiter zur Zahlung' })).toBeTruthy();
  });

  const bySeat = () => vi.fn().mockResolvedValue({ projects_by_owner: true, team: null, invitations: [] });
  const SELLER = 'Beispiel AG, Basel';

  it('names the seats, the notice of the app and the seller, and shows the price per month', async () => {
    const notice = 'Kündbar bis 14 Tage vor Monatsende.';
    setup({ me: withTeamLimit(), legal: { seller: SELLER, notice }, api: { getTeam: bySeat() } });
    fireEvent.click(buttons('Abonnieren', await findRegion('Abo wählen'))[1]);

    const dialog = screen.getByRole('dialog', { name: 'Monatsabo Team abonnieren?' });
    expect(within(dialog).getByText('CHF 39.00')).toBeTruthy();
    expect(within(dialog).getByText('pro Monat')).toBeTruthy();
    expect(purchaseFacts(dialog)).toEqual([
      ['Token', `${count(2000)} pro Monat`], ['Plätze', '5, einer davon für Sie'], ['Kündigung', notice], ['Verkäuferin', SELLER],
    ]);
  });

  it('leaves out the row of the seller without one and puts the note on access after the rows', async () => {
    setup({ me: withTeamLimit(), api: { getTeam: bySeat() } });
    const packs = await findRegion('Token kaufen');
    await findRegion('Abo wählen');
    fireEvent.click(buttons('Kaufen', packs)[0]);

    const dialog = screen.getByRole('dialog', { name: '500 Token kaufen?' });
    expect(purchaseFacts(dialog).map(([label]) => label)).toEqual(['Token', 'Gutschrift auf']);
    const hint = within(dialog).getByText(/Token allein geben keinen Zugang/);
    expect(precedes(dialog.querySelector('dl'), hint)).toBe(true);
    expect(precedes(hint, within(dialog).getByText(/Sie bezahlen auf der Seite des Zahlungsanbieters/))).toBe(true);
    expect(precedes(hint, within(dialog).getByRole('button', { name: 'Zurück' }))).toBe(true);
  });
});

describePurchaseForms();

describe('invitation', () => {
  const invitation = (overrides) => receivedInvitationFixture({ team_name: 'Forschung Nord', ...overrides });
  const studyTeam = memberTeamFixture({ name: 'Studie Süd' });

  it('INV-V1 shows the invitation above Guthaben', async () => {
    setup({ invitations: [invitation()] });
    const section = await findRegion('Einladung');

    expect(within(section).getByText('Maria Muster')).toBeTruthy();
    expect(within(section).getByText('Team Forschung Nord')).toBeTruthy();
    expect(within(section).getByRole('button', { name: 'Annehmen' }).disabled).toBe(false);
    expect(within(section).getByRole('button', { name: 'Ablehnen' }).disabled).toBe(false);
    expect(precedes(section, region('Guthaben'))).toBe(true);
  });

  it.each([
    ['INV-V3', studyTeam, meFixture(), 'Sie sind bereits Mitglied des Teams Studie Süd. Verlassen Sie es, um die Einladung anzunehmen.'],
    ['INV-V4', teamBodyFixture({ name: 'Team Lea', members: [] }), teamPayerMe(),
      'Sie sind bereits Zahler des Teams Team Lea. Annehmen ist erst möglich, wenn Ihr Team-Abo beendet ist.'],
  ])('%s explains why the invitation cannot be accepted', async (row, team, answer, hint) => {
    setup({ me: answer, team, invitations: [invitation({ can_accept: false })] });
    const section = await findRegion('Einladung');

    expect(within(section).getByText(hint)).toBeTruthy();
    expect(within(section).getByRole('button', { name: 'Annehmen' }).disabled).toBe(true);
    expect(within(section).getByRole('button', { name: 'Ablehnen' }).disabled).toBe(false);
    if (team.role === 'payer') expect(within(region('Abo')).getByText('Aktiv')).toBeTruthy();
    else expect(within(region('Team')).getByRole('button', { name: 'Team verlassen' })).toBeTruthy();
  });

  it('INV-V5 enables Annehmen after leaving the own team and accepts', async () => {
    const getTeam = vi.fn()
      .mockResolvedValueOnce({ team: studyTeam, invitations: [invitation({ can_accept: false })] })
      .mockResolvedValueOnce({ team: null, invitations: [invitation()] })
      .mockResolvedValue({ team: memberTeamFixture({ name: 'Forschung Nord' }), invitations: [] });
    const acceptInvitation = vi.fn().mockResolvedValue({});
    const onChanged = vi.fn();
    setup({ api: { getTeam, leaveTeam: vi.fn().mockResolvedValue({}), acceptInvitation }, onChanged });
    await findRegion('Team');

    fireEvent.click(screen.getByRole('button', { name: 'Team verlassen' }));

    const notice = await screen.findByText('Team Studie Süd verlassen · Zahlung mit eigenen Tokens');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annehmen' }).disabled).toBe(false));
    expect(precedes(notice, region('Einladung'))).toBe(true);
    noRegion('Team');

    fireEvent.click(screen.getByRole('button', { name: 'Annehmen' }));

    await findRegion('Team');
    expect(acceptInvitation).toHaveBeenCalledWith(41);
    noRegion('Einladung');
    expect(onChanged).toHaveBeenCalledTimes(2);
  });
});
