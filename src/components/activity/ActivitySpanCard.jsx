import React from 'react';
import { Box, Button, CircularProgress, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '../../utils/intlLocale';
import { ActivityChart } from './ActivityChart';
import { createActivityFormat } from './activityFormat';

const PREFIX = 'ActivityOverview.';
const RANGES = ['week', 'month', 'year'];

function spanNumber(range, numbers) {
  if (range === 'year') {
    return typeof numbers.month_average === 'number' ? Math.round(numbers.month_average) : null;
  }
  return typeof numbers.current?.people === 'number' ? numbers.current.people : null;
}

// The small line under the number: the difference to the span before, or since when the app counts.
function useComparisonLine(range, numbers, days) {
  const { t, i18n } = useTranslation();
  const format = createActivityFormat(intlLocale(i18n.language));
  const since = () => t(`${PREFIX}SINCE`, { date: format.longDate(numbers.first_day) });

  if (range === 'year') {
    const first = numbers.months[0].month;
    if (numbers.first_day > first) return since();
    return t(`${PREFIX}MONTH_RANGE`, {
      first: format.monthYear(first),
      last: format.monthYear(numbers.months[numbers.months.length - 1].month),
    });
  }
  const now = numbers.current?.people;
  const before = numbers.previous?.people;
  if (typeof now !== 'number' || typeof before !== 'number') return since();
  const difference = now - before;
  if (difference === 0) return t(`${PREFIX}SAME`, { days });
  return t(`${PREFIX}${difference > 0 ? 'MORE' : 'LESS'}`, { difference: format.number(Math.abs(difference)), days });
}

function RangeChoice({ range, onChange }) {
  const { t } = useTranslation();
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={range}
      onChange={(event, next) => { if (next) onChange(next); }}
      aria-label={t(`${PREFIX}RANGE_LABEL`)}
    >
      {RANGES.map((value) => (
        <ToggleButton key={value} value={value}>{t(`${PREFIX}RANGE_${value.toUpperCase()}`)}</ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

function LoadedBody({ range, numbers, days }) {
  const { t } = useTranslation();
  const line = useComparisonLine(range, numbers, days);
  const value = spanNumber(range, numbers);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {value === null ? (
        <Typography>{t(`${PREFIX}NO_SPAN_NUMBER`)}</Typography>
      ) : (
        <Typography component="p" sx={{ m: 0 }}>
          <Typography component="span" variant="h5" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {t(`${PREFIX}PEOPLE`, { count: value })}
          </Typography>
          {' '}
          <Typography component="span">{t(`${PREFIX}SPAN_${range.toUpperCase()}`)}</Typography>
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary">{line}</Typography>
    </Box>
  );
}

/**
 * The card on top of the page: the number of the chosen span, the line under it, the choice of span and the chart.
 * `state` is the request state of the numbers and areas of that span.
 */
export function ActivitySpanCard({ range, onRangeChange, state, days }) {
  const { t } = useTranslation();
  const numbers = state.status === 'ready' ? state.data.numbers : null;

  return (
    <Paper variant="outlined">
      <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ minWidth: 0 }}>
            {numbers && <LoadedBody range={range} numbers={numbers} days={days} />}
          </Box>
          <RangeChoice range={range} onChange={onRangeChange} />
        </Box>
        {state.status === 'loading' && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress aria-label={t(`${PREFIX}LOADING`)} />
          </Box>
        )}
        {state.status === 'error' && (
          <Box role="alert" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography>{t(`${PREFIX}ERROR`)}</Typography>
            <Button size="small" onClick={state.retry}>{t(`${PREFIX}RETRY`)}</Button>
          </Box>
        )}
        {numbers && <ActivityChart range={range} numbers={numbers} />}
      </Box>
    </Paper>
  );
}
