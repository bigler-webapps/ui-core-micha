// Dates arrive as 'YYYY-MM-DD'. They are calendar days, never instants: parse them as local dates
// (new Date('YYYY-MM-DD') would read UTC and show the day before west of Greenwich).
export function parseDay(iso) {
  const [year, month, day] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Number and date formats of one Intl locale, all taking the server's ISO strings. */
export function createActivityFormat(locale) {
  const date = (options) => {
    const format = new Intl.DateTimeFormat(locale, options);
    return (iso) => format.format(parseDay(iso));
  };
  const numberFormat = (options) => {
    const format = new Intl.NumberFormat(locale, options);
    return (value) => format.format(value);
  };
  return {
    number: numberFormat(),
    decimal: numberFormat({ maximumFractionDigits: 1 }),
    longDate: date({ day: 'numeric', month: 'long', year: 'numeric' }),
    fullDay: date({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    weekdayShort: date({ weekday: 'short' }),
    dayMonth: date({ day: '2-digit', month: '2-digit' }),
    monthYear: date({ month: 'long', year: 'numeric' }),
    monthShort: date({ month: 'short' }),
  };
}
