// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/summary-model.js — THE END-OF-HUNT SUMMARY, FROM SERVER FACTS (QoL 8).
//
// PURE (no DOM, no clock). When a hunt's session ends (any END_ORDER reason)
// the player gets one card: how long, kills, XP, gold, balance per hour (raw XP
// per hour for premium), top loot, supplies used
// from the bag vs the store, why it ended in plain words, and the settings to
// go again. Every number is read off the server's own sections:
//   `hunt`           the session (id, hunt, preset, limits, bag, tally, end_reason)
//   `hunt_analyzer`  the session's stats (premium only)
// The card never computes a tally; where a field is missing the card omits it.
//
// The last HISTORY_MAX summaries per character live in the display-only
// residue field `huntSummaries` (src/session/residue.js). Nothing here gates
// or spends anything: "Hunt again" sends the session's own settings back as
// ONE hr_hunt_enter intent, and the server re-checks every one of them.
//
// Reading `hunt`: the server's session record sits under `hunt.session` (the
// section view) and, in the client fixture, flat on `hunt`. Both are read.
// ════════════════════════════════════════════════════════════════════════
import { sanitizeSummary, sanitizeSummaries } from '../session/hunt-summaries.js';
import { END_REASON_COPY, NO_KILL_END_MIN } from '../data/hunt-sessions.js';
import { cameHomeWords } from '../data/party-words.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { BOSS_HALL_WORDS } from '../data/boss-hall-words.js';
import { lossLine, seriesLine } from './boss-loss.js';
import { BOSS_CALL_WORDS } from '../data/boss-call-words.js';
import { runRulesOf } from '../data/tower.js';
import { callOf, goldFloorOf } from '../session/hunt-sections.js';
import { EVENT_OVER, bossHuntOf, endReasonOf } from '../session/world-boss-sections.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { endedWords as trainingEndWords } from '../shell/training-words.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { isEventRoom } from '../data/world-boss.js';
import { groundOfHunt } from '../data/hunt-grounds.js';
import { ITEMS } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { isRareItem, isRareOnly } from '../shell/hunt-ground-facts.js';
import { t } from '../render/player-text.js';
import { gold as gp, hoursWords } from '../render/format.js';

export { sanitizeSummaries };


/** Why a hunt ended, as a label (one per END_ORDER name; a guard in tests/hunt-summary.mjs keeps them equal; src/data/text/summary.js). */
export const END_WORDS = Object.freeze({
  died: t('summary.end_died'),
  fell_back: t('summary.end_fell_back'),
  boss_felled: t('summary.end_boss_felled'),
  party_member_died: t('summary.end_party_member_died'),
  party_member_left: t('summary.end_party_member_left'),
  outgrown: t('summary.end_outgrown_plain'),
  heals_out: t('summary.end_heals_out'),
  ammo_out: t('summary.end_ammo_out'),
  runes_out: t('summary.end_runes_out'),
  gold_out: t('summary.end_gold_out'),
  gold_reserve: t('summary.end_gold_reserve'),
  bag_full: t('summary.end_bag_full'),
  rule: t('summary.end_rule'),
  stamina: t('summary.end_stamina'),
  target_level: t('summary.end_target_level'),
  hours: t('summary.end_hours'),
  boss_time: t('summary.end_boss_time'),
  floor_time: t('summary.end_floor_time'),
  left: t('summary.end_left'),
  changed: t('summary.end_changed'),
  no_fight: t('summary.end_no_fight'),
  no_kills: t('summary.end_no_kills', { min: NO_KILL_END_MIN }),
  server: t('summary.end_server'),
});

/** One end's own label: the server's END_ORDER name's, or the event's own (world-boss-sections.js); '' for any other. Pure. */
export const endLabel = (reason) => END_WORDS[reason] || (reason === EVENT_OVER ? t('summary.end_event') : '');

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const int = (v) => (Number.isSafeInteger(v) ? v : null);
const ID = /^[a-z0-9_]{1,64}$/;
const id = (v) => (typeof v === 'string' && ID.test(v) ? v : null);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const ms = (v) => { if (typeof v === 'number' && Number.isFinite(v)) return v; const at = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(at) ? at : null; };

/* A hunt ended by the refused-window rule (the session's server-stated `forfeit`: six refused windows in a
   row, hr_hunt_forfeit): what was lost and why, never "by the server" (2026-11-17-hunt-density-home.sql). */
export const FORFEIT_WORDS = Object.freeze({ server: t('summary.forfeit_server'), left: t('summary.forfeit_left') });

/** A RUN KILLS NOBODY (QA passes 10 F11 and 11): THE ONE RULE for every surface that names why a hero came home from a climb or a descent (the party
    panel, its window and the alerts' seat lines, the end card, the alert that brought the others home, the away card, the combat log's fall).
    null off a run ground. Pure.
      seat  a seat's own fall ("Spat out", "Carried up")      own  the same on its own card ("Spat out, no XP lost")
      fell(name)  the fall as an event ("Beryl was spat out")  home(by)  what brought the others home ("Party came home · Beryl spat out · No XP lost") */
export function runFallWords(hunt) {
  const run = runRulesOf(hunt);
  if (!run) return null;
  const up = run.family === 'catacomb';
  return { seat: t(up ? 'catacomb.seat_carried' : 'tower.end_spat'), own: t(up ? 'catacomb.end_carried' : 'summary.end_spat'),
    fell: (name) => t(up ? 'catacomb.fell' : 'tower.fell', { name }),
    home: (by) => t(up ? 'catacomb.alert_home' : 'tower.alert_home', { member: (by && String(by)) || t('party.a_member') }) };
}

/** A descent's rooms, the server's own run of this session ("Rooms cleared: 1 to 7"), '' for any other hunt or one the section no longer holds: the end card's
    and the return card's line. Pure. */
export function roomsCleared(cat, cur) {
  const run = cat && cat.last && runRulesOf(cur.hunt) && cat.last.session === String(cur.id).toLowerCase() ? cat.last : null;
  return !run ? '' : t('catacomb.end_rooms', { rooms: run.top !== null ? t('tower.end_climbed', { from: run.start, to: run.top }) : t('tower.none') });
}

/** Another member's fall in a climb or a descent, in the run's own words; '' for any other end or ground. Pure. */
export function runHomeWords(reason, by, hunt) {
  const run = reason === 'party_member_died' ? runFallWords(hunt) : null;
  return run ? run.home(by) : '';
}

/** A climb's or a descent's own fall, or another member's, as one label; '' for any other end or ground. Pure. */
export function runEndWords(reason, by, hunt) {
  const run = reason === 'died' ? runFallWords(hunt) : null;
  return run ? run.own : runHomeWords(reason, by, hunt);
}

/** The plain-words end reason (`forfeit`: the server forfeited the hunt's last window); an unknown name still reads as a sentence.
    LEAVE TOGETHER: a hero sent home by another member's end names that member (`by`, the server's end_by), what ended it
    (`why`, end_by_why) and itself (`hero`), "Mira ran out of stamina, so Oren came home too." (party-words.js cameHomeWords).
    On a `left` end `by` is the leader's hero that removed it (1124-removed-by.sql), "Removed by Bram". */
export function endWords(reason, forfeit, by, hero, why, hunt) {
  if (typeof by === 'string' && by && (reason === 'party_member_left' || reason === 'party_member_died')) return runHomeWords(reason, by, hunt) || cameHomeWords(reason, by, why, hero);
  /* A LEAVE ITS PARTY'S LEADER MADE (1124-removed-by.sql): "Removed by Bram", never "Left the hunt" */
  if (typeof by === 'string' && by && reason === 'left') return t(forfeit === true ? 'summary.forfeit_removed' : 'summary.end_removed', { name: by });
  /* A CLIMB OR A DESCENT KILLS NOBODY (audit 2026-11-18 A5: the hunt history listed a climb as Died, though the Tower says it can't kill you; in the
     Unmarked Catacombs Keeper Dunn carries the hero up): the hero's own fall, and a member's the server could not name */
  const fell = runEndWords(reason, by, hunt);
  if (fell) return fell;
  /* A TRAINING SESSION (src/data/training.js) is no hunt: the Training window's own label ("Defense training ended: max session
     reached"), never "The hunt reached its time limit." or "You left the hunt." */
  const train = hunt ? trainedBy(hunt) : null;
  if (train && reason && !forfeit) return trainingEndWords({ reason, skill: train.skill });
  /* A KEYED HALL'S KILL (src/data/boss-halls.js) names him and no title: END_WORDS.boss_felled is a called room's. */
  const room = reason === 'boss_felled' && hunt ? roomOfHunt(hunt) : null;
  if (room && room.kind === 'hall') return BOSS_HALL_WORDS.felled.replace('{Boss}', room.Boss);
  /* A CALL OUT SERIES that ended short of its count: the hero could not pay another fight (src/data/boss-calls.js series.ended). */
  const short = BOSS_CALL_WORDS.series.ended;
  if (forfeit !== true && hunt && Object.hasOwn(short, reason) && (roomOfHunt(hunt) || {}).kind === 'call') return short[reason];
  /* A GROUND OUTGROWN names the Level its hunt ends at (src/data/hunt-grounds.js endsAtLevel, the row the server's catalogue is generated from) */
  const ends = reason === 'outgrown' && hunt ? (groundOfHunt(hunt) || {}).endsAtLevel : null;
  if (Number.isInteger(ends) && forfeit !== true) return t('summary.end_outgrown');
  return (forfeit === true && FORFEIT_WORDS[reason]) || endLabel(reason) || t('summary.end_plain');
}

/**
 * A HUNT THAT RAN OUT OF GOLD SAYS WHY, IN ITS OWN NUMBERS (post-patch audit 2026-11-18 B3: a solo Level 5 in the Sewer read "Gold reserve
 * reached" beside Gold +2,679 gp and Balance +871 gp; played on the local world, 680 gp of coins against 1,160 gp of store food took the purse
 * from 787 gp to the 300 gp reserve in 19 min, a real stop). What the store's supplies cost is the server's tally (its balance is coins plus
 * loot value less those supplies, so they are coins + loot value - balance), the coins are its tally too, and `floor` is the reserve the
 * server keeps (hunt-sections.js goldFloorOf). Loot is not gold until it is sold, so it is no part of the sum. Short of either number it
 * says the reserve alone, and short of that the plain label.
 */
export function goldOutWords(s, floor) {
  const reserve = Number.isSafeInteger(floor) && floor >= 0 ? gp(floor) : null;
  const kept = goldKeptOf(s);
  const gone = floor === 0;   // no reserve kept: the purse itself ran out
  if (reserve && kept && kept.spent > 0) return t(gone ? 'summary.end_gold_gone_why' : 'summary.end_gold_out_why', { spent: gp(kept.spent), coins: gp(kept.coins), floor: reserve });
  return reserve ? t(gone ? 'summary.end_gold_gone_floor' : 'summary.end_gold_out_floor', { floor: reserve }) : END_WORDS.gold_out;
}

/**
 * WHAT THE PURSE KEPT FROM A HUNT, from its server tally (`s`: a stored summary's, or the analyzer's hero view in that shape: gold = the coins,
 * lootValue, balance): the coins, what the store's supplies cost (the balance is coins + loot value - those supplies, so they are
 * coins + loot value - balance) and the difference, `net`. Loot is not gold until it is sold, so it is no part of it. Null when the tally
 * lacks any of the three (an older record): the cards then say Coins (../shell/result-block.js goldFig). The away card's reading too.
 */
export function goldKeptOf(s) {
  const coins = int(s && s.gold), loot = int(s && s.lootValue), balance = int(s && s.balance);
  if (coins === null || loot === null || balance === null) return null;
  const spent = Math.max(0, coins + loot - balance);
  return { coins, spent, net: coins - spent };
}

/** The new report's card of a hunt that stopped at its Gold Reserve: the setting by its name, as Chat says it (awkward moments A10: "the 300 gp you wanted
    to keep"); what the supplies cost stands under Net Profit there. A card with no reserve kept (`floor` 0) ran out of gold and stays as it is. */
export const reserveEnd = (s, floor) => (s.reason === 'gold_out' && floor !== 0 ? Object.assign({}, s, { reason: 'gold_reserve' }) : s);

/** A BOSS ROOM'S FALL BACK names its hero and monster, as a ground's does (report.fell_one); `fell`: the report's facts (hunt-report.js). */
export function fellWords([name, pm, monster]) {
  return t('summary.end_fell_at', { name: name || t('report.fell_hero'), pct: pm > 0 ? Math.max(1, Math.floor(pm / 10)) : 0, monster: (MONSTERS[monster] || {}).name || t('report.fell_monster') });
}

/** The boss a ground ended on, killed for the first time on this hunt (the Mill Cellar ends with the Gnawler): its name, or ''. */
const bossDown = (s) => {
  const id = s.reason === 'outgrown' && s.forfeit !== true && s.tally && Array.isArray(s.tally.first_kills) ? s.tally.first_kills.find((m) => MONSTERS[m] && MONSTERS[m].boss === true) : null;
  return id ? MONSTERS[id].name : '';
};

/** The end card's reason line. `msLeft`: the stamina the server says the hero has now, given only for the newest hunt with none running:
    out of stamina, the card says what it has rested back, so Hunt again is a decision and not a guess (panel 2026-11-01). */
export function reasonWords(s, hero, msLeft, floor) {
  const why = s.reason === 'gold_out' && s.forfeit !== true ? goldOutWords(s, floor)
    : s.reason === 'fell_back' && s.report && s.report.fell && s.forfeit !== true ? fellWords(s.report.fell)
    : bossDown(s) ? t('summary.end_boss_down', { boss: bossDown(s) })
    : s.reason ? endWords(s.reason, s.forfeit, s.by, hero, s.why, s.hunt) : t('summary.end_plain');
  if (s.reason !== 'stamina' || !Number.isFinite(msLeft)) return why;
  return t('summary.stamina_now', { why: why.replace(/\.$/, ''), left: hoursWords(msLeft) });
}

/* A tally's loot / supplies, whichever shape the server sent: {item: n}, [{item, count}] or {item: {own, store}}. */
function countPairs(v) {
  const out = [];
  if (Array.isArray(v)) for (const l of v) { if (isObj(l) && id(l.item) && num(l.count) !== null) out.push([l.item, l.count]); }
  else if (isObj(v)) for (const [k, n] of Object.entries(v)) if (id(k) && num(n) !== null) out.push([k, n]);
  return out;
}

/* Gear a hero can wear (ammo is a supply), or a Rare row somewhere (the Hunts page's own test): the finds worth a line of their own. */
const standout = (id) => { const it = ITEMS[id]; return !!(it && it.slot && it.slot !== 'ammo') || isRareItem(id) || isCache(id); };
/* a sealed cache leads (blind player 2026-12-20: two barrels came and nothing said so; 1438-ground-caches.sql) */
const isCache = (id) => !!(ITEMS[id] && ITEMS[id].type === 'cache');
const each = (r) => (Number.isFinite(r.value) && r.count > 0 ? r.value / r.count : -1);

/**
 * TOP LOOT, BEST FIRST (designer re-read 2026-11-11: Bones, Rat Tail and Wheat led by count, and the Iron Platebody and the Alpha
 * Fangs never got a line): gear and Rares first, a find that is Rare wherever it drops over everyday gear (play 2026-12-23: a night's Wasp
 * Sting sold for less than six Fine Bronze pieces, and the card keeps six), then the most each one is worth at the shop's bid (the server's, hunt-sections.js's
 * row value; a row the shop has no bid for comes after), then the most of it. Display order only.
 * @param {{item:string, count:number, value?:number|null}[]} rows
 * @returns {{item:string, count:number, value?:number|null}[]}
 */
export function rankLoot(rows) {
  return (rows || []).slice().sort((a, b) => (Number(isCache(b.item)) - Number(isCache(a.item))) || (standout(b.item) - standout(a.item)) || (Number(isRareOnly(b.item)) - Number(isRareOnly(a.item))) || (each(b) - each(a)) || (b.count - a.count) || (a.item < b.item ? -1 : a.item > b.item ? 1 : 0));
}

/** The gear and Rares in these rows, { item: count }: what the away stamp keeps of a hunt's finds. */
export const standoutsOf = (rows) => Object.fromEntries(rows.filter((l) => l.count > 0 && standout(l.item)).map((l) => [l.item, l.count]));

/** The best find in these rows when one stands out (gear or a Rare) past the counts `was` had (a stamp's), else null: the away card's line. */
export function bestFind(rows, was = {}) {
  const top = rankLoot(rows.filter((l) => l.count > (was[l.item] || 0)))[0];
  return top && standout(top.item) ? top.item : null;
}

/** Every find that stands out (gear or a Rare) past the counts `was` had, best first (rankLoot): the away card picks its Best find among
    them, the first one a hero can use or one that sells high (../shell/away-party.js bestOf). Item ids. */
export function findsOf(rows, was = {}) {
  return rankLoot(rows.filter((l) => l.count > (was[l.item] || 0) && standout(l.item))).map((l) => l.item);
}

/**
 * The hunt section's session, read tolerantly. Null when there is no session
 * or it is still open (`ended` false).
 */
export function endedSessionOf(cs) {
  const h = cs && typeof cs.read === 'function' ? cs.read('hunt') : null;
  if (!isObj(h)) return null;
  const s = isObj(h.session) ? h.session : h;
  const sid = typeof s.id === 'string' ? s.id : typeof s.session_id === 'string' ? s.session_id : typeof h.session_id === 'string' ? h.session_id : null;
  if (!sid) return null;
  const ended = h.ended === true || s.ended === true || s.phase === 'ended' || s.ended_at != null;
  const boss = bossHuntOf(cs, sid);
  const bag = [];
  if (Array.isArray(s.bag)) {
    for (const b of s.bag.slice(0, 64)) if (isObj(b) && id(b.item) && int(b.loaded) !== null && b.loaded > 0) bag.push([b.item, b.loaded, b.essential === true ? 1 : 0]);
  }
  return {
    id: sid.slice(0, 64), ended,
    hunt: id(s.hunt) || id(s.hunt_id) || id(h.hunt_id),
    reason: endReasonOf(cs, sid, typeof s.end_reason === 'string' ? s.end_reason : typeof h.end_reason === 'string' ? h.end_reason : null),
    /* THE WORLD BOSS'S EVENT POINTS this hunt earned the account, the server's; null for any other hunt */
    points: boss ? boss.points : null,
    /* The server says the hunt's last window was forfeited (hr_hunt_view `forfeit`). */
    forfeit: s.forfeit === true,
    /* LEAVE TOGETHER: the member whose end sent this hero home (hr_hunt_view `end_by`), or null. */
    by: typeof s.end_by === 'string' && s.end_by.trim() ? s.end_by.trim().slice(0, 40) : null,
    /* What ended that member (hr_hunt_view `end_by_why`), or null. */
    why: typeof s.end_by_why === 'string' ? s.end_by_why : null,
    /* WHO ELSE HAD GONE HOME BY THEN (1913-party-fall-together.sql hr_hunt_view `party_ends`): [name, why, ms hunted, when], in order; none from an older server */
    ends: Array.isArray(s.party_ends) ? s.party_ends.filter(isObj).map((e) => [e.name, e.why, e.ms, e.at]) : [],
    /* A LEAVE ITS PARTY'S LEADER MADE (1124-removed-by.sql): that leader's hero, the hunt section's `removed_by`, else null. */
    removedBy: typeof h.removed_by === 'string' && h.removed_by.trim() ? h.removed_by.trim().slice(0, 40) : null,
    preset: int(s.preset), hoursLimit: int(s.hours_limit),
    enteredMs: ms(s.entered_at), endedMs: ms(s.ended_at), bag,
    tally: isObj(s.tally) ? s.tally : null,
    died: int(isObj(s.tally) ? s.tally.deaths : null),
    /* ON THE DANGER SCALE (1057-danger-falls.sql hr_hunt_view): the Risk and step the hunt stood at as it ended, or null (open, or a hunt off the scale) */
    riskEnd: id(s.risk_end), dangerEnd: int(s.danger_end),
    /* A called fight's record, the server's (hunt_session_tally.fight): the losing line reads it. */
    fight: isObj(s.tally) && isObj(s.tally.fight) ? s.tally.fight : null,
    /* A Call out series, the server's count and bill (hr_hunt_view `call`), or null. */
    call: callOf(s.call),
    /* THE RESERVE THAT ENDED IT (QA pass 7): a gold_out hunt keeps the server's reserve as it stood when this card was recorded, so a later
       change of the setting never rewrites why it ended (the end card, the away card and Needs you read it here, sessionFloorOf) */
    floor: (typeof s.end_reason === 'string' ? s.end_reason : h.end_reason) === 'gold_out' ? goldFloorOf(cs) : null,
  };
}

/**
 * A TRAINING SESSION'S CARD (designer's coherence pass 2026-11-15, walk row 5: an hour at the yard read "Monsters 0, Level XP 0, Gold 0"
 * and left out the Defense it gave and the 176 g it cost). For a session on a training ground: the skill, its XP (the server's last
 * stop for this session, else the session's own tally), and from that last stop the gold its fee rows took and the skill's level before
 * and after. Null for a hunt. `stop`: training-sections.js lastStop, or null. Pure.
 * @returns {{skill: string, xp: number|null, fee: number|null, from: number|null, to: number|null}|null}
 */
export function trainingCard(s, stop) {
  const tr = s && s.hunt ? trainedBy(s.hunt) : null;
  if (!tr) return null;
  const xp = s.tally && isObj(s.tally.xp) ? num(s.tally.xp[tr.skill]) : null;
  const mine = stop && stop.session === s.id && stop.skill === tr.skill ? stop : null;
  return { skill: tr.skill, xp: mine && mine.xp !== null ? mine.xp : xp === null ? null : Math.floor(xp),
    fee: mine ? mine.paid : null, from: mine ? mine.from : null, to: mine ? mine.level : null };
}

/**
 * A stored training card the server's last stop has caught up with (the `training` section can land after the `hunt` one that
 * ended it): the card with the stop's fee and levels, or null when there is nothing to fill. Pure.
 */
export function withTrainingStop(summary, stop) {
  const tr = summary && summary.train;
  if (!tr || tr.fee !== null || !stop || stop.session !== summary.id || stop.skill !== tr.skill || stop.paid === null) return null;
  return Object.assign({}, summary, { train: { skill: tr.skill, xp: stop.xp !== null ? stop.xp : tr.xp, fee: stop.paid, from: stop.from, to: stop.level } });
}

/**
 * A CARD STORED BEFORE ITS LOOT LANDED (QA pass 15 B: a party member's Rat King card read no Top loot though the ledger paid it Bones): the
 * card is made from the envelope that first says the hunt ended, and a boss's drop can come in the next one. When the server's analyzer of
 * THIS session (its `session.id`) lists loot the stored card has none of, the card takes the server's rows, ranked as buildSummary ranks them.
 * The card with them, or null when nothing is owed. Pure.
 */
export function withLateLoot(summary, an) {
  const hero = an && an.hero;
  if (!summary || summary.train || (summary.loot && summary.loot.length) || !hero || !an.session || an.session.id !== summary.id) return null;
  const loot = rankLoot(hero.loot.filter((l) => id(l.item) && num(l.count) !== null && l.count > 0)).map((l) => [l.item, l.count]);
  if (!loot.length) return null;
  return sanitizeSummary(Object.assign({}, summary, { loot, lootValue: hero.lootValue ?? summary.lootValue ?? null }));
}

/**
 * IS THE HUNT STILL AT ITS START? The server's tally of this session has paid no kill and no Level XP yet (none at all before its first
 * settle), so the Level and skill levels the server states now are the ones the hunt began at. Pure.
 */
export function atStart(s) {
  const paid = s && isObj(s.tally) ? s.tally : {};
  const xp = isObj(paid.xp) ? num(paid.xp.level) : num(paid.xp);
  return !!s && !s.ended && !(int(paid.kills) > 0) && !(xp > 0);
}

/**
 * THE LEVEL LINE (UI audit 2026-11-18 #1: a 6 h hunt never said "Level 5 to 8"), from TWO SERVER ANSWERS, never this build's curve
 * (item-sections.js skillLevelsOf: the class lane/c-level-from-server closed): `start` the stamp of the server's Level and skill
 * levels taken while the session was at its start (atStart; residue `huntStart`), `lv` the server's Level block now (character-sections.js
 * levelOf), `levels` the server's skill levels now (skillLevelsOf). `trained`: the skills the session's tally paid XP to, the only
 * skills the line names (a bench after the hunt is not the hunt's). A stamp of another session gives no `from`. Pure.
 * @returns {{lvFrom: number|null, lvTo: number|null, ups: [string, number, number][]}}
 */
export function levelLine(sessionId, start, lv, levels, trained) {
  const mine = isObj(start) && start.s === sessionId ? start : null;
  const lvTo = lv && Number.isSafeInteger(lv.level) && lv.level >= 1 ? lv.level : null;
  const lvFrom = mine && lvTo !== null && Number.isSafeInteger(mine.lv) && mine.lv >= 1 ? mine.lv : null;
  /** @type {[string, number, number][]} */
  const ups = [];
  for (const sk of Array.isArray(trained) ? trained : []) {
    const was = mine && isObj(mine.sk) ? int(mine.sk[sk]) : null, now = isObj(levels) && isObj(levels[sk]) ? int(levels[sk].level) : null;
    if (was !== null && now !== null && now > was) ups.push([sk, was, now]);
  }
  return { lvFrom, lvTo, ups: ups.sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]) || (a[0] < b[0] ? -1 : 1)) };
}

/**
 * THE STANDING LINE (the faction QA 2026-11-19 #9: "11 h of standing earned in one hunt does not appear on its summary"), from TWO
 * SERVER ANSWERS: `start` the stamp's standing per side (residue `huntStart.fx`, taken at the hunt's start), `now` the `factions`
 * section's standing per side at its end. Each side the hunt raised, [side, ms gained], the larger first; none for a stamp of another
 * session or a hero with no section. Display only: nothing reads it but the card. Pure.
 * @returns {[string, number][]}
 */
export function standingLine(sessionId, start, now) {
  const was = isObj(start) && start.s === sessionId && isObj(start.fx) ? start.fx : null;
  if (!was || !isObj(now)) return [];
  /** @type {[string, number][]} */
  const out = [];
  for (const [side, ms] of Object.entries(now)) {
    const from = Number.isSafeInteger(was[side]) ? was[side] : null;
    if (ID.test(side) && from !== null && Number.isSafeInteger(ms) && ms > from) out.push([side, ms - from]);
  }
  return out.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

/** The skills a session's tally paid XP to (its `xp` keys but the Level's), or the analyzer's training rows. Pure. */
export function trainedIn(s, an) {
  const xp = s && isObj(s.tally) && isObj(s.tally.xp) ? s.tally.xp : null;
  if (xp) return Object.keys(xp).filter((k) => k !== 'level' && ID.test(k) && num(xp[k]) > 0);
  return an && an.hero && Array.isArray(an.hero.training) ? an.hero.training.map((r) => r.skill).filter((k) => typeof k === 'string' && ID.test(k)) : [];
}

/**
 * The summary record for an ended session.
 * @param {object} s         endedSessionOf(cs)
 * @param {object|null} an   analyzerOf(cs) (hunt-sections.js) or null
 * @param {string[]} deaths  the death explanations' headlines (death-explain.js)
 * @param {string|null} [role]  this hero's role, for a called fight's losing line
 * @param {object|null} [stop]  the `training` section's last stop (training-sections.js), for a training session's card
 * @param {{lvFrom: number|null, lvTo: number|null, ups: [string, number, number][], standing?: [string, number][]}|null} [line]  levelLine's
 *   (and standingLine's `standing`), for a hunt's card
 * @param {object|null} [report]  the hunt report's facts (./hunt-report.js reportFacts), from the server's counters, or null
 * @param {(string|null)[]|null} [roles]  the roles of the party that fought, for a called fight's losing line
 */
export function buildSummary(s, an, deaths, role, stop, line, report, roles) {
  const train = trainingCard(s, stop || null);
  /* a training session pays no kill, Level XP, coin or loot and spends no supply: its card is the skill, never a row of zeros */
  if (train) {
    const dur = an && an.sessionMs !== null && an.sessionMs !== undefined ? an.sessionMs
      : s.enteredMs !== null && s.endedMs !== null ? Math.max(0, s.endedMs - s.enteredMs) : null;
    return sanitizeSummary({ id: s.id, hunt: s.hunt, at: s.endedMs, reason: s.reason, forfeit: s.forfeit === true, ms: dur,
      preset: s.preset, hoursLimit: s.hoursLimit, bag: [], loot: [], supplies: [], deaths: [], train });
  }
  const hero = an && an.hero;
  const ph = hero && hero.perHour ? hero.perHour : null;
  const tl = s.tally || {};
  const dur = an && an.sessionMs !== null && an.sessionMs !== undefined ? an.sessionMs
    : s.enteredMs !== null && s.endedMs !== null ? Math.max(0, s.endedMs - s.enteredMs) : null;
  const loot = rankLoot(hero ? hero.loot.filter((l) => id(l.item) && num(l.count) !== null) : countPairs(tl.loot).map(([item, count]) => ({ item, count })))
    .map((l) => [l.item, l.count]);
  const supplies = hero ? hero.supplies.filter((x) => id(x.item) && num(x.count) !== null).map((x) => [x.item, x.source, x.count])
    : countPairs(tl.supplies).map(([item, n]) => [item, 'own', n]);
  return sanitizeSummary({
    /* `by`: who ended it, the member whose end sent this hero home or, on a `left` end, the leader's hero that removed it */
    id: s.id, hunt: s.hunt, at: s.endedMs, reason: s.reason, forfeit: s.forfeit === true, by: s.by || (s.reason === 'left' && s.removedBy) || null, why: s.why || null, ends: s.ends, ms: dur,
    /* `xp` is LEVEL XP only (the tally's `level` key), never Level plus training (Tyler 2026-10-22). */
    kills: hero ? hero.kills : int(tl.kills), xp: hero ? hero.levelXp : isObj(tl.xp) ? num(tl.xp.level) : num(tl.xp), gold: hero ? hero.gold : num(tl.coins),
    /* `gold` is coin received (the server's coins); the loot's shop price is its own line (Brannoc 10-22). */
    lootValue: hero ? hero.lootValue : null,
    /* The hunt's BALANCE, the server's own (coins + loot value - store supplies): it is there from the first kill,
       where the per-hour figure waits for 10 minutes (core-loop play 2026-10-30: a first 4-minute hunt read "–"). */
    balance: hero ? hero.balance : null,
    /* Per hour, the server's (hr_hunt_stats_of per_hour): balance for every character; Level XP with no party or solo bonus
       only when the server sent it (premium: the basic analyzer carries no raw_xp). Never divided here. */
    balanceH: ph ? ph.balance : null, rawXpH: ph ? ph.rawLevelXp : null,
    /* Level XP an hour, the server's (per_hour.xp, sent once the hunt is rated): the end card's figure under the Level XP. */
    xpH: ph ? ph.levelXp : null,
    /* THE GOLD AN HOUR EARNED (lane/gold-per-hour), the server's: coins and loot an hour (per_hour.gold, the wage's own measure, before
       supplies) and the store supplies an hour (per_hour.waste). The report's earned line beside the Hunts window's estimate. */
    goldH: ph ? ph.goldAndLoot : null, wasteH: ph ? ph.waste : null,
    /* THE LEVEL LINE (levelLine): the Level the hunt began at and ended at, and the skills it raised, each the server's. */
    lvFrom: line ? line.lvFrom : null, lvTo: line ? line.lvTo : null, ups: line ? line.ups : [],
    standing: line && Array.isArray(line.standing) ? line.standing : [],
    died: s.died, loot, stored: countPairs(tl.stored), supplies,
    /* 1532-hunt-report-numbers.sql: the hero's own damage dealt, healing done and damage taken, and the creatures it had never killed before */
    dealt: int(tl.dealt), healed: int(tl.healed), taken: int(tl.taken), first: Array.isArray(tl.first_kills) ? tl.first_kills : [],
    preset: s.preset, hoursLimit: s.hoursLimit, bag: s.bag, deaths,
    loss: lossLine({ hunt: s.hunt, reason: s.reason, fight: s.fight || null, role: role || null, roles: roles || null }),
    series: seriesLine(s.call || null),
    report: report || null, points: s.points,
    floor: Number.isSafeInteger(s.floor) ? s.floor : null,
  });
}

/** The card's and the history's name for a hunt: its ground. */
export function groundTitle(s) {
  return s && s.hunt && HUNT_INDEX[s.hunt] ? HUNT_INDEX[s.hunt].name : t('battle.hunt');
}

/** The list with `summary` first (replacing the same session id), bounded. */
export function withSummary(list, summary) {
  const rest = (Array.isArray(list) ? list : []).filter((x) => x.id !== summary.id);
  return sanitizeSummaries([summary, ...rest]);
}

/** An EARLIER hunt's card, recorded after a newer session took the envelope (summary-recorder.js recordPast): placed by the server's end
    time in the newest-first list, never ahead of a card that ended after it; with no end time, last. Bounded. */
export function withPastSummary(list, summary) {
  const rest = (Array.isArray(list) ? list : []).filter((x) => x.id !== summary.id);
  const i = Number.isFinite(summary.at) ? rest.findIndex((x) => Number.isFinite(x.at) && x.at < summary.at) : -1;
  return sanitizeSummaries(i < 0 ? [...rest, summary] : [...rest.slice(0, i), summary, ...rest.slice(i)]);
}

/**
 * The ONE hr_hunt_enter argument set that puts the same hunt back on: the same
 * ground, preset, limits and bag. The party is the server's (the character's
 * current party); the server checks stock, stamina and the ground again.
 * @returns {{hunt: string, bag: {item: string, qty: number, essential?: boolean}[], preset: number, hours: number|null}|null}
 */
export function huntAgainOf(summary) {
  /* A boss room has one door, its press on the ground's page (a call's fee or a hall's key: src/data/boss-halls.js): no free way back. */
  if (!summary || !summary.hunt || summary.preset === null || roomOfHunt(summary.hunt)) return null;
  /* ...and training has its own, the Training window's Start (hr_training_start): never an hr_hunt_enter */
  if (trainedBy(summary.hunt)) return null;
  /* ...and a world boss's or a clan boss's room has its own, his panel's Enter (world_boss_only or clan_boss_only from every other) */
  if (isEventRoom(summary.hunt)) return null;
  /* ...and a ground this hero outgrew has none: the server refuses it (2027-05-28-cellar-outgrown.sql), and the card's Next ground row is the way on */
  if (summary.reason === 'outgrown') return null;
  return {
    hunt: summary.hunt, preset: summary.preset, hours: summary.hoursLimit,
    bag: summary.bag.map(([item, qty, ess]) => (ess ? { item, qty, essential: true } : { item, qty })),
  };
}

/**
 * WHAT HUNT AGAIN MAY DO IN A PARTY (the LEADER chooses the hunt, Tyler 2026-10-20; friends' panel 2026-11-01: a member's Hunt again set out
 * with no leader action, where Enter said "Your party leader picks the hunt and starts it"). `party`: partyMembershipOf, null for a lone hero.
 *   { how: 'enter' }  this hero alone: no party, or back into the hunt its party is on now (the ground the leader chose)
 *   { how: 'party' }  the leader, nobody out: the party's Start, everyone walks in
 *   { how: null, why } off, and why. Display only: the server checks every intent (a member's own hr_hunt_enter is not refused yet).
 */
/** The way in's word for a seat its party hunts without (`party`): "Rejoin" when the server says the seat came home from that hunt (its
    `ended`, 1093-party-rule.sql), "Join" for one that never went (QA pass 14: a hero new to the party read "Rejoin"). A text key. Pure.
    Hunts' Enter, the party panel's seat and the summary's press back in (QA pass 15: it read "Hunt again" beside the seat's "Rejoin") say it. */
export function rejoinWord(party) {
  const mine = party ? party.seats.find((s) => s.seat === party.me) : null;
  return mine && mine.ended ? 'hunts.rejoin' : 'hunts.join';
}

/** Hunt again's word for `route` (againRoute): back into the hunt its party is still on, the seat's own Rejoin or Join, as the party panel's seat
    and Hunts' Enter say it (QA pass 15: the summary read "Hunt again" beside the seat's "Rejoin"); else Hunt again. A text key. Pure. */
export function againWord(party, route) {
  return party && route && route.how === 'enter' ? rejoinWord(party) : 'controls.hunt_again';
}

export function againRoute(party, hunt) {
  if (!party) return { how: 'enter', why: '' };
  if (party.seats.some((s) => s.seat !== party.me && s.hunting)) {
    return party.hunt === hunt ? { how: 'enter', why: '' } : { how: null, why: t('summary.again_elsewhere') };
  }
  /* `led`: a member whose leader starts the party (the end card asks ownPartyOf whether that leader is this account's own hero) */
  return party.isLeader ? { how: 'party', why: '' } : { how: null, why: t('summary.again_leader'), led: true };
}

/**
 * Hunt again with what the bag holds NOW (`pack`: hunt-list.js packFor, Enter's own), never the old hunt's loaded counts:
 * the supplies it ate are gone, so the old counts were refused as "You no longer have that many." while Enter went in
 * at once (blind playtest 2026-10-31). What stays the old hunt's: the ground, the set, the limits, its essential marks.
 */
export function againWithBag(args, pack) {
  const essential = new Set(args.bag.filter((l) => l.essential === true).map((l) => l.item));
  return Object.assign({}, args, { bag: pack.map((l) => (essential.has(l.item) ? { item: l.item, qty: l.qty, essential: true } : { item: l.item, qty: l.qty })) });
}

/**
 * A hero's last-seen vitals and the event buffer for one character's current
 * hunt. `names.name(u)` / `names.isHero(u)` resolve at arrival (the pose
 * forgets a unit once it is gone). An event id counts once; the buffer is the
 * newest `max` events only.
 * @param {{max?: number, names: {name: (u: number) => string, isHero: (u: number) => boolean}}} o
 */
export function createRecorder(o) {
  const max = o.max || 600;
  const seen = new Set();
  let events = [];
  return {
    /** @returns {boolean} true when the event was new */
    add(ev, vitalsOf) {
      if (!ev || typeof ev.type !== 'string') return false;
      const key = ev.key !== undefined ? 'k:' + ev.key : ev.id !== undefined ? 'i:' + ev.id : null;
      if (key === null || seen.has(key)) return false;
      seen.add(key);
      const row = Object.assign({}, ev, { an: Number.isInteger(ev.u) ? o.names.name(ev.u) : undefined, tn: Number.isInteger(ev.t) ? o.names.name(ev.t) : undefined });
      if (ev.type === 'death' && typeof vitalsOf === 'function') row.vitals = vitalsOf(ev.u);
      events.push(row);
      if (events.length > max) {
        const cut = events.splice(0, events.length - max);
        for (const c of cut) seen.delete(c.key !== undefined ? 'k:' + c.key : 'i:' + c.id);
      }
      return true;
    },
    events: () => events,
    reset() { events = []; seen.clear(); },
  };
}
