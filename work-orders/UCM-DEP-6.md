# UCM-DEP-6: Dependency update wave for ui-core-micha, done locally, with the i18next 27 / react-i18next 18 chain and one release

# A. Envelope

## Goal & expected outcome
- Ziel: bring the dependencies of ui-core-micha up to date in one local pass, without waiting for Renovate, and publish one release whose peer range accepts react-i18next 18, so the consumer apps can adopt react-i18next 18.
- Expected outcome:
  - i18next 27 and react-i18next 18 resolve in ui-core-micha, in that order;
  - the other outdated dependencies are updated too, as far as build, tests and the peer matrix stay green;
  - one release of `@micha.bigler/ui-core-micha` (current 4.46.0) carries the result;
  - the Renovate PRs it supersedes (#28, #31, #33) are reported to the operator for closing, never closed by the Orchestrator on its own.
- Existing capabilities:
  - Renovate PR #33 already widens the peer range to `^16.3.5 || ^17.0.0 || ^18.0.0` and raises the dev dependency to react-i18next 18.0.3, which requires i18next 27.0.1 or later, while ui-core-micha still resolves i18next 26.7.2; the i18next peer range `>= 26.2.0` already accepts 27;
  - five consumer apps already run i18next 27 (Cinevia, innoservice, survey_contact_app, kerzenziehen, hram); jg-ferien and reimbursements are on 26;
  - Renovate dashboard #4 lists the pending updates: github-actions `node` and `pnpm` (PR #28), `npm non-major` (`vite`, `vitest`), i18next 27 (#31), react-i18next 18 (#33), jsdom 31 (#32, closed).
- Evidence (2026-12-05): triage plan for ui-core-micha: #31 hold "review complete v27 migration notes and affected usage", #33 "align the resolved i18next version and supported peer combinations", #28 hold "changed infrastructure references could not be classified safely"; waiting consumer PRs: Cinevia#63, innoservice#102, survey_contact_app#99, kerzenziehen#98, hram#218, jg-ferien#157, reimbursements#104.

## Scope + non-goals
- In scope:
  - enumerate all outdated dependencies and devDependencies of ui-core-micha (lockfile and `package.json`), majors included, and decide per dependency, from its release notes, whether it is taken now;
  - order: i18next 27, then react-i18next 18 (the peer range stays as in #33), then the remaining updates; `vite` and `vitest` non-major; github-actions `node` and `pnpm` (#28) after reading what changes in the workflow and the CI image;
  - jsdom 31: try it and take it only if the package tests stay green; jg-ferien#154 shows a red frontend with jsdom 31, so it is a candidate to defer, with the reason recorded;
  - package build, test suite and the peer matrix green on the result; a version bump and publish per the repo's publish-from-main flow.
- Non-goals:
  - changing consumers' ui-core pins or their react-i18next PRs (they follow through their own PRs after the release);
  - i18next 27 in jg-ferien and reimbursements (their PRs #156 and #103 are separate);
  - closing or merging the superseded Renovate PRs;
  - any public API change of ui-core-micha beyond what a dependency update forces;
  - a major release without the operator's approval (see precondition).

## Tier / precondition
- Tier: 3 (change inside a shared core; dependency bumps that change something already in use).
- Precondition: if the update wave forces a breaking change for consumers (removed export, narrowed peer range, a dependency major that surfaces in the public API), the Orchestrator stops before publishing and asks the operator for an explicit approval naming the version (`X.0.0`); a minor or patch release follows the normal flow.
- A dependency that cannot be taken stays on its current version with the reason in Completion; the WO does not wait for it.

## Risks
- Dependency majors in a shared core reach every consumer through the peer ranges and the build output; a wrong range breaks their installs.
- i18next 27 may change behaviour that ui-core-micha's components or tests rely on (translation formatting, `Trans` entity decoding).
- Taking many updates at once makes a regression harder to attribute; the Orchestrator therefore lands them in separate, individually green steps in the order above.
- The workflow and CI image change (#28) is infra-lane: it needs the independent security review of the infra lane.

## Required evidence
- Package build and the test suite green after each step and on the final state; resolved versions read from the lockfile.
- One consumer install check against the published (or packed) result: the peer range resolves react-i18next 18 without a conflict.
- A table of every outdated dependency: taken, deferred or rejected, with the reason; version, tag and publish result in Completion.

---

# B. Implementation map
To be written at handover (planned stub).

# C. Orchestrator only
## Gate record
Gate #1 approved by the operator 2026-12-05 (weekly-pr-followup chat: "Ja, moeglichst breit erweitern und gleich lokal loesen ohne Renovate", scope: broad dependency wave in ui-core-micha, done locally, Tier 3).

## Completion
Tier 3, Orchestrator-implemented (dependency, lockfile and workflow edits are repo-state work; no `src` change, no implementer dispatch). Tier 1 style self-check: the diff equals Part A, nothing unasked, jsdom 31 and the MUI 9 majors deliberately not taken.

Steps, each built and tested green on its own snapshot before the next (build `tsc`, `tests.py` frontend 1551 tests / 0 failures; baseline before any change identical):
1. i18next `^26.7.2` to `^27.2.11` (resolved 27.2.11). No `src` init call exists, no test needed adaptation.
2. react-i18next `^17.1.13` to `^18.0.3` (resolved 18.0.3) and peer range `^16.3.5 || ^17.0.0 || ^18.0.0` as in Renovate PR #33.
3. vite 8.4.1, @vitejs/plugin-react 6.3.1, @testing-library/user-event 14.6.14, vitest `^5.1.2` (lock already 5.1.2).
4. Workflows `ci.yml`, `publish.yml`: Node 26.12.1 to 26.13.1, pnpm 12.17.0 to 12.24.0 (read PR #28 and the pnpm 12.24 notes: version pins only, no structural change; the publish flow, permissions and `npm publish` step are untouched).
5. Release 4.47.0 (minor: widened peer range, no export or behaviour change) with CHANGELOG entry. No git tag: the repo does not tag releases (last tag v2.41.1); publish is `publish.yml` on the push to `main` when the version rises.

CI proof of step 4: `ci.yml` dispatched on main at 0cad4d3 (Node 26.13.1, pnpm 12.24.0), run 47552020886, green.

Publish: landed on main as 623023e (release commit) and eaeaf4d (register); `publish.yml` run 47552373610 green, `npm publish` with provenance, `@micha.bigler/ui-core-micha@4.47.0` visible on the registry about 10 minutes after the run (npm metadata lag; `npm view` first still showed 4.46.0). Earlier commits of the wave on main: 718cdfa (i18next 27), 7c9c854 (react-i18next 18 and peer range), 8bb0a72 (vite, plugin-react, vitest, user-event), 0cad4d3 (workflows). No git tag (repo convention).
Registry consumer check: a throwaway consumer with `@micha.bigler/ui-core-micha@4.47.0`, react-i18next 18.0.3, i18next 27.2.11 (MUI 7.3.11, react 19.2.6) installs from npm and `pnpm peers check` reports no peer issues.

Final state: build ok; all scopes green (frontend 1551, auth_translations 23, managed_picker 53, 0 failures); `pnpm outdated` shows only the three rejected or deferred entries below.

Peer matrix (packed 4.47.0 tarball installed into throwaway consumers, no repo script exists for it): react-i18next 18.0.3 + i18next 27.2.11, 17.1.13 + 27.2.11, 17.1.13 + 26.7.2 install without peer issue and resolve the requested react-i18next (18.0.3 for the first: consumer install check passed). 16.3.5 + 26.7.2 installs; its only warning is the throwaway consumer's TypeScript 7 against react-i18next 16's `typescript ^5` peer, not this package.

Dependency table (every outdated entry of `pnpm outdated` plus the audit):
- i18next 26.7.2 to 27.2.11: taken (release notes read; changed defaults and removals do not touch this package, its tests stay green).
- react-i18next 17.1.13 to 18.0.3: taken, peer range widened, i18next peer left `>= 26.2.0`. Note for consumers: react-i18next 18 itself needs i18next >= 27.0.1.
- vite 8.3.8 to 8.4.1, @vitejs/plugin-react 6.3.0 to 6.3.1, @testing-library/user-event 14.6.13 to 14.6.14, vitest 5.1.1 to 5.1.2: taken (non-major).
- github-actions node 26.13.1 and pnpm 12.24.0 (PR #28): taken. Node 26.14.0 and pnpm 12.26.0 pending in Renovate: not taken, PR #28 scope only.
- jsdom 30.1.3 to 31.0.1: deferred. With 31 five tests fail (AccountPage, MobileBottomNav, SectionNav, billingOriginsTable, exportChart) because jsdom 31 serialises computed/inline CSS differently (`minmax(0px, ...)`, line-height, percentage rounding, SVG inline styles); same family as jg-ferien#154. Needs an own WO adapting those assertions.
- @mui/icons-material 7.3.11 to 9.6.0 and @mui/x-charts 8.29.3 to 9.19.0: rejected. They are the dev copies of peers declared `^7` and `^8`; icons 9 needs @mui/material ^9 and charts 9 a MUI 9 move, so taking them means widening or raising consumer-facing peer ranges (breaking, major release). Needs an own WO and an operator decision.
- Everything else (typescript, react, MUI 7, axios, react-router-dom, react-markdown, remark-gfm, axe-core, qrcode.react, emotion, @testing-library/react, @fontsource/dm-sans): current within its range per `pnpm outdated`.

Renovate PRs superseded (not closed by the Orchestrator, operator decides): #28 (workflows), #31 (i18next 27), #33 (react-i18next 18); #32 (jsdom 31) stays closed, jsdom deferred above. Consumer pins untouched.

Review (round 1, infra lane, one cumulative diff of steps 1 to 5): envelope, regression, duplication, tests, sec_review on codex gpt-6.1-terra (duplication gpt-6-luna). 1 raised (envelope: Completion table and evidence missing, which this section supplies), 1 accepted and fixed, 4 lenses no findings. Steps landed in order from the tested snapshots; the review covered the cumulative final content.

Part B map (stub in the file, `land.py` refuses WO edits outside Completion): `package.json` devDependencies and the react-i18next peer range plus `pnpm-lock.yaml`; workflows `ci.yml` and `publish.yml` (Node and pnpm pins; publish runs on a push to main that raises the version); test scopes `frontend`, `auth_translations`, `managed_picker` in `project.yaml`; no `i18next.init` in `src`; version 4.46.0 to 4.47.0 with CHANGELOG. No peer-matrix script exists in the repo.

Part B: errors: it was still the planned stub at handover (found by the Orchestrator); the map above replaces it.
