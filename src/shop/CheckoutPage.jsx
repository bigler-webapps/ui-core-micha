import React, { useId } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatAmount } from './amounts';
import { CheckoutMessage } from './CheckoutMessage';
import { FieldGrid, FormField } from './FormField';
import { DeliverySection, PaymentSection } from './MethodSections';
import { OrderAmounts, VatRow } from './OrderAmounts';
import { Row, SectionTitle, ShopSection, Surface, TextAction } from './parts';
import { useCheckout } from './useCheckout';

const NARROW = '@container (max-width: 800px)';
const WIDE_ONLY = { [NARROW]: { display: 'none' } };
const NARROW_ONLY = { display: 'none', [NARROW]: { display: 'block' } };

/**
 * The order form. `fields`, `billingAddress`, `defaultDelivery` and `deliveries` describe the shop's form;
 * `challenge` (check against robots) and `legal` are the app's and are placed above the button. `onPlaced(reference)`
 * shows the page of an order that needs no payment page, `onBack` leads back to the products.
 */
export function CheckoutPage({
  shop, fields, billingAddress, defaultDelivery, deliveries, challenge, legal, submitDisabled = false, onBack, onPlaced,
}) {
  const { t, i18n } = useTranslation();
  const summaryId = useId();
  const form = useCheckout({ shop, fields, billingAddress, defaultDelivery, onPlaced });
  const { price, sections, values, errors, delivery, payment } = form;
  const total = formatAmount(price?.total, i18n.language);

  const inputs = (list) => list.map((field) => (
    <FormField key={field.input} field={field} values={values} value={values[field.input]} error={errors[field.input]} onChange={form.setValue} />
  ));
  const address = (list, title) => (list.length ? (
    <ShopSection>
      <SectionTitle>{title}</SectionTitle>
      <FieldGrid>{inputs(list)}</FieldGrid>
    </ShopSection>
  ) : null);

  const summary = (
    <>
      <OrderAmounts
        lines={form.lines.map((line) => ({
          key: line.id, name: line.name, variant: line.variant, quantity: line.quantity,
          total: price?.lines?.find((item) => item.id === line.id)?.total,
        }))}
        delivery={delivery}
        deliveryPrice={price?.shipping}
        surcharge={price?.surcharge}
        payment={payment}
        total={price?.total}
        vat={price?.vat}
      />
      <TextAction onClick={shop.openCart}>{t('Shop.CHANGE_CART')}</TextAction>
    </>
  );

  let action = t('Shop.SUBMIT_ORDER');
  if (payment === 'online') {
    if (form.down) action = t('Shop.RETRY');
    else if (price) action = t('Shop.SUBMIT_PAY', { amount: total });
    else action = t('Shop.SUBMIT_PAY_WAIT');
  }

  return (
    <Box sx={{ containerType: 'inline-size', typography: 'body1', color: 'text.primary' }}>
      <Box
        sx={{
          display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 5, alignItems: 'start',
          maxWidth: 1100, mx: 'auto', px: 3, pt: 3.5, pb: 7,
          [NARROW]: { gridTemplateColumns: 'minmax(0, 1fr)', gap: 3, px: 2, pt: 2.5, pb: 5 },
        }}
      >
        <Box component="header" sx={{ gridColumn: '1 / -1', display: 'grid', gap: 0.5, justifyItems: 'start' }}>
          {onBack ? <TextAction onClick={onBack}>{t('Shop.BACK_TO_SHOP')}</TextAction> : null}
          <Typography component="h1" variant="h4">{t('Shop.DETAILS')}</Typography>
        </Box>
        {!form.count ? (
          <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start' }}>
            <Typography>{t('Shop.EMPTY')}</Typography>
            {onBack ? <Button variant="outlined" color="inherit" onClick={onBack}>{t('Shop.TO_PRODUCTS')}</Button> : null}
          </Box>
        ) : (
          <>
            <Box component="form" noValidate ref={form.formRef} onSubmit={form.submit} sx={{ display: 'grid', gap: 4, minWidth: 0 }}>
              <Box sx={NARROW_ONLY}>
                <Surface>
                  <Box component="details">
                    <Box component="summary" sx={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center', listStyle: 'none', '&::-webkit-details-marker': { display: 'none' } }}>
                      <Row sx={{ width: '100%' }} label={t('Shop.ORDER_COUNT', { count: form.count })} value={total} />
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1.5, pt: 1.5 }}>{summary}</Box>
                  </Box>
                </Surface>
              </Box>
              <CheckoutMessage notice={form.notice} total={total} priceFailed={form.priceFailed} onCart={shop.openCart} onRetry={form.retryPrice} />
              <ShopSection>
                <SectionTitle>{t('Shop.CONTACT')}</SectionTitle>
                <FieldGrid>{inputs(sections.contact)}</FieldGrid>
              </ShopSection>
              <DeliverySection methods={form.deliveries} freeFrom={form.freeFrom} value={delivery} descriptions={deliveries} onChange={form.setDelivery}>
                {sections.delivery.length ? <FieldGrid>{inputs(sections.delivery)}</FieldGrid> : null}
              </DeliverySection>
              {address(sections.address, t(sections.addressIsBilling ? 'Shop.BILLING_ADDRESS' : 'Shop.DELIVERY_ADDRESS'))}
              {sections.offersSame ? (
                <FormControlLabel
                  control={<Checkbox checked={form.sameBilling} onChange={(event) => form.setSameBilling(event.target.checked)} />}
                  label={t('Shop.SAME_BILLING')}
                />
              ) : null}
              {address(sections.billing, t('Shop.BILLING_ADDRESS'))}
              {form.payments.length ? (
                <PaymentSection methods={form.payments} value={payment} down={form.down} onChange={form.setPayment} />
              ) : null}
              <ShopSection>
                <FieldGrid>
                  <FormField field={sections.note} value={values.note} error={errors.note} onChange={form.setValue} />
                </FieldGrid>
                {challenge}
              </ShopSection>
              <Box sx={{ display: 'grid', gap: 1.5 }}>
                <Box sx={{ ...NARROW_ONLY, borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                  <Row label={t('Shop.TOTAL')} value={total} sx={{ typography: 'h6' }} />
                  <VatRow vat={price?.vat} />
                </Box>
                {legal ? <Typography component="div" variant="body2" color="text.secondary">{legal}</Typography> : null}
                <Button type="submit" variant="contained" fullWidth disabled={!price || form.busy || submitDisabled}>{action}</Button>
              </Box>
            </Box>
            <Box sx={{ position: 'sticky', top: 20, ...WIDE_ONLY }}>
              <Surface component="aside" aria-labelledby={summaryId}>
                <SectionTitle id={summaryId}>{t('Shop.ORDER')}</SectionTitle>
                {summary}
              </Surface>
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}

export default CheckoutPage;
