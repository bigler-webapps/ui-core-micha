// src/auth/components/SocialLoginButtons.jsx
import React from 'react';
import { Stack, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { SOCIAL_PROVIDERS } from '../auth/authConfig';
import { GoogleSignIcon, MicrosoftSignIcon } from './providerIcons';

/**
 * Renders buttons for social login providers.
 * The caller passes a handler that receives the provider key.
 */
export function SocialLoginButtons({ onProviderClick, providers }) {
  const { t } = useTranslation();

  const handleClick = (provider) => {
    if (onProviderClick) {
      onProviderClick(provider);
    }
  };

  const activeProviders = Array.isArray(providers) && providers.length > 0
    ? providers
    : [SOCIAL_PROVIDERS.google, SOCIAL_PROVIDERS.microsoft];

  return (
    <Stack spacing={1.5}>
      {activeProviders.includes(SOCIAL_PROVIDERS.google) && (
        <Button
          variant="outlined"
          fullWidth
          onClick={() => handleClick(SOCIAL_PROVIDERS.google)}
          startIcon={<GoogleSignIcon />}
        >
          {t('Auth.LOGIN_SOCIAL_GOOGLE')}
        </Button>
      )}

      {activeProviders.includes(SOCIAL_PROVIDERS.microsoft) && (
        <Button
          variant="outlined"
          fullWidth
          onClick={() => handleClick(SOCIAL_PROVIDERS.microsoft)}
          startIcon={<MicrosoftSignIcon />}
        >
          {t('Auth.LOGIN_SOCIAL_MICROSOFT')}
        </Button>
      )}
    </Stack>
  );
};

