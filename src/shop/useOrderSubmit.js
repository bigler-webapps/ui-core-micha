import { useEffect, useRef, useState } from 'react';
import { isOver, isPaidOrPending, readStatus, refusalOf, takeBackOrder } from './orderState';
import { isPaymentPage } from './paymentPage';

const REFUSALS = ['invalid', 'line_unavailable', 'shipping_not_possible', 'amount_changed', 'payments_unavailable', 'key_reused', 'not_found'];

/**
 * Makes sure an earlier order of this form cannot become a second one. Returns the reference to show when that
 * order is already paid or being checked, otherwise null after keeping or renewing the key.
 */
async function resolveEarlierOrder(shop, signature) {
  const { sent } = shop.order.get();
  if (!sent) return null;
  const changed = sent.signature !== signature;
  if (!sent.reference) {
    // No answer came: the same content is repeated with the same key.
    if (changed) shop.order.renewKey();
    return null;
  }
  let status = await readStatus(shop.api, sent.reference);
  if (status === 'open' && changed) status = await takeBackOrder(shop.api, sent.reference);
  if (isPaidOrPending(status)) return sent.reference;
  if (isOver(status)) {
    shop.cart.forgetOrder(sent.reference);
    shop.order.renewKey();
  }
  return null;
}

/** Sends one order per form: through double clicks, repetitions and the way back from the payment page. */
export function useOrderSubmit({ shop, onPlaced, onRefusal, onFailure }) {
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);

  const release = () => {
    sending.current = false;
    setBusy(false);
  };

  // The back button may restore the page as it was when it left for the payment page.
  useEffect(() => {
    const restored = (event) => { if (event.persisted) release(); };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);

  const send = async ({ body, receipt }) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    const signature = JSON.stringify(body);
    let earlier;
    try {
      earlier = await resolveEarlierOrder(shop, signature);
    } catch {
      // Not a refusal of the new order: the earlier one may still be open, so its key stays.
      release();
      onFailure('failed');
      return;
    }
    try {
      if (earlier) {
        release();
        onPlaced?.(earlier);
        return;
      }
      const key = shop.order.ensureKey();
      const lines = body.lines;
      const sent = shop.order.get().sent;
      if (!sent) shop.order.update({ sent: { signature, lines, receipt } });
      const answer = await shop.api.placeOrder({ key, ...body });
      shop.order.update({ sent: { signature, lines, receipt, reference: answer.reference } });
      shop.cart.rememberOrder(answer.reference, lines);
      if (answer.url === null || answer.url === undefined) {
        shop.settle(answer.reference);
        release();
        onPlaced?.(answer.reference);
      } else if (isPaymentPage(answer.url)) {
        // The button stays blocked while the browser leaves.
        shop.openUrl(answer.url);
      } else {
        release();
        onFailure('blocked');
      }
    } catch (error) {
      release();
      const refusal = refusalOf(error);
      if (refusal && REFUSALS.includes(refusal.code)) {
        // A refused order does not exist: the next one is a new one.
        shop.order.renewKey();
        onRefusal(refusal);
      } else {
        onFailure('failed');
      }
    }
  };

  return { busy, send };
}
