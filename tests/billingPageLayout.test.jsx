// @vitest-environment jsdom
// UCM-BILL-21-T2: page order, buying tokens and the offers (BILL21-01, -05, -06) for every scene of the prototype,
// what is left (BILL21-07) and the transcription hours (BILL21-08).
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { TokenPricesSection } from '../src/billing/subscription/TokenPricesSection';
import { ATTEMPT_KEY } from '../src/billing/CheckoutStatus';
import { transcriptionHours } from '../src/billing/billingState';
import { formatCount } from '../src/billing/format';
import { SCENE_NAMES, SCENE_PAYMENT, SCENE_PRICE_LABELS, createSceneApi } from '../dev/billingScenes';
import { PERIOD_END, makeApi, meFixture, personalSubscriptionMe, purchaseFacts, trialActiveMe } from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);

beforeEach(() => {
  // Only the date is fixed, at the day the scenes are drawn for; timers stay real.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-23T12:00:00Z'));
});
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.useRealTimers();
});

const LEGAL = { seller: 'Beispiel AG, Basel', termsHref: '/agb', privacyHref: '/datenschutz' };
const content = (element) => element.textContent.replace(/\s+/g, ' ');
const count = (value) => formatCount(value, 'de-CH');
const region = (name) => screen.getByRole('region', { name });
const findRegion = (name) => screen.findByRole('region', { name });
const noRegion = (name) => expect(screen.queryByRole('region', { name })).toBeNull();
const precedes = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const bars = () => document.querySelectorAll('[role="progressbar"]').length;
const PANEL = 'Ihr Zugang und Ihr Guthaben';
// The cells of the row that starts with the given row header.
const rowCells = (table, name) => within(within(table).getByRole('rowheader', { name }).closest('tr'))
  .getAllByRole('cell').map((cell) => cell.textContent);

function openScene(name, props = {}) {
  if (name in SCENE_PAYMENT) window.sessionStorage.setItem(ATTEMPT_KEY, 'harness-scene');
  render(
    <SubscriptionPage api={createSceneApi(name)} navigate={vi.fn()} legal={LEGAL} tokenPriceLabels={SCENE_PRICE_LABELS} {...props} />,
  );
}

// What each scene shows once loaded: regions that are there, regions that are not, and texts of the page.
const SEATS = 'Personen im Abo';
const PLANS = 'Abo wählen';
const PACKS = 'Token kaufen';
const OTHER = 'Anderes Abo';
const SCENES = {
  abo: {
    present: [PANEL, SEATS, OTHER, PACKS],
    absent: [PLANS, 'Testphase', 'Team'],
    texts: ['3 von 5 Plätzen belegt, davon 1 offene Einladung', 'Verlängert am3. Januar 2027'],
  },
  abovoll: {
    present: [SEATS, OTHER, PACKS],
    absent: [PLANS],
    texts: ['Alle 5 Plätze belegt, davon 2 offene Einladungen'],
  },
  aboplatz: { present: [SEATS, PACKS], absent: [PLANS], texts: ['2 Plätze frei'] },
  aboeinzel: { present: [PANEL, OTHER, PACKS], absent: [SEATS, PLANS], texts: ['Wählbar, wenn das laufende Abo beendet ist'] },
  abokuendigen: { present: [SEATS, PACKS], absent: [PLANS], texts: [] },
  abozahlung: {
    present: [PANEL, PLANS, PACKS],
    absent: [SEATS, OTHER],
    texts: ['Zahlung fehlgeschlagen', 'Zugang bis2. Januar 2027', 'Das Abo muss zuerst bezahlt oder gekündigt werden'],
  },
  abozahlungende: {
    present: [PANEL, PLANS, PACKS],
    absent: [SEATS, OTHER],
    texts: ['Zahlung fehlgeschlagen', 'Das Guthaben ruht, bis Sie wieder ein Abo haben.'],
  },
  abozahlungkuendigen: { present: [PANEL, PLANS, PACKS], absent: [SEATS, OTHER], texts: ['Zahlung fehlgeschlagen'] },
  abogekuendigt: {
    present: [SEATS, OTHER, PACKS],
    absent: [PLANS],
    texts: [
      'Gekündigt per3. Januar 2027', 'Verfällt am 3. Januar 2027', 'Wählbar ab 3. Januar 2027',
      'Danach gibt dieses Abo weder Ihnen noch den anderen mit einem Platz Zugang.',
    ],
  },
  abobeendet: {
    present: [PANEL, PLANS, PACKS],
    absent: [SEATS, OTHER, 'Testphase'],
    texts: [
      'Beendet am3. Dezember 2026', 'Das Guthaben ruht, bis Sie wieder ein Abo haben.',
      'Token allein geben keinen Zugang. Sie brauchen zusätzlich ein Abo.',
    ],
  },
  abotestende: {
    present: [PANEL, 'Testphase', PLANS, PACKS],
    absent: [SEATS, OTHER],
    texts: [
      'Beendet am 20. Dezember 2026', 'Das Guthaben ruht, bis Sie ein Abo haben.',
      'Token allein geben keinen Zugang. Sie brauchen zusätzlich ein Abo.',
    ],
  },
  abomitglied: {
    present: [PANEL, 'Platz', 'Eigenes Abo', PACKS],
    absent: [SEATS, PLANS, OTHER, 'Testphase', 'Team'],
    texts: ['Platz im Abo von Jonas Muster', 'Zählt in den Projekten von Jonas Muster.'],
  },
  aboneu: {
    present: [PANEL, 'Testphase', PLANS, PACKS],
    absent: [SEATS, OTHER],
    texts: [
      'Mit der Testphase erhalten Sie 30 Token.',
      'Token allein geben keinen Zugang. Sie brauchen zusätzlich die Testphase oder ein Abo.',
    ],
  },
  abotest: {
    present: [PANEL, 'Testphase', PLANS, PACKS],
    absent: [SEATS, OTHER],
    texts: ['Aktiv bis6. Januar 2027', 'Verfallen am 6. Januar 2027'],
  },
  abowahl: { present: ['Testphase', PLANS, PACKS], absent: [SEATS], texts: [] },
  kaufen: { present: [SEATS, PACKS], absent: [PLANS], texts: [] },
  kaufenteam: { present: ['Testphase', PLANS, PACKS], absent: [SEATS], texts: [] },
  kauffehler: { present: ['Testphase', PLANS, PACKS], absent: [SEATS], texts: [] },
  zahlung: { present: [SEATS, PACKS], absent: [PLANS], texts: ['Die Zahlung wird bestätigt.'] },
  zahlungfehler: { present: [SEATS, PACKS], absent: [PLANS], texts: ['Die Zahlung ist fehlgeschlagen.'] },
  nutzung: { present: ['Nutzung diesen Monat'], absent: [PANEL, SEATS, PLANS, PACKS, 'Tokenpreise'], texts: [] },
};

const PACK_PRICES = { chf: ['CHF 8.00', 'CHF 32.00'], usd: ['USD 9.00', 'USD 35.00'], eur: ['EUR 8.00', 'EUR 32.00'] };
const CASES = SCENE_NAMES.flatMap((name) => Object.keys(PACK_PRICES).map((currency) => [name, currency]));

describe('scenes of the prototype', () => {
  it('has an expectation for every scene of the preview page', () => {
    expect(Object.keys(SCENES).sort()).toEqual([...SCENE_NAMES].sort());
  });

  it.each(CASES)('%s in %s', async (name, currency) => {
    openScene(name, { defaultCurrency: currency });
    const expected = SCENES[name];
    for (const title of expected.present) await findRegion(title);
    for (const text of expected.texts) await waitFor(() => expect(content(document.body)).toContain(text));
    expected.absent.forEach(noRegion);

    const selects = screen.queryAllByRole('combobox', { name: 'Währung' });
    if (name === 'nutzung') {
      expect(selects).toHaveLength(0);
      return;
    }
    // The currency stands once, in the head of the page.
    expect(selects).toHaveLength(1);
    for (const price of PACK_PRICES[currency]) expect(content(region(PACKS))).toContain(price);
  });
});

describe('page order', () => {
  const inOrder = (names) => {
    const sections = [screen.getByRole('heading', { level: 1 }), ...names.map(region)];
    sections.slice(1).forEach((section, index) => expect(precedes(sections[index], section), names[index]).toBe(true));
  };

  it('puts the panel first, then the persons, tokens, the other subscription, prices and good to know', async () => {
    openScene('abo');
    await findRegion(SEATS);
    inOrder([PANEL, SEATS, PACKS, OTHER, 'Tokenpreise', 'Gut zu wissen']);
    // Access and balance stand in the one panel.
    expect(region(PANEL).contains(region('Abo'))).toBe(true);
    expect(region(PANEL).contains(region('Guthaben'))).toBe(true);
  });

  it('puts the subscriptions to choose before buying tokens', async () => {
    openScene('aboneu');
    await findRegion(PLANS);
    inOrder([PANEL, PLANS, PACKS, 'Tokenpreise', 'Gut zu wissen']);
  });

  it('leads back where the app says, and has no such link without it', async () => {
    const onClick = vi.fn();
    openScene('abo', { back: { href: '/konto', onClick } });
    await findRegion(PANEL);
    const link = screen.getByRole('link', { name: 'Zurück' });
    expect(link.getAttribute('href')).toBe('/konto');
    // False: the browser's own navigation was prevented in favour of the app's.
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);

    cleanup();
    openScene('abo');
    await findRegion(PANEL);
    expect(screen.queryByRole('link', { name: 'Zurück' })).toBeNull();
  });

  it('opens the persons of the own projects in the scene with the seat panel', async () => {
    openScene('aboplatz');
    fireEvent.click(within(await findRegion(SEATS)).getByRole('button', { name: 'Platz vergeben' }));
    const panel = await screen.findByRole('dialog', { name: 'Platz vergeben' });
    expect(await within(panel).findByRole('button', { name: 'Platz an Mia Muster vergeben' })).toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Platz an levin.vorlage@example.org vergeben' })).toBeTruthy();
  });

  it('names what ends with the subscription before cancelling', async () => {
    openScene('abokuendigen');
    await findRegion(SEATS);
    fireEvent.click(within(region('Abo')).getByRole('button', { name: 'Abo kündigen' }));
    const dialog = screen.getByRole('dialog', { name: 'Abo kündigen?' });
    expect(content(dialog)).toContain('Danach gibt dieses Abo weder Ihnen noch den anderen mit einem Platz Zugang.');
  });
});

describe('offers and buying', () => {
  it('shows the two offers with price, tokens, persons and hours, and the facts before paying', async () => {
    openScene('aboneu');
    const plans = await findRegion(PLANS);

    expect(within(plans).getAllByRole('heading', { level: 3 }).map((entry) => entry.textContent)).toEqual(['Allein', 'Mit anderen']);
    for (const text of [
      'CHF 9.00 / Monat', '300 Token pro Monat', 'Mindestens 1.5 Stunden Transkription', 'Für Sie allein',
      'CHF 39.00 / Monat', `${count(1500)} Token pro Monat für alle zusammen`, 'Mindestens 8 Stunden Transkription', 'Bis 5 Personen',
    ]) expect(content(plans)).toContain(text);
    expect(content(region(PACKS))).toContain('Mindestens 2.5 Stunden Transkription');
    expect(content(region(PACKS))).toContain('Mindestens 13.5 Stunden Transkription');

    fireEvent.click(within(plans).getByRole('button', { name: 'Abonnieren: Monatsabo Team' }));
    const dialog = screen.getByRole('dialog', { name: 'Monatsabo Team abonnieren?' });
    expect(within(dialog).getByText('CHF 39.00')).toBeTruthy();
    expect(within(dialog).getByText('pro Monat')).toBeTruthy();
    expect(within(dialog).getByText('inkl. MWST')).toBeTruthy();
    expect(purchaseFacts(dialog)).toEqual([
      ['Token', `${count(1500)} pro Monat`], ['Plätze', '5, einer davon für Sie'],
      ['Kündigung', 'jederzeit, auf das Ende des Abrechnungsmonats'], ['Verkäuferin', 'Beispiel AG, Basel'],
    ]);
  });

  // The awaited region stands only once the team answer, which decides about the access, has arrived.
  it.each([
    ['aboneu', PLANS, 'Sie brauchen zusätzlich die Testphase oder ein Abo.'],
    ['abobeendet', PLANS, 'Sie brauchen zusätzlich ein Abo.'],
    ['abotest', PLANS, null],
    ['abomitglied', 'Platz', null],
    ['abo', SEATS, null],
  ])('sells tokens in %s and says before paying whether they give access', async (name, loaded, hint) => {
    openScene(name);
    await findRegion(loaded);
    fireEvent.click(within(region(PACKS)).getByRole('button', { name: 'Kaufen: 500 Token' }));
    const dialog = screen.getByRole('dialog', { name: '500 Token kaufen?' });

    expect(within(dialog).getByText('CHF 8.00')).toBeTruthy();
    expect(purchaseFacts(dialog)).toEqual([['Token', '500'], ['Gutschrift auf', 'Eigene Token'], ['Verkäuferin', 'Beispiel AG, Basel']]);
    if (hint) expect(content(dialog)).toContain(hint);
    else expect(content(dialog)).not.toContain('keinen Zugang');
  });

  it('keeps the legal lines and the seller in "Gut zu wissen" and prices models and transcription providers', async () => {
    openScene('abo');
    await findRegion(SEATS);
    const info = region('Gut zu wissen');

    expect(within(info).getByText('Verkäuferin: Beispiel AG, Basel')).toBeTruthy();
    expect(within(info).getByRole('link', { name: 'AGB' }).getAttribute('href')).toBe('/agb');
    expect(within(info).getByRole('link', { name: 'Datenschutz' }).getAttribute('href')).toBe('/datenschutz');
    const prices = region('Tokenpreise');
    expect(within(prices).getAllByRole('rowheader').map((cell) => cell.textContent))
      .toEqual(['Standardmodell', 'Spitzenmodell', 'ElevenLabs', 'Speechmatics']);
    expect(rowCells(prices, 'Standardmodell')).toEqual(['200 Token', '800 Token']);
    expect(rowCells(prices, 'Spitzenmodell')).toEqual(['500 Token', `${count(2000)} Token`]);
    expect(rowCells(prices, 'ElevenLabs')).toEqual(['90 Token']);
    expect(rowCells(prices, 'Speechmatics')).toEqual(['60 Token']);
  });
});

describe('statements about access and notice', () => {
  const READ_ONLY = 'Ohne Abo sind Ihre Projekte schreibgeschützt. Der Export bleibt möglich.';

  it('says after an ended subscription that the projects are read-only', async () => {
    openScene('abobeendet');
    expect(await screen.findByText(READ_ONLY)).toBeTruthy();
  });

  it.each([
    ['abo', SEATS],
    ['abomitglied', 'Platz'],
    ['abotest', PLANS],
  ])('says nothing of read-only projects in %s, where somebody has access', async (name, loaded) => {
    openScene(name);
    await findRegion(loaded);
    expect(screen.queryByText(READ_ONLY)).toBeNull();
  });

  it('puts the notice period of the app into "Gut zu wissen" and the purchase instead of the kit sentence', async () => {
    const notice = 'Kündbar bis 14 Tage vor Monatsende.';
    openScene('aboneu', { legal: { ...LEGAL, notice } });
    const plans = await findRegion(PLANS);
    const info = content(region('Gut zu wissen'));
    expect(info).toContain(notice);
    expect(info).not.toContain('Sie können jederzeit kündigen.');

    fireEvent.click(within(plans).getByRole('button', { name: 'Abonnieren: Monatsabo Team' }));

    const dialog = screen.getByRole('dialog');
    expect(purchaseFacts(dialog).find(([label]) => label === 'Kündigung')).toEqual(['Kündigung', notice]);
    expect(content(dialog)).not.toContain('jederzeit');
  });
});

describe('what is left', () => {
  const PLAN_ROWS = () => meFixture().catalogue.map((row) => (row.kind === 'team_monthly' ? { ...row, max_members: 5 } : row));
  const personalPurchase = { id: 11, kind: 'personal_monthly', status: 'active', period_end: PERIOD_END, product_id: 'personal-monthly' };
  const teamPurchase = (productId) => ({ id: 21, kind: 'team_monthly', status: 'active', period_end: PERIOD_END, product_id: productId });
  const tokenGrant = (origin, amount, remaining, expiresAt) => ({ source: 'package', origin, amount, remaining, expires_at: expiresAt });
  const account = (purchases, grants) => {
    const balance = grants.reduce((total, entry) => total + entry.remaining, 0);
    return meFixture({ purchases, trial: { state: 'used' }, catalogue: PLAN_ROWS(), balance, tokens: { balance, grants } });
  };
  const payer = (pool) => ({
    role: 'payer', name: 'Gemeinsam', payer_name: 'Maria Muster', pool_balance: pool, max_members: 5,
    members: [], invitations: [], projects: [],
  });

  async function show(me, team = null, loaded = team ? SEATS : 'Anderes Abo') {
    const api = makeApi({
      getMe: vi.fn().mockResolvedValue(me),
      getTeam: vi.fn().mockResolvedValue({ projects_by_owner: true, team, invitations: [] }),
    });
    render(<SubscriptionPage api={api} navigate={vi.fn()} />);
    const balance = await findRegion('Guthaben');
    // The team answer has arrived once the offers are decided.
    await findRegion(loaded);
    return balance;
  }

  it('shows own monthly tokens and trial tokens with a bar against the granted amount', async () => {
    const monthly = await show(account([personalPurchase], [tokenGrant('plan', 300, 190, PERIOD_END)]));
    expect(within(monthly).getByText('190 Token')).toBeTruthy();
    expect(content(monthly)).toContain('von 300 übrig');
    expect(bars()).toBe(1);

    cleanup();
    const grants = [tokenGrant('trial', 30, 12, PERIOD_END)];
    const me = meFixture({
      trial: { state: 'active', ends_at: PERIOD_END, tokens_remaining: 12 }, balance: 12, tokens: { balance: 12, grants },
    });
    const trial = await show(me, null, PLANS);
    expect(within(trial).getByText('12 Token')).toBeTruthy();
    expect(content(trial)).toContain('von 30 übrig');
    expect(bars()).toBe(1);
  });

  const monthlyGrant = tokenGrant('plan', 300, 190, PERIOD_END);
  it.each([
    ['beside other tokens', [monthlyGrant, tokenGrant('package', 500, 60, null)], 275, '85 Token'],
    ['without other tokens', [monthlyGrant], 210, '20 Token'],
  ])('counts what the balance holds above the grants as tokens without an end, %s', async (label, grants, balance, rest) => {
    const card = await show({ ...account([personalPurchase], grants), balance, tokens: { balance, grants } });

    expect(within(card).getByText('190 Token')).toBeTruthy();
    expect(within(card).getByText('Eigene Token')).toBeTruthy();
    expect(within(card).getByText(rest)).toBeTruthy();
    expect(within(card).getByText('Verfallen nicht.')).toBeTruthy();
    expect(within(card).queryByText('Gekaufte Token')).toBeNull();
  });

  it('does not split the balance of a core whose grants have no origin', async () => {
    const grant = { source: 'subscription', amount: 300, remaining: 190, expires_at: PERIOD_END };
    const card = await show(account([personalPurchase], [grant]));

    expect(within(card).getByText('190 Token')).toBeTruthy();
    expect(within(card).queryByText('Token aus dem Abo')).toBeNull();
    expect(within(card).queryByText('Token der Testphase')).toBeNull();
    expect(bars()).toBe(0);
  });

  it('names the next credit of the shared balance and of the own monthly tokens', async () => {
    const shared = await show(account([teamPurchase('team-monthly')], []), payer(1500));
    expect(within(shared).getByText(`Neue ${count(2000)} Token am 3. Januar 2099`)).toBeTruthy();
    // Nothing of the own tokens is left, but the shared balance is filled.
    expect(within(shared).queryByText(/Tokens aufgebraucht/)).toBeNull();

    cleanup();
    const own = await show(account([personalPurchase], [monthlyGrant]));
    expect(within(own).getByText('Neue 300 Token am 3. Januar 2099')).toBeTruthy();
  });

  it('gives the holder of a seat the whole of the shared balance from the effective plan', async () => {
    const me = { ...account([], []), effective: { plan: 'team-monthly' } };
    const team = { role: 'member', name: 'Gemeinsam', payer_name: 'Jonas Muster', pool_balance: 1140, projects: [] };
    const card = await show(me, team, 'Platz');

    expect(within(card).getByText(`${count(1140)} Token`)).toBeTruthy();
    expect(content(card)).toContain(`von ${count(2000)} übrig`);
    expect(bars()).toBe(1);
  });

  it('says that own tokens wait for the trial or a subscription while the trial is still there', async () => {
    const grants = [tokenGrant('package', 500, 60, null)];
    const card = await show(meFixture({ balance: 60, tokens: { balance: 60, grants } }), null, PLANS);

    expect(within(card).getByText('Sie können sie nutzen, sobald die Testphase oder ein Abo läuft.')).toBeTruthy();
    expect(content(card)).not.toContain('Mit der Testphase erhalten');
  });

  it('shows used-up monthly tokens as 0 although the grant is no longer listed', async () => {
    const balance = await show(account([personalPurchase], [tokenGrant('package', 500, 60, null)]));

    expect(within(balance).getByText('Token aus dem Abo')).toBeTruthy();
    expect(within(balance).getByText('0 Token')).toBeTruthy();
    expect(within(balance).getByText('60 Token')).toBeTruthy();
    expect(bars()).toBe(0);
  });

  it('measures the shared balance against the plan of the catalogue', async () => {
    const balance = await show(account([teamPurchase('team-monthly')], []), payer(1500));

    expect(content(balance)).toContain(`von ${count(2000)} übrig`);
    expect(bars()).toBe(1);
  });

  it.each([
    ['the plan is missing in the catalogue', 'team-retired', 1500],
    ['the balance is above the whole', 'team-monthly', 2100],
  ])('leaves bar and whole out when %s', async (label, productId, pool) => {
    const balance = await show(account([teamPurchase(productId)], []), payer(pool));

    expect(within(balance).getByText(`${count(pool)} Token`)).toBeTruthy();
    expect(content(balance)).not.toContain(`von ${count(2000)}`);
    expect(bars()).toBe(0);
  });

  it('names the date of the own tokens that end and says only of the rest that it does not expire', async () => {
    const grants = [tokenGrant('credit', 100, 40, PERIOD_END), tokenGrant('credit', 100, 20, null)];
    const balance = await show(account([personalPurchase], grants));

    expect(within(balance).getByText('60 Token')).toBeTruthy();
    expect(within(balance).getByText('davon 40 Token verfallen am 3. Januar 2099')).toBeTruthy();
    expect(within(balance).getByText('Der Rest verfällt nicht.')).toBeTruthy();
    expect(within(balance).queryByText('Verfallen nicht.')).toBeNull();
  });

  it('says that own tokens without an end do not expire, and names the date of those with one', async () => {
    const lasting = await show(account([personalPurchase], [tokenGrant('package', 500, 60, null)]));
    expect(within(lasting).getByText('Verfallen nicht.')).toBeTruthy();

    cleanup();
    const ending = await show(account([personalPurchase], [tokenGrant('package', 500, 60, PERIOD_END)]));
    expect(within(ending).getByText('Verfallen am 3. Januar 2099')).toBeTruthy();
    expect(within(ending).queryByText('Verfallen nicht.')).toBeNull();
  });
});

describe('transcription hours', () => {
  const rates = (...perMinute) => ({
    price_card_audio: Object.fromEntries(perMinute.map((rate, index) => [`provider-${index}`, { tokens_per_audio_second: rate / 60 }])),
  });

  it.each([
    ['the highest price of several providers', rates(2, 3), 300, 1.5],
    ['exactly one hour', rates(3), 180, 1],
    ['just under one hour', rates(3), 179, 0.5],
    ['below half an hour', rates(3), 89, null],
    ['no transcription price', {}, 300, null],
    ['only an empty price', { price_card_audio: { provider: null } }, 300, null],
  ])('uses %s', (label, me, tokens, hours) => {
    expect(transcriptionHours(me, tokens)).toBe(hours);
  });

  async function showOffers(priceCardAudio) {
    const api = makeApi({
      getMe: vi.fn().mockResolvedValue(meFixture({ price_card_audio: priceCardAudio })),
      getTeam: vi.fn().mockResolvedValue({ team: null, invitations: [] }),
    });
    render(<SubscriptionPage api={api} navigate={vi.fn()} />);
    return findRegion(PLANS);
  }

  it('leaves the line out without a transcription price', async () => {
    await showOffers(undefined);
    expect(screen.queryByText(/Transkription/)).toBeNull();
  });

  it('leaves the line out only where an offer is below half an hour', async () => {
    const plans = await showOffers({ provider: { tokens_per_audio_second: 1 } });

    // 300 tokens are five minutes; 2000 are a good half hour.
    expect(within(plans).getAllByText(/Stunden? Transkription/).map((line) => line.textContent))
      .toEqual(['Mindestens 0.5 Stunden Transkription']);
  });
});

describe('note before buying tokens while the seat data are missing', () => {
  const NEED_ANY = 'Token allein geben keinen Zugang. Dafür braucht es die Testphase, ein Abo oder einen Platz.';
  const NEED_TRIAL = 'Token allein geben keinen Zugang. Sie brauchen zusätzlich die Testphase oder ein Abo.';
  const never = () => vi.fn(() => new Promise(() => {}));
  const failing = () => vi.fn().mockRejectedValue({ response: { status: 500 } });

  function show(me, getTeam) {
    render(<SubscriptionPage api={makeApi({ getMe: vi.fn().mockResolvedValue(me), getTeam })} navigate={vi.fn()} />);
  }

  it.each([
    ['while the data load', never, false],
    ['after they failed to load', failing, true],
  ])('says %s on the page and in the purchase that tokens give no access, and lets the person buy', async (label, getTeam, settles) => {
    show(meFixture(), getTeam());
    const packs = await findRegion(PACKS);
    if (settles) await screen.findByRole('alert');
    expect(within(packs).getByText(NEED_ANY)).toBeTruthy();

    fireEvent.click(within(packs).getByRole('button', { name: 'Kaufen: 500 Token' }));
    const dialog = screen.getByRole('dialog', { name: '500 Token kaufen?' });
    expect(content(dialog)).toContain(NEED_ANY);
    expect(within(dialog).getByRole('button', { name: 'Weiter zur Zahlung' }).disabled).toBe(false);
  });

  it('applies the present texts once the data are there', async () => {
    show(meFixture(), vi.fn().mockResolvedValue({ team: null, invitations: [] }));
    await findRegion(PLANS);
    // An open dialog hides the page from the accessibility tree, so the page is read before it opens.
    const packs = region(PACKS);
    await waitFor(() => expect(content(region(PACKS))).toContain(NEED_TRIAL));
    expect(content(packs)).toContain(NEED_TRIAL);
    expect(content(packs)).not.toContain(NEED_ANY);

    fireEvent.click(within(packs).getByRole('button', { name: 'Kaufen: 500 Token' }));
    expect(content(screen.getByRole('dialog'))).toContain(NEED_TRIAL);
    expect(content(screen.getByRole('dialog'))).not.toContain(NEED_ANY);
  });

  it.each([
    ['a running subscription', personalSubscriptionMe],
    ['a running trial', trialActiveMe],
  ])('never shows it with %s', async (label, makeMe) => {
    show(makeMe(), never());
    const packs = await findRegion(PACKS);
    expect(content(packs)).not.toContain('keinen Zugang');

    fireEvent.click(within(packs).getByRole('button', { name: 'Kaufen: 500 Token' }));
    expect(content(screen.getByRole('dialog'))).not.toContain('keinen Zugang');
  });
});

describe('legal links', () => {
  // The page is read first: an open dialog hides it from the accessibility tree.
  const openPurchase = async () => {
    const plans = await findRegion(PLANS);
    const info = region('Gut zu wissen');
    return {
      info,
      buy: () => {
        fireEvent.click(within(plans).getByRole('button', { name: 'Abonnieren: Monatsabo Team' }));
        return screen.getByRole('dialog', { name: 'Monatsabo Team abonnieren?' });
      },
    };
  };

  it('puts "Widerruf" beside the other links in "Gut zu wissen" and in the purchase', async () => {
    openScene('aboneu', { legal: { ...LEGAL, cancellationHref: '/widerruf' } });
    const { info, buy } = await openPurchase();
    expect(within(info).getByRole('link', { name: 'Widerruf' }).getAttribute('href')).toBe('/widerruf');
    expect(within(info).getByRole('link', { name: 'AGB' }).getAttribute('href')).toBe('/agb');

    const dialog = buy();
    expect(within(dialog).getByRole('link', { name: 'Widerruf' }).getAttribute('href')).toBe('/widerruf');
    expect(within(dialog).getByRole('link', { name: 'AGB' }).getAttribute('href')).toBe('/agb');
  });

  it.each([
    ['without the input', LEGAL],
    ['with an unsafe address', { ...LEGAL, cancellationHref: 'javascript:alert(1)' }],
    ['with a blank address', { ...LEGAL, cancellationHref: '  ' }],
  ])('shows no link "Widerruf" %s', async (label, legal) => {
    openScene('aboneu', { legal });
    const { info, buy } = await openPurchase();
    expect(within(info).queryByRole('link', { name: 'Widerruf' })).toBeNull();
    expect(within(info).getByRole('link', { name: 'AGB' })).toBeTruthy();

    const dialog = buy();
    expect(within(dialog).queryByRole('link', { name: 'Widerruf' })).toBeNull();
    expect(within(dialog).getByRole('link', { name: 'AGB' })).toBeTruthy();
  });
});

describe('labels of the panel', () => {
  it('leaves out the group beside "Guthaben" and the refund line, and keeps the rule on refunds in "Gut zu wissen"', async () => {
    openScene('abo');
    await findRegion(SEATS);

    expect(within(region('Guthaben')).queryByText('User')).toBeNull();
    expect(content(region(PANEL))).not.toContain('Stripe/Link');
    expect(within(region('Gut zu wissen')).getByText('Rückerstattungen laufen über Stripe/Link.')).toBeTruthy();
  });
});

describe('token prices as a table', () => {
  const models = {
    price_card: {
      standard: { tokens_per_million_input: 200, tokens_per_million_output: 800 },
      top: { tokens_per_million_input: 500, tokens_per_million_output: 2000 },
    },
  };
  const speech = { price_card_audio: { elevenlabs: { tokens_per_audio_second: 3 / 60 }, speechmatics: { tokens_per_audio_second: 2 / 60 } } };
  const labels = SCENE_PRICE_LABELS;
  const heads = (table) => within(table).getAllByRole('columnheader').map((cell) => cell.textContent);
  const rowHeads = (table) => within(table).queryAllByRole('rowheader').map((cell) => cell.textContent);
  const table = () => screen.getByRole('table', { name: 'Tokenpreise' });

  it('has a row per model with input and output in columns of their own, then a row per provider for 30 minutes', () => {
    render(<TokenPricesSection me={{ ...models, ...speech }} labels={labels} />);

    expect(heads(table())).toEqual(['Modell', '1 Mio. Eingabe', '1 Mio. Ausgabe', 'Transkription', '30 Minuten']);
    expect(rowHeads(table())).toEqual(['Standardmodell', 'Spitzenmodell', 'ElevenLabs', 'Speechmatics']);
    expect(rowCells(table(), 'Standardmodell')).toEqual(['200 Token', '800 Token']);
    expect(rowCells(table(), 'Spitzenmodell')).toEqual(['500 Token', `${count(2000)} Token`]);
    expect(rowCells(table(), 'ElevenLabs')).toEqual(['90 Token']);
    expect(rowCells(table(), 'Speechmatics')).toEqual(['60 Token']);
    // The prices of a provider span the two price columns.
    expect(within(table()).getByRole('rowheader', { name: 'ElevenLabs' }).closest('tr').querySelector('td').colSpan).toBe(2);
  });

  it('ties the cells to their own heads, so a transcription price is not read under Eingabe or Ausgabe', () => {
    render(<TokenPricesSection me={{ ...models, ...speech }} labels={labels} />);
    const idsOf = (cell) => (cell.getAttribute('headers') ?? '').split(' ').filter(Boolean);
    const headCell = (name) => within(table()).getByRole('columnheader', { name });
    const cellOf = (rowName, index = 0) => within(within(table()).getByRole('rowheader', { name: rowName }).closest('tr')).getAllByRole('cell')[index];

    const speechCell = cellOf('ElevenLabs');
    expect(idsOf(speechCell)).toContain(headCell('30 Minuten').id);
    expect(idsOf(speechCell)).not.toContain(headCell('1 Mio. Eingabe').id);
    expect(idsOf(speechCell)).not.toContain(headCell('1 Mio. Ausgabe').id);
    expect(idsOf(speechCell)).toContain(within(table()).getByRole('rowheader', { name: 'ElevenLabs' }).id);

    expect(idsOf(cellOf('Standardmodell', 0))).toContain(headCell('1 Mio. Eingabe').id);
    expect(idsOf(cellOf('Standardmodell', 1))).toContain(headCell('1 Mio. Ausgabe').id);
    expect(idsOf(cellOf('Standardmodell', 0))).not.toContain(headCell('30 Minuten').id);
    expect(idsOf(within(table()).getByRole('rowheader', { name: 'Standardmodell' }))).toEqual([headCell('Modell').id]);
    expect(idsOf(within(table()).getByRole('rowheader', { name: 'ElevenLabs' }))).toEqual([headCell('Transkription').id]);
  });

  it('shows a dash for a model whose output price is missing', () => {
    render(<TokenPricesSection me={{ price_card: { standard: { tokens_per_million_input: 200 } } }} labels={labels} />);

    expect(rowCells(table(), 'Standardmodell')).toEqual(['200 Token', '–']);
  });

  it('leaves out the transcription rows and their head without transcription', () => {
    render(<TokenPricesSection me={models} labels={labels} />);

    expect(heads(table())).toEqual(['Modell', '1 Mio. Eingabe', '1 Mio. Ausgabe']);
    expect(rowHeads(table())).toEqual(['Standardmodell', 'Spitzenmodell']);
    expect(screen.queryByText('Transkription')).toBeNull();
    expect(screen.queryByText('30 Minuten')).toBeNull();
  });

  it('leaves out the model rows and their head without models', () => {
    render(<TokenPricesSection me={speech} labels={labels} />);

    expect(heads(table())).toEqual(['Transkription', '30 Minuten']);
    expect(rowHeads(table())).toEqual(['ElevenLabs', 'Speechmatics']);
    expect(screen.queryByText('Modell')).toBeNull();
    expect(screen.queryByText('1 Mio. Eingabe')).toBeNull();
  });

  it('shows nothing without models and transcription', () => {
    render(<TokenPricesSection me={{ price_card: {}, price_card_audio: {} }} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Tokenpreise' })).toBeNull();
  });
});
