import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControl,
  InputLabel, MenuItem, Select, Stack, Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { useTranslation } from 'react-i18next';
import { deleteUser, fetchInviteLink, sendAdminInvite, updateUserRole } from '../auth/authApi';
import {
  hasSignedIn, isOwnUser, resolveCanDelete, resolveCanEdit,
} from '../components/userListRules';
import { resolveErrorText } from '../utils/resolveErrorText';
import { peopleRights, personLabel } from './peopleModel';
import { PeopleSidePanel } from './PeopleSidePanel';
import { roleName } from './roleNames';

export const PEOPLE_DELETE_BUTTON_SX = { ml: -1 };

const DEFAULT_ROLES = ['none', 'student', 'teacher', 'admin'];

const linkNotCopied = () => Object.assign(new Error('Link not copied'), { code: 'PeopleAdmin.LINK_NOT_COPIED' });

// WebKit lets the clipboard be written only while the click is being handled: the request is started here and the
// clipboard gets the promise of its text. A refused request is thrown as it is.
async function copyRequestedText(request) {
  const pending = request();
  if (window.ClipboardItem && navigator.clipboard?.write) {
    try {
      const blob = pending.then((value) => new Blob([value], { type: 'text/plain' }));
      blob.catch(() => {}); // The refusal is reported below; the clipboard may never read this promise.
      await navigator.clipboard.write([new window.ClipboardItem({ 'text/plain': blob })]);
      return;
    } catch {
      // Fall back to writing the text once it is there.
    }
  }
  const text = await pending;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    throw linkNotCopied();
  }
}

/**
 * One person at the side. Role (offered only where the app's conditions allow it) and what the app adds
 * (`extraColumns`, `extraRowActions`), Speichern, deleting after a question; for somebody who never signed in the
 * invitation again and its link. `user` null closes the panel; `onChanged()` follows every saved change or deletion.
 * The calls and conditions are those of the old list: `onChangeRole`, `onDeleteUser`, `canEditUser`, `canDeleteUser`.
 * The link needs the right of `currentUser` to invite; sending again needs that right and `canInvite` (the app's rule
 * that admins may invite). The panel cannot be closed while one of its actions runs.
 * `reloadUsers` of the app's actions and columns is `onReload` if given (read again, the panel stays; may return a
 * promise), else `onChanged`. `roleLabels` (`{ code: name }`) names the app's roles.
 */
export function PersonPanel({
  user,
  onClose,
  onChanged,
  roles = DEFAULT_ROLES,
  currentUser,
  extraContext = null,
  extraColumns = [],
  extraRowActions = [],
  canEditUser,
  canDeleteUser = null,
  onChangeRole = null,
  showDeleteAction = true,
  onDeleteUser = null,
  resendInvite = null,
  canInvite = true,
  onReload,
  roleLabels,
}) {
  const reloadUsers = onReload || onChanged;
  const { t, i18n } = useTranslation();
  // The content stays while the panel slides out.
  const shownUser = useRef(user);
  if (user) shownUser.current = user;
  const person = user || shownUser.current;

  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [asking, setAsking] = useState(false);
  const working = useRef(false);

  // Keyed by the person, not the object: reading the list again must not end a running action.
  useEffect(() => {
    setBusy(null);
    setError('');
    setNotice('');
    setAsking(false);
    working.current = false;
  }, [user?.id]);
  useEffect(() => { setRole(user?.role || 'none'); }, [user?.id, user?.role]);

  const context = useMemo(() => ({ currentUser, extraContext, t, reloadUsers }), [currentUser, extraContext, t, reloadUsers]);
  const lastSignIn = useMemo(() => new Intl.DateTimeFormat(i18n?.language || undefined, { dateStyle: 'medium', timeStyle: 'short' }), [i18n?.language]);

  // One action at a time: a second click while one runs does nothing.
  const run = async (name, work, { done, keepOpen = false } = {}) => {
    if (working.current) return;
    working.current = true;
    setBusy(name);
    setError('');
    setNotice('');
    try {
      await work();
      if (done) setNotice(done);
      if (!keepOpen) onChanged?.();
    } catch (err) {
      setError(resolveErrorText(i18n, err, 'Common.OPERATION_FAILED'));
    } finally {
      working.current = false;
      setBusy(null);
    }
  };

  if (!person) return <PeopleSidePanel open={false} onClose={onClose} title="" />;

  const canEdit = resolveCanEdit({ canEditUser, targetUser: person, currentUser, extraContext });
  const canDelete = showDeleteAction && !isOwnUser(person, currentUser)
    && resolveCanDelete({ canDeleteUser, canEditUser, targetUser: person, currentUser, extraContext });
  const neverSignedIn = !hasSignedIn(person);
  const maySendInvites = peopleRights(currentUser).canSendInvites;
  const close = busy === null ? onClose : undefined;
  const name = personLabel(person);
  const currentRole = person.role || 'none';
  const roleOptions = roles.includes(currentRole) ? roles : [currentRole, ...roles];
  const changed = role !== currentRole;
  const loginDate = Date.parse(person.last_login);

  // With nothing changed there is nothing to send: Speichern just closes.
  const save = () => (changed ? run('save', async () => {
    if (typeof onChangeRole === 'function') {
      await onChangeRole({ userId: person.id, newRole: role, currentUser, extraContext, t, reloadUsers });
    } else {
      await updateUserRole(person.id, role);
    }
  }) : onClose?.());
  const remove = () => {
    setAsking(false);
    return run('delete', async () => {
      if (typeof onDeleteUser === 'function') {
        await onDeleteUser({ userId: person.id, currentUser, extraContext, t, reloadUsers });
      } else {
        await deleteUser(person.id);
      }
    });
  };
  const resend = () => run('resend', async () => {
    await (resendInvite ? resendInvite(person) : sendAdminInvite(person.email));
  }, { done: t('PeopleAdmin.INVITE_RESENT'), keepOpen: true });
  // The link leads into the account: fetched on the click, handed to the clipboard, never kept.
  const copyLink = () => run('link', () => copyRequestedText(() => fetchInviteLink(person.id)), {
    done: t('PeopleAdmin.LINK_COPIED'), keepOpen: true,
  });
  const runAction = (action) => run(`action:${action.key}`, () => action.onClick({
    user: person, canEdit, currentUser, extraContext, t, reloadUsers,
  }), { keepOpen: true });

  const actions = (
    <>
      {canEdit && (
        <Button variant="contained" onClick={save} disabled={busy !== null}>
          {busy === 'save'
            ? <CircularProgress size={22} color="inherit" aria-label={t('PeopleAdmin.SAVING')} />
            : t('Common.SAVE')}
        </Button>
      )}
      <Button onClick={onClose} disabled={busy !== null}>{canEdit ? t('Common.CANCEL') : t('PeopleAdmin.CLOSE')}</Button>
    </>
  );
  const visibleActions = extraRowActions.filter((action) => (typeof action.visible === 'function' ? action.visible(context) : true));
  const visibleColumns = extraColumns.filter((column) => (typeof column.visible === 'function' ? column.visible(context) : true));

  return (
    <PeopleSidePanel
      open={Boolean(user)}
      onClose={close}
      title={name}
      subtitle={person.email && person.email !== name ? person.email : null}
      actions={actions}
    >
      <Stack spacing={2.5}>
        {error && <Alert severity="error">{error}</Alert>}
        {notice && <Alert severity="success" role="status">{notice}</Alert>}

        {neverSignedIn && (
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
            <Typography fontWeight={600}>{t('PeopleAdmin.NEVER_SIGNED_IN')}</Typography>
            {maySendInvites && (
              <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.5 }}>
                {canInvite !== false && (
                  <Button variant="outlined" size="small" onClick={resend} disabled={busy !== null}>{t('PeopleAdmin.RESEND_INVITE')}</Button>
                )}
                <Button variant="outlined" size="small" startIcon={<ContentCopyIcon />} onClick={copyLink} disabled={busy !== null}>
                  {t('PeopleAdmin.COPY_LINK')}
                </Button>
              </Stack>
            )}
          </Box>
        )}

        {canEdit ? (
          <FormControl size="small" fullWidth>
            <InputLabel id="person-role-label">{t('UserList.ROLE')}</InputLabel>
            <Select labelId="person-role-label" label={t('UserList.ROLE')} value={role} onChange={(event) => setRole(event.target.value)}>
              {roleOptions.map((option) => <MenuItem key={option} value={option}>{roleName(option, t, roleLabels)}</MenuItem>)}
            </Select>
          </FormControl>
        ) : (
          <Box>
            <Typography variant="caption" color="text.secondary">{t('UserList.ROLE')}</Typography>
            <Typography>{roleName(person.role, t, roleLabels)}</Typography>
          </Box>
        )}

        {!neverSignedIn && Number.isFinite(loginDate) && (
          <Box>
            <Typography variant="caption" color="text.secondary">{t('PeopleAdmin.COL_LAST_SIGN_IN')}</Typography>
            <Typography>{lastSignIn.format(new Date(person.last_login))}</Typography>
          </Box>
        )}

        {visibleColumns.map((column) => (
          <Box key={column.key} sx={{ overflowWrap: 'anywhere' }}>
            <Typography variant="caption" color="text.secondary">
              {typeof column.label === 'function' ? column.label(context) : column.label}
            </Typography>
            <Box>{column.renderCell({ user: person, canEdit, currentUser, extraContext, t, reloadUsers })}</Box>
          </Box>
        ))}

        {visibleActions.length > 0 && (
          <Stack direction="row" flexWrap="wrap" gap={1}>
            {visibleActions.map((action) => {
              const disabled = typeof action.disabled === 'function'
                ? action.disabled({ user: person, canEdit, currentUser, extraContext, t }) : false;
              return (
                <Button key={action.key} variant="outlined" size="small" disabled={busy !== null || disabled} onClick={() => runAction(action)}>
                  {typeof action.label === 'function' ? action.label({ user: person, t, currentUser, canEdit }) : action.label}
                </Button>
              );
            })}
          </Stack>
        )}

        {canDelete && (
          <Box>
            <Button color="error" disabled={busy !== null} onClick={() => setAsking(true)} sx={PEOPLE_DELETE_BUTTON_SX}>
              {t('PeopleAdmin.DELETE_PERSON')}
            </Button>
          </Box>
        )}
      </Stack>

      <Dialog open={asking} onClose={() => setAsking(false)}>
        <DialogTitle>{t('PeopleAdmin.DELETE_PERSON')}</DialogTitle>
        <DialogContent>
          <DialogContentText>{t('PeopleAdmin.DELETE_CONFIRM', { name })}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAsking(false)}>{t('Common.CANCEL')}</Button>
          <Button color="error" variant="contained" onClick={remove}>{t('Common.DELETE')}</Button>
        </DialogActions>
      </Dialog>
    </PeopleSidePanel>
  );
}
