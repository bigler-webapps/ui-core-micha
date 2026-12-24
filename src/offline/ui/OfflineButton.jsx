import { forwardRef, useId } from 'react';
import { useTranslation } from 'react-i18next';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';

import { useOnline } from '../network';
import { VISUALLY_HIDDEN_SX } from './offlineFormat';

const DIM_SX = { opacity: 0.45 };

function refuse(event) {
  event.preventDefault();
  event.stopPropagation();
}

const SWALLOWED_KEYS = new Set(['Enter', ' ', 'Spacebar']);
// The tooltip puts its own handlers on the button and calls the caller's for hover, focus and touch; while blocked the
// caller's mouse, pointer and touch handlers must not fire, so they are not handed on.
const POINTER_HANDLER = /^on(Mouse|Pointer|Touch)/;
const CAPTURE_HANDLER = /^on\w+Capture$/;

function withoutPointerHandlers(props) {
  const kept = {};
  for (const [name, value] of Object.entries(props)) {
    if (!POINTER_HANDLER.test(name) && !CAPTURE_HANDLER.test(name) && name !== 'onKeyDown' && name !== 'onKeyUp') kept[name] = value;
  }
  return kept;
}

function guardKey(event, handler) {
  if (SWALLOWED_KEYS.has(event.key)) {
    refuse(event);
    return;
  }
  handler?.(event);
}

/**
 * A button that shows itself as not available without a network, with its reason. It does the following:
 * it greys out, it stays focusable (`aria-disabled`, not `disabled`), it ignores click, Enter and Space, a tooltip shows
 * the reason on hover, focus and touch, and a screen reader reads "not available right now: <reason>" as its
 * description. With a network it is the plain button.
 *
 * @param {object} props All other props go to the button.
 * @param {import('react').ElementType} [props.component=Button] The button component, for example `IconButton`.
 * @param {boolean} [props.needsNetwork=true] Set to false to keep the button usable (a switch the app decides).
 * @param {string} [props.reason] Why it is not available; the app's words. Defaults to "Needs a network".
 */
export const OfflineButton = forwardRef(function OfflineButton(
  { component: Component = Button, needsNetwork = true, reason, onClick, children, sx, 'aria-describedby': describedBy, ...rest },
  ref,
) {
  const { t } = useTranslation();
  const online = useOnline();
  const hiddenId = useId();

  const blocked = needsNetwork && !online;
  const why = reason ?? t('Offline.BUTTON_REASON');
  const buttonProps = blocked
    ? {
      ...withoutPointerHandlers(rest),
      'aria-disabled': 'true',
      'aria-describedby': [describedBy, hiddenId].filter(Boolean).join(' '),
      'data-dim': '',
      onClick: refuse,
      onDoubleClick: refuse,
      onAuxClick: refuse,
      onKeyDown: (event) => guardKey(event, rest.onKeyDown),
      onKeyUp: (event) => guardKey(event, rest.onKeyUp),
      sx: [DIM_SX, ...(Array.isArray(sx) ? sx : [sx])],
    }
    : { ...rest, 'aria-describedby': describedBy, onClick, sx };

  // One tree whether blocked or not, so going offline or online keeps the button mounted and keeps its keyboard focus.
  return (
    <>
      <Tooltip title={blocked ? why : ''} describeChild enterTouchDelay={0} leaveTouchDelay={4000}>
        <Component ref={ref} {...buttonProps}>
          {children}
        </Component>
      </Tooltip>
      {blocked && (
        <Box component="span" id={hiddenId} sx={VISUALLY_HIDDEN_SX}>
          {t('Offline.BUTTON_UNAVAILABLE', { reason: why, interpolation: { escapeValue: false } })}
        </Box>
      )}
    </>
  );
});

export default OfflineButton;
