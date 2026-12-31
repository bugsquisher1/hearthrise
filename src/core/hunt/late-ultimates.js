// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/late-ultimates.js — THE LAST SEVEN TREES' ULTIMATE ABILITIES (last-ultimates.js holds the first eight; Tyler, 2026-12-27). Each is a row
// with a `tree` in src/data/abilities.js and the few lines of its own here.
//
// DON'T LET GO (Long Throw, `rides`): the hero rides its spear to an enemy on the back line, else to the healthiest, kicks it down and is back where it stood. It
//   is after the hero when it gets up. The ride is the screen's: the hero never leaves its tile.
// SCARECROW (Harvest, `lures`): what stands round it leaves the party alone (statuses.js lured) until it bursts. A boss never does.
// POWDER KEG (Breach, `kegs`): a share of all the enemy loses goes in; it blows after its time, or when the enemy falls.
// THROWN BACK (Rear Guard, statuses.js `throwsPm`): while a hero of the party holds it, a monster's blow from more than a tile away lands on the monster.
// BACK FROM THE PAGE (Red Ledger, statuses.js `inks`): the best enemy that fell fights beside the hero, in ink. Nothing can strike it.
// HARVEST SUPPER (Full Barn, `fills`): once so many kills have filled it, everyone in the party eats.
// CROSSED OUT (Broken Seals, statuses.js `endsPm`): a hit that leaves the enemy under that share of its Health finishes it.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { stunFrom } from './big-moves.js';
import { FELL, FELLU, INK, drop, noted, put } from './pack-state.js';
import { fillUp, inkHits, keepPage, readySooner } from './pack-ultimates.js';
import { SUPPER } from '../../data/roads.js';
import { ABILITIES, hitRange } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { stepsOn } from './amount.js';
import { landHit, PIPE_TOP } from './damage.js';
import { makeEvent } from './events.js';
import { cheb, dist2, los } from './grid.js';
import { standsAgain } from './practice.js';
import { noteMove } from './imbue-tally.js';
import { isBoss, stackWith } from './last-ultimates.js';
import { healTaken } from './heal-cut.js';
import { isAlly, isFoe, isHero } from './sides.js';
import { applyStatus, statusRow } from './status.js';
import { engaged, looseOnAlly } from './targeting.js';

const int = (v) => Math.floor(Number(v) || 0);
/* the ms a unit's stack of status `id` has stood, or -1 for none */
const stoodOf = (u, id) => { const st = (u.statuses || []).find((x) => x.s === id && x.left > 0); return st ? STATUSES[id].durationMs - st.left : -1; };
/** One more blow of hero `u`'s on `m`, the middle of what its own lands at `pm` permille; then `more` Health as it is. Answers what both took. */
export function burst(inst, sc, u, m, id, pm, more) {
  const [lo, hi] = hitRange(stepsOn(inst) ? PIPE_TOP : u.maxHit, { hitPm: pm });
  let got = landHit(inst, sc, u, m, stepsOn(inst) ? (lo + hi) / 2 : Math.floor((lo + hi) / 2), null, { id, extra: true }).dmg;
  if (more > 0 && m.alive === true) got += landHit(inst, sc, u, m, more, null, { id, extra: true, exact: true }).dmg;
  return got;
}
/** What hero `u` fights within `r` tiles of `at`, the nearest first. */
export const round = (inst, u, at, r) => engaged(inst, u).filter((m) => m.alive === true && cheb(m, at) <= r).sort((a, b) => dist2(a, at) - dist2(b, at) || a.id - b.id);

/* ── Don't Let Go ── */
/** The enemy hero `u` rides to: one on an ally that is no tank, the nearest to that ally first, else the healthiest in `reach`. */
export function rideAim(inst, u, reach, skip) {
  const near = engaged(inst, u).filter((m) => m.alive && !skip(m) && dist2(u, m) <= reach * reach && los(inst.grid, u, m));
  const far = (m) => { const t = inst.world.units.find((x) => x.id === m.target); return t ? dist2(m, t) : 0; };
  return near.filter((m) => looseOnAlly(inst, u, m)).sort((a, b) => far(a) - far(b) || a.id - b.id)[0] || near.sort((a, b) => int(b.hp) - int(a.hp) || a.id - b.id)[0] || null;
}

/* ── Scarecrow ── */
const STRAW = '~straw';
/** Hero `u` plants it on the tile of `at`. */
export function plant(inst, sc, u, at) { put(u, STRAW, at.y * 65536 + at.x); applyStatus(inst, u, statusRow('scarecrow'), { u: u.id }, sc); }
/** Does the status of `row` leave monster `m` alone: a boss is neither drawn to the straw nor crossed out. */
export const unlured = (inst, row, m) => (!!row.lures || STATUSES[row.status].endsPm > 0) && isBoss(inst, m);

/* ── Powder Keg ── */
const STORE = '~keg';
const KEG = ABILITIES.powder_keg.kegs;
const kegOn = (m) => (m.statuses || []).find((st) => st.s === 'keg' && st.left > 0) || null;
/** The keg hero `u` just set is empty. */
export const emptyKeg = (u) => put(u, STORE, 0);
/** Monster `m` lost `n`: a share goes into the keg on it, never more than it has in all. */
export function fillKeg(inst, m, n) {
  const st = kegOn(m), u = st && inst.world.units.find((x) => x.id === st.src);
  if (u) put(u, STORE, Math.min(int(m.maxHp), (noted(u, STORE) || 0) + Math.floor((n * STATUSES.keg.storesPm) / 1000)));
}
/** The keg on `m` blows, if one is on it: on everything near it, the enemy it was on too while it stands. */
export function blowKeg(inst, sc, m) {
  const st = kegOn(m), u = st && inst.world.units.find((x) => x.id === st.src);
  if (!st) return;
  m.statuses = m.statuses.filter((x) => x !== st);
  sc.emit(makeEvent('status_off', sc.atMs, { t: m.id, status: 'keg' }));
  if (!u || u.alive !== true) return;
  const more = noted(u, STORE) || 0;
  drop(u, STORE);
  for (const o of round(inst, u, m, KEG.r)) if (o.alive === true) noteMove(inst, u, 'powder_keg', burst(inst, sc, u, o, 'powder_keg', KEG.hitPm, more));
}

/* ── Crossed Out ── */
/** Blow `r` left the monster under the line drawn through its name: it takes the rest of it too. */
export function crossOut(inst, m, r) {
  const st = !r.killed && !r.felled && r.dmg > 0 ? stackWith(m, 'endsPm') : null;
  if (!st || int(m.hp) * 1000 > int(m.maxHp) * STATUSES[st.s].endsPm) return;
  r.dmg += Math.max(0, int(m.hp)); m.hp = 0;
  /* (a practice fight's monster stands whole again, as after any blow that fells it: practice.js) */
  if (standsAgain(inst, m)) r.felled = true; else r.killed = true;
  const u = inst.world.units.find((x) => x.id === st.src);
  if (u) { noteMove(inst, u, 'crossed_out', 1); }
}

/* ── Thrown Back ── */
/** Monster `m`'s blow at hero `t` came from afar and a hero of its party throws such things back: it lands on `m` instead. */
export function sentBack(inst, sc, m, t, ability) {
  if ((ability && ability.dot) || m.alive !== true || cheb(m, t) <= 1) return false;
  const u = inst.world.units.find((x) => x.alive === true && isHero(x) && (x === t || isAlly(x, t)) && stackWith(x, 'throwsPm'));
  if (!u) return false;
  noteMove(inst, u, 'thrown_back', burst(inst, sc, u, m, 'thrown_back', STATUSES.thrown_back.throwsPm, 0));
  return true;
}

/* ── Back From the Page ── */
const INKAT = '~ink', INKAS = '~inkas';
/** Hero `u` opens its book: the ink copy stands beside the enemy nearest to the hero. The page says whose shape it wears. */
export function openPage(inst, sc, u) {
  const near = engaged(inst, u).filter((m) => m.alive).sort((a, b) => dist2(a, u) - dist2(b, u) || a.id - b.id)[0];
  put(u, INKAS, noted(u, FELL) === null ? INK.length - 1 : noted(u, FELL)); drop(u, FELL); drop(u, FELLU);
  put(u, INKAT, (near || u).y * 65536 + (near || u).x);
}
/* its blow this sub-step, as the enemy it was would strike (pack-ultimates.js INK) */
function inkStrikes(inst, sc, u) {
  const stood = stoodOf(u, 'paged'), at0 = noted(u, INKAT);
  if (at0 === null) return;
  if (stood < 0) { drop(u, INKAT); drop(u, INKAS); return; }
  const k = INK[noted(u, INKAS) || 0];
  if (stood === 0 || stood % k.everyMs) return;
  const at = { x: at0 % 65536, y: Math.floor(at0 / 65536) }, hit = inkHits(inst, u, at, k);
  if (!hit.length) return;
  if (!k.far) put(u, INKAT, hit[0].y * 65536 + hit[0].x);
  if (k.draws && stood === k.everyMs) for (const m of engaged(inst, u).filter((x) => x.alive).sort((a, b) => dist2(a, at) - dist2(b, at) || a.id - b.id).slice(0, k.draws)) applyStatus(inst, m, statusRow('lured'), { u: u.id }, sc);
  for (const m of hit) if (m.alive === true) {
    noteMove(inst, u, 'back_from_the_page', burst(inst, sc, u, m, 'back_from_the_page', k.pm, 0));
    if (k.stunMs) stunFrom(inst, sc, u, m, k.stunMs - statusRow('stunned').durationMs);
  }
}

/* ── Harvest Supper ── */
const barHas = (inst, id) => (u) => !!(inst.heroes[u.id] && (inst.heroes[u.id].slots || []).some((s) => s && s.slot && s.slot.action && s.slot.action.id === id));
/** Enemy `dead` has just fallen (an arena's hero too): a page for a copy, and a sheaf for the supper. */
export function supperOn(inst, sc, dead) {
  if (!isFoe(dead)) return;
  keepPage(inst, dead, barHas(inst, 'back_from_the_page'));
  fillUp(inst, dead, ABILITIES.harvest_supper, barHas(inst, 'harvest_supper'));
}
/** Hero `u` serves: everyone in its party eats. */
export function serve(inst, sc, u, row) {
  let all = 0;
  for (const h of inst.world.units) {
    if (h.alive !== true || !isHero(h) || !(h === u || isAlly(h, u))) continue;
    const got = Math.min(healTaken(h, Math.floor((int(h.maxHp) * row.feeds) / 1000)), int(h.maxHp) - int(h.hp));
    if (got > 0) { h.hp = int(h.hp) + got; all += got; sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: h.id, amount: got, ability: row.id })); }
    applyStatus(inst, h, statusRow(SUPPER.status), { u: u.id }, sc);
  }
  noteMove(inst, u, row.id, all);
}
/* ── Tear Loose ── */
export const PINS = '~pins';
function tornLoose(inst, sc, u) {
  const n = noted(u, PINS);
  if (n === null) return;
  const held = inst.world.units.filter((m) => m.alive === true && (m.statuses || []).some((st) => st.s === 'pinned' && st.src === u.id && st.left > 0)).sort((a, b) => a.id - b.id);
  if (held.length && STATUSES.pinned.durationMs - Math.min(...held.map((m) => m.statuses.find((st) => st.s === 'pinned' && st.src === u.id).left)) < STATUSES.pinned.tornMs) return;
  drop(u, PINS);
  for (const m of held) if (m.alive === true) burst(inst, sc, u, m, 'tear_loose', ABILITIES.tear_loose.pins.hitPm, 0);
  readySooner(u, n, ABILITIES.tear_loose.pins.soonerMs, sc.atMs);
}

/** What stands or burns for hero `u` this sub-step (abilities.js castAbilities): its scarecrow bursts, its keg blows. */
export function lateDue(inst, sc, u) {
  if (!u.roads || !isHero(u)) return;
  inkStrikes(inst, sc, u);
  tornLoose(inst, sc, u);
  const at = noted(u, STRAW), L = ABILITIES.scarecrow.lures;
  if (at !== null && stoodOf(u, 'scarecrow') >= STATUSES.scarecrow.burstsMs) {
    drop(u, STRAW);
    for (const m of round(inst, u, { x: at % 65536, y: Math.floor(at / 65536) }, L.r)) if (m.alive === true) noteMove(inst, u, 'scarecrow', burst(inst, sc, u, m, 'scarecrow', L.hitPm, 0));
  }
  if (noted(u, STORE) === null) return;
  const m = inst.world.units.find((x) => { const st = kegOn(x); return !!st && st.src === u.id; });
  if (!m) drop(u, STORE); else if (stoodOf(m, 'keg') >= STATUSES.keg.burstsMs) blowKeg(inst, sc, m);
}
