import React, { useState, useSyncExternalStore } from 'react';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatAmount } from './amounts';
import { OrderAmounts } from './OrderAmounts';
import { isPaidOrPending, takeBackOrder } from './orderState';
import { Notice, SectionTitle, Surface } from './parts';
import { isPaymentPage } from './paymentPage';
import { resultView } from './resultView';
import { useCartPrice } from './useCartPrice';
import { useOrderResult } from './useOrderResult';

const ICON_SIZE = { fontSize: 40 };
const NO_LINES = [];

function StateIcon({ name }) {
  if (name === 'done') return <CheckCircleOutlineIcon aria-hidden sx={{ ...ICON_SIZE, color: 'success.main' }} />;
  if (name === 'clock') return <ScheduleIcon aria-hidden sx={{ ...ICON_SIZE, color: 'primary.main' }} />;
  return (
    <Box aria-hidden sx={{ display: 'flex', '@media (prefers-reduced-motion: reduce)': { '& *': { animation: 'none' } } }}>
      <CircularProgress size={36} thickness={2.4} />
    </Box>
  );
}

const ACTION_SX = { display: 'flex', flexWrap: 'wrap', gap: 1.5, '@container (max-width: 600px)': { flexDirection: 'column' } };

/**
 * The page after the payment, for one order reference. `onCheckout` leads back to the order form (change or order
 * again), `onBackToShop` to the products.
 */
export function OrderResultPage({ shop, reference, onCheckout, onBackToShop }) {
  const { t, i18n } = useTranslation();
  const { phase, summary, order, stalled, recheck } = useOrderResult(shop, reference);
  const { lines } = useSyncExternalStore(shop.cart.subscribe, shop.cart.get, shop.cart.get);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const receipt = shop.order.receipt(reference);
  const hasCart = lines.length > 0;
  const view = phase === 'ready'
    ? resultView({ order, summary, email: receipt?.email, hasCart, t, language: i18n.language })
    : null;

  let title = view?.title;
  if (!title && phase !== 'loading') title = t(phase === 'missing' ? 'Shop.NOT_FOUND' : 'Shop.LOAD_FAILED');

  const pay = () => {
    if (isPaymentPage(order.url)) shop.openUrl(order.url);
    else setProblem('Shop.PAYMENT_BLOCKED');
  };
  // The unpaid order is taken back first; one that was paid meanwhile shows as paid.
  const change = async () => {
    setBusy(true);
    setProblem('');
    try {
      const status = await takeBackOrder(shop.api, reference);
      if (isPaidOrPending(status)) {
        recheck();
      } else {
        shop.release(reference);
        onCheckout?.();
      }
    } catch {
      setProblem('Shop.CHANGE_FAILED');
    }
    setBusy(false);
  };

  const address = summary?.delivery?.id === 'shipping' && receipt?.address
    ? t('Shop.SHIPPING_TO', { address: receipt.address })
    : summary?.delivery?.text;
  const back = onBackToShop ? <Button variant="outlined" color="inherit" onClick={onBackToShop}>{t('Shop.BACK')}</Button> : null;
  const expired = view?.actions === 'reorder';
  // An expired order is shown with what is in the cart now, priced by the server for the choice of that order.
  const fromCart = expired && hasCart;
  const { price } = useCartPrice(shop, fromCart ? lines : NO_LINES, summary?.delivery?.id ?? null, summary?.payment ?? null);
  let amounts = null;
  if (view) {
    amounts = fromCart
      ? {
        lines: lines.map((line) => ({
          key: line.id, name: line.name, variant: line.variant, quantity: line.quantity,
          total: price?.lines?.find((item) => item.id === line.id)?.total,
        })),
        deliveryPrice: price?.shipping,
        surcharge: price?.surcharge,
        total: price?.total,
        vat: price?.vat,
      }
      : {
        lines: summary.lines.map((line, index) => ({ ...line, key: index })),
        deliveryPrice: summary.delivery?.price,
        surcharge: summary.surcharge,
        total: summary.total,
        vat: summary.vat,
      };
  }

  return (
    <Box sx={{ containerType: 'inline-size', typography: 'body1', color: 'text.primary' }}>
      <Box sx={{ display: 'grid', gap: 3, maxWidth: 640, mx: 'auto', px: 3, pt: 6, pb: 8, '@container (max-width: 600px)': { px: 2, pt: 3.5, pb: 5 } }}>
        <Box role="status" sx={{ display: 'grid', gap: 1, justifyItems: 'start' }}>
          {view ? <StateIcon name={stalled ? 'clock' : view.icon} /> : null}
          {title ? <Typography component="h1" variant="h4">{title}</Typography> : <Typography>{t('Shop.LOADING')}</Typography>}
          {view ? <Typography>{stalled ? t('Shop.STALLED_TEXT') : view.text}</Typography> : null}
        </Box>
        {problem ? <Notice title={t(problem)} /> : null}
        {stalled || phase === 'failed' || (phase === 'ready' && !view) ? (
          <Box sx={ACTION_SX}>
            <Button variant="contained" onClick={recheck}>{t(stalled ? 'Shop.CHECK_AGAIN' : 'Shop.RETRY')}</Button>
          </Box>
        ) : null}
        {view?.actions === 'pay' ? (
          <Box sx={ACTION_SX}>
            {order.url ? (
              <Button variant="contained" disabled={busy} onClick={pay}>
                {t('Shop.SUBMIT_PAY', { amount: formatAmount(summary.total, i18n.language) })}
              </Button>
            ) : null}
            <Button variant="outlined" color="inherit" disabled={busy} onClick={change}>{t('Shop.CHANGE_ORDER')}</Button>
          </Box>
        ) : null}
        {expired ? (
          <Box sx={ACTION_SX}>
            <Button variant="contained" onClick={hasCart ? onCheckout : onBackToShop}>{t('Shop.REORDER')}</Button>
          </Box>
        ) : null}
        {view ? (
          <Surface>
            <SectionTitle>{fromCart ? t('Shop.CART_BUTTON') : t('Shop.ORDER_NUMBER', { number: summary.number })}</SectionTitle>
            <OrderAmounts {...amounts} delivery={summary.delivery?.id} payment={summary.payment} />
            {expired ? null : (
              <Typography variant="body2" color="text.secondary">
                {address}
                <br />
                {view.payLine}
              </Typography>
            )}
          </Surface>
        ) : null}
        {view?.actions === 'back' && back ? <Box sx={ACTION_SX}>{back}</Box> : null}
        {phase === 'missing' && back ? <Box sx={ACTION_SX}>{back}</Box> : null}
      </Box>
    </Box>
  );
}

export default OrderResultPage;
