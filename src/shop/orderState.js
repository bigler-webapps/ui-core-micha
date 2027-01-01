// What the app's server says about an order. The states are those of the core's order contract:
// processing, open, paid, expired, cancelled.

/** The body of a refusal `{code, fields, line, price}`, from an HTTP error or a thrown body. */
export const refusalOf = (error) => {
  const body = error?.response?.data ?? error;
  return typeof body?.code === 'string' ? body : null;
};

export const isPaidOrPending = (status) => status === 'paid' || status === 'processing';

export const isOver = (status) => status === 'expired' || status === 'cancelled';

const isKnown = (status) => status === 'open' || isPaidOrPending(status) || isOver(status);

const isGone = (error) => refusalOf(error)?.code === 'not_found';

/** The state of an order. An unknown order counts as cancelled; an answer without a known state is a failure. */
export async function readStatus(api, reference) {
  let status;
  try {
    status = (await api.getState(reference))?.status;
  } catch (error) {
    if (isGone(error)) return 'cancelled';
    throw error;
  }
  if (!isKnown(status)) throw new Error('The state of the order is unknown.');
  return status;
}

/**
 * Takes an unpaid order back and answers with the state it has afterwards: it may have been paid meanwhile. Fails
 * when the order is still open or its state cannot be told.
 */
export async function takeBackOrder(api, reference) {
  let status;
  try {
    status = (await api.takeBack(reference))?.status;
  } catch (error) {
    if (isGone(error)) return 'cancelled';
  }
  if (!isKnown(status)) status = await readStatus(api, reference);
  if (status === 'open') throw new Error('The unpaid order was not taken back.');
  return status;
}
