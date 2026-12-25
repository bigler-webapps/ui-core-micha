// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const confirmRegistration = vi.hoisted(() => vi.fn());

vi.mock('../src/auth/authApi', () => ({ confirmRegistration }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { exists: () => false, t: (key) => key } }),
}));

import { AuthContext } from '../src/auth/AuthContext';
import { SignupConfirmContent } from '../src/components/SignupConfirmContent';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const passwordField = () => screen.getByLabelText(/Auth.LOGIN_PASSWORD_LABEL/, { selector: 'input' });

function fillPassword(password) {
  fireEvent.change(passwordField(), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Auth.SIGNUP_CONFIRM_SUBMIT' }));
}

describe('SignupConfirmContent', () => {
  it('confirms with the host token and reports success without arguments and without signing in', async () => {
    const onSuccess = vi.fn();
    const login = vi.fn();
    confirmRegistration.mockResolvedValue({});
    render(
      <AuthContext.Provider value={{ user: null, login }}>
        <SignupConfirmContent token="private-token" onSuccess={onSuccess} />
      </AuthContext.Provider>,
    );

    fillPassword('StrongPass123');

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onSuccess).toHaveBeenCalledWith();
    expect(confirmRegistration).toHaveBeenCalledWith({ token: 'private-token', password: 'StrongPass123' });
    expect(login).not.toHaveBeenCalled();
    await waitFor(() => expect(passwordField().value).toBe(''));
  });

  it('validates locally and shows a server rejection without reporting success', async () => {
    const onSuccess = vi.fn();
    confirmRegistration.mockRejectedValueOnce({ code: 'Auth.PENDING_TOKEN_INVALID' });
    render(<SignupConfirmContent token="private-token" onSuccess={onSuccess} />);

    fillPassword('short');
    expect(screen.getByText('Auth.PASSWORD_TOO_SHORT_LOCAL')).toBeTruthy();
    expect(confirmRegistration).not.toHaveBeenCalled();

    fillPassword('StrongPass123');
    await waitFor(() => expect(screen.getByText('Auth.PENDING_TOKEN_INVALID')).toBeTruthy());
    // A link that no longer works leaves no form to send again.
    expect(screen.queryByLabelText(/Auth.LOGIN_PASSWORD_LABEL/, { selector: 'input' })).toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('shows only the invalid-link message without a token and hides navigation without handlers', () => {
    render(<SignupConfirmContent token="" />);
    expect(screen.getByText('Auth.PENDING_TOKEN_INVALID')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
