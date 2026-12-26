// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

import { GrantsBody } from '../src/externalAi/ConsentControls';

afterEach(cleanup);

const member = (id, label, extra = {}) => ({ id, label, available: true, ...extra });
const body = (groups) => render(<GrantsBody variant="chat" groups={groups} scopes={[]} selected={[]} setSelected={() => {}} effects={['read']} setEffects={() => {}} offersProposals={false} objects={{}} setObjects={() => {}} />);

describe('reason line under a section in the settings window', () => {
  it('names the unavailable member of a partly unavailable group', () => {
    body([{ id: 'plans', label: 'Pläne', enabled: true, editable: true, members: [member('a', 'Pläne lesen'), member('b', 'Prüfung lesen', { available: false, unavailable_reason: 'App-Recht fehlt' })] }]);
    expect(screen.getByText('Pläne: Prüfung lesen (App-Recht fehlt)')).toBeTruthy();
  });

  it('falls back to the reason of a member when the group gives none', () => {
    body([{ id: 'rounds', label: 'Runden', enabled: false, editable: true, members: [member('c', 'Runden lesen', { available: false, unavailable_reason: 'Benötigt Antworten.' })] }]);
    expect(screen.getByText('Runden: Benötigt Antworten.')).toBeTruthy();
  });

  it('prefers the reason of the group over the one of a member', () => {
    body([{ id: 'rounds', label: 'Runden', enabled: false, editable: false, unavailable_reason: 'Gruppe: Grund', members: [member('c', 'Runden lesen', { available: false, unavailable_reason: 'Anderer Grund' })] }]);
    expect(screen.getByText('Runden: Gruppe: Grund')).toBeTruthy();
    expect(screen.queryByText(/Anderer Grund/)).toBeNull();
  });

  it('writes no line at all when nobody gave a reason', () => {
    const { container } = body([{ id: 'rounds', label: 'Runden', enabled: false, editable: false, members: [member('c', 'Runden lesen', { available: false })] }]);
    expect(screen.queryByText(/Runden:/)).toBeNull();
    // Only the chip and the section button remain: no bare "unavailable" paragraph.
    expect(container.querySelector('p')).toBeNull();
  });
});
