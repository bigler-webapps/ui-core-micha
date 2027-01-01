import React, { useId } from 'react';
import { Box, NativeSelect, OutlinedInput, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { optionsOf } from './formFields';

const FULL = '1 / -1';
// Columns of six, and on narrow screens: everything in one column except the pair of postcode and town.
const WIDTHS = {
  full: { gridColumn: FULL },
  half: { gridColumn: 'span 3', narrow: FULL },
  third: { gridColumn: 'span 2', narrow: 'span 2' },
  twothirds: { gridColumn: 'span 4', narrow: 'span 4' },
};

export function FieldGrid({ children }) {
  return <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 1.75 }}>{children}</Box>;
}

/** A label above its input, and the error below it, tied to the input. */
export function FormField({ field, values, value, error, onChange }) {
  const { t } = useTranslation();
  const id = useId();
  const errorId = `${id}-error`;
  const { gridColumn, narrow } = WIDTHS[field.width] ?? WIDTHS.half;
  const shared = {
    id,
    name: field.input,
    value: value ?? '',
    required: field.required,
    'aria-describedby': error ? errorId : undefined,
    onChange: (event) => onChange(field.input, event.target.value),
  };

  let control;
  if (field.type === 'select') {
    const options = optionsOf(field, values);
    const placeholder = typeof field.placeholder === 'function' ? field.placeholder(values) : field.placeholder;
    control = (
      <NativeSelect {...shared} disabled={!options.length} input={<OutlinedInput error={Boolean(error)} />}>
        <option value="">{placeholder ?? t('Shop.CHOOSE')}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </NativeSelect>
    );
  } else {
    control = (
      <OutlinedInput
        {...shared}
        error={Boolean(error)}
        type={field.type === 'textarea' ? undefined : field.type}
        multiline={field.type === 'textarea'}
        minRows={field.type === 'textarea' ? 3 : undefined}
        autoComplete={field.autoComplete ?? 'off'}
        inputProps={field.inputMode ? { inputMode: field.inputMode } : undefined}
      />
    );
  }

  return (
    <Box sx={{ display: 'grid', gap: 0.5, alignContent: 'start', minWidth: 0, gridColumn, '@container (max-width: 800px)': { gridColumn: narrow ?? gridColumn } }}>
      <Typography component="label" htmlFor={id} variant="body2" fontWeight="fontWeightMedium">
        {field.label}
        {field.required ? null : <Box component="span" sx={{ color: 'text.secondary' }}>{` (${t('Shop.OPTIONAL')})`}</Box>}
      </Typography>
      {control}
      {error ? <Typography id={errorId} variant="body2" color="error" fontWeight="fontWeightMedium">{error}</Typography> : null}
    </Box>
  );
}
