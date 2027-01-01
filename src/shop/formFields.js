// What the app describes about the form, and what follows from it: which inputs are shown, which values are
// missing and how the order is put together.

const ZIP = /^\d{4}$/;
const EMAIL = /^\S+@\S+\.\S+$/;

// Fields every shop knows by these names. A description with one of these names only needs what differs.
const STANDARD_FIELDS = {
  first_name: { section: 'contact', autoComplete: 'given-name' },
  last_name: { section: 'contact', autoComplete: 'family-name' },
  email: { section: 'contact', type: 'email', autoComplete: 'email', pattern: EMAIL, invalidKey: 'Shop.ERR_EMAIL' },
  phone: { section: 'contact', type: 'tel', autoComplete: 'tel' },
  company: { section: 'address', autoComplete: 'organization', width: 'full', required: false, billing: false },
  street: { section: 'address', autoComplete: 'street-address', width: 'full' },
  zip: { section: 'address', autoComplete: 'postal-code', inputMode: 'numeric', width: 'third', pattern: ZIP, invalidKey: 'Shop.ERR_ZIP' },
  city: { section: 'address', autoComplete: 'address-level2', width: 'twothirds' },
};

export const DEFAULT_FIELDS = ['first_name', 'last_name', 'email', 'phone', 'street', 'zip', 'city']
  .map((name) => (name === 'phone' ? { name, required: false } : { name }));

const resolve = (value, argument) => (typeof value === 'function' ? value(argument) : value);

export const optionsOf = (field, values) => (resolve(field.options, values) ?? [])
  .map((option) => (typeof option === 'object' ? option : { value: option, label: option }));

function describe(field, delivery, prefix, t) {
  const standard = STANDARD_FIELDS[field.name];
  const merged = { type: 'text', section: 'contact', width: 'half', ...standard, ...field };
  const label = resolve(merged.label, delivery) ?? t(`Shop.FIELD_${merged.name}`);
  return {
    ...merged,
    standard: Boolean(standard),
    input: `${prefix}${merged.name}`,
    label,
    required: resolve(merged.required, delivery) ?? true,
    missingText: resolve(merged.missingText, delivery)
      ?? (standard ? t(`Shop.ERR_${merged.name}`) : merged.type === 'select' ? t('Shop.CHOOSE') : t('Shop.ERR_MISSING', { label })),
    invalidText: resolve(merged.invalidText, delivery) ?? t(merged.invalidKey ?? 'Shop.ERR_CHECK'),
  };
}

/**
 * The sections of the form for one delivery: `contact`, `delivery`, `address` (titled by delivery) and `billing`,
 * and the `note` field, which every form has and which is sent on its own.
 * `billingAddress`: `{ withPickup, whenDifferent }`.
 */
export function formSections({ fields = DEFAULT_FIELDS, billingAddress = {}, delivery, sameBilling, t }) {
  const shown = fields.filter((field) => resolve(field.show, delivery) ?? true);
  const section = (name, prefix = '') => shown
    .filter((field) => (field.section ?? STANDARD_FIELDS[field.name]?.section ?? 'contact') === name)
    .map((field) => describe(field, delivery, prefix, t));
  const pickup = delivery === 'pickup';
  const hasAddress = !pickup || Boolean(billingAddress.withPickup);
  const offersSame = !pickup && Boolean(billingAddress.whenDifferent);
  return {
    contact: section('contact'),
    delivery: section('delivery'),
    address: hasAddress ? section('address') : [],
    addressIsBilling: pickup,
    offersSame,
    billing: offersSame && !sameBilling
      ? section('address', 'billing_').filter((field) => field.billing !== false)
      : [],
    note: {
      input: 'note', type: 'textarea', width: 'full', required: false, label: t('Shop.FIELD_note'),
      missingText: t('Shop.ERR_CHECK'), invalidText: t('Shop.ERR_CHECK'),
    },
  };
}

const allFields = (sections) => [...sections.contact, ...sections.delivery, ...sections.address, ...sections.billing];

const valueOf = (values, field) => String(values[field.input] ?? '').trim();

/** `{ <input>: <message> }` for every shown field that is missing or malformed. */
export function validateFields(sections, values) {
  return Object.fromEntries(allFields(sections).flatMap((field) => {
    const value = valueOf(values, field);
    if (!value) return field.required ? [[field.input, field.missingText]] : [];
    const bad = (field.pattern && !field.pattern.test(value)) || (field.validate && !field.validate(value, values));
    return bad ? [[field.input, field.invalidText]] : [];
  }));
}

/** The server's `invalid` fields (a list of names or an object keyed by name) as messages at the inputs. */
export function serverFieldErrors(sections, values, fields) {
  const names = (Array.isArray(fields) ? fields : Object.keys(fields ?? {})).map((name) => String(name)
    .replace(/^billing_address\./, 'billing_')
    .replace(/^(contact|address|extra)\./, ''));
  const inputs = [...allFields(sections), sections.note];
  // With pickup the shown address is the billing address.
  const inputName = (name) => (sections.addressIsBilling ? name.replace(/^billing_/, '') : name);
  return Object.fromEntries(names.flatMap((name) => {
    const field = inputs.find((item) => item.input === inputName(name));
    return field ? [[field.input, valueOf(values, field) ? field.invalidText : field.missingText]] : [];
  }));
}

const collect = (fields, values) => Object.fromEntries(fields.map((field) => [field.name, valueOf(values, field)]));

/** The order without its key, and what the page after the payment may show while the tab knows it. */
export function buildOrder({ sections, values, delivery, payment, lines, total }) {
  const own = allFields(sections).filter((field) => !field.standard);
  const standard = (fields) => fields.filter((field) => field.standard);
  const address = standard(sections.address);
  const pickup = sections.addressIsBilling;
  const contact = collect(standard(sections.contact), values);
  const body = {
    lines: lines.map(({ id, quantity }) => ({ id, quantity })),
    delivery,
    payment,
    contact,
    address: !pickup && address.length ? collect(address, values) : null,
    billing_address: pickup
      ? (address.length ? collect(address, values) : null)
      : (sections.billing.length ? collect(standard(sections.billing), values) : null),
    note: String(values.note ?? '').trim(),
    extra: Object.fromEntries(own.map((field) => [field.input, valueOf(values, field)])),
    total,
  };
  const receipt = {
    email: contact.email ?? '',
    address: body.address
      ? [
        [contact.first_name, contact.last_name].filter(Boolean).join(' '),
        body.address.street,
        [body.address.zip, body.address.city].filter(Boolean).join(' '),
      ].filter(Boolean).join(', ')
      : '',
  };
  return { body, receipt };
}
