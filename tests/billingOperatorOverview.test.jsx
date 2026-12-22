// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('./billingTestKit')).reactI18nextMock);

import { OperatorOverview } from '../src/billing/OperatorOverview';
import { billingTranslations } from '../src/i18n/billingTranslations';
import { makeApi } from './billingTestKit';

const overview = (bySource) => ({
  accounts: { active: 8, by_source: bySource },
  subscriptions: { new: 4, ended: 2 },
  tokens: { granted: 5000, used: 3000, expired: 100 },
  ai_cost: { usd_micros: 0, usd_micros_per_used_token: null, by_model: [] },
});

afterEach(cleanup);

describe('OperatorOverview without free access', () => {
  it.each([
    ['an answer without free access', { subscription: {}, team_seat: 2 }],
    ['an answer that still carries free access', { subscription: {}, team_seat: 2, free_access: 7 }],
  ])('renders the tiles and no free-access line for %s', async (_label, bySource) => {
    const api = makeApi({ getOperatorOverview: vi.fn().mockResolvedValue(overview(bySource)) });
    render(<OperatorOverview api={api} />);
    expect(await screen.findByText(`${billingTranslations['Billing.OP_TEAM_SEAT'].de}: 2`)).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
    expect(screen.queryByText(/freigeschaltet|OP_FREE_ACCESS/i)).toBeNull();
  });
});
