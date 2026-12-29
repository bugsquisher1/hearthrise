// ════════════════════════════════════════════════════════════════════════
// src/data/party-words.js — WHAT A PARTY SAYS HAPPENED, IN PLAIN WORDS (blind three-friends panel 2026-11-01).
//
// Display data only, for the client (never imported by the engine). The server decides and records every one of
// these: the notices are its `party_notices` section (2027-02-18-party-truth.sql), a friend's end reason its hr_hunt_view
// `end_by_why`, a friend's low stamina its party view's `stamina_low_ms`. Nothing here gates or spends anything.
// PURE ESM.
// ════════════════════════════════════════════════════════════════════════
import { END_REASON_COPY, NO_KILL_END_MIN } from './hunt-sessions.js';
import { RISKS, SAFE_DEPTH } from './danger.js';
import { t } from './player-text.js';
import { say, loc, joinWords } from './lang.js';

/* A notice's line: {who} the other player's hero, {name} this hero, {ground} the ground a warning names ("Mosslight Glade"). */
export const PARTY_NOTICE_WORDS = Object.freeze({
  declined: '{who} declined the party invite',
  removed: '{who} removed {name} from the party',
  disbanded: '{who} closed the party',
  left: '{who} left the party',
  dropped: '{who} was away too long and lost their spot in the party',
  /* the leader handed this hero the lead (1207-party-lead-give.sql) */
  lead: '{who} gave {name} the lead',
  /* a friend joined with their share and this hero stepped out to make room; it stays grouped with the rest that did (1238-party-join-with.sql) */
  room: '{who} joined, so {name} stepped out to make room',
  /* the leader was away and a friend of theirs leads now (1587-friends-stay-grouped.sql); a friend's Carry on took this hero hunting (1588) */
  led: '{who} now leads the party',
  brought: '{who} started a hunt at {ground} with {name}',
  /* with no Risk on it (a ground off the Danger scale) its words hold everywhere (QA pass 9 F6) */
  ground_warn: '{who} picked {ground}, above {name}’s Level',
});

/* ...and on the Danger scale, a hunt the leader takes past SAFE_DEPTH, where heroes can die (the server tells it by the stance: hero_plans.risk follows the
   Depth Limit, 3600-one-depth-rule.sql). It is told of on any ground, before the leader's hunt starts (1912-party-told-before-bold.sql), so the Level is said
   only of heroes under it (ctx.under). */
const GROUND_WARN = loc(Object.freeze({ risk: '{who} picked {ground}, past Depth {n}', under: '{who} picked {ground}, above {name}’s Level', both: '{who} picked {ground}, past Depth {n} and above {name}’s Level' }));
/* A BOSS ROOM the leader is about to open on a Risk that can kill (BR-1, 12-targets 15.2 part 6; 1117-boss-room-risk.sql): {boss} as a sentence
   names him; a keyed hall is opened, a boss is called out. The other Risks fall back, so the server writes none. */
const ROOM_WARN = loc(Object.freeze({ call: '{who} calls out {boss} on {risk}', hall: '{who} opens {boss}’s hall on {risk}' }));

/* Why a friend's own end sent this hero home (`end_by_why`, an END_ORDER name; never a Leave or a change of ground, hunt-sessions.js
   LEAVES_ALONE). An unknown name keeps the plain line. Every one is
   the party's All come home at work, so it leads "Party came home", never "Party ended" (QA pass 9: after the leader's Leave brought all four
   home, "Party ended · Bramwell left the hunt" read as the party breaking up; the party stands, back in town). */
const CAME_HOME_BECAUSE = loc(Object.freeze({
  stamina: 'Your party returned to town. {member} ran out of stamina.',
  gold_out: 'Your party returned to town. {member} reached the Gold Reserve.',
  heals_out: 'Your party returned to town. {member} ran out of healing food.',
  ammo_out: 'Your party returned to town. {member} ran out of ammunition.',
  runes_out: 'Your party returned to town. {member} ran out of runes.',
  rule: 'Your party returned to town. {member} hit a stop rule.',
  hours: 'Your party returned to town. {member} hit their time limit.',
  no_fight: 'Your party returned to town. {member} couldn\'t land a hit.',
  /* the world's kills are the whole party's, so the line names the span, not a member */
  no_kills: 'Your party returned to town. No kills in ' + NO_KILL_END_MIN + 'm.',
  outgrown: 'Your party returned to town. {member} outgrew this ground.',
  /* a full bag sends only that hero home (hunt-sessions.js ENDS_ALONE): the party comes home for it only from a boss room, one fight */
  bag_full: 'Your party returned to town. {member}’s bag and Storage are full.',
  server: 'Your party returned to town. The game had to stop {member}’s hunt.',
}));

/** "Party came home · Mira out of stamina" for a hero a friend's end sent home; '' for any other end. Pure. */
export function cameHomeWords(reason, by, why, hero) {
  if (reason !== 'party_member_left' && reason !== 'party_member_died') return '';
  const line = (reason === 'party_member_left' && typeof why === 'string' && Object.prototype.hasOwnProperty.call(CAME_HOME_BECAUSE, why) && CAME_HOME_BECAUSE[why])
    || END_REASON_COPY[reason].one;
  return line.replace('{member}', (by && String(by)) || say('A party member')).replace('{name}', (typeof hero === 'string' && hero) || say('the hero'));
}

/** One notice as a line, or '' for a kind this client does not know. `ctx`: { name, ground, room: the boss room `n.hunt` is (boss-halls.js roomOfHunt) or null }. Pure.
    @param {any} n
    @param {{ name?: string, ground?: string|null, room?: { kind: string, boss: string }|null, under?: boolean, many?: boolean }} [ctx] */
export function noticeWords(n, ctx = {}) {
  const risk = n && n.kind === 'ground_warn' && typeof n.risk === 'string' && Object.prototype.hasOwnProperty.call(RISKS, n.risk) ? n.risk : null;
  const room = risk && ctx.room && Object.prototype.hasOwnProperty.call(ROOM_WARN, ctx.room.kind) ? ctx.room : null;
  const line = risk ? (room ? ROOM_WARN[room.kind].replace('{boss}', room.boss) : GROUND_WARN[RISKS[risk].breakOff !== false ? 'under' : ctx.under === false ? 'risk' : 'both'].replace('{n}', String(SAFE_DEPTH))).replace('{risk}', t('hunts.stance_' + risk)) + (RISKS[risk].breakOff === false ? '. ' + say(ctx.many ? '{names} can die there.' : '{name} can die there.') : '')
    : n && Object.prototype.hasOwnProperty.call(PARTY_NOTICE_WORDS, n.kind) ? PARTY_NOTICE_WORDS[n.kind] : '';
  return line.replaceAll('{who}', n ? n.who : '').replaceAll(/\{names?\}/g, () => ctx.name || say('the hero')).replaceAll('{ground}', ctx.ground || say('a hunt'));
}

/** "Oren", "Oren and Tibb", "Oren, Tibb and Mira". Pure. */
export const andWords = (names) => joinWords(names);

/** "Mira: 14 min of stamina left, then Oren comes home too" (`together`: this hero's own box). `member` is the low seat or every low seat of
    the party, `hero` one name or the account's own heroes in that party that are not low, each list in one line (QA pass 13: one line a seat,
    never one a hero; QA pass 14: one line a party): "Mira and Pell: 6 min of stamina left, then Oren and Tibb come home too". Pure. */
export function staminaLowWords(member, ms, hero, together) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  const names = [].concat(hero).filter(Boolean);
  const low = say('{names}: {min}m of stamina left', { names: andWords([].concat(member)), min });
  return low + (together && names.length ? say({ one: ', then {names} comes home too', other: ', then {names} come home too' }, { count: names.length, names: andWords(names) }) : '');
}

/** What a friend's Join did, in one line (1238-party-join-with.sql): "Bryn and Kip joined · Isa stays: out hunting". `r`: joinWith's
    answer ({ joined, passed }). Pure. */
export function joinedWords(r) {
  const joined = r && Array.isArray(r.joined) ? r.joined : [];
  const passed = r && Array.isArray(r.passed) ? r.passed : [];
  return (joined.length ? say({ one: '{names} joined the party', other: '{names} joined the party' }, { count: joined.length, names: andWords(joined) }) : say('Joined the party'))
    + passed.map((x) => '. ' + (x.error === 'hunt_open' ? say('{name} is out hunting and stays behind', { name: x.name }) : say('{name} is in another party and stays behind', { name: x.name }))).join('') + '.';
}
