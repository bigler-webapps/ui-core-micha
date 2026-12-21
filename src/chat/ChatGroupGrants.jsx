import React, { useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip, Typography } from '@mui/material';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { GrantsBody, normalizeEffects } from '../externalAi/ConsentControls';

const scopeSelections = (scopes = []) => Object.fromEntries(scopes.map((scope) => [scope.id, scope.selection === 'all' ? 'all' : Array.isArray(scope.selection) ? scope.selection : []]));
const shownGroups = (result) => (result?.groups || []).filter((group) => !group.kind || group.kind === 'read');
const enabledIds = (result) => shownGroups(result).filter((group) => group.enabled).map((group) => group.id);

export default function ChatGroupGrants({ chatId, api }) {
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
  const save = async () => {
    const current = ++generation.current;
    setState('saving');
    try {
      const request = api.saveGroupGrants(chatId, { group_ids: draft, grant_revision: projection.grant_revision, catalogue_revision: projection.catalogue_revision, effects: sentEffects, ...(projection.object_scopes?.length ? { object_selection: objects } : {}) }, ...(language ? [{ language }] : []));
      pendingSave.current = request;
      const result = await request;
      if (current !== generation.current) return;
      adopt(result);
      setState('saved');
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
    <Tooltip title={t('Chat.grants')}><IconButton aria-label={t('Chat.grants')} onClick={() => { setOpen(true); load(); }}><Badge badgeContent={shownGroups(projection).filter((group) => group.enabled).length} showZero><SettingsOutlinedIcon /></Badge></IconButton></Tooltip>
    <Dialog open={open} onClose={close} aria-labelledby="chat-grants-title" fullWidth maxWidth="xs">
      <DialogTitle id="chat-grants-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        {t('Chat.grants')}<IconButton aria-label={t('Chat.close')} onClick={close}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('Chat.grantsScope')}</Typography>
        {state === 'loading' ? <CircularProgress size={24} /> : null}
        {state === 'loadError' ? <Alert severity="error" action={<Button onClick={() => load()}>{t('Chat.retry')}</Button>}>{t('Chat.grantsLoadError')}</Alert> : null}
        {state === 'saveError' ? <Alert severity="error">{t('Chat.grantsSaveError')}</Alert> : null}
        {state === 'stale' ? <Alert severity="warning" action={<Button onClick={() => load()}>{t('Chat.grantsReload')}</Button>}>{t('Chat.grantsStale')}</Alert> : null}
        {state === 'saved' ? <Alert severity="success">{t('Chat.grantsSaved')}</Alert> : null}
        {projection && state !== 'loading' && state !== 'loadError' ? <GrantsBody groups={shownGroups(projection)} scopes={projection.object_scopes || []} selected={draft} setSelected={edit(setDraft)} effects={effects} setEffects={edit(setEffects)} offersProposals={offersProposals} objects={objects} setObjects={edit(setObjects)} disabled={locked} /> : null}
      </DialogContent>
      <DialogActions><Button onClick={close}>{t('Chat.cancel')}</Button><Button variant="contained" onClick={save} disabled={!projection || ['loading', 'loadError', 'saving', 'stale'].includes(state) || !draft.length || !sentEffects.length}>{t('Chat.save')}</Button></DialogActions>
    </Dialog>
  </>;
}
