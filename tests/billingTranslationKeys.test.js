import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { billingTranslations } from '../src/i18n/billingTranslations';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';

const billing = (suffixes) => suffixes.trim().split(/\s+/).map((suffix) => `Billing.${suffix}`);

// Keys of the subscription page, the team surfaces, the project billing and the group column.
const ADDED = billing(`
  PAGE_TITLE USAGE_TITLE USAGE_MONTH_TITLE SUB_LOAD_ERROR RELOAD TEAM_LEFT
  SUB_ERR_TRIAL SUB_ERR_RESUME SUB_ERR_ALREADY SUB_ERR_IN_TEAM SUB_ERR_CANCEL SUB_ERR_CHECKOUT
  BALANCE_TITLE BALANCE_TOKENS BALANCE_EXPIRING BALANCE_EMPTY BALANCE_EMPTY_NEXT
  CAP_LABEL USAGE_OF USAGE_RESET CAP_REACHED
  SUB_PERSONAL SUB_TEAM SUB_CARD STATUS_ACTIVE STATUS_CANCELLED STATUS_ENDED STATUS_REFUNDED
  SUB_PRICE PRICE_PER_MONTH SUB_CREDIT SUB_RENEWS SUB_CANCELLED_AT SUB_ENDED_ON
  SUB_MANAGE_TEAM SUB_CANCEL SUB_RESUME SUB_CANCEL_TITLE SUB_CANCEL_BODY BACK
  TRIAL_TITLE TRIAL_SIZE TRIAL_FREE TRIAL_START TRIAL_ACTIVE_UNTIL TRIAL_REMAINING TRIAL_USED
  OFFERS_TITLE NO_OFFERS SUBSCRIBE BUY TOKEN_PACKAGES OFFER_MAX_MEMBERS TEAM_OFFER_MEMBER_HINT
  BUY_SUBSCRIBE_TITLE BUY_PACKAGE_TITLE BUY_CONTINUE
  BUY_PER_MONTH BUY_VALUE_PER_MONTH BUY_TAX_INCLUDED BUY_LABEL_TOKENS BUY_LABEL_SEATS BUY_LABEL_MEMBERS
  BUY_LABEL_NOTICE BUY_LABEL_CREDIT BUY_LABEL_SELLER BUY_CREDIT_OWN BUY_SEATS BUY_MEMBERS_UP_TO BUY_NOTICE
  BUY_PAYMENT_NOTE
  PRICES_TITLE PRICES_MODEL PRICES_INPUT PRICES_OUTPUT PRICES_SPEECH PRICES_SPEECH_UNIT
  LEGAL_PRICES LEGAL_SELLER LEGAL_TERMS LEGAL_PRIVACY LEGAL_CANCELLATION
  TOKENS_NEED_ANY BALANCE_OWN_PAYER
  STATUS_PAYMENT_FAILED SUB_ACCESS_UNTIL PAYMENT_HINT PAYMENT_HINT_LINK SUB_CANCEL_BODY_NOW SUB_NOW_SOLO SUB_NOW_TEAM
  OFFERS_PAY_OR_CANCEL

  TEAM_LOADING TEAM_LOAD_ERROR TEAM_NONE TEAM_POOL TEAM_BALANCE TEAM_TOKENS
  TEAM_MEMBERS TEAM_MEMBERS_OF TEAM_PAYER TEAM_REMOVE TEAM_REMOVE_NAMED
  TEAM_INVITATIONS TEAM_INVITATIONS_OPEN TEAM_EMAIL TEAM_INVITE TEAM_INVALID_EMAIL TEAM_FULL
  TEAM_INVITATION_OPEN TEAM_WITHDRAW TEAM_WITHDRAW_NAMED TEAM_NO_INVITATIONS
  TEAM_PROJECTS TEAM_PROJECTS_BOUND TEAM_ON_TEAM TEAM_BIND TEAM_UNBIND TEAM_BIND_NAMED TEAM_UNBIND_NAMED
  TEAM_NO_PROJECTS TEAM_ERR_INVITE TEAM_ERR_REMOVE TEAM_ERR_WITHDRAW TEAM_ERR_BIND TEAM_ERR_UNBIND
  TEAM_ERR_LEAVE TEAM_SECTION_TITLE TEAM_SECTION_MEMBER TEAM_ROW_NAME TEAM_ROW_PROJECTS
  TEAM_PROJECTS_NONE TEAM_LEAVE

  INVITE_TITLE INVITE_TEAM INVITE_ACCEPT INVITE_DECLINE INVITE_CLOSE
  INVITE_HINT_MEMBER INVITE_HINT_PAYER INVITE_HINT_BLOCKED INVITE_GONE
  INVITE_ERR_IN_TEAM INVITE_ERR_FULL INVITE_ERR_ACCEPT INVITE_ERR_DECLINE

  PAYING_SOURCE_TEAM_POOL PAYING_SOURCE_OWN_TOKENS PAYING_SOURCE_OWN_ACCOUNT
  PROJECT_BILLING PROJECT_LOADING PROJECT_LOAD_ERROR PROJECT_BILLED_VIA PROJECT_VIA_TEAM
  PROJECT_BALANCE PROJECT_BALANCE_POOL PROJECT_BALANCE_OWN PROJECT_POOL_EMPTY PROJECT_POOL_NOTE

  GROUP_USER GROUP_PRIVILEGED GROUP_OPERATOR GROUP_FOR GROUP_COLUMN GROUP_SAVE_ERROR

  SUB_REFUNDED_ON INVITE_UNTIL INVITE_PRODUCT_UNTIL
  TEAM_RENAME TEAM_NAME TEAM_NAME_SAVE TEAM_NAME_CANCEL TEAM_INVALID_NAME TEAM_ERR_RENAME
`);

const REMOVED = billing(`
  TEAM_ROW_SEATS TEAM_ROW_PAYMENT TEAM_OFFER_TITLE TEAM_POOL_EXPIRING
  SEATS_ADD SEATS_one SEATS_other SEAT_PICK
  ORIGIN_HEADER ORIGIN_trial ORIGIN_LINE EXPIRES_ON NEVER_EXPIRES PURCHASES
  WITHDRAWAL_REFUND WITHDRAWAL_TITLE WITHDRAW_CONTRACT
  CHOOSE_PLAN CONTINUE_TO_PAYMENT MANAGE ERROR_PORTAL ERROR_CHECKOUT
  OP_FREE_ACCESS OP_FREE_ACCESS_SHORT OP_REVOKE_TITLE
  CONTRACT_TITLE CONTRACT_PHASE_INITIAL CONTRACT_PHASE_NONE
  DECLARATION_SUBMIT DECLARATION_CONFIRM CANCEL_TYPE_LABEL CANCEL_ORDINARY CANCEL_EXTRAORDINARY
  REFUND_STATUS_PENDING PLAN_CONTINUATION
  REFUND_VIA_STRIPE PRICES_PER_ACTION PRICE_ROW PRICE_AUDIO_LABEL
  PAY_IN_CURRENCY BUY_CREDIT_TO
`);

const sourceFiles = (entryPath) => (fs.statSync(entryPath).isDirectory()
  ? fs.readdirSync(entryPath).flatMap((name) => sourceFiles(path.join(entryPath, name)))
  : [entryPath]);

const readers = [
  'src/billing',
  'src/components/UserGroupSelect.jsx',
  'src/components/UserListComponent.jsx',
].flatMap((entryPath) => sourceFiles(path.resolve(entryPath)));

describe('billing translation keys', () => {
  it('provides every added key in all five locales', () => {
    const formal = createUiCoreTranslations();
    const informal = createUiCoreTranslations({ germanVariant: 'informal' });
    for (const key of ADDED) {
      for (const locale of ['de', 'en', 'fr', 'sw']) expect(formal[key]?.[locale]?.trim(), `${key}.${locale}`).toBeTruthy();
      expect(billingTranslations[key].de_informal?.trim(), `${key}.de_informal`).toBeTruthy();
      expect(informal[key].de, key).toBe(billingTranslations[key].de_informal);
    }
  });

  it('keeps no key of the removed billing UI', () => {
    const aggregate = createUiCoreTranslations();
    for (const key of REMOVED) {
      expect(Object.hasOwn(billingTranslations, key), key).toBe(false);
      expect(Object.hasOwn(aggregate, key), key).toBe(false);
    }
  });

  it('defines every key the billing sources name', () => {
    const sources = readers.map((file) => fs.readFileSync(file, 'utf8'));
    // Every quoted key, so that keys held in maps and ternaries are covered as well as direct `t()` calls.
    const named = sources.flatMap((source) => [...source.matchAll(/'(Billing\.[A-Za-z0-9_]+)'/g)].map((match) => match[1]));
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((key) => !Object.hasOwn(billingTranslations, key))).toEqual([]);
    // A template-built key would escape the check above; enumerate its suffixes here before adding one.
    for (const source of sources) expect(source).not.toMatch(/`Billing\./);
  });
});
