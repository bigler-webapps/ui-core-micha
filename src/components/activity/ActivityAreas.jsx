import React, { useState } from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '../../utils/intlLocale';
import { AreaRows } from './ActivityBars';
import { createActivityFormat } from './activityFormat';

const PREFIX = 'ActivityOverview.';
const FIRST_ROWS = 6;

/** The areas of the chosen span: six at first, the rest by a button. The year shows the average per month. */
export function ActivityAreas({ range, areas }) {
  const { t, i18n } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const format = createActivityFormat(intlLocale(i18n.language));
  const all = areas.areas.map((entry) => ({
    key: entry.area,
    name: entry.name,
    value: range === 'year' ? entry.year_average_per_month : entry.people,
  }));
  const rows = showAll ? all : all.slice(0, FIRST_ROWS);
  if (all.length === 0) return null;

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="h6" component="h2">{t(`${PREFIX}AREAS_HEADING`)}</Typography>
      <Typography variant="body2" color="text.secondary">{t(`${PREFIX}AREAS_SPAN_${range.toUpperCase()}`)}</Typography>
      {/* Spacing sits on inner boxes: the card and the button stay the app theme's. */}
      <Paper variant="outlined">
        <Box sx={{ p: 3 }}>
          <AreaRows rows={rows} formatValue={format.decimal} />
        </Box>
      </Paper>
      {all.length > FIRST_ROWS && (
        <Box>
          <Button size="small" onClick={() => setShowAll((value) => !value)}>
            {showAll ? t(`${PREFIX}SHOW_LESS`) : t(`${PREFIX}SHOW_ALL`, { total: all.length })}
          </Button>
        </Box>
      )}
    </Box>
  );
}
