// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/pops.js — THE TALENTS WINDOW'S FOOT AND THE PANELS OVER IT, AS PARTS (panel.js): Auto-Allocate Points, the reset with its
// price, the saved builds, the weapon types, and what committing to a Road means. Each look draws the same parts its own way.
//
//   footOf(v, sc)     { auto, price, ... } the row under the map, or the planner's own while a build is planned
//   popOf(v, sc, now) { title, parts, acts } the one panel that stands open (sc.pop), or null
// Parts beside panel.js's: { p: 'choice', act, attrs, icon, name, small, value, under, facts, on, off } one row of a list that is picked.
// Prices are the server's quote (session/talent-sections.js); nothing here sends one.
// ════════════════════════════════════════════════════════════════════════
import { spentHearth, spentRoad } from '../../../core/roads.js';
import { resetPrice } from '../../../core/wage.js';
import { FIRST_ROAD, ROAD_RULES } from '../../../data/roads.js';
import { ABILITIES } from '../../../data/abilities.js';
import { ROAD_SAYS } from '../../../data/road-says.js';
import { SIGNATURES } from '../../../data/signatures.js';
import { TALENT_RESET } from '../../../data/talent-reset.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { dayLeft, gold, whole } from '../../../render/format.js';
import { goldOf } from '../../../session/item-sections.js';
import { buildOf, newLeft, spentAll, useQuote } from '../../../session/talent-sections.js';
import { canTest } from '../../../session/talent-test.js';
import { huntName } from '../../../session/party-sections.js';
import { abilitySays } from '../../ability-says.js';
import { itemName, skillName } from '../../widgets/bits.js';
import { costWords, pressOf, vowSays } from './panel.js';
import { BIG_ELSEWHERE, bigIn, bigOf, deepRoads, mainRoad, neededLevel, roadOf, roadsOpen, roadsOf, weaponName, WEAPONS } from './reading.js';

const FREE_TO = TALENT_RESET.freeUntilLevel;
const row = (label, value, o = {}) => ({ p: 'row', label, value: String(value), ...o });
const btn = (label, act, o = {}) => ({ label, act, ...o });
const cancel = () => btn(t('roads.cancel'), 'tl-pop', { attrs: { 'data-pop': '' } });

// ── THE RESET'S PRICE ───────────────────────────────────────────────────
/** The next reset's quote while there is something to give back, or null. */
export const quoteOf = (v) => (spentAll(v.tl) > 0 ? v.tl.reset : null);
/* the one after it, by the server's own rule and count of the day's paid resets (core/wage.js): null when the day has none left */
const nextPrice = (v, q) => resetPrice(v.now, q.paid + (q.price ? 1 : 0));
const priceWords = (v, q) => (v.now < FREE_TO ? t('roads.free_until', { level: FREE_TO }) : !q ? t('roads.no_resets') : q.price ? gold(q.price) : t(q.free === 'premium' ? 'roads.daily_free' : 'roads.first_free'));

// ── THE FOOT ────────────────────────────────────────────────────────────
export function footOf(v, sc) {
  if (v.plan) {
    const needs = neededLevel(v.b), empty = !spentRoad(v.b) && !spentHearth(v.b);
    /* a build is tried in the hero's own hands: the weapon type it holds, at a Level it has */
    const why = v.weapon !== v.tl.hand ? 'roads.test_hand' : needs > v.now ? 'roads.test_level' : null;
    return { plan: true, needs, empty, busy: v.busy, test: canTest(v.cs) ? { off: empty || v.busy || !!why, card: { name: t('roads.test'), sub: t('roads.free'), lines: [t(why || 'roads.test_tip', { level: needs, weapon: weaponName(v.weapon) })] } } : null };
  }
  const road = v.tl.auto && v.tl.hand ? buildOf(v.tl, v.tl.hand).follow : null, q = quoteOf(v), spent = spentAll(v.tl) > 0;
  const next = v.now >= FREE_TO && q ? nextPrice(v, q) : null;
  return { plan: false, busy: v.busy, on: !!v.tl.auto, road: road ? roadOf(road).n : t(v.tl.auto ? 'roads.on' : 'roads.off'), reset: !!q, hunting: v.hunting,
    price: spent || v.now < FREE_TO ? priceWords(v, q) : '', gold: !!(q && q.price),
    autoCard: { name: t('roads.auto'), sub: road ? roadOf(road).n : t('roads.off'), lines: [t('roads.auto_tip')] },
    priceCard: { name: t('roads.reset_cost'), sub: q && q.price ? gold(q.price) : t('roads.free'), lines: [t('roads.price_tip', { level: FREE_TO })], rows: (next === null ? [] : [[t('roads.next_reset'), gold(next)]]).concat(v.now >= FREE_TO && q ? [[t('roads.premium'), t('roads.premium_free')]] : []).concat(v.hunting ? [[t('roads.change'), t('roads.in_town')]] : []) } };
}

// ── THE PANELS ──────────────────────────────────────────────────────────
function resetPop(v, now) {
  const q = quoteOf(v);
  if (!q) return null;
  const n = spentAll(v.tl), purse = goldOf(v.cs), left = purse === null ? null : purse - q.price, short = left !== null && left < 0, next = nextPrice(v, q);
  return { title: t('roads.reset'), acts: [cancel(), btn(t('roads.confirm_reset'), 'tl-reset', { primary: !short && !v.hunting, off: short || v.hunting || v.busy })], parts: [
    row(t('roads.reset_points'), whole(n)), row(t('roads.weapon_types'), t('roads.all')), row(t('roads.reset_cost'), q.price ? gold(q.price) : t('roads.free'), { tone: q.price ? 'gold' : '' }),
    ...(left === null || !q.price ? [] : [short ? row(t('roads.gold_needed'), gold(-left), { tone: 'loss' }) : row(t('roads.gold_left'), gold(left))]),
    ...(v.now < FREE_TO ? [] : [...(next === null ? [] : [row(t('roads.next_reset'), gold(next))]), row(t('roads.price_back'), dayLeft(now))]),
    ...(v.hunting ? [row(t('roads.reset'), t('roads.requires_town'), { tone: 'loss' })] : [])] };
}

/* which Road points follow. A Road past its seventh step holds the others there until a reset or Level 100 */
function autoPop(v, sc) {
  const hand = v.tl.hand, b = buildOf(v.tl, hand), deep = deepRoads(b), back = v.tl.refunded > 0 && v.tl.asks, pick = followed(v, sc);
  const shut = (id) => deep.length > 0 && !deep.includes(id) && (deep.length > 1 || v.now < ROAD_RULES.secondRoadLevel);
  const list = roadsOf(hand).map((r) => ({ p: 'choice', act: 'tl-follow', attrs: { 'data-road': r.id }, icon: ['road', r.id], name: r.n, small: r.focus, on: r.id === pick, off: shut(r.id), value: shut(r.id) ? t('roads.requires_reset') : '',
    facts: [[t('roads.strength'), ROAD_SAYS[r.id].plus, 'gain'], [t('roads.tradeoff'), ROAD_SAYS[r.id].minus, 'loss'], ...(bigOf(r) ? [[t('roads.big_move'), t('roads.by_hand_only', { name: bigOf(r).n }), 'big']] : bigIn(r) ? [[t('roads.big_move'), bigIn(r), 'big']] : [])] }));
  return { title: t(back ? 'roads.refunded' : 'roads.auto'), across: true,
    acts: [btn(t(v.tl.asks ? 'roads.by_hand' : v.tl.auto ? 'roads.turn_off' : 'roads.cancel'), v.tl.asks || v.tl.auto ? 'tl-auto-off' : 'tl-pop', { attrs: v.tl.asks || v.tl.auto ? {} : { 'data-pop': '' }, off: v.busy }), btn(t('roads.follow_road'), 'tl-auto-on', { primary: true, off: v.busy })],
    parts: /** @type {any[]} */ (back ? [row(t('roads.road_available'), whole(v.tl.points.road)), row(t('roads.hearth_available'), whole(v.tl.points.hearth)), row(t('roads.reset_cost'), t('roads.free')), { p: 'gap' }] : [])
      .concat({ p: 'sec', text: t('roads.follow') }, { p: 'list', across: true, rows: list }) };   // side by side: one under the other, the third lay out of sight on a small laptop (the third party audit, 2026-12-27)
}
/** The Road picked in the Auto-Allocate panel: the one pressed, the one followed, the furthest walked, else the weapon's first. */
export const followed = (v, sc) => { const b = buildOf(v.tl, v.tl.hand), r = roadOf(sc.follow); return r && r.weapon === v.tl.hand ? r.id : b.follow || mainRoad(b) || FIRST_ROAD[v.tl.hand]; };

/** A saved build with what it costs to wear: { b, quote, needs, active, why ('level' | 'hunt' | 'gold' | null) }. */
export function savedRow(v, b) {
  const needs = neededLevel(b.build), quote = useQuote(v.tl, b), purse = goldOf(v.cs);
  return { b, quote, needs, active: b.active, why: b.active ? 'active' : needs > v.now ? 'level' : v.hunting ? 'hunt' : !quote || (purse !== null && quote.price > purse) ? 'gold' : null };
}
/* one the hero wore before that costs gold again: it leaves points unspent (1946 hr_talent_use_free) */
const behind = (b, x) => b.learned && !b.used && b.unspent > 0 && !!x.quote && x.quote.price > 0;
const buildName = (b) => b.name || t('roads.build_n', { n: b.id });
function savedPop(v, sc) {
  const list = sc.builds, at = list && list.find((b) => b.id === sc.build), s = at ? savedRow(v, at) : null, free = newLeft(v.tl, v.weapon), q = v.tl.reset;
  const value = (x) => (x.active ? t('roads.active') : x.why === 'level' ? t('roads.level', { level: x.needs }) : !x.quote ? t('roads.no_resets') : x.quote.price ? gold(x.quote.price) : t('roads.free'));
  const rows = !list ? [{ p: 'none', text: sc.buildsWhy || t('roads.saved_loading') }] : !list.length ? [{ p: 'none', text: t('roads.saved_none') }]
    : list.map((b) => { const x = savedRow(v, b), deep = deepRoads(b.build), main = mainRoad(b.build);
      return { p: 'choice', act: 'tl-build', attrs: { 'data-build': b.id }, icon: main ? ['road', main] : ['weapon', b.weapon], name: buildName(b), small: weaponName(b.weapon) + (deep.length ? ', ' + deep.map((id) => roadOf(id).n).join(' & ') : ''), on: b.id === sc.build, dim: !!x.why && !x.active, value: value(x),
        under: x.active || x.why === 'level' ? '' : behind(b, x) ? t('roads.unspent_n', { count: b.unspent }) : t(b.used || b.learned ? 'roads.in_town' : 'roads.new_build') }; });
  const parts = /** @type {any[]} */ ([{ p: 'list', rows }, row(t('roads.saved_n'), t('roads.rank_max', { n: list ? list.length : v.tl.builds, max: ROAD_RULES.savedBuildsMax })), row(t('roads.switching'), t('roads.free_town')),
    row(t('roads.new_builds'), v.now < FREE_TO ? t('roads.free_until', { level: FREE_TO }) : free ? t('roads.new_free', { n: free, max: ROAD_RULES.newBuildsFree }) : q ? (q.price ? gold(q.price) : priceWords(v, q)) : t('roads.no_resets'), { card: { name: t('roads.new_builds'), sub: weaponName(v.weapon) } })]);
  if (at && !at.active && behind(at, s)) parts.push({ p: 'none', text: t('roads.unspent_cost') });
  if (at) parts.push({ p: 'name', value: buildName(at), label: t('roads.build_name'), id: at.id });
  return { title: t('roads.saved'), parts, acts: at ? [btn(t('roads.delete_build'), 'tl-delete', { off: v.busy || at.active }), btn(t('roads.use_build'), 'tl-use', { primary: !s.why, off: !!s.why || v.busy })]
    : [btn(t('roads.save_current'), 'tl-save', { off: v.busy || !list || list.length >= ROAD_RULES.savedBuildsMax || !spentRoad(buildOf(v.tl, v.weapon)) })] };
}

/* two builds over the same practice fights, a number a minute: the learned one's, then the planned one's */
function testPop(sc) {
  const r = sc.test;
  if (!r) return null;
  return { title: t('roads.test'), sub: t('roads.per_minute'), acts: [btn(t('controls.close'), 'tl-pop', { attrs: { 'data-pop': '' } })], parts: [
    ...r.rows.map((x) => (x.clear ? { p: 'change', label: t('roads.test_' + x.id), from: whole(x.from), to: whole(x.to), good: x.good } : row(t('roads.test_' + x.id), t('roads.test_same', { n: whole(x.from) }), { tone: 'mut' }))),
    { p: 'gap' }, row(t('roads.test_ground'), huntName(r.hunt)), row(t('roads.test_fights'), whole(r.fights))] };
}

/* what a first step past the seventh means: the other Roads stop there */
function commitPop(v, sc) {
  const id = sc.commit, deep = deepRoads(v.b).concat(id), rest = roadsOf(v.weapon).filter((r) => !deep.includes(r.id)), lost = rest.filter(bigIn), q = v.tl.reset;
  return { title: t('roads.commit_to', { road: roadOf(id).n }), top: true, acts: [cancel(), btn(t('roads.commit'), 'tl-commit', { primary: true, off: v.busy })],
    parts: [row(t('roads.upper'), deep.map((x) => roadOf(x).n).join(', ')), ...rest.map((r) => row(r.n, t('roads.points_max', { n: ROAD_RULES.half }))), ...(deep.length >= roadsOpen(v) ? lost.map((r) => row(bigIn(r), t('roads.requires_reset'), { tone: 'loss' })) : []), ...(deep.length < 2 ? [row(t('roads.second_road'), t('roads.level', { level: ROAD_RULES.secondRoadLevel }))] : []),
      row(t('roads.change_later'), q && q.price ? t('roads.reset_for', { price: gold(q.price) }) : priceWords(v, q))] };
}

/* a Vow is asked about: its drawback always holds */
function vowPop(v, sc) {
  const r = roadOf(sc.commit), p = pressOf(v, sc), q = v.tl.reset;
  if (!p) return null;
  return { title: r.vow.n, top: true, acts: [cancel(), btn(t('roads.take_vow'), 'tl-commit', { primary: !v.busy, off: v.busy })],
    parts: [...vowSays(v, r), { p: 'gap' }, row(t('roads.cost'), costWords(false, p.n)), row(t('roads.change_later'), q && q.price ? t('roads.reset_for', { price: gold(q.price) }) : priceWords(v, q))] };
}

/** The big move of weapon type `w` that stands on none of its Roads: { name, from, lines }, or null. */
export function bigFor(w) {
  const at = BIG_ELSEWHERE[w];
  if (!at) return null;
  if (at.ability) { const a = ABILITIES[at.ability]; return { name: a.n, from: skillName('melee') + ' ' + whole(a.unlock), lines: [abilitySays(at.ability)] }; }
  const s = SIGNATURES[at.signature];
  return { name: s.name, from: itemName(s.id), lines: [s.tip] };
}
/** Every big move of weapon type `w` by name: its Roads', then its own ('' for the Chain Scythe, which has none). */
export const bigsOf = (w) => [...roadsOf(w).map(bigIn), (bigFor(w) || { name: '' }).name].filter(Boolean).join(', ');
/* the gold names are said once, beside the title: ten cards that each said it read as a wall */
function weaponsPop(v) {
  return { title: t('roads.weapon_types'), sub: t('roads.big_move'), wide: true, acts: [], parts: WEAPONS.map((w) => { const n = spentRoad(buildOf(v.tl, w));
    return { p: 'choice', act: 'tl-view', attrs: { 'data-view': w }, icon: ['weapon', w], name: weaponName(w), small: w === v.tl.hand ? t('roads.equipped') : n ? t('roads.points_n', { count: n }) : '', on: !v.isHearth && w === v.weapon, facts: bigsOf(w) ? [['', bigsOf(w), 'big']] : null }; }) };
}

/** @returns {{ title: string, parts: any[], acts: any[], sub?: string, wide?: boolean, top?: boolean } | null} the open pop, or null */
export function popOf(v, sc, now) {
  switch (sc.pop) {
    case 'commit': return sc.commit ? commitPop(v, sc) : null;
    case 'vow': return sc.commit ? vowPop(v, sc) : null;
    case 'weapons': return weaponsPop(v);
    case 'test': return v.plan ? testPop(sc) : null;
    case 'reset': return v.plan ? null : resetPop(v, now);
    case 'auto': return v.plan || !v.tl.hand ? null : autoPop(v, sc);
    case 'saved': return v.plan ? null : savedPop(v, sc);
    default: return null;
  }
}
