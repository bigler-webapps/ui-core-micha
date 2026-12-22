// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';

vi.mock('../src/auth/authApi', () => ({ updateUserProfile: vi.fn() }));

import { useAccountLanguage } from '../src/account/useAccountLanguage';
import { AuthContext } from '../src/auth/AuthContext';
import { updateUserProfile } from '../src/auth/authApi';
import { USER, makeAccountI18n } from './myAccountTestUtils';

function Picker({ name }) {
  const { language, changeLanguage } = useAccountLanguage();
  return (
    <div>
      <output data-testid={`language-${name}`}>{language}</output>
      {['de', 'en', 'fr'].map((code) => (
        <button key={code} type="button" onClick={() => changeLanguage(code)}>{`${name} ${code}`}</button>
      ))}
    </div>
  );
}

let i18n;
let login;

beforeEach(async () => {
  vi.resetAllMocks();
  // A new instance per test: the shared state of the hook belongs to the instance.
  i18n = await makeAccountI18n('en');
  login = vi.fn();
  updateUserProfile.mockImplementation(async ({ language }) => ({ ...USER, language }));
});
afterEach(() => cleanup());

function mount({ user = null, loading = false, pickers = ['header'] } = {}) {
  const tree = (state) => (
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={{ user: state.user, loading: state.loading, login }}>
        {pickers.map((name) => <Picker key={name} name={name} />)}
      </AuthContext.Provider>
    </I18nextProvider>
  );
  let state = { user, loading };
  const view = render(tree(state));
  return (next) => {
    state = { ...state, ...next };
    view.rerender(tree(state));
  };
}

const choose = (code, name = 'header') => fireEvent.click(screen.getByRole('button', { name: `${name} ${code}` }));
const shows = (code, name = 'header') => waitFor(() => {
  expect(screen.getByTestId(`language-${name}`).textContent).toBe(code);
  expect(i18n.language).toBe(code);
});

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

describe('useAccountLanguage', () => {
  it('saves the choice of a signed-in person on the account', async () => {
    mount({ user: USER });
    choose('fr');

    await shows('fr');
    await waitFor(() => expect(login).toHaveBeenCalledWith(expect.objectContaining({ language: 'fr' })));
    expect(updateUserProfile).toHaveBeenCalledWith({ language: 'fr' });
  });

  it('sends nothing for a visitor', async () => {
    mount();
    choose('fr');
    await shows('fr');
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it('shows the language of the account after signing in, also after a visitor choice', async () => {
    const update = mount();
    choose('de');
    await shows('de');

    update({ user: { ...USER, language: 'fr' } });
    await shows('fr');
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it('keeps the chosen language when saving fails and the account still says the old one', async () => {
    updateUserProfile.mockRejectedValue(new Error('offline'));
    const update = mount({ user: USER });
    choose('fr');
    await shows('fr');
    await waitFor(() => expect(updateUserProfile).toHaveBeenCalled());

    update({ user: { ...USER } });
    await shows('fr');
    // Let the effect run again while the account still says the old language: only the guard keeps the choice.
    update({ loading: true });
    update({ loading: false });
    await shows('fr');
    expect(login).not.toHaveBeenCalled();
  });

  it.each([
    ['signing out', null, 'fr'],
    ['switching to another account', { ...USER, id: 9, language: 'de' }, 'de'],
  ])('does not hand a late answer to the account after %s', async (_name, nextUser, screenLanguage) => {
    const pending = deferred();
    updateUserProfile.mockReturnValueOnce(pending.promise);
    const update = mount({ user: USER });
    choose('fr');
    await waitFor(() => expect(updateUserProfile).toHaveBeenCalledTimes(1));

    update({ user: nextUser });
    await act(async () => { pending.resolve({ ...USER, language: 'fr' }); });

    expect(login).not.toHaveBeenCalled();
    await shows(screenLanguage);
  });

  it('is not turned back by the account that was still loading when the person chose', async () => {
    const update = mount({ loading: true });
    choose('fr');
    await shows('fr');

    update({ user: { ...USER, language: 'de' }, loading: false });
    await waitFor(() => expect(updateUserProfile).toHaveBeenCalledWith({ language: 'fr' }));
    await shows('fr');
  });

  it('lets the later of two quick choices win over a slow save', async () => {
    const first = deferred();
    const second = deferred();
    updateUserProfile.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const update = mount({ user: USER });

    choose('fr');
    await waitFor(() => expect(updateUserProfile).toHaveBeenCalledTimes(1));
    choose('de');
    await shows('de');

    first.resolve({ ...USER, language: 'fr' });
    await waitFor(() => expect(updateUserProfile).toHaveBeenCalledTimes(2));
    expect(login).not.toHaveBeenCalled();
    update({ user: { ...USER, language: 'fr' } });
    await shows('de');

    second.resolve({ ...USER, language: 'de' });
    await waitFor(() => expect(login).toHaveBeenCalledTimes(1));
    expect(login).toHaveBeenCalledWith(expect.objectContaining({ language: 'de' }));
  });

  it('shares the choice between two pickers of an app', async () => {
    const update = mount({ user: USER, pickers: ['header', 'menu'] });
    choose('fr', 'menu');
    await shows('fr', 'header');
    await shows('fr', 'menu');

    update({ user: { ...USER, language: 'de' } });
    await shows('fr', 'header');
    expect(updateUserProfile).toHaveBeenCalledTimes(1);
  });

  it('takes the language of the account again after signing out and in', async () => {
    const update = mount({ user: USER });
    choose('fr');
    await shows('fr');
    await waitFor(() => expect(login).toHaveBeenCalled());

    update({ user: null });
    update({ user: { ...USER, language: 'de' } });
    await shows('de');
  });
});
