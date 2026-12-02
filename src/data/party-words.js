// ════════════════════════════════════════════════════════════════════════
// src/data/party-words.js — WHAT A PARTY SAYS HAPPENED, IN PLAIN WORDS (blind three-friends panel 2026-11-01).
//
// Display data only, for the client (never imported by the engine). The server decides and records every one of
// these: the notices are its `party_notices` section (2027-02-18-party-truth.sql), a friend's end reason its hr_hunt_view
// `end_by_why`, a friend's low stamina its party view's `stamina_low_ms`. Nothing here gates or spends anything.
// PURE ESM.
// ════════════════════════════════════════════════════════════════════════
import { END_REASON_COPY, NO_KILL_END_MIN } from './hunt-sessions.js';

/* A notice's line: {who} the other player's hero, {name} this hero, {ground} the ground a warning names ("Mosslight Glade, Level 16 and up"). */
export const PARTY_NOTICE_WORDS = Object.freeze({
  declined: '{who} declined the party invite',
  removed: '{who} removed {name} from the party',
  disbanded: '{who} closed the party',
  left: '{who} left the party',
  dropped: '{who} lost their party seat (away too long)',
  ground_warn: '{who} picked {ground}, high death risk for {name}',
});

/* Why a friend's own end sent this hero home (`end_by_why`, an END_ORDER name). "left" and an unknown name keep the plain line. */
const CAME_HOME_BECAUSE = Object.freeze({
  stamina: 'Party ended · {member} out of stamina',
  gold_out: 'Party ended · {member} reached the gold reserve',
  heals_out: 'Party ended · {member} out of healing food',
  ammo_out: 'Party ended · {member} out of ammunition',
  runes_out: 'Party ended · {member} out of runes',
  rule: 'Party ended · {member}’s stop rule met',
  hours: 'Party ended · {member}’s time limit reached',
  no_fight: 'Party ended · {member} landed no hits',
  /* the world's kills are the whole party's, so the line names the span, not a member */
  no_kills: 'Party ended · No kills: ' + NO_KILL_END_MIN + ' min',
  outgrown: 'Party ended · {member} outgrew the ground',
  changed: 'Party ended · {member} moved to another hunt',
  server: 'Party ended · {member}’s hunt stopped by the server',
});

/** "Party ended · Mira out of stamina" for a hero a friend's end sent home; '' for any other end. Pure. */
export function cameHomeWords(reason, by, why, hero) {
  if (reason !== 'party_member_left' && reason !== 'party_member_died') return '';
  const line = (reason === 'party_member_left' && typeof why === 'string' && Object.prototype.hasOwnProperty.call(CAME_HOME_BECAUSE, why) && CAME_HOME_BECAUSE[why])
    || END_REASON_COPY[reason].one;
  return line.replace('{member}', (by && String(by)) || 'A party member').replace('{name}', (typeof hero === 'string' && hero) || 'the hero');
}

/** One notice as a line, or '' for a kind this client does not know. `ctx`: { name, ground }. Pure. */
export function noticeWords(n, ctx = {}) {
  const line = n && Object.prototype.hasOwnProperty.call(PARTY_NOTICE_WORDS, n.kind) ? PARTY_NOTICE_WORDS[n.kind] : '';
  return line.replaceAll('{who}', n ? n.who : '').replaceAll('{name}', ctx.name || 'the hero').replaceAll('{ground}', ctx.ground || 'a hunt');
}

/** "Mira has 14 min of stamina left. Their hunt ends then, and Oren comes home too." (`together`: this hero's own box). Pure. */
export function staminaLowWords(member, ms, hero, together) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  return member + ': ' + min + ' min of stamina left' + (together ? ', then ' + hero + ' comes home too' : '');
}
