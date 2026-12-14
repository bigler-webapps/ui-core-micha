import React from 'react';
import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';

export default function ChatSourcesPanel({ turn, onClose }) {
  const { t } = useTranslation();
  return <Box sx={{ p: 2, minWidth: 0, overflowY: 'auto' }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between">
      <Typography variant="subtitle1">{t('Chat.sourcesAndTools')}</Typography>
      <IconButton aria-label={t('Chat.close')} onClick={onClose}><CloseIcon /></IconButton>
    </Stack>
    {turn.sources?.length ? <Box sx={{ mt: 2 }}><Typography variant="subtitle2">{t('Chat.sources')}</Typography>
      {turn.sources.map((source, index) => <Tooltip key={index} title={source.reference || ''}><Box sx={{ mt: 1, overflowWrap: 'anywhere' }}><Typography variant="body2">{source.label || source.name}</Typography>{source.reference ? <Typography variant="caption" component="div" sx={{ overflowWrap: 'anywhere' }}>{source.reference}</Typography> : null}{source.folder ? <Typography variant="caption" color="text.secondary">{source.folder}</Typography> : null}</Box></Tooltip>)}
    </Box> : null}
    {turn.tool_steps?.length ? <Box sx={{ mt: 2 }}><Typography variant="subtitle2">{t('Chat.toolSteps')}</Typography>
      {turn.tool_steps.map((step, index) => <Typography key={index} variant="body2" sx={{ mt: 1 }}>{step.label || step.name}</Typography>)}
    </Box> : null}
  </Box>;
}
