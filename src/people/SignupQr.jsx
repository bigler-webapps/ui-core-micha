import React from 'react';
import { QrSignupManager } from '../components/QrSignupManager';

export function SignupQr({ expiryDays, registrationContext, defaultMaxRedemptions }) {
  return <QrSignupManager key={JSON.stringify(registrationContext ?? null)} compact enabled
    expiryDays={expiryDays} registrationContext={registrationContext} defaultMaxRedemptions={defaultMaxRedemptions} />;
}
