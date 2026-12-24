import { useCallback, useState } from 'react';

import { OfflineBar } from './OfflineBar';
import { OfflineReconnectNotice } from './OfflineReconnectNotice';
import { OfflineWindow } from './OfflineWindow';

/**
 * All notices in one: the bar below the header, the window it opens, and the short message after reconnecting.
 * Place it once, below the header. The parts are also exported alone.
 *
 * @param {object} props
 * @param {Array<string|import('react').ReactNode>} [props.items] The "Das geht" list in the window; the app's own words.
 * @param {string|{one?: string, other: string}|((count: number) => string)} [props.actionWord] The app's word for its actions.
 * @param {string|string[]} [props.contentNames] The saved pieces the time is taken from (default: all).
 * @param {number|string} [props.top=64] Where the bar sticks (the height of the app's header).
 */
export function OfflineNotice({ items, actionWord, contentNames, top }) {
  const [open, setOpen] = useState(false);
  const openWindow = useCallback(() => setOpen(true), []);
  const closeWindow = useCallback(() => setOpen(false), []);
  return (
    <>
      <OfflineBar onOpen={openWindow} actionWord={actionWord} contentNames={contentNames} top={top} />
      <OfflineWindow open={open} onClose={closeWindow} items={items} actionWord={actionWord} contentNames={contentNames} />
      <OfflineReconnectNotice actionWord={actionWord} />
    </>
  );
}

export default OfflineNotice;
