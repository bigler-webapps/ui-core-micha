// "Verwaltung" (UCM-AUTH-22): the real page in informal German against the harness transport. Open
// `?fixture=<scene>#account-people` with personen, viele, person, eingeladen or einladen; each comes up in its state.
import { useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { Box } from '@mui/material';

import { AuthContext } from '../src/auth/AuthContext';
import { createUiCoreTranslations } from '../src/i18n/uiCoreTranslations';
import { PeoplePage } from '../src/people/PeoplePage';
import { enablePeopleHarness, peopleHarnessUser } from './peopleMock';

const translations = createUiCoreTranslations({ germanVariant: 'informal' });
const peopleI18n = i18next.createInstance();
peopleI18n.init({
  lng: 'de',
  fallbackLng: 'de',
  resources: { de: { translation: Object.fromEntries(Object.entries(translations).map(([key, value]) => [key, value.de])) } },
  interpolation: { escapeValue: false },
});

// The signed-in person and the invited person that the scenes open.
const SCENE_PERSON = { person: 3, eingeladen: 4 };

export default function AccountPeopleEntry() {
  const [scene] = useState(() => new URLSearchParams(window.location.search).get('fixture') || 'personen');
  // Before the first request of the page.
  useState(() => enablePeopleHarness(scene));
  const auth = useMemo(() => ({
    user: peopleHarnessUser,
    loading: false,
    login: () => {},
    refreshUser: async () => {},
  }), []);

  return (
    <I18nextProvider i18n={peopleI18n}>
      <AuthContext.Provider value={auth}>
        {/* The page brings its own gutters, as in an app. */}
        <Box sx={{ mx: -2 }}>
          <PeoplePage
            groupColumn={false}
            initialPersonId={SCENE_PERSON[scene] ?? null}
            initialInviteOpen={scene === 'einladen'}
          />
        </Box>
      </AuthContext.Provider>
    </I18nextProvider>
  );
}
