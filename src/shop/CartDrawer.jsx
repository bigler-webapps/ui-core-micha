import React, { useId, useRef } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import { Box, Button, Drawer, IconButton, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatAmount } from './amounts';
import { CartLine } from './CartLine';
import { VatRow } from './OrderAmounts';
import { Notice, Row } from './parts';
import { shippingHint } from './shippingHint';
import { useCartPrice } from './useCartPrice';
import { useShopCart } from './useShopCart';

export const SHOP_CART_PAPER_SX = { width: 'min(430px, 100%)' };

const NO_LINES = [];

/**
 * The cart drawer. The app renders it once, next to its header. `onCheckout` leads to the order form, `onBrowse`
 * back to the products.
 */
export function CartDrawer({ shop, onCheckout, onBrowse }) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const closeButton = useRef(null);
  const { lines, open } = useShopCart(shop);
  const { price, failed, refresh } = useCartPrice(shop, open ? lines : NO_LINES);
  const amount = (value) => formatAmount(value, i18n.language);
  const leave = (action) => () => {
    shop.closeCart();
    action?.();
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={shop.closeCart}
      slotProps={{ paper: { sx: SHOP_CART_PAPER_SX, role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 3, py: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Typography id={titleId} component="h2" variant="h6">{t('Shop.CART')}</Typography>
        <IconButton ref={closeButton} autoFocus color="inherit" aria-label={t('Shop.CLOSE')} onClick={shop.closeCart}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      {lines.length ? (
        <>
          <Box component="ul" sx={{ flex: 1, minHeight: 0, overflow: 'auto', listStyle: 'none', m: 0, px: 3, py: 0, typography: 'body1' }}>
            {lines.map((line) => (
              <CartLine
                key={line.id}
                shop={shop}
                line={line}
                total={price?.lines?.find((item) => item.id === line.id)?.total}
                onRemoved={() => closeButton.current?.focus()}
              />
            ))}
          </Box>
          <Box sx={{ display: 'grid', gap: 1.5, px: 3, pt: 2, pb: 3, borderTop: 1, borderColor: 'divider', typography: 'body1' }}>
            <Box aria-live="polite" aria-busy={!price && !failed} sx={{ display: 'grid', gap: 1.5 }}>
              <Row label={t('Shop.SUBTOTAL')} value={amount(price?.subtotal)} sx={{ typography: 'h6' }} />
              <VatRow vat={price?.vat} />
              <Typography variant="body2" color="text.secondary">{shippingHint(price, t, i18n.language)}</Typography>
            </Box>
            {failed ? (
              <Notice title={t('Shop.PRICE_FAILED')}>
                <Button variant="outlined" color="inherit" onClick={refresh}>{t('Shop.RETRY')}</Button>
              </Notice>
            ) : null}
            <Button variant="contained" fullWidth onClick={leave(onCheckout)}>{t('Shop.TO_CHECKOUT')}</Button>
            <Button variant="outlined" color="inherit" fullWidth onClick={shop.closeCart}>{t('Shop.CONTINUE_SHOPPING')}</Button>
          </Box>
        </>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, px: 3, py: 3 }}>
          <Typography>{t('Shop.EMPTY')}</Typography>
          <Button variant="outlined" color="inherit" onClick={leave(onBrowse)}>{t('Shop.TO_PRODUCTS')}</Button>
        </Box>
      )}
    </Drawer>
  );
}

export default CartDrawer;
