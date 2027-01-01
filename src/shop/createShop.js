import { createCart } from './cartStore';
import { createOrderSession } from './orderSession';
import { isOver, refusalOf } from './orderState';

const API_FUNCTIONS = ['getPrice', 'placeOrder', 'getSummary', 'getState', 'takeBack'];

/**
 * One shop of an app, created once and handed to every part of `ui-core-micha/shop`. The app passes the functions
 * that talk to its server; the package knows no address.
 */
export function createShop({
  id = 'shop', api, maxQuantity = 99, openUrl = (url) => window.location.assign(url),
  pollInterval = 3000, pollTimeout = 180000,
} = {}) {
  const missing = API_FUNCTIONS.filter((name) => typeof api?.[name] !== 'function');
  if (missing.length) throw new TypeError(`createShop: api.${missing.join(', api.')} must be a function.`);

  const cart = createCart({ key: `ucm.shop.${id}.cart`, maxQuantity });
  const order = createOrderSession({ key: `ucm.shop.${id}.order` });
  let checked = false;

  const settle = (reference) => {
    cart.settle(reference, order.orderedLines(reference));
    order.finish(reference);
  };
  const release = (reference) => {
    cart.forgetOrder(reference);
    order.release(reference);
  };

  return {
    api,
    cart,
    order,
    openUrl,
    pollInterval,
    pollTimeout,
    maxQuantity,
    settle,
    release,
    openCart: () => cart.setOpen(true),
    closeCart: () => cart.setOpen(false),
    add: (line, quantity) => {
      cart.add(line, quantity);
      cart.setOpen(true);
    },
    // Once per page load: a customer who closed the page after paying must not find the articles again.
    checkLastOrder: async () => {
      const reference = cart.get().lastOrder?.reference;
      if (checked || !reference) return;
      checked = true;
      try {
        const state = await api.getState(reference);
        if (state?.status === 'paid') settle(reference);
        else if (isOver(state?.status)) release(reference);
      } catch (error) {
        if (refusalOf(error)?.code === 'not_found') release(reference);
      }
    },
  };
}
