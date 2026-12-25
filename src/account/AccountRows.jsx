import React, { useEffect, useId, useRef } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, ButtonBase, Paper, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';

const TONE_COLOURS = { success: 'success.main', warning: 'warning.main' };

/** One box of the page: a heading and the rows below it. */
export function AccountRowGroup({ title, children }) {
  const headingId = useId();
  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography id={headingId} component="h2" variant="subtitle2" fontWeight={600} gutterBottom>{title}</Typography>
      <Paper variant="outlined">
        <Box sx={{ overflow: 'hidden', borderRadius: 'inherit' }}>{children}</Box>
      </Paper>
    </Box>
  );
}

/**
 * One topic: label and present state; a click opens it in place, or leads to its page when `to` is given.
 * `header` replaces label and state (the row with the name of the person).
 * `arrived` marks the row an address asked for: it is scrolled into view when it first appears.
 * `regionLabel` names the opened content where `label` already names something around it.
 */
export function AccountRow({ label, regionLabel, state, tone, open = false, onToggle, to, header, arrived = false, children }) {
  const contentId = useId();
  const boxRef = useRef(null);
  const arrivedRef = useRef(arrived);
  useEffect(() => {
    if (arrivedRef.current) boxRef.current?.scrollIntoView?.({ block: 'start' });
  }, []);
  const buttonProps = to
    ? { component: RouterLink, to }
    : { type: 'button', onClick: onToggle, 'aria-expanded': open, 'aria-controls': open ? contentId : undefined };
  const Arrow = open ? KeyboardArrowUpIcon : KeyboardArrowDownIcon;

  return (
    // The margin keeps a row that was scrolled to below a fixed app header.
    <Box ref={boxRef} sx={{ scrollMarginTop: '80px', '&:not(:first-of-type)': { borderTop: 1, borderColor: 'divider' } }}>
      <ButtonBase
        {...buttonProps}
        sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.5,
          width: '100%', minHeight: 52, py: 1, pl: 2, pr: 1.5,
          font: 'inherit', textAlign: 'left',
          bgcolor: open ? 'action.selected' : 'transparent',
          '&:hover': { bgcolor: open ? 'action.selected' : 'action.hover' },
          '&.Mui-focusVisible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: -2 },
        }}
      >
        {header || (
          <>
            <Typography component="span" fontWeight={500} sx={{ minWidth: 0, maxWidth: '60%', flexShrink: 0 }}>{label}</Typography>
            {/* The state takes the rest of the line: a short one stays on it, a long one wraps and is never cut. */}
            <Typography
              component="span"
              sx={{ flex: 1, minWidth: 0, textAlign: 'right', overflowWrap: 'break-word', color: TONE_COLOURS[tone] || 'text.secondary' }}
            >
              {state}
            </Typography>
          </>
        )}
        {to && <ChevronRightIcon color="action" />}
        {/* A closed row with its own header shows its own sign (the pencil) instead of the arrow. */}
        {!to && (open || !header) && <Arrow color="action" />}
      </ButtonBase>
      {open && !to && (
        <Box id={contentId} role="region" aria-label={regionLabel || label} sx={{ p: 2 }}>{children}</Box>
      )}
    </Box>
  );
}
