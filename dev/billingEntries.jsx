import { useEffect, useMemo, useState } from 'react';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { Box, useMediaQuery } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';

import { OperatorOverview } from '../src/billing/OperatorOverview';
import { SubscriptionPage } from '../src/billing/SubscriptionPage';
import { TeamManagement } from '../src/billing/TeamManagement';
import { UserListComponent } from '../src/components/UserListComponent';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { createAppTheme } from '../src/theme/createAppTheme';
import { SCENE_OPENS, SCENE_PAYMENT, SCENE_PRESSES, SCENE_PRICE_LABELS, createSceneApi, isScene } from './billingScenes';
import { setHarnessUsers } from './mockTransport';

// The billing surfaces with the synthetic actors of the prototype. The mocked answers have the shapes of
// the core's app API and live in memory for one page load. Query: `rolle`, `zustand`, `fehler`,
// `waehrung`, `dialog`, `ausgeloest=1`, `entwurf`, `q`, for example `?waehrung=USD#billing-subscription`.
// The subscription page's prototype scenes (seats by project owner) open with `?fixture=<scene>`, see
// `billingScenes.js`.

const billingI18n = i18next.createInstance();
billingI18n.init({
  lng: 'de-CH',
  fallbackLng: 'de',
  resources: { de: { translation: Object.fromEntries(Object.entries(createUiCoreTranslations({ germanVariant: 'informal' })).map(([key, value]) => [key, value.de])) } },
  interpolation: { escapeValue: false },
});
const t = (key, values) => billingI18n.t(key, values);
const MAANA_THEME = createAppTheme({ palette: { mode: 'light', primary: { main: '#3D5A99' } } });
const PAGE_SX = { maxWidth: 900, mx: 'auto', py: 3 };

const PERIOD_END = '2027-01-03T00:00:00Z';
const PAST_PERIOD_END = '2026-12-03T00:00:00Z';
const REFUNDED_ON = '2026-12-05T00:00:00Z';
const TRIAL_END = '2027-01-04T00:00:00Z';

// Minor units, as the core delivers them: 900 is 9.00.
const price = (chf, usd, eur) => ({ chf, usd, eur });
const offer = (id, kind, name, prices, tokens, features = [], durationDays = null) => ({
  id, kind, name, prices, tokens, features, duration_days: durationDays,
});
const FEATURE_LABELS = { ai_chat: 'KI-Chat', transcription: 'Transkription', data_export: 'Datenexport' };
const CATALOGUE = [
  offer('trial', 'trial', 'Testphase', price(0, 0, 0), 30, [], 14),
  offer('personal-monthly', 'personal_monthly', 'Monatsabo Einzel', price(900, 1100, 900), 300, Object.keys(FEATURE_LABELS)),
  offer('team-monthly', 'team_monthly', 'Monatsabo Team', price(3900, 4800, 3900), 2000, Object.keys(FEATURE_LABELS)),
  offer('tokens-500', 'token_package', '500 Token', price(800, 1000, 850), 500),
  offer('tokens-2500', 'token_package', '2500 Token', price(3200, 4000, 3400), 2500),
];
const PRICE_LABELS = {
  'text-standard': 'Assistent, Standard', 'text-small': 'Assistent, klein', speechmatics: 'Speechmatics', elevenlabs: 'ElevenLabs',
};
// 60 and 90 tokens for 30 minutes.
const PRICE_CARD_AUDIO = {
  speechmatics: { usd_per_audio_second: 0.0000667, tokens_per_audio_second: 60 / 1800 },
  elevenlabs: { usd_per_audio_second: 0.0001, tokens_per_audio_second: 90 / 1800 },
};
const PRICE_CARD = {
  'text-standard': { usd_per_million_input: 3, usd_per_million_output: 15, tokens_per_million_input: 300, tokens_per_million_output: 1500 },
  'text-small': { usd_per_million_input: 0.25, usd_per_million_output: 1.25, tokens_per_million_input: 25, tokens_per_million_output: 125 },
  'audio-transcribe': null,
};

// id, first name, last name, email, group
const PEOPLE = [
  [1, 'Sven', 'Operator', 'sven.operator@example.org', 'operator'],
  [2, 'Maria', 'Muster', 'maria.muster@example.org', 'user'],
  [3, 'Jonas', 'Beispiel', 'jonas@example.org', 'user'],
  [4, 'Lea', 'Probe', 'lea.probe@example.org', 'user'],
  [5, 'Tina', 'Privileg', 'tina.privileg@example.org', 'privileged'],
  [6, 'Paul', 'Test', 'paul.test@example.org', 'user'],
  [7, 'Nora', 'Demo', 'nora.demo@example.org', 'user'],
  [8, 'Nele', 'Probe', 'nele.probe@example.org', 'user'],
  [9, 'Ben', 'Muster', 'ben.muster@example.org', 'user'],
];
const SUPERUSER = { id: 1, is_superuser: true };
// The user list reads its rows from the harness transport (`get /api/users/` in mockTransport.jsx).
setHarnessUsers(PEOPLE.map(([id, firstName, lastName, email, group]) => ({
  id, first_name: firstName, last_name: lastName, username: email, email, is_superuser: group === 'operator',
})));

const ACTORS = {
  neu: {},
  einzel: { grants: [[150, PERIOD_END], [62, null]], subscription: 'personal_monthly', used: 3.2 },
  zahler: { grants: [[212, null]], subscription: 'team_monthly', used: 3.2 },
  mitglied: { grants: [[140, null]], used: 1.1 },
  eingeladen: { grants: [[140, null]], used: 0.8 },
  privilegiert: { group: 'privileged', cap: 50, used: 12.4 },
  operator: { group: 'operator', cap: 100, used: 31.75 },
};

const PROJECTS = [
  { ref: 'project/1', name: 'Projekt Imara' },
  { ref: 'project/2', name: 'Pflege im Alltag' },
  { ref: 'project/3', name: 'Interviews Süd' },
];
const projectName = (ref) => PROJECTS.find((project) => project.ref === ref)?.name ?? ref;
const teamMember = (id) => {
  const [userId, firstName, lastName, email] = PEOPLE.find((person) => person[0] === id);
  return { user_id: userId, name: `${firstName} ${lastName}`, email };
};
const payerTeam = (overrides) => ({
  role: 'payer', name: 'Forschung Nord', own_name: 'Forschung Nord', period_end: PERIOD_END,
  payer_name: 'Maria Muster', pool_balance: 1140, max_members: 5,
  members: [teamMember(3)], invitations: [{ id: 31, email: 'lea.probe@example.org', created_at: '2026-12-20T09:00:00Z' }],
  projects: ['project/1'], ...overrides,
});
const memberTeam = (overrides) => ({
  role: 'member', name: 'Forschung Nord', payer_name: 'Maria Muster', pool_balance: 1140, projects: ['project/1'], ...overrides,
});
const otherTeam = () => memberTeam({ name: 'Studie Süd', payer_name: 'Ben Muster', pool_balance: 1500, projects: [] });

const readQuery = () => {
  const query = new URLSearchParams(window.location.search);
  const value = (name) => query.get(name) ?? '';
  return {
    rolle: value('rolle') || 'neu', zustand: value('zustand'), fehler: value('fehler'), waehrung: value('waehrung').toLowerCase(),
    dialog: value('dialog'), triggered: value('ausgeloest') === '1', draft: value('entwurf'), q: value('q'),
    fixture: isScene(value('fixture')) ? value('fixture') : '',
  };
};

// The first attempt of the armed action fails and the retry succeeds. Calls of the same tick fail
// together, because StrictMode runs a loading effect twice.
function createFailures(action) {
  let armed = action;
  const fails = (name) => {
    if (armed !== name) return false;
    setTimeout(() => { armed = ''; }, 0);
    return true;
  };
  const reject = (status = 500, detail = 'failed') => { throw { response: { status, data: { detail } } }; };
  const guard = (name) => { if (fails(name)) reject(); };
  return { fails, reject, guard };
}

function createWorld({ rolle, zustand, fehler }) {
  const actor = ACTORS[rolle] ?? ACTORS.neu;
  const { fails, reject, guard } = createFailures(fehler);
  const group = actor.group ?? 'user';
  const cap = actor.cap ?? 10;
  const used = zustand === 'deckel' ? cap : actor.used ?? 0.4;
  const sells = zustand !== 'keine-angebote';
  const purchase = (id, kind, status = 'active') => ({
    id, kind, status, period_end: PERIOD_END, product_id: kind === 'team_monthly' ? 'team-monthly' : 'personal-monthly',
    currency: 'chf', amount_minor: kind === 'team_monthly' ? 3900 : 900, refunded_at: null,
  });
  let sequence = 100;
  let trial = rolle === 'neu' ? { state: 'available' } : { state: 'used' };
  let grants = (actor.grants ?? []).map(([remaining, date]) => ({ remaining, expires_at: date }));
  let purchases = actor.subscription ? [purchase(11, actor.subscription)] : [];
  let team = null;
  let invitations = [];

  if (zustand === 'testphase') {
    trial = { state: 'active', ends_at: TRIAL_END, tokens_remaining: 51 };
    grants = [{ remaining: 51, expires_at: TRIAL_END }];
  }
  if (zustand === 'genutzt') {
    trial = { state: 'used' };
    grants = [{ remaining: 40, expires_at: null }];
  }
  if (zustand === 'gekuendigt') purchases = purchases.map((row) => ({ ...row, status: 'cancel_scheduled' }));
  if (zustand === 'beendet' || zustand === 'erstattet') {
    const status = zustand === 'beendet' ? 'ended' : 'refunded';
    purchases = purchases.map((row) => ({
      ...row, status, period_end: zustand === 'beendet' ? PAST_PERIOD_END : REFUNDED_ON,
      refunded_at: zustand === 'erstattet' ? REFUNDED_ON : null,
    }));
    grants = zustand === 'beendet' ? [{ remaining: 12, expires_at: null }] : [];
  }
  if (zustand === 'aufgebraucht') grants = [];

  const pool = zustand === 'pool-leer' ? { pool_balance: 0 } : {};
  if (rolle === 'zahler') {
    team = payerTeam(pool);
    if (zustand === 'leer') Object.assign(team, { members: [], invitations: [] });
    if (zustand === 'voll') team.members.push(teamMember(8), teamMember(9));
  }
  if (rolle === 'mitglied') team = memberTeam(pool);
  if (rolle === 'eingeladen') {
    if (zustand === 'einl-mitglied') team = otherTeam();
    if (zustand === 'einl-zahler') {
      team = payerTeam({ name: 'Team Lea', payer_name: 'Lea Probe', pool_balance: 2000, members: [], invitations: [], projects: [] });
      purchases = [purchase(11, 'team_monthly')];
    }
    invitations = [{ id: 41, team_name: 'Forschung Nord', payer_name: 'Maria Muster', period_end: PERIOD_END, can_accept: !team }];
  }

  const me = () => {
    const balance = grants.reduce((total, grant) => total + grant.remaining, 0);
    return {
      usage_state: { group, cap_usd: cap, used_usd: used, remaining_usd: cap - used, pays_with_tokens: group === 'user' && sells },
      balance,
      purchases,
      trial,
      catalogue: sells ? CATALOGUE : [],
      price_card: PRICE_CARD,
      price_card_audio: PRICE_CARD_AUDIO,
      tokens: { balance, grants },
    };
  };
  const setStatus = (id, status) => {
    purchases = purchases.map((row) => (row.id === id ? { ...row, status } : row));
    return purchases.find((row) => row.id === id);
  };
  const activate = (product) => {
    if (product.kind === 'token_package') {
      grants = [...grants, { remaining: product.tokens, expires_at: null }];
      return;
    }
    purchases = [purchase(sequence += 1, product.kind), ...purchases];
    if (product.kind === 'team_monthly') team = payerTeam({ name: 'Team Demo', payer_name: 'Nora Demo', pool_balance: product.tokens, members: [], invitations: [], projects: [] });
    else grants = [...grants, { remaining: product.tokens, expires_at: PERIOD_END }];
  };
  const attempt = (productId, status) => ({
    reference: 'harness-checkout', context: 'billing', plan_key: productId, status,
    created_at: '2026-12-22T09:00:00Z', expires_at: '2026-12-23T09:00:00Z',
  });
  const bind = (projectRef, bound) => {
    guard('binden');
    const others = team.projects.filter((ref) => ref !== projectRef);
    team = { ...team, projects: bound ? [...others, projectRef] : others };
    return { project_ref: projectRef, bound };
  };

  return {
    getMe: async () => {
      guard('laden');
      return structuredClone(me());
    },
    getTeam: async () => structuredClone({ team, invitations }),
    renameTeam: async (name) => {
      guard('umbenennen');
      team = { ...team, own_name: name || null, name: name || 'Monatsabo Team' };
      return { name: team.name };
    },
    startTrial: async () => {
      guard('testphase');
      trial = { state: 'active', ends_at: TRIAL_END, tokens_remaining: 30 };
      grants = [...grants, { remaining: 30, expires_at: TRIAL_END }];
      return trial;
    },
    cancelPurchase: async (id) => {
      guard('kuendigen');
      return setStatus(id, 'cancel_scheduled');
    },
    resumePurchase: async (id) => {
      guard('wiederaufnehmen');
      return setStatus(id, 'active');
    },
    startCheckout: async ({ productId }) => {
      const product = CATALOGUE.find((row) => row.id === productId);
      if (fails('bereits-abonniert')) {
        activate(product);
        reject(409, 'already_subscribed');
      }
      guard('checkout');
      activate(product);
      return { url: 'https://checkout.stripe.com/harness', attempt: attempt(productId, 'open') };
    },
    resolveCheckoutAttempt: async () => ({ url: null, attempt: attempt('personal-monthly', 'paid') }),
    invite: async (email) => {
      guard('einladen');
      team = { ...team, invitations: [...team.invitations, { id: sequence += 1, email, created_at: '2026-12-22T09:00:00Z' }] };
      return { status: 'invited' };
    },
    withdrawInvitation: async (id) => {
      guard('zurueckziehen');
      team = { ...team, invitations: team.invitations.filter((row) => row.id !== id) };
      return { status: 'withdrawn' };
    },
    acceptInvitation: async () => {
      if (fails('annehmen')) {
        invitations = [];
        reject(410, 'invitation_gone');
      }
      if (fails('beitritt')) {
        team = otherTeam();
        invitations = invitations.map((row) => ({ ...row, can_accept: false }));
        reject(409, 'already_in_team');
      }
      team = memberTeam();
      invitations = [];
      return { status: 'accepted' };
    },
    declineInvitation: async (id) => {
      invitations = invitations.filter((row) => row.id !== id);
      return { status: 'declined' };
    },
    removeMember: async (userId) => {
      guard('entfernen');
      team = { ...team, members: team.members.filter((row) => row.user_id !== userId) };
      return { status: 'removed' };
    },
    leaveTeam: async () => {
      guard('verlassen');
      team = null;
      invitations = invitations.map((row) => ({ ...row, can_accept: true }));
      return { status: 'left' };
    },
    bindProject: async (projectRef) => bind(projectRef, true),
    unbindProject: async (projectRef) => bind(projectRef, false),
  };
}

// `dialog`, `entwurf`, `q` and `ausgeloest=1` are reached the way a person would reach them: each step
// runs once its control is there.
function useSteps(steps) {
  useEffect(() => {
    let index = 0;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (index >= steps.length || tries > 100) clearInterval(timer);
      else if (steps[index]()) {
        index += 1;
        tries = 0;
      }
    }, 50);
    return () => clearInterval(timer);
  }, [steps]);
}

const press = (find) => () => {
  const control = find();
  if (!control || control.disabled) return false;
  control.click();
  return true;
};
const type = (selector, text) => () => {
  const input = document.querySelector(selector);
  if (!input || input.disabled) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
};
const byText = (scope, text, selector = 'button') => Array.from(scope?.querySelectorAll(selector) ?? []).find((node) => node.textContent === text);
const section = (titleKey) => document.querySelector(`section[aria-label="${t(titleKey)}"]`);
const inSection = (titleKey, labelKey) => press(() => byText(section(titleKey), t(labelKey)));
const inDialog = (labelKey) => press(() => byText(document.querySelector('[role="dialog"]'), t(labelKey)));
const named = (labelKey, values) => press(() => document.querySelector(`button[aria-label="${t(labelKey, values)}"]`));
// An offer's button is named after its product ("Abonnieren: Monatsabo Einzel").
const offerButton = (name) => press(() => ['Billing.PLANS_TITLE', 'Billing.PACKS_TITLE']
  .flatMap((key) => Array.from(section(key)?.querySelectorAll('button[aria-label]') ?? []))
  .find((node) => node.getAttribute('aria-label').endsWith(name)) ?? null);

function sceneSteps(fixture) {
  const opens = SCENE_OPENS[fixture];
  if (!opens) return [];
  if (opens === 'seat') return [press(() => document.querySelector(`button[aria-label="${t('Billing.SEAT_GIVE')}"]`))];
  if (opens === 'cancel') return [inSection('Billing.SUB_CARD', 'Billing.SUB_CANCEL')];
  const steps = [offerButton(opens)];
  if (SCENE_PRESSES[fixture]) steps.push(inDialog(SCENE_PRESSES[fixture]));
  return steps;
}

const OFFER_DIALOGS = { 'kaufen-einzel': 'Monatsabo Einzel', 'kaufen-team': 'Monatsabo Team', 'kaufen-p1': '500 Token' };
const TRIGGERS = {
  testphase: ['Billing.TRIAL_TITLE', 'Billing.TRIAL_START'],
  wiederaufnehmen: ['Billing.SUB_CARD', 'Billing.SUB_RESUME'],
  annehmen: ['Billing.INVITE_TITLE', 'Billing.INVITE_ACCEPT'],
  beitritt: ['Billing.INVITE_TITLE', 'Billing.INVITE_ACCEPT'],
};

function subscriptionSteps({ zustand, fehler, dialog, triggered }) {
  const steps = [];
  const leaves = zustand === 'ausgetreten' || (triggered && (fehler === 'verlassen' || (!fehler && zustand === 'einl-mitglied')));
  if (leaves) steps.push(inSection('Billing.TEAM_SECTION_TITLE', 'Billing.TEAM_LEAVE'));
  const checkout = fehler === 'checkout' || fehler === 'bereits-abonniert';
  let opened = dialog;
  if (!opened && triggered && fehler === 'kuendigen') opened = 'kuendigen';
  if (!opened && triggered && checkout) opened = 'kaufen-einzel';
  if (opened === 'kuendigen') steps.push(inSection('Billing.SUB_CARD', 'Billing.SUB_CANCEL'));
  if (OFFER_DIALOGS[opened]) steps.push(offerButton(OFFER_DIALOGS[opened]));
  if (!triggered) return steps;
  if (fehler === 'kuendigen') steps.push(inDialog('Billing.SUB_CANCEL'));
  if (checkout) steps.push(inDialog('Billing.BUY_CONTINUE'));
  if (TRIGGERS[fehler]) steps.push(inSection(...TRIGGERS[fehler]));
  return steps;
}

function teamSteps({ fehler, draft, triggered }) {
  const address = draft || (triggered && fehler === 'einladen' ? 'neu@example.org' : '');
  const steps = address ? [type('input[type="email"]', address)] : [];
  if (!triggered) return steps;
  if (fehler === 'einladen' || (draft && !fehler)) steps.push(press(() => byText(document, t('Billing.TEAM_INVITE'))));
  if (fehler === 'entfernen') steps.push(named('Billing.TEAM_REMOVE_NAMED', { name: 'Jonas Beispiel' }));
  if (fehler === 'zurueckziehen') steps.push(named('Billing.TEAM_WITHDRAW_NAMED', { email: 'lea.probe@example.org' }));
  if (fehler === 'binden') steps.push(named('Billing.TEAM_BIND_NAMED', { name: 'Pflege im Alltag' }));
  return steps;
}

function userSteps({ fehler, q, triggered }) {
  const steps = q ? [type(`input[placeholder="${t('UserList.SEARCH_PLACEHOLDER')}"]`, q)] : [];
  if (!triggered || fehler !== 'gruppe') return steps;
  steps.push(() => {
    const row = Array.from(document.querySelectorAll('tbody tr')).find((node) => node.textContent.includes('Tina Privileg'));
    const select = row?.querySelector('[role="combobox"]');
    select?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    return Boolean(select);
  });
  steps.push(press(() => byText(document, t('Billing.GROUP_USER'), '[role="option"]')));
  return steps;
}

function Maana({ children }) {
  return <I18nextProvider i18n={billingI18n}><ThemeProvider theme={MAANA_THEME}>{children}</ThemeProvider></I18nextProvider>;
}

// A reference left by an earlier visit would show a payment status that this page load knows nothing about.
const forgetCheckout = () => {
  try {
    window.sessionStorage.removeItem('ucm.billing.checkoutAttempt');
  } catch {
    // Without storage nothing was remembered.
  }
};

const rememberCheckout = (reference) => {
  try {
    window.sessionStorage.setItem('ucm.billing.checkoutAttempt', reference);
  } catch {
    // Without storage the payment scenes show no banner.
  }
};

function SubscriptionEntry() {
  const [query] = useState(readQuery);
  const [api] = useState(() => {
    forgetCheckout();
    if (query.fixture in SCENE_PAYMENT) rememberCheckout('harness-scene');
    return query.fixture ? createSceneApi(query.fixture) : createWorld(query);
  });
  const [visit, setVisit] = useState(0);
  useSteps(useMemo(() => (query.fixture ? sceneSteps(query.fixture) : subscriptionSteps(query)), [query]));
  return (
    <Maana>
      {/* Instead of leaving for the payment page, the page mounts again as on the return from it. */}
      <SubscriptionPage
        key={visit}
        api={api}
        back={{ href: '#billing-subscription' }}
        defaultCurrency={['usd', 'eur'].includes(query.waehrung) ? query.waehrung : 'chf'}
        legal={{
          seller: 'Beispiel AG, Basel',
          termsHref: '#billing-subscription',
          privacyHref: '#billing-subscription',
          cancellationHref: '#billing-subscription',
        }}
        tokenPriceLabels={query.fixture ? SCENE_PRICE_LABELS : PRICE_LABELS}
        projectLabel={projectName}
        onManageTeam={() => window.location.assign(`${window.location.pathname}?rolle=zahler#billing-team`)}
        navigate={() => setVisit((current) => current + 1)}
      />
    </Maana>
  );
}

function TeamEntry() {
  const [query] = useState(readQuery);
  const [api] = useState(() => createWorld({ ...query, rolle: 'zahler' }));
  const [me, setMe] = useState(null);
  useEffect(() => { void api.getMe().then(setMe, () => {}); }, [api]);
  useSteps(useMemo(() => teamSteps(query), [query]));
  return (
    <Maana>
      <TeamManagement api={api} me={me} payerEmail="nora.demo@example.test" projects={PROJECTS} onOpenProject={() => {}} sx={PAGE_SX} />
    </Maana>
  );
}

function createGroupApi(fehler) {
  const { guard } = createFailures(fehler);
  const groups = Object.fromEntries(PEOPLE.map(([id, , , , group]) => [id, group]));
  return {
    listGroups: async () => ({ ...groups }),
    setGroup: async (userId, group) => {
      guard('gruppe');
      groups[userId] = group;
      return { user_id: userId, group };
    },
  };
}

function UsersEntry() {
  const [query] = useState(readQuery);
  const [groupApi] = useState(() => createGroupApi(query.fehler));
  const compact = useMediaQuery('(max-width:599.95px)');
  useSteps(useMemo(() => userSteps(query), [query]));
  return (
    <Maana>
      <Box sx={PAGE_SX}>
        <UserListComponent currentUser={SUPERUSER} groupApi={groupApi} compact={compact} showNewColumn={false} showSuccessfulLoginColumn={false} showRoleColumn={false} showDeleteAction={false} />
      </Box>
    </Maana>
  );
}

const operatorOverviewData = { app: 'demo', month: '2026-10', accounts: { active: 42, by_source: { subscription: { monthly: 20, yearly: 9 }, team_seat: 8 } }, subscriptions: { new: 6, ended: 2 }, team: { packages_active: 2, packages_sold: 1, seats_total: 12, seats_used: 8 }, token_packages: { sold: 4, tokens: 400000 }, tokens: { granted: 1200000, used: 830000, expired: 40000 }, ai_cost: { calls: 1830, usd_micros: 21450000, by_model: [{ provider: 'openai', model: 'gpt-6', calls: 1200, usd_micros: 15000000, input_tokens: 900000, output_tokens: 300000, cache_tokens: 0 }, { provider: 'anthropic', model: 'sonnet-5-5', calls: 630, usd_micros: 6450000, input_tokens: 500000, output_tokens: 120000, cache_tokens: 10000 }], usd_micros_per_used_token: 25843 } };
const operatorApi = { getOperatorOverview: async () => operatorOverviewData };

function OperatorEntry() {
  return <Maana><Box sx={PAGE_SX}><OperatorOverview api={operatorApi} /></Box></Maana>;
}

export const billingEntries = [
  { id: 'billing-subscription', label: 'Billing / Subscription page', Component: SubscriptionEntry, fullViewport: true },
  { id: 'billing-team', label: 'Billing / Team management', Component: TeamEntry, fullViewport: true },
  { id: 'billing-users', label: 'Billing / User list with groups', Component: UsersEntry, fullViewport: true },
  { id: 'billing-operator', label: 'Billing / Operator overview', Component: OperatorEntry, fullViewport: true },
];
