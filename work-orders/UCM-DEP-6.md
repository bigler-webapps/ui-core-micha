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
