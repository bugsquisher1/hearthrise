// ============================================================
// src/core/hunt/status.js — STATUS STACKS (spec §3.3, parity ST-01..06; the general status system, lane/e2-e3-statuses, E2)
//
// Generic stacks: the engine knows stack, tick, key, refresh and expiry, never a status by name; every number is a
// src/data/statuses.js row. Any unit carries stacks, hero or monster (ST-06). What a stack DOES to its unit (more or less damage taken
// or dealt, defence, slow, silence, a heal cut) is read by status-effects.js; this file lands, ticks and ends them.
//
// A STACK, persisted on its unit as `statuses` (world-state composes it):
//   { s: status id, src: source unit id or null, left: ms to expiry, next: ms to its next tick, scale: permille, fixed when it landed,
//     at?: [x, y] a ground patch's tile }
// Every field is an integer, a string or a pair of integers, so a settle cut anywhere between swings resumes the same stack
// (world-step#split-parity). A GROUND stack (statuses.js `ground`, burning ground) is held by the unit that placed it.
//
// RULES
//   applyStatus  a dead unit takes nothing. The scale is fixed now (spec §3.3 #6, stackScale). By the row's refresh (statuses.js):
//                  restart  every stack of the key (an `add` key: of the row) restarts to the row's durationMs (ST-01); a stack of
//                           this row that does not tick is lifted to a stronger scale (never lowered); under maxStacks one more lands;
//                           at maxStacks the weakest stack of ANOTHER row of the key is replaced, when the landing is stronger
//                  keep     the stacks keep their clocks; at maxStacks the oldest of the key goes; the landing is added
//                The stack count of a `strongest` key is the key's (every row of it), of an `add` key the row's.
//   tickStatuses each sub-step, units in id order, stacks in landing order:
//                left and next fall by dtMs; a due stack of a ticking row ticks (left >= 0, so a 6 s stack ticks six times);
//                the tick is round(roll x scale / 1000):
//                  damage  dealt through damage.js landHit() as the row's damageType (bleed: physical, ST-05) with ability = status
//                          id and `dot` (a tick is not a blow: it is never dodged and trains no Defense), so the one hurt() owns
//                          mitigation and landHit the `dmg` event and the kill hand-off (ST-04)
//                  heal    (`heals`) its unit's HP, cut by heal-cut.js healTaken and never past its max: a `heal` naming the status
//                  ground  every living enemy of the holder within the row's r of the patch, in id order, one roll for all
//                Then expired stacks go; a unit that died drops all of its stacks.
//
// DICE. One `sc.rng.int(min, max)` per tick of a row whose tick is a range, in the order above; a fixed tick draws nothing.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { STATUSES, STATUS_KEYS, validateStatus, ticks, slowAt } from '../../data/statuses.js';
import { heroElementPermille } from '../elements.js';
import { makeEvent } from './events.js';
import { landHit } from './damage.js';
import { stepsOn, healAmount, chainHeal } from './amount.js';
import { traitsField } from './trait-rules.js';
import { healIn } from './heal-cut.js';
import { brim } from './shields.js';
import { isHero, isEnemy, isMonster, isFoeOf, inFight } from './sides.js';
import { isBossRow } from '../../data/bosses.js';
import { MONSTERS } from '../../data/monsters.js';
import { cheb } from './grid.js';
import { ABILITIES, isMove } from '../../data/abilities.js';
import { lastsFor } from './trait-acts.js';
import { keptFor } from './signature-moves.js';
import { noteMove } from './imbue-tally.js';
import { saveOver } from './ultimates.js';

export const PERSISTED = Object.freeze({ unit: Object.freeze([['statuses', 'json']]), world: Object.freeze([]), pack: Object.freeze([]) });

/** The status row of `id` (throws on an unknown id: a stack never outlives its row). */
export function statusRow(id) {
  const row = Object.prototype.hasOwnProperty.call(STATUSES, id) ? STATUSES[id] : null;
  if (!row) throw new Error('status: unknown status ' + id);
  return row;
}

/** The stacks of a STORED unit this build has a row for (world-state.js decode). One written by a newer build (an engine put back, a page
    opened before an update) is left out, so its hunt goes on without it. Only a name nobody here knows: anything else wrong still throws. */
export const knownStacks = (list) => (Array.isArray(list) && list.some(isUnknown) ? list.filter((st) => !isUnknown(st)) : list);
const isUnknown = (st) => !!st && typeof st.s === 'string' && !Object.prototype.hasOwnProperty.call(STATUSES, st.s);

/** The permille scale a stack of `row` lands with, from its source's largest blow (`maxHit`) and rune tier. Refuses, never clamps.
    A status with no scaled effect (takenPm, dealtPm, armorPm, silence) is 1000. A SLOWING one (slowPm) is scaled by its rune tier alone
    when its row carries `tierPermille` (statuses.js slowAt reads the stack's slow off it), else 1000. A HEAL-CUTTING one (healCutPm,
    Withered) on a HERO `unit` is the share of a blow of its `guard` element the hero takes (its resistance, elements.js
    heroElementPermille: a guard lowers the cut by the same percent, heal-cut.js reads it), 1000 with none and on a monster. */
export function stackScale(row, source, unit) {
  if (row.healCutPm) return isHero(unit) && row.guard ? heroElementPermille(unit.resistPm, row.guard) : 1000;
  if (!ticks(row) && !row.tierPermille) return 1000;
  /* (a source with no blow, a stack a fixture lands: 1, so its tick is the floor of one point) */
  const hit = source && source.maxHit !== undefined && source.maxHit !== null ? source.maxHit : 1;
  const tier = source && source.runeTier !== undefined && source.runeTier !== null ? source.runeTier : 1;
  if (!Number.isInteger(hit) || hit < 1) throw new Error('status: source maxHit must be an integer >= 1, got ' + hit);
  if (!Number.isInteger(tier) || tier < 1 || tier > row.tierPermille.length) {
    throw new Error('status: rune tier ' + tier + ' is outside 1..' + row.tierPermille.length + ' for ' + row.id);
  }
  if (!ticks(row) && !row.thorns && !row.releases && !row.edges) return row.tierPermille[tier - 1];
  return Math.max(row.tierPermille[tier - 1], Math.floor((hit * row.blowPm * row.tierPermille[tier - 1]) / 1000));
}

/** One tick's damage from a base roll and a stack's permille scale. */
export const tickAmount = (roll, scale) => Math.floor((roll * scale + 500) / 1000);

const stacksOf = (unit) => (Array.isArray(unit.statuses) ? unit.statuses : []);
/* a stack's row (stacks only ever name a registry row: statusRow throws otherwise) */
const rowOf = (st) => statusRow(st.s);
/* the stacks a landing of `row` counts against and refreshes: its key's (a strongest key) or its own (an add key) */
const sameStack = (row) => (STATUS_KEYS[row.key].combine === 'add' ? (st) => st.s === row.id : (st) => rowOf(st).key === row.key);
const countOf = (unit, id) => stacksOf(unit).filter((st) => st.s === id).length;
/* HOW STRONG a stack is, to compare two rows of one key (statuses.js validate: rows of a key share their effects): the size of every
   effect it carries at its scale, summed (a tick: its mean roll at its scale) */
function strength(row, scale) {
  let n = 0;
  if (ticks(row)) n += tickAmount(row.tick[0] + row.tick[1], scale);
  if (row.thorns) n += tickAmount(1, scale);
  for (const k of ['takenPm', 'dealtPm', 'armorPm']) if (Number.isInteger(row[k])) n += Math.abs(row[k]);
  if (row.slowPm) n += slowAt(row, scale);
  if (row.healCutPm) n += Math.floor(((row.healCutPm.hero + row.healCutPm.monster) * scale) / 1000);
  if (row.silence) n += 1;
  if (row.parry) n += 1;
  if (row.castPm) n += row.castPm;
  return n;
}

/**
 * SPEND EVERY `once` STACK OF ONE SIDE on `unit` (statuses.js `once`: what it does holds for one blow), `side` the effect it moves:
 * 'dealtPm' (Blunted, the dealer's: called once its blow has landed, damage.js resolveAttacks after a swing and its splash, monster-spells.js
 * after a wind-up's landing) or 'takenPm' (Braced, the target's: damage.js landHit, once a blow at it has landed), a `status_off` for each
 * status it no longer carries. A unit with none is left exactly as it was. Draws nothing.
 */
export function spendOnce(unit, sc, side = 'dealtPm') {
  const list = stacksOf(unit);
  const spent = (s) => rowOf(s).once === true && rowOf(s)[side] !== undefined;
  if (!list.length || !list.some(spent)) return;
  /* (a guard held for several blows, `each`: this blow spends its oldest stack alone) */
  const kept = new Set();
  unit.statuses = list.filter((s) => { if (!spent(s)) return true; if (!rowOf(s).each || kept.has(s.s)) return !!rowOf(s).each; kept.add(s.s); return false; });
  for (const id of new Set(list.filter(spent).map((s) => s.s))) if (!countOf(unit, id)) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: id }));
}

/**
 * A WOUND THAT DEEPENS (statuses.js `deepens`, Butcher's Cut): a blow of the hero that laid it, on the monster that carries it, lays one more
 * stack beside those there, ending when they end, up to maxStacks. damage.js landHit calls it after a hero's blow. Draws nothing.
 */
export function deepen(unit, src, sc) {
  const st = stacksOf(unit).find((s) => s.left > 0 && s.src === src && rowOf(s).deepens === true);
  if (!st || unit.alive !== true || countOf(unit, st.s) >= rowOf(st).maxStacks) return;
  another(unit, st, sc);
}

/* One more stack beside `st`, ending when it ends */
function another(unit, st, sc) {
  unit.statuses = [...stacksOf(unit), { ...st }];
  sc.emit(makeEvent('status_on', sc.atMs, { t: unit.id, status: st.s, stacks: countOf(unit, st.s) }));
}

/** A BLOW KEPT (statuses.js `gathers`, Grudge): a blow that lands on hero `unit` lays one more stack, up to maxStacks. damage.js landHit. Draws nothing. */
export function gather(unit, sc) {
  const st = stacksOf(unit).find((s) => s.left > 0 && rowOf(s).gathers === true);
  if (st && unit.alive === true && countOf(unit, st.s) < rowOf(st).maxStacks) another(unit, st, sc);
}

/** WHAT A BLOW ON `unit` LANDS BACK (statuses.js `thorns`, Bristle and Thorn Ward), one entry a status that stands: { by (the caster's unit id), amount
    (the mean of its hit, a share of the caster's blow), type, id }. damage.js landHit lands each. Draws nothing. */
export function thornsOf(unit) {
  return stacksOf(unit).filter((s) => s.left > 0 && rowOf(s).thorns === true).map((s) => ({ by: s.src, amount: s.scale / 1000, type: rowOf(s).damageType, id: s.s }));
}

/**
 * A NEXT CAST RAISED (statuses.js `castPm` / `castOf`, Kindled; `castElement`, Stoked): `unit`'s strongest live stack whose row names `move` is spent now, and
 * its castPm answered (0 with none: a cast of any other move, or a unit that carries none, spends nothing). One that gathers (Grudge) is spent whole,
 * its castPm a stack. abilities.js fire reads it.
 */
const raises = (r, move) => (r.castOf ? r.castOf.some((m) => isMove(move, m)) : !!ABILITIES[move] && !!ABILITIES[move].rune && ABILITIES[move].element === r.castElement);
export function spendCastPm(unit, move, sc) {
  const list = stacksOf(unit);
  let st = null;
  for (const s of list) { const r = rowOf(s); if (s.left > 0 && r.castPm > 0 && raises(r, move) && (!st || r.castPm > rowOf(st).castPm)) st = s; }
  if (!st) return 0;
  const spent = st, all = rowOf(spent).gathers === true, n = all ? countOf(unit, spent.s) : 1;
  unit.statuses = list.filter((s) => s !== spent && !(all && s.s === spent.s));
  if (!countOf(unit, spent.s)) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: spent.s }));
  return rowOf(spent).castPm * n;
}

/**
 * SPEND ONE STACK whose row carries `flag` (statuses.js `parry`: a blow it nulls) from `unit`: the oldest live one goes now, with a
 * `status_off` when it was the status's last. Answers whether one was spent. Draws nothing. Read where the blow happens (damage.js
 * resolveAttacks, monster-spells.js land), so a viewed hunt and a closed one spend it on the same blow.
 */
export function spendFlag(unit, flag, sc) {
  const list = stacksOf(unit);
  const st = list.find((s) => s.left > 0 && rowOf(s)[flag] === true && !rowOf(s).ground);
  if (!st) return false;
  unit.statuses = list.filter((s) => s !== st);
  if (!countOf(unit, st.s)) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: st.s }));
  return true;
}

/* The frozen rows applyStatus has checked: a row that cannot change is checked once. */
const SOUND = new WeakSet();

/**
 * Put `row`'s status on `unit` from `source` ({ u: unit id or null, maxHit, runeTier, at?: [x, y] a ground patch's tile }). Answers
 * the unit's stack count of that status, or null when nothing landed (a dead or absent unit).
 */
export function applyStatus(inst, unit, row, source, sc) {
  if (!unit || unit.alive !== true) return null;
  /* (a boss is never stunned, blinded or frightened) */
  if (row && (row.stuns || row.blinds || row.flees) && isMonster(unit) && isBossRow((inst.monsters || MONSTERS)[unit.kind])) return null;
  if (!SOUND.has(row)) {
    const bad = validateStatus(row);
    if (bad.length) throw new Error('applyStatus: ' + bad.join('; '));
    if (Object.isFrozen(row)) SOUND.add(row);
  }
  if (statusRow(row.id) !== row) throw new Error('applyStatus: ' + row.id + ' is not the statuses.js row');
  const at = row.ground ? source && source.at : null;
  if (row.ground && !(Array.isArray(at) && at.length === 2 && at.every(Number.isSafeInteger))) throw new Error('applyStatus: a ground status needs its tile (source.at)');
  /* (a stack copied from another unit keeps the strength it has there: `scale`, copyAfflictions) */
  const scale = source && Number.isInteger(source.scale) ? source.scale : stackScale(row, source, unit);
  const mine = sameStack(row);
  let list = stacksOf(unit).slice();
  const src = source && Number.isSafeInteger(source.u) ? source.u : null;
  /* (a worn `linger`, trait-acts.js: `lg` on a stack that runs past its row's time. `exact`: layStack sets the time itself) */
  const by = src === null ? null : inst.world.units.find((x) => x.id === src), runs = source && source.exact ? row.durationMs : keptFor(by, row.id, lastsFor(by, row, row.durationMs));
  const lg = runs > row.durationMs;
  const fresh = () => ({ s: row.id, src, left: runs, next: ticks(row) ? row.everyMs : 0, scale, ...(at ? { at: [at[0], at[1]] } : {}), ...(lg ? { lg: 1 } : {}) });
  if (row.refresh === 'keep') {
    /* KEEP: the stacks there run on; at maxStacks the oldest of the key goes */
    if (list.filter(mine).length >= row.maxStacks) { const old = list.find(mine); list = list.filter((st) => st !== old); }
    list.push(fresh());
  } else {
    /* (a plain landing never cuts a longer stack short) */
    for (const st of list) if (mine(st)) { st.left = st.lg ? Math.max(st.left, runs) : runs; if (lg) st.lg = 1; }
    /* A status that does not tick acts as its strongest stack (status-effects.js effectPm), so a refresh by a stronger landing
       lifts the refreshed stack to it, never lowers it: a Graven Frost Slam on a monster a Chalked Hoarfrost chilled slows it 50%. */
    if (!ticks(row)) for (const st of list) if (st.s === row.id && scale > st.scale) st.scale = scale;
    const before = list.filter(mine).length;
    if (before < row.maxStacks) list.push(fresh());
    else {
      /* AT maxStacks: the weakest stack of ANOTHER row of the key gives way to a stronger landing (15: "the stronger one replaces") */
      let weak = null;
      for (const st of list) if (mine(st) && st.s !== row.id && (!weak || strength(rowOf(st), st.scale) < strength(rowOf(weak), weak.scale))) weak = st;
      if (weak && strength(row, scale) > strength(rowOf(weak), weak.scale)) {
        const gone = weak.s;
        list = list.map((st) => (st === weak ? fresh() : st));
        if (!list.some((st) => st.s === gone)) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: gone }));
      }
    }
  }
  unit.statuses = list;
  const stacks = countOf(unit, row.id);
  sc.emit(makeEvent('status_on', sc.atMs, { t: unit.id, status: row.id, stacks, ...(at ? { x: at[0], y: at[1] } : {}) }));
  return stacks;
}

/* Does ground stack `st` (radius `r`) held by `unit` reach unit `m`: a living enemy of its holder within r tiles of its tile */
function inPatch(unit, m, st, r) {
  if (m.alive !== true || !isEnemy(unit, m) || cheb(m, { x: st.at[0], y: st.at[1] }) > r) return false;
  return true;
}

/* A HEAL TICK of `n` on `unit` from stack `st`: through the one heal door (heal-rules.js healIn: its cut, and the healing it receives),
   never past its max; a `status_tick` always, a `heal` naming the status when any landed, and its healer: none (u null) once the source
   has left the world, as landHit names no dealer (a dead healer's Mending froze its party's settle, live 2026-12-08). A MONSTER healed by its
   own attack (foe-attacks.js healPm) names it as a mend does, by its `spell`: no hero's work, so no hero's count reads it (tally.js) */
function healTick(inst, sc, unit, st, n, traits) {
  const cut = healIn(inst, unit, n), missing = Math.max(0, Math.floor(Number(unit.maxHp) || 0) - Math.floor(Number(unit.hp) || 0)), got = Math.max(0, Math.min(cut, missing));
  brim(sc, unit, cut - missing);
  if (st.src !== null) saveOver(inst, inst.world.units.find((x) => x.id === st.src), unit, cut - missing);
  sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount: got, heals: true }));
  if (got > 0) {
    unit.hp = Math.floor(Number(unit.hp) || 0) + got;
    const u = st.src === null ? unit.id : inst.world.units.some((x) => x.id === st.src) ? st.src : null;
    sc.emit(makeEvent('heal', sc.atMs, { u, t: unit.id, amount: got, ...(isHero(unit) ? { ability: st.s } : { spell: st.s }), ...traitsField(traits) }));
  }
}

/* A FIXED TICK (`st.amt`): a heal over time heals its unit (healTick); a second hit lands exactly its HP from its source (damage.js
   `exact`). */
function tickFixed(inst, sc, unit, row, st, units, part) {
  if (row.heals) { healTick(inst, sc, unit, st, st.amt); return; }
  const amt = part === 1 ? st.amt : Math.max(1, Math.floor(st.amt * part));
  const source = st.src === null ? null : (units.find((u) => u.id === st.src) || null);
  const hit = landHit(inst, sc, source, unit, amt, row.damageType, { id: st.s, dot: true, exact: true });
  sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount: hit.dmg || 0, element: row.damageType }));
}

/**
 * LAY A STACK WITH ITS OWN TICK AND TIME (the engine pieces: a heal over time, a second hit; src/core/hunt/heal-rules.js, reactions.js):
 * `row`'s status on `unit` from unit `by` (applyStatus: its refresh and its stack count), then the stack it laid runs `ms` (a whole number
 * of the row's ticks; with `once`, one tick at its end) and ticks `amt` whole HP each, at least 1. Answers the stack, or null when nothing landed.
 */
export function layStack(inst, sc, unit, row, by, amt, ms, once) {
  if (applyStatus(inst, unit, row, { u: by ? by.id : null, maxHit: 1, runeTier: 1, exact: true }, sc) === null) return null;
  const src = by ? by.id : null;
  let st = null;
  for (const s of unit.statuses) if (s.s === row.id && s.src === src && (s.left === row.durationMs || (s.lg && s.left > row.durationMs))) st = s;
  if (!st) return null;
  /* ONCE (a second hit): one tick at the end of ms; else whole ticks of the row's every */
  const every = once ? ms : row.everyMs;
  const n = once ? 1 : Math.max(1, Math.floor(ms / every));
  st.left = once ? every : lastsFor(by, row, n * every);
  if (st.left > n * every) st.lg = 1;
  st.next = every;
  st.amt = Math.max(1, Math.floor(amt));
  return st;
}

/** TURN THE PAGE (abilities.js `spreads`): every Affliction unit `src` holds on `from` lands on each of `units` too, at its own strength there (a
    Talent's share with it), its time starting again. Draws nothing. */
export function copyAfflictions(inst, from, units, src, sc, pm) {
  const list = stacksOf(from).filter((s) => s.left > 0 && s.src === src && rowOf(s).affliction === true);
  for (const m of units) for (const s of list) {
    applyStatus(inst, m, rowOf(s), { u: src, scale: s.scale }, sc);
    /* (`pm`, a Talent's: a copy lands at least that strong, never stronger again when it is copied on) */
    const pw = Math.max(Number.isInteger(s.pw) ? s.pw : 1000, pm || 0);
    if (pw !== 1000) tuneStacks(m, s.s, src, pw);
  }
}

/** A LONGER STATUS (a modded row's statusMs, talent-rows.js moddedRow): the stack of status `id` source `src` just laid on `m` (its time
    still the row's whole duration) runs `ms` longer. Its `left` is persisted with the world, so a viewed and a closed hunt run it out alike. */
export function stretchStatus(m, id, src, ms) {
  const full = statusRow(id).durationMs;
  for (const st of stacksOf(m)) if (st.s === id && st.src === src && st.left === full) st.left = full + ms;
}

/** TUNE THE STACKS of status `id` that unit `src` holds on `unit` (a branch's status strength, talent-rows.js moddedRow): `pw` permille of
    what it does (status-effects.js; a Bleed's tick, tickOne), `wu` permille of its slow on a monster's wind-up. A field absent is left as
    it is. A ticking status keeps each stack's own strength: only the stack this cast just laid takes `pw`, so a plain Gash never weakens
    the Bleed a stronger Rend laid. */
export function tuneStacks(unit, id, src, pw, wu) {
  for (const st of stacksOf(unit)) {
    if (st.s !== id || st.src !== src) continue;
    if (ticks(rowOf(st)) && (Number.isInteger(st.pw) || st.next !== rowOf(st).everyMs)) continue;
    if (Number.isInteger(pw) && pw !== 1000) st.pw = Math.max(0, pw);
    if (Number.isInteger(wu)) st.wu = Math.max(0, wu);
  }
}

/* ONE TICK of a ticking stack `st` of `row` held by `unit`: a damage tick on it, a heal tick on it, or a ground patch's tick on every
   enemy of its holder standing in it. `part` of one when a longer stack ends between two ticks. Answers nothing; the unit's `alive` tells the caller whether it fell. */
function tickOne(inst, sc, unit, row, st, units, part = 1) {
  /* A STACK WITH ITS OWN TICK (`amt`, whole HP fixed as it landed: layStack, a heal over time or a second hit) reads no roll and no
     pipeline: the share was taken from what already landed */
  if (Number.isInteger(st.amt) && !row.ground) { tickFixed(inst, sc, unit, row, st, units, part); return; }
  /* ON THE SCALE (src/core/hunt/amount.js, 27 section 2.1: "a tick is a share of the target's reference health"): the tick's MEAN, a share
     of its source's top, goes to the pipeline, which draws its one roll; the event names what landed */
  const piped = stepsOn(inst);
  const roll = piped ? 0 : row.tick[0] === row.tick[1] ? row.tick[0] : sc.rng.int(row.tick[0], row.tick[1]);
  /* (a branch's strength, tuneStacks: "Bleed +20% damage" is a tick of 1,200 permille of its plain one) */
  const whole = Number.isInteger(st.pw) ? (st.scale * st.pw) / 1000 : st.scale, scale = part === 1 ? whole : whole * part;
  const amount = piped ? ((row.tick[0] + row.tick[1]) / 2) * (scale / 1000) : tickAmount(roll, scale);
  if (row.heals) {
    const healer = (st.src === null ? null : units.find((u) => u.id === st.src) || null) || unit;
    /* (`to`: the hero it heals, a worn Trait's per-target condition; the Traits that held ride its heal event, src/core/hunt/trait-rules.js) */
    /** @type {{ rng: any, to: any, traits?: string[] }} */
    const hc = { rng: sc.rng, to: unit };
    healTick(inst, sc, unit, st, piped ? healAmount(inst, healer, amount, hc) : chainHeal(inst, healer, amount, hc), hc.traits);
    return;
  }
  if (row.ground && row.lays) {
    /* A PATCH THAT LAYS A STATUS (frozen ground): every enemy of its holder in it takes `lays` from the holder, in id order, no draw */
    const laid = statusRow(row.lays);
    for (const m of units) if (inPatch(unit, m, st, row.ground.r)) applyStatus(inst, m, laid, { u: unit.id, maxHit: 1, runeTier: 1 }, sc);
    if (!row.damageType) return;   // (caltrops cut as well: the damage below)
  }
  if (row.ground) {
    if (!piped) sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount, element: row.damageType, x: st.at[0], y: st.at[1] }));
    let landed = 0;
    for (const m of units) {
      if (!inPatch(unit, m, st, row.ground.r)) continue;
      landed += landHit(inst, sc, unit, m, amount, row.damageType, { id: st.s, dot: true }).dmg || 0;
    }
    if (piped) sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount: landed, element: row.damageType, x: st.at[0], y: st.at[1] }));
    return;
  }
  const source = st.src === null ? null : (units.find((u) => u.id === st.src) || null);
  /* A BLADE THAT CIRCLES ITS HOLDER (`circles`: Every Blade, One for Each) cuts every enemy near it, wherever it walks, for the hero that sent it;
     its last cut lands `fallsPm` of a plain one */
  if (row.circles) {
    const pm = row.fallsPm && st.left <= 0 ? row.fallsPm : 1000;
    let cut = 0;
    for (const m of units) if (m.alive === true && isEnemy(unit, m) && inFight(m) && cheb(m, unit) <= row.circles.r) cut += landHit(inst, sc, source, m, piped ? (amount * pm) / 1000 : Math.floor((amount * pm) / 1000), row.damageType, { id: st.s, dot: true }).dmg || 0;
    if (source && cut) noteMove(inst, source, st.s, cut);
    sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount: cut, element: row.damageType, x: unit.x, y: unit.y }));
    return;
  }
  if (!piped) sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount, element: row.damageType }));
  const hit = landHit(inst, sc, source, unit, amount, row.damageType, { id: st.s, dot: true, ...(row.pierces ? { pierces: true } : {}) });
  if (piped) sc.emit(makeEvent('status_tick', sc.atMs, { t: unit.id, status: st.s, amount: hit.dmg || 0, element: row.damageType }));
}

/** Status hook: stacks tick and expire. */
export function tickStatuses(inst, sc) {
  const units = inst.world.units;
  for (const unit of units) {
    const list = stacksOf(unit);
    if (!list.length) continue;
    if (unit.alive !== true) { dropAll(unit, sc); continue; }
    for (const st of list) {
      st.left -= sc.dtMs;
      const row = rowOf(st);
      /* A status that does not tick (a mark, a slow, a heal cut, a silence) only wears off: status-effects.js reads what it does. */
      if (!ticks(row)) continue;
      st.next -= sc.dtMs;
      /* A LONGER STACK ENDS BETWEEN TWO TICKS: the share of the tick it had run lands with it */
      const cut = st.lg && st.left <= 0 && st.next > 0 ? (row.everyMs - st.next) / row.everyMs : 0;
      if (!(cut > 0) && (st.next > 0 || st.left < 0)) continue;
      if (!(cut > 0)) st.next += row.everyMs;
      tickOne(inst, sc, unit, row, st, units, cut > 0 ? cut : 1);
      if (unit.alive !== true) break;
    }
    if (unit.alive !== true) { dropAll(unit, sc); continue; }
    const gone = new Set(list.filter((st) => st.left <= 0).map((st) => st.s));
    unit.statuses = list.filter((st) => st.left > 0);
    for (const id of gone) if (!countOf(unit, id)) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: id }));
    const held = list.filter((st) => st.left <= 0 && rowOf(st).releases > 0);
    if (held.length) release(inst, sc, unit, held);
  }
}

/* WHAT A HERO HELD BACK (statuses.js `releases`, Give It Back): each stack's share of its blow, on every monster in the fight within that many tiles */
function release(inst, sc, u, held) {
  const row = rowOf(held[0]), amount = Math.floor(held.reduce((a, st) => a + st.scale, 0) / 1000);
  for (const m of inst.world.units.filter((o) => o.alive === true && isFoeOf(u, o) && inFight(o) && cheb(o, u) <= row.releases).sort((a, b) => a.id - b.id)) {
    if (m.alive === true) noteMove(inst, u, 'give_it_back', landHit(inst, sc, u, m, Math.max(1, amount), null, { id: 'give_it_back' }).dmg);
  }
}

/* A unit that died carries nothing on (each status it held ends once). */
function dropAll(unit, sc) {
  const ids = [...new Set(stacksOf(unit).map((st) => st.s))];
  unit.statuses = [];
  for (const id of ids) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: id }));
}
