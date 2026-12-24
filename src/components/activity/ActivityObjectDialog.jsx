import React, { useId } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '../../utils/intlLocale';
import { AreaRows } from './ActivityBars';
import { fetchObject } from './activityApi';
import { createActivityFormat } from './activityFormat';
import { useActivityRequest } from './useActivityRequest';

const PREFIX = 'ActivityOverview.';

/** The window of one object: how many people opened it and in which areas. Mount it only while it is open. */
export function ActivityObjectDialog({ apiBase, appKey, comparison, object, onClose }) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const format = createActivityFormat(intlLocale(i18n.language));
  const request = useActivityRequest(
    JSON.stringify([apiBase, appKey, comparison.contentType, object.id]),
    () => fetchObject(apiBase, { appKey, contentType: comparison.contentType, objectId: object.id }),
  );
  const data = request.data;
  const action = request.status === 'ready' ? comparison.action?.(object) : null;
  const words = data && comparison.expectedText?.(
    object,
    { openedPeople: data.opened_people, neverOpenedPeople: data.never_opened_people, final: data.final },
    { place: 'window' },
  );

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby={titleId}>
      <DialogTitle id={titleId}>
        <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{object.name}</Box>
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {request.status === 'loading' && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress aria-label={t(`${PREFIX}LOADING`)} />
          </Box>
        )}
        {request.status === 'error' && (
          <Box role="alert" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography>{t(`${PREFIX}ERROR`)}</Typography>
            <Button size="small" onClick={request.retry}>{t(`${PREFIX}RETRY`)}</Button>
          </Box>
        )}
        {data && (
          <>
            <Box>
              <Typography variant="h6" component="p" sx={{ m: 0 }}>
                {t(`${PREFIX}OPENED`, { count: data.opened_people })}
              </Typography>
              {words && <Typography variant="body2" color="text.secondary">{words}</Typography>}
            </Box>
            {data.areas.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="subtitle1" component="h3">{t(`${PREFIX}AREAS_HEADING`)}</Typography>
                {data.areas_known_since && (
                  <Typography variant="body2" color="text.secondary">
                    {t(`${PREFIX}SINCE_AREAS`, { date: format.longDate(data.areas_known_since) })}
                  </Typography>
                )}
                <AreaRows
                  rows={data.areas.map((entry) => ({ key: entry.area, name: entry.name, value: entry.people }))}
                  formatValue={format.number}
                />
              </Box>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        {action && <Button onClick={action.onClick}>{action.label}</Button>}
        <Button onClick={onClose}>{t(`${PREFIX}CLOSE`)}</Button>
      </DialogActions>
    </Dialog>
  );
}
