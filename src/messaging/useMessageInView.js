import { useEffect, useState } from 'react';

/**
 * Whether the message with `messageId` is in view inside the scroll container `scrollRef`.
 * A message that is not loaded (not in the DOM) is out of view. Without
 * IntersectionObserver a loaded message counts as in view. `version` (any value that
 * changes when the rows change) makes the hook look again for the element.
 */
export function useMessageInView({ scrollRef, messageId, version }) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const root = scrollRef.current;
    if (messageId == null || !root) { setInView(false); return undefined; }
    const element = [...root.querySelectorAll('[data-message-id]')].find((candidate) => String(candidate.dataset.messageId) === String(messageId));
    if (!element) { setInView(false); return undefined; }
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) setInView(entry.isIntersecting);
    }, { root });
    observer.observe(element);
    return () => observer.disconnect();
  }, [scrollRef, messageId, version]);
  return inView;
}
