import React, { useId } from 'react';
import { Box, Radio, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

/** Radio buttons drawn as cards: title, amount and a description; an unavailable one stays visible. */
export function OptionCards({ label, options, value, onChange, columns = 1 }) {
  const id = useId();
  return (
    <Box
      role="radiogroup"
      aria-label={label}
      sx={{
        display: 'grid', gap: 1.25, gridTemplateColumns: columns === 2 ? '1fr 1fr' : '1fr',
        '@container (max-width: 800px)': { gridTemplateColumns: '1fr' },
      }}
    >
      {options.map((option) => {
        const checked = option.id === value && !option.disabled;
        return (
          <Box
            component="label"
            key={option.id}
            sx={{
              display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 1.5, alignItems: 'start', alignContent: 'start',
              px: 2, py: 1.75, border: 1, borderRadius: 1, cursor: option.disabled ? 'not-allowed' : 'pointer',
              borderStyle: option.disabled ? 'dashed' : 'solid',
              borderColor: (theme) => (checked ? theme.palette.primary.main : theme.palette.controlBorder?.main ?? theme.palette.divider),
              boxShadow: (theme) => (checked ? `inset 0 0 0 1px ${theme.palette.primary.main}` : 'none'),
              bgcolor: (theme) => {
                if (checked) return alpha(theme.palette.primary.main, theme.palette.action.selectedOpacity);
                return option.disabled ? 'transparent' : theme.palette.background.paper;
              },
              '&:focus-within': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
            }}
          >
            <Radio
              size="small"
              sx={{ p: 0, mt: 0.25 }}
              name={id}
              value={option.id}
              checked={checked}
              disabled={option.disabled}
              onChange={() => onChange(option.id)}
            />
            <Typography component="span" fontWeight="fontWeightMedium" color={option.disabled ? 'text.secondary' : 'text.primary'}>
              {option.title}
            </Typography>
            <Typography component="span">{option.amount}</Typography>
            <Typography component="span" variant="body2" color="text.secondary" sx={{ gridColumn: '2 / -1' }}>
              {option.description}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
