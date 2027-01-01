// Data and a stand-in server for the preview scenes `/?fixture=<shop>-<state>#shop`, with the names, prices and texts
// of the prototype. The stand-in calculates amounts; the package never does.

const LOCATIONS = { 'La Broye': ['Freitag 16:00–18:00', 'Samstag 09:00–11:00'], 'Le Gruyère': ['Samstag 13:00–15:00'] };

const SAMPLE = {
  first_name: 'Anna', last_name: 'Muster', email: 'anna@example.ch', phone: '+41 79 000 00 00',
  street: 'Rue du Village 12', zip: '1470', city: 'Estavayer-le-Lac',
};

const pickupOnly = (delivery) => delivery === 'pickup';
const article = (id, name, variant, price) => ({ id, name, variant, price });

export const PREVIEW_SHOPS = {
  gu: {
    brand: 'Les Abeilles Günter',
    title: 'Unsere Honige',
    items: [article('a', 'Blütenhonig', '250 g', 9), article('b', 'Blütenhonig', '500 g', 16), article('c', 'Frühlingshonig', '500 g', 16)],
    start: { b: 1, c: 1 },
    max: 99,
    shipping: 8,
    freeFrom: 60,
    surcharge: 2,
    vat: 2.6,
    number: '2027-0014',
    payments: ['online', 'invoice', 'cash'],
    sample: { ...SAMPLE, loc: 'La Broye', win: 'Samstag 09:00–11:00' },
    legal: 'Mit der Bestellung akzeptieren Sie die AGB. Hinweise zu Ihren Daten stehen in der Datenschutzerklärung.',
    germanVariant: 'formal',
    texts: {
      'Shop.TO_PRODUCTS': 'Zu den Honigen',
      'Shop.PAID_TEXT_EMAIL': 'Die Bestätigung geht an {{email}}. Wir melden uns, sobald Ihr Honig bereit ist.',
      'Shop.OPEN_TEXT_UNTIL': 'Wir halten die Artikel bis {{time}} Uhr für Sie bereit. Es wurde nichts belastet.',
      'Shop.INVOICE_PICKUP_EMAIL': 'Die Rechnung geht an {{email}}. Nach Zahlungseingang liegt Ihr Honig zur Abholung bereit.',
      'Shop.BACK': 'Zurück zur Seite',
    },
    form: {
      fields: [
        { name: 'first_name' }, { name: 'last_name' }, { name: 'email' },
        { name: 'phone', required: pickupOnly, missingText: 'Für die Abholung nötig' },
        { name: 'loc', section: 'delivery', type: 'select', label: 'Abholort', show: pickupOnly, options: Object.keys(LOCATIONS), missingText: 'Abholort fehlt' },
        {
          name: 'win', section: 'delivery', type: 'select', label: 'Zeitfenster', show: pickupOnly, missingText: 'Zeitfenster fehlt',
          options: (values) => LOCATIONS[values.loc] ?? [],
          placeholder: (values) => (values.loc ? 'Bitte wählen' : 'Zuerst Abholort wählen'),
        },
        { name: 'date', section: 'delivery', type: 'date', label: 'Gewünschtes Datum', show: pickupOnly, required: false },
        { name: 'street' }, { name: 'zip' }, { name: 'city' },
      ],
      defaultDelivery: 'pickup',
      deliveries: { pickup: { description: 'In La Broye oder Le Gruyère' }, shipping: { description: 'Mit der Post in der Schweiz' } },
    },
  },
  gs: {
    brand: 'Haas Photography & 3D Prints',
    title: 'Produkte',
    items: [article('a', 'Vase', 'PLA Rot', 12.5), article('b', 'Vase', 'PLA Weiss', 12.5), article('c', 'Halter', 'PLA Schwarz', 6)],
    start: { a: 1, c: 2 },
    max: 10,
    shipping: 9,
    freeFrom: 100,
    surcharge: 0,
    vat: 8.1,
    number: '1042',
    payments: ['online'],
    sample: { ...SAMPLE, wa: 'ja' },
    legal: 'Mit der Bestellung akzeptierst du die AGB. Hinweise zu deinen Daten stehen in der Datenschutzerklärung.',
    germanVariant: 'informal',
    texts: {
      'Shop.PAID_TEXT_EMAIL': 'Die Bestätigung geht an {{email}}. Wir drucken deine Bestellung und melden uns, sobald sie bereit ist.',
      'Shop.STOCK_TEXT': '{{name}} gibt es zurzeit nicht in dieser Farbe. Passe den Warenkorb an, deine Angaben bleiben erhalten.',
      'Shop.FIELD_note': 'Nachricht',
    },
    form: {
      fields: [
        { name: 'first_name' }, { name: 'last_name' }, { name: 'email' }, { name: 'phone' },
        { name: 'wa', type: 'select', label: 'Ist diese Nummer auf WhatsApp?', options: ['ja', 'nein'] },
        { name: 'company' }, { name: 'street' }, { name: 'zip' }, { name: 'city' },
      ],
      billingAddress: { withPickup: true, whenDifferent: true },
      defaultDelivery: 'shipping',
      deliveries: { pickup: { description: 'In Ostermundigen, nach Absprache' }, shipping: { description: 'Mit der Post in der Schweiz' } },
    },
  },
};

const money = (value) => value.toFixed(2);
const REFERENCE = 'preview-order';

function quote(shop, state, { lines, delivery, payment }) {
  const priced = lines.map((line) => {
    const item = shop.items.find((entry) => entry.id === line.id);
    return { ...line, name: item.name, variant: item.variant, unit: item.price, sum: item.price * line.quantity };
  });
  const subtotal = priced.reduce((sum, line) => sum + line.sum, 0);
  const shippingPrice = subtotal >= shop.freeFrom ? 0 : shop.shipping;
  const shipping = delivery === 'shipping' ? shippingPrice : 0;
  const surcharge = payment === 'invoice' ? shop.surcharge : 0;
  const total = subtotal + shipping + surcharge;
  return {
    lines: priced.map((line) => ({ id: line.id, unit_price: money(line.unit), total: money(line.sum) })),
    subtotal: money(subtotal),
    deliveries: [
      { id: 'pickup', price: money(0), available: true },
      { id: 'shipping', price: money(shippingPrice), available: state !== 'noship' },
    ],
    payments: shop.payments.map((id) => ({
      id, available: id !== 'cash' || delivery !== 'shipping', surcharge: money(id === 'invoice' ? shop.surcharge : 0),
    })),
    free_from: money(shop.freeFrom),
    shipping: money(shipping),
    surcharge: money(surcharge),
    total: money(total),
    vat: state === 'vat' ? { rate: String(shop.vat), amount: money(total - total / (1 + shop.vat / 100)) } : null,
    named: priced,
  };
}

const startLines = (shop) => Object.entries(shop.start).map(([id, quantity]) => ({ id, quantity }));

const STATUS = { pending: 'processing', paid: 'paid', open: 'open', expired: 'expired' };

function previewApi(shop, state) {
  const payment = state === 'ordered' ? 'invoice' : 'online';
  const delivery = shop.form.defaultDelivery;
  const refuse = (code, extra) => Promise.reject({ code, ...extra });
  const expires = new Date();
  expires.setHours(14, 32, 0, 0);
  return {
    getPrice: async (request) => quote(shop, state, request),
    placeOrder: () => (state === 'stock'
      ? refuse('line_unavailable', { line: Object.keys(shop.start)[0] })
      : refuse('payments_unavailable')),
    getSummary: async () => {
      const price = quote(shop, state, { lines: startLines(shop), delivery, payment });
      const where = delivery === 'pickup'
        ? `Abholung in ${shop.sample.loc}, ${shop.sample.win}`
        : `Versand an ${shop.sample.first_name} ${shop.sample.last_name}, ${shop.sample.street}, ${shop.sample.zip} ${shop.sample.city}`;
      return {
        number: shop.number,
        lines: price.named.map(({ name, variant, quantity, sum }) => ({ name, variant, quantity, total: money(sum) })),
        delivery: { id: delivery, text: where, price: price.shipping },
        payment,
        surcharge: price.surcharge,
        total: price.total,
        vat: price.vat,
      };
    },
    getState: async () => ({ status: STATUS[state] ?? 'open', url: '/preview-payment', expires_at: expires.toISOString() }),
    takeBack: async () => ({ status: 'cancelled' }),
  };
}

const RESULT_STATES = ['pending', 'paid', 'open', 'expired', 'ordered'];
const FILLED_STATES = ['form', 'vat', 'stock', 'noship', 'down'];

/** The shop of one scene, its storage emptied and filled with what the state shows. */
export function buildScene(createShop, shopId, state) {
  const shop = PREVIEW_SHOPS[shopId];
  const id = `preview-${shopId}-${state}`;
  window.localStorage.removeItem(`ucm.shop.${id}.cart`);
  window.sessionStorage.removeItem(`ucm.shop.${id}.order`);
  const instance = createShop({
    id, api: previewApi(shop, state), maxQuantity: shop.max, openUrl: () => {}, pollTimeout: 3600000,
  });
  if (state !== 'empty') {
    for (const line of startLines(shop)) {
      instance.cart.add(shop.items.find((item) => item.id === line.id), line.quantity);
    }
  }
  if (FILLED_STATES.includes(state)) {
    instance.order.update({ values: shop.sample, delivery: state === 'noship' ? 'pickup' : null });
  }
  if (state === 'errors') instance.order.update({ values: { first_name: 'Anna', email: 'anna@example' } });
  if (RESULT_STATES.includes(state)) {
    const lines = startLines(shop);
    instance.cart.rememberOrder(REFERENCE, lines);
    instance.order.update({
      values: shop.sample,
      sent: { signature: 'preview', lines, reference: REFERENCE, receipt: { email: shop.sample.email, address: '' } },
    });
  }
  if (state === 'cart' || state === 'empty') instance.cart.setOpen(true);
  return {
    shop,
    instance,
    view: RESULT_STATES.includes(state) ? 'result' : (state === 'cart' || state === 'empty' ? 'products' : 'form'),
    reference: REFERENCE,
    // These states exist only after sending: the scene presses the button itself.
    submits: ['errors', 'stock', 'down'].includes(state),
  };
}
