// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/overview.js — THE TALENTS WINDOW'S FIRST PANEL, AS PARTS (panel.js): what the next Levels bring, why points wait and what
// ends the wait, a Vow Auto-Allocate took, and what the Talents add up to. Every other panel answers a press; this one answers "what happens next?"
// (Tyler 2026-12-28, "Yes, all three screens": players had points waiting, or a Vow taken, with no word of either).
//
//   overviewOf(v)     the parts, in order
//   nextPoints(v, n)  the next `n` Levels that give a point: [{ level, gains: [{ name, lines, cost }] }]. What Auto-Allocate will take is asked of the
//                     rule the server places points by (core/roads.js autoSpend); by hand, only where the point goes, each kind once
//   newVow(v)         the Vow Auto-Allocate took and the player has not answered, or null. Keep is display state (residue `vowSeen`); Change is a reset
//   waitOf(v)         why points stand unspent: { why: 'vow' | 'hand' | 'weapon', id?, road, hearth }, or null
// Parts beside panel.js's: { p: 'next', level, gains }, and an 'act' with a second press before it (`also`). Nothing here sends an intent.
// ════════════════════════════════════════════════════════════════════════
import { autoSpend, pointsAt, spentHearth, spentRoad } from '../../../core/roads.js';
import { ROAD_RULES, STEPS } from '../../../data/roads.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { buildOf } from '../../../session/talent-sections.js';
import { bonusesOf, stepSel, totalRow, vowSays } from './panel.js';
import { quoteOf } from './pops.js';
import { bigIn, eachRank, forParty, FULL, goodOf, HEARTH, pickName, roadOf, roadsOf, saysAll, stepsOn, totalsOf, VOW, weaponName } from './reading.js';

const AHEAD = 3, TOP = 3, FAR = 120;
const sec = (text) => ({ p: 'sec', text }), gap = Object.freeze({ p: 'gap' });
const row = (label, value, o = {}) => ({ p: 'row', label, value: String(value), ...o });
const act = (label, name, o = {}) => ({ p: 'act', why: '', bold: '', off: false, primary: false, ...o, label, act: name });

/* one step of Road `r` as a gain: a rank by its numbers, a Talent by its name and what it does */
function stepGain(b, r, k) {
  const kind = STEPS[k];
  if (kind === 'rank') return { name: eachRank(r.rank), lines: [], cost: [] };
  if (kind === 'vow') return { name: t('roads.vow') + ': ' + r.vow.n, lines: saysAll(r.vow.fx, b.weapon), cost: saysAll(r.vow.cost, b.weapon) };
  const o = r[kind].find((x) => x.id === b.picks[r.id + '.' + kind]), big = kind === 'c2' ? bigIn(r) : '';
  return { name: o ? o.n : pickName(r.id, kind), lines: (big ? [t('roads.big_move') + ': ' + big] : []).concat(o ? saysAll(o.fx, b.weapon) : []), cost: [] };
}
/* what build `b` has that `a` had not */
function gainsOf(a, b) {
  const out = [];
  for (const r of roadsOf(b.weapon)) {
    for (let k = stepsOn(a, r.id); k < stepsOn(b, r.id); k++) out.push(stepGain(b, r, k));
    if ((b.bonus[r.id] || 0) > (a.bonus[r.id] || 0)) out.push({ name: r.n + ': ' + t('roads.bonus_rank'), lines: [], cost: [] });
  }
  for (const h of HEARTH) if ((b.hearth[h.id] || 0) > (a.hearth[h.id] || 0)) out.push({ name: (b.hearth[h.id] > ROAD_RULES.hearthMax ? h.n + ': ' + t('roads.bonus_rank') : eachRank([h.fx])), lines: [], cost: [] });
  return out;
}

export function nextPoints(v, n = AHEAD) {
  const hand = v.tl.hand, out = [], own = hand ? buildOf(v.tl, hand) : null, auto = !!(v.tl.auto && own && own.follow);
  let b = auto ? autoSpend(own, v.now) : null;
  for (let L = v.now + 1; out.length < n && L <= v.now + FAR; L++) {
    if (auto) {
      const next = autoSpend(b, L), gains = next === b ? [] : gainsOf(b, next);
      b = next;
      if (gains.length) out.push({ level: L, gains });
      continue;
    }
    const was = pointsAt(L - 1), is = pointsAt(L), to = is.road > was.road ? (hand ? weaponName(hand) : t('roads.trees')) : is.hearth > was.hearth ? t('roads.hearth') : '';
    const name = to && to + ', ' + t('roads.points_n', { count: 1 });
    if (name && !out.some((x) => x.gains[0].name === name)) out.push({ level: L, gains: [{ name, lines: [], cost: [] }] });   // placed by hand: the next Level of each kind of point, once
  }
  return out;
}

export function waitOf(v) {
  const hand = v.tl.hand, own = hand ? buildOf(v.tl, hand) : null, road = own ? Math.max(0, v.tl.points.road - spentRoad(own)) : v.tl.points.road, hearth = Math.max(0, v.tl.points.hearth - spentHearth(own || v.own)), at = { road, hearth };
  if (road + hearth <= 0) return null;
  if (!own) return { why: 'weapon', ...at };
  if (!v.tl.auto || !own.follow) return { why: 'hand', ...at };
  return ROAD_RULES.vowByHand.includes(own.follow) && stepsOn(own, own.follow) === VOW && v.now >= ROAD_RULES.vowLevel ? { why: 'vow', id: own.follow, ...at } : null;
}

export function newVow(v) {
  const own = v.tl.auto && v.tl.hand ? buildOf(v.tl, v.tl.hand) : null, res = v.cs.record && v.cs.record.residue;
  if (!own || !own.follow || stepsOn(own, own.follow) < FULL || ROAD_RULES.vowByHand.includes(own.follow)) return null;
  const r = roadOf(own.follow);
  return res && res.vowSeen === r.vow.id ? null : r;
}

function waitParts(v, w) {
  const counts = [...(w.road ? [row(t('roads.trees'), whole(w.road), { tone: 'gold' })] : []), ...(w.hearth ? [row(t('roads.hearth'), whole(w.hearth), { tone: 'gold' })] : [])];
  const end = w.why === 'weapon' ? row(t('roads.requires', { what: t('roads.a_weapon') }), t('roads.no_weapon'), { tone: 'loss' })
    : w.why === 'vow' ? act(t('roads.view_vow'), 'tl-pick', { why: t('roads.auto'), bold: t('roads.skips', { vow: roadOf(w.id).vow.n }), primary: true, attrs: { 'data-sel': stepSel(w.id, VOW) } })
      : act(t('roads.follow_road'), 'tl-pop', { why: t('roads.auto'), bold: t('roads.off'), primary: true, off: v.busy, attrs: { 'data-pop': 'auto' } });
  return [sec(t('roads.points_available')), ...counts, end, gap];
}
const vowParts = (v, r) => [sec(t('roads.new_vow', { vow: r.vow.n })), ...vowSays(v, r).filter((x) => x.p === 'fx'),
  act(t('roads.keep_vow'), 'tl-vow-keep', { primary: true, attrs: { 'data-vow': r.vow.id }, also: act(t('roads.change_vow'), 'tl-pop', { off: v.busy, attrs: { 'data-pop': quoteOf(v) ? 'reset' : 'auto' } }) }), gap];

/** The parts of Overview. */
export function overviewOf(v) {
  if (v.plan) return bonusesOf(v);
  const wait = waitOf(v), vow = newVow(v), next = nextPoints(v), hand = v.tl.hand ? buildOf(v.tl, v.tl.hand) : v.own;
  const all = [...totalsOf(hand).values()].filter((x) => !forParty(x.key)).sort((a, b) => Math.abs(b.bp) - Math.abs(a.bp)), good = all.filter((x) => goodOf(x.key, x.bp) > 0).slice(0, TOP), bad = all.filter((x) => goodOf(x.key, x.bp) < 0).slice(0, 1);
  return [...(vow ? vowParts(v, vow) : []), ...(wait ? waitParts(v, wait) : []),
    ...(next.length ? [sec(t('roads.next_points')), ...next.map((x) => ({ p: 'next', level: t('roads.level', { level: x.level }), gains: x.gains })), gap] : []),
    sec(t('roads.from_talents')), ...(good.length + bad.length ? good.concat(bad).map(totalRow) : [{ p: 'none', text: t('roads.no_bonuses') }]),
    ...(hand.follow ? [act(t('roads.change_tree'), 'tl-pop', { off: v.busy, attrs: { 'data-pop': 'auto' } })] : [])];
}
