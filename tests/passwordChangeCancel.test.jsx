// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { exists: () => false, language: 'en' } }),
}));
vi.mock('../src/layout/AuthCard', () => ({ AuthCard: ({ children }) => <div>{children}</div> }));
vi.mock('../src/auth/authApi', () => ({ changePassword: vi.fn() }));

import { changePassword } from '../src/auth/authApi';
import { PasswordChangePage } from '../src/pages/PasswordChangePage';

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

const current = () => screen.getByLabelText(/Auth\.CURRENT_PASSWORD_LABEL/);
const next = () => screen.getByLabelText(/Auth\.NEW_PASSWORD_LABEL/);

async function submitTyped() {
  render(<PasswordChangePage />);
  fireEvent.change(current(), { target: { value: 'currentpw' } });
  fireEvent.change(next(), { target: { value: 'correct-horse-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Auth.CHANGE_PASSWORD_BUTTON' }));
  await waitFor(() => expect(changePassword).toHaveBeenCalledTimes(1));
}

describe('password change page and the confirmation', () => {
  it('keeps what was typed and shows no message after a cancelled confirmation', async () => {
    changePassword.mockRejectedValue(Object.assign(new Error('cancelled'), { reauthCancelled: true }));
    await submitTyped();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Auth.CHANGE_PASSWORD_BUTTON' }).disabled).toBe(false));
    expect(current().value).toBe('currentpw');
    expect(next().value).toBe('correct-horse-1');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('still empties the fields after a success', async () => {
    changePassword.mockResolvedValue(undefined);
    await submitTyped();

    await waitFor(() => expect(current().value).toBe(''));
    expect(next().value).toBe('');
  });
});
