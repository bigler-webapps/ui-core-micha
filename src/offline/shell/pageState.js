// What the page knows about itself: the build it was made from and whether the worker answered
// with the saved copy. Both are read from the page's own markup; nothing is stored.

export const MANIFEST_ELEMENT_ID = 'ucm-offline-manifest';
export const SAVED_COPY_META_NAME = 'ucm-offline-saved';
export const WORKER_MESSAGE_SOURCE = 'ucm-offline';

/**
 * The build named in the page's offline manifest block, or null when the page has none
 * (the app did not use the build helper).
 */
export function readPageBuild(doc = typeof document === 'undefined' ? null : document) {
  const element = doc && doc.getElementById(MANIFEST_ELEMENT_ID);
  if (!element) return null;
  try {
    const data = JSON.parse(element.textContent || '');
    return data && typeof data.build === 'string' ? data.build : null;
  } catch {
    return null;
  }
}

/** Whether the worker answered this page with its saved copy (it adds a marker to the page). */
export function isServedFromSavedCopy(doc = typeof document === 'undefined' ? null : document) {
  return Boolean(doc && doc.querySelector(`meta[name="${SAVED_COPY_META_NAME}"]`));
}
