import React, { useEffect, useRef } from 'react';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import { Box, IconButton, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatAmount } from './amounts';
import { TextAction } from './parts';

/** One line of the cart: name, variant, line total, quantity and remove. */
export function CartLine({ shop, line, total, onRemoved }) {
  const { t, i18n } = useTranslation();
  const less = useRef(null);
  const more = useRef(null);
  const name = [line.name, line.variant].filter(Boolean).join(', ');
  const limit = line.max ?? shop.maxQuantity;

  // A step button that reaches its limit is disabled and would drop the focus; it moves to the other one, once
  // that one is rendered as enabled.
  const next = useRef(null);
  const step = (quantity) => {
    if (quantity <= 1) next.current = more;
    else if (quantity >= limit) next.current = less;
    shop.cart.setQuantity(line.id, quantity);
  };
  useEffect(() => {
    next.current?.current?.focus();
    next.current = null;
  }, [line.quantity]);

  return (
    <Box component="li" sx={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 2, rowGap: 0.25, py: 2.25, borderBottom: 1, borderColor: 'divider' }}>
      <div>
        <Typography variant="subtitle1">{line.name}</Typography>
        {line.variant ? <Typography variant="body2" color="text.secondary">{line.variant}</Typography> : null}
      </div>
      <Typography sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
        {/* Until the server's line total is there, the quantity and the app's price stand here. */}
        {total === undefined ? `${line.quantity} × ${formatAmount(line.price, i18n.language)}` : formatAmount(total, i18n.language)}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1, gridColumn: '1 / -1' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', border: 1, borderColor: (theme) => theme.palette.controlBorder?.main ?? theme.palette.divider, borderRadius: 1 }}>
          <IconButton ref={less} color="inherit" aria-label={t('Shop.LESS', { name })} disabled={line.quantity <= 1} onClick={() => step(line.quantity - 1)}>
            <RemoveIcon fontSize="small" />
          </IconButton>
          <Box component="output" sx={{ minWidth: 28, textAlign: 'center' }}>{line.quantity}</Box>
          <IconButton ref={more} color="inherit" aria-label={t('Shop.MORE', { name })} disabled={line.quantity >= limit} onClick={() => step(line.quantity + 1)}>
            <AddIcon fontSize="small" />
          </IconButton>
        </Box>
        <TextAction aria-label={t('Shop.REMOVE_NAMED', { name })} onClick={() => { shop.cart.remove(line.id); onRemoved(); }}>
          {t('Shop.REMOVE')}
        </TextAction>
      </Box>
    </Box>
  );
}
