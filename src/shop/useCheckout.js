import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { buildOrder, formSections, optionsOf, serverFieldErrors, validateFields } from './formFields';
import { useCartPrice } from './useCartPrice';
import { useOrderSubmit } from './useOrderSubmit';
import { useShopCart } from './useShopCart';

const FALLBACK_DELIVERIES = [];

/** The state of the order form: entered data, choices, amounts, messages and sending. */
export function useCheckout({ shop, fields, billingAddress, defaultDelivery = 'pickup', onPlaced }) {
  const { t } = useTranslation();
  const { lines, count } = useShopCart(shop);
  const draft = useSyncExternalStore(shop.order.subscribe, shop.order.get, shop.order.get);
  const delivery = draft.delivery ?? defaultDelivery;
  const payment = draft.payment ?? 'online';
  const { values, sameBilling } = draft;
  const amounts = useCartPrice(shop, lines, delivery, payment);
  const cartSignature = JSON.stringify(lines.map(({ id, quantity }) => [id, quantity]));

  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [focusRound, setFocusRound] = useState(0);
  const formRef = useRef(null);

  // A message about the cart is over once the cart has changed.
  const notice = message && (!message.cart || message.cart === cartSignature) ? message : null;
  const [refusedShipping, setRefusedShipping] = useState('');
  const [refusedOnline, setRefusedOnline] = useState('');

  const deliveries = (amounts.methods?.deliveries ?? FALLBACK_DELIVERIES).map((method) => (
    method.id === 'shipping' && refusedShipping === cartSignature ? { ...method, available: false } : method
  ));
  // An unavailable online payment stays visible; any other unavailable method is not offered.
  const payments = (amounts.methods?.payments ?? []).filter((method) => method.available || method.id === 'online');
  const online = payments.find((method) => method.id === 'online');
  const down = Boolean(online) && (!online.available || refusedOnline === cartSignature);

  const sections = formSections({ fields, billingAddress, delivery, sameBilling, t });

  useEffect(() => {
    if (!amounts.price) return;
    const change = {};
    const chosen = deliveries.find((method) => method.id === delivery);
    const otherDelivery = deliveries.find((method) => method.available);
    if (!chosen?.available && otherDelivery) change.delivery = otherDelivery.id;
    const offered = payments.find((method) => method.id === payment);
    if (!offered) {
      const next = online ?? payments[0];
      if (next) change.payment = next.id;
    }
    if (Object.keys(change).length) shop.order.update(change);
  });

  useEffect(() => {
    if (focusRound) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [focusRound]);

  const refuseFields = (next) => {
    setErrors(next);
    setMessage({ type: 'required' });
    setFocusRound((value) => value + 1);
  };

  const onRefusal = (refusal) => {
    if (refusal.code === 'invalid') {
      const next = serverFieldErrors(sections, values, refusal.fields);
      if (Object.keys(next).length) refuseFields(next);
      else setMessage({ type: 'failed' });
    } else if (refusal.code === 'line_unavailable') {
      const line = lines.find((item) => String(item.id) === String(refusal.line?.id ?? refusal.line));
      setMessage({ type: 'stock', cart: cartSignature, name: [line?.name, line?.variant].filter(Boolean).join(', ') });
    } else if (refusal.code === 'shipping_not_possible') {
      setRefusedShipping(cartSignature);
      setMessage({ type: 'noship', cart: cartSignature });
      amounts.refresh();
    } else if (refusal.code === 'amount_changed') {
      const total = refusal.price?.total;
      if (total !== undefined) amounts.accept(refusal.price);
      else amounts.refresh();
      setMessage({ type: 'changed', cart: cartSignature });
    } else if (refusal.code === 'payments_unavailable') {
      setRefusedOnline(cartSignature);
      setMessage(null);
      amounts.refresh();
    } else {
      setMessage({ type: 'failed' });
    }
  };

  const { busy, send } = useOrderSubmit({ shop, onPlaced, onRefusal, onFailure: (type) => setMessage({ type }) });

  const submit = (event) => {
    event.preventDefault();
    if (!lines.length) return;
    const invalid = validateFields(sections, values);
    if (Object.keys(invalid).length) {
      refuseFields(invalid);
      return;
    }
    if (!amounts.price) return;
    setErrors({});
    setMessage(null);
    const order = buildOrder({ sections, values, delivery, payment, lines, total: amounts.price.total });
    void send(order);
  };

  const setValue = (name, value) => {
    const next = { ...values, [name]: value };
    // A selection that depended on the changed one and no longer fits is cleared.
    for (const field of [...sections.contact, ...sections.delivery, ...sections.address, ...sections.billing]) {
      if (field.type === 'select' && next[field.input] && !optionsOf(field, next).some((option) => String(option.value) === next[field.input])) {
        next[field.input] = '';
      }
    }
    shop.order.update({ values: next });
    if (errors[name]) {
      const remaining = { ...errors };
      delete remaining[name];
      setErrors(remaining);
      if (!Object.keys(remaining).length && notice?.type === 'required') setMessage(null);
    }
  };

  const setDelivery = (id) => {
    shop.order.update({ delivery: id });
    setErrors({});
    if (notice?.type === 'required') setMessage(null);
  };

  return {
    lines, count, values, sameBilling, delivery, payment, sections, deliveries, payments, down, errors, notice, busy,
    price: amounts.price,
    priceFailed: amounts.failed,
    freeFrom: amounts.methods?.free_from,
    retryPrice: amounts.refresh,
    formRef, submit, setValue, setDelivery,
    setPayment: (id) => shop.order.update({ payment: id }),
    setSameBilling: (same) => shop.order.update({ sameBilling: same }),
  };
}
