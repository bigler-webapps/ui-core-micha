// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import { PrivacyProvider } from '../src/privacy/PrivacyProvider';
import { PrivacyBanner } from '../src/privacy/PrivacyBanner';
import { privacyTranslations } from '../src/i18n/privacyTranslations';
import { makeChoices, makePrivacyManifest, makeTestI18n, TranslationRoot } from './privacyTestUtils';

afterEach(cleanup);

// The helper queries a region named Privacy.CHOICE_TITLE and buttons named
// Privacy.ALLOW_ALL / Privacy.NECESSARY_ONLY. This renders the real banner and
// resolves exactly those role/name pairs, so a changed role or name fails here.
describe('setPrivacyChoice against the rendered PrivacyBanner', () => {
  it.each(Object.keys(privacyTranslations['Privacy.CHOICE_TITLE']))('exposes the helper queries in %s', async (locale) => {
    const manifest = makePrivacyManifest();
    const api = {
      getManifest: vi.fn(async () => manifest),
      getChoices: vi.fn(async () => makeChoices(manifest, {})),
      primeCsrf: vi.fn(async () => {}),
      saveChoices: vi.fn(async (body) => makeChoices(manifest, body.choices, { seq: 2 })),
    };
    const i18n = await makeTestI18n(locale);
    render(<TranslationRoot i18n={i18n}><PrivacyProvider api={api}><PrivacyBanner /></PrivacyProvider></TranslationRoot>);

    const region = await screen.findByRole('region', { name: privacyTranslations['Privacy.CHOICE_TITLE'][locale] });
    expect(within(region).getByRole('button', { name: privacyTranslations['Privacy.ALLOW_ALL'][locale] })).toBeTruthy();
    expect(within(region).getByRole('button', { name: privacyTranslations['Privacy.NECESSARY_ONLY'][locale] })).toBeTruthy();
  });
});
