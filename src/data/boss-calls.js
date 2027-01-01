// ════════════════════════════════════════════════════════════════════════
// src/data/boss-calls.js — CALL OUT: A BOSS'S DROPS FOR STAMINA, WITHOUT THE ROUTE (Tyler 2026-11-04; reshaped 2026-11-14; no gold 2026-11-20).
//
// A hero alone, or a party's leader, presses Call out on a ground's page and fights a stronger copy of that ground's boss in
// one room. A fight ends on `boss_felled`, on a death, or at the limit. A hero alone is warned, never refused (designer's ruling 2,
// PRIORITY_BOARD "2026-11-10 Rulings"; Tyler 11-04 and 11-08: a warning, not a gate).
//
// TYLER'S RULINGS, 2026-11-14 (they supersede the 11-04 "no drops from a paid call" and the 3-a-day cap):
//   "it should definitely have a chance for an item drop otherwise there is no point"
//   "I want that mechanic for people want the drops but don't want to burn stamina for them"
//   "calling out a boss should have a slider so you can fight him over and over again but it does cost stamina, it's just not as
//    much stamina because you don't have to do the whole route" (he chose the slider with stamina over gold-only at 3 a day)
// So a WIN pays the boss's own drops (the ground boss `of`: his monsters.js table at his ground rates) plus one CALL-ONLY piece
// (CALL_ITEMS below, `callOnly` on the call row). A loss or the limit pays nothing. No XP, no coin, no trash loot on any route:
// that is what skipping the route costs. tests/boss-call.mjs is the standing guard: a called room pays only on `boss_felled`, only
// from the called boss's own table, never on a loss or at the limit, never XP or coin, and his adds pay nothing at all.
//
// THE SERIES (lane/c-boss-call-b, 2027-04-24-boss-call-series.sql; `fight` on each call, BOSS_CALL_RULES.maxFights): a slider
// picks how many fights in a row, 1 to maxFights, played viewed or not like any hunt. Each fight charges every hero in the room
// his own `fight.staminaMs` and `fight.fee` as it starts, win or lose; the time in the room drains nothing more. The series ends
// at its count, on a death, at a fight's limit, when a hero's stamina or gold can't pay the next fight, or on a leave. NO DAILY
// CAP: stamina is the limit (Tyler 2026-11-14).
// WHO DECIDES WHAT: the engine plays ONE fight (src/core/combat-sim.js: his kill, a death or the limit ends it);
// the SERVER owns the series. When every hero in the room won and fights are left, the settle charges each hero the next fight
// (the fee as the server quoted it at the press, kept for the whole series) and starts it on the same instant, or ends the series:
// `stamina` or `gold_out` for a hero who can't pay it, `party_member_left` for everyone else (the card names that hero and why). The
// engine never counts a fight.
// THE PRICE (designer 2026-11-14, the real settle): a four met the Rat King every 2.6 stamina minutes a hero (every 11 on
// 2026-12-23) and Chief Coppercap every 3.1. A call fight costs 2 and 2.5: cheaper a boss kill, while the ground keeps its coin,
// its Level XP and its other drops, so it stays the better all-round hour. NO GOLD (Tyler 2026-11-20): `fee` is 0, so a call is
// never a roll bought with gold.
// THE DROP DOOR IS OPEN (BOSS_CALL_RULES.dropsLive): the server allows a win's window its items (hr_boss_call_pays), holds wins to
// the fights paid (hunt_sessions' CHECK) and proves a win from the window's own kill. tests/boss-call.mjs still plays the door shut.
// HER TASKS (Tyler 2026-12-23): a win is one kill on Tamsin's task for boss `of`, for every hero there (1943-tally-called-wins.sql).
//
// Postgres reads this table as hr_boss_calls (tools/gen-hunt-sessions.mjs). Fees are the designer's; a row moves them.
//
// Its words are in boss-call-words.js, which the page alone reads: nothing the server loads says a word of them.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { withGearStats } from './gear-profiles.js';
import { onTier } from './gear-tiers.js';

export const BOSS_CALL_RULES = Object.freeze({
  /* One fight's limit from its first swing: nobody sits in the room for ever. */
  limitMs: 10 * 60000,
  /* The slider's top: the most fights one series can queue. Stamina ends a series long before most players reach it. */
  maxFights: 100,
  /* THE DROPS' SWITCH: true, a win rolls his table (src/core/hunt-rewards.js calledSwing). It opened with 2027-04-24-boss-call-series.sql,
     whose allowlist takes a win's items; the hr-accrue carrying this deploys AFTER that file (an older settle refuses every win: called_pays).
     tests/boss-call.mjs plays the door both ways. */
  dropsLive: true,
  /* Natural wins before the call (Tyler 2026-11-18: "you have to beat the boss in the hunting ground X times before you can call them out"): the
     hero's, and every seat's, kills of the boss the call copies (`of`) on a normal hunt (player_progress ev:kill_monster:<of>; a called fight
     counts <of>_called, never this). Each call's own count: `wins` on its row below. hr_boss_calls.wins; the evidence: 2027-05-05-entry-gates.sql's header. */
});

/* `id` the catalogue id the verb names; `hunt` the called room's hunt and ground (hunts.js CALLED_HUNTS, hunt-grounds.js
   CALLED_GROUNDS); `from` the ground whose page carries the press, and where the party stands afterwards; `monster` the
   called row; `of` the boss it copies; `boss` how a sentence names him (he/him: both are men, as the words say).
   `fight` one fight of a series, charged to EACH hero as it starts, win or lose: `staminaMs` (under the ground's own stamina a
   boss kill, THE PRICE above) and `fee` in gp (hr_boss_calls.fight_stamina_ms, fight_fee; a live event's dial may waive the fee, never the stamina).
   `wins` the natural wins before the call (the rule above): 5 for the Rat King, the first boss a player meets (Tyler 2026-12-22), 10 for the Chief.
   `callOnly` the piece only his called fight drops (CALL_ITEMS). */
export const BOSS_CALLS = Object.freeze({
  rat_king: Object.freeze({ id: 'rat_king', hunt: 'millrace_sewer_called', from: 'millrace_sewer', monster: 'rat_king_called', of: 'rat_king',
    boss: 'the Rat King', Boss: 'The Rat King', fight: Object.freeze({ staminaMs: 2 * 60000, fee: 0 }), wins: 5, callOnly: 'kingstooth' }),
  chief_coppercap: Object.freeze({ id: 'chief_coppercap', hunt: 'coppercap_warrens_called', from: 'coppercap_warrens', monster: 'chief_coppercap_called', of: 'chief_coppercap',
    boss: 'Chief Coppercap', Boss: 'Chief Coppercap', fight: Object.freeze({ staminaMs: 150000, fee: 0 }), wins: 10, callOnly: 'cauldron_lid' }),
});

/* ── THE CALL-ONLY PIECES (Tyler 2026-11-14: "sprinkle items like this throughout the game", normal stats plus ONE attribute) ──
   Each is its tier's piece with one attribute the engine already reads (src/core/combat.js equipmentStats: `bane` through
   src/core/bane.js, `resistPm` through src/core/elements.js resistProfile); the item card's stat lines and its compare say the
   attribute in the engine's numbers (src/shell/bag-model.js statLines, compare).
   A UNIQUE IS NEVER A COPY (the coherence pass's C1, re-read by the redesign, docs/design/redesign/28-named-pieces.md): its numbers are its
   tier's piece (no offset) and its own property is what sets it apart, never another piece's numbers plus a number (Kingstooth was the Iron Sword plus 3% crit, Widow's Fang the same sword plus
   6%). Each one wins somewhere: Kingstooth on the vermin grounds, the Cauldron Lid against fire (uniques are side-grades, Tyler
   2026-11-18). No jewelry: high-end jewelry is crafted (Tyler 2026-11-14). Designer lane/d-coherence-fixes 2026-11-16, re-landed by
   lane/a-honesty-rescue. Source: his called fight's win only (monsters.js `<id>_called` drops). Use: worn, and traded (a drop, so it trades). */
export const CALL_ITEMS = Object.freeze(withGearStats({
  /* tier 2, worn as iron is (gear-tiers.js onTier, 12-targets 8.3: from 10). The Iron Sword's numbers (the formula's, no offset),
     and it does 10% more to Vermin (the special catalogue's bane at tier 2: the Mill Cellar and the Sewer are vermin grounds) */
  kingstooth: Object.freeze({ n: 'Kingstooth', icon: '🗡️', v: 600, type: 'weapon', slot: 'weapon', weaponType: 'sword',
    bane: Object.freeze({ class: 'vermin', mult: 1.1 }), effects: Object.freeze(['bane']),
    tier: 2, rarity: 'rare', reqSkill: 'level', ...onTier(2) }),
  /* tier 3, worn at Level 30. The Coppercap Shield's guard (the formula's, no offset), no swing penalty, and 6.5% less
     fire damage (the special catalogue's element resistance; "less from every hit" starts at tier 5, so no tier-3 piece carries
     it). The Chief's own Slag Rain and Slag Toss are fire, and so are the Goblin Digger's Blasting Charge and the Turncoat's Smoke
     Pot (src/data/monster-spells.js) */
  cauldron_lid: Object.freeze({ n: 'Cauldron Lid', icon: '🛡️', v: 1200, type: 'offhand', slot: 'shield', offhand: 'shield',
    resistPm: Object.freeze({ ember: 65 }), tier: 3, rarity: 'rare', reqSkill: 'level', ...onTier(3) }),
}));
export const CALL_ITEM_DESC = Object.freeze({
  kingstooth: 'The Rat King\'s long front tooth, set in an iron hilt. Vermin feel it most',
  cauldron_lid: 'The lid off the cauldron Chief Coppercap wears as a crown. It guards like a Coppercap Shield and turns fire aside',
});

const rows = Object.values(BOSS_CALLS);

/** Do a called boss's adds shield him (his monsters.js row's `phases.guardPm`, core/hunt/boss-phases.js)? The words read it, never a second flag. */
export const isGuarded = (row) => !!(row && row.phases && Number.isInteger(row.phases.guardPm) && row.phases.guardPm < 1000);

/** The call whose room is hunt `huntId`, or null. */
export function callOfHunt(huntId) { return rows.find((c) => c.hunt === huntId) || null; }
/** The call pressed from ground `huntId`'s page, or null. */
export function callFromGround(huntId) { return rows.find((c) => c.from === huntId) || null; }
