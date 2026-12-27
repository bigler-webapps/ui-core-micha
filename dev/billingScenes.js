// The subscription page's scenes of the prototype: `?fixture=<scene>#billing-subscription`. Persons, amounts and
// dates are the prototype's; the answers have the shapes of the core's app API.

const UNTIL = '2027-01-03T00:00:00Z';
const TRIAL_UNTIL = '2027-01-06T00:00:00Z';
const TRIAL_OVER = '2026-12-20T00:00:00Z';
const ENDED = '2026-12-03T00:00:00Z';

// Minor units.
const price = (chf, usd, eur) => ({ chf, usd, eur });
const row = (id, kind, name, prices, tokens, extra = {}) => ({
  id, kind, name, prices, tokens, features: [], duration_days: null, ...extra,
});
const CATALOGUE = [
  row('trial', 'trial', 'Testphase', price(0, 0, 0), 30, { duration_days: 14 }),
  row('personal-monthly', 'personal_monthly', 'Monatsabo Einzel', price(900, 1000, 900), 300),
  row('team-monthly', 'team_monthly', 'Monatsabo Team', price(3900, 4300, 3900), 1500, { max_members: 5 }),
  row('tokens-500', 'token_package', '500 Token', price(800, 900, 800), 500),
  row('tokens-2500', 'token_package', '2500 Token', price(3200, 3500, 3200), 2500),
];

export const SCENE_PRICE_LABELS = {
  standard: 'Standardmodell', top: 'Spitzenmodell', elevenlabs: 'ElevenLabs', speechmatics: 'Speechmatics',
};
const PRICE_CARD = {
  standard: { tokens_per_million_input: 200, tokens_per_million_output: 800 },
  top: { tokens_per_million_input: 500, tokens_per_million_output: 2000 },
};
const PRICE_CARD_AUDIO = {
  elevenlabs: { tokens_per_audio_second: 3 / 60 },
  speechmatics: { tokens_per_audio_second: 2 / 60 },
};

const member = (userId, name) => ({ user_id: userId, name, email: `${name.toLowerCase().replace(' ', '.')}@example.org` });
const invitation = (id, email) => ({ id, email, created_at: '2026-12-22T09:00:00Z' });
const person = (userId, name, extra = {}) => ({ ...member(userId, name), seat: false, invited: false, ...extra });

const grant = (origin, amount, remaining, expiresAt = null) => ({
  source: origin === 'package' ? 'package' : 'plan', origin, amount, remaining, expires_at: expiresAt,
});
const bought = (remaining) => grant('package', 500, remaining);

const purchase = (kind, status = 'active', periodEnd = UNTIL, extra = {}) => ({
  id: 11, kind, status, period_end: periodEnd,
  product_id: kind === 'team_monthly' ? 'team-monthly' : 'personal-monthly',
  currency: 'chf', amount_minor: kind === 'team_monthly' ? 3900 : 900, refunded_at: null, ...extra,
});

// A renewal that could not be collected: the period has ended, the access runs on until `accessUntil`.
const failedPurchase = (accessUntil) => purchase('personal_monthly', 'active', '2026-12-18T00:00:00Z', {
  renewal_failed_at: '2026-12-18T01:00:00Z', access_until: accessUntil,
});

const payerTeam = () => ({
  role: 'payer', name: 'Monatsabo Team', payer_name: 'Lina Exempel', period_end: UNTIL, pool_balance: 1140, max_members: 5,
  members: [member(2, 'Jonas Muster')], invitations: [invitation(31, 'noemi.vorlage@example.org')], projects: [],
});

// The team payer with a running subscription; other scenes change single parts of it.
const running = () => ({
  purchases: [purchase('team_monthly')],
  trial: { state: 'used' },
  grants: [bought(84)],
  team: payerTeam(),
  usage: null,
});

const withoutPlan = (grants, extra = {}) => ({ ...running(), purchases: [], grants, team: null, ...extra });

const SCENES = {
  abo: running,
  abovoll: () => {
    const state = running();
    state.team.members.push(member(3, 'Mia Muster'));
    state.team.invitations.push(invitation(32, 'nils.beispiel@example.org'));
    return state;
  },
  aboplatz: running,
  aboeinzel: () => ({
    ...running(),
    purchases: [purchase('personal_monthly')],
    grants: [grant('plan', 300, 190, UNTIL), bought(60)],
    team: null,
  }),
  abokuendigen: running,
  abozahlung: () => ({ ...SCENES.aboeinzel(), purchases: [failedPurchase('2027-01-02T00:00:00Z')] }),
  abozahlungende: () => ({ ...SCENES.aboeinzel(), purchases: [failedPurchase('2026-12-20T00:00:00Z')] }),
  abozahlungkuendigen: () => SCENES.abozahlung(),
  abogekuendigt: () => ({ ...running(), purchases: [purchase('team_monthly', 'cancel_scheduled')] }),
  abobeendet: () => ({ ...withoutPlan([bought(60)]), purchases: [purchase('personal_monthly', 'ended', ENDED)] }),
  abotestende: () => withoutPlan([bought(12)], { trial: { state: 'used', ends_at: TRIAL_OVER } }),
  abomitglied: () => withoutPlan([bought(84)], {
    team: { role: 'member', name: 'Monatsabo Team', payer_name: 'Jonas Muster', pool_balance: 1140, projects: [] },
  }),
  aboneu: () => withoutPlan([], { trial: { state: 'available' } }),
  abotest: () => withoutPlan([grant('trial', 30, 12, TRIAL_UNTIL)], {
    trial: { state: 'active', ends_at: TRIAL_UNTIL, tokens_remaining: 12 },
  }),
  abowahl: () => SCENES.abotest(),
  kaufen: running,
  kaufenteam: () => SCENES.aboneu(),
  kauffehler: () => SCENES.aboneu(),
  zahlung: running,
  zahlungfehler: running,
  nutzung: () => withoutPlan([], {
    trial: { state: 'used' },
    usage: { group: 'privileged', cap_usd: 50, used_usd: 12.5, remaining_usd: 37.5, pays_with_tokens: false },
  }),
};

export const SCENE_NAMES = Object.keys(SCENES);
export const isScene = (name) => SCENE_NAMES.includes(name);

/** What is opened after loading, as a person would: `seat`, `cancel`, or the name of the product to buy. */
export const SCENE_OPENS = {
  aboplatz: 'seat', abokuendigen: 'cancel', abozahlungkuendigen: 'cancel', abowahl: 'Monatsabo Einzel', kaufen: '500 Token',
  kaufenteam: 'Monatsabo Team', kauffehler: 'Monatsabo Team',
};

/** The text key of the button a person presses in the opened dialog, for a scene that shows the outcome. */
export const SCENE_PRESSES = { kauffehler: 'Billing.BUY_CONTINUE' };

/** The status of the payment attempt the page finds after returning from the payment page. */
export const SCENE_PAYMENT = { zahlung: 'open', zahlungfehler: 'failed' };

/** An in-memory core for one scene; writes change it for this page load. */
export function createSceneApi(name) {
  const state = structuredClone(SCENES[name]());
  let sequence = 100;
  const people = [
    person(2, 'Jonas Muster', { seat: true }),
    person(3, 'Mia Muster'),
    person(4, 'Alex Beispiel'),
    person(5, 'Sam Muster'),
    { user_id: null, email: 'levin.vorlage@example.org', name: '', seat: false, invited: true },
  ];
  const me = () => {
    const balance = state.grants.reduce((total, entry) => total + entry.remaining, 0);
    return {
      usage_state: state.usage ?? { group: 'user', cap_usd: 0, used_usd: 0, remaining_usd: 0, pays_with_tokens: true },
      balance,
      purchases: state.purchases,
      trial: state.trial,
      effective: { plan: state.purchases[0]?.product_id ?? null },
      catalogue: CATALOGUE,
      price_card: PRICE_CARD,
      price_card_audio: PRICE_CARD_AUDIO,
      tokens: { balance, grants: state.grants },
    };
  };
  const setStatus = (status) => {
    state.purchases = state.purchases.map((entry) => ({ ...entry, status }));
    return state.purchases[0];
  };
  const answer = (value) => Promise.resolve(structuredClone(value));
  return {
    getMe: () => answer(me()),
    getTeam: () => answer({ projects_by_owner: true, team: state.team, invitations: [] }),
    getTeamPeople: () => answer({
      people: people.map((entry) => ({
        ...entry,
        seat: entry.seat || Boolean(state.team?.members.some((row_) => row_.user_id === entry.user_id)),
      })),
    }),
    giveSeat: (userId) => {
      const found = people.find((entry) => entry.user_id === userId);
      state.team.members.push({ user_id: found.user_id, name: found.name, email: found.email });
      return answer({ status: 'seated' });
    },
    invite: (email) => {
      state.team.invitations.push(invitation(sequence += 1, email));
      return answer({ status: 'invited' });
    },
    removeMember: (userId) => {
      state.team.members = state.team.members.filter((entry) => entry.user_id !== userId);
      const found = people.find((entry) => entry.user_id === userId);
      if (found) found.seat = false;
      return answer({ status: 'removed' });
    },
    withdrawInvitation: (id) => {
      state.team.invitations = state.team.invitations.filter((entry) => entry.id !== id);
      return answer({ status: 'withdrawn' });
    },
    leaveTeam: () => {
      state.team = null;
      return answer({ status: 'left' });
    },
    cancelPurchase: () => answer(setStatus('cancel_scheduled')),
    resumePurchase: () => answer(setStatus('active')),
    startTrial: () => {
      state.trial = { state: 'active', ends_at: TRIAL_UNTIL, tokens_remaining: 30 };
      state.grants = [...state.grants, grant('trial', 30, 30, TRIAL_UNTIL)];
      return answer(state.trial);
    },
    startCheckout: () => (name === 'kauffehler'
      ? Promise.reject(new Error('The payment could not be started.'))
      : answer({ url: 'https://checkout.stripe.com/harness', attempt: { reference: 'harness-scene' } })),
    resolveCheckoutAttempt: (reference) => answer({ attempt: { reference, status: SCENE_PAYMENT[name] ?? 'open' } }),
  };
}
