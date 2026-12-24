import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** For screen readers only. Sizes are strings: a bare 1 means 100 % in `sx`. */
export const VISUALLY_HIDDEN = {
  position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
};

/** A bar in relation to the largest number; decorative, the number beside it carries the value. */
export function RelativeBar({ value, max, sx }) {
  const share = max > 0 && typeof value === 'number' ? Math.min(100, (value / max) * 100) : 0;
  return (
    <Box aria-hidden="true" sx={[{ height: 8, borderRadius: 1, bgcolor: 'action.hover', overflow: 'hidden' }, sx]}>
      <Box sx={{ width: `${share}%`, height: '100%', bgcolor: 'primary.main' }} />
    </Box>
  );
}

/** Rows of name, bar and number. `rows` is `[{ key, name, value }]`; a null value shows an en dash, never 0. */
export function AreaRows({ rows, formatValue }) {
  const { t } = useTranslation();
  const max = Math.max(0, ...rows.map((row) => (typeof row.value === 'number' ? row.value : 0)));
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
      {rows.map((row) => (
        <Box
          component="li"
          key={row.key}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 128px) minmax(48px, 1fr) 4em', sm: 'minmax(0, 170px) minmax(48px, 1fr) 4em' },
            alignItems: 'center',
            columnGap: 1.5,
          }}
        >
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{row.name}</Typography>
          <RelativeBar value={row.value} max={max} />
          <Typography variant="body2" sx={{ position: 'relative', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {typeof row.value === 'number' ? formatValue(row.value) : (
              <>
                <span aria-hidden="true">–</span>
                <Box component="span" sx={VISUALLY_HIDDEN}>{t('ActivityOverview.NO_SPAN_NUMBER')}</Box>
              </>
            )}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
