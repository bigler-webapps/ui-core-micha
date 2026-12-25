import React, { useContext } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

import { AuthContext } from '../auth/AuthContext';

/**
 * The frame of the shared sign-in pages (`AuthCard`) and of the parts an app embeds in a page of its own
 * (`AuthSection`, no card and no title). Both take the same props, so a screen only chooses between them.
 */

const PAGE_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  width: '100%',
  boxSizing: 'border-box',
  px: 2,
  // On a phone the logo stands 32 px below the upper edge: these 20 px and the 12 px of the card.
  pt: { xs: 2.5, sm: 7 },
  pb: { xs: 4, sm: 5 },
};

const CARD_SX = {
  width: '100%',
  maxWidth: 420,
  boxSizing: 'border-box',
  bgcolor: { sm: 'background.paper' },
  border: { sm: 1 },
  borderColor: { sm: 'divider' },
  borderRadius: { sm: '12px' },
  // 24 px from the edge of a phone: the 16 px of the page and these 8 px.
  px: { xs: 1, sm: 4 },
  pt: { xs: 1.5, sm: 4 },
  pb: { xs: 1.5, sm: 3.5 },
};

// One line below the other, each centred.
const FOOT_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  mt: 2,
  color: 'text.secondary',
  textAlign: 'center',
};

const FOOT_LINE_SX = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'center',
  columnGap: 0.5,
  minHeight: 40,
};

const LOGO_SLOT_SX = { display: 'flex', justifyContent: 'center', mb: 2 };
const LOGO_IMAGE_SX = { display: 'block', width: 56, height: 56, borderRadius: '50%', objectFit: 'contain', mx: 'auto', mb: 2 };

/** The logo the app gave to `AuthProvider`: a URL or a node of its own. */
function AuthLogo() {
  const logo = useContext(AuthContext)?.logo;
  if (!logo) return null;
  if (typeof logo !== 'string') return <Box sx={LOGO_SLOT_SX}>{logo}</Box>;
  return <Box component="img" src={logo} alt="" sx={LOGO_IMAGE_SX} />;
}

export function AuthCard({ title, lead, children, foot }) {
  return (
    <Box sx={PAGE_SX}>
      <Box sx={CARD_SX}>
        <Box sx={{ textAlign: 'center', mb: 2.5 }}>
          <AuthLogo />
          <Typography variant="h4" component="h1">{title}</Typography>
          {lead && <Typography color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>{lead}</Typography>}
        </Box>
        <Stack spacing={2}>{children}</Stack>
      </Box>
      {foot && <Box sx={FOOT_SX}>{foot}</Box>}
    </Box>
  );
}

export function AuthSection({ lead, children, foot }) {
  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      {lead && <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{lead}</Typography>}
      {children}
      {foot && <Box sx={FOOT_SX}>{foot}</Box>}
    </Stack>
  );
}

/** The way back below the card. */
export function AuthBackButton({ onClick, disabled = false, children }) {
  return (
    <Button type="button" startIcon={<ArrowBackIcon />} onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}

/**
 * A line below the card: a question with the one thing to press for it, "Already have an account? Sign in".
 * `actionLabel` names the button for screen readers where its text alone does not say what it does.
 */
export function AuthFootAction({ text, action, actionLabel, onClick, disabled = false }) {
  return (
    <Box sx={FOOT_LINE_SX}>
      <Typography component="span">{text}</Typography>
      {action && (
        <Button type="button" aria-label={actionLabel} onClick={onClick} disabled={disabled}>{action}</Button>
      )}
    </Box>
  );
}

/** A translated sentence with one value of it, typically the address, set in bold. */
export function withEmphasis(text, value) {
  const at = value ? text.indexOf(value) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <strong>{value}</strong>
      {text.slice(at + value.length)}
    </>
  );
}
