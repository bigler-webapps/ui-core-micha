import React, { useId } from 'react';
import { Box, TextField } from '@mui/material';

/**
 * A text field of the sign-in pages: the label stands above the field at its left edge, without an asterisk
 * (the prototype's `.field`, 4 px between label and field). The label is a real `<label for>`, so the field keeps its
 * accessible name and a click on the label puts the cursor into the field; `required` stays on the input, so
 * screen readers still announce it. `labelAction` (e.g. "Forgot password?") stands at the right end of the label line.
 */
const LABEL_ROW_SX = { position: 'relative', minHeight: '19.55px' };

const LABEL_SX = {
  display: 'block',
  fontSize: '13.6px',
  lineHeight: '19.55px',
  fontWeight: 500,
};

// Centred on the label line (half its 19.55 px height from the top of the block) whatever the height of the button
// (40 px, 44 px on touch devices).
const LABEL_ACTION_SX = {
  position: 'absolute',
  right: '-5px',
  top: '9.775px',
  transform: 'translateY(-50%)',
};

// The button is taller than the label line and reaches into the field below; the field stands above it, so a click
// there reaches the input and its buttons, not the action.
const FIELD_ABOVE_ACTION_SX = { position: 'relative', zIndex: 1 };

export function AboveLabelField({ label, labelAction, id, fullWidth = true, ...fieldProps }) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  return (
    <Box sx={{ display: 'grid', gap: '4px', alignContent: 'start', minWidth: 0, position: 'relative' }}>
      <Box sx={LABEL_ROW_SX}>
        <Box
          component="label"
          htmlFor={fieldId}
          sx={{ ...LABEL_SX, color: fieldProps.disabled ? 'text.disabled' : 'text.primary' }}
        >
          {label}
        </Box>
      </Box>
      <Box sx={FIELD_ABOVE_ACTION_SX}>
        <TextField id={fieldId} fullWidth={fullWidth} {...fieldProps} />
      </Box>
      {/* After the field in the DOM, so Tab reaches the field first; drawn on the label line. */}
      {labelAction && <Box sx={LABEL_ACTION_SX}>{labelAction}</Box>}
    </Box>
  );
}
