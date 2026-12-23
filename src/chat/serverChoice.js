import { issued } from './managedSelection';

// dcm 5 names a choice `{ model, effort }` (on the chat, as the catalogue default and in a PATCH), where `model` is
// the id of a catalogue entry. The chat window works with `{ entry, effort }`; these functions translate between the
// two. Revisioned choices (`policy_revision`) keep their own form.

const choiceOf = (value) => (value?.model ? { entry: value.model, effort: value.effort } : null);

export const chatFromServer = (chat) => (!chat || !Object.hasOwn(chat, 'model') || issued(chat.selection)
  ? chat
  : { ...chat, selection: choiceOf(chat) });

export const chatPageFromServer = (page) => (Array.isArray(page?.results)
  ? { ...page, results: page.results.map(chatFromServer) }
  : page);

const catalogueFromServer = (catalogue) => (catalogue?.default && Object.hasOwn(catalogue.default, 'model')
  && !issued(catalogue.default)
  ? { ...catalogue, default: choiceOf(catalogue.default) }
  : catalogue);

const patchToServer = (patch) => {
  if (!patch.selection || issued(patch.selection)) return patch;
  const { selection, ...rest } = patch;
  return { ...rest, model: selection.entry, effort: selection.effort };
};

/** The chat API as the chat window uses it: choices are translated on the way in and out. */
export const withServerChoice = (api) => ({
  ...api,
  getCatalogue: async (...args) => catalogueFromServer(await api.getCatalogue(...args)),
  listChats: async (...args) => chatPageFromServer(await api.listChats(...args)),
  createChat: async (...args) => chatFromServer(await api.createChat(...args)),
  updateChat: async (id, patch) => chatFromServer(await api.updateChat(id, patchToServer(patch))),
});
