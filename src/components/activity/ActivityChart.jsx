import React from 'react';
import { Box, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { BarChart } from '../charts/BarChart';
import { intlLocale } from '../../utils/intlLocale';
import { VISUALLY_HIDDEN } from './ActivityBars';
import { createActivityFormat } from './activityFormat';

const PREFIX = 'ActivityOverview.';

/**
 * The bars of one span: per day for week and month, per month for the year. A null value is "not counted"
 * (no bar), 0 is a day nobody opened. The unfinished day or month says so in the tooltip.
 */
export function ActivityChart({ range, numbers }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('sm'));
  const format = createActivityFormat(intlLocale(i18n.language));
  const isYear = range === 'year';

  const running = (label) => t(`${PREFIX}RUNNING`, { label });
  const bars = isYear
    ? numbers.months.map((entry) => {
      const label = format.monthYear(entry.month);
      const short = format.monthShort(entry.month);
      return {
        key: entry.month,
        value: entry.people,
        label: entry.partial ? running(label) : label,
        tick: narrow ? short.slice(0, 1) : short,
      };
    })
    : numbers.current.per_day.map((entry) => {
      const label = format.fullDay(entry.day);
      return {
        key: entry.day,
        value: entry.people,
        label: entry.day === numbers.today ? running(label) : label,
        tick: range === 'week' ? format.weekdayShort(entry.day) : format.dayMonth(entry.day),
      };
    });
  const byKey = Object.fromEntries(bars.map((bar) => [bar.key, bar]));
  const heading = t(`${PREFIX}${isYear ? 'CHART_MONTHS' : 'CHART_DAYS'}`);
  const valueText = (value) => (value === null || value === undefined
    ? t(`${PREFIX}NOT_COUNTED`)
    : t(`${PREFIX}PEOPLE`, { count: value }));
  // Month: a label only on every 7th day counted back from today (the last bar), so none overlap at 375 px.
  const tickLabelInterval = range === 'month'
    ? (value, index) => (bars.length - 1 - index) % 7 === 0
    : () => true;

  return (
    <Box sx={{ position: 'relative' }}>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ m: 0, mb: 1 }}>{heading}</Typography>
      <BarChart
        size="compact"
        palette={[theme.palette.primary.main]}
        xLabels="horizontal"
        series={[{ data: bars.map((bar) => bar.value), valueFormatter: valueText }]}
        xAxis={[{
          scaleType: 'band',
          data: bars.map((bar) => bar.key),
          valueFormatter: (value, context) => {
            const bar = byKey[value];
            if (!bar) return String(value);
            return context?.location === 'tick' ? bar.tick : bar.label;
          },
          tickLabelInterval,
        }]}
        yAxis={[{ min: 0, tickMinStep: 1, valueFormatter: (value) => format.number(value) }]}
      />
      {/* A table ignores width and overflow, so the hiding box wraps it: otherwise a narrow screen scrolls sideways. */}
      <Box sx={VISUALLY_HIDDEN}>
        <table>
          <caption>{heading}</caption>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key}>
                <th scope="row">{bar.label}</th>
                <td>{valueText(bar.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
    </Box>
  );
}
