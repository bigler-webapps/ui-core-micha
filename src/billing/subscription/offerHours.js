import { transcriptionHours } from '../billingState';
import { formatHours } from '../format';

/** "Mindestens N Stunden Transkription" for a subscription or package, or null where the line is left out. */
export function offerHoursLine(t, language, me, tokens) {
  const hours = transcriptionHours(me, tokens);
  if (hours === null) return null;
  return t(hours === 1 ? 'Billing.OFFER_HOURS_SINGLE' : 'Billing.OFFER_HOURS', { hours: formatHours(hours, language) });
}
