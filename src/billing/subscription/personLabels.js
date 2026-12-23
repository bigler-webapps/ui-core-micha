// How a person with a seat, or one who can get one, is named. A name and an address may both be missing.

/** Name, else address, else "person N" with their user id (or position), so that two can be told apart. */
export function personLabels(people, t) {
  const labelled = people.map((person, index) => {
    const name = person.name?.trim();
    const email = person.email?.trim();
    const number = person.user_id ?? person.id ?? index + 1;
    return {
      person,
      number,
      label: name || email || t('Billing.PERSON_UNNAMED', { number }),
      detail: name && email ? email : null,
    };
  });
  const tally = (keyOf) => labelled.reduce((seen, entry) => seen.set(keyOf(entry), (seen.get(keyOf(entry)) ?? 0) + 1), new Map());
  const identity = ({ label, detail }) => `${label}\n${detail ?? ''}`;
  const names = tally((entry) => entry.label);
  const identities = tally(identity);
  // The label alone names a control, so two equal names are told apart in it: by address, else by number.
  return labelled.map((entry) => {
    if (names.get(entry.label) === 1) return entry;
    if (entry.detail && identities.get(identity(entry)) === 1) {
      return { ...entry, label: `${entry.label} (${entry.detail})`, detail: null };
    }
    return { ...entry, label: `${entry.label} (#${entry.number})` };
  });
}
