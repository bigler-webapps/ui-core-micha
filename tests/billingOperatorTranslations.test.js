import { describe, expect, it } from 'vitest';
import { billingTranslations } from '../src/i18n/billingTranslations';

const german = {
  'Billing.OP_OVERVIEW_TITLE':'Übersicht Abos','Billing.OP_ACTIVE_ACCOUNTS':'Aktive Konten','Billing.OP_PLAN':'Abo {{plan}}','Billing.OP_TEAM_SEAT':'Team-Platz','Billing.OP_NEW_SUBSCRIPTIONS':'Neue Abos','Billing.OP_ENDED_SUBSCRIPTIONS':'Beendete Abos','Billing.OP_PACKAGES_SOLD':'Verkaufte Pakete','Billing.OP_TOKENS_GRANTED':'Token gewährt','Billing.OP_TOKENS_USED':'Token verbraucht','Billing.OP_TOKENS_EXPIRED':'Token verfallen','Billing.OP_AI_COST':'KI-Kosten','Billing.OP_COST_PER_TOKEN':'Kosten pro Token'
};
const added = ['Billing.OP_MONTH','Billing.OP_PROVIDER','Billing.OP_MODEL','Billing.OP_CALLS','Billing.OP_COST_USD','Billing.OP_LOAD_ERROR','Billing.OP_NO_AI_COST'];
describe('operator billing translations',()=>it('contains complete de/en/fr/sw copy with matching interpolation names',()=>{
  for(const [key,de] of Object.entries(german)) expect(billingTranslations[key]?.de).toBe(de);
  for(const key of [...Object.keys(german),...added]) {
    const entry=billingTranslations[key]; expect(entry, key).toBeTruthy();
    for(const lang of ['de','en','fr','sw']) expect(typeof entry[lang]).toBe('string');
    const placeholders=(text)=>[...text.matchAll(/{{(\w+)}}/g)].map((match)=>match[1]).sort();
    expect(placeholders(entry.en)).toEqual(placeholders(entry.de)); expect(placeholders(entry.fr)).toEqual(placeholders(entry.de)); expect(placeholders(entry.sw)).toEqual(placeholders(entry.de));
  }
}));
