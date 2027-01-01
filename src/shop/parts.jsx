import React from 'react';
import { Box, Link, Paper, Typography } from '@mui/material';
import { alpha, styled } from '@mui/material/styles';

// A section of the order form. Flat by default; a theme makes it a card through
// `components.UcmShopSection.styleOverrides.root`.
export const ShopSection = styled('section', { name: 'UcmShopSection', slot: 'Root' })(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.75),
  minWidth: 0,
  margin: 0,
}));

export function SectionTitle({ children, id }) {
  return <Typography id={id} component="h2" variant="h6">{children}</Typography>;
}

export function TextAction({ children, ...props }) {
  return (
    <Link component="button" type="button" variant="body2" underline="always" sx={{ minHeight: 44, justifySelf: 'start' }} {...props}>
      {children}
    </Link>
  );
}

/** A message that is announced as soon as it appears. */
export function Notice({ title, text, children }) {
  return (
    <Box
      role="alert"
      sx={{
        display: 'grid', gap: 0.5, px: 2, py: 1.75, border: 1, borderColor: 'error.main', borderRadius: 1,
        bgcolor: (theme) => theme.palette.error.bg ?? alpha(theme.palette.error.main, 0.1),
      }}
    >
      <Typography variant="body1" fontWeight="fontWeightMedium">{title}</Typography>
      {text ? <Typography variant="body1">{text}</Typography> : null}
      {children ? <Box>{children}</Box> : null}
    </Box>
  );
}

export function Row({ label, value, sx }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, ...sx }}>
      <span>{label}</span>
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{value}</Box>
    </Box>
  );
}

/** A bordered surface; radius, border and background are the theme's paper. */
export function Surface({ children, sx, ...props }) {
  return (
    <Paper {...props}>
      <Box sx={{ display: 'grid', gap: 1.5, p: { xs: 2, sm: 3 }, ...sx }}>{children}</Box>
    </Paper>
  );
}
