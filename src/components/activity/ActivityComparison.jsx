import React, { useState } from 'react';
import { Box, Button, ButtonBase, CircularProgress, Paper, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useTranslation } from 'react-i18next';
import { RelativeBar } from './ActivityBars';
import { ActivityObjectDialog } from './ActivityObjectDialog';
import { fetchCompare } from './activityApi';
import { useActivityRequest } from './useActivityRequest';

const PREFIX = 'ActivityOverview.';

// Narrow: name and number on the first line, date, words and bar below. From `sm`: name over date, the bar, number over words.
const ROW_SX = {
  display: 'grid',
  width: '100%',
  px: 2,
  py: 1.5,
  columnGap: 2,
  alignItems: 'center',
  textAlign: 'left',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr) auto auto',
    sm: 'minmax(0, 1fr) 120px minmax(0, 200px) auto',
    md: 'minmax(0, 1fr) 200px 230px auto',
  },
  gridTemplateAreas: {
    xs: '"name number chevron" "date date chevron" "words words chevron" "bar bar chevron"',
    sm: '"name bar number chevron" "date bar words chevron"',
  },
  '&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' },
  // ButtonBase draws no focus of its own.
  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
};

function ObjectRow({ comparison, object, numbers, max, onOpen }) {
  const { t } = useTranslation();
  const words = comparison.expectedText?.(
    object,
    { openedPeople: numbers.opened_people, neverOpenedPeople: numbers.never_opened_people, final: numbers.final },
    { place: 'row' },
  );
  return (
    <ButtonBase sx={ROW_SX} onClick={onOpen}>
      <Typography component="span" sx={{ gridArea: 'name', fontWeight: 500, overflowWrap: 'anywhere' }}>{object.name}</Typography>
      {object.date && (
        <Typography component="span" variant="body2" color="text.secondary" sx={{ gridArea: 'date' }}>{object.date}</Typography>
      )}
      {words && (
        <Typography component="span" variant="body2" color="text.secondary" sx={{ gridArea: 'words', overflowWrap: 'anywhere' }}>
          {words}
        </Typography>
      )}
      <Typography component="span" sx={{ gridArea: 'number', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {t(`${PREFIX}PEOPLE`, { count: numbers.opened_people })}
      </Typography>
      <RelativeBar value={numbers.opened_people} max={max} sx={{ gridArea: 'bar', mt: { xs: 1, sm: 0 } }} />
      <ChevronRightIcon aria-hidden="true" color="action" sx={{ gridArea: 'chevron' }} />
    </ButtonBase>
  );
}

/**
 * One row per object the app lists (and the server answers for), a button for the objects that are over,
 * and the window of one object. Loads on its own and never blocks the rest of the page.
 */
export function ActivityComparison({ apiBase, appKey, comparison }) {
  const { t } = useTranslation();
  const [showPast, setShowPast] = useState(false);
  const [selected, setSelected] = useState(null);
  const request = useActivityRequest(
    JSON.stringify([apiBase, appKey, comparison.contentType]),
    () => fetchCompare(apiBase, { appKey, contentType: comparison.contentType }),
  );

  let body = null;
  let pastButton = null;
  if (request.status === 'loading') {
    body = (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress aria-label={t(`${PREFIX}LOADING`)} />
      </Box>
    );
  } else if (request.status === 'error') {
    body = (
      <Box role="alert" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, p: 2 }}>
        <Typography>{t(`${PREFIX}ERROR`)}</Typography>
        <Button size="small" onClick={request.retry}>{t(`${PREFIX}RETRY`)}</Button>
      </Box>
    );
  } else if (request.status === 'ready') {
    const answered = new Map(request.data.objects.map((entry) => [String(entry.object_id), entry]));
    const listed = comparison.objects.filter((object) => answered.has(String(object.id)));
    const current = listed.filter((object) => !object.over);
    const past = listed.filter((object) => object.over);
    // Nothing to show: no heading over an empty card.
    if (listed.length === 0) return null;
    const visible = showPast ? [...current, ...past] : current;
    const max = Math.max(0, ...visible.map((object) => answered.get(String(object.id)).opened_people));
    // With only past objects there is no card until the button opens them.
    body = visible.length === 0 ? null : visible.map((object) => (
      <ObjectRow
        key={object.id}
        comparison={comparison}
        object={object}
        numbers={answered.get(String(object.id))}
        max={max}
        onOpen={() => setSelected(object)}
      />
    ));
    if (past.length > 0) {
      pastButton = (
        <Box>
          <Button size="small" onClick={() => setShowPast((value) => !value)}>
            {showPast
              ? (comparison.hidePastLabel || t(`${PREFIX}HIDE_PAST`))
              : (comparison.showPastLabel || t(`${PREFIX}SHOW_PAST`))}
          </Button>
        </Box>
      );
    }
  }

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="h6" component="h2">{comparison.heading}</Typography>
      {comparison.description && <Typography variant="body2" color="text.secondary">{comparison.description}</Typography>}
      {body && <Paper variant="outlined">{body}</Paper>}
      {pastButton}
      {selected && (
        <ActivityObjectDialog
          apiBase={apiBase}
          appKey={appKey}
          comparison={comparison}
          object={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </Box>
  );
}
