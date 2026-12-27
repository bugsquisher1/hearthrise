// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/reading.js — ONE READING OF A HERO'S TALENTS: what is learned (or planned), what the next press could learn and what
// it would change. The window's parts and both of its looks draw from this; the rules are src/core/roads.js, the section is the server's.
//
//   viewOf(cs, sc)                    the build on the table: the hero's own on one weapon type, or the plan
//   reach(v, road, k, pick)           what a press on step `k` takes: every step up to it, its points, the build after, what stands in the way
//   reachRank(v, id, to), reachBonus(v, road)      the same of an attribute's rank and of a Bonus Rank
//   lockOf(v, road, k), whyWords(v, block, n)      what stands in the way, in words
//   totalsOf(b), changesOf(a, b)      every number a build adds up to, and those that differ between two
//   neededLevel(b)                    the Level a build needs
//   fxName, fxShort, fxSays, signed   an effect in words (src/data/text/roads.js)
// No server write and no DOM: the presses are presses.js.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES, pairedWith } from '../../../data/abilities.js';
import { STATUSES } from '../../../data/statuses.js';
import { ALWAYS_ON, EFFECTS, EXPERTISE, expertiseFor, expertiseOf, FAVORED, HEARTH, LEAP, LOOP, PAGES, TWICE, WAVE, LIMITS, ROADS, ROAD_RULES, STEPS, attributeOf, favoredOf, roadOf, roadsOf } from '../../../data/roads.js';
import { autoSpend, bonusBlock, bothAt, buildOn, buildProblems, cleanBuild, effectsOf, heldAt, hearthBlock, levelFor, PLAN_LEVEL, pointsAt, spentHearth, spentRoad, stepBlock } from '../../../core/roads.js';
import { ROAD_SAYS } from '../../../data/road-says.js';
import { hasText, t } from '../../../render/player-text.js';
import '../../../data/text/late/roads.js';
import { MINUS } from '../../../render/format.js';
import { dec, joinWords } from '../../../data/lang.js';
import { HUNT_INDEX } from '../../../data/hunts.js';
import { huntOpenIn } from '../../../session/roster-read.js';
import { buildOf, talentsOf } from '../../../session/talent-sections.js';
import { abilityName } from '../../widgets/bits.js';

export const FULL = STEPS.length, VOW = FULL - 1;
/** A plan may stand for any Level: the server judges a saved one at the last (1946 hr_talent_build_save). */
export { PLAN_LEVEL };
export const WEAPONS = Object.freeze([...new Set(ROADS.map((r) => r.weapon))]);
const PICKS = Object.freeze(['c1', 'c2']);
export const isPick = (k) => PICKS.includes(STEPS[k]);
/** A weapon type by its name. */
export const weaponName = (w) => t('roads.weapon_' + w);

// ── THE BUILD ON THE TABLE ──────────────────────────────────────────────
/** One reading, or null while the server sends no Talents. `sc`: the window's scratch (view, weapon, plan). */
export function viewOf(cs, sc) {
  const tl = talentsOf(cs);
  if (!tl) return null;
  const weapon = WEAPONS.includes(sc.view) ? sc.view : sc.weapon || tl.hand || WEAPONS[0], own = buildOf(tl, weapon), plan = !!sc.plan, b = plan ? buildOn(sc.plan, weapon) : own;
  const level = plan ? PLAN_LEVEL : tl.level, P = plan ? pointsAt(PLAN_LEVEL) : tl.points;
  return { cs, tl, now: tl.level, level, weapon, isHearth: sc.view === 'hearth', own, plan, b, busy: !!sc.pending, hunting: huntOpenIn(cs.read('hunt')),
    left: { road: Math.max(0, P.road - spentRoad(b)), hearth: Math.max(0, P.hearth - spentHearth(b)) } };
}
export const stepsOn = (b, id) => b.steps[id] || 0;
export const ranksOn = (b, id) => b.hearth[id] || 0;
export const keepsBoth = (b, id, c) => b.both.includes(id + '.' + c);
/** THE BIG MOVE of Road `r`: the Talent of its second pick that gives an ability a new form, or null. It is always the last of three. */
const BIG = Object.freeze([...Object.keys(TWICE), 'leap', 'wave', 'pages']);
export const bigOf = (r) => r.c2.find((o) => o.fx.some((e) => BIG.includes(e.k))) || null;
/** The ability Road `id` teaches (abilities.js `tree`), or the one it keeps on (`always`, roads.js ALWAYS_ON: no slot, nothing given up): a big move that comes with its eighth step, whichever Talent is picked there; or null. */
export const skillOf = (id) => Object.values(ABILITIES).find((a) => a.tree === id && a.active) || (Object.hasOwn(ALWAYS_ON, id) ? { ...ALWAYS_ON[id], always: true } : null);
/** The big move of Road `r` by its name, a Talent's or an ability's, or ''. */
export const bigIn = (r) => { const o = bigOf(r), a = skillOf(r.id); return o ? o.n : a ? abilityName(a.id) : ''; };
export const BIG_AT = STEPS.indexOf('c2');
/** The big move of a weapon type that is no Talent: an ability of its own, or a Signature's. */
export const BIG_ELSEWHERE = Object.freeze({ shield: Object.freeze({ ability: 'shield_throw' }), destruction: Object.freeze({ signature: 'bellowsmouth_wand' }) });
/** The Roads walked past the seventh step, the furthest first. */
export const deepRoads = (b) => Object.keys(b.steps).filter((id) => b.steps[id] > ROAD_RULES.half).sort((x, y) => b.steps[y] - b.steps[x] || (b.bonus[y] || 0) - (b.bonus[x] || 0));
/** The Road a build is known by: its furthest, or null. */
export const mainRoad = (b) => deepRoads(b)[0] || Object.keys(b.steps).sort((x, y) => b.steps[y] - b.steps[x])[0] || null;
export const roadsOpen = (v) => (v.level >= ROAD_RULES.secondRoadLevel ? 2 : 1);
export const bothLeft = (v) => bothAt(v.level) - v.b.both.length;

// ── WHAT A PRESS WOULD TAKE ─────────────────────────────────────────────
/* `b` with its next step on Road `id` learned */
function stepOn(b, id, pick) {
  const n = stepsOn(b, id), kind = STEPS[n];
  return cleanBuild({ ...b, steps: { ...b.steps, [id]: n + 1 }, picks: PICKS.includes(kind) ? { ...b.picks, [id + '.' + kind]: pick } : b.picks });
}
/** { n: points, build, block }: `block` null when the points and the rules allow it; else { why, level?, at? } with `build` the build all the same. */
export function reach(v, id, k, pick) {
  const from = stepsOn(v.b, id), n = Math.max(0, k + 1 - from);
  let b = v.b, block = /** @type {any} */ (n ? null : { why: 'done' });
  for (let i = from; i <= k; i++) {
    /* a pick on the way is the player's: it is never chosen by a press further up */
    if (i < k && isPick(i)) block = block || { why: 'pick', at: STEPS[i] };
    block = block || stepBlock(b, id, v.level);
    b = stepOn(b, id, pick);
  }
  return { n, build: b, block };
}
export function reachRank(v, id, to) {
  const from = ranksOn(v.b, id), n = Math.max(0, to - from);
  let b = v.b, block = n ? null : { why: 'done' };
  for (let i = from; i < to; i++) {
    block = block || hearthBlock(b, id, v.level);
    b = cleanBuild({ ...b, hearth: { ...b.hearth, [id]: i + 1 } });
  }
  return { n, build: b, block };
}
export function reachBonus(v, id) {
  return { n: 1, build: cleanBuild({ ...v.b, bonus: { ...v.b.bonus, [id]: (v.b.bonus[id] || 0) + 1 } }), block: bonusBlock(v.b, id, v.level) };
}
/** What a pick says once it keeps every Talent it offers. */
export const keptWords = (id, c) => t(roadOf(id)[c].length > 2 ? 'roads.all_talents' : 'roads.both');
/** The build with the other Talent at a pick, and with both. */
export const switched = (b, id, c, pick) => cleanBuild({ ...b, picks: { ...b.picks, [id + '.' + c]: pick } });
export const withBoth = (b, id, c) => cleanBuild({ ...b, both: b.both.concat(id + '.' + c) });
/** The build with step `k` of Road `id` and all past it taken out, and with an attribute at `n` ranks. */
export function without(b, id, k) {
  const steps = { ...b.steps, [id]: k }, bonus = { ...b.bonus };
  delete bonus[id];
  return cleanBuild({ ...b, steps, bonus });
}
export const atRank = (b, id, n) => cleanBuild({ ...b, hearth: { ...b.hearth, [id]: n } });
/** Is Road `id` held at its seventh step by another one the hero walked further (until a reset, or Level 100)? */
export const heldBack = (v, id) => { const deep = deepRoads(v.b); return !v.plan && deep.length > 0 && !deep.includes(id) && deep.length >= roadsOpen(v); };
/** A whole build at the hero's Level (or the first one that reaches it) with the big move of Road `id`: its Road first, placed as auto-spend would, the
    hero's own Hearth kept. For the planner: nothing is spent. */
export function bigBuild(v, id) {
  const r = roadOf(id), b = autoSpend(cleanBuild({ weapon: r.weapon, follow: id, hearth: v.own.hearth }), Math.max(v.now, BIG_LEVEL));
  return bigOf(r) ? switched(b, id, 'c2', bigOf(r).id) : b;
}
/** The first Level with the points for a big move. */
export const BIG_LEVEL = (() => { let L = 1; while (pointsAt(L).road <= BIG_AT) L++; return L; })();
/** Does this press walk a Road past its seventh step for the first time (what the hero is asked about)? */
export const commits = (v, id, k) => !v.plan && k >= ROAD_RULES.half && stepsOn(v.b, id) <= ROAD_RULES.half;

// ── WHAT STANDS IN THE WAY ──────────────────────────────────────────────
export const pickName = (id, c) => ROAD_SAYS[id][c];
export const rankNo = (k) => STEPS.slice(0, k + 1).filter((s) => s === 'rank').length;
/** A step by its name: "Gatehouse Rank 2", the pick's own, the Vow's. */
export function stepName(id, k) {
  const kind = STEPS[k], r = roadOf(id);
  return kind === 'rank' ? t('roads.rank_of', { name: r.n, n: rankNo(k) }) : kind === 'vow' ? r.vow.n : pickName(id, kind);
}
export function whyWords(v, block, n, id) {
  switch (block.why) {
    case 'level': if (id && block.level === ROAD_RULES.secondRoadLevel && heldBack(v, id)) return t('roads.requires_reset');
      return t('roads.requires_level', { level: block.level });
    case 'roads': return t('roads.roads_chosen');
    case 'pick': return t('roads.requires', { what: pickName(id, block.at) });
    case 'choose': return t('roads.choose_one');
    case 'full': return t('roads.all_ranks_used', { n: ROAD_RULES.hearthPoints });
    case 'ranks': return t('roads.requires', { what: t('roads.rank_of', { name: roadOf(id).n, n: 9 }) });
    default: return '';
  }
}
/** What keeps step `k` shut whatever the points, or '' (the step the hero stands before is open while its points are still to come). */
export function lockOf(v, id, k) {
  const n = stepsOn(v.b, id);
  if (k < n) return '';
  const r = reach(v, id, k);
  if (!r.block) return '';
  return r.block.why !== 'points' ? whyWords(v, r.block, r.n, id) : k > n ? t('roads.requires', { what: stepName(id, k - 1) }) : '';
}
/** 'learned' | 'planned' | 'available' | 'locked'. */
export const toneOf = (v, id, k) => (stepsOn(v.b, id) > k ? (stepsOn(v.own, id) > k ? 'learned' : 'planned') : lockOf(v, id, k) ? 'locked' : 'available');
/** Can the next point go here? */
export const opensNext = (v, id, k) => stepsOn(v.b, id) === k && !stepBlock(v.b, id, v.level);
export const opensRank = (v, id, k) => ranksOn(v.b, id) === k && k < ROAD_RULES.hearthMax && !hearthBlock(v.b, id, v.level);
export const STATE_WORDS = Object.freeze({ learned: 'roads.learned', planned: 'roads.planned', available: 'roads.available' });
export const stateOf = (v, id, k) => { const tone = toneOf(v, id, k); return tone === 'locked' ? lockOf(v, id, k) : STEPS[k] === 'vow' && tone === 'learned' ? t('roads.active') : t(STATE_WORDS[tone]); };

/** The Level a build needs, at least 1. */
export const neededLevel = (b) => levelFor({ ...b, weapon: b.weapon || 'sword' });   // (the Hearth alone has no weapon type)

// ── THE NUMBERS ─────────────────────────────────────────────────────────
const keyOf = (e) => e.k + (e.type ? '_' + e.type : '');
const kindOf = (key) => (key.startsWith('type_') ? 'type' : key);
/** An effect that reaches the party (or the enemies) rather than the hero alone. */
export const forParty = (key) => EFFECTS[kindOf(key)].to !== 'self';
/** +1 a number that helps, -1 one that costs. */
export const goodOf = (key, bp) => Math.sign(bp) * EFFECTS[kindOf(key)].good;
export const limitOf = (key) => LIMITS[key] || 0;
/** Does a total stand at its limit? A limit holds what helps, never a drawback. */
export const atLimit = (key, bp) => goodOf(key, bp) > 0 && !!limitOf(key) && Math.abs(bp) >= limitOf(key);

/** Does the next Road step of build `b` add damage of its own on the two starting grounds (src/data/amount.js firstBonus), at their Levels? */
export const firstLeft = (v) => v.now <= HUNT_INDEX.millrace_sewer.band[1] && Object.values(v.b.steps).reduce((a, n) => a + n, 0) < ROAD_RULES.firstSteps;
export const FIRST_FX = Object.freeze({ k: 'dealt', bp: ROAD_RULES.firstStepBp });

/** Every number build `b` adds up to, by its key: { key, bp (held to the hero's own limit), src: [[the row's name, bp]] }. */
export function totalsOf(b) {
  const out = new Map();
  for (const e of effectsOf(b)) {
    if (e.k === 'flame' || e.k === 'supper') continue;   // (an Ultimate Ability that is always on, no number of the build's: skillOf says it)
    const key = keyOf(e), x = out.get(key) || { key, bp: 0, src: [] };
    x.bp += e.bp;
    x.src.push([sourceName(b, e.from), e.bp, e.from]);
    out.set(key, x);
  }
  for (const x of out.values()) { x.bp = heldAt(x.key, Math.round(x.bp)); if (!x.bp) out.delete(x.key); }
  return out;
}
function sourceName(b, from) {
  const [kind, id] = from.split(':');
  if (kind === 'road') return roadOf(id).n;
  if (kind === 'hearth') return attributeOf(id).n;
  if (kind === 'expertise') return t('roads.expertise');
  for (const r of roadsOf(b.weapon)) { if (kind === 'vow' && r.vow.id === id) return r.vow.n; const o = r.c1.concat(r.c2).find((x) => x.id === id); if (o) return o.n; }
  return '';
}
/** What differs between two builds: [{ key, from, to }]. */
export function changesOf(a, b) {
  const A = totalsOf(a), B = totalsOf(b), at = (m, k) => (m.has(k) ? m.get(k).bp : 0);
  return [...new Set([...A.keys(), ...B.keys()])].map((key) => ({ key, from: at(A, key), to: at(B, key) })).filter((x) => x.from !== x.to);
}

// ── AN EFFECT IN WORDS ──────────────────────────────────────────────────
/* hundredths of a percent as a player reads them: 0.35, 4.3, 12.5 */
const amount = (bp) => { const n = Math.abs(bp) / 100; return dec(n >= 1 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100) + '%'; };
export const share = amount;
export const signed = (bp) => (bp ? (bp < 0 ? MINUS : '+') + amount(bp) : '0%');
/* an effect's kind as its rows spell it: lowTaken, fx_low_taken */
const spelled = (key) => key.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
export const fxName = (key) => t('roads.fx_' + spelled(key));
export const hasShort = (key) => hasText('roads.st_' + spelled(key));
export const fxShort = (key) => (hasShort(key) ? t('roads.st_' + spelled(key)) : fxName(key));

const TYPES = Object.freeze({ type_primary: ['primary'], type_rune: ['rune'], type_area: ['area'], type_area_rune: ['area', 'rune'], type_control: ['control'], recov: ['recovery'], control: ['control'], guard: ['protection'], cover: ['protection'] });
/* the abilities whose Affliction ticks on, by their own mark */
const curses = (a) => !!a.status && !!STATUSES[a.status] && STATUSES[a.status].affliction === true;
/* the abilities an effect names on one weapon type: the Counter by its mark, the rest by their type */
function movesOf(weapon, key) {
  const mine = Object.values(ABILITIES).filter((a) => a.disciplines.includes(weapon)), of = TYPES[key];
  return (key === 'counter' ? mine.filter((a) => a.counter) : key === 'finisher' ? mine.filter((a) => a.low) : key === 'affliction' ? mine.filter(curses) : key === 'spread' ? mine.filter((a) => a.spreads) : of ? of.flatMap((type) => mine.filter((a) => a.type === type)) : []).map((a) => a.n);
}
/** One effect as a sentence, naming the abilities it means on weapon type `weapon`. */
export function fxSays(e, weapon) {
  const key = keyOf(e), says = spelled(key) + (e.bp > 0 ? '_up' : '_down'), moves = movesOf(weapon, key);
  return moves.length && hasText('roads.do_' + says + '_of') ? t('roads.do_' + says + '_of', { p: amount(e.bp), move: joinWords(moves) }) : t('roads.do_' + says, { p: amount(e.bp), ...(e.k === 'leap' ? { move: ABILITIES[LEAP.of].n, reach: LEAP.reach, r: LEAP.r, hold: LEAP.turnsMs / 1000, level: ABILITIES[LEAP.of].unlock } : e.k === 'loop' ? { a: ABILITIES[LOOP.of].n, b: ABILITIES[pairedWith(LOOP.of)].n, r: LOOP.r, s: LOOP.clockMs / 1000 } : TWICE[e.k] ? { move: ABILITIES[TWICE[e.k].of].n, r: TWICE[e.k].r || TWICE[e.k].near || 0, ...(TWICE[e.k].restPm ? { q: amount(TWICE[e.k].restPm * 10) } : {}), s: (TWICE[e.k].clockMs || TWICE[e.k].cdMs) / 1000 } : e.k === 'pages' ? { r: PAGES.r, s: PAGES.clockMs / 1000 } : e.k === 'wave' ? { move: ABILITIES[WAVE.of].n, r: WAVE.r, s: WAVE.clockMs / 1000 } : {}) });
}
export const saysAll = (list, weapon) => list.map((e) => fxSays(e, weapon));
export const eachRank = (list) => list.map((e) => fxName(keyOf(e)) + ' ' + signed(e.bp)).join(', ');
export { keyOf as fxKey, EXPERTISE, expertiseFor, expertiseOf, FAVORED, HEARTH, attributeOf, favoredOf, roadOf, roadsOf };
