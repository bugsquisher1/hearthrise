// ============================================================
// src/core/hunt/monster-spells.js — A MONSTER'S SPELLS (lane/b-area-engine; Tyler 2026-11-08: "the point of Monsters
// having aoe spells is so the whole party takes damage", "the tank absorbing the boss hits and the casters dodging it";
// design: docs/planning/PRIORITY_BOARD.md "2026-11-08 Area spells" §3)
//
// A monster whose row lists spells (src/data/monster-spells.js) casts them; every other monster is untouched: no field
// moves and no die is drawn, so a ground with no spell plays exactly as it did. With the switch off (SPELL_SWITCH, the
// one row that turns every monster's spells on or off) no monster casts, and every ground plays that way.
//
// THE CAST, server-authoritative and drawn on the swing's own dice in the one settle (CLAUDE.md §6), so the browser's
// live view predicts the same warning the settle lands:
//   start   a monster with no live cast, standing on a tile, holding a living hero in a spell's range (line of sight
//           past 1 tile), starts the FIRST spell of its list whose cooldown is up. Its shape is fixed then (shapes.js
//           place: a group spell everywhere, a ring or a cone on the caster, a blast on the target's tile, a line through
//           it) and persisted on the caster as `cast` (marks.js reads it); the windup is the row's, stretched by a Chill on
//           the caster as it starts (damage.js slowedWindup). A marked spell re-aims every ranged hero and caster at once
//           (roles.js: they step off; Melee holds). A `spell` event tells the screen the shape and the windup.
//   windup  the caster stands (movement.js) and makes no swing (damage.js).
//   landing at the windup's end every living hero the shape covers (a group spell: every one) is hit once, in id order,
//           for a roll of the row's spellHit, then the hero's armour as any blow (damage.js landHit: dodge, absorb,
//           resistance to its element, ward), a worn shield taking SHIELD_BRACE off a marked spell. A blow taken, so it
//           trains Defense (Tyler 2026-10-22). The landing restarts the caster's swing clock: the cast was its blow. A
//           `spell_end` event (why 'landed', hits) closes the warning.
//   dropped a caster that falls or leaves the fight (its pack reset) in its windup lands nothing: `spell_end` with why
//           'killed' or 'reset', in the very sub-step it happened (dropCasts runs after every blow of the sub-step). A hero's
//           answer ENDS one the same way (interrupt: the hammer's Stagger, why 'interrupted'), and a PARRIED caster's landing
//           lands nothing on anyone it covers (statuses.js `parry`, the sword's Parry: why 'parried', a `miss` on each).
//   A BOSS (a row with `boss`) is interrupted at most ABILITY_RULES.bossInterrupts times in a row: its next cast is `firm` from its start
//           (the `spell` event says so, so the screen can), no interrupt ends it, and its landing starts the count again. A Parry still turns
//           its blow, and the count stands: the next cast is firm too, until one goes through. A boss that loses its target while hurt keeps
//           its count (its waits are forgotten); one that healed whole starts at none. An attack with a Counter is never firm and never counts.
//   an ATTACK WITH A COUNTER (src/data/foe-attacks.js; its rules are foe-attacks.js's) takes the same path: its one ability stops it, and
//           neither an interrupt nor a Parry does.
//   a MEND  (data/monster-spells.js mends; the Krell's Hold design's engine piece 3, the Pyre Priest "mends the dead in his pull")
//           takes the same path with a packmate for its target: it starts only with one to mend (mendable: the most hurt of
//           its own pack in range, never itself, never a boss whose HP only falls), winds up, stands and makes no swing as any
//           cast, marks nothing (marks.js castShape), and lands one roll of the spell's number back on that packmate (a `heal`
//           naming the spell). Killing the caster in its windup stops it, as it stops any cast.
//   THE MEND'S CAP (data/monster-spells.js MEND_CAP, 12-targets section 10 NK-2: a healer slows a pull, never holds it). A pack's
//           pull keeps one persisted book: `mendCap` (mendCapOf of the pack's summed max HP as the pull began) and `mended`. Its
//           mender opens it on the pull's first sub-step (startPull gives every packmate a target); it closes once none of the pack is
//           in the fight. A landing puts back at most what is left; with none left its menders start no mend until the next pull.
// Each spell keeps its own cooldown, from one cast's start to its next earliest start (`spellCds`).
//
// THE FIRST CAST IS STAGGERED (Tyler 2026-11-08: a pack must not open with every cast at once and repeat in step). As a
// monster joins the fight (the first sub-step it holds a target) each of its spells draws a whole number of sub-steps from 0
// to firstCastSteps(row) (data/monster-spells.js SPELL_STAGGER) and waits that long before its first start, as a cooldown.
// The draw is the swing's own dice, so the settle and the live view stagger alike, viewed or with the browser closed. A
// monster out of the fight (its pack reset) forgets its waits and draws again when it next joins one.
//
// DICE: joining a fight, one `sc.rng.int` per spell whose firstCastSteps is above 0, casters in id order, spells in list
// order; one `sc.rng.int` per hero struck (and landHit's own), one per packmate mended (none past the cap); a start draws
// nothing.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { atTier } from './dial.js';
import { ABILITY_RULES, ABILITIES } from '../../data/abilities.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { spellOn, castsOf, specOf, spellHit, marked, mends, hasCounter, SHIELD_BRACE, firstCastSteps, mendCapOf } from '../../data/monster-spells.js';
import { monsterMaxHit } from '../combat.js';
import { cheb, los } from './grid.js';
import { atRest, unitById, dirOf } from './movement.js';
import { makeEvent } from './events.js';
import { place, covers, SHAPE_KINDS } from './shapes.js';
import { castShape, hiding } from './marks.js';
import { placed, ready, takeTurn, struckBy, attackHit, layAttack, bracedAgainst, parrierOf, braced as saidBraced, noEffect, meets } from './foe-attacks.js';
import { staleIndex } from './unit-index.js';
import { landHit, restart, slowedWindup, rowOf } from './damage.js';
import { stepsOn } from './amount.js';
import { swingRow, spellCdOf } from './boss-phases.js';
import { healTaken } from './heal-cut.js';
import { hasEffect, isHeld } from './status-effects.js';
import { spendFlag, spendOnce } from './status.js';
import { breaksOff } from './danger.js';
import { knockDown } from './knockdown.js';
import { isEnemy, isAlly, isMonster, isHero } from './sides.js';
import { queueOn, reactorsOf } from './react-queue.js';

/* spellCds: { spell id: ms until it may start } while the monster is in a fight, a spell it does not name being ready ({} = every
   spell ready); null = not in a fight, its first casts not drawn yet; a boss's holds
   its interrupts in a row beside them (STOPPED). cast: its live cast (marks.js), or null. mendCap / mended: a
   pack's mend book (THE MEND'S CAP; null = none open). */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['spellCds', 'json'], ['cast', 'json']]),
  world: Object.freeze([]),
  pack: Object.freeze([['mendCap', 'int?'], ['mended', 'int']]),
});

/* THE MEND'S CAP (header): what u's pack may still mend this pull, 0 with no book or no pack. */
const packOf = (inst, u) => (Number.isInteger(u.pocket) && inst.world.packs[u.pocket]) || null;
const bookOpen = (pk) => !!pk && Number.isInteger(pk.mendCap);
const mendLeft = (inst, u) => { const pk = packOf(inst, u); return bookOpen(pk) ? Math.max(0, pk.mendCap - (Number.isInteger(pk.mended) ? pk.mended : 0)) : 0; };
const mendsIn = (list, mrow) => list.some((id) => mends(spellOn(mrow, id)));
/* Open u's pack's book: the pack as its pull began counts one that fell this sub-step (deadMs 0 until clearCorpses, after the casts). */
function openBook(inst, u) {
  const pk = packOf(inst, u);
  if (!pk || bookOpen(pk)) return;
  let hp = 0;
  for (const m of inst.world.units) if (isMonster(m) && m.pocket === u.pocket && (m.alive || m.deadMs === 0)) hp += Number.isInteger(m.maxHp) ? m.maxHp : 0;
  pk.mendCap = mendCapOf(hp);
  pk.mended = 0;
}
/* Close the book of every pack out of the fight: not held, and no living monster of it holding a target. */
function closeBooks(inst) {
  const packs = inst.world.packs;
  for (let p = 0; p < packs.length; p++) {
    const pk = packs[p];
    if (!bookOpen(pk) || pk.aggro) continue;
    if (inst.world.units.some((m) => isMonster(m) && m.alive && m.pocket === p && Number.isInteger(m.target))) continue;
    pk.mendCap = null;
    pk.mended = 0;
  }
}

/* HOW OFTEN IN A ROW A BOSS WAS INTERRUPTED, kept in its spellCds: a field of its own would move the stored world's shape, which
   restarts every running hunt (world-state.js decodeStored). No spell's id; a count, never a wait. Below zero while a hurt boss has no
   target: the same count, with its first casts still to draw (outWaits). */
const STOPPED = '*stopped';
const stoppedOf = (u) => (u.spellCds && u.spellCds[STOPPED]) || 0;
function setStopped(u, n) {
  if (!u.spellCds || n === stoppedOf(u)) return;
  const { [STOPPED]: _, ...cds } = u.spellCds;
  u.spellCds = n ? { ...cds, [STOPPED]: n } : cds;
}

/* What a monster out of the fight keeps of its spellCds: nothing, or a hurt boss's count alone. */
const outWaits = (u) => (stoppedOf(u) && u.hp < u.maxHp ? { [STOPPED]: -Math.abs(stoppedOf(u)) } : null);

/* Why a live cast can no longer land, or null: its caster fell, or left the fight (a pack reset clears its target). */
const outOf = (u) => (!u.alive ? 'killed' : !Number.isInteger(u.target) ? 'reset' : null);

function drop(inst, u, sc, why) {
  const s = u.cast.s;
  if (hiding(u)) staleIndex(inst);
  u.cast = null;
  sc.emit(makeEvent('spell_end', sc.atMs, { u: u.id, spell: s, why, hits: 0 }));
}

/** THE ANSWER THAT ENDS A WIND-UP (abilities.js `interrupts`, the hammer's Stagger; docs/design/redesign/23-spell-audit.md section 4):
    monster `u`'s live cast, a spell or a role's heavy blow, lands nothing, as a fallen caster's lands nothing: `spell_end` with why
    'interrupted', now. Its cooldown runs on from its start (begin set it), so the spell comes back as if it had landed, and its swing
    clock is the caller's (a push, `pushMs`). A boss's `firm` cast goes on (header). AN ATTACK WITH A COUNTER (src/data/foe-attacks.js) ends for its Counter alone: on one, hero
    `by`'s `ability` changes nothing and says so (foe-attacks.js noEffect). Answers whether a wind-up was ended. Draws nothing. */
export function interrupt(inst, u, sc, by, ability) {
  if (!u || !u.cast || typeof u.cast !== 'object') return false;
  if (u.cast.counter) { if (!meets(ability, u.cast.counter)) noEffect(sc, by, u, u.cast.s, ability); return false; }
  if (u.cast.firm === true) return false;
  if ((rowOf(inst, u.kind) || {}).boss === true) setStopped(u, stoppedOf(u) + 1);
  drop(inst, u, sc, 'interrupted');
  return true;
}

/**
 * THE PACKMATE A MEND OF `sp` FROM `u` WOULD TAKE NOW, or null: a living monster of u's own pack (its pocket), not u, missing HP,
 * within the spell's range (line of sight past 1), and not a boss whose HP only falls (a row with `phases`: boss-phases.js reads
 * his lines from his falling HP); the lowest share of its max HP first (compared whole: hp x other's max), ties to the lower id.
 * The rule a hero healer's ally pick has (abilities.js targetFor 'ally'). None past the cap (THE MEND'S CAP). Pure.
 */
function mendable(inst, u, sp) {
  if (mendLeft(inst, u) <= 0) return null;
  let best = null;
  for (const m of inst.world.units) {
    if (m === u || !isAlly(u, m) || !m.alive || m.pocket !== u.pocket || !(m.hp < m.maxHp)) continue;
    if ((rowOf(inst, m.kind) || {}).phases) continue;
    const d = cheb(u, m);
    if (d > sp.range || (d > 1 && !los(inst.grid, u, m))) continue;
    if (!best || m.hp * best.maxHp < best.hp * m.maxHp || (m.hp * best.maxHp === best.hp * m.maxHp && m.id < best.id)) best = m;
  }
  return best;
}

/* THE TARGET a cast of `sp` from `u` would take now, or null: a MEND's packmate (mendable); any other spell's living hero target,
   in range (line of sight past 1). */
function castTarget(inst, u, sp) {
  if (mends(sp)) return mendable(inst, u, sp);
  const t = unitById(inst, u.target);
  if (!t || !t.alive || !isEnemy(u, t)) return null;
  const d = cheb(u, t);
  /* (blinded, White Out: only what it can touch) */
  return d > (hasEffect(u, 'blinds') ? 1 : sp.range) || (d > 1 && !los(inst.grid, u, t)) ? null : t;
}

/* Start spell `id` (row `sp`) when its caster can: in a fight, standing, with a target (castTarget). Its shape is placed now; a
   MEND's is its packmate's tile, and the packmate rides on the cast as `t` (the persisted json: the world's shape does not move;
   it marks nothing, marks.js castShape). Answers whether it started. */
function begin(inst, sc, u, id, sp) {
  if (!Number.isInteger(u.target) || !atRest(u) || (hasCounter(sp) && !ready(inst, u, sp))) return false;
  const t = castTarget(inst, u, sp);
  if (!t) return false;
  const ms = slowedWindup(u, sp.windupMs, inst);
  const firm = !hasCounter(sp) && stoppedOf(u) >= ABILITY_RULES.bossInterrupts ? { firm: true } : {};
  /* (a mend, and an attack's strike or self, is no shape on the ground: its record is its target's tile) */
  const s = SHAPE_KINDS[sp.shape] ? place(specOf(sp), u, t) : { kind: sp.shape, ox: t.x, oy: t.y, dx: 0, dy: 0, r: 0, len: 0 };
  u.cast = { s: id, ms, left: ms, kind: s.kind, x: s.ox, y: s.oy, dx: s.dx, dy: s.dy, r: s.r, len: s.len, ...(mends(sp) ? { t: t.id } : {}), ...(hasCounter(sp) ? placed(inst, u, sp, t) : {}), ...firm };
  if (sp.hides) staleIndex(inst);
  /* a boss's hasted spell under his enrage line waits less (boss-phases.js spellCdOf); every other spell its row's cdMs */
  u.spellCds = Object.assign({}, u.spellCds || {}, { [id]: spellCdOf(u, id, sp.cdMs) });
  u.dir = dirOf(t.x - u.x, t.y - u.y);
  /* A NEW MARK RE-AIMS every hero that answers one (a ranged hero or a caster steps off: roles.js), at once. A group
     spell marks no ground: nobody moves for it. */
  if (marked(sp)) {
    for (const h of inst.world.units) {
      const row = isEnemy(u, h) && h.alive ? HUNT_ROLES[h.role] : null;
      if (row && !row.melee) h.aiMs = 0;
    }
  }
  sc.emit(makeEvent('spell', sc.atMs, { u: u.id, t: t.id, spell: id, shape: s.kind, x: s.ox, y: s.oy, dx: s.dx, dy: s.dy, r: s.r, len: s.len, ms, ...(sp.hides ? { hide: true } : {}), ...firm }));
  /* A WIND-UP AT A HERO (a reaction's `windup`, react-queue.js; lane/signatures-batch-5, Night Carter's Boots): every OTHER hero of its side
     that reacts to one sees it, the hero `t` and the monster `src` (a mend aims at a packmate: no hero, no moment) */
  if (isHero(t)) for (const h of reactorsOf(inst)) if (h !== t && isAlly(h, t)) queueOn(inst, h, 'windup', { t, src: u });
  return true;
}

/* The landing: every living hero the shape covers, in id order, takes one hit; a worn shield braces a marked one. A MEND puts one
   roll of the same number back on the packmate it named, never past its max HP or the cap (THE MEND'S CAP), and nothing on one that
   fell or left the fight meanwhile (a pack reset heals it whole): its `heal` names the spell (tally.js credits a heal to a hero only),
   its hits are 0 or 1. */
function land(inst, sc, u, sp) {
  const s = castShape(u);
  const id = u.cast.s;
  const plainRow = atTier(rowOf(inst, u.kind), inst.tier), row = swingRow(u, plainRow);   // the instance's row, as a swing reads it (damage.js)
  /* (an attack with a Counter is as strong at the end of a fight as at its start: his enrage raises his swings, never the blow a party has learned) */
  const maxHit = hasCounter(sp) ? attackHit(inst, monsterMaxHit(plainRow)) : monsterMaxHit(row);
  /* (an attack that only lays a status lands no hit: its number is its tick's) */
  const lands = sp.hitPm > 0;
  const [lo, top] = lands ? spellHit(maxHit, sp) : [0, 0];
  const t = mends(sp) ? unitById(inst, u.cast.t) : null;
  /* (a pack reset takes the caster out of the fight too, which drops the cast before it lands: dropCasts) */
  const left = t ? mendLeft(inst, u) : 0;
  const mended = !!t && t.alive && isAlly(u, t) && t.pocket === u.pocket && t.hp < t.maxHp && left > 0;
  const one = sp.shape === 'strike' ? struckBy(inst, sc, u, sp) : null;
  const struck = one ? [one] : s ? inst.world.units.filter((h) => isEnemy(u, h) && h.alive && covers(s, h.x, h.y)).sort((a, b) => a.id - b.id) : [];
  /* A PARRIED CASTER (statuses.js `parry`, the sword's Parry): the landing is its blow, so it lands nothing; the stack is spent on it, every
     hero it covered is missed and its spell_end says why. A mend, or a landing that covers nobody, strikes no hero and spends none. An
     attack with another Counter is not turned by one: No Effect, and the Parry stands for the caster's next blow (src/data/foe-attacks.js) */
  const turned = !hasCounter(sp) || (ABILITIES[sp.counter] || {}).status === 'parried';   // (a Parry's answer: Spirit Blades' Crossed Blades)
  const by = hasCounter(sp) ? parrierOf(inst, u) : null;
  const parried = turned && struck.length > 0 && spendFlag(u, 'parry', sc);
  if (by && lands && struck.length) { if (turned) saidBraced(sc, by, u, id, 'parry'); else noEffect(sc, by, u, id, 'parry'); }
  if (hiding(u)) staleIndex(inst);
  u.cast = null;
  restart(u, inst);
  if (!hasCounter(sp) && !parried) setStopped(u, 0);
  sc.emit(makeEvent('spell_end', sc.atMs, { u: u.id, spell: id, why: parried ? 'parried' : 'landed', hits: mends(sp) ? (mended ? 1 : 0) : parried ? 0 : struck.length }));
  if (parried) { for (const h of struck) sc.emit(makeEvent('miss', sc.atMs, { u: u.id, t: h.id, parried: true })); return; }
  if (mended) {
    /* (a Withered packmate takes the mend cut: heal-cut.js, the hero's Blight) */
    const got = Math.min(t.maxHp - t.hp, healTaken(t, sc.rng.int(lo, top)), left);
    t.hp += got;
    const pk = packOf(inst, u);
    pk.mended = (Number.isInteger(pk.mended) ? pk.mended : 0) + got;
    sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: t.id, amount: got, spell: id }));
  }
  if (sp.lays || sp.calls) layAttack(inst, sc, u, sp, struck, maxHit);
  if (!lands) return;
  const plain = { id };
  const braced = { id, mult: 1000 - SHIELD_BRACE.markedPm };
  /* on the scale the pipeline draws the one roll from the hit's mean (src/core/hunt/amount.js) */
  const piped = stepsOn(inst);
  /* A CRUSHING BLOW is the Counter's to take, never a worn shield's (src/data/foe-attacks.js bracePm): one hero holding it under the blow
     holds it for everyone the blow reaches, and is the one `counter` it says */
  const holder = sp.bracePm > 0 ? struck.find((h) => h.alive && bracedAgainst(h, sp)) || null : null, held = holder !== null;
  if (held) saidBraced(sc, holder, u, id, sp.counter);
  for (const h of struck) {
    if (!h.alive) continue;
    const tag = sp.bracePm > 0 ? (held ? { id, mult: sp.bracePm } : plain) : marked(sp) && h.shieldWorn === true ? braced : plain;
    landHit(inst, sc, u, h, piped ? (lo + top) / 2 : sc.rng.int(lo, top), sp.element || null, tag, false);
  }
  if (struck.length && marked(sp)) knockDown(inst, sc, u, struck);
  /* the landing was the caster's blow: a one-blow status it held (statuses.js `once`, Blunted) is spent on it */
  if (struck.length) spendOnce(u, sc);
}

/* THE FIRST CASTS of a monster joining a fight: { spell id: ms to wait }, each a drawn whole number of sub-steps (header). */
function firstCasts(sc, list, row) {
  const cds = {};
  for (const id of list) {
    const steps = firstCastSteps(spellOn(row, id));
    const wait = steps > 0 ? sc.rng.int(0, steps) * sc.dtMs : 0;
    if (wait > 0) cds[id] = wait;
  }
  return cds;
}

/** The spell hook (world-step.js, after the swings: a landing restarts the swing clock as a swing does, so the next swing
    comes a full interval after it): every monster's cooldowns, windup and landing, in id order. */
export function castSpells(inst, sc) {
  closeBooks(inst);
  /* (in a swing, world-step.js's `indexed`, a kind's list is read once) */
  const lists = inst.indexed === true ? (inst.castLists || (inst.castLists = new Map())) : null;
  for (const u of inst.world.units) {
    if (!isMonster(u)) continue;
    /* what it casts now (data/monster-spells.js castsOf: its row's list, or nothing while the switch is off) */
    let list = lists ? lists.get(u.kind) : undefined;
    if (!list) { list = castsOf(rowOf(inst, u.kind)); if (lists) lists.set(u.kind, list); }
    /* a spell row as this monster casts it (data/monster-spells.js spellOn: a derived row's own, monster-formula.js, else the table's) */
    const mrow = rowOf(inst, u.kind);
    if (u.cast) {
      /* a cast its caster no longer casts (its row gone, off its list, the switch off) lands nothing: a stored windup never outlives a deploy */
      const why = outOf(u) || (spellOn(mrow, u.cast.s) && list.includes(u.cast.s) ? null : 'reset');
      if (why) { drop(inst, u, sc, why); continue; }
    }
    if (!u.alive) continue;
    if (!list.length && !u.cast && !u.spellCds) continue;
    /* out of the fight with nothing winding up: its waits are forgotten, and it draws its first casts again when it joins one */
    if (!u.cast && !Number.isInteger(u.target)) { u.spellCds = outWaits(u); continue; }
    /* (THE MEND'S CAP: a mender in the fight opens its pack's book) */
    if (mendsIn(list, mrow)) openBook(inst, u);
    if (!u.spellCds) u.spellCds = firstCasts(sc, list, mrow);
    else if (stoppedOf(u) < 0) u.spellCds = { ...firstCasts(sc, list, mrow), [STOPPED]: -stoppedOf(u) };
    else {
      const next = {};
      for (const [k, ms] of Object.entries(u.spellCds)) { const left = k === STOPPED ? ms : ms - sc.dtMs; if (left > 0) next[k] = left; }
      u.spellCds = next;
    }
    if (u.cast) {
      u.cast.left = Math.max(0, u.cast.left - sc.dtMs);
      /* (a spell due to land after a hero went under the Danger scale's line waits: the break-off resets its caster first, danger.js breaksOff) */
      if (u.cast.left === 0 && !breaksOff(inst)) land(inst, sc, u, spellOn(mrow, u.cast.s));
      continue;
    }
    /* A SILENCED caster (status-effects.js: Cold Palm's Silenced) starts nothing while it lasts; its waits run on, so it casts when it ends */
    if (isHeld(u)) continue;
    /* (an attack with a Counter ignores silence: Hush is no second way to stop one) */
    const hushed = hasEffect(u, 'silence');
    for (const id of list) {
      if (u.spellCds && u.spellCds[id] > 0) continue;
      const sp = spellOn(mrow, id);
      if (hushed && !hasCounter(sp)) continue;
      if (!begin(inst, sc, u, id, sp)) continue;
      if (sp.turns) takeTurn(inst, u);
      break;
    }
  }
}

/** The drop hook (world-step.js, after every blow of the sub-step): a caster that fell or left the fight drops its cast. */
export function dropCasts(inst, sc) {
  for (const u of inst.world.units) {
    if (!isMonster(u) || !u.cast) continue;
    const why = outOf(u);
    if (why) drop(inst, u, sc, why);
  }
}
