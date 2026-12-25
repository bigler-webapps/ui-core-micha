import apiClient from '../auth/apiClient';
import { chatApiUrls } from './wire';

const audioExtension = (type = '') => (/mp4|aac/i.test(type) ? 'mp4' : /ogg/i.test(type) ? 'ogg' : /matroska/i.test(type) ? 'mkv' : 'webm');

export function createChatApi(overrides = {}, { apiBase = '/api/assistant/' } = {}) {
  const urls = chatApiUrls(apiBase);
  const data = (request) => request.then((response) => response.data);
  const defaults = {
    getCatalogue: ({ chat } = {}) => data(chat !== undefined ? apiClient.get(urls.catalogue, { params: { chat } }) : apiClient.get(urls.catalogue)),
    listChats: ({ archived = false, cursor, scope } = {}) => data(apiClient.get(urls.chats, { params: { archived, ...(cursor ? { cursor } : {}), ...(scope !== undefined ? { scope } : {}) } })),
    createChat: (payload = {}) => data(apiClient.post(urls.chats, payload)),
    updateChat: (id, patch) => data(apiClient.patch(urls.chat(id), patch)),
    deleteChat: (id) => data(apiClient.delete(urls.chat(id))),
    getGroupGrants: (id, { language } = {}) => data(language ? apiClient.get(urls.groupGrants(id), { headers: { 'Accept-Language': language } }) : apiClient.get(urls.groupGrants(id))),
    saveGroupGrants: (id, payload, { language } = {}) => data(language ? apiClient.put(urls.groupGrants(id), payload, { headers: { 'Accept-Language': language } }) : apiClient.put(urls.groupGrants(id), payload)),
    listTurns: (id, { cursor } = {}) => data(apiClient.get(urls.turns(id), { params: cursor ? { cursor } : {} })),
    // Sends one recording as the single multipart field `audio`; resolves with the recognised text.
    transcribeDictation: async (id, blob, { signal } = {}) => {
      const body = new FormData();
      body.append('audio', blob, `dictation.${audioExtension(blob?.type)}`);
      const answer = await apiClient.post(urls.dictation(id), body, signal ? { signal } : undefined);
      return answer.data?.text;
    },
    getStatus: ({ scope } = {}) => data(scope !== undefined ? apiClient.get(urls.status, { params: { scope } }) : apiClient.get(urls.status)),
    getLimit: () => data(apiClient.get(urls.limit)),
  };
  return { ...defaults, ...overrides };
}
export const defaultChatApi = createChatApi();
