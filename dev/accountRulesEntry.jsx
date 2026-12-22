import { useState } from 'react';
import { Box } from '@mui/material';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { AuthContext } from '../src/auth/AuthContext';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { PeoplePage } from '../src/people/PeoplePage';
import { enableRulesHarness } from './accountRulesMock';
import { peopleHarnessUser } from './peopleMock';

const translations = createUiCoreTranslations({ germanVariant: 'informal' });
const i18n = i18next.createInstance();
i18n.init({
  lng: 'de-CH',
  fallbackLng: 'de',
  resources: { de: { translation: Object.fromEntries(Object.entries(translations).map(([key, value]) => [key, value.de])) } },
  interpolation: { escapeValue: false },
});

const user = {
  ...peopleHarnessUser,
  can_manage_support_agents: true,
  ui_permissions: {
    ...peopleHarnessUser.ui_permissions,
    can_write_auth_policy: true,
    can_manage_access_codes: true,
    can_manage_signup_qr: true,
    can_view_support: true,
  },
};

export default function AccountRulesEntry() {
  const [scene] = useState(() => {
    enableRulesHarness();
    return new URLSearchParams(window.location.search).get('fixture') || 'regeln';
  });
  const initialTab = ['support', 'anfrage'].includes(scene) ? 'support' : ['code', 'qr'].includes(scene) ? 'people' : 'rules';
  return <I18nextProvider i18n={i18n}>
    <AuthContext.Provider value={{ user, loading: false }}>
      <Box sx={{ mx: -2 }}>
        <PeoplePage groupColumn={false} defaultQrMaxRedemptions={50} initialTab={initialTab} initialRulesPanel={scene === 'codes' ? 'codes' : undefined}
          initialInviteOpen={initialTab === 'people'} initialInviteWay={scene} initialSupportRequestId={scene === 'anfrage' ? 'mia' : undefined} />
      </Box>
    </AuthContext.Provider>
  </I18nextProvider>;
}

