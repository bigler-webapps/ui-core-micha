import React from 'react';
import { Button } from '@mui/material';

export const PANEL_BUTTON_SX = {
  bgcolor: 'background.paper',
  color: 'primary.dark',
  '&.MuiButton-root:hover': { bgcolor: 'background.subtle' },
};
export const PANEL_OUTLINE_SX = { color: 'inherit', '&.MuiButton-root': { borderColor: 'currentColor' } };

/** A button of the access panel: `onColour` when it stands on the primary colour, `main` for the step forward. */
export function PanelButton({ onColour = false, main = false, ...props }) {
  if (!onColour) return <Button variant={main ? 'contained' : 'outlined'} {...props} />;
  if (main) return <Button variant="contained" sx={PANEL_BUTTON_SX} {...props} />;
  return <Button variant="outlined" color="inherit" sx={PANEL_OUTLINE_SX} {...props} />;
}

export default PanelButton;
