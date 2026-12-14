import { publicFamilies } from './ModelPicker';

export const issued = (choice) => Number.isInteger(choice?.policy_revision);
export const publicChoice = ({ entry, policy_revision, effort }) => ({ entry, policy_revision, effort });
export const sameChoice = (choice, other) => choice?.entry === other?.entry
  && choice?.effort === other?.effort && choice?.policy_revision === other?.policy_revision;

// An equal revision may remove a route or effort, but cannot restore one or change its identity.
function intersect(entries, previous) {
  if (!previous) return entries;
  return entries.flatMap((entry) => {
    const old = previous.find((item) => item.id === entry.id && item.provider === entry.provider
      && item.family === entry.family && item.route_label === entry.route_label);
    if (!old) return [];
    const efforts = entry.efforts.filter((effort) => old.efforts.includes(effort));
    return efforts.length ? [{ ...entry, efforts }] : [];
  });
}

// Per workspace and scope. Retain only the current revision's public choices for visited chats.
export function selectionHistory() {
  let revision = null;
  let opaque = false;
  const snapshots = new Map();
  const invalidated = new Set();
  return {
    get opaque() { return opaque; },
    resetAuthorization() { snapshots.clear(); },
    invalidated: (id) => invalidated.has(String(id)),
    confirm: (id) => invalidated.delete(String(id)),
    invalidate(id, rejected) {
      const key = String(id);
      invalidated.add(key);
      const entries = snapshots.get(key);
      if (entries && rejected?.policy_revision === revision) {
        snapshots.set(key, entries.filter((entry) => entry.id !== rejected.entry));
      }
    },
    accept(id, next) {
      const key = String(id ?? null);
      const incoming = next.policy?.revision;
      if (!next.policy) return opaque || next.entries.some(issued) || revision !== null ? null : next;
      if (Number.isInteger(incoming) && revision !== null && incoming < revision) return null;
      const routed = issued(next.default) || next.entries.some((row) => row?.policy_revision !== undefined || row?.route_label !== undefined);
      if (opaque && next.entries.length && !routed) return null;
      opaque ||= routed;
      if (Number.isInteger(incoming) && revision !== incoming) {
        snapshots.clear();
        revision = incoming;
      }
      let entries = publicFamilies(next.entries);
      if (opaque) {
        entries = intersect(entries.filter((entry) => entry.policy_revision === incoming && issued(entry)), snapshots.get(key));
        if (Number.isInteger(incoming)) snapshots.set(key, entries);
      }
      const choice = next.default;
      return {
        entries, opaque, policy: { revision: incoming },
        default: choice && (opaque ? publicChoice(choice) : { entry: choice.entry, effort: choice.effort }),
      };
    },
  };
}
