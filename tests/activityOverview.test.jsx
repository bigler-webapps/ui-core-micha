// @vitest-environment jsdom
// The page that shows how an app is used: number, chart, comparison, areas and the window of one object.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import i18next from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { ThemeProvider, createTheme } from '@mui/material/styles';

const chartSpy = vi.hoisted(() => vi.fn(() => <div data-testid="mui-bar-chart" />));
vi.mock('@mui/x-charts/BarChart', () => ({ BarChart: chartSpy }));

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), ensureCsrfToken: vi.fn() }));
vi.mock('../src/auth/apiClient', () => ({
  default: { get: api.get, post: api.post },
  ensureCsrfToken: api.ensureCsrfToken,
}));

import { AuthContext } from '../src/auth/AuthContext';
import { chartsTranslations } from '../src/i18n/chartsTranslations';
import { ActivityOverview } from '../src/components/activity/ActivityOverview';

const K = 'ActivityOverview.';
const theme = createTheme({ palette: { primary: { main: '#123456' } } });

function makeI18n(language) {
  const resources = {};
  Object.entries(chartsTranslations).forEach(([key, byLanguage]) => {
    Object.entries(byLanguage).forEach(([lng, value]) => {
      resources[lng] = resources[lng] || { translation: {} };
      resources[lng].translation[key] = value;
    });
  });
  const i18n = i18next.createInstance();
  i18n.init({ lng: language, fallbackLng: 'en', resources, keySeparator: false, nsSeparator: false, interpolation: { escapeValue: false } });
  return i18n;
}

function setViewport(narrow) {
  window.matchMedia = (query) => ({
    matches: /max-width/.test(query) ? narrow : /min-width/.test(query) ? !narrow : false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  });
}

const pad = (n) => String(n).padStart(2, '0');
const day = (offset) => {
  const d = new Date(2026, 11, 24 + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function numbers({ days = 30, first_day = '2026-12-01', current = 120, previous = 100, monthAverage = 17.6, perDay, months } = {}) {
  const per_day = perDay || Array.from({ length: days }, (_, i) => {
    const d = day(i - days + 1);
    return { day: d, people: d < first_day ? null : 2 };
  });
  return {
    days,
    timezone: 'Europe/Zurich',
    today: '2026-12-24',
    first_day,
    current: { from: per_day[0].day, to: '2026-12-24', people: current, per_day },
    previous: previous === null ? null : { from: day(-2 * days + 1), to: day(-days), people: previous, per_day: [] },
    months: months || Array.from({ length: 12 }, (_, i) => ({ month: `2026-${pad(i + 1)}-01`, people: 10 + i, partial: i === 11 })),
    month_average: monthAverage,
  };
}

const areaList = (n) => Array.from({ length: n }, (_, i) => ({
  area: `a${i}`, name: `Bereich ${i}`, people: 20 - i, year_average_per_month: 10 - i / 2,
}));
const areasAnswer = (n = 3) => ({ days: 30, from: day(-29), to: day(0), first_day: '2026-12-01', areas: areaList(n) });

const defer = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

function route(handlers = {}) {
  api.get.mockImplementation((url, config) => {
    const name = url.split('visits/')[1].replace('/', '');
    const fallback = {
      numbers: (p) => numbers({ days: p.days }),
      areas: () => areasAnswer(),
      compare: () => ({ objects: [] }),
      object: () => ({ final: false, opened_people: 0, never_opened_people: 0, first_opened_on: null, areas: [], areas_known_since: null }),
    }[name];
    const handler = handlers[name] || fallback;
    const value = typeof handler === 'function' ? handler(config.params) : handler;
    return Promise.resolve(value).then((data) => {
      if (data instanceof Error) throw data;
      return { data };
    });
  });
}

function mount(props = {}, { language = 'de', narrow = false, user = { id: 1 } } = {}) {
  setViewport(narrow);
  const i18n = makeI18n(language);
  const ui = (p) => (
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <AuthContext.Provider value={{ user }}>
          <ActivityOverview appKey="shop" contentType="shop.item" objectId={1} {...p} />
        </AuthContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
  const view = render(ui(props));
  return { ...view, i18n, rerenderWith: (p) => view.rerender(ui({ ...props, ...p })) };
}

const flat = (el) => el.textContent.replace(/[\s\u00a0\u202f]+/g, ' ');
const deep = (str) => (_, el) => !!el && flat(el).includes(str) && ![...el.children].some((c) => flat(c).includes(str));
const chart = () => chartSpy.mock.calls.at(-1)[0];
const callsOf = (name) => api.get.mock.calls.filter(([url]) => url.endsWith(`visits/${name}/`));
const choose = (name) => fireEvent.click(screen.getByRole('button', { name }));
const loaded = () => screen.findByText(deep('120 Personen'));
const before = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const FOOTNOTE = 'Gezählt werden nur angemeldete Personen. Diese Seite zeigt Zahlen, nie Namen.';

beforeEach(() => {
  api.get.mockReset();
  chartSpy.mockClear();
  route();
});
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe('number, comparison line and choice', () => {
  it('shows the month first with number, span words, line below and the footnote', async () => {
    mount();
    await loaded();
    expect(screen.getAllByText(deep('in den letzten 30 Tagen')).length).toBeGreaterThan(0);
    expect(screen.getByText(deep('20 mehr als in den 30 Tagen davor'))).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Zeitraum' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Monat' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Woche' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(FOOTNOTE)).toBeTruthy();
    expect(callsOf('numbers')[0]).toEqual(['/api/activity/visits/numbers/', {
      params: { app_key: 'shop', content_type: 'shop.item', object_id: expect.anything(), days: 30 },
    }]);
    expect(String(callsOf('numbers')[0][1].params.object_id)).toBe('1');
    expect(String(callsOf('areas')[0][1].params.days)).toBe('30');
  });

  it.each([
    [80, 100, '20 weniger als in den 30 Tagen davor'],
    [100, 100, 'Gleich viele wie in den 30 Tagen davor'],
  ])('compares %i with %i in words', async (current, previous, words) => {
    route({ numbers: (p) => numbers({ days: p.days, current, previous }) });
    mount();
    expect(await screen.findByText(deep(words))).toBeTruthy();
  });

  it.each([
    ['no complete time before', { previous: null }],
    ['an unknown number of the time before', { previous: null, first_day: '2026-12-18' }],
  ])('says since when the app counts with %s', async (_name, extra) => {
    route({ numbers: (p) => numbers({ days: p.days, first_day: '2026-12-18', ...extra }) });
    mount();
    expect(await screen.findByText(deep('Gezählt wird seit dem 18. Dezember 2026'))).toBeTruthy();
  });

  it('shows no number instead of 0 when the span total is missing', async () => {
    route({ numbers: (p) => numbers({ days: p.days, current: null }) });
    mount();
    expect(await screen.findByText(deep('Für diesen Zeitraum gibt es keine Gesamtzahl'))).toBeTruthy();
    expect(screen.queryByText(deep('0 Personen'))).toBeNull();
  });

  it('shows the week with days=7 and its own number', async () => {
    route({ numbers: (p) => numbers({ days: p.days, current: p.days === 7 ? 77 : 120 }) });
    mount();
    await loaded();
    choose('Woche');
    expect(await screen.findByText(deep('77 Personen'))).toBeTruthy();
    expect(screen.queryByText(deep('120 Personen'))).toBeNull();
    expect(screen.getAllByText(deep('in den letzten 7 Tagen')).length).toBeGreaterThan(0);
    expect(callsOf('numbers').some(([, c]) => c.params.days === 7)).toBe(true);
    expect(chart().xAxis[0].valueFormatter('2026-12-24', { location: 'tick' })).toMatch(/^Do/);
  });

  it('shows the rounded average per month for the year and the month range', async () => {
    // 47.6 stands apart from the monthly values, which the chart's table also writes.
    route({ numbers: (p) => numbers({ days: p.days, first_day: '2026-01-01', monthAverage: 47.6 }) });
    mount();
    await loaded();
    choose('Jahr');
    expect(await screen.findByText(deep('48 Personen'))).toBeTruthy();
    expect(screen.getAllByText(deep('pro Monat im Durchschnitt')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(deep('Januar 2026 bis Dezember 2026')).length).toBeGreaterThan(0);
    expect(callsOf('numbers').every(([, c]) => c.params.days === 30)).toBe(true);
  });

  it('says since when the app counts for the year when the counting began later', async () => {
    route({ numbers: (p) => numbers({ days: p.days, first_day: '2026-12-20' }) });
    mount();
    await loaded();
    choose('Jahr');
    expect(await screen.findByText(deep('Gezählt wird seit dem 20. Dezember 2026'))).toBeTruthy();
  });

  it('on the first day counts today as 0 and the days before as not counted', async () => {
    const perDay = Array.from({ length: 30 }, (_, i) => ({ day: day(i - 29), people: i === 29 ? 0 : null }));
    route({ numbers: (p) => numbers({ days: p.days, first_day: '2026-12-24', current: 0, previous: null, perDay }) });
    mount();
    expect(await screen.findByText(deep('Gezählt wird seit dem 24. Dezember 2026'))).toBeTruthy();
    const data = chart().series[0].data;
    expect(data.at(-1)).toBe(0);
    expect(data.slice(0, -1).every((v) => v === null)).toBe(true);
  });
});

describe('chart', () => {
  it('hands the preset one colour, a scale from zero in whole people and ISO days', async () => {
    mount();
    await loaded();
    const props = chart();
    // The preset turns the size token into a height; `compact` is 40 spacing units.
    expect(props.height).toBe(320);
    expect(props.colors).toEqual(['#123456']);
    expect(props.yAxis[0]).toMatchObject({ min: 0, tickMinStep: 1 });
    expect(props.xAxis[0].scaleType).toBe('band');
    expect(props.xAxis[0].data).toHaveLength(30);
    expect(props.xAxis[0].data.at(-1)).toBe('2026-12-24');
    expect(props.series[0].data.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(props.series[0].valueFormatter(null)).toBe('Nicht gezählt');
    expect(props.series[0].valueFormatter(0)).toBe('0 Personen');
    expect(props.series[0].valueFormatter(1)).toBe('1 Person');
    expect(props.yAxis[0].valueFormatter(3)).toMatch(/3/);
  });

  it('labels only every 7th day counted back from today', async () => {
    mount();
    await loaded();
    const { xAxis } = chart();
    expect(xAxis[0].valueFormatter('2026-12-24', { location: 'tick' })).toBe('24.12.');
    expect([29, 22, 15, 8, 1].every((i) => xAxis[0].tickLabelInterval(xAxis[0].data[i], i))).toBe(true);
    expect([28, 27, 23, 0].some((i) => xAxis[0].tickLabelInterval(xAxis[0].data[i], i))).toBe(false);
  });

  it('gives a screen reader every bar with today as unfinished, not counted and 0 apart', async () => {
    route({
      numbers: (p) => numbers({
        days: p.days,
        perDay: Array.from({ length: 30 }, (_, i) => ({ day: day(i - 29), people: i < 6 ? null : (i === 7 ? 0 : 2) })),
      }),
    });
    mount();
    await loaded();
    expect(screen.getAllByText('Personen pro Tag').length).toBeGreaterThanOrEqual(2);
    const rows = within(screen.getByRole('table', { name: 'Personen pro Tag' })).getAllByRole('row').map(flat);
    expect(rows.filter((r) => /Nicht gezählt/.test(r))).toHaveLength(6);
    expect(rows.some((r) => /24\. Dezember 2026 \(läuft noch\)/.test(r) && /2 Personen/.test(r))).toBe(true);
    expect(rows.some((r) => /2\. Dezember 2026/.test(r) && /0 Personen/.test(r))).toBe(true);
    // The tooltip, not only the table, says that today is unfinished.
    expect(chart().xAxis[0].valueFormatter('2026-12-24', { location: 'tooltip' })).toContain('(läuft noch)');
  });

  it('shows the year per month with the present month unfinished, one letter at 375 px', async () => {
    route({
      numbers: (p) => numbers({
        days: p.days,
        months: Array.from({ length: 12 }, (_, i) => ({ month: `2026-${pad(i + 1)}-01`, people: i === 0 ? null : 10 + i, partial: i === 11 })),
      }),
    });
    mount();
    await loaded();
    choose('Jahr');
    await screen.findByRole('table', { name: 'Personen pro Monat' });
    const props = chart();
    expect(props.xAxis[0].data).toHaveLength(12);
    expect(props.xAxis[0].data[0]).toBe('2026-01-01');
    expect(props.series[0].data[0]).toBeNull();
    expect(props.xAxis[0].valueFormatter('2026-12-01', { location: 'tick' })).toMatch(/^Dez/);
    const rows = within(screen.getByRole('table', { name: 'Personen pro Monat' })).getAllByRole('row').map(flat);
    expect(rows.some((r) => /Dezember 2026 \(läuft noch\)/.test(r))).toBe(true);
    expect(rows.some((r) => /Januar 2026/.test(r) && /Nicht gezählt/.test(r))).toBe(true);
  });

  it('shortens the month ticks to one letter below the sm breakpoint', async () => {
    mount({}, { narrow: true });
    await loaded();
    choose('Jahr');
    await screen.findByRole('table', { name: 'Personen pro Monat' });
    expect(chart().xAxis[0].valueFormatter('2026-12-01', { location: 'tick' })).toBe('D');
    expect(chart().xAxis[0].valueFormatter('2026-03-01', { location: 'tick' })).toBe('M');
  });
});

describe('states of the page', () => {
  it('shows a loading indicator, never the old span under the new choice', async () => {
    const week = defer();
    route({ numbers: (p) => (p.days === 7 ? week.promise : numbers({ days: 30 })) });
    mount();
    await loaded();
    choose('Woche');
    expect(await screen.findByRole('progressbar', { name: 'Zahlen werden geladen.' })).toBeTruthy();
    expect(screen.queryByText(deep('120 Personen'))).toBeNull();
    week.resolve(numbers({ days: 7, current: 77 }));
    expect(await screen.findByText(deep('77 Personen'))).toBeTruthy();
  });

  it('shows the loading state without the footnote at first', async () => {
    const pending = defer();
    route({ numbers: pending.promise });
    mount();
    expect(await screen.findByRole('progressbar', { name: 'Zahlen werden geladen.' })).toBeTruthy();
    expect(screen.queryByText(FOOTNOTE)).toBeNull();
  });

  it('shows one calm card when nothing was counted yet', async () => {
    route({ numbers: () => numbers({ first_day: null, current: null, previous: null }) });
    mount({ comparison: { contentType: 'shop.event', heading: 'Anlässe', objects: [{ id: 1, name: 'Alpha' }] } });
    expect(await screen.findByText('Noch keine Zahlen')).toBeTruthy();
    expect(screen.getByText('Die App zählt ab heute mit. Morgen steht hier der erste Tag.')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Zeitraum' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText('Anlässe')).toBeNull();
    expect(screen.queryByText('Bereiche')).toBeNull();
    expect(screen.queryByText(FOOTNOTE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a failed load with a retry and never as zero, the choice staying usable', async () => {
    let calls = 0;
    route({ numbers: (p) => (++calls === 1 ? new Error('boom') : numbers({ days: p.days })) });
    mount();
    const alert = await screen.findByRole('alert');
    expect(flat(alert)).toContain('Die Zahlen konnten nicht geladen werden.');
    expect(screen.queryByText(deep('0 Personen'))).toBeNull();
    expect(screen.queryByText(FOOTNOTE)).toBeNull();
    expect(screen.getByRole('button', { name: 'Woche' })).toBeTruthy();
    fireEvent.click(within(alert).getByRole('button', { name: 'Erneut versuchen' }));
    await loaded();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('fails visibly when only the areas fail', async () => {
    route({ areas: new Error('boom') });
    mount();
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('button', { name: 'Erneut versuchen' })).toBeTruthy();
    expect(screen.queryByText(deep('0 Personen'))).toBeNull();
  });

  it('ignores a late answer of an older choice', async () => {
    const month = defer();
    route({ numbers: (p) => (p.days === 30 ? month.promise : numbers({ days: 7, current: 77 })) });
    mount();
    choose('Woche');
    expect(await screen.findByText(deep('77 Personen'))).toBeTruthy();
    month.resolve(numbers({ days: 30, current: 555 }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(deep('555 Personen'))).toBeNull();
    expect(screen.getByText(deep('77 Personen'))).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Woche' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('ignores a late answer of another object after the objectId changed', async () => {
    const first = defer();
    route({ numbers: (p) => (String(p.object_id) === '1' ? first.promise : numbers({ days: p.days, current: 222 })) });
    const { rerenderWith } = mount();
    rerenderWith({ objectId: 2 });
    expect(await screen.findByText(deep('222 Personen'))).toBeTruthy();
    first.resolve(numbers({ days: 30, current: 111 }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(deep('111 Personen'))).toBeNull();
    expect(screen.getByText(deep('222 Personen'))).toBeTruthy();
  });

  it('lets the app replace the footnote', async () => {
    mount({ footnote: 'Eigener Hinweis der App.' });
    await loaded();
    expect(screen.getByText('Eigener Hinweis der App.')).toBeTruthy();
    expect(screen.queryByText(FOOTNOTE)).toBeNull();
  });
});

describe('areas', () => {
  it('shows six at first, the rest by a button, and an en dash for a missing number', async () => {
    const list = areaList(9);
    list[0] = { ...list[0], people: null };
    route({ areas: { ...areasAnswer(), areas: list } });
    mount();
    await loaded();
    expect(screen.getByText('Bereiche')).toBeTruthy();
    expect(screen.getByText('Personen in den letzten 30 Tagen')).toBeTruthy();
    expect(screen.getByText('Bereich 5')).toBeTruthy();
    expect(screen.queryByText('Bereich 6')).toBeNull();
    expect(screen.getAllByText('–').length).toBeGreaterThan(0);
    expect(screen.getByText('Für diesen Zeitraum gibt es keine Gesamtzahl')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Alle 9 zeigen' }));
    expect(screen.getByText('Bereich 8')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weniger zeigen' }));
    expect(screen.queryByText('Bereich 8')).toBeNull();
  });

  it('has no button when there are six or fewer, and names the year span', async () => {
    mount();
    await loaded();
    expect(screen.queryByRole('button', { name: /zeigen/ })).toBeNull();
    expect(screen.getByText('19')).toBeTruthy();
    choose('Jahr');
    expect(await screen.findByText('Personen pro Monat im Durchschnitt')).toBeTruthy();
    // The year shows each area's average per month, not the people of the span.
    expect(screen.getByText(/^9[.,]5$/)).toBeTruthy();
    expect(screen.queryByText('19')).toBeNull();
  });

  it('leaves the section out when the app names no area', async () => {
    route({ areas: { ...areasAnswer(), areas: [] } });
    mount();
    await loaded();
    expect(screen.queryByText('Bereiche')).toBeNull();
    expect(screen.getByText(FOOTNOTE)).toBeTruthy();
  });
});

describe('comparison and the window of one object', () => {
  const expectedText = vi.fn((object, n, { place }) => (place === 'row' ? `Erwartet ${object.name}` : 'Fenster erwartet'));
  const onClick = vi.fn();
  const objects = [
    { id: 1, name: 'Alpha', date: '1. Mai 2026' },
    { id: 2, name: 'Beta', date: '2. Mai 2026' },
    { id: 3, name: 'Gamma', over: true },
    { id: 9, name: 'Fehlt' },
  ];
  const comparison = (extra = {}) => ({
    contentType: 'shop.event',
    heading: 'Anlässe',
    description: 'Alle Anlässe im Vergleich',
    objects,
    expectedText,
    action: (o) => (o.id === 1 ? { label: 'Anlass öffnen', onClick } : null),
    ...extra,
  });
  const compareAnswer = {
    objects: [
      { object_id: '3', opened_people: 2, never_opened_people: null, final: true },
      { object_id: '2', opened_people: 9, never_opened_people: 1, final: true },
      { object_id: '1', opened_people: 5, never_opened_people: 4, final: false },
    ],
  };
  const objectAnswer = (people = 5, count = 8) => ({
    final: false,
    opened_people: people,
    never_opened_people: 4,
    first_opened_on: '2026-05-02',
    areas: Array.from({ length: count }, (_, i) => ({ area: `w${i}`, name: `Fenster ${i}`, people: people - i })),
    areas_known_since: '2026-09-30',
  });
  const rowNames = () => screen.queryAllByRole('button', { name: /Alpha|Beta|Gamma|Fehlt/ }).map((b) => flat(b).match(/Alpha|Beta|Gamma|Fehlt/)[0]);

  beforeEach(() => {
    expectedText.mockClear();
    onClick.mockClear();
    route({ compare: compareAnswer, object: (p) => objectAnswer(String(p.object_id) === '1' ? 5 : 4) });
  });

  it('shows the app heading, the app order, words of the app and hides objects that are over', async () => {
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    expect(rowNames()).toEqual(['Alpha', 'Beta']);
    expect(screen.getByRole('heading', { name: 'Anlässe' })).toBeTruthy();
    expect(screen.getByText('Alle Anlässe im Vergleich')).toBeTruthy();
    expect(expectedText).toHaveBeenCalledWith(objects[0], { openedPeople: 5, neverOpenedPeople: 4, final: false }, { place: 'row' });
    const alpha = screen.getByRole('button', { name: /Alpha/ });
    expect(within(alpha).getByText(deep('5 Personen'))).toBeTruthy();
    expect(within(alpha).getByText(deep('1. Mai 2026'))).toBeTruthy();
    expect(callsOf('compare')).toEqual([['/api/activity/visits/compare/', { params: { app_key: 'shop', content_type: 'shop.event' } }]]);
    const heading = screen.getByRole('heading', { name: 'Anlässe' });
    expect(before(screen.getByText(deep('120 Personen')), heading)).toBe(true);
    expect(before(heading, screen.getByText('Bereiche'))).toBe(true);
    expect(before(screen.getByText('Bereiche'), screen.getByText(FOOTNOTE))).toBe(true);
  });

  it('adds the objects that are over by a button and takes them away again', async () => {
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Vergangene anzeigen' }));
    expect(rowNames()).toEqual(['Alpha', 'Beta', 'Gamma']);
    fireEvent.click(screen.getByRole('button', { name: 'Vergangene ausblenden' }));
    expect(rowNames()).toEqual(['Alpha', 'Beta']);
  });

  it('uses the labels of the app and has no past button without objects that are over', async () => {
    mount({ comparison: comparison({ showPastLabel: 'Alte Anlässe', hidePastLabel: 'Alte weg' }) });
    await screen.findByText('Erwartet Alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Alte Anlässe' }));
    expect(screen.getByRole('button', { name: 'Alte weg' })).toBeTruthy();
    cleanup();
    mount({ comparison: comparison({ objects: objects.slice(0, 2) }) });
    await screen.findByText('Erwartet Alpha');
    expect(screen.queryByRole('button', { name: /Vergangene/ })).toBeNull();
  });

  it('does not repeat the comparison call when the span changes and does not show it without the prop', async () => {
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    choose('Woche');
    await screen.findAllByText(deep('in den letzten 7 Tagen'));
    expect(callsOf('compare')).toHaveLength(1);
    cleanup();
    api.get.mockClear();
    mount();
    await loaded();
    expect(callsOf('compare')).toHaveLength(0);
  });

  it('shows the rest of the page while the comparison is still loading', async () => {
    route({ compare: defer().promise });
    mount({ comparison: comparison() });
    await loaded();
    expect(screen.getByRole('progressbar', { name: 'Zahlen werden geladen.' })).toBeTruthy();
    expect(screen.getByText('Bereiche')).toBeTruthy();
    expect(screen.getByText(FOOTNOTE)).toBeTruthy();
  });

  it('shows no heading when the server answers for no listed object', async () => {
    route({ compare: { objects: [] } });
    mount({ comparison: comparison() });
    await loaded();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Anlässe' })).toBeNull());
  });

  it('shows no empty card while only objects that are over are listed', async () => {
    mount({ comparison: comparison({ objects: [objects[2]] }) });
    const past = await screen.findByRole('button', { name: 'Vergangene anzeigen' });
    const section = past.closest('section');
    expect(section.querySelector('.MuiPaper-root')).toBeNull();
    fireEvent.click(past);
    expect(section.querySelector('.MuiPaper-root')).toBeTruthy();
    expect(rowNames()).toEqual(['Gamma']);
  });

  it('keeps a failed comparison from blocking the rest and retries it', async () => {
    let calls = 0;
    route({ compare: () => (++calls === 1 ? new Error('boom') : compareAnswer) });
    mount({ comparison: comparison() });
    await loaded();
    const alert = await screen.findByRole('alert');
    fireEvent.click(within(alert).getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByText('Erwartet Alpha')).toBeTruthy();
    expect(callsOf('compare')).toHaveLength(2);
  });

  it('opens the window of one object with its numbers, areas and the action of the app', async () => {
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    fireEvent.click(screen.getByRole('button', { name: /Alpha/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Alpha' });
    expect(await within(dialog).findByText(deep('5 Personen haben es geöffnet'))).toBeTruthy();
    expect(within(dialog).getByText('Fenster erwartet')).toBeTruthy();
    expect(expectedText).toHaveBeenCalledWith(objects[0], { openedPeople: 5, neverOpenedPeople: 4, final: false }, { place: 'window' });
    expect(within(dialog).getByText('Bereiche')).toBeTruthy();
    expect(within(dialog).getByText(deep('Personen seit dem 30. September 2026'))).toBeTruthy();
    for (let i = 0; i < 8; i += 1) expect(within(dialog).getByText(`Fenster ${i}`)).toBeTruthy();
    expect(String(callsOf('object')[0][1].params.object_id)).toBe('1');
    expect(callsOf('object')[0][1].params.content_type).toBe('shop.event');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Anlass öffnen' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Schliessen' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('writes the singular and offers no action button for an object without one', async () => {
    route({ compare: compareAnswer, object: () => ({ ...objectAnswer(1, 1), areas_known_since: null }) });
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Beta');
    fireEvent.click(screen.getByRole('button', { name: /Beta/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Beta' });
    expect(await within(dialog).findByText(deep('1 Person hat es geöffnet'))).toBeTruthy();
    expect(within(dialog).queryByText(deep('Personen seit dem'))).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Anlass öffnen' })).toBeNull();
  });

  it('gives the window its own failed state with a retry', async () => {
    let calls = 0;
    route({ compare: compareAnswer, object: () => (++calls === 1 ? new Error('boom') : objectAnswer(5)) });
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    fireEvent.click(screen.getByRole('button', { name: /Alpha/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Alpha' });
    const alert = await within(dialog).findByRole('alert');
    // The app's button waits for the numbers: not while loading, not after a failed load.
    expect(within(dialog).queryByRole('button', { name: 'Anlass öffnen' })).toBeNull();
    fireEvent.click(within(alert).getByRole('button', { name: 'Erneut versuchen' }));
    expect(within(dialog).queryByRole('button', { name: 'Anlass öffnen' })).toBeNull();
    expect(await within(dialog).findByText(deep('5 Personen haben es geöffnet'))).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Anlass öffnen' })).toBeTruthy();
  });

  it('ignores the answer for a window that was closed or replaced', async () => {
    const slow = defer();
    route({ compare: compareAnswer, object: (p) => (String(p.object_id) === '1' ? slow.promise : objectAnswer(4)) });
    const user = userEvent.setup();
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    await user.click(screen.getByRole('button', { name: /Alpha/ }));
    await screen.findByRole('dialog', { name: 'Alpha' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: /Beta/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Beta' });
    expect(await within(dialog).findByText(deep('4 Personen haben es geöffnet'))).toBeTruthy();
    slow.resolve(objectAnswer(99));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(deep('99 Personen'))).toBeNull();
    expect(within(screen.getByRole('dialog', { name: 'Beta' })).getByText(deep('4 Personen haben es geöffnet'))).toBeTruthy();
  });

  it('can be used with the keyboard: choice, rows, past button, areas button, window', async () => {
    route({ compare: compareAnswer, areas: areasAnswer(9), object: () => objectAnswer(5) });
    const user = userEvent.setup();
    mount({ comparison: comparison() });
    await screen.findByText('Erwartet Alpha');
    screen.getByRole('button', { name: 'Woche' }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Woche' }).getAttribute('aria-pressed')).toBe('true'));
    await screen.findByText('Erwartet Alpha');
    screen.getByRole('button', { name: 'Vergangene anzeigen' }).focus();
    await user.keyboard(' ');
    expect(rowNames()).toContain('Gamma');
    screen.getByRole('button', { name: 'Alle 9 zeigen' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('Bereich 8')).toBeTruthy();
    screen.getByRole('button', { name: /Alpha/ }).focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Alpha' });
    await within(dialog).findByText(deep('5 Personen haben es geöffnet'));
    within(dialog).getByRole('button', { name: 'Schliessen' }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the rows reachable with name, date and number at 375 px', async () => {
    mount({ comparison: comparison() }, { narrow: true });
    const alpha = await screen.findByRole('button', { name: /Alpha/ });
    expect(within(alpha).getByText(deep('5 Personen'))).toBeTruthy();
    expect(within(alpha).getByText(deep('1. Mai 2026'))).toBeTruthy();
    expect(within(alpha).getByText(deep('Erwartet Alpha'))).toBeTruthy();
  });
});

describe('languages and entries', () => {
  it('writes the singular and plural in German', async () => {
    route({ numbers: (p) => numbers({ days: p.days, current: 1, previous: null }) });
    mount();
    expect(await screen.findByText(deep('1 Person'))).toBeTruthy();
    expect(screen.queryByText(deep('1 Personen'))).toBeNull();
  });

  it('writes English with its own plural and span words', async () => {
    route({ numbers: (p) => numbers({ days: p.days, current: 1, previous: null }) });
    const { unmount } = mount({}, { language: 'en' });
    expect(await screen.findByText(deep('1 person'))).toBeTruthy();
    expect(screen.getAllByText(deep('in the last 30 days')).length).toBeGreaterThan(0);
    expect(screen.getByText('Only signed-in people are counted. This page shows numbers, never names.')).toBeTruthy();
    unmount();
    route();
    mount({}, { language: 'en' });
    expect(await screen.findByText(deep('120 people'))).toBeTruthy();
  });

  it.each(['fr', 'sw'])('writes %s from the translation set', async (lang) => {
    route({ numbers: (p) => numbers({ days: p.days, current: 1, previous: null }) });
    mount({}, { language: lang });
    const t = (key) => chartsTranslations[`${K}${key}`][lang];
    expect(await screen.findByRole('group', { name: t('RANGE_LABEL') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('RANGE_WEEK') })).toBeTruthy();
    expect(screen.getByText(deep(t('PEOPLE_one').replace('{{count}}', '1')))).toBeTruthy();
    expect(screen.getByText(t('FOOTNOTE'))).toBeTruthy();
  });

  it('keeps the page out of the main entry and in the charts entry', () => {
    const read = (file) => fs.readFileSync(path.resolve(process.cwd(), file), 'utf8');
    expect(read('src/index.js')).not.toMatch(/from '[^']*activity\/ActivityOverview'/);
    expect(read('src/entries/charts.js')).toMatch(/from '[^']*activity\/ActivityOverview'/);
    expect(read('src/index.js')).toMatch(/useActivityVisit/);
  });
});
