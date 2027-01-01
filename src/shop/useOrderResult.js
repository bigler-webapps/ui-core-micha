import { useCallback, useEffect, useState } from 'react';
import { isOver, refusalOf } from './orderState';

/**
 * Summary and state of one order, from the server. A payment that is being checked is asked for again by itself,
 * for a limited time; then `stalled` is set and `recheck` starts over.
 */
export function useOrderResult(shop, reference) {
  const [result, setResult] = useState({ reference, phase: 'loading' });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    let timer;
    const started = Date.now();
    const show = (next) => { if (active) setResult({ reference, ...next }); };
    setResult((previous) => (previous.reference === reference && previous.phase === 'ready'
      ? { ...previous, stalled: false }
      : { reference, phase: 'loading' }));

    const load = async () => {
      let summary;
      try {
        summary = await shop.api.getSummary(reference);
      } catch (error) {
        show({ phase: refusalOf(error)?.code === 'not_found' ? 'missing' : 'failed' });
        return;
      }
      // Without online payment there is no payment to ask for: the order is received.
      if (summary.payment !== 'online') {
        show({ phase: 'ready', summary, order: { status: 'received' } });
        return;
      }
      let order = null;
      const ask = async () => {
        if (!active) return;
        try {
          order = await shop.api.getState(reference);
        } catch {
          if (!order) {
            show({ phase: 'failed' });
            return;
          }
        }
        const pending = order?.status === 'processing';
        const stalled = pending && Date.now() - started >= shop.pollTimeout;
        show({ phase: 'ready', summary, order, stalled });
        if (active && pending && !stalled) timer = setTimeout(ask, shop.pollInterval);
      };
      await ask();
    };
    void load();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [shop, reference, round]);

  const status = result.reference === reference ? result.order?.status : undefined;
  useEffect(() => {
    // The cart is emptied only by a paid or received order.
    if (status === 'paid' || status === 'received') shop.settle(reference);
    else if (isOver(status)) shop.release(reference);
  }, [shop, reference, status]);

  const recheck = useCallback(() => setRound((value) => value + 1), []);
  return { ...(result.reference === reference ? result : { phase: 'loading' }), recheck };
}
