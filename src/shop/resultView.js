import { formatTime } from './amounts';
import { isOver } from './orderState';

// Which heading, text and payment line belong to a state of the order.

const withEmail = (t, key, email) => (email ? t(`Shop.${key}_EMAIL`, { email }) : t(`Shop.${key}`));

export function resultView({ order, summary, email, hasCart, t, language }) {
  const status = order?.status;
  const online = { icon: 'clock', payLine: '' };
  if (status === 'paid') {
    return { icon: 'done', title: t('Shop.PAID_TITLE'), text: withEmail(t, 'PAID_TEXT', email), payLine: t('Shop.STATUS_paid'), actions: 'back' };
  }
  if (status === 'processing') {
    return { icon: 'pending', title: t('Shop.PENDING_TITLE'), text: t('Shop.PENDING_TEXT'), payLine: t('Shop.STATUS_pending') };
  }
  if (status === 'open') {
    const time = formatTime(order.expires_at, language);
    return {
      ...online,
      title: t('Shop.OPEN_TITLE'),
      text: time ? t('Shop.OPEN_TEXT_UNTIL', { time }) : t('Shop.OPEN_TEXT'),
      payLine: t('Shop.STATUS_open'),
      actions: 'pay',
    };
  }
  if (isOver(status)) {
    return {
      ...online,
      title: t('Shop.EXPIRED_TITLE'),
      text: [t('Shop.EXPIRED_TEXT'), hasCart ? t('Shop.EXPIRED_CART') : ''].filter(Boolean).join(' '),
      actions: 'reorder',
    };
  }
  if (status === 'received') {
    const pickup = summary.delivery?.id === 'pickup';
    const known = summary.payment === 'cash' || summary.payment === 'invoice';
    let key = 'RECEIVED_TEXT';
    if (summary.payment === 'cash') key = 'CASH_TEXT';
    else if (summary.payment === 'invoice') key = pickup ? 'INVOICE_PICKUP' : 'INVOICE_SHIPPING';
    return {
      icon: 'done',
      title: t('Shop.RECEIVED_TITLE'),
      text: withEmail(t, key, email),
      payLine: known ? t(`Shop.STATUS_${summary.payment}`) : t(`Shop.PAY_${summary.payment}`, { defaultValue: summary.payment }),
      actions: 'back',
    };
  }
  return null;
}
