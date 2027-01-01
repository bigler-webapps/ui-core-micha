// The sx objects of the shop parts, kept out of the theme registry of the main entry like those of the other parts.
import { createKitSxEntry } from '../theme/kitSxEntry';
import { SHOP_CART_PAPER_SX } from './CartDrawer';

export const SHOP_KIT_SX_REGISTRY = [
  createKitSxEntry('CartDrawer.paper', 'MuiDrawer', SHOP_CART_PAPER_SX, 'SHOP_CART_PAPER_SX'),
];
