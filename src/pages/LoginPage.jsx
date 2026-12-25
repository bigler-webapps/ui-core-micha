import React from 'react';

// The login controller lives in LoginFlow so LoginPage and the embeddable
// LoginContent share one implementation (UCM-AUTH-14).
import { LoginFlow } from '../components/LoginContent';

export function LoginPage() {
  return <LoginFlow pageMode />;
}
