import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, FormControl, IconButton, InputLabel, MenuItem, Select, Stack, TableSortLabel,
  TextField, Typography, useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { useTranslation } from 'react-i18next';
import { defaultBillingApi } from '../billing/api';
import { useUserGroups } from '../billing/useUserGroups';
import { UserGroupSelect } from '../components/UserGroupSelect';
import {
  extraColumnSearchValue, resolveCanEdit, userDeleteName,
} from '../components/userListRules';
import { filterPeople, pageOf, PAGE_SIZES, SORT_FIELDS, sortPeople } from './peopleModel';
import { PeopleRow, peopleGridTemplate } from './PeopleRow';
import { usePeopleUsers } from './usePeopleUsers';

export const PEOPLE_SEARCH_SX = { flex: '1 1 200px', minWidth: 0 };
export const PEOPLE_LIST_ERROR_SX = { mb: 2 };

const NO_COLUMNS = [];
const SORT_LABEL_KEYS = { name: 'PeopleAdmin.COL_NAME', role: 'PeopleAdmin.COL_ROLE', last_login: 'PeopleAdmin.COL_LAST_SIGN_IN' };
// The newest sign-in first is the natural first look; names and roles run from A.
const firstDirection = (field) => (field === 'last_login' ? 'desc' : 'asc');

/**
 * The people of an app as one list: search, "never signed in", sorting, paging, one row per person. A click opens
 * the person through `onOpenPerson(user)`; `onInvite` adds the button Einladen. Reads the whole list itself.
 *
 * Own columns come as `extraColumns` (`{ key, label, renderCell({ user, canEdit, ... }), visible?, getSearchValue? }`),
 * the group column is shown to superusers as in the old list. `onLoaded(users)` reports every read.
 */
export function PeopleList(props) {
  // Another account starts from nothing: no rows, search or page of the previous one.
  return <PeopleListContent key={props.currentUser?.id} {...props} />;
}

function PeopleListContent({
  currentUser,
  extraColumns = NO_COLUMNS,
  extraContext = null,
  refreshTrigger = 0,
  canEditUser,
  groupColumn = true,
  groupApi = defaultBillingApi,
  onOpenPerson,
  onInvite,
  onLoaded,
  selectedId = null,
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('md'));
  const { status, users, error, reload, retry } = usePeopleUsers(refreshTrigger);
  const groups = useUserGroups(groupApi, { enabled: groupColumn && Boolean(currentUser?.is_superuser) });
  const hasGroup = groups.state === 'ready';

  const [query, setQuery] = useState('');
  const [neverSignedIn, setNeverSignedIn] = useState(false);
  const [sort, setSort] = useState({ field: 'name', dir: 'asc' });
  const [size, setSize] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(0);

  useEffect(() => { if (status === 'ready') onLoaded?.(users); }, [status, users]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(0); }, [query, neverSignedIn, sort, size]);

  const listContext = useMemo(
    () => ({ currentUser, extraContext, t, reloadUsers: reload }),
    [currentUser, extraContext, t, reload],
  );
  const columns = useMemo(
    () => extraColumns.filter((column) => (typeof column.visible === 'function' ? column.visible(listContext) : true)),
    [extraColumns, listContext],
  );
  const formatDate = useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n?.language || undefined, { dateStyle: 'medium' });
    return (value) => format.format(new Date(value));
  }, [i18n?.language]);

  const extraSearch = (user) => columns.map((column) => extraColumnSearchValue(column, { user, currentUser, extraContext, t }));
  const shown = useMemo(
    () => sortPeople(filterPeople(users, { query, neverSignedIn, extraSearch }), sort.field, sort.dir),
    [users, query, neverSignedIn, sort, columns], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const view = pageOf(shown, page, size);

  const chooseSort = (field) => setSort((previous) => (previous.field === field
    ? { field, dir: previous.dir === 'asc' ? 'desc' : 'asc' }
    : { field, dir: firstDirection(field) }));

  const template = peopleGridTemplate(columns.length, hasGroup);
  const sortLabel = (field) => t(SORT_LABEL_KEYS[field]);
  // The sorted column says its direction, the others offer to sort by them.
  const sortButtonName = (field) => {
    const label = sortLabel(field);
    if (sort.field !== field) return t('PeopleAdmin.SORT_BY', { label });
    return t(sort.dir === 'asc' ? 'UserList.SORT_ASCENDING' : 'UserList.SORT_DESCENDING', { label });
  };
  const filtered = Boolean(query.trim()) || neverSignedIn;

  // On a phone the button stands beside the search, on a wide screen at the end of the line.
  const inviteButton = onInvite && (
    <Button variant="contained" startIcon={<PersonAddAltOutlinedIcon />} onClick={onInvite}>
      {t('PeopleAdmin.INVITE_BUTTON')}
    </Button>
  );

  const renderExtraCells = (user) => columns.map((column) => (
    <Box key={column.key} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      {column.renderCell({
        user,
        canEdit: resolveCanEdit({ canEditUser, targetUser: user, currentUser, extraContext }),
        currentUser,
        extraContext,
        t,
        reloadUsers: reload,
      })}
    </Box>
  ));
  const renderGroup = (user) => (hasGroup ? (
    <Box>
      <UserGroupSelect
        userId={user.id}
        group={groups.groups[String(user.id)]}
        onChange={groups.setGroup}
        saving={Boolean(groups.saving[String(user.id)])}
        error={groups.errors[String(user.id)] ?? null}
        name={userDeleteName(user)}
      />
    </Box>
  ) : null);

  return (
    <Box>
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1} sx={{ my: 2 }}>
        <TextField
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          label={t('PeopleAdmin.SEARCH_LABEL')}
          placeholder={t('PeopleAdmin.SEARCH_PLACEHOLDER')}
          slotProps={{ input: { startAdornment: <SearchIcon fontSize="small" color="action" sx={{ mr: 1 }} /> } }}
          sx={PEOPLE_SEARCH_SX}
        />
        {compact && inviteButton}
        <FormControl size="small" sx={{ flex: compact ? '1 1 40%' : '0 0 200px' }}>
          <InputLabel id="people-filter-label">{t('PeopleAdmin.FILTER_LABEL')}</InputLabel>
          <Select
            labelId="people-filter-label"
            label={t('PeopleAdmin.FILTER_LABEL')}
            value={neverSignedIn ? 'new' : 'all'}
            onChange={(event) => setNeverSignedIn(event.target.value === 'new')}
          >
            <MenuItem value="all">{t('PeopleAdmin.FILTER_ALL')}</MenuItem>
            <MenuItem value="new">{t('PeopleAdmin.FILTER_NEVER_SIGNED_IN')}</MenuItem>
          </Select>
        </FormControl>
        {compact && (
          <FormControl size="small" sx={{ flex: '1 1 40%' }}>
            <InputLabel id="people-sort-label">{t('PeopleAdmin.SORT_LABEL')}</InputLabel>
            <Select
              labelId="people-sort-label"
              label={t('PeopleAdmin.SORT_LABEL')}
              value={sort.field}
              onChange={(event) => setSort({ field: event.target.value, dir: firstDirection(event.target.value) })}
            >
              {SORT_FIELDS.map((field) => <MenuItem key={field} value={field}>{sortLabel(field)}</MenuItem>)}
            </Select>
          </FormControl>
        )}
        {!compact && inviteButton}
      </Stack>

      {status === 'error' && (
        <Alert severity="error" sx={PEOPLE_LIST_ERROR_SX} action={<Button color="inherit" onClick={retry}>{t('PeopleAdmin.RETRY')}</Button>}>
          {error}
        </Alert>
      )}
      {status === 'loading' && users.length === 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
          <CircularProgress aria-label={t('PeopleAdmin.LOADING')} />
        </Box>
      )}

      {(status === 'ready' || users.length > 0) && (
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
          {!compact && view.rows.length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: template, columnGap: 1.5, px: 2, py: 1, bgcolor: 'action.hover' }}>
              {SORT_FIELDS.map((field) => (
                <Box key={field}>
                  <TableSortLabel
                    active={sort.field === field}
                    direction={sort.field === field ? sort.dir : 'asc'}
                    aria-label={sortButtonName(field)}
                    aria-pressed={sort.field === field}
                    onClick={() => chooseSort(field)}
                    sx={{ fontWeight: 600 }}
                  >
                    {sortLabel(field)}
                  </TableSortLabel>
                </Box>
              ))}
              {columns.map((column) => (
                <Typography key={column.key} fontWeight={600}>
                  {typeof column.label === 'function' ? column.label(listContext) : column.label}
                </Typography>
              ))}
              {hasGroup && <Typography fontWeight={600}>{t('Billing.GROUP_COLUMN')}</Typography>}
              <span />
            </Box>
          )}
          {view.rows.length === 0 ? (
            <Typography color="text.secondary" sx={{ p: 2 }}>
              {filtered ? t('PeopleAdmin.NONE_FOUND') : t('PeopleAdmin.NO_PEOPLE')}
            </Typography>
          ) : (
            <Box role="list">
              {view.rows.map((user) => (
                <PeopleRow
                  key={user.id}
                  user={user}
                  compact={compact}
                  template={template}
                  selected={selectedId != null && String(selectedId) === String(user.id)}
                  onOpen={(person) => onOpenPerson?.(person)}
                  formatDate={formatDate}
                  extraCells={compact ? [] : renderExtraCells(user)}
                  groupCell={renderGroup(user)}
                />
              ))}
            </Box>
          )}
        </Box>
      )}

      {status !== 'loading' && view.total > PAGE_SIZES[0] && (
        <Stack direction="row" alignItems="center" justifyContent="flex-end" flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
          {!compact && (
            <>
              <Typography variant="body2" color="text.secondary">{t('PeopleAdmin.PER_PAGE')}</Typography>
              <Select
                size="small"
                value={size}
                onChange={(event) => setSize(Number(event.target.value))}
                inputProps={{ 'aria-label': t('PeopleAdmin.PER_PAGE_LABEL') }}
              >
                {PAGE_SIZES.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </Select>
            </>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {t('PeopleAdmin.RANGE', { from: view.from, to: view.to, total: view.total })}
          </Typography>
          <IconButton aria-label={t('PeopleAdmin.PREVIOUS_PAGE')} disabled={view.page === 0} onClick={() => setPage(view.page - 1)}>
            <ChevronLeftIcon />
          </IconButton>
          <IconButton aria-label={t('PeopleAdmin.NEXT_PAGE')} disabled={view.page >= view.lastPage} onClick={() => setPage(view.page + 1)}>
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      )}
    </Box>
  );
}
