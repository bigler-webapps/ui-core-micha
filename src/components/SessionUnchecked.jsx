import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { AuthCard, AuthFootAction } from '../layout/AuthCard';

// Read by screen readers only. Lengths are strings because `sx` reads a width of 1 as 100%.
const ANNOUNCEMENT_SX = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

/**
 * What the sign-in page shows in place of the form while the server has not said who is signed in.
 * `onRetry` asks once and resolves with the outcome of `recheckSession`; `onSignIn` shows the form.
 */
export function SessionUnchecked({ reason, onRetry, onSignIn }) {
  const { t } = useTranslation();
  const [checking, setChecking] = useState(false);
  const [failures, setFailures] = useState(0);
  const running = useRef(false);
  const button = useRef(null);

  const limited = reason === 'rate_limited';
  const title = t(limited ? 'Auth.SESSION_LIMITED_TITLE' : 'Auth.SESSION_UNREACHABLE_TITLE');
  const lead = t(limited ? 'Auth.SESSION_LIMITED_TEXT' : 'Auth.SESSION_UNREACHABLE_TEXT');

  // The button was not available while it ran, so the focus has to be given back.
  useEffect(() => {
    if (failures > 0) button.current?.focus();
  }, [failures]);

  const retry = async () => {
    if (running.current) return;
    running.current = true;
    setChecking(true);
    const outcome = await onRetry();
    running.current = false;
    setChecking(false);
    if (outcome === 'unchecked') setFailures((count) => count + 1);
  };

  return (
    <AuthCard
      title={title}
      lead={lead}
      foot={(
        <AuthFootAction
          text={t('Auth.SESSION_NOT_SIGNED_IN')}
          action={t('Auth.PAGE_LOGIN_TITLE')}
          onClick={onSignIn}
          disabled={checking}
        />
      )}
    >
      <Button
        ref={button}
        type="button"
        variant="contained"
        fullWidth
        onClick={retry}
        disabled={checking}
        aria-busy={checking || undefined}
        startIcon={checking ? <CircularProgress size={18} color="inherit" aria-hidden="true" /> : null}
      >
        {t(checking ? 'Auth.SESSION_CHECKING' : 'MyAccount.RETRY')}
      </Button>
      {/* Emptied while an attempt runs, so the same message is announced again when it fails again. */}
      <Box role="status" sx={ANNOUNCEMENT_SX}>
        {!checking && failures > 0 ? `${title}. ${lead}` : ''}
      </Box>
    </AuthCard>
  );
}
