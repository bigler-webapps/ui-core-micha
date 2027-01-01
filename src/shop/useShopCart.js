import { useEffect, useSyncExternalStore } from 'react';

/** The cart of a shop: `{ lines, count, open }`. */
export function useShopCart(shop) {
  const { lines, open } = useSyncExternalStore(shop.cart.subscribe, shop.cart.get, shop.cart.get);
  useEffect(() => { void shop.checkLastOrder(); }, [shop]);
  return { lines, open, count: lines.reduce((sum, line) => sum + line.quantity, 0) };
}

export default useShopCart;
