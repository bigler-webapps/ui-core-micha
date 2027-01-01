import React from 'react';
import { Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatAmount, isCharged } from './amounts';
import { OptionCards } from './OptionCards';
import { Notice, SectionTitle, ShopSection } from './parts';

/** Delivery methods as the server offers them; `children` are the app's own delivery fields. */
export function DeliverySection({ methods, freeFrom, value, descriptions, onChange, children }) {
  const { t, i18n } = useTranslation();
  const amount = (raw) => formatAmount(raw, i18n.language);
  const options = methods.map((method) => {
    const disabled = !method.available;
    const own = descriptions?.[method.id]?.description ?? '';
    const free = method.id === 'shipping' && isCharged(method.price) && isCharged(freeFrom)
      ? t('Shop.FREE_FROM', { amount: amount(freeFrom) }) : '';
    return {
      id: method.id,
      disabled,
      title: t(method.id === 'pickup' ? 'Shop.PICKUP' : 'Shop.SHIPPING'),
      amount: disabled ? '' : (isCharged(method.price) ? amount(method.price) : t('Shop.FREE')),
      description: disabled
        ? t(method.id === 'shipping' ? 'Shop.SHIPPING_UNAVAILABLE' : 'Shop.UNAVAILABLE_NOW')
        : [own, free].filter(Boolean).join(', '),
    };
  });
  return (
    <ShopSection>
      <SectionTitle>{t('Shop.DELIVERY')}</SectionTitle>
      <OptionCards label={t('Shop.DELIVERY')} options={options} value={value} onChange={onChange} columns={2} />
      {children}
    </ShopSection>
  );
}

/** Payment methods; with a single one there is nothing to choose. */
export function PaymentSection({ methods, value, down, onChange }) {
  const { t, i18n } = useTranslation();
  const describe = (id) => t(`Shop.DESC_${id}`, { defaultValue: '' });
  const choice = methods.length > 1;
  const title = t(choice ? 'Shop.PAYMENT_CHOICE' : 'Shop.PAYMENT');
  const options = methods.map((method) => {
    const disabled = !method.available || (down && method.id === 'online');
    return {
      id: method.id,
      disabled,
      title: t(`Shop.PAY_${method.id}`, { defaultValue: method.id }),
      amount: isCharged(method.surcharge) ? `+ ${formatAmount(method.surcharge, i18n.language)}` : '',
      description: disabled ? t('Shop.UNAVAILABLE_NOW') : describe(method.id),
    };
  });
  const single = methods[0]?.id === 'online' ? t('Shop.SINGLE_ONLINE') : describe(methods[0]?.id);
  return (
    <ShopSection>
      <SectionTitle>{title}</SectionTitle>
      {down ? <Notice title={t('Shop.DOWN_TITLE')} text={t(choice ? 'Shop.DOWN_CHOICE' : 'Shop.DOWN_SINGLE')} /> : null}
      {choice
        ? <OptionCards label={title} options={options} value={value} onChange={onChange} />
        : <Typography>{single}</Typography>}
    </ShopSection>
  );
}
