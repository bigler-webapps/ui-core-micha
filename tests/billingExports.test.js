import { describe, expect, it } from 'vitest';
import * as core from '../src/index';

const FUNCTIONS = [
  'SubscriptionPage', 'CheckoutStatus', 'TeamManagement', 'TeamSection', 'InvitationSection',
  'PayingSourceBadge', 'ProjectBillingSection', 'UserGroupSelect',
  'TokenBalanceBadge', 'TokenCostPreview', 'AccessEndedBanner', 'OperatorOverview',
  'useProjectSource', 'useTeam', 'useTeamSources', 'useUserGroups', 'useOperatorAccounts', 'useBilling',
  'createBillingApi', 'createTermsApi',
];
const OBJECTS = ['defaultBillingApi', 'defaultTermsApi', 'billingTranslations'];

describe('billing exports', () => {
  it('exports the billing components, hooks and factories', () => {
    for (const name of FUNCTIONS) expect(typeof core[name], name).toBe('function');
  });

  it('exports the default clients and the translations', () => {
    for (const name of OBJECTS) expect(typeof core[name], name).toBe('object');
  });
});
