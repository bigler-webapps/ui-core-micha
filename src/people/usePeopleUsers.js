import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchUsersList } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';

/**
 * The whole list of people at once, as the old list reads it, or what `loadUsers()` returns. A newer read wins over
 * an older one. `reload()` and a changed `refreshTrigger` read again without showing the loading state once a list is
 * there, so an open list stays in place; the first read and `retry()` show it. `reload()` resolves with the new list
 * (undefined when reading failed). The loader is not watched: another selection needs another instance.
 */
export function usePeopleUsers(refreshTrigger = 0, loadUsers = undefined) {
  const { i18n } = useTranslation();
  const [state, setState] = useState({ status: 'loading', users: [], error: null });
  const latest = useRef(0);
  const newest = useRef(null);
  const hasList = useRef(false);
  const i18nRef = useRef(i18n);
  i18nRef.current = i18n;
  const loaderRef = useRef(loadUsers);
  loaderRef.current = loadUsers;

  const load = useCallback((quiet) => {
    const ticket = latest.current + 1;
    latest.current = ticket;
    if (!quiet) setState((previous) => ({ ...previous, status: 'loading', error: null }));
    const request = new Promise((resolve) => { resolve((loaderRef.current || fetchUsersList)()); });
    const read = (async () => {
      // Whoever awaits an outdated read gets the answer of the newer one.
      const outdated = () => (newest.current === read ? undefined : newest.current);
      try {
        const data = await request;
        if (ticket !== latest.current) return outdated();
        const list = Array.isArray(data) ? [...data] : (Array.isArray(data?.results) ? [...data.results] : []);
        list.sort((a, b) => Number(a?.id ?? 0) - Number(b?.id ?? 0));
        hasList.current = true;
        setState({ status: 'ready', users: list, error: null });
        return list;
      } catch (err) {
        if (ticket !== latest.current) return outdated();
        setState((previous) => ({
          status: 'error',
          users: previous.users,
          error: resolveErrorText(i18nRef.current, err, 'Auth.USER_LIST_FAILED'),
        }));
        return undefined;
      }
    })();
    newest.current = read;
    return read;
  }, []);

  useEffect(() => {
    load(hasList.current);
    return () => { latest.current += 1; };
  }, [load, refreshTrigger]);

  const reload = useCallback(() => load(true), [load]);
  return { ...state, reload, retry: () => load(false) };
}
