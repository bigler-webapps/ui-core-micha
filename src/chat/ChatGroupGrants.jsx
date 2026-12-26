import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { GrantsBody, normalizeEffects } from '../externalAi/ConsentControls';

const scopeSelections = (scopes = []) => Object.fromEntries(scopes.map((scope) => [scope.id, scope.selection === 'all' ? 'all' : Array.isArray(scope.selection) ? scope.selection : []]));
const shownGroups = (result) => (result?.groups || []).filter((group) => !group.kind || group.kind === 'read');
const enabledIds = (result) => shownGroups(result).filter((group) => group.enabled).map((group) => group.id);

// The button in the composer: the host's text (a short summary of what is released), else "Settings". It is cut first when the row is tight.
export const CHAT_GRANTS_TRIGGER_SX = { minWidth: 0, maxWidth: '100%', px: 0.5, justifyContent: 'flex-start', textAlign: 'left', color: 'text.secondary', fontSize: 13, fontWeight: 400, '& .MuiButton-startIcon': { mr: 0.75, ml: 0, '& svg': { fontSize: 18 } }, '&:not(:disabled):hover': { color: 'primary.main', bgcolor: 'transparent' } };
export const CHAT_GRANTS_ALERT_SX = { mb: 2 };
const TRIGGER_TEXT_SX = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };
const TITLE_SX = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pl: 2, pr: 1, py: 0, minHeight: 60, fontSize: 18, fontWeight: 600 };
// Only the title text is the heading; the close button sits beside it.
const TITLE_TEXT_SX = { p: 0, m: 0, flex: 1, minWidth: 0, fontSize: 'inherit', fontWeight: 'inherit', lineHeight: 'inherit' };
const EXTRA_SX ={ mt: 1 };

/**
 * The settings of one chat: the button that opens them and their window. `settingsLabel` is the host's text for the button
 * (else "Settings"); `renderExtra({ close })` is an opt-in slot for a link at the end of the window; `onSupportChange(boolean)` tells
 * the caller whether the chat offers settings at all (the button shows nothing until it does).
 */
export default function ChatGroupGrants({ chatId, api, settingsLabel, renderExtra, onSupportChange }) {
  const { t, i18n } = useTranslation();
  const language = i18n?.language;
  const [support, setSupport] = useState('loading');
  const [open, setOpen] = useState(false);
  const [projection, setProjection] = useState(null);
  const [draft, setDraft] = useState([]);
  const [effects, setEffects] = useState(['read']);
  const [objects, setObjects] = useState({});
  const [state, setState] = useState('idle');
  const generation = useRef(0);
  const pendingSave = useRef(null);
  const lastContext = useRef({ chatId, language });
  const supportCallback = useRef(onSupportChange);
  supportCallback.current = onSupportChange;
  useEffect(() => { supportCallback.current?.(support === 'supported'); }, [support]);
  useEffect(() => () => supportCallback.current?.(false), []);

  const adopt = (result) => {
    setProjection(result);
    setDraft(enabledIds(result));
    setEffects(normalizeEffects(result.effects));
    setObjects(scopeSelections(result.object_scopes));
  };

  useEffect(() => {
    const previous = lastContext.current;
    lastContext.current = { chatId, language };
    const chatChanged = previous.chatId !== chatId;
    let active = true;
    generation.current += 1;
    if (chatChanged) {
      setOpen(false);
      setProjection(null);
      setSupport('loading');
    }
    if (open && !chatChanged) {
      load(true);
    } else {
      api.getGroupGrants(chatId, ...(language ? [{ language }] : [])).then((result) => {
        if (active) { setSupport(result?.supported ? 'supported' : 'unsupported'); if (result?.supported) adopt(result); }
      }).catch((error) => {
        if (active) setSupport(error?.response?.status === 404 ? 'unsupported' : 'error');
      });
    }
    return () => { active = false; generation.current += 1; };
  }, [api, chatId, language]);

  const load = async (preserveDraft = false) => {
    const current = ++generation.current;
    const saving = pendingSave.current;
    setState('loading');
    try {
      let saveSucceeded = false;
      if (saving) {
        try { await saving; saveSucceeded = true; } catch { /* Keep the draft for retry. */ }
      }
      if (current !== generation.current) return;
      const result = await api.getGroupGrants(chatId, ...(language ? [{ language }] : []));
      if (current !== generation.current) return;
      if (!result?.supported) { setSupport('unsupported'); setOpen(false); return; }
      setSupport('supported');
      const sameRevision = projection && projection.grant_revision === result.grant_revision && projection.catalogue_revision === result.catalogue_revision;
      if (!preserveDraft || saveSucceeded || !projection) adopt(result); else setProjection(result);
      setState(preserveDraft && !saveSucceeded && projection && !sameRevision ? 'stale' : 'idle');
    } catch {
      if (current === generation.current) setState('loadError');
    }
  };
  const close = () => { generation.current += 1; setOpen(false); setState('idle'); };
  const offersProposals = !!projection?.offers_proposals;
  const sentEffects = offersProposals ? normalizeEffects(effects) : normalizeEffects(projection?.effects);
  // Saving closes the window; a failed save keeps it open with the selection and the error.
  const save = async () => {
    const current = ++generation.current;
    setState('saving');
    try {
      const request = api.saveGroupGrants(chatId, { group_ids: draft, grant_revision: projection.grant_revision, catalogue_revision: projection.catalogue_revision, effects: sentEffects, ...(projection.object_scopes?.length ? { object_selection: objects } : {}) }, ...(language ? [{ language }] : []));
      pendingSave.current = request;
      const result = await request;
      if (current !== generation.current) return;
      adopt(result);
      setOpen(false);
      setState('idle');
    } catch (error) {
      if (current === generation.current) setState(error?.response?.data?.code === 'stale_grants' ? 'stale' : 'saveError');
    } finally {
      pendingSave.current = null;
    }
  };
  const edit = (setter) => (value) => { setter(value); setState('idle'); };
  if (support === 'loading' || support === 'unsupported') return null;
  const locked = state === 'saving' || state === 'stale';
  return <>
    <Button color="inherit" startIcon={<TuneIcon />} title={t('Chat.settingsTitle')} sx={CHAT_GRANTS_TRIGGER_SX} onClick={() => { setOpen(true); load(); }}><Box component="span" sx={TRIGGER_TEXT_SX}>{settingsLabel || t('Chat.settings')}</Box></Button>
    <Dialog open={open} onClose={close} aria-labelledby="chat-settings-title" fullWidth maxWidth="xs">
      <Box sx={TITLE_SX}>
        <DialogTitle component="h2" id="chat-settings-title" sx={TITLE_TEXT_SX}>{t('Chat.settingsTitle')}</DialogTitle>
        <IconButton aria-label={t('Chat.close')} title={t('Chat.close')} onClick={close}><CloseIcon /></IconButton>
      </Box>
      <DialogContent dividers>
        {state === 'loading' ? <CircularProgress size={24} /> : null}
        {state === 'loadError' ? <Alert severity="error" action={<Button onClick={() => load()}>{t('Chat.retry')}</Button>}>{t('Chat.grantsLoadError')}</Alert> : null}
        {state === 'saveError' ? <Alert severity="error" sx={CHAT_GRANTS_ALERT_SX}>{t('Chat.grantsSaveError')}</Alert> : null}
        {state === 'stale' ? <Alert severity="warning" sx={CHAT_GRANTS_ALERT_SX} action={<Button onClick={() => load()}>{t('Chat.grantsReload')}</Button>}>{t('Chat.grantsStale')}</Alert> : null}
        {projection && state !== 'loading' && state !== 'loadError' ? <GrantsBody variant="chat" groups={shownGroups(projection)} scopes={projection.object_scopes || []} selected={draft} setSelected={edit(setDraft)} effects={effects} setEffects={edit(setEffects)} offersProposals={offersProposals} objects={objects} setObjects={edit(setObjects)} disabled={locked} /> : null}
        {renderExtra ? <Box sx={EXTRA_SX}>{renderExtra({ close })}</Box> : null}
      </DialogContent>
      <DialogActions><Button onClick={close}>{t('Chat.cancel')}</Button><Button variant="contained" onClick={save} disabled={!projection || ['loading', 'loadError', 'saving', 'stale'].includes(state) || !draft.length || !sentEffects.length}>{t('Chat.save')}</Button></DialogActions>
    </Dialog>
  </>;
}
