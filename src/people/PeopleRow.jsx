import React from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useTranslation } from 'react-i18next';
import SoftChip from '../components/SoftChip';
import { hasSignedIn } from '../components/userListRules';
import { personLabel } from './peopleModel';

// Controls inside a row keep their own click; the rest of the row opens the person.
const INTERACTIVE = 'button, a, input, select, textarea, [role="combobox"], [role="button"]';

export const peopleGridTemplate = (extraCount, hasGroup) => [
  'minmax(0, 2fr)', '160px', '170px',
  ...Array(extraCount).fill('minmax(0, 1fr)'),
  ...(hasGroup ? ['170px'] : []),
  '24px',
].join(' ');

/** "Eingeladen" for somebody who never signed in. */
export function InvitedChip() {
  const { t } = useTranslation();
  return <SoftChip label={t('PeopleAdmin.INVITED')} icon={false} />;
}

/**
 * One person. `extraCells` and `groupCell` are the app's own columns and the group column already rendered;
 * `compact` is the phone form with name, address, role and the mark.
 */
export function PeopleRow({ user, compact, selected, onOpen, formatDate, template, extraCells = [], groupCell = null }) {
  const name = personLabel(user);
  const showAddress = Boolean(user.email) && user.email !== name;
  const signedIn = hasSignedIn(user);
  const lastSignIn = signedIn && Number.isFinite(Date.parse(user.last_login)) ? formatDate(user.last_login) : null;

  const open = (event) => {
    // A menu opened from a cell is portalled: its clicks bubble here without being inside the row.
    if (!event.currentTarget.contains(event.target) || event.target.closest?.(INTERACTIVE)) return;
    onOpen(user);
  };

  const identity = (
    <ButtonBase
      data-person-open
      onClick={(event) => { event.stopPropagation(); onOpen(user); }}
      sx={{ display: 'block', textAlign: 'left', minWidth: 0, width: '100%', py: 1, '&.Mui-focusVisible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main' } }}
    >
      <Typography component="span" fontWeight={500} sx={{ display: 'block', overflowWrap: 'anywhere' }}>{name}</Typography>
      {showAddress && (
        <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
          {user.email}
        </Typography>
      )}
      {compact && user.role && user.role !== 'none' && (
        <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>{user.role}</Typography>
      )}
    </ButtonBase>
  );

  return (
    <Box
      role="listitem"
      onClick={open}
      sx={{
        display: 'grid',
        gridTemplateColumns: compact ? 'minmax(0, 1fr) auto' : template,
        alignItems: 'center',
        columnGap: 1.5,
        px: 2,
        minHeight: 60,
        cursor: 'pointer',
        bgcolor: selected ? 'action.selected' : 'transparent',
        '&:hover': { bgcolor: 'action.hover' },
        '&:not(:first-of-type)': { borderTop: 1, borderColor: 'divider' },
      }}
    >
      {identity}
      {compact ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {!signedIn && <InvitedChip />}
          <ChevronRightIcon color="action" />
        </Box>
      ) : (
        <>
          <Typography noWrap title={user.role || 'none'}>{user.role || 'none'}</Typography>
          <Box>{lastSignIn ? <Typography color="text.secondary">{lastSignIn}</Typography> : (!signedIn && <InvitedChip />)}</Box>
          {extraCells}
          {groupCell}
          <ChevronRightIcon color="action" />
        </>
      )}
      {compact && groupCell && <Box sx={{ gridColumn: '1 / -1', pb: 1 }}>{groupCell}</Box>}
    </Box>
  );
}
