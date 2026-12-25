import React from 'react';
import { Button } from '@mui/material';
import { useTranslation } from 'react-i18next';

/**
 * A registration link or QR code that is expired, used up, invalid or switched off: says who gives a new one
 * and, where registration is open (`onContinueWithoutLink`), leads on without it.
 */
export function RegistrationLinkExpired({ frame: Frame, onContinueWithoutLink, foot }) {
  const { t } = useTranslation();
  return (
    <Frame title={t('Auth.LINK_EXPIRED_TITLE')} lead={t('Auth.REGISTRATION_LINK_EXPIRED_LEAD')} foot={foot}>
      {onContinueWithoutLink && (
        <Button type="button" variant="contained" fullWidth onClick={onContinueWithoutLink}>
          {t('Auth.OPEN_ACCOUNT_WITHOUT_LINK')}
        </Button>
      )}
    </Frame>
  );
}
