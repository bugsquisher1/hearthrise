// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/panel.js — THE TALENTS WINDOW'S SIDE PANEL, AS PARTS: the picked talent with what learning it changes and its press,
// or every number the build adds up to. Each look (iron-side.js; index.js on a phone) draws the same parts its own way.
//
//   A PICK IS A STRING:  s|<road>|<step>   r|<road>   h|<attribute>|<rank>   f|<favored enemy>   e|<armor expertise>
//   settle(v, sc)        where the window stands when nothing is picked: the next step the hero would take
//   panelOf(v, sc)       the parts, in order: { p: 'head' | 'fx' | 'sec' | 'row' | 'change' | 'option' | 'act' | 'skill' | 'gap' | 'more', ... }
//   bonusesOf(v)         the parts of Active Bonuses
//   pressOf(v, sc)       what the picked talent's press takes (reading.js reach), for the map's preview and the press itself
// An icon is a reference ([kind, id, ...]) the look turns into its own picture.
// ════════════════════════════════════════════════════════════════════════
import { COMBAT_BALANCE } from '../../../core/combat.js';
import { bothAt, bonusWorth, hearthWorth, spentHearth } from '../../../core/roads.js';
import { FIRST_ROAD, ROAD_RULES, STEPS } from '../../../data/roads.js';
import { ROAD_SAYS } from '../../../data/road-says.js';
import { TALENT_RESET } from '../../../data/talent-reset.js';
import { traitName, traitSlot } from '../../../render/source-names.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/book.js';
import '../../../data/text/late/configure.js';
import { ABILITIES, isMove, rivalsOf, TREE_SKILL_STEP } from '../../../data/abilities.js';
import { SIGNATURES } from '../../../data/signatures.js';
import { barAbilities } from '../../../session/hunt-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { abilitySays } from '../../ability-says.js';
import { abilityName } from '../../widgets/bits.js';
import { traitSentence } from '../../../render/trait-lines.js';
import { gold, whole } from '../../../render/format.js';
import { dec } from '../../../data/lang.js';
import { nameOf as heroName } from '../../../session/item-sections.js';
import { newLeft } from '../../../session/talent-sections.js';
import { BIG_AT, BIG_LEVEL, bigIn, bigOf, bothLeft, heldBack, changesOf, commits, deepRoads, eachRank, expertiseFor, expertiseOf, forParty, fxKey, fxName, fxSays, FAVORED, FIRST_FX, firstLeft, FULL, goodOf, HEARTH, attributeOf, favoredOf, isPick, keepsBoth, keptWords, limitOf, lockOf, mainRoad, pickName, ranksOn, reach,
  reachBonus, reachRank, roadOf, roadsOf, roadsOpen, saysAll, share, signed, stateOf, stepName, stepsOn, switched, toneOf, totalsOf, VOW, weaponName, whyWords, withBoth, skillOf } from './reading.js';

const MAX = ROAD_RULES.hearthMax;
const gap = Object.freeze({ p: 'gap' });
/* facts a hero can choose without: a phone folds them under Details, the new interface's wide panel shows them */
/** @param {any[]} rows @returns {any} */
const more = (rows) => ({ p: 'more', rows });
const sec = (text) => ({ p: 'sec', text });
const row = (label, value, o = {}) => ({ p: 'row', label, value: String(value), ...o });
const fx = (list, cost = false) => list.map((text) => ({ p: 'fx', text, cost }));
const change = (c) => ({ p: 'change', label: fxName(c.key), from: signed(c.from), to: signed(c.to), good: goodOf(c.key, c.to - c.from) > 0 });
/* the Bonus Ranks' worth on a line, with what they are in its card */
const worthRow = (n) => row(t('roads.bonus_value'), t('roads.bonus_worth', { n: dec(Math.round(bonusWorth(n) * 10) / 10), max: ROAD_RULES.bonusTop }), { card: { name: t('roads.bonus_ranks'), lines: [t('roads.bonus_tip', { max: ROAD_RULES.bonusTop })] } });

// ── WHERE IT STANDS ─────────────────────────────────────────────────────
const split = (sel) => { const [kind, id, n] = String(sel || '').split('|'); return { kind, id, n: Number(n) || 0 }; };
export const stepSel = (id, k) => 's|' + id + '|' + k;
export const roadSel = (id) => 'r|' + id;
export const rankSel = (id, n) => 'h|' + id + '|' + n;
const valid = (v, s) => (v.isHearth ? (s.kind === 'h' && !!attributeOf(s.id)) || (s.kind === 'f' && !!favoredOf(s.id)) || (s.kind === 'e' && !!expertiseOf(s.id)) : ['s', 'r'].includes(s.kind) && !!roadOf(s.id) && roadOf(s.id).weapon === v.weapon);
/* the next step of the Road the hero follows, walks or would be offered; its Vow learned: the Road itself (Bonus Ranks) */
function homeOf(v) {
  if (v.isHearth) {
    const a = HEARTH.find((h) => ranksOn(v.b, h.id) < MAX && !reachRank(v, h.id, ranksOn(v.b, h.id) + 1).block) || HEARTH.find((h) => ranksOn(v.b, h.id) >= MAX) || HEARTH[0];
    return rankSel(a.id, Math.min(MAX, ranksOn(v.b, a.id) + 1));
  }
  /* Auto-Allocate never takes a big move, so a hero it has nothing left to spend for opens on the one it could have */
  const big = v.tl.auto && !v.plan && !v.left.road && v.now >= BIG_LEVEL && roadsOf(v.weapon).find(bigOf);
  if (big && v.b.picks[big.id + '.c2'] !== bigOf(big).id && !keepsBoth(v.b, big.id, 'c2')) return stepSel(big.id, BIG_AT);
  const first = v.b.follow || mainRoad(v.b) || FIRST_ROAD[v.weapon];
  const id = [first, ...roadsOf(v.weapon).map((r) => r.id)].find((x) => stepsOn(v.b, x) < FULL && !lockOf(v, x, stepsOn(v.b, x)));
  return id ? stepSel(id, stepsOn(v.b, id)) : roadSel(first);
}
export function settle(v, sc) {
  if (!valid(v, split(sc.sel))) { sc.sel = homeOf(v); sc.pick = null; }
}

// ── THE PRESS ───────────────────────────────────────────────────────────
/** The option the panel stands on at a pick: the one pressed, else the build's own; null until one is chosen, so a press meant for a rank never picks a Talent. */
export function pickedAt(v, sc, id, k) {
  const c = STEPS[k], held = stepsOn(v.b, id) > k ? v.b.picks[id + '.' + c] : null, r = roadOf(id);
  return r[c].some((o) => o.id === sc.pick) ? sc.pick : held;
}
/* the press on step `k`; at a pick it waits for one of the two, each with its own press (pickParts) */
function stepPress(v, sc, id, k) {
  const pick = isPick(k) ? pickedAt(v, sc, id, k) : null, p = { kind: 'step', id, k, ...reach(v, id, k, pick) };
  return isPick(k) && !pick ? { ...p, build: v.b, block: p.block || { why: 'choose' } } : p;
}
/** What the picked talent's press takes (a Road's own is its next step, then a Bonus Rank): { kind: 'step' | 'switch' | 'rank' | 'bonus', id, k?, n, build, block }, or null (nothing to learn here).
    @returns {any} */
export function pressOf(v, sc) {
  const { kind, id, n } = split(sc.sel);
  if (kind === 's') {
    if (stepsOn(v.b, id) <= n) return stepPress(v, sc, id, n);
    const c = STEPS[n], pick = isPick(n) ? pickedAt(v, sc, id, n) : null;
    return isPick(n) && !keepsBoth(v.b, id, c) && pick !== v.b.picks[id + '.' + c] ? { kind: 'switch', id, k: n, n: 0, build: switched(v.b, id, c, pick), block: null } : null;
  }
  if (kind === 'r') return stepsOn(v.b, id) >= FULL ? { kind: 'bonus', id, ...reachBonus(v, id) } : stepPress(v, sc, id, stepsOn(v.b, id));
  if (kind !== 'h') return null;
  const at = ranksOn(v.b, id), to = at >= MAX ? at + 1 : Math.max(at + 1, Math.min(n, MAX));
  return { kind: 'rank', id, to, ...reachRank(v, id, to) };
}
/** Can one press on the board itself spend one point here: a rank, never a Talent to choose or a Vow. */
export const onBoard = (v, p) => !!p && !p.block && p.n === 1 && (p.kind === 'rank' || p.kind === 'bonus' || (p.kind === 'step' && STEPS[p.k] === 'rank' && !commits(v, p.id, p.k)));
export const costWords = (hearth, n) => t(hearth ? 'roads.hearth_cost' : 'roads.road_cost', { count: n });
/* the words beside a press: its price with the points left, or why it waits */
function waits(v, p, hearth) {
  const b = p.block, left = hearth ? v.left.hearth : v.left.road, have = v.plan ? '' : t('roads.points_available') + ' ' + whole(left);
  if (!b) return { why: t('roads.cost'), bold: costWords(hearth, p.n), left: have };
  if (b.why !== 'points') return { why: whyWords(v, b, p.n, p.id), left: b.why === 'choose' ? have : '' };
  return { why: left > 0 ? t('roads.requires', { what: costWords(hearth, p.n) }) : t(hearth ? 'roads.no_hearth_points' : 'roads.no_road_points') };
}
const act = (label, o) => ({ p: 'act', why: '', bold: '', off: false, primary: false, ...o, label });
const takeAct = (v, p, label, hearth = false) => act(v.plan ? t('roads.add_plan') : label, { ...waits(v, p, hearth), act: 'tl-take', off: !!p.block || v.busy, primary: !p.block });
/* changing what is learned happens in town: a hunt only takes new points */
const townAct = (v, label, name, why) => act(label, { why: v.hunting && !v.plan ? t('roads.requires_town') : why, act: name, off: (v.hunting && !v.plan) || v.busy, primary: !(v.hunting && !v.plan) });
const changesFor = (v, p, head) => { const list = p && (!p.block || p.block.why === 'points') ? changesOf(v.b, p.build) : []; return list.length ? [gap, sec(t(head)), ...list.map(change)] : []; };

// ── THE ABILITY A ROAD TEACHES ──────────────────────────────────────────
/* what it does, the abilities it stands instead of, a worn Signature that goes quiet with them, and its press once it is learned */
function skillParts(v, r) {
  const a = skillOf(r.id);
  if (!a) return [];
  const got = stepsOn(v.own, r.id) >= TREE_SKILL_STEP, rivals = a.always ? [] : rivalsOf(a.id), bar = barAbilities(v.cs), on = !!bar && bar.includes(a.id);
  const names = (x) => { const m = SIGNATURES[x] && SIGNATURES[x].move; return !!m && !isMove(a.id, m) && rivals.some((o) => isMove(o, m)); };
  /* a worn Signature that would go quiet is named with the abilities it goes quiet with, and reads as quiet once it is */
  const quiet = v.plan ? [] : [...new Set(Object.values(wornPiecesOf(v.cs)).map((p) => p.signature))].filter(names).map((x) => SIGNATURES[x].name);
  return [gap, sec(t('roads.big_move')), { p: 'skill', id: a.id, name: abilityName(a.id), badge: got ? t('roads.learned') : '', text: abilitySays(a.id) }, a.always ? row(t('roads.kind'), t('roads.passive')) : row(t('configure.exclusive'), rivals.map(abilityName).concat(on ? [] : quiet).join(', ')),
    ...(on ? quiet.map((n) => row(n, t('roads.skill_quiet'), { tone: 'loss' })) : []),
    ...(got && !a.always && !v.plan && v.tl.hand === v.weapon && bar ? [act(t(on ? 'roads.skill_on' : 'roads.skill_add'), { act: 'tl-skill', attrs: { 'data-skill': a.id }, off: on || v.busy, primary: !on })] : [])];
}

// ── ONE TALENT'S PANEL ──────────────────────────────────────────────────
const head = (icon, name, kind, state, tone) => ({ p: 'head', icon, name, kind, state, tone, eq: tone === 'learned' });
const stepState = (v, id, k) => [stateOf(v, id, k), toneOf(v, id, k)];
const removeAct = (v, on) => (v.plan && on ? [act(t('roads.remove_plan'), { act: 'tl-drop', off: v.busy })] : []);
const learnedOf = (r, v, c) => {
  const k = STEPS.indexOf(c), names = r[c].map((o) => o.n);
  if (stepsOn(v.b, r.id) <= k) return row(pickName(r.id, c), t(names.length > 2 ? 'roads.any_of' : 'roads.either', { a: names[0], b: names[1], c: names[2] }), { tone: 'mut' });
  return row(pickName(r.id, c), keepsBoth(v.b, r.id, c) ? keptWords(r.id, c) : r[c].find((o) => o.id === v.b.picks[r.id + '.' + c]).n);
};

/* what learning a step gives and its press, under the step's own head or the Road's */
function rankParts(v, p, r) {
  const after = changesFor(v, p, 'roads.after'), each = [sec(t('roads.each_rank')), ...fx(saysAll(r.rank, v.weapon))];
  const first = p && firstLeft(v) ? [gap, sec(t('roads.first_steps', { n: ROAD_RULES.firstSteps })), ...fx(saysAll([FIRST_FX], v.weapon))] : [];
  return [...(after.length ? [more(each)] : each), ...first, ...after, ...(p ? [takeAct(v, p, t('roads.learn_ranks', { count: p.n }))] : [])];
}
const vowSays = (v, r) => [sec(t('roads.benefit')), ...fx(saysAll(r.vow.fx, v.weapon)), gap, sec(t('roads.drawback')), ...fx(saysAll(r.vow.cost, v.weapon), true)];
const vowParts = (v, p, r) => [...vowSays(v, r), ...changesFor(v, p, 'roads.after'), ...(p ? [takeAct(v, p, t('roads.take_vow'))] : [])];
/* `beside`: on a short screen each Talent's press stands in its name's line (a tree's own panel: the second Talent lay below the edge there, week audit 112; iron-talents.css .is-beside) */
function pickParts(v, sc, p, r, k, beside = false) {
  const c = STEPS[k], got = stepsOn(v.b, r.id) > k, both = got && keepsBoth(v.b, r.id, c), held = got ? v.b.picks[r.id + '.' + c] : null, picked = pickedAt(v, sc, r.id, k), badge = t(toneOf(v, r.id, k) === 'planned' ? 'roads.planned' : 'roads.learned');
  /* a choice the hero can pay for never shows a gray press: one under both Talents waited for a card to be pressed and read as locked (report 86). The new
     interface puts a press on each of the two (`learn`); a phone, with no room for that, has its one press from the moment a Talent is picked (`choice`) */
  const open = !!p && p.kind === 'step' && (!p.block || p.block.why === 'choose'), learn = open ? { label: t(v.plan ? 'roads.add_plan' : 'roads.learn'), off: v.busy } : null;
  /* three cards never fit the side at 1920 x 880: each keeps its name and its press in view, and one is open, the pressed one or the big move, which stands first: it is what the map's spot goes by */
  const three = r[c].length > 2, wide0 = r[c][r[c].length - 1].id, wide = picked || wide0, short = learn && (three || beside) ? { ...learn, label: t(v.plan ? 'roads.add' : 'roads.learn_one') } : learn;
  const out = /** @type {any[]} */ (r[c].map((o, i) => ({ p: 'option', id: o.id, icon: ['talent', r.id, c, i], name: o.n, big: o === bigOf(r), badge: both || o.id === held ? badge : o === bigOf(r) ? t('roads.big_move') : '', on: o.id === picked, off: both, learn: short, fold: three && o.id !== wide, three, beside: beside && !three, lines: saysAll(o.fx, v.weapon) }))).sort((x, y) => (three ? Number(y.id === wide0) - Number(x.id === wide0) : 0));
  out.push(...changesFor(v, p, got ? 'roads.after_switch' : 'roads.after'));
  if (open) out.push(act(learn.label, { ...waits(v, { ...p, block: null }, false), act: 'tl-take', off: v.busy, primary: true, choice: picked ? 'made' : 'open' }));
  else if (p && p.kind === 'step') out.push(...(c === 'c2' && bigIn(r) && !v.plan ? bigParts(v, p, r) : [takeAct(v, p, t('roads.learn'))]));
  if (p && p.kind === 'switch') out.push(townAct(v, t('roads.switch'), 'tl-take', v.plan ? '' : t('roads.free_town')));
  return out;
}

/* what a build the hero never wore costs to put on: free below the resets' Level and for the first ones of a weapon type, then a reset's price */
const newCost = (v) => (v.now < TALENT_RESET.freeUntilLevel || newLeft(v.tl, v.weapon) ? t('roads.free') : !v.tl.reset ? t('roads.no_resets') : v.tl.reset.price ? gold(v.tl.reset.price) : t('roads.free'));
/* a big move the hero can't take yet: how far its Road is, what holds it, and a press that puts a whole build with it in the planner (nothing is spent) */
function bigParts(v, p, r) {
  const n = stepsOn(v.b, r.id), held = heldBack(v, r.id), deep = deepRoads(v.b), early = v.now < BIG_LEVEL;
  const rows = [gap, sec(t('roads.requirements')), ...(n < BIG_AT || !(held || early) ? [row(t('roads.points_in', { road: r.n }), t('roads.rank_max', { n, max: BIG_AT }))] : []), ...(held ? [row(t('roads.upper'), t('roads.used_by', { road: deep.map((x) => roadOf(x).n).join(', ') }), { tone: 'loss' })] : []),
    ...(early ? [row(t('roads.required_level'), BIG_LEVEL)] : [])];
  /* with the points in hand the way is up the Road itself */
  if (!held && !early && v.left.road >= p.n) return [...rows, takeAct(v, p, t('roads.learn'))];
  return [...rows, act(t('roads.plan_build'), { why: t('roads.new_build'), bold: newCost(v), act: 'tl-plan-big', attrs: { 'data-road': r.id }, off: v.busy, primary: true })];
}

function rankPanel(v, sc, p, r, k) {
  const next = k < 3 ? 'c1' : k < 7 ? 'c2' : 'vow', deep = deepRoads(v.b);
  return [head(['road', r.id], stepName(r.id, k), r.focus, ...stepState(v, r.id, k)), ...rankParts(v, p, r), ...removeAct(v, !p), more([gap, sec(t('roads.leads_to')),
    ...(next === 'c2' && !deep.includes(r.id) ? [row(t('roads.upper'), deep.length < roadsOpen(v) ? t(roadsOpen(v) > 1 ? 'roads.choose_roads' : 'roads.choose_road') : lockOf(v, r.id, ROAD_RULES.half) || t('roads.available'))] : []),
    next === 'vow' ? row(t('roads.vow'), r.vow.n) : learnedOf(r, v, next)])];
}
const vowPanel = (v, sc, p, r, k) => [head(['talent', r.id, 'vow', 0], r.vow.n, t('roads.vow'), ...stepState(v, r.id, k)), ...vowParts(v, p, r), ...removeAct(v, !p)];
function pickPanel(v, sc, p, r, k) {
  const c = STEPS[k], got = stepsOn(v.b, r.id) > k, both = got && keepsBoth(v.b, r.id, c), at = r[c].findIndex((o) => o.id === pickedAt(v, sc, r.id, k));
  /* the ability the step teaches stands first, but under the two Talents while they can be learned: their presses stay in view; and the way
     to one that can't be learned yet stands over the two */
  const picks = pickParts(v, sc, p, r, k), taught = k === TREE_SKILL_STEP - 1 ? skillParts(v, r) : [], open = picks.some((x) => x.learn), card = taught.findIndex((x) => x.p === 'skill') + 1;
  const parts = open ? [...(taught.length ? [row(t('roads.big_move'), bigIn(r))] : []), ...picks, ...taught] : taught.length && !got ? [...taught.slice(0, card), ...picks.filter((x) => x.p !== 'option'), ...taught.slice(card), gap, ...picks.filter((x) => x.p === 'option')] : [...taught, ...picks];
  const out = /** @type {any[]} */ ([head(at < 0 ? ['road', r.id] : ['talent', r.id, c, at], pickName(r.id, c), t('roads.choose_of', { road: r.n }), ...stepState(v, r.id, k)), ...parts, ...removeAct(v, got)]);
  if (got && !both) {
    const left = bothLeft(v);
    if (left > 0) out.push(townAct(v, t(r[c].length > 2 ? 'roads.learn_all' : 'roads.learn_both'), 'tl-both', t('roads.n_available', { n: left })));
    else { let L = v.now; while (bothAt(L) <= v.b.both.length && L < 1000) L += 100 - (L % 100); if (bothAt(L) > v.b.both.length) out.push(gap, row(t(r[c].length > 2 ? 'roads.learn_all_talents' : 'roads.learn_both_talents'), t('roads.level', { level: L }))); }
  }
  return out;
}

const traitRow = (id) => { const name = traitName(id), slot = slotName(traitSlot(id)); return row(name, slot, { card: { name, sub: t('roads.trait_of', { slot }), lines: [traitSentence(id, 1)] } }); };
const slotName = (slot) => t('book.slot_' + slot);

/* a Road is walked from its own panel: whatever its next point buys stands here with its press, and the panel stays for the one after */
function roadPanel(v, sc, p, r) {
  const n = stepsOn(v.b, r.id), deep = deepRoads(v.b), extra = v.b.bonus[r.id] || 0, two = roadsOpen(v) > 1, full = n >= FULL;
  const out = /** @type {any[]} */ ([head(['road', r.id], r.n, r.focus, n ? t(stepsOn(v.own, r.id) ? 'roads.learned' : 'roads.planned') : t('roads.available'), n ? (stepsOn(v.own, r.id) ? 'learned' : 'planned') : 'available'),
    row(t('roads.invested'), t('roads.rank_max', { n, max: FULL }), { wide: true }), ...(bigIn(r) ? [row(t('roads.big_move'), bigIn(r))] : [])]);
  if (full) out.push(row(t('roads.bonus_ranks'), whole(extra)), worthRow(extra), gap, sec(t('roads.each_rank')), ...fx(saysAll(r.rank, v.weapon)), ...changesFor(v, p, 'roads.after'), takeAct(v, p, t('roads.bonus_rank')));
  else if (isPick(n)) out.push(gap, sec(t('roads.choose_of', { road: pickName(r.id, STEPS[n]) })), ...pickParts(v, sc, p, r, n, true));
  else if (n === VOW) out.push(row(t('roads.vow'), r.vow.n), gap, ...vowParts(v, p, r));
  else out.push(gap, ...rankParts(v, p, r));
  if (n >= TREE_SKILL_STEP) out.push(...skillParts(v, r));
  out.push(...removeAct(v, n > 0));
  const rest = [gap, sec(t('roads.talents')), learnedOf(r, v, 'c1'), learnedOf(r, v, 'c2'), row(t('roads.vow'), r.vow.n, { tone: n === FULL ? '' : 'mut' }),
    row(t('roads.upper'), deep.length ? deep.map((x) => roadOf(x).n).join(', ') : t(two ? 'roads.choose_roads' : 'roads.choose_road'))];
  if (!two) rest.push(row(t('roads.second_road'), t('roads.level', { level: ROAD_RULES.secondRoadLevel })));
  return [...out, more(rest.concat(gap, sec(t('roads.traits')), ROAD_SAYS[r.id].traits.map(traitRow)))];
}

function attributePanel(v, p, h) {
  const n = ranksOn(v.b, h.id), extra = Math.max(0, n - MAX), key = fxKey(h.fx), mine = ranksOn(v.own, h.id), used = Math.min(ROAD_RULES.hearthPoints, spentHearth(v.b));
  const out = [head(['emblem', h.id], h.n, t('roads.hearth'), t('roads.rank_n', { n: Math.min(n, MAX) }), n ? (mine >= n ? 'learned' : 'planned') : 'available'), more([sec(t('roads.each_rank')), ...fx([fxSays(h.fx, v.weapon)]), gap,
    row(t('roads.rank'), t('roads.rank_max', { n: Math.min(n, MAX), max: MAX }))])];
  if (extra || n >= MAX) out.push(row(t('roads.bonus_ranks'), whole(extra)), worthRow(extra));
  /* the attribute's own line, whatever the Roads add beside it */
  out.push({ ...change({ key, from: Math.round(h.fx.bp * hearthWorth(n)), to: Math.round(h.fx.bp * hearthWorth(p.to)) }), good: true });
  if (key === 'crit') out.push(row(t('roads.crit_damage'), Math.round(COMBAT_BALANCE.critMult * 100) + '%'));
  out.push(takeAct(v, p, n >= MAX ? t('roads.bonus_rank') : t('roads.learn_ranks', { count: p.n }), true), ...removeAct(v, n > 0), more([gap,
    sec(t('roads.applies_to')), row(t('roads.weapon_types'), t('roads.all')), row(t('roads.ranks_used'), t('roads.rank_max', { n: used, max: ROAD_RULES.hearthPoints }))]));
  return out;
}
function expertisePanel(v, x) {
  const on = v.b.expertise === x.id, wait = v.hunting ? t('roads.requires_town') : '';
  return [head(['item', x.icon], x.n, t('roads.expertise'), t(on ? 'roads.active' : 'roads.available'), on ? 'learned' : 'available'),
    ...fx([fxSays(x.fx, v.weapon)].concat(expertiseFor(v.weapon) === x.id ? [t('roads.expertise_default', { weapon: weaponName(v.weapon) })] : [])),
    gap, row(t('roads.cost'), t('roads.free')), row(t('roads.change'), t('roads.in_town')),
    ...(v.plan ? [] : [act(on ? t('roads.active') : t('roads.set_expertise', { name: x.n }), { why: on ? '' : wait, act: 'tl-expert', off: on || !!wait || v.busy, primary: !on && !wait })])];
}
function favoredPanel(v, f) {
  const on = v.tl.favored === f.id, early = v.now < ROAD_RULES.favoredLevel, wait = v.hunting ? t('roads.requires_town') : '';
  return [head(['emblem', f.id], f.n, t('roads.favored'), on ? t('roads.active') : early ? t('roads.unlocks_at', { level: ROAD_RULES.favoredLevel }) : t('roads.available'), on ? 'learned' : early ? 'locked' : 'available'),
    ...fx([t('roads.favored_says', { p: share(f.bp), who: f.n })]), gap, row(t('roads.cost'), t('roads.free')), row(t('roads.change'), t('roads.in_town')),
    ...(v.plan ? [] : [act(t(on ? 'roads.active' : 'roads.set_favored'), { why: on || early ? '' : wait, act: 'tl-favored', off: on || early || !!wait || v.busy, primary: !on && !early && !wait })])];
}

/** The picked talent's parts. */
export function panelOf(v, sc) {
  const { kind, id, n } = split(sc.sel), p = pressOf(v, sc);
  if (kind === 'h') return attributePanel(v, p, attributeOf(id));
  if (kind === 'f') return favoredPanel(v, favoredOf(id));
  if (kind === 'e') return expertisePanel(v, expertiseOf(id));
  const r = roadOf(id);
  if (kind === 'r') return roadPanel(v, sc, p, r);
  return (STEPS[n] === 'rank' ? rankPanel : STEPS[n] === 'vow' ? vowPanel : pickPanel)(v, sc, p, r, n);
}

// ── ACTIVE BONUSES ──────────────────────────────────────────────────────
/** What adds to a number, for its card. */
export const sourcesCard = (x) => ({ name: fxName(x.key), sub: signed(x.bp), rows: Object.entries(x.src.reduce((o, [name, bp]) => ({ ...o, [name]: (o[name] || 0) + bp }), {})).map(([name, bp]) => [name, signed(bp)])
  .concat(limitOf(x.key) && goodOf(x.key, x.bp) > 0 ? [[t('roads.limit'), signed(Math.sign(x.bp) * limitOf(x.key))]] : []) });
export const totalRow = (x) => row(fxName(x.key), signed(x.bp), { tone: goodOf(x.key, x.bp) > 0 ? 'gain' : 'loss', card: sourcesCard(x), key: 'sum:' + x.key });
export function bonusesOf(v) {
  const all = [...totalsOf(v.b).values()], mine = all.filter((x) => !forParty(x.key)), party = all.filter((x) => forParty(x.key)), f = favoredOf(v.tl.favored), none = { p: 'none', text: t('roads.no_bonuses') };
  const own = mine.map(totalRow).concat(f && !v.plan ? [row(t('roads.favored_damage', { who: f.n }), signed(f.bp), { tone: 'gain' })] : []);
  return [sec(heroName(v.cs) || t('roads.talents')), ...(own.length ? own : [none]), gap, sec(t('roads.party')), ...(party.length ? party.map(totalRow) : [none])];
}
export { split as pickOf, vowSays, eachRank, FAVORED };
