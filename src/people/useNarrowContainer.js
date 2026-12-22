import { useEffect, useRef, useState } from 'react';

/**
 * True while the element holding `ref` is narrower than `minWidth`, whatever the viewport. An element that is not
 * measured (no ResizeObserver, hidden) counts as wide enough.
 */
export function useNarrowContainer(minWidth) {
  const ref = useRef(null);
  const [narrow, setNarrow] = useState(false);

  // Observing again for another `minWidth` measures again.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !ref.current) return undefined;
    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect?.width;
      if (measured > 0) setNarrow(measured < minWidth);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [minWidth]);

  return [ref, narrow];
}
