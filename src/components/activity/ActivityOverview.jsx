import React, { useState } from 'react';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ActivityAreas } from './ActivityAreas';
import { ActivityComparison } from './ActivityComparison';
import { ActivitySpanCard } from './ActivitySpanCard';
import { DEFAULT_API_BASE, fetchAreas, fetchNumbers } from './activityApi';
import { useActivityRequest } from './useActivityRequest';

const PREFIX = 'ActivityOverview.';

/**
 * How an app is used: the number of people of a span (week, month, year) with the difference to the span before,
 * the bars of the history, a comparison of objects, the areas, and the window of one object.
 * Requires django-core-micha >= 5.6.0 and a signed-in person. Charts: import from
 * `@micha.bigler/ui-core-micha/charts`.
 *
 * @param {object} props
 * @param {string} props.appKey The app's key on the server.
 * @param {string} props.contentType `app_label.model` of the object whose numbers and areas are shown.
 * @param {string|number} props.objectId The object whose numbers and areas are shown.
 * @param {object} [props.comparison] Without it there is no comparison section.
 * @param {string} props.comparison.contentType `app_label.model` of the compared objects.
 * @param {string} props.comparison.heading
 * @param {string} [props.comparison.description]
 * @param {Array<{id: string|number, name: string, date?: string, over?: boolean}>} props.comparison.objects In display
 *   order; `date` is ready-made text; `over` objects are hidden until the past button and then follow the others.
 *   An object the server does not answer for is not shown.
 * @param {(object, numbers: {openedPeople: number, neverOpenedPeople: number|null, final: boolean},
 *   context: {place: 'row'|'window'}) => string|null} [props.comparison.expectedText] The app's words about the
 *   expected people.
 * @param {string} [props.comparison.showPastLabel]
 * @param {string} [props.comparison.hidePastLabel]
 * @param {(object) => ({label: string, onClick: () => void}|null)} [props.comparison.action] The button in the window.
 * @param {React.ReactNode} [props.footnote] Replaces the sentence that only signed-in people are counted.
 * @param {string} [props.apiBase='/api/activity/']
 */
export function ActivityOverview({ appKey, contentType, objectId, comparison, footnote, apiBase = DEFAULT_API_BASE }) {
  const { t } = useTranslation();
  const [range, setRange] = useState('month');
  const days = range === 'week' ? 7 : 30;
  // Month and year share the answer of 30 days.
  const scope = { appKey, contentType, objectId };
  const state = useActivityRequest(
    JSON.stringify([apiBase, appKey, contentType, objectId, days]),
    async () => {
      const [numbers, areas] = await Promise.all([fetchNumbers(apiBase, scope, days), fetchAreas(apiBase, scope, days)]);
      return { numbers, areas };
    },
  );

  if (state.status === 'ready' && state.data.numbers.first_day === null) {
    return (
      <Paper variant="outlined">
        <Box sx={{ p: 2 }}>
          <Typography variant="h6" component="h2">{t(`${PREFIX}EMPTY_TITLE`)}</Typography>
          <Typography variant="body2" color="text.secondary">{t(`${PREFIX}EMPTY_TEXT`)}</Typography>
        </Box>
      </Paper>
    );
  }

  return (
    <Stack spacing={3}>
      <ActivitySpanCard range={range} onRangeChange={setRange} state={state} days={days} />
      {comparison && <ActivityComparison apiBase={apiBase} appKey={appKey} comparison={comparison} />}
      {state.status === 'ready' && <ActivityAreas range={range} areas={state.data.areas} />}
      {state.status === 'ready' && (
        <Box>
          <Typography variant="caption" component="div" color="text.secondary">{footnote ?? t(`${PREFIX}FOOTNOTE`)}</Typography>
        </Box>
      )}
    </Stack>
  );
}
