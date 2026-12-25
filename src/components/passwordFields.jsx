import React, { useState } from 'react';
import { Box, IconButton, InputAdornment, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { useTranslation } from 'react-i18next';

import { AboveLabelField } from './AboveLabelField';

// Read out, not shown: the icon and the colour say it on screen.
const SCREEN_READER_ONLY_SX = {
  position: 'absolute', width: '1px', height: '1px', m: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
};

/**
 * A password input that can be shown, its label above the field. `htmlInput` goes to the input, `labelAction` to the
 * right end of the label line, further props to the text field.
 */
export function PasswordField({ label, value, onChange, htmlInput, labelAction, ...fieldProps }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <AboveLabelField
      label={label}
      labelAction={labelAction}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      {...fieldProps}
      slotProps={{
        htmlInput,
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end"
                aria-label={`${visible ? t('MyAccount.PASSWORD_HIDE') : t('MyAccount.PASSWORD_SHOW')}: ${label}`}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

/** The conditions of a new password, ticked off while typing. Hints only: the server validates. */
export function PasswordRules({ password, showLength = true, showDigits = true, minLength = 8 }) {
  const { t } = useTranslation();
  const rules = [
    showLength && ['MyAccount.PASSWORD_RULE_LENGTH', password.length >= minLength],
    showDigits && ['MyAccount.PASSWORD_RULE_DIGITS', password.length > 0 && !/^\d+$/.test(password)],
  ].filter(Boolean);
  return (
    <Box component="ul" sx={{ m: 0, mt: 1, p: 0, listStyle: 'none' }}>
      {rules.map(([key, met]) => (
        <Box component="li" key={key} data-met={met} sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1, color: met ? 'success.main' : 'text.secondary' }}>
          {met ? <CheckIcon fontSize="small" /> : <FiberManualRecordIcon sx={{ fontSize: 8, mx: 0.75 }} />}
          <Typography variant="body2" component="span">{t(key, { min: minLength })}</Typography>
          <Box component="span" sx={SCREEN_READER_ONLY_SX}>
            {`: ${t(met ? 'MyAccount.PASSWORD_RULE_MET' : 'MyAccount.PASSWORD_RULE_UNMET')}`}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
