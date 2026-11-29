// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { privacyTranslations } from '../src/i18n/privacyTranslations';
import { setPrivacyChoice } from '../src/entries/e2e';

function fakePage(locale) {
  const calls = [];
  const page = {
    getByRole(role, options) {
      calls.push({ role, ...options });
      return {
        async isVisible() {
          return locale != null && options.name === privacyTranslations['Privacy.CHOICE_TITLE'][locale];
        },
        getByRole(buttonRole, buttonOptions) {
          calls.push({ role: buttonRole, ...buttonOptions });
          return { async click() { calls.push({ action: 'click' }); } };
        },
        async waitFor(options) { calls.push({ action: 'wait', ...options }); },
      };
    },
  };
  return { page, calls };
}

describe('setPrivacyChoice', () => {
  for (const locale of Object.keys(privacyTranslations['Privacy.CHOICE_TITLE'])) {
    for (const [choice, key] of [['all', 'Privacy.ALLOW_ALL'], ['necessary', 'Privacy.NECESSARY_ONLY']]) {
      it(`selects ${choice} in ${locale} and waits for the banner`, async () => {
        const { page, calls } = fakePage(locale);
        expect(await setPrivacyChoice(page, choice)).toBe(true);
        expect(calls).toContainEqual({ role: 'region', name: privacyTranslations['Privacy.CHOICE_TITLE'][locale], exact: true });
        expect(calls).toContainEqual({ role: 'button', name: privacyTranslations[key][locale], exact: true });
        expect(calls.filter((call) => call.role === 'button')).toHaveLength(1);
        expect(calls).not.toContainEqual({ role: 'button', name: privacyTranslations['Privacy.CLOSE'][locale], exact: true });
        expect(calls.slice(-2)).toEqual([{ action: 'click' }, { action: 'wait', state: 'hidden' }]);
      });
    }
  }

  it('defaults to all', async () => {
    const { page, calls } = fakePage('en');
    expect(await setPrivacyChoice(page)).toBe(true);
    expect(calls).toContainEqual({ role: 'button', name: privacyTranslations['Privacy.ALLOW_ALL'].en, exact: true });
  });

  it('reports an absent banner without clicking', async () => {
    const { page, calls } = fakePage(null);
    expect(await setPrivacyChoice(page)).toBe(false);
    expect(calls.some((call) => call.action === 'click')).toBe(false);
  });

  it('rejects unknown choices before querying the page', async () => {
    const { page, calls } = fakePage('en');
    await expect(setPrivacyChoice(page, 'close')).rejects.toThrow('Unknown privacy choice');
    expect(calls).toEqual([]);
  });
});

it('uses the translation keys rendered by the banner', () => {
  const banner = readFileSync(resolve('src/privacy/PrivacyBanner.jsx'), 'utf8');
  expect(banner).toMatch(/id="privacy-banner-title"[\s\S]*?t\('Privacy\.CHOICE_TITLE'\)/);
  expect(banner).toMatch(/privacy\.necessaryOnly\('banner'\)[\s\S]*?t\('Privacy\.NECESSARY_ONLY'\)/);
  expect(banner).toMatch(/privacy\.acceptAll\('banner'\)[\s\S]*?t\('Privacy\.ALLOW_ALL'\)/);
});

it('builds the package e2e export and its dependencies', () => {
  const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
  const build = JSON.parse(readFileSync(resolve('tsconfig.build.json'), 'utf8'));
  // The build emits dist/<path>.js from src/<path>.js (rootDir src, include src).
  expect(build.compilerOptions.rootDir).toBe('./src');
  expect(build.include).toContain('src');
  expect(pkg.exports['./e2e']).toBe('./dist/entries/e2e.js');
  const entry = readFileSync(resolve('src/entries/e2e.js'), 'utf8');
  expect(entry).toMatch(/export\s*\{\s*setPrivacyChoice\s*\}\s*from/);
  expect(Object.keys(pkg.peerDependencies ?? {})).not.toContain('@playwright/test');
  expect(Object.keys(pkg.dependencies ?? {})).not.toContain('@playwright/test');
});
