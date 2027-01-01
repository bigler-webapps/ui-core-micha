const STRIPE_CHECKOUT = 'https://checkout.stripe.com';

/**
 * True only for the checkout page of Stripe, or an address on the app's own host (what the core's test transport
 * returns). Anything else is not opened, whatever the server says.
 */
export function isPaymentPage(value, location = window.location) {
  if (typeof value !== 'string' || !value) return false;
  let url;
  try { url = new URL(value, location.origin); } catch { return false; }
  if (url.username || url.password) return false;
  if (url.origin === STRIPE_CHECKOUT) return true;
  return ['http:', 'https:'].includes(url.protocol) && url.protocol === location.protocol && url.host === location.host;
}
