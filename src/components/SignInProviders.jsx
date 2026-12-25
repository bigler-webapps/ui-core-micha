import React from 'react';
import { Box, Button } from '@mui/material';
import KeyOutlinedIcon from '@mui/icons-material/KeyOutlined';
import { useTranslation } from 'react-i18next';

import { SOCIAL_PROVIDERS } from '../auth/authConfig';
import { GoogleSignIcon, MicrosoftSignIcon } from './providerIcons';

/**
 * The other ways to sign in, in one row below the password: Google, Microsoft and passkey as far as the app
 * offers them. `onProvider` / `onPasskey` are null where it does not.
 */
export function SignInProviders({ providers, onProvider, onPasskey, disabled = false }) {
  const { t } = useTranslation();
  const offered = Array.isArray(providers) && providers.length > 0
    ? providers
    : [SOCIAL_PROVIDERS.google, SOCIAL_PROVIDERS.microsoft];
  const passkey = Boolean(onPasskey) && typeof window !== 'undefined' && Boolean(window.PublicKeyCredential);

  const ways = [
    onProvider && offered.includes(SOCIAL_PROVIDERS.google) && {
      id: 'google', name: 'Google', label: t('Auth.SIGN_IN_WITH_GOOGLE'), icon: <GoogleSignIcon />,
      press: () => onProvider(SOCIAL_PROVIDERS.google),
    },
    onProvider && offered.includes(SOCIAL_PROVIDERS.microsoft) && {
      id: 'microsoft', name: 'Microsoft', label: t('Auth.SIGN_IN_WITH_MICROSOFT'), icon: <MicrosoftSignIcon />,
      press: () => onProvider(SOCIAL_PROVIDERS.microsoft),
    },
    passkey && {
      id: 'passkey', name: t('Auth.PASSKEY_DEFAULT_NAME'), label: t('Auth.SIGN_IN_WITH_PASSKEY'), icon: <KeyOutlinedIcon />,
      press: onPasskey,
    },
  ].filter(Boolean);

  if (ways.length === 0) return null;

  return (
    <Box
      role="group"
      aria-label={t('Auth.SIGN_IN_OTHER_WAYS')}
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${ways.length}, minmax(0, 1fr))`,
        gap: 1,
        '& > button': { minWidth: 0, px: 0.5 },
        '& .MuiButton-startIcon': { ml: 0, mr: 0.75 },
      }}
    >
      {ways.map((way) => (
        <Button
          key={way.id}
          type="button"
          variant="outlined"
          color="inherit"
          startIcon={way.icon}
          aria-label={way.label}
          onClick={way.press}
          disabled={disabled}
        >
          {way.name}
        </Button>
      ))}
    </Box>
  );
}
