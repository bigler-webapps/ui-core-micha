import { describe, expect, it } from 'vitest';
import * as core from '../src/index';

const REMOVED = [
  'PlanPicker', 'SubscriptionSection', 'WithdrawalSection', 'FreeAccessSwitch', 'BillingAccessCell',
  'useBillingUsersColumn', 'WithdrawalDialog', 'ContractSummary', 'CancellationDialog',
  'DeclarationForm', 'DeclarationConfirm', 'createCheckoutIdempotencyKey',
];

describe('public billing exports', () => {
  it('no longer exports the legacy billing surfaces', () => {
    for (const name of REMOVED) expect(core[name], name).toBeUndefined();
  });
});
