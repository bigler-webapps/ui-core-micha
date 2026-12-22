import React, { useContext, useId, useRef, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, FormControlLabel, Paper, Radio, RadioGroup,
  Stack, Switch, TextField, Typography,
} from '@mui/material';
import KeyIcon from '@mui/icons-material/Key';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import { useTranslation } from 'react-i18next';
import { fetchAccessCodes, fetchAuthPolicy, updateAuthPolicy } from '../auth/authApi';
import { AuthContext } from '../auth/AuthContext';
import { resolveErrorText } from '../utils/resolveErrorText';
import { AccessCodes } from './AccessCodes';
import { peopleRights } from './peopleModel';
import { SignupQr } from './SignupQr';
import { PeopleSidePanel } from './PeopleSidePanel';
import { useAdminData } from './useAdminData';

export const adminColumnsSx = { display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 2 };

export const RULE_SWITCH_LABEL_SX = { mx: 0, width: '100%', justifyContent: 'space-between' };
export const TWO_STEP_CARD_SX = { p: 2 };

const RULES = [
  ['allow_admin_invite', 'INVITED'],
  ['allow_self_signup_access_code', 'ACCESS_CODE'],
  ['allow_self_signup_qr', 'QR'],
  ['allow_self_signup_email_domain', 'EMAIL_DOMAIN'],
  ['allow_self_signup_open', 'EVERYBODY'],
];

export function useSignInPolicy(enabled) {
  return useAdminData(fetchAuthPolicy, enabled);
}

function RuleSwitch({ field, label, value, canEdit, pending, error, save, warning, children }) {
  const { t } = useTranslation();
  const warningId = useId();
  return <Stack spacing={1}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
      {canEdit ? <FormControlLabel
        label={label}
        labelPlacement="start"
        sx={RULE_SWITCH_LABEL_SX}
        control={<Switch checked={value} disabled={Boolean(pending)} onChange={(_, checked) => save(field, checked)}
          slotProps={{ input: { role: 'switch', 'aria-describedby': warning ? warningId : undefined } }} />}
      /> : <>
        <Typography>{label}</Typography>
        <Chip size="small" label={t(value ? 'Rules.ON' : 'Rules.OFF')} />
      </>}
      {pending === field && <CircularProgress size={18} aria-label={t('Rules.SAVING')} />}
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
    {(warning || (value && children)) && <Stack spacing={1} sx={{ pl: 2 }}>
      {warning && <Typography id={warningId} variant="body2" color="warning.dark">{warning}</Typography>}
      {value && children}
    </Stack>}
  </Stack>;
}

function RuleField({ field, value, label, canEdit, pending, error, save, number = false }) {
  const { t } = useTranslation();
  const format = (entry) => number ? String(entry ?? '') : (entry ?? []).join(', ');
  const [draft, setDraft] = useState(null);
  if (!canEdit) return <Typography variant="body2">{label} · {format(value)}</Typography>;
  return <Stack spacing={1}>
    <Stack component="form" direction={{ xs: 'column', sm: 'row' }} spacing={1} onSubmit={async (event) => {
      event.preventDefault();
      const input = draft ?? format(value);
      if (await save(field, number ? Number(input) : input.split(/[,\n]+/).map((domain) => domain.trim()).filter(Boolean))) setDraft(null);
    }}>
      <TextField fullWidth size="small" label={label} type={number ? 'number' : 'text'}
        slotProps={number ? { htmlInput: { min: 1, step: 1 } } : undefined}
        required={number} value={draft ?? format(value)} onChange={(event) => setDraft(event.target.value)} disabled={pending === field} error={Boolean(error)} helperText={error} />
      <Button type="submit" variant="outlined" disabled={Boolean(pending) || draft === null}>{t('Common.SAVE')}</Button>
    </Stack>
    {pending === field && <CircularProgress size={18} aria-label={t('Rules.SAVING')} />}
  </Stack>;
}

/** The rules on their own, for an app to place. The rights are the signed-in user's unless a prop says otherwise. */
export function SignInRules({ canEdit, canManageAccessCodes, canManageSignupQr, ...props }) {
  const rights = peopleRights(useContext(AuthContext)?.user);
  const policy = useSignInPolicy(true);
  const [saved, setSaved] = useState(null);
  return <SignInRulesContent {...props}
    canEdit={canEdit ?? rights.canWriteAuthPolicy}
    canManageAccessCodes={canManageAccessCodes ?? rights.canManageAccessCodes}
    canManageSignupQr={canManageSignupQr ?? rights.canManageSignupQr}
    policy={saved ? { ...policy, data: saved } : policy} onPolicyChange={setSaved} />;
}

export function SignInRulesContent({
  policy, onPolicyChange, canEdit = false, canManageAccessCodes = false, canManageSignupQr = false,
  supportedRegistrationRules, qrRuleContent, registrationContext, defaultQrMaxRedemptions, initialPanel,
}) {
  const { t, i18n } = useTranslation();
  const factorWarning = useId();
  const locked = useRef(false);
  const [pending, setPending] = useState('');
  const [errors, setErrors] = useState({});
  const [panel, setPanel] = useState(initialPanel);
  const data = policy.data;
  const supports = (field) => typeof data?.[field] === 'boolean' && (!supportedRegistrationRules || supportedRegistrationRules.includes(field));
  const showCodes = canManageAccessCodes && supports(RULES[1][0]) && data[RULES[1][0]];
  const showQr = canManageSignupQr && !qrRuleContent && supports(RULES[2][0]) && data[RULES[2][0]];
  const codes = useAdminData(fetchAccessCodes, showCodes);
  const adminFactorCount = data?.admin_required_auth_factor_count;
  const hasAdminFactorRule = adminFactorCount != null;
  const mixedFactors = hasAdminFactorRule && adminFactorCount !== data.required_auth_factor_count;
  const save = async (field, value) => {
    if (locked.current || !canEdit) return false;
    locked.current = true;
    setPending(field);
    setErrors((previous) => ({ ...previous, [field]: '' }));
    try {
      const change = { [field]: value };
      // The administrators' requirement is raised together with everyone's and never lowered from here.
      if (field === 'required_auth_factor_count' && hasAdminFactorRule && value > adminFactorCount) {
        change.admin_required_auth_factor_count = value;
      }
      const next = await updateAuthPolicy(change);
      onPolicyChange({ ...data, ...next });
      return true;
    } catch (error) {
      setErrors((previous) => ({ ...previous, [field]: resolveErrorText(i18n, error, 'Auth.AUTH_POLICY_UPDATE_FAILED') }));
      return false;
    } finally {
      locked.current = false;
      setPending('');
    }
  };
  const control = { canEdit, pending, save };
  const propsFor = (field) => ({ ...control, field, value: data[field], error: errors[field] });
  if (policy.loading) return <CircularProgress size={28} aria-label={t('PeopleAdmin.LOADING')} />;
  if (policy.error || !data) return <Alert severity="error" action={<Button onClick={policy.reload}>{t('PeopleAdmin.RETRY')}</Button>}>
    {t('Rules.POLICY_FAILED')}
  </Alert>;

  return <Box sx={adminColumnsSx}>
    <Stack component="section" spacing={1}>
      <Typography component="h2" variant="h6">{t('Rules.HEADING')}</Typography>
      <Paper variant="outlined">
        {RULES.filter(([field]) => supports(field)).map(([field, label], index) => <Box key={field} sx={{ p: 2, borderTop: index ? 1 : 0, borderColor: 'divider' }}>
          <RuleSwitch {...propsFor(field)} label={t(qrRuleContent && label === 'QR' ? 'Rules.REGISTRATION_LINKS' : 'Rules.' + label)}
            warning={label === 'EVERYBODY' ? t('Rules.OPEN_WARNING') : undefined}>
            {label === 'ACCESS_CODE' && <>
              {typeof data.access_code_single_use === 'boolean' && <RuleSwitch {...propsFor('access_code_single_use')}
                canEdit={canEdit && canManageAccessCodes} label={t('Rules.SINGLE_USE')} />}
              {showCodes && <Box><Button variant="outlined" startIcon={<KeyIcon />} onClick={() => setPanel('codes')}>
                {codes.data ? t('Rules.CODES_COUNT', { count: codes.data.length }) : t('Rules.CODES')}
              </Button></Box>}
            </>}
            {label === 'QR' && (qrRuleContent || <>
              {showQr && <Box><Button variant="outlined" startIcon={<QrCode2Icon />} onClick={() => setPanel('qr')}>{t('Rules.QR_WAY')}</Button></Box>}
              <RuleField {...propsFor('signup_qr_expiry_days')} label={t('Rules.VALID_DAYS')} number />
            </>)}
            {label === 'EMAIL_DOMAIN' && <RuleField {...propsFor('allowed_email_domains')} label={t('Rules.DOMAINS')} />}
          </RuleSwitch>
        </Box>)}
      </Paper>
    </Stack>
    {data.required_auth_factor_count != null && <Stack component="section" spacing={1}>
      <Typography component="h2" variant="h6">{t('Rules.TWO_STEP')}</Typography>
      <Paper variant="outlined" sx={TWO_STEP_CARD_SX}>
        {canEdit ? <RadioGroup value={String(data.required_auth_factor_count)} aria-label={t('Rules.TWO_STEP')}
          onChange={(_, value) => save('required_auth_factor_count', Number(value))}>
          <FormControlLabel value="1" control={<Radio disabled={Boolean(pending)} />} label={t('Rules.VOLUNTARY')} />
          <FormControlLabel value="2" control={<Radio disabled={Boolean(pending)} slotProps={{ input: { 'aria-describedby': factorWarning } }} />} label={t('Rules.REQUIRED')} />
        </RadioGroup> : <Typography>{t(data.required_auth_factor_count === 2 ? 'Rules.REQUIRED' : 'Rules.VOLUNTARY')}</Typography>}
        {mixedFactors && <Typography variant="body2">{t('Rules.MIXED_FACTORS')}</Typography>}
        {(canEdit || data.required_auth_factor_count === 2) && <Box sx={{ pl: canEdit ? 4 : 0 }}>
          <Typography id={factorWarning} variant="body2" color="text.secondary">{t('Rules.FACTOR_WARNING')}</Typography>
        </Box>}
        {pending === 'required_auth_factor_count' && <CircularProgress size={18} aria-label={t('Rules.SAVING')} />}
        {errors.required_auth_factor_count && <Alert severity="error">{errors.required_auth_factor_count}</Alert>}
      </Paper>
    </Stack>}
    <PeopleSidePanel open={panel === 'codes' && showCodes} title={t('Rules.CODES')} onClose={() => setPanel(null)}>
      {panel === 'codes' && showCodes && <AccessCodes source={codes} />}
    </PeopleSidePanel>
    <PeopleSidePanel open={panel === 'qr' && showQr} title={t('Rules.QR_WAY')} onClose={() => setPanel(null)}>
      {panel === 'qr' && showQr && <SignupQr expiryDays={data.signup_qr_expiry_days} registrationContext={registrationContext} defaultMaxRedemptions={defaultQrMaxRedemptions} />}
    </PeopleSidePanel>
  </Box>;
}

