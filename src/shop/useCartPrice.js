import { useCallback, useEffect, useState } from 'react';

/**
 * The server's price for the current cart and choice. `price` is null until the answer for exactly this request is
 * there; `methods` is the latest answer, for the lists of delivery and payment methods while the next one is fetched.
 */
export function useCartPrice(shop, lines, delivery = null, payment = null) {
  const request = lines.length
    ? JSON.stringify({ lines: lines.map(({ id, quantity }) => ({ id, quantity })), delivery, payment })
    : '';
  const [answer, setAnswer] = useState({ request: '', price: null, failed: false });
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!request) return undefined;
    let current = true;
    Promise.resolve()
      .then(() => shop.api.getPrice(JSON.parse(request)))
      .then(
        (price) => { if (current) setAnswer({ request, price, failed: false }); },
        () => { if (current) setAnswer((previous) => ({ ...previous, request, failed: true })); },
      );
    return () => { current = false; };
  }, [shop, request, round]);

  const refresh = useCallback(() => {
    setAnswer((previous) => ({ ...previous, request: '', failed: false }));
    setRound((value) => value + 1);
  }, []);
  const accept = useCallback((price) => setAnswer({ request, price, failed: false }), [request]);

  const matches = Boolean(request) && answer.request === request;
  return {
    price: matches && !answer.failed ? answer.price : null,
    methods: request ? answer.price : null,
    failed: matches && answer.failed,
    refresh,
    accept,
  };
}
