import { useCallback, useContext, useEffect } from 'react';
import { AuthContext } from '../../auth/AuthContext';
import { DEFAULT_API_BASE, postVisit } from './activityApi';

// Fallback when window.sessionStorage is not usable (blocked storage, private modes).
const memoryMarks = new Set();

function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function isMissing(value) {
  return value === undefined || value === null || value === '';
}

// True exactly once per mark: the mark is written before anything is sent, synchronously.
function claim(mark) {
  try {
    const storage = window.sessionStorage;
    if (storage.getItem(mark)) return false;
    storage.setItem(mark, '1');
    return true;
  } catch {
    if (memoryMarks.has(mark)) return false;
    memoryMarks.add(mark);
    return true;
  }
}

/**
 * Reports that the signed-in person was shown an area of an object, so the server can count people per app and area.
 * Sends at most one call per person, scope, area and local calendar day in this browser window; a failed call is
 * swallowed and is not repeated. Does nothing without a signed-in person or with an incomplete scope. When the page
 * becomes visible again the shown area is checked for the new day. Requires django-core-micha >= 5.6.0.
 *
 * @param {object} options
 * @param {string} options.appKey The app's key on the server.
 * @param {string} options.contentType `app_label.model` of the object.
 * @param {string|number} options.objectId The object that is shown.
 * @param {string} options.area The area of the app that is shown; switching it reports the new one.
 * @param {string} [options.apiBase='/api/activity/']
 */
export function useActivityVisit({ appKey, contentType, objectId, area, apiBase = DEFAULT_API_BASE }) {
  const userId = useContext(AuthContext)?.user?.id;

  const report = useCallback(() => {
    if (isMissing(userId) || isMissing(appKey) || isMissing(contentType) || isMissing(objectId) || isMissing(area)) return;
    const object = String(objectId);
    const mark = JSON.stringify(['activity-visit', userId, appKey, contentType, object, area, localDay()]);
    if (!claim(mark)) return;
    postVisit(apiBase, { app_key: appKey, content_type: contentType, object_id: object, area }).catch(() => {});
  }, [userId, appKey, contentType, objectId, area, apiBase]);

  useEffect(() => {
    report();
  }, [report]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') report();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [report]);
}
