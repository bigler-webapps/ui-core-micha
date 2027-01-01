import { formatAmount, isCharged } from './amounts';

/** The sentence below the subtotal of the cart, from the server's delivery methods. */
export function shippingHint(price, t, language) {
  const shipping = price?.deliveries?.find((item) => item.id === 'shipping');
  const pickup = price?.deliveries?.find((item) => item.id === 'pickup');
  const amount = (value) => formatAmount(value, language);
  const hasShipping = Boolean(shipping?.available);
  const hasPickup = Boolean(pickup?.available);
  if (!hasShipping) {
    if (!hasPickup || !shipping) return '';
    return isCharged(pickup.price) ? t('Shop.HINT_PICKUP_ONLY') : t('Shop.HINT_PICKUP_ONLY_FREE');
  }
  if (hasPickup && !isCharged(shipping.price) && !isCharged(pickup.price)) return t('Shop.HINT_BOTH_FREE');
  const parts = [];
  if (!isCharged(shipping.price)) parts.push(t('Shop.HINT_SHIPPING_FREE'));
  else if (isCharged(price.free_from)) parts.push(t('Shop.HINT_SHIPPING_FROM', { amount: amount(shipping.price), free: amount(price.free_from) }));
  else parts.push(t('Shop.HINT_SHIPPING', { amount: amount(shipping.price) }));
  if (hasPickup) {
    parts.push(isCharged(pickup.price) ? t('Shop.HINT_PICKUP', { amount: amount(pickup.price) }) : t('Shop.HINT_PICKUP_FREE'));
  }
  return parts.join(' ');
}
