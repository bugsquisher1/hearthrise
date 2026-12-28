// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-list.js — THE HUNTS A PLAYER CAN GO TO, AND WHAT TO CARRY.
//
// PURE. The Hunts window (src/shell/windows/hunts.js) draws one line per hunt
// ground row (src/data/hunt-grounds.js) joined to its hunt row (hunts.js): a
// new ground is a data row and shows up here with nothing else to edit.
//   huntRows()          [{ hunt, name, theme, band, heroes, packs, packMin,
//                          packMax, respawnS, boss }] in band order
//   packWords(row, n)   "6 packs of 7 · respawns every 60 seconds": `n` a pull size, the room as built at 0 or none
//   bandWords(row, lv)  "Level 1 to 8" (+ ", you are 3" when known)
//   adviceOf(cs)         THE ONE RECOMMENDATION for this hero or its party, off the server's own numbers
//   recommendation(levels, rows, pays)  the same, from what it is handed
//   freshGround(levels, rows, pays, usual, hunted)  a ground this hero has never hunted that is as good a trip as the usual pick, or null
//   provenGround(levels, rows, usual, est, bests, party)  the ground this company's own records say pays it most, or null where they can't say
//   pickOf(advice)      the ground marked Recommended: the proven one, else the usual pick
//   nextGroundFrom(hunt, advice)  the advice's ground when it is a step up from `hunt` (the summary's Next ground)
//   packFor(bag)        what the hunt carries: the bag's own hunt supplies,
//                        every stack, at most the server's line cap
//   bestWords(b, hunt), bestLine(b, hunt)  this hero's best recorded hour on the ground, on its page and on its line; '' before there is one.
//                        Never an estimate (owner 2026-12-22)
//   fitWords(row, lv)   the list line's band against the Level, and its tone
// Nothing here is a gate: the server checks the band, the stamina and the
// stock when the player presses Enter, and says why it refuses.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_GROUNDS, underFloorSharePm, groundOfHunt } from '../data/hunt-grounds.js';
import { PARTY } from '../data/party.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { MONSTERS } from '../data/monsters.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { SUPPLIES, healerWanted } from '../data/supplies.js';
import { SESSION_LIMITS } from '../data/hunt-sessions.js';
import { levelOf } from '../session/character-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { paysOf, estimateOf } from '../session/gold-estimate-sections.js';
import { dangerOf } from '../session/danger-sections.js';
import { huntOf, huntBestsOf } from '../session/hunt-sections.js';
import { levelDeathShare, levelDeathLoss } from '../core/action-rules.js';
import { whole, gold, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';

const PACK_QTY_MAX = 100000;
/* A line of several labels: each on its own line (the warning keeps line breaks, windows.css). */
const LINES = '\n';

/**
 * "The Barrow Knights here hit harder than food can keep up with. Bring a Healer. …" for a ground whose bag guide says a hero fighting
 * this way at this Level is measured to need one (supplies.js healerWanted), or ''. `healed`: the hero is a Healer or its party has one.
 * The monster named is the ground's hardest hitter, from its own rows (the highest Level among its spawns). Never a gate.
 */
export function healerNote(hunt, level, discipline, healed) {
  if (healed || !healerWanted(hunt, Number.isInteger(level) ? level : null, discipline)) return '';
  const h = HUNT_INDEX[hunt];
  const top = h ? h.spawns.map((s) => MONSTERS[s.monster]).filter((m) => m && m.boss !== true).sort((a, b) => (b.level || 0) - (a.level || 0))[0] : null;
  return top ? t('hunts.wants_healer', { monster: top.name }) : '';
}

/** THE LEVELS A HERO HUNTS `huntId` AT, as every screen says them: its band (hunts.js) with the top under the ground's exit (hunt-grounds.js
    endsAtLevel: the Mill Cellar's hunt ends at Level 5, so it reads 1 to 4), or null for no such hunt. The Hunts list, the Book's ground pages,
    the Chronicle and a monster's homes read this one answer (retention dive 2026-11-20: the Book said 1 to 8 while Hunts said 1 to 4). Here,
    not in hunt-grounds.js, so a display rule never moves the edge's bundle. */
export function shownBand(huntId) {
  const h = HUNT_INDEX[huntId];
  if (!h || !Array.isArray(h.band)) return null;
  const g = groundOfHunt(huntId);
  return g && Number.isInteger(g.endsAtLevel) ? [h.band[0], Math.min(h.band[1], g.endsAtLevel - 1)] : h.band.slice();
}

/** The Level a ground shuts its door at for a hero alone, or with a party of two or more (hunt-grounds.js partyEndsAtLevel), or null for none. */
export function exitLevel(ground, party) {
  if (!ground || !Number.isInteger(ground.endsAtLevel)) return null;
  return party && Number.isInteger(ground.partyEndsAtLevel) ? ground.partyEndsAtLevel : ground.endsAtLevel;
}

/** WHAT A GROUND IS GREAT FOR: { pays: 'xp' | 'gold', words (the trade, in a sentence), share ("+15% Level XP, −15% Gold") } on one that leans
    (src/data/ground-rates.js xpPm), or null on an even one. Read off the row the engine pays by, never typed. The icon in its corner: windows/ground-pays.js. */
export function leanOf(huntId) {
  const pm = (DANGER_GROUNDS[huntId] || {}).xpPm;
  if (!Number.isInteger(pm) || pm === 1000) return null;
  const v = { pct: Math.abs(pm - 1000) / 10 };
  return pm > 1000 ? { pays: 'xp', words: t('hunts.lean_xp'), share: t('hunts.lean_xp_tip', v) } : { pays: 'gold', words: t('hunts.lean_gold'), share: t('hunts.lean_gold_tip', v) };
}

/** One line per hunt ground, lowest band first (ties by name). */
export function huntRows() {
  const out = [];
  for (const g of Object.values(HUNT_GROUNDS)) {
    const h = HUNT_INDEX[g.hunt];
    /* a staged hunt (hunts.js `staged`: built, art pending) is never listed; the server refuses it too */
    if (!h || h.staged === true) continue;
    const sizes = g.pockets.map((p) => p.spawns.length);
    out.push({
      /* A GROUND WITH AN EXIT (hunt-grounds.js endsAtLevel: the Mill Cellar's hunt ends at Level 5): its band's top reads the Level under the
         exit, so the list, the advice and the summary's next ground never hold a Level the server would refuse it at. */
      hunt: g.hunt, name: h.name, theme: h.theme || '',
      band: shownBand(g.hunt),
      endsAt: exitLevel(g, false), partyEndsAt: exitLevel(g, true),
      /* WHO MAY COME is the server's party size on every ground, never the ground's start tiles: two tiles read "up to 1 more"
         on the Thicket while the server walked in four (panel 2026-11-01; heroes past the tiles stand beside them). */
      heroes: PARTY.maxSize,
      /* the tutorial's own hunt (the Mill Cellar's rooms): on the list and the map, never a pick anything recommends (Tyler 2026-12-25) */
      tutorial: g.rooms === true,
      packs: g.pockets.length, packMin: Math.min(...sizes), packMax: Math.max(...sizes),
      respawnS: Math.round(g.respawnMs / 1000),
      boss: g.pockets.some((p) => p.spawns.some((s) => MONSTERS[s.monster] && MONSTERS[s.monster].boss === true)),
    });
  }
  return out.sort((a, b) => a.band[0] - b.band[0] || (a.name < b.name ? -1 : 1));
}

/**
 * How crowded a ground is, in words: its packs, their size, the boss, the respawn. `n` is the
 * pull size (every pack holds n), 0 or unknown = the room as built.
 */
export function packWords(r, n) {
  const built = r.packMin === r.packMax ? String(r.packMin) : t('hunts.pack_range', { min: r.packMin, max: r.packMax });
  const picked = Number.isInteger(n) && n > 0;
  return t(r.boss ? 'hunts.packs_boss' : 'hunts.packs', { count: r.packs, size: picked ? n : built, secs: r.respawnS });
}

/** The ground's level band in words, and where the character stands when its level is known. */
export function bandWords(r, level) {
  return Number.isInteger(level) ? t('hunts.band_you', { lo: r.band[0], hi: r.band[1], level }) : t('hunts.band', { lo: r.band[0], hi: r.band[1] });
}

/** Words on a hunt ABOVE the character's level, or null. The floor is only ever a warning (Tyler 2026-11-04 UTC: "big risks should include warnings
    but should allow the player to take them"): any hero may walk into any ground, and these words say what it is risking. Display only: the first
    press of Enter arms "Enter anyway" (hunts.js), and that one confirm is all that stands between a hero and a ground. */
/* THE MONSTERS ARE SIMPLY STRONGER (Tyler 2026-11-04: "it's inherent in the game, not a penalty driven system"): nothing in the fight reads a hero's Level against the ground. The claims are played on the
   real engine (tests/hunt-core/first-week-bands.mjs above-your-level-words), so a balance change that makes one false turns it red. */
export const ABOVE_LEVEL_WORDS = t('hunts.above_level');
/* FAR under a floor: the words and the list line lean harder. Display only. */
export const FAR_UNDER_LEVELS = 10;
const FAR_WORDS = t('hunts.far_above_level');
/* A FAR GROUND LOSES GOLD (QA pass 11 F2, and pass 12: one rule of Levels under was wrong on ground after ground, a Level 30 on Steady at the Barrows
   read "loses gold" and made it). EACH GROUND'S OWN LINES, MEASURED on the real engine at 13 steps (12-targets section 22: a lone hammer, bow, mage and
   shield and the starter four, the bar a new hero is given and a veteran's, 1 h x 2 seeds, 700 cells, store uses at the server's price; again on the Level's food, 12-targets 22.8), in Levels
   under the entry, [Steady loses, Careful loses, Careful can lose]: every cell from there down lost gold; from "can lose" some did. 0: never. On Steady
   any ground can lose from FAR_UNDER_LEVELS. tests/far-ground.mjs plays cells of it. A ground with no row can lose (nothing measured promises pay).
   Hask's Ford measured again on its 40-52 re-cut (lane/v0312-grounds, 2026-12-14, the same 280 cells from its floor 555): Steady every cell lost
   from 23 under (at 20 a veteran's hammer made 301), Careful never every cell, Careful some from 11 (10 under: 0 of 10 lost). The Icehouse (45, 220 cells) and the Ash Gardens (90, 260) measured as they
   open (2026-12-17, tools/balance-program/redesign/far-gold-lines.mjs): at 13 under some Steady cells still paid, at 16 none did.
   The six from the Tanyards to Gallowgate (260 cells each, 2026-12-18, the same tool, no death). Bellstone Cut (24, 140 cells from its floor 80, hpPm 1450,
   topStep 190, lane/levels-19-31 2026-12-17): Steady never every cell (23 under: 7 of 10 lost), Careful never every cell, Careful some from 18 (16 under: 0 of 10 lost). From the Slake on again 2026-12-27.
   Krell's Hold again as packs rest round their room (2026-12-27, 260 cells): Careful every cell from 30 under (at 27 a veteran's hammer made 99). */
export const LOSES_GOLD_UNDER = Object.freeze({ mosslight_glade: [0, 0, 13], coppercap_warrens: [16, 27, 10], hasks_ford: [23, 0, 11], the_slake: [23, 25, 23],
  muster_barrows: [23, 0, 10], pyre_field: [18, 25, 10], krells_hold: [18, 30, 16], the_icehouse: [16, 30, 11], ash_gardens: [23, 35, 10],
  the_tanyards: [23, 35, 10], lime_kilns: [23, 35, 10], sallow_moss: [25, 35, 10], cobalt_delvings: [30, 60, 10], charwood: [27, 35, 10], gallowgate: [27, 45, 10],
  bellstone_cut: [0, 0, 18], wickstead: [0, 0, 0],
  quickthorn_maze: [0, 0, 0], greenfire_smelter: [20, 27, 10],
  hobbs_fell: [23, 0, 10] });
/* Careful and Steady fall back before a death (CLAUDE.md §6): no line may threaten one on them. */
const safeRisk = (risk) => risk === 'careful' || risk === 'steady';
/** The line on what a ground above the hero means on its Risk: the risk and the loot on Bold (and unread), the kills on Careful and Steady
    (lane/qa9-far, 12-targets 11: under the entry every blow lands weaker, so far under it a safe hunt kills little and pays little). Pure. */
export function aboveWords(r, level, risk) {
  const gap = Number.isInteger(level) ? r.band[0] - level : 0, far = gap >= FAR_UNDER_LEVELS;
  if (!safeRisk(risk)) return far ? FAR_WORDS : ABOVE_LEVEL_WORDS;
  if (!far) return t('hunts.above_level_safe');
  const [steady, careful, may] = LOSES_GOLD_UNDER[r.hunt] || [0, 0, 1], sure = risk === 'steady' ? steady : careful;
  return t(sure && gap >= sure ? 'hunts.far_loses_gold' : may && (risk === 'steady' || gap >= may) ? 'hunts.far_may_lose' : 'hunts.far_above_safe');
}
/** cutPermille: the share of a death's XP loss the held Blessings remove, the server's (item-sections.js blessingsOf permille, hr_blessing_view);
    0 or absent says the unblessed share (designer re-read 2026-11-11: "lose 6%" with 3 of 3 on, where a death took 1.5%).
    risk: the server's stance; Careful and Steady fall back before a death (CLAUDE.md §6), so on them the death line is left out. */
export function rangeWords(r, level, cutPermille, risk, levelXp, others) {
  if (!Number.isInteger(level) || level >= r.band[0]) return null;
  const gap = r.band[0] - level;
  const safe = safeRisk(risk), die = worstDieWords(level, cutPermille, levelXp, others);
  return [t('hunts.range_under', { count: gap }), aboveWords(r, level, risk),
    safe ? '' : die].filter(Boolean).join(LINES);
}

/** WHAT ONE DEATH TAKES, as a label: the one line for every place that says it (a ground on Bold, a boss room: room-death.js). Arguments as rangeWords'. Pure. */
export function dieWords(level, cutPermille, levelXp) {
  const cut = Number.isInteger(cutPermille) && cutPermille > 0 ? Math.min(1000, cutPermille) : 0;
  /* one decimal at most: 6% x (1 - 750/1000) = 1.5%. The share a death takes at THIS Level (lane/level-costs: the lesser of the share
     and the hours, src/core/action-rules.js levelDeathShare), so past Level 63 the line says the smaller share the hours make */
  const full = levelDeathShare(level) * 100;
  const loss = Math.round(full * (1000 - cut) / 100) / 10;
  /* QA pass 2: with the hero's server Level XP, the line says the XP the engine's own rule takes (levelDeathLoss, the death notice's
     unit), cut as the server cuts it (hr_blessing_take: loss - floor(loss x permille / 1000)), not a share the player cannot check */
  const xp = Number.isInteger(levelXp) && levelXp >= 0 ? deathXpPreview(levelXp, cut) : null;
  /* a hero at the foot of Level 1 has no Level XP to lose (QA pass 9 F8: "Death: about −0 Level XP") */
  return xp === 0 ? t('hunts.range_die_none') : xp !== null ? (cut ? t('hunts.range_die_xp_blessed', { xp: whole(xp) }) : t('hunts.range_die_xp', { xp: whole(xp) }))
    : cut ? t('hunts.range_die_blessed', { loss }) : t('hunts.range_die', { loss });
}

/** The same for another hero of the party, by its name, from its own Level XP. Pure. */
export function seatDieWords(name, cutPermille, levelXp) {
  const xp = deathXpPreview(levelXp, cutPermille);
  return xp === 0 ? t('hunts.seat_die_none', { name }) : t(cutPermille > 0 ? 'hunts.seat_die_blessed' : 'hunts.seat_die', { name, xp: whole(xp) });
}

/** THE DEAREST DEATH OF THE PARTY (2026-12-18: the leader's blessed 22,421 stood over a recruit with no Blessing who lost 44,848): `others` are this
    account's other heroes going ([{ name, xp, cut }], go-ask.js stakesOf). One of them that would lose more than this hero is the line, by name. Pure. */
export function worstDieWords(level, cutPermille, levelXp, others) {
  const mine = Number.isInteger(levelXp) && levelXp >= 0 ? deathXpPreview(levelXp, cutPermille) : null;
  const loss = (o) => deathXpPreview(o.xp, o.cut);
  const worst = mine === null ? null : (others || []).filter((o) => Number.isInteger(o.xp) && loss(o) > mine).sort((a, b) => loss(b) - loss(a))[0];
  return worst ? seatDieWords(worst.name, worst.cut, worst.xp) : dieWords(level, cutPermille, levelXp);
}

/** A GROUND ON BOLD IN THIS HERO'S RANGE (QA pass 11 F1's sweep: the page said "Can die" and named the cost only under the entry): what a death
    takes, '' on a Risk that has none, and under the entry, where rangeWords has said it. Pure. */
export function boldDieWords(r, risk, level, cutPermille, levelXp, others) {
  return r && risk === 'bold' && Number.isInteger(level) && level >= r.band[0] ? worstDieWords(level, cutPermille, levelXp, others) : '';
}

/** The Level XP one death takes from a hero holding `levelXp`, after the server's Blessing cut `cutPermille`. Pure. */
export function deathXpPreview(levelXp, cutPermille = 0) {
  const loss = levelDeathLoss(levelXp);
  const held = Number.isInteger(cutPermille) && cutPermille > 0 ? Math.min(1000, cutPermille) : 0;
  return loss - Math.floor(loss * held / 1000);
}

/**
 * THE LEADER'S PICK, BEFORE IT GOES (panel 2026-11-01: a leader's Glade killed a Level 9 unasked; the floor stays a warning, Tyler
 * 10-18, and the pick the leader's, 10-20): the OTHER seats standing under this ground's floor, by the server's levels. Display only.
 */
export function seatsUnder(r, party, myLevel) {
  /* `myLevel` given (the page's line, QA pass 6: a Level 5 leader was left off "Under Level 85"): every seat, this hero at its own server Level */
  const mine = Number.isInteger(myLevel);
  const under = (party ? party.seats : []).map((s) => (mine && s.seat === party.me ? { ...s, level: myLevel } : s))
    .filter((s) => (mine || s.seat !== party.me) && Number.isInteger(s.level) && s.level < r.band[0]);
  return { under };
}

/**
 * WHO HAS OUTGROWN THIS GROUND (its endsAt, hunt-grounds.js endsAtLevel: the door refuses each, 2027-05-28-cellar-outgrown.sql; blind
 * playthrough 2026-11-19, P1: a Level 5 leader's Enter with party stayed on for the Mill Cellar): this hero at `level` and, in a `party`
 * (partyMembershipOf), every seat, each at the server's Level. [] on a ground with no exit or with no Level known. Display only: the server judges.
 * @returns {{name: string, level: number, me: boolean}[]}
 */
export function seatsOutgrown(r, party, level) {
  if (!r || !Number.isInteger(r.endsAt)) return [];
  const seats = party ? party.seats.map((s) => ({ name: s.name, level: s.seat === party.me ? level : s.level, me: s.seat === party.me }))
    : [{ name: '', level, me: true }];
  const at = seats.length > 1 ? r.partyEndsAt : r.endsAt;
  return seats.filter((s) => Number.isInteger(s.level) && s.level >= at);
}

/** Enter's off line for seatsOutgrown's heroes: "Ground outgrown at Level 5: Wren, Level 5", alone "Ground outgrown at Level 5, pick a harder one"; '' for nobody. Pure. */
export function outgrownWords(r, seats, party) {
  if (!seats.length) return '';
  if (!party) return t('hunts.off_outgrown', { level: r.endsAt });
  return t('hunts.off_outgrown_party', { level: r.partyEndsAt, who: listWords(seats.map((s) => t('hunts.seat_lv', { name: s.name, level: s.level })), Infinity) });
}

/** "Under Level 16 (death risk): Sorrel (9), Oren (12)" or '' for nobody; on Careful and Steady, which fall back before a death, no death is
    threatened (QA pass 9 F6: a party on Steady, "No deaths", was warned of one). `risk`: the party's stance, the server's. Pure. */
export function underWords(r, seats, risk) {
  if (!seats.length) return '';
  const names = seats.map((s) => t('hunts.seat_lv', { name: s.name, level: s.level }));   // 'Brennick (5), Torva (5)' (QA pass 7)
  const who = names.join(', ');
  return t(safeRisk(risk) ? 'hunts.seats_under_safe' : 'hunts.seats_under', { count: names.length, who, level: r.band[0] });
}

/** THE SEATS THAT KEEP LESS THAN A FULL SHARE of Level XP on this ground (xp-share.js reads the same row), this hero included at `myLevel`:
    [{ me, name, pct, top }] with `top` the party's highest Level, or [] alone or with nobody short. Pure. */
export function shareSeats(r, party, myLevel) {
  if (!party) return [];
  const seats = party.seats.map((s) => ({ me: s.seat === party.me, name: s.name, level: s.seat === party.me ? myLevel : s.level })).filter((s) => Number.isInteger(s.level));
  const top = Math.max(0, ...seats.map((s) => s.level));
  const ground = Object.values(HUNT_GROUNDS).find((g) => g.hunt === r.hunt);
  return seats.map((s) => ({ ...s, pm: underFloorSharePm(ground, s.level, top) })).filter((s) => s.pm < 1000)
    .map((s) => ({ me: s.me, name: s.name, pct: Math.max(1, Math.round(s.pm / 10)), top }));
}

/** THE LEVEL SHARE IN WORDS: shareSeats' seats one a line, or ''. Pure. */
export function shareWords(r, party, myLevel) {
  return shareSeats(r, party, myLevel).map((s) => (s.me ? t('hunts.share_you', { pct: s.pct, top: s.top })
    : t('hunts.share_seat', { name: s.name, pct: s.pct, top: s.top }))).join(LINES);
}

/* TWO GROUNDS THIS CLOSE PAY THE SAME, permille of a reference hour (the noise of an hour): the higher floor is the pick. */
export const TIE_PM = 50;
/* MOVING ON IS NEVER A PAY CUT (12-targets C-11): a company is sent off a ground that still takes it only where the next pays this much of it, permille. */
export const MOVE_ON_PM = 1100;
/* A GROUND OUTGROWN GIVES WAY (12-targets 22.9; QA pass 13: 80 hours of bronze drops): past its band's top it is recommended only where no ground
   further along the road pays this much of the best, permille. The next band's gear is the rest of the hour. */
export const NEXT_BAND_PM = 750;
/** THE PICK: of `rows`, the one `pays` says pays this company most (src/session/gold-estimate-sections.js paysOf), a tie to the higher floor, then
    to the one that pays more, then by name (one kind of hunt 2026-12-12: the party tie-break left, and a tie on the floor went to the alphabet,
    sending a Level 7 from the Cellar to the Thicket at 755 over the Sewer's 799). Null where no row has a number. Pure. */
export function bestPaid(rows, pays) {
  const on = rows.filter((r) => pays && Object.hasOwn(pays, r.hunt)), top = Math.max(...on.map((r) => pays[r.hunt]));
  return on.filter((r) => pays[r.hunt] >= top - TIE_PM).sort((x, y) => y.band[0] - x.band[0] || pays[y.hunt] - pays[x.hunt] || (x.name < y.name ? -1 : 1))[0] || null;
}

/**
 * THE ONE RECOMMENDATION (12-targets 22.5): WHICH GROUND PAYS THIS COMPANY MOST IN ITS NEXT HOURS, its Level XP and its gold, on its own bar, from the depth
 * it opens at. `pays` is the server's answer ({ hunt: permille }, every ground its lowest Level may enter, not only the bands that hold it: QA pass 12 read
 * a Level 20 four sent to 34,957 XP an hour past 56,395). ONE KIND OF HUNT (Tyler 2026-12-12): the company's, whatever its size, so no ground is
 * advised or kept back by how many heroes go. A ground it has outgrown gives way to the next (NEXT_BAND_PM) and pays it less by itself (PAY.levelSteps, 27 F-1b). The list, its tag, Next ground, Needs you and the coach all read this one pick.
 * A ground any of them has outgrown (its endsAt: the door refuses it) is never named. WITH NO NUMBER (no section yet, a Level nobody measured) nothing is
 * recommended (`said` false, no tag): the row is only where the window opens, the road by Level (the highest floor whose band holds the lowest Level,
 * else the nearest below). Advice only: every ground stays enterable, the server decides.
 * @returns {{ row: object|null, said: boolean }}
 */
export function recommendation(levels, rows = huntRows(), pays = null) {
  const lv = [].concat(levels).filter(Number.isInteger);
  if (!lv.length) return { row: rows[0] || null, said: false };
  const lo = Math.min(...lv), top = Math.max(...lv);
  const open = rows.filter((r) => !(Number.isInteger(r.endsAt) && top >= r.endsAt)), on = open.length ? open : rows;
  const can = on.filter((r) => !r.tutorial && pays && Object.hasOwn(pays, r.hunt)), best = bestPaid(can, pays);
  if (best) {
    const enough = Math.max(...can.map((r) => pays[r.hunt])) * NEXT_BAND_PM;
    /* ...never DOWN to a ground it has outgrown too (lane/ladder-10-30, C-11): past Wickstead's band a four was sent back to the lower Sewer, whose band
       (to 19) it had outgrown as well, because the Sewer's top Level sits over Wickstead's while the Glade paid under NEXT_BAND_PM of the best.
       A ground on a lower floor than the best is a next step only while its band still holds the company */
    const next = lo > best.band[1] ? can.filter((r) => r.band[1] > best.band[1] && (r.band[0] >= best.band[0] || r.band[1] >= lo) && pays[r.hunt] * 1000 >= enough).sort((x, y) => y.band[0] - x.band[0] || pays[y.hunt] - pays[x.hunt])[0] : null;
    return { row: next || best, said: true };
  }
  const high = (l, i) => l.slice().sort((x, y) => y.band[i] - x.band[i] || y.band[0] - x.band[0] || (x.name < y.name ? -1 : 1))[0];
  const holds = (from, to) => (r) => r.band[0] <= from && to <= r.band[1];
  return { row: high(on.filter(holds(lo, top)), 0) || high(on.filter(holds(lo, lo)), 0) || high(on.filter((r) => r.band[1] < lo), 1) || on[0] || null, said: false };
}

/* A LEVEL ABOUT TO COME (newcomer audit 2026-12-05: a hero 97% of the way to Level 5 was sent into the Mill Cellar, which ends its hunt at 5, for
   a 15 s hunt): a hero this close to its next Level, at the Level XP an hour the server says the advised ground pays it, is advised as if there. */
export const NEAR_LEVEL_S = 600;
/** The Level the advice reads for a hero: `lv` (levelOf, the server's), or the next one where `est` (estimateOf, the server's Level XP an hour on
    the ground first advised) fills what is left of this one within NEAR_LEVEL_S. Pure. */
export function adviceLevel(lv, est) {
  const left = lv.need - lv.into;
  return est && est.xp > 0 && left > 0 && left * 3600 <= est.xp * NEAR_LEVEL_S ? lv.level + 1 : lv.level;
}

/* A GROUND NEVER HUNTED PAYS ABOUT AS WELL (mock players 2026-12-24: every party of four walked one road, and none was ever sent to Mosslight Glade, the
   Greenfire Smelter or the Icehouse, which pay it 87 to 98% of the pick): permille of the usual pick's pay. */
export const FRESH_PM = 850;
/**
 * A GROUND THIS HERO HAS NEVER HUNTED, AS GOOD A TRIP AS THE USUAL PICK, or null: `usual` (recommendation's row) is hunted already, every one of `levels`
 * stands inside the ground's band, and it pays FRESH_PM of the usual pick or more; the one that pays most. ABOUT AS SAFE is the band: played on the engine from
 * Depth 1, a four in its band dies 0 times an hour on Steady and within 0.05 of the usual pick on Bold (0.05 to 0.20 a party), a lone hero and a pair never.
 * `hunted`: a Set of the grounds the server holds a record on, null while it has not said, which names nothing. One hunt there and the usual pick is back. Pure.
 */
export function freshGround(levels, rows, pays, usual, hunted) {
  if (!hunted || !pays || !usual || !hunted.has(usual.hunt) || !Object.hasOwn(pays, usual.hunt) || !levels.length) return null;
  const lo = Math.min(...levels), top = Math.max(...levels), enough = pays[usual.hunt] * FRESH_PM;
  return rows.filter((r) => !r.tutorial && !hunted.has(r.hunt) && r.band[0] <= lo && top <= r.band[1] && Object.hasOwn(pays, r.hunt) && pays[r.hunt] * 1000 >= enough)
    .sort((x, y) => pays[y.hunt] - pays[x.hunt] || y.band[0] - x.band[0] || (x.name < y.name ? -1 : 1))[0] || null;
}
/**
 * THE GROUND ITS OWN HUNTS SAY PAYS MOST, or null where they can't say (Tyler 2026-12-25: Greenfire Smelter at 285,634 XP/h was Recommended over Hask's Ford
 * at 338,349, because the pick read only the server's measured parties). Once `usual` (recommendation's row) and another ground have both been hunted, the
 * Level XP an hour the list shows decides, and gold where they are within TIE_PM. Only a ground whose band holds every one of `levels` counts by its record (past
 * it a ground pays less than it did), and only a record of the kind that goes now (`party`: more than one hero). `usual` counts as at least `est`, the server's
 * Level XP an hour there now, so a record from ten Levels ago never sinks it. A `usual` never hunted keeps the pick: nothing of its own says otherwise yet.
 */
export function provenGround(levels, rows, usual, est, bests, party) {
  const kind = party ? 'party' : 'solo', own = (r) => { const g = bests && bests.grounds[r.hunt]; return g && g[kind] && g[kind].xpH > 0 ? g[kind] : null; };
  if (!usual || !levels.length || !own(usual)) return null;
  const lo = Math.min(...levels), top = Math.max(...levels), holds = (r) => r.band[0] <= lo && top <= r.band[1];
  const pool = rows.filter((r) => r.hunt === usual.hunt || (holds(r) && own(r))).map((r) => ({ r, gold: own(r).balanceH || 0,
    xp: Math.max(holds(r) ? own(r).xpH : 0, r.hunt === usual.hunt && est ? est.xp : 0) }));
  const most = Math.max(...pool.map((x) => x.xp)), first = pool.filter((x) => x.xp * 1000 >= most * (1000 - TIE_PM)).sort((x, y) => y.gold - x.gold || y.xp - x.xp || Number(y.r.hunt === usual.hunt) - Number(x.r.hunt === usual.hunt))[0].r;
  return pool.length > 1 ? first : null;
}
/** The ground marked Recommended, of adviceOf's answer: the proven one, else the usual pick. */
export const pickOf = (a) => (a && (a.proven || a.row)) || null;

/** The grounds this hero has hunted, the server's: a step held on the ground (danger-sections.js) and its open or latest hunt. Null before the section comes. */
export function huntedOf(cs) {
  const d = dangerOf(cs), h = huntOf(cs);
  return d ? new Set([...Object.keys(d.held), ...Object.keys(d.deepest), ...(d.playing ? [d.playing.hunt] : []), ...(h ? [h.huntId] : [])]) : null;
}

/** The advice for this hero, or its party: the recommendation with what it was read from ({ row, said, levels, pays, proven, fresh }), all the server's. Null before its Level comes.
    `row` is the usual pick, the road's (the server's Keep going walks it, 1186-keep-going.sql hr_keep_going_ground); `proven` the ground its own hunts say pays most (provenGround; the server's hr_road_proven, 3392), or null; `fresh` the ground never hunted that goes before it, or null.
    This hero's own Level is adviceLevel's: a Level it is minutes from counts as reached. */
export function adviceOf(cs, rows = huntRows()) {
  const lv = levelOf(cs), p = partyMembershipOf(cs);
  if (!lv) return null;
  const pays = paysOf(cs), hunted = huntedOf(cs), bests = huntBestsOf(cs), party = !!p && p.seats.length > 1;
  const ests = Object.fromEntries(rows.map((r) => [r.hunt, estimateOf(cs, r.hunt)]));
  const at = (level) => {
    const levels = [].concat(adviceLevels(level, p)).filter(Number.isInteger), rec = recommendation(levels, rows, pays);
    const proven = rec.said ? provenGround(levels, rows, rec.row, ests[rec.row.hunt], bests, party) : null;
    return { ...rec, levels, pays, proven, fresh: rec.said ? freshGround(levels, rows, pays, proven || rec.row, hunted) : null };
  };
  const now = at(lv.level), soon = now.said ? adviceLevel(lv, ests[now.row.hunt]) : lv.level;
  return soon === lv.level ? now : at(soon);
}
/** The recommended ground's id, where there is one to say: the ground never hunted first. */
export function advisedHunt(cs) {
  const a = adviceOf(cs);
  return a && a.said ? (a.fresh || pickOf(a)).hunt : null;
}

/** The road's ground by Level alone (no measured pay read): the row of recommendation above. */
export function recommendedHunt(levels, rows = huntRows()) {
  return recommendation(levels, rows).row;
}

/** The Levels the advice reads: this hero's `level`, or every seat's in its `party` (partyMembershipOf), this hero's own at `level`. All the server's. */
export const adviceLevels = (level, party) => (party ? party.seats.map((s) => (s.seat === party.me ? level : s.level)) : level);

/**
 * THE NEXT GROUND, OFF THE GROUND JUST HUNTED (audit 2026-11-18 A12: on a phone "Hunt again" kept a hero in the Mill Cellar all night after Level 5, and
 * nothing on the summary said there was a better ground): the one recommendation (`advice`, adviceOf) when it is said, stands on a higher floor than `hunt`,
 * and pays MOVE_ON_PM of it, else null. A ground the door closed to them (endsAt) is left whatever it pays, for the road's ground where nothing is said. A ground the list does not hold (the Tower, a
 * called boss, a training session) has no next. Where its own hunts name the ground (`proven`), that one is the next, or none when it is `hunt` itself or an easier one. Advice only: Hunt again still sends what it sends. Pure.
 */
export function nextGroundFrom(hunt, advice, rows = huntRows()) {
  const was = rows.find((r) => r.hunt === hunt);
  if (!was || !advice || !advice.row) return null;
  const out = Number.isInteger(was.endsAt) && Math.max(...advice.levels) >= was.endsAt;
  if (advice.proven && !out) return advice.proven.band[0] > was.band[0] ? advice.proven : null;
  if (!(advice.row.band[0] > was.band[0])) return null;
  const past = advice.said && Math.min(...advice.levels) > was.band[1], pays = advice.pays;
  return out || past || (advice.said && !(Object.hasOwn(pays, hunt) && pays[advice.row.hunt] * 1000 < pays[hunt] * MOVE_ON_PM)) ? advice.row : null;
}

/**
 * THE LINE THE WINDOW OPENS ON, until a hand picks another: the advice's ground, or the harder ground this hero last hunted and came home from alive (first principle: a choice made once is
 * remembered; played 11-04, every opening at Level 22 put the pick back on the Glade after 5.6 h in the Warrens). The confirm press on that page still stands (Tyler 2026-11-04). Pure.
 * `coach`: the ground the coach's card on screen names, or null: it wins, so the card and the page say one ground (beta audit 2026-12-18: "Mill Cellar,
 * then Enter" over the Thicket, picked for a Level 4 hero minutes from Level 5). `level`: the hero's own Level, the server's: the advice counts a Level
 * minutes away as reached (adviceLevel), and the Cellar is open until it IS reached. After a death the window opens on the recommendation itself.
 * A ground never hunted (`rec.fresh`) goes before both: the window opens on it until the hero has hunted there once, but never over a hunt still open.
 * `tasked`: a ground with an unfinished held task the hero's Level fits, or null: before the advice, which sent newcomers past the task they had just taken (2026-12-25).
 * `last`: { huntId, endReason } of the hero's latest hunt, or null. Null when there is no row at all.
 */
export function openingPick(rec, list, last, coach = null, level = null, tasked = null) {
  const advised = pickOf(rec) || list[0] || null;
  /* ...and only one the company can still enter (QA pass 15: Hunts opened on the outgrown Mill Cellar, its Enter off) */
  const top = rec && Array.isArray(rec.levels) && rec.levels.length ? Math.max(...rec.levels) : null;
  const open = (hunt, at = top) => list.find((r) => r.hunt === hunt && !(at !== null && Number.isInteger(r.endsAt) && at >= r.endsAt));
  const named = coach ? open(coach, level) : null;
  if (named) return named;
  const paid = tasked && !(last && last.endReason === 'died') ? open(tasked) : null;
  if (paid) return paid;
  if (rec && rec.fresh && !(last && (last.endReason === null || last.endReason === 'died'))) return rec.fresh;
  const was = last && last.endReason !== 'died' ? open(last.huntId) : null;
  return was && advised && was.band[0] > advised.band[0] ? was : advised;
}

/** DID THIS HERO JUST DIE ON THE GROUND PICKED BY HAND (`h`, its latest hunt), asked as the window opens and once a death: written on `sc`, so the same ground
    picked again afterwards stays picked. */
export function diedOnPick(sc, h) {
  if (!h || !h.ended || h.endReason !== 'died' || sc.fell === h.sessionId) return false;
  sc.fell = h.sessionId;
  return sc.pick === h.huntId;
}

/** THE LIST'S TAGS on one ground: "Recommended" on the advice, where it is said (pickOf: it pays this company most), "Not Yet Hunted" on the ground never hunted it names beside it, and "Better gear" on the ground whose gear
    beats what drops there (hunt-tutorial.js gearStep: the coach's own answer). Two questions, one name each. Pure. */
export function adviceTag(r, rec, step) {
  if (r.tutorial) return t('hunts.tag_tutorial');
  if (rec && rec.said && pickOf(rec).hunt === r.hunt) return t('hunts.tag_right_level');
  if (rec && rec.fresh && rec.fresh.hunt === r.hunt) return t('hunts.key_not_hunted');
  return step && step.hunt === r.hunt ? t('hunts.tag_next_step') : '';
}

/** THIS hero's best hour on a ground (the higher Level XP of the server's two `hunt_bests` rows), or null. Pure. */
const bestOf = (g) => [g.solo, g.party].filter(Boolean).sort((a, b) => b.xpH - a.xpH)[0] || null;

/**
 * NO ESTIMATE BESIDE A HUNT (owner 2026-12-22: "It's going to be different for everyone"): the only XP an hour the window says is this hero's best
 * recorded there, from the server's `hunt_bests` (finished hunts of 10 minutes or more, hr_hunt_best_min), and no words at all before there is one.
 * bestWords: the ground's page, one line however many heroes went ("Best: 12,400 Level XP/h, balance 3,100 gp/h"). bestLine: the list's. '' with no record.
 */
export function bestWords(bests, hunt) {
  const b = bests ? bestOf(bests.grounds[hunt] || {}) : null;
  return b ? t('hunts.best', { rate: t('hunts.best_rate', { xp: whole(b.xpH), gold: gold(b.balanceH) }) }) : '';
}
export function bestLine(bests, hunt) {
  const b = bests ? bestOf(bests.grounds[hunt] || {}) : null;
  return b ? t('hunts.best_line', { xp: whole(b.xpH) }) : '';
}

/**
 * Where the character's Level stands against a ground's band, for the list line: `words` and the
 * `tone` its token colour reads from. 'in' inside the band; 'above' under the floor; 'far' FAR_UNDER_LEVELS or more under;
 * 'below' over the band's top (little XP). Null when the Level is not known. Display only. The same words for any company size: one
 * kind of hunt (Tyler 2026-12-12).
 */
export function fitWords(r, level) {
  if (!Number.isInteger(level)) return null;
  /* THREE WORDS, the map's legend's own (critic audit 2026-12-21 P2-3: the legend said three states and the list five): In Range, Above Level
     (far above keeps its own tone, the warning colour's), Outgrown for every ground under the hero. A ground whose hunt ends at a Level this hero
     has reached (its endsAt: the server refuses it, 2027-05-28-cellar-outgrown.sql) is `closed` too: Enter says so beside it (outgrownWords) */
  if (Number.isInteger(r.endsAt) && level >= r.endsAt) return { words: t('hunts.fit_outgrown'), tone: 'below', closed: true };
  if (rangeWords(r, level)) return { words: t('hunts.fit_under'), tone: r.band[0] - level < FAR_UNDER_LEVELS ? 'above' : 'far' };
  return level > r.band[1] ? { words: t('hunts.fit_outgrown'), tone: 'below' } : { words: t('hunts.fit_in'), tone: 'in' };
}

/** Who may come: "Players: 1 to 4" on every ground, or "Players: 1". No ground is solo or party (Tyler 2026-11-08, 2026-12-12). */
export function heroWords(r) {
  return r.heroes > 1 ? t('hunts.heroes_up_to', { max: r.heroes }) : t('hunts.heroes_one');
}

/**
 * What a hunt carries from the bag: every hunt supply the bag holds, the whole
 * stack (own stock is used first, then the store per use). Largest stacks first
 * when there are more kinds than the server takes lines.
 * @param {{id: string, qty: number}[]|null} bag
 * @returns {{item: string, qty: number}[]}
 */
export function packFor(bag) {
  return (bag || []).filter((r) => SUPPLIES[r.id])
    .map((r) => ({ item: r.id, qty: Math.min(PACK_QTY_MAX, r.qty) }))
    .filter((l) => l.qty > 0)
    .sort((a, b) => b.qty - a.qty || (a.item < b.item ? -1 : 1))
    .slice(0, SESSION_LIMITS.bagLines);
}
