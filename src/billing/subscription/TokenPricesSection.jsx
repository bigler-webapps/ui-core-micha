import React, { useId } from 'react';
import { Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BillingCard } from '../BillingCard';
import { priceCardRows, speechPriceRows } from '../billingState';
import { formatCount } from '../format';

const MODEL_FAMILIES = { claude: 'Claude', gpt: 'GPT' };
const capitalised = (word) => word.charAt(0).toUpperCase() + word.slice(1);

// Fixed layout: the columns share the width of a phone and long names wrap, so the table never scrolls sideways.
const TABLE_SX = {
  tableLayout: 'fixed',
  fontVariantNumeric: 'tabular-nums',
  // The table reaches into the card's padding by one cell padding: the text stays aligned and keeps its width.
  mx: -0.75,
  width: (theme) => `calc(100% + ${theme.spacing(1.5)})`,
  '& th, & td': { px: 0.75, py: 1, typography: 'body2', overflowWrap: 'anywhere', verticalAlign: 'baseline' },
  // Both heads are tinted, so the second one reads as the start of the transcription part.
  '& th[scope="col"]': { color: 'text.secondary', fontWeight: 500, backgroundColor: 'action.hover' },
  '& th[scope="row"]': { fontWeight: 400 },
  '& td': { fontWeight: 600 },
  '& tbody:last-of-type tr:last-of-type > *': { borderBottom: 0 },
  // The name column; the fixed layout takes its width from the first row.
  '& th:first-of-type': { width: '40%' },
};

/** A model id as a product name (`claude-opus-5-5` is "Claude Opus 5.5"); other keys only lose their separators. */
const prettified = (key) => {
  const [first, ...rest] = key.split(/[-_]/).filter(Boolean);
  if (!Object.hasOwn(MODEL_FAMILIES, first)) return capitalised([first, ...rest].join(' '));
  // Two single digits in a row are one version number; longer numbers are dates and stay apart.
  const words = rest.join(' ').replace(/\b(\d) (\d)\b/g, '$1.$2').split(' ');
  return [MODEL_FAMILIES[first], ...words.filter(Boolean).map(capitalised)].join(' ');
};

/**
 * The token prices of the price card, for display only; nothing without priced models or transcription.
 * One table: a row per model with input and output per million tokens, then a row per transcription provider with
 * the price of 30 minutes. A part that is missing leaves out its rows and its head.
 */
export function TokenPricesSection({ me, labels = {}, sx }) {
  const { t, i18n } = useTranslation();
  const idBase = useId();
  const rows = priceCardRows(me);
  const speechRows = speechPriceRows(me);
  if (rows.length === 0 && speechRows.length === 0) return null;
  const count = (value) => formatCount(value, i18n.language);
  const name = (key) => labels[key] ?? prettified(key);
  // A price the core does not name stays a dash instead of a unit without a number.
  const tokens = (value) => (Number.isFinite(value) ? t('Billing.COST', { tokens: count(value) }) : '–');

  // Ids tie every cell to its heads, so the second head is not read as part of the model columns.
  const prefix = `${idBase}-price`;
  const modelHeadId = `${prefix}-model`;
  const inputHeadId = `${prefix}-input`;
  const outputHeadId = `${prefix}-output`;
  const speechHeadId = `${prefix}-speech`;
  const speechUnitHeadId = `${prefix}-speech-unit`;

  const speechHead = (
    <TableRow>
      <TableCell component="th" scope="col" id={speechHeadId}>{t('Billing.PRICES_SPEECH')}</TableCell>
      <TableCell component="th" scope="col" id={speechUnitHeadId} colSpan={2} align="right">{t('Billing.PRICES_SPEECH_UNIT')}</TableCell>
    </TableRow>
  );

  return (
    <BillingCard title={t('Billing.PRICES_TITLE')} sx={sx}>
      <Table size="small" aria-label={t('Billing.PRICES_TITLE')} sx={TABLE_SX}>
        {rows.length ? (
          <>
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col" id={modelHeadId}>{t('Billing.PRICES_MODEL')}</TableCell>
                <TableCell component="th" scope="col" id={inputHeadId} align="right">{t('Billing.PRICES_INPUT')}</TableCell>
                <TableCell component="th" scope="col" id={outputHeadId} align="right">{t('Billing.PRICES_OUTPUT')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row, index) => {
                const rowId = `${prefix}-model-row-${index}`;
                return (
                  <TableRow key={row.modelId}>
                    <TableCell component="th" scope="row" id={rowId} headers={modelHeadId}>{name(row.modelId)}</TableCell>
                    <TableCell align="right" headers={`${inputHeadId} ${rowId}`}>{tokens(row.tokensPerMillionInput)}</TableCell>
                    <TableCell align="right" headers={`${outputHeadId} ${rowId}`}>{tokens(row.tokensPerMillionOutput)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </>
        ) : null}
        {speechRows.length ? (
          <>
            {/* A table has one head; the second head stands as the first row of its own body. */}
            {rows.length ? null : <TableHead>{speechHead}</TableHead>}
            <TableBody>
              {rows.length ? speechHead : null}
              {speechRows.map((row, index) => {
                const rowId = `${prefix}-speech-row-${index}`;
                return (
                  <TableRow key={`speech:${row.route}`}>
                    <TableCell component="th" scope="row" id={rowId} headers={speechHeadId}>{name(row.route)}</TableCell>
                    <TableCell colSpan={2} align="right" headers={`${speechUnitHeadId} ${rowId}`}>{tokens(row.tokens)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </>
        ) : null}
      </Table>
    </BillingCard>
  );
}

export default TokenPricesSection;
