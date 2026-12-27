// @vitest-environment jsdom
// UCM-BILL-21-T1: seats where projects count by their owner (BILL21-02, -03) and the older core (BILL21-04).
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { formatCount } from '../src/billing/format';
import {
  PERIOD_END, httpError, makeApi, meFixture, memberMe, memberTeamFixture, personalSubscriptionMe, receivedInvitationFixture,
  teamBodyFixture,
} from './billingTestKit';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

// No name in this catalogue says "team", so that the word may not appear anywhere on the page.
const catalogue = () => meFixture().catalogue.map((row) => (row.kind === 'team_monthly'
  ? { ...row, name: 'Monatsabo Gemeinsam', max_members: 5 }
  : row));

const payerMe = () => meFixture({
  purchases: [{ id: 21, kind: 'team_monthly', status: 'active', period_end: PERIOD_END, product_id: 'team-monthly' }],
  trial: { state: 'used' },
  catalogue: catalogue(),
});
const holderMe = () => memberMe({ catalogue: catalogue() });

const JONAS = { user_id: 7, name: 'Jonas Beispiel', email: 'jonas@example.test' };
const ALEX = { user_id: 8, name: 'Alex Vorlage', email: 'alex@example.test' };
const payerTeam = (overrides) => teamBodyFixture({ name: 'Gemeinsam', projects: [], ...overrides });
const fullTeam = () => payerTeam({
  members: [JONAS, ALEX, { user_id: 10, name: 'Mia Muster', email: 'mia@example.test' }],
});
const holderTeam = () => memberTeamFixture({ name: 'Gemeinsam', projects: [] });

const PEOPLE = [
  { ...JONAS, seat: true, invited: false },
  { ...ALEX, seat: false, invited: false },
  { user_id: null, email: 'levin@example.test', name: '', seat: false, invited: false },
  // Holds the open seat invitation of the fixture already.
  { user_id: 9, email: 'lea@example.test', name: 'Lea Probe', seat: false, invited: true },
];

const byOwner = (team, invitations = []) => ({ projects_by_owner: true, team, invitations });

const PAYER_OWN = 'Zählen, wenn das gemeinsame Guthaben nicht reicht, und in Projekten anderer.';
const HOLDER_OWN = 'Zählen in Ihren eigenen Projekten und wenn das gemeinsame Guthaben nicht reicht.';
const NEED_ANY = 'Token allein geben keinen Zugang. Dafür braucht es die Testphase, ein Abo oder einen Platz.';

function setup({ me = payerMe(), teams = [byOwner(payerTeam())], api: methods = {}, ...props } = {}) {
  const getTeam = vi.fn();
  teams.slice(0, -1).forEach((answer) => getTeam.mockResolvedValueOnce(answer));
  getTeam.mockResolvedValue(teams[teams.length - 1]);
  const api = makeApi({
    getMe: vi.fn().mockResolvedValue(me),
    getTeam,
    getTeamPeople: vi.fn().mockResolvedValue({ people: PEOPLE }),
    ...methods,
  });
  render(<SubscriptionPage api={api} navigate={vi.fn()} {...props} />);
  return { api };
}

const content = (element) => element.textContent.replace(/\s+/g, ' ');
const region = (name) => screen.getByRole('region', { name });
const findRegion = (name) => screen.findByRole('region', { name });
const noRegion = (name) => expect(screen.queryByRole('region', { name })).toBeNull();
const noButton = (name) => expect(screen.queryByRole('button', { name })).toBeNull();
const noTeamWord = () => expect(document.body.textContent).not.toMatch(/team|mitglied/i);

const openPanel = async () => {
  fireEvent.click(within(await findRegion('Personen im Abo')).getByRole('button', { name: 'Platz vergeben' }));
  return screen.findByRole('dialog', { name: 'Platz vergeben' });
};
const pick = async (name) => fireEvent.click(await screen.findByRole('button', { name: `Platz an ${name} vergeben` }));

describe('persons of the payer', () => {
  it('shows every seat with the open invitations counted in, and the free seats as the description of the button', async () => {
    setup();
    const section = await findRegion('Personen im Abo');

    expect(content(section)).toContain('3 von 5 Plätzen belegt, davon 1 offene Einladung');
    for (const text of ['Maria Muster', 'Bezahlt', 'Jonas Beispiel', 'jonas@example.test', 'lea@example.test', 'Eingeladen']) {
      expect(within(section).getByText(text)).toBeTruthy();
    }
    // One per seat that can be taken back; the payer's own cannot.
    expect(within(section).getAllByRole('button', { name: /Platz entziehen$/ })).toHaveLength(2);
    const give = within(section).getByRole('button', { name: 'Platz vergeben' });
    expect(give.getAttribute('aria-label')).toBe('Platz vergeben');
    expect(document.getElementById(give.getAttribute('aria-describedby')).textContent).toBe('2 Plätze frei');
    expect(within(region('Guthaben')).getByText('Zählt in Ihren Projekten.')).toBeTruthy();
    noTeamWord();
  });

  it('gives two people of the same name different names for their controls', async () => {
    const members = ['a', 'b'].map((key, index) => ({ user_id: 7 + index, name: 'Max Muster', email: `max@${key}.test` }));
    const people = ['a', 'b'].map((key, index) => ({
      user_id: 11 + index, name: 'Kim Muster', email: `kim@${key}.test`, seat: false, invited: false,
    }));
    setup({
      teams: [byOwner(payerTeam({ members, invitations: [] }))],
      api: { getTeamPeople: vi.fn().mockResolvedValue({ people }) },
    });
    const section = await findRegion('Personen im Abo');
    for (const key of ['a', 'b']) {
      expect(within(section).getByRole('button', { name: `Max Muster (max@${key}.test): Platz entziehen` })).toBeTruthy();
    }

    const panel = await openPanel();

    for (const key of ['a', 'b']) {
      expect(await within(panel).findByRole('button', { name: `Platz an Kim Muster (kim@${key}.test) vergeben` })).toBeTruthy();
    }
  });

  it('numbers two people of the same name without an address', async () => {
    const members = [{ user_id: 7, name: 'Max Muster', email: '' }, { user_id: 8, name: 'Max Muster', email: null }];
    setup({ teams: [byOwner(payerTeam({ members, invitations: [] }))] });
    const section = await findRegion('Personen im Abo');

    for (const number of [7, 8]) {
      expect(within(section).getByRole('button', { name: `Max Muster (#${number}): Platz entziehen` })).toBeTruthy();
    }
  });

  it('hides a person whose open seat invitation has the address in other letters', async () => {
    setup({ teams: [byOwner(payerTeam({ invitations: [{ id: 31, email: 'Alex@Example.TEST' }] }))] });
    const panel = await openPanel();

    await within(panel).findByRole('button', { name: 'Platz an levin@example.test vergeben' });
    noButton('Platz an Alex Vorlage vergeben');
  });

  it('says that a person is in none of the own projects any more', async () => {
    const giveSeat = vi.fn().mockRejectedValue(httpError(404, 'not_project_member'));
    setup({ api: { giveSeat } });
    await openPanel();
    await pick('Alex Vorlage');

    expect((await screen.findByRole('alert')).textContent).toBe('Diese Person ist in keinem Ihrer Projekte mehr');
  });

  it.each([
    ['giving', async () => {
      await openPanel();
      await pick('Alex Vorlage');
    }],
    ['taking back', async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Jonas Beispiel: Platz entziehen' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Entziehen' }));
    }],
  ])('moves to the persons heading after %s a seat', async (label, action) => {
    setup({
      api: {
        giveSeat: vi.fn().mockResolvedValue({ status: 'seated' }),
        removeMember: vi.fn().mockResolvedValue({ status: 'removed' }),
      },
    });

    await action();

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Personen im Abo' })));
  });

  it('says that the person already has a seat when the checkout is refused for it', async () => {
    const startCheckout = vi.fn().mockRejectedValue(httpError(409, 'already_in_team'));
    setup({ me: meFixture({ catalogue: catalogue() }), teams: [byOwner(null)], api: { startCheckout } });
    fireEvent.click(within(await findRegion('Abo wählen')).getByRole('button', { name: 'Abonnieren: Monatsabo Gemeinsam' }));

    fireEvent.click(screen.getByRole('button', { name: 'Weiter zur Zahlung' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Sie haben schon einen Platz · es wurde nichts belastet');
  });

  it('has no button to give a seat once all seats are taken', async () => {
    setup({ teams: [byOwner(fullTeam())] });
    const section = await findRegion('Personen im Abo');

    expect(content(section)).toContain('Alle 5 Plätze belegt, davon 1 offene Einladung');
    noButton('Platz vergeben');
  });

  it('gives a seat to a person of the own projects, who has it at once', async () => {
    const giveSeat = vi.fn().mockResolvedValue({ status: 'seated' });
    const after = byOwner(payerTeam({ members: [JONAS, ALEX] }));
    const { api } = setup({ teams: [byOwner(payerTeam()), after], api: { giveSeat } });
    const panel = await openPanel();

    await within(panel).findByRole('button', { name: 'Platz an Alex Vorlage vergeben' });
    // Neither a person with a seat nor one with an open seat invitation is offered.
    noButton('Platz an Jonas Beispiel vergeben');
    noButton('Platz an Lea Probe vergeben');
    await pick('Alex Vorlage');

    expect(await screen.findByText('Alex Vorlage hat jetzt einen Platz')).toBeTruthy();
    expect(giveSeat).toHaveBeenCalledWith(8);
    expect(api.invite).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(content(region('Personen im Abo'))).toContain('4 von 5 Plätzen belegt');
  });

  it('invites a person whose project invitation is still open', async () => {
    const invite = vi.fn().mockResolvedValue({ status: 'invited' });
    const { api } = setup({ api: { invite } });
    const panel = await openPanel();
    expect(await within(panel).findByText('Per E-Mail eingeladen')).toBeTruthy();
    const row = within(panel).getByRole('button', { name: 'Platz an levin@example.test vergeben' });
    expect(document.getElementById(row.getAttribute('aria-describedby')).textContent).toBe('Per E-Mail eingeladen');

    await pick('levin@example.test');

    expect(await screen.findByText('levin@example.test ist eingeladen und belegt damit einen Platz')).toBeTruthy();
    expect(invite).toHaveBeenCalledWith('levin@example.test');
    expect(api.giveSeat).not.toHaveBeenCalled();
  });

  it('gives one seat on a double click', async () => {
    let answer;
    const giveSeat = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
    setup({ api: { giveSeat } });
    await openPanel();
    const row = await screen.findByRole('button', { name: 'Platz an Alex Vorlage vergeben' });

    fireEvent.click(row);
    fireEvent.click(row);
    expect(giveSeat).toHaveBeenCalledTimes(1);

    answer({ status: 'seated' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says only that a person cannot take a seat', async () => {
    const giveSeat = vi.fn().mockRejectedValue(httpError(409, 'cannot_take_seat'));
    setup({ api: { giveSeat } });
    await openPanel();
    await pick('Alex Vorlage');

    expect((await screen.findByRole('alert')).textContent).toBe('Alex Vorlage kann keinen Platz nehmen');
  });

  it('says so and reloads when the last seat went in the meantime', async () => {
    const giveSeat = vi.fn().mockRejectedValue(httpError(409, 'team_full'));
    const { api } = setup({ teams: [byOwner(payerTeam()), byOwner(fullTeam())], api: { giveSeat } });
    await openPanel();
    await pick('Alex Vorlage');

    expect((await screen.findByRole('alert')).textContent).toBe('Inzwischen sind alle Plätze belegt');
    expect(api.getTeam).toHaveBeenCalledTimes(2);
    noButton('Platz vergeben');
  });

  it('reports a failure and keeps the way to try again', async () => {
    const giveSeat = vi.fn().mockRejectedValue(httpError(503, 'project_people_unavailable'));
    setup({ api: { giveSeat } });
    await openPanel();
    await pick('Alex Vorlage');

    expect((await screen.findByRole('alert')).textContent).toBe('Der Platz konnte nicht vergeben werden');
    expect(screen.getByRole('button', { name: 'Platz vergeben' }).disabled).toBe(false);
  });

  it('loads the people again after a failed load', async () => {
    const getTeamPeople = vi.fn()
      .mockRejectedValueOnce(httpError(503, 'project_people_unavailable'))
      .mockResolvedValue({ people: PEOPLE });
    setup({ api: { getTeamPeople } });
    const panel = await openPanel();
    await within(panel).findByText('Die Personen konnten nicht geladen werden');

    fireEvent.click(within(panel).getByRole('button', { name: 'Erneut versuchen' }));

    expect(await within(panel).findByRole('button', { name: 'Platz an Alex Vorlage vergeben' })).toBeTruthy();
  });

  it('takes a seat back after a question', async () => {
    const removeMember = vi.fn().mockResolvedValue({ status: 'removed' });
    setup({ teams: [byOwner(payerTeam()), byOwner(payerTeam({ members: [] }))], api: { removeMember } });
    await findRegion('Personen im Abo');

    fireEvent.click(screen.getByRole('button', { name: 'Jonas Beispiel: Platz entziehen' }));
    const question = screen.getByRole('dialog', { name: 'Platz entziehen?' });
    expect(content(question)).toContain('Jonas Beispiel bleibt in Ihren Projekten');
    expect(removeMember).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole('button', { name: 'Entziehen' }));

    await waitFor(() => expect(screen.queryByText('Jonas Beispiel')).toBeNull());
    expect(removeMember).toHaveBeenCalledWith(7);
  });

  it('withdraws an open seat invitation and reports a failure', async () => {
    const withdrawInvitation = vi.fn().mockRejectedValue(httpError(500, 'server_error'));
    setup({ api: { withdrawInvitation } });
    await findRegion('Personen im Abo');

    fireEvent.click(screen.getByRole('button', { name: 'lea@example.test: Platz entziehen' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Entziehen' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Der Platz konnte nicht entzogen werden');
    expect(withdrawInvitation).toHaveBeenCalledWith(31);
  });

  it('tells persons without a name or address apart, in the list and in the question', async () => {
    const members = [{ user_id: 7, name: '', email: '' }, { user_id: 9, name: '', email: null }];
    setup({ teams: [byOwner(payerTeam({ members, invitations: [] }))] });
    await findRegion('Personen im Abo');

    expect(screen.getByText('Person 7 ohne Namen')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Person 9 ohne Namen: Platz entziehen' }));
    expect(content(screen.getByRole('dialog'))).toContain('Person 9 ohne Namen bleibt');
  });
});

describe('failed renewal of the payer', () => {
  const failedPayerMe = () => {
    const answer = payerMe();
    answer.purchases = [{
      ...answer.purchases[0], period_end: '2026-11-03T00:00:00Z', renewal_failed_at: '2026-11-03T01:00:00Z', access_until: PERIOD_END,
    }];
    return answer;
  };

  it('BILL26-01 shows the payer the failed state in the subscription card and keeps the persons', async () => {
    setup({ me: failedPayerMe() });
    const card = await findRegion('Abo');

    expect(within(card).getByText('Zahlung fehlgeschlagen')).toBeTruthy();
    expect(content(card)).toContain('Zugang bis3. Januar 2099');
    expect(content(card)).not.toContain('Verlängert am');
    expect(within(card).getByRole('link', { name: 'Link' })).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Abo kündigen' })).toBeTruthy();
    expect(await findRegion('Personen im Abo')).toBeTruthy();
    expect(content(region('Guthaben'))).not.toMatch(/Gutschrift|Neue \d/);
  });

  it('BILL26-01 shows a holder of a seat nothing about the payment of the payer', async () => {
    setup({ me: holderMe(), teams: [byOwner(holderTeam())] });
    await findRegion('Guthaben');

    expect(document.body.textContent).not.toMatch(/Zahlung fehlgeschlagen|Zugang bis|link\.com/);
    expect(screen.queryByRole('link', { name: 'Link' })).toBeNull();
  });
});

describe('holder of a seat', () => {
  const setupHolder = (methods, teams = [byOwner(holderTeam()), byOwner(null)]) => setup({ me: holderMe(), teams, api: methods });

  it('sees who pays and where which tokens count, without a list of projects', async () => {
    setupHolder({});
    const seat = await findRegion('Platz');

    expect(within(seat).getByRole('heading').textContent).toBe('Platz im Abo von Maria Muster');
    const balance = region('Guthaben');
    expect(within(balance).getByText(`${formatCount(1450, 'de-CH')} Token`)).toBeTruthy();
    expect(within(balance).getByText('Zählt in den Projekten von Maria Muster.')).toBeTruthy();
    expect(within(balance).getByText(HOLDER_OWN)).toBeTruthy();
    expect(screen.queryByText('project/17')).toBeNull();
    // No offer of an own subscription, but tokens can be bought.
    noRegion('Abo wählen');
    expect(content(region('Eigenes Abo'))).toContain('Geben Sie dafür zuerst Ihren Platz zurück.');
    expect(within(region('Token kaufen')).getAllByRole('button', { name: /^Kaufen:/ })).toHaveLength(2);
    expect(screen.queryByText(/Token allein geben keinen Zugang/)).toBeNull();
    noRegion('Personen im Abo');
    noTeamWord();
  });

  it('gives the seat back after a question', async () => {
    const leaveTeam = vi.fn().mockResolvedValue({ status: 'left' });
    setupHolder({ leaveTeam });
    fireEvent.click(within(await findRegion('Platz')).getByRole('button', { name: 'Platz zurückgeben' }));
    const question = screen.getByRole('dialog', { name: 'Platz zurückgeben?' });
    expect(leaveTeam).not.toHaveBeenCalled();

    fireEvent.click(within(question).getByRole('button', { name: 'Zurückgeben' }));

    expect(await screen.findByText('Platz zurückgegeben')).toBeTruthy();
    await waitFor(() => noRegion('Platz'));
    expect(leaveTeam).toHaveBeenCalledTimes(1);
  });

  it('moves to the page heading after the own seat was given back', async () => {
    setupHolder({ leaveTeam: vi.fn().mockResolvedValue({ status: 'left' }) });
    fireEvent.click(within(await findRegion('Platz')).getByRole('button', { name: 'Platz zurückgeben' }));

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Zurückgeben' }));

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  it.each([
    ['the holder of a seat', holderMe, holderTeam, 'Sie haben schon einen Platz. Geben Sie ihn zuerst zurück, um die Einladung anzunehmen.'],
    ['a payer', payerMe, payerTeam, 'Sie bezahlen selbst ein Abo mit Plätzen. Annehmen ist erst möglich, wenn es beendet ist.'],
  ])('blocks "Annehmen" for %s with the seat hint', async (label, me, team, hint) => {
    setup({ me: me(), teams: [byOwner(team(), [receivedInvitationFixture({ can_accept: false })])] });
    const invitation = await findRegion('Einladung');

    expect(within(invitation).getByText(hint)).toBeTruthy();
    expect(within(invitation).getByRole('button', { name: 'Annehmen' }).disabled).toBe(true);
  });

  it('words the refusal of a full subscription as seats', async () => {
    const acceptInvitation = vi.fn().mockRejectedValue(httpError(409, 'team_full'));
    setup({
      me: meFixture({ catalogue: catalogue() }),
      teams: [byOwner(null, [receivedInvitationFixture()])],
      api: { acceptInvitation },
    });

    fireEvent.click(within(await findRegion('Einladung')).getByRole('button', { name: 'Annehmen' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Annehmen nicht möglich: alle Plätze sind belegt');
  });

  it('keeps the seat and says so when giving back fails', async () => {
    const leaveTeam = vi.fn().mockRejectedValue(httpError(500, 'server_error'));
    setupHolder({ leaveTeam });
    fireEvent.click(within(await findRegion('Platz')).getByRole('button', { name: 'Platz zurückgeben' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Zurückgeben' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Der Platz konnte nicht zurückgegeben werden');
    await waitFor(() => expect(within(region('Platz')).getByRole('button').disabled).toBe(false));
  });

  it('words a received invitation as a seat in the subscription of a person', async () => {
    const acceptInvitation = vi.fn().mockRejectedValue(httpError(409, 'already_in_team'));
    setup({ me: meFixture({ catalogue: catalogue() }), teams: [byOwner(null, [receivedInvitationFixture()])], api: { acceptInvitation } });
    const invitation = await findRegion('Einladung');
    expect(within(invitation).getByText('Platz im Abo von Maria Muster')).toBeTruthy();
    noTeamWord();

    fireEvent.click(within(invitation).getByRole('button', { name: 'Annehmen' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Annehmen nicht möglich: Sie haben schon einen Platz');
  });
});

describe('when own tokens count', () => {
  const grant = (origin, amount, remaining, expiresAt) => ({ source: 'package', origin, amount, remaining, expires_at: expiresAt });

  it('tells the payer once, beside the statement on expiry, also when the own tokens come in several parts', async () => {
    const grants = [grant('trial', 30, 12, PERIOD_END), grant('package', 500, 60, null)];
    const me = {
      ...payerMe(), trial: { state: 'active', ends_at: PERIOD_END, tokens_remaining: 12 }, balance: 72, tokens: { balance: 72, grants },
    };
    setup({ me });
    await findRegion('Personen im Abo');
    const balance = region('Guthaben');

    expect(within(balance).getByText('Token der Testphase')).toBeTruthy();
    expect(within(balance).getByText('Gekaufte Token')).toBeTruthy();
    expect(within(balance).getAllByText(PAYER_OWN)).toHaveLength(1);
    expect(within(balance).getByText('Verfallen am 3. Januar 2099')).toBeTruthy();
    expect(within(balance).getByText('Verfallen nicht.')).toBeTruthy();
    expect(within(balance).queryByText(HOLDER_OWN)).toBeNull();
    // Same meter: the sentence stands beside the statement on expiry.
    expect(within(balance).getByText(PAYER_OWN).parentElement).toBe(within(balance).getByText('Verfallen am 3. Januar 2099').parentElement);
  });

  it('tells the holder of a seat once, beside the statement on expiry', async () => {
    setup({ me: holderMe(), teams: [byOwner(holderTeam()), byOwner(null)] });
    await findRegion('Platz');
    const balance = region('Guthaben');

    expect(within(balance).getAllByText(HOLDER_OWN)).toHaveLength(1);
    expect(within(balance).getByText('Verfallen nicht.')).toBeTruthy();
    expect(within(balance).queryByText(PAYER_OWN)).toBeNull();
    expect(within(balance).getByText(HOLDER_OWN).parentElement).toBe(within(balance).getByText('Verfallen nicht.').parentElement);
  });

  it('puts the sentence on the first part with tokens when the first own part is empty', async () => {
    const me = {
      ...payerMe(),
      trial: { state: 'active', ends_at: PERIOD_END, tokens_remaining: 0 },
      balance: 60,
      tokens: { balance: 60, grants: [grant('package', 500, 60, null)] },
    };
    setup({ me });
    await findRegion('Personen im Abo');
    const balance = region('Guthaben');

    expect(within(balance).getByText('Token der Testphase')).toBeTruthy();
    expect(within(balance).getAllByText(PAYER_OWN)).toHaveLength(1);
    const bought = within(balance).getByText('Gekaufte Token').parentElement;
    expect(within(bought).getByText(PAYER_OWN)).toBeTruthy();
    expect(within(bought).getByText('Verfallen nicht.')).toBeTruthy();
  });

  it('tells the payer whose subscription is scheduled for cancellation', async () => {
    const me = {
      ...payerMe(),
      purchases: [{ id: 21, kind: 'team_monthly', status: 'cancel_scheduled', period_end: PERIOD_END, product_id: 'team-monthly' }],
    };
    setup({ me });
    await findRegion('Personen im Abo');

    expect(within(region('Guthaben')).getAllByText(PAYER_OWN)).toHaveLength(1);
  });

  it('says nothing without a shared balance: subscription for one person, payer without a pool figure', async () => {
    setup({ me: personalSubscriptionMe({ catalogue: catalogue() }), teams: [byOwner(null)] });
    await findRegion('Anderes Abo');
    expect(within(region('Guthaben')).queryByText(/nicht reicht/)).toBeNull();

    cleanup();
    setup({ teams: [byOwner(payerTeam({ pool_balance: undefined }))] });
    await findRegion('Personen im Abo');
    expect(within(region('Guthaben')).queryByText('Gemeinsames Guthaben')).toBeNull();
    expect(within(region('Guthaben')).queryByText(/nicht reicht/)).toBeNull();
  });

  it('says nothing for the parts of an older core', async () => {
    setup({ teams: [{ team: payerTeam(), invitations: [] }] });
    await within(await findRegion('Guthaben')).findByText('Gemeinsames Guthaben');
    expect(within(region('Guthaben')).queryByText(/nicht reicht/)).toBeNull();

    cleanup();
    setup({ me: holderMe(), teams: [{ team: memberTeamFixture({ name: 'Forschung Nord' }), invitations: [] }] });
    await findRegion('Team');
    // The region has its content before the absence counts.
    expect(within(await findRegion('Guthaben')).getAllByText(/Token/).length).toBeGreaterThan(0);
    expect(within(region('Guthaben')).queryByText(/nicht reicht/)).toBeNull();
  });
});

describe('note on access before the seat data are there', () => {
  const deferred = () => {
    let resolve;
    const promise = new Promise((done) => { resolve = done; });
    return { promise, resolve };
  };
  const hint = () => screen.queryByText(NEED_ANY, { selector: 'p' });

  it('shows the holder of a seat the note on the page and in the purchase only until the data are there', async () => {
    const answer = deferred();
    setup({ me: holderMe(), api: { getTeam: vi.fn(() => answer.promise) } });
    const packs = await findRegion('Token kaufen');
    expect(within(packs).getByText(NEED_ANY)).toBeTruthy();

    fireEvent.click(within(packs).getByRole('button', { name: 'Kaufen: 500 Token' }));
    expect(within(screen.getByRole('dialog')).getByText(NEED_ANY)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Zurück' }));

    answer.resolve(byOwner(holderTeam()));
    await findRegion('Platz');
    await waitFor(() => expect(hint()).toBeNull());
    expect(screen.queryByText(/Token allein geben keinen Zugang/)).toBeNull();
  });
});

describe('older core without projects by owner', () => {
  it('keeps the member card with name, projects and leaving', async () => {
    setup({ me: holderMe(), teams: [{ team: memberTeamFixture({ name: 'Forschung Nord' }), invitations: [] }] });
    const section = await findRegion('Team');

    expect(within(section).getByText('Forschung Nord')).toBeTruthy();
    expect(within(section).getByText('project/17')).toBeTruthy();
    expect(within(section).getByRole('button', { name: 'Team verlassen' })).toBeTruthy();
    noRegion('Platz');
    noRegion('Personen im Abo');
    // The team card already shows the shared balance there.
    expect(within(section).getByText('Gemeinsames Guthaben')).toBeTruthy();
    expect(screen.getAllByText('Gemeinsames Guthaben')).toHaveLength(1);
  });

  it('does not tell the payer that the shared balance counts in the own projects', async () => {
    setup({ teams: [{ team: payerTeam(), invitations: [] }] });
    const balance = await findRegion('Guthaben');

    await within(balance).findByText('Gemeinsames Guthaben');
    expect(within(balance).queryByText('Zählt in Ihren Projekten.')).toBeNull();
  });

  it('keeps "Team verwalten" for the payer', async () => {
    const onManageTeam = vi.fn();
    setup({ teams: [{ team: payerTeam(), invitations: [] }], onManageTeam });
    fireEvent.click(await screen.findByRole('button', { name: 'Team verwalten' }));

    expect(onManageTeam).toHaveBeenCalled();
    noRegion('Personen im Abo');
    noButton('Platz vergeben');
  });
});
