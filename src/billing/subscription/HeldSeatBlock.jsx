// The seat somebody holds in another person's subscription, with the way to give it back.
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountConfirmDialog } from '../../account/AccountConfirmDialog';
import { PanelBlock, PanelFact, PanelFacts } from './AccessPanel';
import { PanelButton } from './PanelButton';

/**
 * `onGivenBack` follows a successful give-back and may return the page's reload; `onError` gets the text key of a
 * failed one.
 */
export function HeldSeatBlock({ api, team, onColour = false, onStart, onGivenBack, onError }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const giveBack = async () => {
    setAsking(false);
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    onStart?.();
    try {
      await api.leaveTeam();
    } catch {
      onError?.('Billing.SEAT_ERR_BACK');
      inFlight.current = false;
      setBusy(false);
      return;
    }
    try {
      // The button stays busy until the reloaded answer has replaced the block.
      await onGivenBack?.();
    } catch {
      // The seat is given back; a failing reload is reported by the page itself.
    }
    inFlight.current = false;
    setBusy(false);
  };

  return (
    <PanelBlock
      label={t('Billing.SEAT_CARD')}
      title={team.payer_name ? t('Billing.SEAT_HELD_TITLE', { payer: team.payer_name }) : t('Billing.SEAT_CARD')}
    >
      <PanelFacts>
        <PanelFact label={t('Billing.SEAT_HELD_BODY')} />
      </PanelFacts>
      <PanelButton onColour={onColour} disabled={busy} onClick={() => setAsking(true)}>
        {t('Billing.SEAT_GIVE_BACK')}
      </PanelButton>
      {asking ? (
        <AccountConfirmDialog
          title={t('Billing.SEAT_BACK_TITLE')}
          text={t('Billing.SEAT_BACK_BODY')}
          confirmLabel={t('Billing.SEAT_BACK_CONFIRM')}
          onCancel={() => setAsking(false)}
          onConfirm={giveBack}
        />
      ) : null}
    </PanelBlock>
  );
}

export default HeldSeatBlock;
