import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const END_THRESHOLD = 48;
const EDGE_THRESHOLD = 300;

function cssEscape(value) {
  return globalThis.CSS?.escape ? globalThis.CSS.escape(String(value)) : String(value).replace(/["\\]/g, '\\$&');
}

/**
 * Keeps what a person reads where it is. It does not rely on the browser's scroll
 * anchoring (Safari has none): the first visible message and its distance from the
 * top are remembered on every scroll, and after every change of the items, of the
 * content size (pictures that load late) or of the container size (keyboard of a
 * phone) the position is put back. Whoever is at the end stays at the end.
 *
 * `resetKey` (the chat id) forgets the remembered position when it changes.
 * `focus` is a one-off request `{seq, kind: 'end' | 'new' | 'message', target}` that
 * places the timeline (open at the first new message, jump to a message).
 */
export function useTimelineScroll({ items, ready, hasNewer, focus, resetKey, onNearTop, onNearBottom, onReachEnd, onFocused }) {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const atEndRef = useRef(true);
  const anchorRef = useRef(null);
  const resetKeyRef = useRef(resetKey);
  const handledFocusRef = useRef(0);
  const hasNewerRef = useRef(hasNewer);
  const callbacksRef = useRef({});
  hasNewerRef.current = hasNewer;
  callbacksRef.current = { onNearTop, onNearBottom, onReachEnd, onFocused };

  const distanceToEnd = () => {
    const element = scrollRef.current;
    return element ? element.scrollHeight - element.scrollTop - element.clientHeight : 0;
  };
  const computeAtEnd = () => !hasNewerRef.current && distanceToEnd() < END_THRESHOLD;

  const capture = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top;
    const nodes = element.querySelectorAll('[data-message-id]');
    for (let index = 0; index < nodes.length; index += 1) {
      const rect = nodes[index].getBoundingClientRect();
      if (rect.bottom > top + 1) { anchorRef.current = { id: nodes[index].getAttribute('data-message-id'), offset: rect.top - top }; return; }
    }
    anchorRef.current = null;
  }, []);

  const restore = useCallback(() => {
    const element = scrollRef.current;
    const anchor = anchorRef.current;
    if (!element || !anchor) return;
    const node = element.querySelector(`[data-message-id="${cssEscape(anchor.id)}"]`);
    if (!node) return;
    const delta = (node.getBoundingClientRect().top - element.getBoundingClientRect().top) - anchor.offset;
    if (Math.abs(delta) > 0.5) element.scrollTop += delta;
  }, []);

  const scrollToEnd = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    atEndRef.current = !hasNewerRef.current;
    anchorRef.current = null;
    capture();
  }, [capture]);

  const placeFocus = useCallback((request) => {
    const element = scrollRef.current;
    if (!element) return;
    if (request.kind === 'end') { scrollToEnd(); return; }
    const marker = request.kind === 'new' ? element.querySelector('[data-new-marker]') : null;
    const node = marker || (request.target != null ? element.querySelector(`[data-message-id="${cssEscape(request.target)}"]`) : null);
    if (!node) { if (request.kind === 'new') scrollToEnd(); return; }
    const elementTop = element.getBoundingClientRect().top;
    const rect = node.getBoundingClientRect();
    if (request.kind === 'new') element.scrollTop += rect.top - elementTop - 8;
    else element.scrollTop += rect.top - elementTop - Math.max(0, (element.clientHeight - rect.height) / 2);
    atEndRef.current = computeAtEnd();
    capture();
  // computeAtEnd only reads refs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capture, scrollToEnd]);

  // Another chat starts at the end: the position of the previous one is not carried over
  // (a server without windows sends no focus request that would place it).
  useLayoutEffect(() => {
    if (resetKeyRef.current === resetKey) return;
    resetKeyRef.current = resetKey;
    atEndRef.current = true;
    anchorRef.current = null;
  }, [resetKey]);

  useLayoutEffect(() => {
    if (!ready) return;
    if (focus &&focus.seq !== handledFocusRef.current) {
      handledFocusRef.current = focus.seq;
      placeFocus(focus);
      callbacksRef.current.onFocused?.(focus);
      return;
    }
    if (atEndRef.current && !hasNewerRef.current) scrollToEnd();
    else { restore(); capture(); }
  }, [items, ready, focus, placeFocus, restore, capture, scrollToEnd]);

  useEffect(() => {
    const content = contentRef.current;
    const container = scrollRef.current;
    if (!ready || !container) return undefined;
    const onResize = () => {
      if (atEndRef.current && !hasNewerRef.current) scrollToEnd();
      else restore();
    };
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onResize);
      observer.observe(container);
      if (content) observer.observe(content);
    }
    const viewport = globalThis.visualViewport;
    viewport?.addEventListener?.('resize', onResize);
    return () => { observer?.disconnect(); viewport?.removeEventListener?.('resize', onResize); };
  }, [ready, restore, scrollToEnd]);

  const onScroll = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const wasAtEnd = atEndRef.current;
    atEndRef.current = computeAtEnd();
    capture();
    if (atEndRef.current && !wasAtEnd) callbacksRef.current.onReachEnd?.();
    if (element.scrollTop < EDGE_THRESHOLD) callbacksRef.current.onNearTop?.();
    if (distanceToEnd() < EDGE_THRESHOLD) callbacksRef.current.onNearBottom?.();
  // computeAtEnd and distanceToEnd only read refs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capture]);

  return { scrollRef, contentRef, onScroll, scrollToEnd, isAtEnd: () => atEndRef.current };
}
