// Reading e-mail addresses for invitations: from a CSV file and from typed text. Shared by the bulk tab of the old
// account page and the invitation of "Verwaltung".

export function parseEmailsFromCsv(text) {
  if (!text) return [];

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const first = lines[0].toLowerCase();
  const hasHeader = first.includes('email');
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const emails = [];

  dataLines.forEach((line) => {
    const cols = line.split(/[;,|\t]/).map((part) => part.trim());
    const email = cols.find((part) => part.includes('@'));
    if (email) emails.push(email);
  });

  return Array.from(new Set(emails.map((e) => e.toLowerCase())));
}

const ADDRESS_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const looksLikeEmail = (value) => ADDRESS_SHAPE.test(value);

// "Name <address>" gives the address. Words separated by spaces are split only when each could be an address;
// otherwise they stay together as one entry, which is then reported as not being an address.
function addressesOfEntry(entry) {
  const bracketed = Array.from(entry.matchAll(/<([^<>]+)>/g), (match) => match[1]);
  if (bracketed.length > 0) return bracketed;
  const words = entry.trim().split(/\s+/);
  return words.every((word) => word.includes('@')) ? words : [entry];
}

/** Typed addresses separated by comma, semicolon, tab or line break: trimmed, lower case, each one once. */
export function splitAddresses(text) {
  const parts = String(text || '')
    .split(/[,;\t\r\n]+/)
    .flatMap(addressesOfEntry)
    .map((part) => part.trim().replace(/^"(.*)"$/, '$1').trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(parts));
}
