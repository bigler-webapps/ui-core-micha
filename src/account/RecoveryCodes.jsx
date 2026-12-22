import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import { useTranslation } from 'react-i18next';

/** The recovery codes, shown once. They live only as long as this is on screen and are never logged. */
export function RecoveryCodes({ codes, onKept }) {
  const { t } = useTranslation();
  const [copyState, setCopyState] = useState(null);
  const block = useRef(null);

  // The step or dialog that led here is gone: keyboard and screen reader continue at the codes, not at a button.
  useEffect(() => {
    block.current?.focus();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([`${codes.join('\n')}\n`], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'recovery-codes.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    // The block takes the focus only to set the reading position: no frame. The buttons keep theirs.
    <Stack
      ref={block}
      tabIndex={-1}
      role="group"
      aria-label={t('MyAccount.CODES_TITLE')}
      spacing={2}
      alignItems="flex-start"
      sx={{ '&:focus, &:focus-visible': { outline: 'none' } }}
    >
      <Typography>{t('MyAccount.CODES_INTRO')}</Typography>
      <Box
        component="ul"
        aria-label={t('MyAccount.CODES_TITLE')}
        sx={{
          alignSelf: 'stretch', m: 0, px: 2, py: 1.5, listStyle: 'none', display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2, rowGap: 0.5,
          fontFamily: 'monospace', bgcolor: 'action.hover', borderRadius: 1, overflowWrap: 'anywhere',
        }}
      >
        {codes.map((code) => <li key={code}>{code}</li>)}
      </Box>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <Button variant="outlined" size="small" startIcon={<ContentCopyIcon />} onClick={copy}>{t('MyAccount.CODES_COPY')}</Button>
        <Button variant="outlined" size="small" startIcon={<DownloadIcon />} onClick={download}>{t('MyAccount.CODES_DOWNLOAD')}</Button>
      </Stack>
      {copyState && (
        <Typography role="status" variant="body2" color={copyState === 'failed' ? 'error' : 'text.secondary'}>
          {t(copyState === 'failed' ? 'MyAccount.CODES_COPY_FAILED' : 'MyAccount.CODES_COPIED')}
        </Typography>
      )}
      <Button variant="contained" onClick={onKept}>{t('MyAccount.CODES_KEPT')}</Button>
    </Stack>
  );
}
