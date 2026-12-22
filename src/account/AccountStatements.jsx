import React, { useEffect, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { useTranslation } from 'react-i18next';

import { fetchCookieStatement, fetchPrivacyStatement } from '../auth/authApi';

function Statement({ titleKey, unavailableKey, load }) {
  const { t } = useTranslation();
  // `null` while loading; empty when there is no statement to show.
  const [text, setText] = useState(null);

  useEffect(() => {
    let ignored = false;
    const read = async () => {
      let answer;
      try {
        answer = await load();
      } catch {
        answer = '';
      }
      if (!ignored) setText(answer || '');
    };
    read();
    return () => {
      ignored = true;
    };
  }, [load]);

  return (
    <Accordion disableGutters variant="outlined">
      <AccordionSummary expandIcon={<KeyboardArrowDownIcon />}>
        <Typography variant="body2" fontWeight={600}>{t(titleKey)}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        {text === null ? (
          <Typography variant="body2" color="text.secondary">{t('MyAccount.STATEMENT_LOADING')}</Typography>
        ) : (
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>
            {text || t(unavailableKey)}
          </Typography>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

/**
 * The privacy and cookie statement texts of an app that does not use the central privacy layer. Reads them when
 * mounted.
 */
export function AccountStatements() {
  return (
    <Box>
      <Statement
        titleKey="MyAccount.PRIVACY_STATEMENT"
        unavailableKey="MyAccount.PRIVACY_STATEMENT_UNAVAILABLE"
        load={fetchPrivacyStatement}
      />
      <Statement
        titleKey="MyAccount.COOKIE_STATEMENT"
        unavailableKey="MyAccount.COOKIE_STATEMENT_UNAVAILABLE"
        load={fetchCookieStatement}
      />
    </Box>
  );
}
