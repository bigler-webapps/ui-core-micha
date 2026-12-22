import React from 'react';
import { Alert, Box, Button, FormControlLabel, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { localized } from '../privacy/PrivacyBanner';
import { usePrivacy } from '../privacy/PrivacyProvider';
import { PrivacyNoticeLink } from '../privacy/PrivacyNoticeLink';
import { AccountResourceNotice } from './AccountResourceNotice';
import { optionalPurposes, privacyChoiceState } from './accountState';

const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/**
 * The privacy choice: the two options of the banner, what "allow all" includes and the privacy statement.
 * Renders nothing without a PrivacyProvider, while it loads, or when the app has no optional purpose.
 */
export function AccountPrivacySettings() {
  const privacy = usePrivacy();
  const { t, i18n } = useTranslation();

  if (privacy?.status === 'error') return <AccountResourceNotice failed onRetry={privacy.retry} />;
  const state = privacyChoiceState(privacy);
  if (!state) return null;

  const purposes = optionalPurposes(privacy);
  const label = (purpose) => localized(purpose.label, i18n.language) || purpose.id;
  const failed = privacy.saveState === 'error';
  // After a failed save no option is claimed as chosen.
  const chosen = !failed && (state === 'necessary' || state === 'all') ? state : '';
  const allowed = purposes.filter((purpose) => privacy.choices?.choices?.[purpose.id]?.state === 'granted');

  const choose = (event) => {
    if (event.target.value === 'all') privacy.acceptAll('settings');
    else privacy.necessaryOnly('settings');
  };
  // Native radios select on arrow keys, which would save a consent nobody gave: the arrows only move the focus.
  const moveFocus = (event) => {
    if (!ARROW_KEYS.has(event.key)) return;
    event.preventDefault();
    const radios = Array.from(event.currentTarget.querySelectorAll('input[type="radio"]'));
    radios.find((radio) => radio !== event.target)?.focus();
  };

  return (
    <Stack spacing={1.5} alignItems="flex-start">
      {failed && (
        <Alert severity="error" action={<Button color="inherit" onClick={() => privacy.retry()}>{t('MyAccount.RETRY')}</Button>}>
          {t(allowed.length ? 'MyAccount.PRIVACY_SAVE_FAILED_GRANTS' : 'MyAccount.PRIVACY_SAVE_FAILED')}
        </Alert>
      )}
      <RadioGroup aria-label={t('MyAccount.ROW_PRIVACY')} value={chosen} onChange={choose} onKeyDown={moveFocus}>
        <FormControlLabel
          value="necessary"
          control={<Radio />}
          disabled={privacy.saveState === 'saving'}
          label={t('MyAccount.PRIVACY_NECESSARY_CHOICE')}
        />
        <FormControlLabel
          value="all"
          control={<Radio />}
          disabled={privacy.saveState === 'saving'}
          label={(
            <Box>
              <Typography component="span" sx={{ display: 'block' }}>{t('MyAccount.PRIVACY_ALL_CHOICE')}</Typography>
              <Typography component="span" variant="body2" color="text.secondary">{purposes.map(label).join(', ')}</Typography>
            </Box>
          )}
        />
      </RadioGroup>
      {state === 'partly' && allowed.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          {t('MyAccount.PRIVACY_CURRENT', { purposes: allowed.map(label).join(', ') })}
        </Typography>
      )}
      <PrivacyNoticeLink>{t('MyAccount.PRIVACY_STATEMENT')}</PrivacyNoticeLink>
    </Stack>
  );
}
