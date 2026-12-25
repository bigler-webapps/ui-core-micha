import { Alert, Checkbox, FormControlLabel, LinearProgress, Paper, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { extractApiErrorMessage, useMessaging } from './MessagingProvider';

export const POLL_CARD_ROOT_SX = { p: 1.5, minWidth: 'min(260px, 58vw)' };
export const POLL_CARD_FORM_CONTROL_SX = { width: '100%', m: 0, alignItems: 'flex-start' };
export const POLL_CARD_CHECKBOX_SX = { pt: 0.25 };

/**
 * Independently mountable live poll view. Server authorization remains authoritative.
 *
 * Tap-to-vote (MSG-6g): each option is its own control, cast immediately on tap — no
 * separate submit step. Single-choice uses a real `RadioGroup` (native "tap a different
 * option moves the vote, tap the same one is a no-op" semantics, plus the group's own
 * arrow-key navigation and screen-reader group announcement — a bare ungrouped `Radio`
 * per option, tried first, loses both); multi-select uses `Checkbox` (each tap
 * independently toggles that option). `FormControlLabel` wraps each control, matching
 * this repo's existing radio convention (`AuthFactorRequirementCard.jsx`) — clicking
 * anywhere in the label natively activates the control, no manual click-handling needed.
 * Every tap is optimistic (see `castPollVote` in `MessagingProvider`), dims while
 * in flight (matching `ReactionBar`'s `pending` convention) so an optimistic vote is
 * never visually indistinguishable from a confirmed one, and visibly reverts on a
 * rejected vote.
 */
// `canClose` is still accepted: ending a poll now lives in the menu of its message
// (MessageBubble), so the card itself no longer shows a button for it.
// `readOnly`: nobody can vote any more (the private chat of a deleted account); it reads like an ended poll.
// eslint-disable-next-line no-unused-vars
export function PollCard({ message, canClose, readOnly = false }) {
  const { t } = useTranslation();
  const { castPollVote } = useMessaging();
  const poll = message?.poll;
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(() => new Set());
  // Guards a rejected vote's revert against a newer tap that has since
  // superseded it -- see the matching token in MessagingProvider.castPollVote.
  const voteTokenRef = useRef(null);
  // voted_option_ids is a view-level enrichment dcm adds ONLY to the
  // create/vote/close poll REST responses (serialize_poll itself, every
  // message-list/thread load, and every poll_updated realtime frame never
  // carry it) — so it's only ever present right after this viewer's own
  // vote/create/close action. When it's absent (a freshly loaded or
  // frame-updated poll), there's no way to know this viewer's vote from the
  // payload alone; default to no selection rather than guessing or carrying
  // over stale local state.
  // The own vote comes with every REST answer (also after a reload); a live frame never
  // carries it and the provider keeps what was known.
  const votedKey = (poll?.voted_option_ids || []).join('|');
  const selectedRef = useRef([]);
  useEffect(() => {
    const next = poll?.voted_option_ids ? [...poll.voted_option_ids] : [];
    selectedRef.current = next;
    setSelected(next);
    // Only a change of the own vote resets the choice, not every new tally of someone else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [votedKey, poll?.id]);
  if (!poll) return null;
  const closed = readOnly || Boolean(poll.closed_at);
  // Percentage denominator (MSG-6i): the number of distinct people who
  // answered this poll, not sum(vote_count) across options. For a
  // multi-select poll one person can vote for several options, so summing
  // vote_count can exceed the actual respondent count -- dividing by that
  // inflated sum understated everyone's percentage and the bars didn't sum
  // to a sensible 100%. dcm's serialize_poll always includes each option's
  // `voters` (a list of user ids, ungated -- unlike messaging read
  // receipts); the union across all options is exactly "everyone who
  // answered", computed client-side, no backend change. This deliberately
  // reverses MSG-6g's own explicit non-goal ("denominator = votes cast, not
  // participant count") -- an operator-confirmed correction, not a revert.
  const respondentCount = new Set((poll.options || []).flatMap((option) => option.voters || [])).size;

  const tap = async (id) => {
    if (closed) return;
    // The ref holds the choice as of the latest tap, so quick taps on several answers each count by themselves.
    const previousSelected = selectedRef.current;
    // A tap votes, a second tap on the same answer takes it back, a tap on another answer changes the vote
    // (single choice) or adds to it (several answers allowed).
    const nextSelected = poll.allow_multiple
      ? (previousSelected.includes(id) ? previousSelected.filter((value) => value !== id) : [...previousSelected, id])
      : (previousSelected.includes(id) ? [] : [id]);
    const token = {};
    voteTokenRef.current = token;
    selectedRef.current = nextSelected;
    setSelected(nextSelected);
    setError(null);
    // Rapid re-taps are allowed and race deliberately (last write wins via
    // the token above) -- `pending` is a visual signal only, never gates
    // further taps, so it must not disable the control.
    setPending((current) => new Set(current).add(id));
    try {
      await castPollVote(message.id, poll, nextSelected);
    } catch (voteError) {
      // A later tap already moved the selection on; a stale failure must not
      // revert past it.
      if (voteTokenRef.current === token) {
        selectedRef.current = previousSelected;
        setSelected(previousSelected);
        setError(t('MessagingPoll.VOTE_ERROR', { message: extractApiErrorMessage(voteError) }));
      }
    } finally {
      setPending((current) => { const next = new Set(current); next.delete(id); return next; });
    }
  };
  const showResults = closed || selected.length > 0;
  const footText = closed ? t('MessagingPoll.FOOT_CLOSED', { count: respondentCount })
    : selected.length > 0 ? t('MessagingPoll.FOOT_VOTED', { count: respondentCount })
      : t('MessagingPoll.FOOT_OPEN', { count: respondentCount });
  const optionLabel = (option) => {
    // dcm's poll projection gives voter user ids only, never names — there
    // is no user-directory endpoint (same structural limit already
    // established for the DM candidate list).
    const voteCount = option.vote_count ?? option.voters?.length ?? 0;
    const percent = respondentCount > 0 ? Math.round((voteCount / respondentCount) * 100) : 0;
    const votedByMe = selected.includes(option.id);
    const resultText = t('MessagingPoll.OPTION_RESULT', { count: voteCount, percent });
    // The bar is decorative; count/percent live in the accessible name (via
    // aria-label on the control itself) as well as in adjacent visible text —
    // width alone must never be the only signal (WO risk note).
    // Numbers and bars stand there only after the own vote or the end.
    const accessibleLabel = `${option.text || option.label}${showResults ? `, ${resultText}` : ''}${votedByMe ? `, ${t('MessagingPoll.YOU_VOTED')}` : ''}`;
    // MSG-6i scope B: "airier, not wider" (operator, after seeing a
    // screenshot of the checkbox/text/percent squeezed onto one tight line
    // with a thin bar close to the text) -- more internal spacing/a taller
    // bar, not a wider bubble (MessageBubble.jsx's maxWidth is untouched).
    const richLabel = <Stack sx={{ flex: 1, minWidth: 0, opacity: pending.has(option.id) ? 0.6 : 1 }} spacing={0.75}>
      {/* MSG-6j: `justifyContent: 'space-between'` only distributes LEFTOVER width -- but
          this row sits inside a `MessageBubble` sized `width: fit-content` around this exact
          content, so there is by construction no leftover width, and space-between alone
          reserved a zero-width gap (the reported bug: label text ran directly into the
          vote-count/percent text). `spacing` adds a real minimum gap via margin, independent
          of justify-content, so the two never touch regardless of available width. */}
      <Stack direction="row" justifyContent="space-between" spacing={1}>
        <Typography variant="body2" noWrap>{option.text || option.label}</Typography>
        {showResults && <Typography variant="caption" color="text.secondary">{resultText}</Typography>}
      </Stack>
      {showResults && <LinearProgress variant="determinate" value={percent} aria-hidden="true" sx={{ borderRadius: 1, height: 8 }} color="success" />}
    </Stack>;
    return { accessibleLabel, richLabel };
  };
  // MSG-6j: a short question/option set could otherwise pull the whole `MessageBubble`
  // (`width: fit-content`) in tighter than comfortable to read. On a phone the bubble and the
  // menu button beside it leave less than 260px, so the minimum follows the viewport there.
  return <Paper variant="outlined" sx={POLL_CARD_ROOT_SX} aria-label={t('MessagingPoll.LABEL')}><Stack spacing={1.5}>
    <Typography variant="subtitle2">{poll.question}</Typography>
    {poll.allow_multiple
      ? (poll.options || []).map((option) => {
          const { accessibleLabel, richLabel } = optionLabel(option);
          return <FormControlLabel key={option.id} disabled={closed} sx={POLL_CARD_FORM_CONTROL_SX} label={richLabel}
            control={<Checkbox checked={selected.includes(option.id)} inputProps={{ 'aria-label': accessibleLabel }} onChange={() => tap(option.id)} sx={POLL_CARD_CHECKBOX_SX} />} />;
        })
      // No RadioGroup-level onChange: it would only ever hand back
      // `event.target.value`, a DOM string -- coercing a non-string option id
      // (dcm's are UUID strings today, but the id type isn't a guaranteed
      // contract). `value` alone still drives each Radio's `checked` via the
      // group's own comparison; each Radio's own `onChange` below fires
      // `tap` with the option's real, correctly-typed id, matching the
      // Checkbox branch above exactly.
      : <RadioGroup value={selected[0] ?? ''} name={`poll-${poll.id}-options`}>
          {(poll.options || []).map((option) => {
            const { accessibleLabel, richLabel } = optionLabel(option);
            return <FormControlLabel key={option.id} value={option.id} disabled={closed} sx={POLL_CARD_FORM_CONTROL_SX} label={richLabel}
              control={<Radio inputProps={{ 'aria-label': accessibleLabel }} onClick={() => tap(option.id)} sx={{ pt: 0.25 }} />} />;
          })}
        </RadioGroup>}
    {error && <Alert severity="error" role="alert">{error}</Alert>}
    <Typography variant="caption" color="text.secondary">{footText}</Typography>
  </Stack></Paper>;
}
