// The date line of a feed entry: its due date, otherwise its age.
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?$/;

function formatDate(date, locale, timeStyle) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle }).format(date);
}

// A date-only value is a calendar day, so it is built in local time and never shifts.
function calendarDay(value) {
  const match = DATE_ONLY.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

/** Returns null when the value is neither an ISO date nor an ISO datetime. */
function formatDue(due, locale) {
  const day = calendarDay(due);
  if (day) return formatDate(day, locale);
  const dateTime = DATE_TIME.exec(due);
  if (dateTime && calendarDay(dateTime[1])) {
    const instant = new Date(due.replace(' ', 'T'));
    if (!Number.isNaN(instant.getTime())) return formatDate(instant, locale, 'short');
  }
  return null;
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Returns '' when the entry carries neither a due date nor a creation time. */
export function entryDateLine(entry, { t, locale, now = new Date() }) {
  const due = entry.due ?? entry.content?.due;
  if (typeof due === 'string' && due) {
    const date = formatDue(due, locale);
    return date ? t('NotificationBell.DUE', { date }) : due;
  }
  const created = entry.created_at ? new Date(entry.created_at) : null;
  if (!created || Number.isNaN(created.getTime())) return '';
  // Rounded: a day with a clock change does not have 24 hours.
  const age = Math.round((startOfDay(now) - startOfDay(created)) / 86400000);
  if (age <= 0) return t('NotificationBell.TODAY');
  if (age === 1) return t('NotificationBell.YESTERDAY');
  return formatDate(created, locale);
}
