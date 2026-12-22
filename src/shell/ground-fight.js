// ════════════════════════════════════════════════════════════════════════
// src/shell/ground-fight.js — A GROUND'S MONSTERS AS A HUNT THERE FIGHTS AND PAYS THEM, for the monster page and the ground page.
//
// The systems audit of 2026-12-22 (items 2, 6, 10): both pages read the catalogue row (src/data/monsters.js), but a hunt on the Danger scale
// plays the ground's own table (src/core/hunt/monster-formula.js) at the hero's depth. The Rat King's page said 612 Health and he has over
// 1,600. Every number here comes from the function the engine itself calls, at the depth this hero's next hunt opens around:
//   rowsOn(ground), fightersOn(ground)   the rows its loot reads and the rows its fight reads (play-rows.js huntPlayOf, swingRows)
//   depthAt(cs, hunt)                    the step: the running hunt's, else the hero's best there, else the ground's opening step
//   fightOf(ground, id, at)              { hp, maxHit, xp, gold } at `at` = { step, level, size, equipment }
//   dropMods(ground, monster, at)        the roller's own modifiers (drops.js effectiveDropChance): the depth's, and each hero's part of a kill
//   signaturesOn(ground, monster, at)    the Signatures it carries here: [{ id, name, base, chance }] (signature-roll.js)
// tests/item-truth.mjs plays real hunts and holds these numbers to what landed.
//
// PURE: no DOM. Display only, nothing here is a gate (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { AMOUNT } from '../data/amount.js';
import { MONSTER_ROLES } from '../data/monster-roles.js';
import { DANGER_GROUNDS, openStepOf } from '../data/danger.js';
import { monsterMaxHit, weaknessInfo } from '../core/combat.js';
import { atTier } from '../core/hunt/dial.js';
import { huntPlayOf, swingRows } from '../core/hunt/play-rows.js';
import { dangerDial, levelShareXp, partyPayOf, coinLevelRatio, wholePullPay, REF_HEROES } from '../core/hunt/danger.js';
import { refHealth, refRatingPm, defensePm, defenseGearPm, ratioOf } from '../core/hunt/amount.js';
import { homesOn, killChance } from '../core/signature-roll.js';
import { SIGNATURES } from '../data/signatures.js';
import { dangerOf, onScale } from '../session/danger-sections.js';

const scaleRow = (g) => (g && onScale(g.id) ? DANGER_GROUNDS[g.id] : null);

/** The rows a kill on ground `g` pays from: the catalogue's with the ground's own drops joined (its cache, its gear). */
export const rowsOn = (g) => (g && huntPlayOf(g.id).monsters) || MONSTERS;
/** The rows a fight on ground `g` reads. */
export const fightersOn = (g) => (g && swingRows(g.id, huntPlayOf(g.id), !!scaleRow(g))) || MONSTERS;

/** The step this hero meets ground `hunt` at (the header); null off the scale. */
export function depthAt(cs, hunt) {
  if (!onScale(hunt)) return null;
  const d = dangerOf(cs), g = DANGER_GROUNDS[hunt];
  if (d && d.playing && d.playing.hunt === hunt) return d.playing.step;
  return d && Number.isInteger(d.held[hunt]) ? Math.max(openStepOf(g), d.held[hunt]) : openStepOf(g);
}

/* `at` with what is not known filled in: the ground's opening step, a party of four, its reference Level; `share`: the heroes a kill's loot is
   rolled between, the whole party unless the caller asks for the party's own chance (1) */
function readAt(g, at) {
  const row = scaleRow(g), a = at || {};
  const size = Number.isInteger(a.size) && a.size > 0 ? a.size : REF_HEROES;
  return { step: Number.isInteger(a.step) ? a.step : row ? openStepOf(row) : null, size, share: Number.isInteger(a.share) && a.share > 0 ? a.share : size,
    level: Number.isInteger(a.level) && a.level > 0 ? a.level : row ? row.refLevel : 1, equipment: a.equipment || null };
}

/** The roller's modifiers for a kill of `monster` on `g`: its own drop bonus, the depth's share and the heroes who roll it. */
export function dropMods(g, monster, at) {
  const a = readAt(g, at), row = scaleRow(g);
  return { dropMult: weaknessInfo(MONSTERS[monster], null).dropMult, share: a.share, ...(row ? { depthPm: dangerDial(g, a.step, a.size).dropPm } : {}) };
}

/** The Signatures homed on `monster` on ground `g`, each its chance on one kill for one hero (at `at`, else a whole kill's). */
export function signaturesOn(g, monster, at) {
  const a = readAt(g, at), p = scaleRow(g) ? killChance(g, monster) : null;
  if (!p) return [];
  const part = at ? wholePullPay(g, a.step, a.size) / a.share : 1;
  return (homesOn(g.id)[monster] || []).map((h) => ({ id: h.id, name: SIGNATURES[h.id].name, base: h.base, chance: p * part }));
}

/* The most one plain hit of `row` takes from a hero of `level` in `equipment` (nothing known worn: gear that fits the ground), before its Traits,
   statuses and shields: the amount pipeline's blow (amount.js blowAmount) at the top of its roll. */
function topHit(g, row, a) {
  const L0 = scaleRow(g).refLevel, role = row.role && MONSTER_ROLES[row.role], most = monsterMaxHit(row);
  const hit = role && Number.isInteger(role.maxHitPm) ? Math.max(1, Math.floor((most * role.maxHitPm) / 1000)) : most;
  const worn = a.equipment ? { heroLv: a.level, armorGearPm: defenseGearPm(a.equipment, ITEMS).armorPm } : null;
  const gap = worn ? Math.round((refRatingPm(g) - defensePm(worn, false)) / 1000) : 0;
  return Math.max(1, Math.round(((hit + 1) / 2) * (AMOUNT.pressurePm / 1000) * (refHealth(a.level) / refHealth(L0)) * ratioOf(gap) * ((1000 + AMOUNT.rollSpreadPm) / 1000)));
}

/** Monster `id` as a hunt on ground `g` meets it: { hp, maxHit, xp (each hero's, a kill), gold: [lo, hi] (the party's, a kill) }. */
export function fightOf(g, id, at) {
  const a = readAt(g, at), row = scaleRow(g), dial = row ? dangerDial(g, a.step, a.size) : null;
  const fights = atTier(fightersOn(g)[id] || MONSTERS[id], dial), pays = rowsOn(g)[id] || MONSTERS[id];
  const gp = Array.isArray(pays.gp) ? pays.gp : [0, 0];
  const party = partyPayOf(a.size) / a.size;
  if (!row) return { hp: Math.max(1, fights.hp || 1), maxHit: monsterMaxHit(fights), xp: Math.floor((fights.xp || 0) * party), gold: [gp[0], gp[1]] };
  const coin = (n) => Math.floor(((n * dial.coinPm) / 1000) * coinLevelRatio(g, a.step, a.level));
  return { hp: Math.max(1, fights.hp || 1), maxHit: topHit(g, fights, a),
    xp: Math.floor(levelShareXp(a.level, a.step, g) * wholePullPay(g, a.step, a.size) * party + 1e-9), gold: [coin(gp[0]), coin(gp[1])] };
}
