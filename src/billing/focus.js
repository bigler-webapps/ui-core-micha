/**
 * Focuses `target` after an action removed its control. Focus that the user has moved elsewhere in the meantime
 * stays there; `origin` is the control (or form) that is about to leave.
 */
export function focusIfLost(target, origin = null) {
  const active = document.activeElement;
  if (!active || active === document.body || origin?.contains(active)) target?.focus();
}
