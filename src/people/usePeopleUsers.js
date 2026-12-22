import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchUsersList } from '../auth/authApi';
import { resolveErrorText } from '../utils/resolveErrorText';

/**
 * The whole list of people at once, as the old list reads it. A newer read wins over an older one.
 * `reload()` and a changed `refreshTrigger` read again without showing the loading state once a list is there, so
 * an open list stays in place; the first read and `retry()` show it.
 */
export function usePeopleUsers(refreshTrigger = 0) {
  const { i18n } = useTranslation();
  const [state, setState] = useState({ status: 'loading', users: [], error: null });
  const latest = useRef(0);
  const hasList = useRef(false);
  const i18nRef = useRef(i18n);
  i18nRef.current = i18n;

  const load = useCallback(async (quiet) => {
    const ticket = latest.current + 1;
    latest.current = ticket;
    if (!quiet) setState((previous) => ({ ...previous, status: 'loading', error: null }));
    try {
      const data = await fetchUsersList();
      if (ticket !== latest.current) return;
      const list = Array.isArray(data) ? [...data] : (Array.isArray(data?.results) ? [...data.results] : []);
      list.sort((a, b) => Number(a?.id ?? 0) - Number(b?.id ?? 0));
      hasList.current = true;
      setState({ status: 'ready', users: list, error: null });
    } catch (err) {
      if (ticket !== latest.current) return;
      setState((previous) => ({
        status: 'error',
        users: previous.users,
        error: resolveErrorText(i18nRef.current, err, 'Auth.USER_LIST_FAILED'),
      }));
    }
  }, []);

  useEffect(() => {
    load(hasList.current);
    return () => { latest.current += 1; };
  }, [load, refreshTrigger]);

  const reload = useCallback(() => load(true), [load]);
  return { ...state, reload, retry: () => load(false) };
}
