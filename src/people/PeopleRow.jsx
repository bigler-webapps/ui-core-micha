import React from 'react';
import { Avatar, Box, ButtonBase, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useTranslation } from 'react-i18next';
import SoftChip from '../components/SoftChip';
import { hasSignedIn } from '../components/userListRules';
import { personLabel, userInitials } from './peopleModel';
import { roleName } from './roleNames';

// Controls inside a row keep their own click; the rest of the row opens the person.
const INTERACTIVE = 'button, a, input, select, textarea, [role="combobox"], [role="button"]';

const AVATAR_SX = {
  width: 40, height: 40, fontSize: 13, fontWeight: 600, bgcolor: 'action.selected',
  color: (theme) => theme.palette.primary[theme.palette.mode === 'dark' ? 'light' : 'dark'],
};

// Read by screen readers only.
const HIDDEN_SX = {
  position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
};

export const peopleGridTemplate = (extraCount, hasGroup) => [
  'minmax(0, 2fr)', '160px', '170px',
  ...Array(extraCount).fill('minmax(0, 1fr)'),
  ...(hasGroup ? ['170px'] : []),
  '24px',
].join(' ');

/** The narrowest place the wide form fits into: the columns of the template, their gaps and the padding. */
export const peopleMinWidth = (extraCount, hasGroup) => {
  const columns = [220, 160, 170, ...Array(extraCount).fill(80), ...(hasGroup ? [170] : []), 24];
  return columns.reduce((sum, width) => sum + width, 0) + (columns.length - 1) * 12 + 34;
};

/** A cell of a wide row that names its column to screen readers. */
export function PeopleCell({ column, children }) {
  return (
    <Box sx={{ position: 'relative', minWidth: 0, overflowWrap: 'anywhere' }}>
      <Box component="span" sx={HIDDEN_SX}>{column}: </Box>
      {children}
    </Box>
  );
}

/** "Eingeladen" for somebody who never signed in. */
export function InvitedChip() {
  const { t } = useTranslation();
  return <SoftChip label={t('PeopleAdmin.INVITED')} icon={false} />;
}

/**
 * One person. `extraCells` and `groupCell` are the app's own columns and the group column already rendered;
 * `compact` is the phone form with name, address, role and the mark.
 */
export function PeopleRow({
  user, compact, selected, onOpen, formatDate, template, extraCells = [], groupCell = null, roleLabels,
}) {
  const { t } = useTranslation();
  const name = personLabel(user);
  const showAddress = Boolean(user.email) && user.email !== name;
  const signedIn = hasSignedIn(user);
  const lastSignIn = signedIn && Number.isFinite(Date.parse(user.last_login)) ? formatDate(user.last_login) : null;
  const role = roleName(user.role, t, roleLabels);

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
        <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>{role}</Typography>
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
      {compact ? identity : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <Avatar aria-hidden="true" sx={AVATAR_SX}>{userInitials(user)}</Avatar>
          {identity}
        </Box>
      )}
      {compact ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {!signedIn && <InvitedChip />}
          <ChevronRightIcon color="action" />
        </Box>
      ) : (
        <>
          <PeopleCell column={t('PeopleAdmin.COL_ROLE')}>
            <Typography noWrap title={role}>{role}</Typography>
          </PeopleCell>
          <PeopleCell column={t('PeopleAdmin.COL_LAST_SIGN_IN')}>
            {lastSignIn ? <Typography color="text.secondary">{lastSignIn}</Typography> : (!signedIn && <InvitedChip />)}
          </PeopleCell>
          {extraCells}
          {groupCell && <PeopleCell column={t('Billing.GROUP_COLUMN')}>{groupCell}</PeopleCell>}
          <ChevronRightIcon color="action" />
        </>
      )}
      {compact && groupCell && <Box sx={{ gridColumn: '1 / -1', pb: 1 }}>{groupCell}</Box>}
    </Box>
  );
}
