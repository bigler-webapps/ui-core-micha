# ui-core-micha

## Development harness

Run `pnpm dev` to open the local Vite harness. It mounts entries with the package's MUI theme, `react-i18next`, a memory router, and fixture-backed REST/realtime transport. Use the controls to change theme and viewport.

To add an entry, create a small component in `dev/entries.jsx` and append it to `entries`. It may be a complete surface or one standalone component. Keep fixtures and transport behaviour in `dev/`, never in `src/`: the harness is not part of the published package.

## Internationalization

Spread `uiCoreTranslations` into the default i18n namespace as the supported aggregate; per-feature translation exports remain available to selective apps that accept responsibility for pairing every adopted feature with its bundle.

## Sign-in pages

The sign-in, registration and password pages share one card. To put the app's logo on it, give `AuthProvider` the
optional `logo` prop, a URL or a React node: `<AuthProvider logo="/logo.svg">`. Without it the title stands alone.
Opening an account with Google needs django-core-micha 5.9.0 or newer; with an older server the button shows where
registration is open and Google is on, but opens no account.
The harness shows the pages at `?fixture=login#account-signin`.

### When it could not be checked who is signed in (since 5.25.0)

A 401 or 403 to the question "who is signed in" means that nobody is. Any other failure (no answer, 429, another
status) means that it is not known: `user` is `null`, so protected pages stay closed, and `LoginPage` shows a message
with a way to try again instead of the form (`?fixture=ungeprueft`, `zuviel`, `prueft`). "Anmelden" below it always
leads to the form. After a successful new attempt the person goes to `?next=`, otherwise to the router state `from`
(a location or a path) that the app handed over, otherwise to `/`. Embedded `LoginContent` and public pages do not
change.

An app with a sign-in page of its own reads two values of `AuthContext`:

- `sessionUnchecked`: `null`, `'rate_limited'` (429) or `'unreachable'` (every other failure). It ends with a sign-in,
  a sign-out, a successful `refreshUser` or a new attempt that gets an answer.
- `recheckSession()`: asks once, never by itself, and resolves with `'signed_in'`, `'signed_out'`, `'unchecked'` (it
  failed again) or `'outdated'` (a newer sign-in or sign-out happened meanwhile).

## My account (opt-in)

`MyAccountPage` shows everything a person sets for themself: name, password, two-step confirmation, passkeys,
Google and Microsoft, notifications, privacy and the app's own rows. `AccountPage` stays for managing other people.
Its props are `appName`, `appRows`, `profileContent`, `notifications` and `showProfileStatements`; each topic
(`Account...Settings`) and the language hook `useAccountLanguage` are exported on their own. The guide for moving an
app over is in `CHANGELOG.md` under 5.3.0. The harness shows it at `?fixture=start#account-self`.

`showProfileStatements` (default `true`) shows the privacy and cookie statement texts, collapsed, in the opened
profile of an app without a `PrivacyProvider`. `false` hides them and makes no request.

## Push on this device (since 5.24.0)

A device shows push messages only of the account that uses it; apps need no code for it, `AuthProvider` does it.

- **Sign-out** (`logout` of the context): the account no longer lists the device, the browser drops its push
  subscription and the messages of the app still shown on the device are closed. This runs before the request that
  ends the session, which starts at most two seconds after the sign-out. It never fails the sign-out and shows no
  message; it needs no network for the browser part and no service worker (an app without one is left alone).
- **Same person signs in again**: push comes back without a question if it was on for this account at the sign-out and
  the browser still allows it. It never opens a permission question and never changes a choice of the account: if push
  was switched off meanwhile it stays off. Without a network the next start tries again; if the browser refuses
  (Safari may without a click) push stays off and is switched on in the settings.
- **Another person signs in** on a device that still holds a subscription of somebody else (for example after a
  session that only expired): that subscription ends at once, shown messages are closed and the person can switch push
  on for the own account. This is decided only by a successful list of the server, never by a failed request.
- **An expired session without a sign-out** changes nothing: messages keep arriving until another person signs in.

What the browser keeps: in `localStorage` the key `ucm-push-resume-account` holds the internal number (id) of the
account, only if push was on for it at the sign-out. It is removed when push is on again or is switched off on this
device, when another account signs in, when the browser refuses or push was switched off for the account, and when the
account is deleted (`logout({ accountDeleted: true })`, which `AccountDeletionSettings` calls); nothing
is kept at the deletion of an account. Name it in the privacy statement of the app.

## Account profile statements

`AccountPage` defaults `showProfileStatements` to `true`. Pass `false` when the consumer does not
offer privacy/cookie statement text endpoints; this hides their panels and prevents their requests.
The privacy and cookie consent controls and their submitted values remain available.

## Shared privacy choices (opt-in)

Hosts using `django-core-micha` >= 3.22.0 can adopt `PrivacyProvider`, `PrivacyBanner`, `PublicFooter`,
`PrivacySettingsLink` and `PrivacyNoticeLink`. Create the API once and pass it to the provider when the
host mounts the privacy routes elsewhere:

```jsx
const privacyApi = createPrivacyApi({}, { apiBase: '/api/privacy/', csrfUrl: '/api/csrf/' });

<PrivacyProvider api={privacyApi}>
  <Router>
    <AppShell><PrivacyBanner /><AppRoutes /></AppShell>
  </Router>
</PrivacyProvider>
```

Place `PrivacyProvider` above the router content and render one `PrivacyBanner` in the app shell. Use `PublicFooter` as
the one compact line at the end of every page, public and authenticated, including login and registration (on phones
the `brand` and `copyright` nodes are not shown, so never make the footer the only route to something they link); there are no
legal or privacy entries in headers or in the account menu. The account page (`privacyMode="central"`) shows the two
quick choices in its profile section. This keeps public legal links available without a provider. When an app has
optional purposes, the footer entry reopens the same banner with “Necessary only” and “Allow all”; either choice applies
to every optional purpose. A necessary-only app has no banner or settings entry. `PrivacyFooterLinks` remains available for existing consumers; a
public footer uses `PublicFooter` instead of it, never both. Register each app-owned
optional adapter with `registerPrivacyService({ purposeId, serviceId, activate, deactivate, ownedStorage })`; gate imports,
requests and callbacks with `useGrantedPurpose`, `guardedImport` or `createPrivacyGuard`. The package never loads vendors.

```jsx
const legal = {
  legalOrigin: 'https://bigler-consult.ch',
  appId: 'maana',
  documents: ['privacy', 'terms', 'data-processing', 'cancellation'],
  extraLinks: [{ id: 'contract-cancel', label: t('Privacy.LEGAL_CONTRACT_CANCEL'), href: '/contracts/cancel' }],
};

<PublicFooter brand={<MaanaBrand />} copyright={copyrightNode} {...legal} />
```

Central links use `/legal/<slug>?app=<registered-id>&lang=<document-locale>`; the package chooses a supported document
language from the UI language and configured fallback. Maana supplies all four documents and its local contract-cancel
link. Imara uses `appId: 'hram'` and an `/imprint` extra link. Spesix uses the default privacy, terms and data-processing
documents. Hosts supply each app's applicable destinations and brand/copyright nodes.

Adoption is explicit. `OnboardingProvider` and `ProfileComponent` / `ProfileStepContent` accept `privacyMode="central"` to
remove the legacy privacy and convenience-cookie prompts while keeping name completion and actual terms acceptance. The
default remains `privacyMode="legacy"` during rollout. `AccountPage` takes the same `privacyMode` prop (4.33.1) and
forwards it to its profile tab; pass `privacyMode="central"` there too, because `showProfileStatements={false}` only hides
statement text and never selects the central contract. In central mode (4.34.0) the profile tab also shows the privacy
choices inline when a `PrivacyProvider` is mounted. `CookieConsentStep` remains exported for compatibility and is
deprecated. The host manifest supplies purposes and localized notice links; empty optional configuration has no choice
banner or settings entry.

### Playwright helper for the privacy banner

Import `setPrivacyChoice` from `@micha.bigler/ui-core-micha/e2e` and call
`await setPrivacyChoice(page)` to allow all, or `await setPrivacyChoice(page, 'necessary')`
for necessary functions only. It waits for the banner to disappear and returns `true`
when it submitted a choice, or `false` when no banner was visible. The package needs
no Playwright dependency: the helper only uses the `page` it is given.

## Account page: extra tabs in a navigation group

An entry of `AccountPage`'s `extraTabs` (`{ value, label, render, visible? }`) may carry an optional `group` naming one of
the kit's navigation groups: `my-account` (Profile, Security), `management` (Users, Invite) or `help` (Support). The tab
then appears in that group after the kit's own tabs, in the order of `extraTabs`, in the desktop sidebar and in the
phone navigation. Without `group`, or with `more` or an unknown value, it stays in "More" as before.

## Account page: app-defined groups

Since 4.21.0 `AccountPage` takes an optional `groups` declaration that replaces the kit's three groups:
`[{ key, label, order?, tabs?, visible? }]`. `label` is the app's text (or `(context) => string`); groups render by
`order` (array order when absent); `tabs` places the built-in tabs (`profile`, `security`, `users`, `invite`,
`support`), each still shown only when its own permission check passes; `extraTabs[].group` may name any declared key.
`visible(context)` (`context` = `{ user, perms, isSuperUser, t }`, as for `extraTabs`) hides a group and makes its tabs
unreachable, `?tab=` included. Empty groups are hidden; a tab placed in no declared group lands in "More". Without
`groups` the hub is unchanged.

```jsx
<AccountPage
  groups={[
    { key: 'personal', label: 'Persönlich', tabs: ['profile', 'security'] },
    { key: 'collaboration', label: 'Zusammenarbeit', tabs: ['invite'] },
    { key: 'help', label: 'Hilfe', tabs: ['support'] },
    { key: 'operations', label: 'Betrieb', tabs: ['users'], visible: ({ user }) => isOperator(user) },
  ]}
  extraTabs={[
    { value: 'subscription', label: 'Abo und Token', group: 'personal', render: () => <Subscription /> },
    { value: 'teams', label: 'Teams', group: 'collaboration', render: () => <Teams /> },
    { value: 'all-projects', label: 'Alle Projekte', group: 'operations', render: () => <AllProjects /> },
  ]}
/>
```

Labels are passed already translated (for example `t('Maana.GROUP_PERSONAL')`), so an app's own DE and EN texts apply.

## Billing: subscription, team and paying source

The billing UI uses the app API of `django-core-micha`: billing under `/api/billing/`, user groups under
`/api/ai-policy/`. Every text comes from `uiCoreTranslations`. Controls follow the answers of the server, which
enforces all permissions.

**Subscription page.** `<SubscriptionPage />` shows the access and the balance of the signed-in user in one panel,
below it the persons of the subscription, what can be bought, the token prices and "Gut zu wissen", or the monthly usage
for users who do not pay with tokens. All props are optional: `api`, `defaultCurrency` (`'chf' | 'usd' | 'eur'`),
`back` (`{ href, onClick, label }`, the way back in the head of the page; none without it), `legal`
(`{ seller, termsHref, privacyHref, cancellationHref, notice }`; the three hrefs are relative or http(s) addresses,
an unsafe or missing one shows no link, and `cancellationHref` is the link "Widerruf" next to the others in "Gut zu
wissen" and in the purchase; `notice` replaces the kit's sentence on the notice period before a payment and in
"Gut zu wissen"; `seller` is the row "Verkäuferin" of the purchase, left out without it), `tokenPriceLabels` (key to label), `projectLabel(ref)`, `onManageTeam()`, `onChanged()`,
`navigate(url)` (default `window.location.assign`) and `sx`. The token prices are one table: a row per model with
input and output per million tokens, then a row per speech route with the price of 30 minutes; `tokenPriceLabels` names
the rows of both. The former `featureLabels` is ignored: offers list no features any more.
Each entry of `me.purchases` may carry `renewal_failed_at` and `access_until` (ISO timestamps or null). With
`renewal_failed_at` on a running subscription the page shows "Zahlung fehlgeschlagen" instead of "Aktiv", no renewal
date or next credit, "Zugang bis" while `access_until` lies ahead, a hint to manage the payment method at Link, and the
cancellation, which ends the subscription at once; after `access_until` the subscription counts as giving no access.
A past `period_end` alone is never announced and does not mean a failed renewal. Without the two values the page
behaves as before.
The purchase opens as a side panel from the right from 600 px and as a compact window in the middle below, with the
same content: the price with "inkl. MWST" (the currency stands once, in the price), the facts as label and value
(Token, Plätze or Mitglieder, Kündigung, Verkäuferin; for a package Token, Gutschrift auf and Verkäuferin), the note on access, the
sentence on the payment page and the buttons "Zurück" and "Weiter zur Zahlung". The legal links stand at the bottom.
The paid price, the refund date and the end of an inviting team's period appear when the core delivers them.
The `prices` of a catalogue entry are integers in minor units (`{ chf: 1000 }` is CHF 10.00). A Claude or GPT model
id without a label in `tokenPriceLabels` reads as a product name (`claude-opus-5-5` as "Claude Opus 5.5").

**Seats.** Where `GET team/` answers `projects_by_owner: true`, the page needs no team management: the payer sees the
persons with a seat, takes a seat back and gives one with "Platz vergeben" to a person of their own projects, and the
holder of a seat gives it back. The word team then appears only in names the data carry, and `projectLabel` and
`onManageTeam` are not used. Without that field (an older core, or an app that binds projects) the page keeps the team
card of a member and "Team verwalten" for the payer.

**What is left and what it buys.** A bar stands only where served data name the whole: the granted amount of the own
monthly and trial tokens, and for the shared balance the monthly tokens of the plan in the catalogue (left out when
that plan is not offered any more or the balance is larger). "Mindestens N Stunden Transkription" at subscriptions and
packages is the tokens divided by the highest price per minute in `price_card_audio`, rounded down to half hours, and
is left out without such a price or below half an hour.

**Team management.** `<TeamManagement projects={[{ ref, name }]} />` is the payer's view of the pool, members,
invitations and project bindings. Optional: `api`, `payerName`, `payerEmail` (the signed-in payer's address), `me` (the
`me/` answer: adds the team plan name and renewal date to the pool card), `onChanged`, `onOpenProject`, `sx`. The pool
card shows when the pool expires, and "Umbenennen" renames the team, when the core delivers these fields. `TeamSection` and
`InvitationSection` are already part of `SubscriptionPage`; used on its own, `InvitationSection` takes `teamProductName`,
`onAnswered()` (place the focus after accept or decline) and `seats` (word the invitation as a seat in the subscription
of a person). A rejecting `onChanged` is shown as a notice.

**Paying source of a project.** `PayingSourceBadge` belongs in a project list, `ProjectBillingSection` on a project
screen (`canBind` offers the team payer the binding). `useProjectSource(api, ref)` serves an app's own layout.
For a project paid by the user's own account the section reads `getMe` and shows the month's USD consumption against
the monthly cap (nothing without a cap or when the usage cannot be read). `hidePoolNotice` leaves out the notice about
the exhausted team pool, for an app that shows it at its own action; both balances stay. A failed reload keeps the
last answers, says so and offers a retry (`useProjectSource` returns it as `error`).

**Default effort.** The model picker preselects the `default_effort` of a catalogue entry, on the first choice and on
every switch to another model; a saved, still valid selection stays.

**Stored model choice.** The chat window uses the dcm 5 contract: a chat carries `model` and `effort`, the catalogue's
`default` is `{ model, effort }`, and a change is sent as `PATCH chats/<id>/` with `model` and `effort`. Opening a chat
never writes; without a stored or still released choice the served default is shown. API overrides of
`ChatWorkspace` exchange the same form. The window no longer calls `getLimit`.

```jsx
import { defaultBillingApi, PayingSourceBadge, ProjectBillingSection, useTeamSources } from 'ui-core-micha';

function Projects({ projects, selected }) {
  const { sources } = useTeamSources(defaultBillingApi, projects.map((project) => project.ref));
  return <>
    {projects.map((project) => <div key={project.ref}>{project.name} <PayingSourceBadge source={sources[project.ref]?.source} /></div>)}
    {selected ? <ProjectBillingSection projectRef={selected.ref} canBind /> : null}
  </>;
}
```

**API client.** `createBillingApi(overrides, { apiBase, groupsBase })` and `defaultBillingApi`: `getMe`,
`startCheckout({ productId, currency, locale })`, `resolveCheckoutAttempt(reference)`, `startTrial`,
`cancelPurchase(id)`, `resumePurchase(id)`, `getTeam`, `renameTeam(name)`, `invite(email)`, `withdrawInvitation(id)`,
`acceptInvitation(id)`, `declineInvitation(id)`, `removeMember(userId)`, `leaveTeam`, `getTeamPeople`,
`giveSeat(userId)`, `bindProject(ref)`,
`unbindProject(ref)`, `getTeamSources(refs)` (at most 100), `getOperatorOverview`, `listOperatorAccounts`,
`listGroups`, `setGroup(userId, group)`. A component that takes `api` needs an object with a stable identity.

**Checkout return.** Before leaving for the payment page the kit stores the attempt reference in `sessionStorage`
under `ucm.billing.checkoutAttempt`. On return `CheckoutStatus` (part of `SubscriptionPage`) reads it, or the
`checkout_attempt` query parameter, and removes the entry once the attempt is over. Access still comes only from
`getMe()`.

## Users tab: group column and delete

For a superuser the user list shows the column "Gruppe" with a selector `User` / `Privilegiert` that saves at once;
operators are shown without a selector. Other readers see no column. `AccountPage` takes `userListGroupColumn`
(default `true`) and `userListGroupApi`; `UserListComponent` takes `groupColumn` and `groupApi`. An app with its own
user list combines `useUserGroups(api)` (`{ state, groups, setGroup, saving, errors, reload }`, `state` is `'hidden'`
without access) with `UserGroupSelect` (`userId`, `group`, `onChange`, `saving`, `error`, `name`). The built-in delete
is an icon button named "Löschen – {Name}", shown disabled on the own row.

## Setup wizard: account and profile steps

For a page-based first-use flow (UCM-AUTH-14). The host owns the journey: which steps exist, which are completed or
reachable, navigation, busy state, errors, every draft and any persistence. The kit stores nothing and starts no
project, import or payment work. Existing pages and the dialog `OnboardingProvider` / `OnboardingWizard` are unchanged.

- `SetupWizardShell` — one column of stable width: labelled step list, "Schritt n von N", title (`title`, default the
  step label), optional `description`, `error` alert, the step content and one action row (`onBack` / `backLabel`,
  `primaryLabel` with `onPrimary` or `primaryForm`). Props `steps` (`[{ id, label }]`), `currentStepId`,
  `completedStepIds`, `reachableStepIds`, `onSelectStep`, `busy`. `onPrimary` may return a promise; the action is
  ignored until it settles. `primaryForm` names a form in the content that the primary button submits natively.
- `SignUpContent` — the sign-up form of `SignUpPage` (all modes, Turnstile, QR token via `registrationContextToken`).
  `onSubmitted(email)` switches it to the confirmation instruction; remount it (new `key`) to let the person change the
  email. `showProviders` adds Google/Microsoft above the form. `preferredSignupMode` (also on `SignUpPage`, e.g.
  `'self_signup_open'`) shows that mode first and selected when the server offers it; otherwise it is ignored and the
  server order applies. Open self-signup submits with "Konto anlegen" (`Auth.SIGNUP_SUBMIT_OPEN`); the other modes
  keep "Einladung anfordern". An embedding app may pass `renderAdditionalField({ disabled })` to render its own optional
  field inside the shared form and `additionalRegistrationData` as a flat object of its request keys and values. The
  app owns field labels, translations, validation and error text. Empty values are omitted, and keys that could replace
  the email, mode, access code, QR token or Turnstile token are ignored. The component does not persist this data or
  place it in a URL or logs; the host should keep it transient as well.
- `SignupConfirmContent` — the password form of `SignupConfirmPage`. Pass `token` (from the emailed
  `/signup/confirm/?token=…` link, which your app routes) and `onSuccess()`; there is no automatic sign-in, show
  `LoginContent` next.
- `LoginContent` — the controller of `LoginPage` without page framing, MFA inline. `onSuccess({ user, target })`; when
  recovery or required additional security applies it navigates to the security page itself and does not call
  `onSuccess`. `onSignUp` and `onForgotPassword` show those buttons.
- `ProfileStepContent` — names, one required statement and optional convenience cookies; `onComplete(user)` only after
  every required write succeeded. Host draft via `draft` / `onDraftChange` (bound to the person, never shown to another
  account); as in `ProfileComponent`, fields the person edited win over later server values for the same person, so
  drop the draft once the step completes. `formId` hands the submit to the shell; `onBusyChange` reports saving.

**Continuation.** `LoginContent` and `SignUpContent` take a `continuation`: a same-origin path such as `/setup`. Anything
else (absolute, protocol-relative, backslash) falls back to `/`. It is also the Google/Microsoft callback URL, so render
`LoginContent` on that route: it shows a cancelled provider sign-in (`?error=`) with the choice again and handles a
person who arrives signed in. The emailed confirmation link carries no continuation: render `SignupConfirmContent` on
your app's `/signup/confirm` route inside the setup and follow it with `LoginContent` and your continuation, which also
works when the link is opened in a fresh session. An anonymous setup route needs `addPublicPath('/setup')` before the
`AuthProvider` mounts.
Passwords, tokens and access codes never leave the components; host drafts contain names and choices only.

**Terms of use (requires `django-core-micha` >= 3.16.0).** `ProfileStepContent` with `termsEnabled` shows the combined
statement "Ich akzeptiere die Nutzungsbedingungen und die Datenschutzerklärung." and records the acceptance through
`createTermsApi()` (`getAcceptance()`, `accept(version)`; default prefix `/api/terms/`, pass `{ apiBase }` for another
mount, created once at module level and passed as `termsApi`). The statement is pre-checked only when the server reports
the current version as accepted and privacy as accepted. A changed version (409 `version_mismatch`) keeps the step open
with the current document. Without `termsEnabled` nothing requests the terms API.

## Start from one bootstrap request (opt-in)

With `django-core-micha` >= 3.17.0, `<AuthProvider bootstrap>` starts from `GET /api/bootstrap/` (or pass a same-origin
path instead of `true`): one request instead of CSRF, `users/current` + `auth-methods`, then the notification feed and
unread count. User, auth methods and the initial notifications end up as from the separate requests, `loading` ends at
the same point, and the notification WebSocket still connects only after that state is in place. If the bootstrap fails
in any way (a part failure, 501, 404, network), the provider runs today's separate start requests once. App start data
registered as dcm bootstrap providers is read with `useBootstrapExtension('application_access')` (`undefined` when
absent, `null`, the opt-in is off or the bootstrap failed). Without the prop nothing changes.

## Stale chunks after a deploy

An app that lazy-loads code calls `installChunkLoadRecovery()` once at startup (before rendering). When a deploy has
removed a chunk that an open page still asks for ("Failed to fetch dynamically imported module", Vite's
`vite:preloadError`, "Unable to preload CSS"), the page reloads once onto the new build. A second chunk failure within
60 seconds of that reload is left alone and surfaces as today, so a genuinely broken deploy cannot loop; a later failure
reloads again. Without usable `sessionStorage` it never reloads. Other errors are untouched; `isChunkLoadError(error)`
lets an error boundary tell the cases apart. Option `guardWindowMs` changes the window; the function returns an
uninstall. A reload loses unsaved input, so do not lazy-load routes where people type before the chunk is needed.

```js
import { installChunkLoadRecovery } from '@micha.bigler/ui-core-micha';

installChunkLoadRecovery();
```

## Consumer integration check

```js
import { checkKitIntegration } from '@micha.bigler/ui-core-micha';
import i18n from '../i18n';
import { AppProviders } from '../AppProviders';

it('kit integration is sound', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true; // skip if your test setup already sets this
  const { findings } = await checkKitIntegration({ i18n, wrapper: AppProviders });
  expect(findings).toEqual([]);
});
```

`pages` controls which additional kit pages render (default: `LoginPage`, `SignUpPage`, `PasswordInvitePage`); `LoginPage` itself always renders once more for the error-text check regardless of what `pages` contains. Run this check on its own in its test file — it stubs the kit's shared `apiClient` transport for its duration, so a test running real requests through `apiClient` at the same time would see them intercepted too.

## Offline: an app that opens and stays useful without a network (opt-in)

An app switches on one shared part and gets: opening without a network, content saved per account, a queue for
actions, and calm notices. What is saved and what may be done without a network stays the app's decision. An app that
does not switch it on registers, saves and shows nothing, and gets no larger. The server side is
`django-core-micha` (`docs/design/offline.md`).

What an app copies. The three worker files, verbatim, from `node_modules/@micha.bigler/ui-core-micha/dist/notifications/serviceWorker/`
into its `public/`: `sw.js`, `sw-offline.js` (offline on) and `sw-offline-off.js` (offline off). The server delivers the
chosen one at `/sw.js`. Copy all three every time the package is updated; the check below tells when a copy is old.

What an app switches on and calls (everything from `@micha.bigler/ui-core-micha/offline`):

```js
import { enableOffline, saveContent, getContent, enqueueAction, OfflineNotice } from '@micha.bigler/ui-core-micha/offline';

enableOffline();                       // once at start-up: registers the worker, sends the queue, watches the network
await saveContent('event:12', data, { expiresAt, priority: 1, files: { map: '/media/map.pdf' } });
const piece = await getContent('event:12');           // { value, savedAt, files, ... } or null; needs no network
const result = await enqueueAction({ thing: 'task:42', url: '/api/tasks/42/done/', data: { done: true } });
if (!result.queued) { /* nothing waits: send it yourself, as without this part */ }

<OfflineNotice actionWord={{ one: 'Häkchen', other: 'Häkchen' }} items={['Programm lesen', 'Packliste abhaken']} />
```

- Build: in the Vite configuration add `offlineManifestPlugin` from `@micha.bigler/ui-core-micha/offline-vite` (it runs in
  Node, so it is its own sub-path and not part of the React entry). It names the parts of the build for the worker.
- Account: the shared sign-in reports who is signed in and removes everything at sign-out, for another person and for a
  refused session. An app with its own sign-in calls `setOfflineAccount(id)` and `removeOfflineData()`.
- Texts: `offlineTranslations` (de du, en, fr, sw with singular and plural) is in `uiCoreTranslations` and exported from
  the root. The words of the app (its actions, areas) come from the app: `actionWord` is a text, `{ one, other }` or
  `(count) => text`; `items` and `text` are the app's own sentences.
- Components: `OfflineNotice` (bar below the header, the window it opens and the short message after reconnecting;
  `top` is the header height, default 64), or each alone: `OfflineBar`, `OfflineWindow`, `OfflineReconnectNotice`.
  `OfflineNeedCard` / `NeedsNetwork` are the card for a page or area that needs a network. `OfflineButton` (a `Button`,
  or any component through `component`) shows a button as not available without a network, with its reason: grey,
  still focusable, ignores click/Enter/Space, reason in a tooltip and read by a screen reader.
- Hooks: `useOnline()`, `useContentAge(names?)` (`{ savedAt, ageMs }`) and `useWaitingCount()`. Network state counts a
  missing answer (no response, timeout from `apiClient`, a queue send that failed, `reportNetworkFailure()` for your own
  requests) and not only what the device reports; it says "no network" after a short gap (`NETWORK_GAP_MS`) that has not
  healed.
- Ended actions: `listQueueResults()` / `acknowledgeQueueResult(id)`. `OfflineReconnectNotice` tells the person about
  actions that were sent, refused, overtaken or gone, and forgets them when it is closed.

Check in the app's tests (Node only, from its own sub-path so no browser bundle pulls it in):

```js
import { checkOfflineSetup } from '@micha.bigler/ui-core-micha/offline-check';

it('offline setup is sound', async () => {
  const { findings } = await checkOfflineSetup({ publicDirectory: 'public', buildDirectory: 'dist', base: '/static/' });
  expect(findings).toEqual([]);
});
```

It lists which of the three worker files are missing or differ from the installed version, and whether every part the
built pages name exists in the build.

Rollback rule. An app that is live with this part is never put back by only removing the files: devices that saved the app
would keep an old version and old content. Switch off through the server setting `DCM_OFFLINE_SAVING=False` first. The
server then delivers `sw-offline-off.js`, which removes everything saved by itself, without the page and without
unregistering (push stays subscribed). Only after the devices have taken that worker, files may be removed.

## Shop: cart and checkout (opt-in, since 5.27.0)

Entry `@micha.bigler/ui-core-micha/shop`: cart, drawer, header button, one-page order form and the page after the
payment. The package knows no address of the app, calculates no amount and owns no routes.

```jsx
import {
  createShop, CartButton, CartDrawer, CheckoutPage, OrderResultPage,
} from '@micha.bigler/ui-core-micha/shop';

export const shop = createShop({
  id: 'honey',               // separates the stored cart and form of different shops
  maxQuantity: 99,           // limit per line; a line may carry its own `max`
  api: { getPrice, placeOrder, getSummary, getState, takeBack },
});

shop.add({ id, name, variant, price: '16.00' }, 1);                   // adds and opens the drawer
<CartButton shop={shop} />                                            // in the app's header
<CartDrawer shop={shop} onCheckout={toForm} onBrowse={toProducts} />  // once, next to the header
<CheckoutPage shop={shop} fields={fields} billingAddress={{ withPickup, whenDifferent }}
  defaultDelivery="pickup" deliveries={{ pickup: { description }, shipping: { description } }}
  challenge={<RobotCheck />} legal={<LegalText />} submitDisabled={!robotToken}
  onBack={toProducts} onPlaced={(reference) => toResult(reference)} />
<OrderResultPage shop={shop} reference={reference} onCheckout={toForm} onBackToShop={toProducts} />
```

`useShopCart(shop)` gives `{ lines, count, open }`. The return address of the payment page is set by the app's server
and must lead to a route that renders `OrderResultPage` with the order's reference.

**Functions of the app** (all return promises; amounts are decimal text in CHF):

| Function | Argument and answer |
|---|---|
| `getPrice` | `{lines:[{id,quantity}], delivery, payment}` (the last two `null` in the cart) → `{lines:[{id,unit_price,total}], subtotal, deliveries:[{id,price,available,reason}], payments:[{id,available,surcharge}], free_from, shipping, surcharge, total, vat:{rate,amount}\|null}` |
| `placeOrder` | `{key, lines, delivery, payment, contact, address, billing_address, note, extra, total}` → `{reference, url}`; `url` is `null` without online payment. The same key with the same content must give the same answer. |
| `getSummary(reference)` | `{number, lines:[{name,variant,quantity,total}], delivery:{id,text,price}, payment, surcharge, total, vat}` |
| `getState(reference)` | `{status, url, expires_at}` with `processing`, `open`, `paid`, `expired` or `cancelled` |
| `takeBack(reference)` | takes an unpaid order back; may answer `{status}`, otherwise the state is asked |

Delivery ids are `pickup` and `shipping`; payment ids are `online`, `invoice` and `cash`. An order whose `payment` is
not `online` counts as received.

**Refusals** are thrown as an HTTP error with the body (`error.response.data`) or as the body itself:
`{code, fields, line, price}` with the code `invalid` (`fields`: names), `line_unavailable` (`line`: id or `{id}`),
`shipping_not_possible`, `amount_changed` (`price`: a new `getPrice` answer), `payments_unavailable`, `key_reused` or
`not_found`. Anything else counts as "no answer": the next attempt repeats the order with the same key.
`getState` and `takeBack` refuse with `not_found`, which ends the order; any other failure of the two, or an answer
without a known `status`, changes nothing and places no order.

**Fields** are `{name, section: 'contact'|'delivery'|'address', type, label, show, required, options, placeholder,
missingText, invalidText, pattern, validate, width: 'half'|'full'|'third'|'twothirds', autoComplete, billing}`.
`show`, `required`, `label`, `missingText` may be functions of the delivery, `options` and `placeholder` of the entered
values. The names `first_name`, `last_name`, `email`, `phone`, `company`, `street`, `zip`, `city` are known and need no
label; all other fields arrive in `extra`.

**Payment page:** only `https://checkout.stripe.com` or the app's own host is opened.

**Storage:** the cart (articles, the reference of the last order and short digests of the orders already paid) is kept
in `localStorage` (`ucm.shop.<id>.cart`). Entered data is kept only in memory and in the tab's `sessionStorage`
(`ucm.shop.<id>.order`) until the order is paid or received.

**Look and texts:** colours, fonts and radii come from the app's theme. Sections of the form are flat; a theme turns
them into cards with `components.UcmShopSection.styleOverrides.root`. Every text is a `Shop.*` key which the app may
overwrite in its i18n resources. Robot check, legal links, product pages and header belong to the app.

## Dashboard primitives

`StatTile` (a bordered KPI tile) and `SoftChip` (a soft tinted annotation/status chip, tones derived from `theme.palette[tone]`) live under `src/components/` and are exported from the package root.

`EmptyState` (an icon/title/description/action empty-section placeholder, built from theme tokens) lives under `src/components/` and is exported from the package root.

## Sub-path imports and optional peers

The main entry needs only the required peers. Charts, the chat surface and `MarkdownReply` live on sub-paths whose
extra peers are optional: `@micha.bigler/ui-core-micha/charts` (`@mui/x-charts`), `/chat` and `/markdown`
(`react-markdown`, `remark-gfm`). Install those peers only in apps that import the sub-path. The 4.0.0 entry in
`CHANGELOG.md` has the migration table.

## Activity: how an app is used (opt-in; requires django-core-micha >= 5.6.0)

Two parts, both for signed-in people only. The server (`django_core_micha.activity`) counts people, never names.

- `ActivityOverview` from `@micha.bigler/ui-core-micha/charts` (needs `@mui/x-charts`): the whole page. Number of the
  chosen span (Week, Month, Year; Month first) with the difference to the span before, bars per day or month, a
  comparison of objects, the areas, the window of one object, and a footnote. Texts: `chartsTranslations`
  (`ActivityOverview.*`, de, en, fr, sw) or `uiCoreTranslations`.
- `useActivityVisit` from the package root (no chart library): reports that an area was shown.

```jsx
useActivityVisit({ appKey: 'my-app', contentType: 'shop.store', objectId: store.id, area: 'orders' });

<ActivityOverview
  appKey="my-app"
  contentType="shop.store"
  objectId={store.id}
  comparison={{
    contentType: 'shop.campaign',
    heading: 'Campaigns',
    objects: campaigns.map((c) => ({ id: c.id, name: c.title, date: c.dateText, over: c.over })),
    expectedText: (campaign, { openedPeople }) => `${openedPeople} of ${campaign.invited} invited`,
    action: (campaign) => ({ label: 'Open campaign', onClick: () => openCampaign(campaign.id) }),
  }}
/>
```

`useActivityVisit({ appKey, contentType, objectId, area, apiBase = '/api/activity/' })` returns nothing and does
nothing if a value is missing or nobody is signed in. It sends one call per person, scope, area and local calendar day
in this browser window (`sessionStorage`, in memory if storage fails), also if the page draws itself several times;
switching `area` reports the new one; a failure is silent and not repeated.

`ActivityOverview` props:

- `appKey`, `contentType`, `objectId` (required): the scope whose numbers and areas are shown.
- `comparison` (optional, no section without it): `{ contentType, heading, description?, objects, expectedText?,
  showPastLabel?, hidePastLabel?, action? }`. `objects` is `[{ id, name, date?, over? }]` in display order; `over`
  objects wait behind the past button and then follow the others; an object the server does not answer for is not
  shown. `expectedText(object, { openedPeople, neverOpenedPeople, final }, { place: 'row' | 'window' })` returns text
  or null. `action(object)` returns `{ label, onClick }` or null: the button in the window.
- `footnote` (optional): replaces the sentence that only signed-in people are counted and that numbers, not names, are
  shown.
- `apiBase` (default `/api/activity/`).

Colours, type and spacing come from the app's theme.

## Shared chat: group permissions

An app that registers a DCM group catalogue gets the shared chat permission control without extra `ChatWorkspace` props. For the selected private, unarchived chat, UCM reads `chats/<id>/group-grants/` under `apiBase`; unsupported apps and older servers retain their existing chat UI. The server supplies localized group and member labels, availability, write confirmation metadata and opaque revisions. UCM sends only selected group IDs and both revisions on save. A stale response requires a reload; failed saves retain the draft. Existing `api` overrides can provide `getGroupGrants(id)` and `saveGroupGrants(id, payload)` using the same response contract. Authorization and enforcement remain server responsibilities.

## Shared chat: compact composer (opt-in)

`<ChatWorkspace composerLayout="compact" renderComposerContext={({ chat }) => ...}>` lays the composer out in two
rows: a context row with the host's content (for example chips of what was added to the chat) and the model choice at
its end — one line that never wraps, the host content is clipped first (plain text gets an ellipsis; give element
items `minWidth: 0` and their own ellipsis, as MUI `Chip` labels have, and a "+n" item, so they shorten instead of
being cut) — and a full-width input with an icon Send that
becomes Stop ("Antwort stoppen") while an answer runs. Without host context (nothing returned by `renderComposerContext`) there is no first row: the model choice sits in the input row before Send/Stop (since 4.30.0, UCM-CHAT-19). The model button then shows a short label ("Sonnet · Gründlich")
without vendor and version. The long-chat hint becomes one line with "Neuer Chat" and a close button; closed, it stays
closed for that chat until the page reloads, and another chat shows it again. `renderComposerExtra` keeps rendering
above the composer. Without `composerLayout` the composer is unchanged. `ChatComposer` takes the same `layout`,
`context` and `notice` props directly; `ModelPicker` takes `shortLabel`.

## Shared chat as a single conversation

Pass `hideChatNavigation` to remove the title row, chat list and new-chat controls. Supply `activeChatId` to choose the conversation. `hideModelPicker` removes the model chooser and the chooser action in the credit notice. Sending uses the conversation's stored model when available, with the server's default as the fallback. `hideChatPermissions` removes the permission control. The server continues to enforce access.

Use `renderEmptyChat={({ chat, send, canSend }) => ...}` to replace the start of an empty conversation and keep the composer at the bottom. Call `send(text)` from an action such as a starter question, and disable it when `canSend` is false. The function returns whether a turn started. Return `null` to use the default start. Pass localized `composerPlaceholder` and `composerAriaLabel` to name the message field. Standalone `ChatComposer` accepts `placeholder` and `ariaLabel`.

## Messaging composer drafts

Pass `composerPrefill={{ id, conversationId, text }}` to the messaging `Composer` to prepare an editable draft. It fills an empty field once when the conversation ID matches, and `onComposerPrefillHandled({ id, applied })` reports whether it was applied. Use a fresh request ID to offer the same text again. A conversation switch clears the draft, and sending requires the person's action.

## Shared chat: limit, links, tool steps, estimates

Since 4.22.0, with django-core-micha's DCM-CHAT-16 data:

- `ChatWorkspace` shows the per-user period limit (`GET <apiBase>limit/`) as a meter in the composer and disables the
  composer at the limit with the reset date. Without a limit, or against an older backend, the composer is unchanged.
- Answers show their stored tool steps after reload.
- Since 4.25.0 (UCM-CHAT-12) the compact model picker no longer shows `average_cost_usd_micros`; each model shows one
  short cost value ("Abo", a token range or the cost dots).
- Links in answers are clickable. Pass `onNavigate={(path) => navigate(path)}` to route same-origin links through the
  app's router, which keeps the chat panel open. External http(s) links open in a new tab, and other schemes stay text.
  `MarkdownReply` takes the same `onNavigate`.

## Shared chat: the app's own failed-turn message

Since 4.23.0 `renderTurnError({ turn, chat, retry })` lets an app replace the generic failed-turn alert for the error
codes it knows; return `null` for everything else:

```jsx
<ChatWorkspace
  renderTurnError={({ turn, retry }) => (turn.error_code === 'prompt_too_long'
    ? <Alert severity="warning" action={retry ? <Button onClick={retry}>Erneut versuchen</Button> : null}>Gib weniger Interviews frei.</Alert>
    : null)}
/>
```

## Shared chat: composer start signal

Since 4.28.0 `onComposeStart({ chatId })` tells the host that the person started composing in a chat: on the first
focus of the composer and when the draft goes from empty to non-empty, again after it was cleared. Use it to prepare
something before the send (for example a context-size check), not per keystroke. A shown chat requests its catalogue
once; the general catalogue is only requested while no chat is shown.

## Shared chat: chats without messages

Since 4.29.0 a chat without a message is not listed and "New chat" reuses it. Since 4.29.1 an app can pass
`isChatInUse(chat)` and return `true` for a chat without messages that it created on purpose (for example with released
excerpts): such a chat stays listed and is never reused, also when it becomes in use while it is open and empty.

## Shared chat: model line under replies

Each finished reply shows a caption with the model, the effort and, when the host passes `usageToTokens`, the token count.
A host that shows the model only in the picker passes `showReplyCaption={false}` to `ChatWorkspace` (or `ChatThread`).

## Shared chat: host controls

`ChatWorkspace` (from `@micha.bigler/ui-core-micha/chat`) takes optional props for apps that put UI around the surface;
without them it behaves as before. Each is described in `CHANGELOG.md` under the release that added it.
Since 4.19.0: `preloadedChats` (`{ scope, results, next }`, the active-list response the app already loaded for that
`scope`): the start then requests only the archived list. It is used once, at the start, and only when its `scope`
equals the workspace's `scope`; later reloads request both lists as before. The start requests status, catalogue and
both lists together; when the status is not available their answers are discarded. Since 4.3.0: `getSendContext()` (a plain object attached as `context` to every `send` frame, read by
`django-core-micha` 3.3.0), `sendRequest` (`{ id, text }`, sends a message on the host's behalf) and
`onSendRequestHandled({ id, sent })`. Since 4.2.0: `activeChatId`, `onActiveChatChange`, `composerPrefill` and
`send(text)` / `canSend` in `renderAnswerExtra`.

Since 5.26.0:

- `chatPermissionsReadOnly` (default false): the permissions window shows the current permissions with everything locked;
  its one bottom button closes it and nothing is sent to the server. This is display only, the server decides what may be
  changed.
- `chatPermissionsRequest` (`{ id, chatId }`) and `onChatPermissionsRequestHandled({ id, opened })`: opens the window of the
  current chat from the app's own control, once per `id`. The focus returns to the element that had it. A request waits
  while the chat named by `activeChatId` or its settings support is loading. Another chat, a chat without settings, an
  archived chat and `hideChatPermissions` are answered `opened: false`.

`ChatGroupGrants` on its own takes the same as `readOnly`, `openRequest` (`{ id }`) and `onOpenRequestHandled({ id, opened })`.
