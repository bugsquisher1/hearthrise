// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/cast-view.js — WHAT A CAST OR A MEAL WOULD DO NOW, for the new action bar's tooltips (?ui=iron; owner 2026-12-22: "real
// calculated values throughout"). It asks the engine's own functions about the world the viewed hunt's prediction stands on (live-engine.js
// peek). Display only: it draws no roll and writes nothing to that world, so asking never moves the prediction (tests/hunt-live.mjs LV-CAST).
// Loaded with the bar, never on the town's load.
// ════════════════════════════════════════════════════════════════════════
import { COMBAT_BALANCE } from '../core/combat.js';
import { holds } from '../core/hunt/conditions.js';
import { rowFor } from '../core/hunt/talent-rows.js';
import { FULL, noted } from '../core/hunt/pack-state.js';
import { coolOf } from '../core/hunt/status-effects.js';
import { stepsOn, blowAmount, healAmount, manaOn, supplyOn } from '../core/hunt/amount.js';
import { PIPE_TOP, landHit } from '../core/hunt/damage.js';
import { formulaTable } from '../core/hunt/monster-formula.js';
import { castAmount, versionOf } from '../data/abilities.js';
import { HUNT_STANCES, DEFAULT_STANCE } from '../data/rule-subjects.js';
import { METRICS } from '../data/condition-metrics.js';

/* One hit of `o.row` on `foe`, landed by the engine's own blow on COPIES of the two (the copy's HP past any hit, so nothing falls). */
function hitOn(world, ground, u, foe, o) {
  const a = structuredClone(u), b = Object.assign(structuredClone(foe), { hp: 1e9, maxHp: 1e9 });
  const inst = { ground, monsters: formulaTable(ground.id, o.monsters) || o.monsters, world: { ...world, units: world.units.map((x) => (x === u ? a : x === foe ? b : x)) } };
  const r = landHit(inst, { atMs: o.atMs, rng: o.rng, emit() {} }, a, b, o.amount(), o.row.element || null, { id: o.row.id, mult: o.pm, ...(Number.isInteger(o.row.weakPm) ? { weakPm: o.row.weakPm } : {}) }, false);
  return r.dmg + (r.absorbed || 0);
}

/**
 * WHAT ONE CAST OF `id` BY HERO `u` WOULD DO NOW, for the action bar's tooltip: { cdMs, mana, lands: { kind: 'hit' | 'heal' | 'shield', span:
 * [least, most], foe } or null } as the engine reads them: the move's own row for this hero (its talents), its mana, and its amount at both ends
 * of the roll. A hit's `span` is before anything the target takes off or adds, in the hero's own stance; `foe` is the same hit on the monster it
 * fights now (damage.js landHit, its armor, element and mark), null with none. A critical hit lands more. `version` and `pm` are the cast's
 * (src/shell/cast-facts.js castOf). It draws no roll and writes nothing to the world, so asking never moves the prediction. Null for no such move.
 */
function castViewOf({ world, ground, monsters, atMs }, u, id, version, pm) {
  const row = u ? rowFor(u, id) : null;
  if (!row) return null;
  const inst = { world, ground }, v = versionOf(row, version), piped = stepsOn(inst);
  const lent = u.borrowBlows && Number.isInteger(u.borrowBlows[id]) ? u.borrowBlows[id] : null;
  const top = piped ? (lent === null ? PIPE_TOP : Math.max(1, Math.round((PIPE_TOP * lent) / Math.max(1, u.maxHit)))) : lent === null ? u.maxHit : lent;
  const a = /** @type {{ hit?: number[], heal?: number, shield?: number } | null} */ (castAmount(row, top, u.maxHp, pm));
  const ends = (f) => [f({ int: (lo) => lo, chance: () => false }), f({ int: (_lo, hi) => hi, chance: () => false })];
  let lands = null;
  if (a && a.hit) {
    const mean = (a.hit[0] + a.hit[1]) / 2;
    const mult = (pm * (HUNT_STANCES[u.stance] || HUNT_STANCES[DEFAULT_STANCE]).dealt) / 1000;
    const foe = world.units.find((x) => x.id === u.target && x.alive === true && x.side === 'mon');
    lands = { kind: 'hit', foe: foe && monsters ? ends((rng) => hitOn(world, ground, u, foe, { row, pm, monsters, atMs, amount: piped ? () => mean : () => rng.int(a.hit[0], a.hit[1]), rng })) : null,
      span: piped ? ends((rng) => blowAmount(inst, { source: u, target: { side: 'mon' }, mean, mult, el: 1000, critMult: COMBAT_BALANCE.critMult, tag: { id }, rng }))
      : a.hit.map((n) => Math.max(1, Math.floor((n * mult) / 1000))) };
  } else if (a) {
    const n = a.heal || a.shield || 0, hp = !Number.isInteger(row.healPm) && Number.isInteger(row.healHpPm);
    lands = { kind: a.heal ? 'heal' : 'shield', span: piped ? ends((rng) => healAmount(inst, u, n, { hp: !!a.heal && hp, rng, to: u, shell: !a.heal, recovery: row.type === 'recovery' })) : [n, n] };
  }
  return { cdMs: coolOf(u, row.cdMs), mana: manaOn(inst, u, v.mana, v.full), lands };
}

/* The world `live` stands on and hero `unit` in it, or null. */
const at = (live, unit) => { const p = live && live.peek ? live.peek() : null, u = p && p.st.world.units.find((x) => x.id === unit); return u ? { w: { world: p.st.world, ground: p.st.where.ground, monsters: p.monsters, atMs: p.st.next }, u } : null; };

/** What a cast by hero `unit` would do now (castViewOf). Null with no hunt running. */
export function castView(live, unit, id, version, pm) { const h = at(live, unit); return h ? castViewOf(h.w, h.u, id, version, pm) : null; }

/** The cooldown of ability `id` as hero `unit` casts it now (its talents and a drink's cut counted), in ms. Null with no hunt running. */
export function cooldownOf(live, unit, id) { const h = at(live, unit), row = h ? rowFor(h.u, id) : null; return row ? coolOf(h.u, row.cdMs) : null; }

/** How many kills have filled ability `id` of hero `unit`, of the ones it waits for: [have, need]. Null for one that waits for none, or with no hunt running. */
export function filledOf(live, unit, id) { const h = at(live, unit), row = h ? rowFor(h.u, id) : null; return row && row.fills ? [noted(h.u, FULL) || 0, row.fills] : null; }

/** What a food (`stat` 'hp') or a drink ('mana') of `n` restores to hero `unit` on this ground. Null with no hunt running. */
export function restores(live, unit, stat, n) { const h = at(live, unit); return h ? supplyOn({ world: h.w.world, ground: h.w.ground }, h.u, stat, n) : null; }
/** The same before the hunt: to a hero of `level` on ground `hunt`. The engine's own rule on every Risk; `n` itself on a ground off the scale. */
export const restoresOn = (hunt, level, stat, n) => supplyOn({ world: { risk: 'steady' }, ground: { id: hunt } }, { heroLv: level }, stat, n);

const RANGE = new Map(METRICS.filter((m) => m.range).map((m) => [m.id, m.range]));
/* The number condition `c` reads now, asked of the engine's own test (conditions.js holds): the most it is still at or over. Null with nobody to read. */
function readingOf(cx, c) {
  const range = RANGE.get(c.metric), over = (n) => holds(cx, { ...c, op: 'gte', value: n });
  if (!range || !over(range[0])) return null;
  let [lo, hi] = range;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (over(mid)) lo = mid; else hi = mid - 1; }
  return lo;
}

/** Slot `sl`'s conditions as hero `unit` stands now: [{ held, now }], `now` the whole percent or count each reads (null for a yes or no). Null with no hunt running. */
export function conditionsNow(live, unit, sl) {
  const p = live && live.peek ? live.peek() : null, side = p && p.st.sides.find((x) => x.member.unitId === unit), u = side && p.st.world.units.find((x) => x.id === unit);
  if (!u || !u.alive || !Array.isArray(sl.conditions)) return null;
  const m = side.member, cx = { inst: { world: p.st.world, grid: p.st.where.grid }, u, h: { hs: m.hs, range: m.hero.range, ammo: m.hero.ammo, arm: m.hero.arm || null, items: p.st.items }, slot: sl, aim: null, ally: null, atMs: p.st.next };
  return sl.conditions.map((c) => ({ held: holds(cx, c), now: readingOf(cx, c) }));
}
