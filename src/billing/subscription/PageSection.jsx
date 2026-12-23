import React from 'react';
import { Box, Typography } from '@mui/material';

const SECTION_SX = { pt: { xs: 1, sm: 2 } };
const HEAD_SX = { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 2, rowGap: 0.25, mb: 1.5 };
const TITLE_SX = { fontWeight: 600 };

/** A named section of the page below the access panel; `aside` stands opposite the title. */
export function PageSection({ title, aside, headingRef, children }) {
  return (
    <Box component="section" aria-label={title} sx={SECTION_SX}>
      <Box sx={HEAD_SX}>
        <Typography ref={headingRef} tabIndex={headingRef ? -1 : undefined} variant="h6" component="h2" sx={TITLE_SX}>{title}</Typography>
        {aside ? <Typography variant="body2" color="text.secondary" component="span">{aside}</Typography> : null}
      </Box>
      {children}
    </Box>
  );
}

export default PageSection;
