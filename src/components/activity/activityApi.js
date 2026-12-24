import apiClient, { ensureCsrfToken } from '../../auth/apiClient';

export const DEFAULT_API_BASE = '/api/activity/';

async function read(apiBase, path, params) {
  const response = await apiClient.get(`${apiBase}visits/${path}/`, { params });
  return response.data;
}

/** Numbers of one scope for a span of 7 or 30 days (the server also sends the months of the year). */
export function fetchNumbers(apiBase, { appKey, contentType, objectId }, days) {
  return read(apiBase, 'numbers', { app_key: appKey, content_type: contentType, object_id: objectId, days });
}

/** Areas of one scope, most used first. */
export function fetchAreas(apiBase, { appKey, contentType, objectId }, days) {
  return read(apiBase, 'areas', { app_key: appKey, content_type: contentType, object_id: objectId, days });
}

/** One entry per object of a content type that the reader may see. */
export function fetchCompare(apiBase, { appKey, contentType }) {
  return read(apiBase, 'compare', { app_key: appKey, content_type: contentType });
}

/** The numbers and areas of one object. */
export function fetchObject(apiBase, { appKey, contentType, objectId }) {
  return read(apiBase, 'object', { app_key: appKey, content_type: contentType, object_id: objectId });
}

/** Reports that an area was shown. Never redirects to the sign-in page. */
export async function postVisit(apiBase, body) {
  await ensureCsrfToken();
  await apiClient.post(`${apiBase}visits/`, body, { skipAuthRedirect: true });
}
