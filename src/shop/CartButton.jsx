import React from 'react';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import { Box, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useShopCart } from './useShopCart';

/** The button with the number of articles, for the header of the app. It takes the header's text colour. */
export function CartButton({ shop }) {
  const { t } = useTranslation();
  const { count, open } = useShopCart(shop);
  return (
    <Button
      variant="outlined"
      color="inherit"
      startIcon={<ShoppingBagOutlinedIcon />}
      aria-label={t('Shop.CART_COUNT', { count })}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={shop.openCart}
    >
      <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, mr: 1 }}>{t('Shop.CART_BUTTON')}</Box>
      <span>{count}</span>
    </Button>
  );
}

export default CartButton;
