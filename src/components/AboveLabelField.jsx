import React, { useId } from 'react';
import { Box, TextField } from '@mui/material';

/**
 * A text field of the sign-in pages: the label stands above the field at its left edge, without an asterisk
 * (the prototype's `.field`, 4 px between label and field). The label is a real `<label for>`, so the field keeps its
 * accessible name and a click on the label puts the cursor into the field; `required` stays on the input, so
 * screen readers still announce it.
 */
const LABEL_SX = {
  display: 'block',
  fontSize: '13.6px',
  lineHeight: '19.55px',
  fontWeight: 500,
};

export function AboveLabelField({ label, id, fullWidth = true, ...fieldProps }) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  return (
    <Box sx={{ display: 'grid', gap: '4px', alignContent: 'start', minWidth: 0 }}>
      <Box
        component="label"
        htmlFor={fieldId}
        sx={{ ...LABEL_SX, color: fieldProps.disabled ? 'text.disabled' : 'text.primary' }}
      >
        {label}
      </Box>
      <TextField id={fieldId} fullWidth={fullWidth} {...fieldProps} />
    </Box>
  );
}
