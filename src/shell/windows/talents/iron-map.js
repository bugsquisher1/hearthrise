// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-map.js — THE TALENTS WINDOW'S MAP (?ui=iron): three Roads of a weapon type, or the Hearth's six attributes, on the
// stone, with a press for every step and the build added up beside them.
//
// The canvases (the stone, the hearth) are made once and moved on by their own slow clock while the window shows; everything over them is markup
// drawn from one reading (reading.js viewOf). A press picks a talent for the side panel.
//   mapHtml()                       the skeleton
//   patchMap(root, ctx, sc, v, book)
//   sendPulse(ctx, sc, v, p)        press `p` was learned: white heat leaves the hearth, runs the channels already lit and fills the new ones
//   toward(sc, v, dx, dy)           the pick an arrow key goes to
//   placeOf(v, sel)                 where a pick stands, in the map's px
// FOUR STATES: learned (full color, lit bronze), available (a gold edge), locked (carved in cold stone, with a lock), planned (a dashed edge).
// ════════════════════════════════════════════════════════════════════════
import { motionReduced } from '../../../render/motion.js';
import { attr, cls, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { hearthWorth, pointsAt, spentHearth, spentRoad } from '../../../core/roads.js';
import { EXPERTISE, FAVORED, HEARTH, ROAD_RULES, STEPS } from '../../../data/roads.js';
import { draw } from '../character/iron-parts.js';
import { artReady, hearthFire, iconOf, pieceUrl } from './iron-art.js';
import { PLACE, ROAD_X, STAT_X, UP, rankY, stoneOf } from './iron-stone.js';
import { changesOf, deepRoads, eachRank, forParty, FULL, fxKey, fxName, fxSays, fxShort, hasShort, goodOf, heldBack, atLimit, keepsBoth, lockOf, mainRoad, opensNext, opensRank, pickName, ranksOn, roadOf, roadsOf, roadsOpen, saysAll,
  share, signed, stateOf, stepName, stepsOn, toneOf, totalsOf, weaponName, skillOf } from './reading.js';
import { abilitySays } from '../../ability-says.js';
import { abilityName } from '../../widgets/bits.js';
import { costWords, onBoard, pickOf, pressOf, rankSel, roadSel, sourcesCard, stepSel } from './panel.js';

const FIRE = Object.freeze({ w: 72, h: 60 });
const TICK_MS = 95, MAX = ROAD_RULES.hearthMax, FAVORED_X = Object.freeze([352, 459, 588]), FAVORED_W = Object.freeze([57, 78, 86]), FAVORED_Y = 38,
  EXPERT_X = Object.freeze([352, 463, 588]), EXPERT_W = Object.freeze([61, 74, 86]), EXPERT_Y = 96;

export const mapHtml = () => '<div class="itl-map" role="group" aria-label="' + esc(t('roads.map_label')) + '"><canvas class="itl-stone" width="' + PLACE.w / 2 + '" height="' + PLACE.h / 2 + '" aria-hidden="true"></canvas>'
  + '<canvas class="itl-hearth" width="' + FIRE.w + '" height="' + FIRE.h + '" aria-hidden="true"></canvas><div class="itl-points"><b></b><span></span><small></small></div><div class="itl-sum"></div><div class="itl-over"></div></div>';

// ── THE PIECES OVER THE STONE ───────────────────────────────────────────
/* a place on the stone's drawing, in its own pixels */
const put = (o) => ' style="' + Object.entries(o).map(([k, n]) => k + ':' + n + 'px').join(';') + '"';
const at = (x, y, size) => put({ left: x - size / 2, top: y - size / 2 });
const img = (src, c = '') => (src ? '<img class="' + c + '" src="' + src + '" alt="" draggable="false">' : '');
const label = (c, box, name, small = '') => '<span class="itl-label ' + c + '"' + put(box) + '>' + esc(name) + (small ? '<small>' + small + '</small>' : '') + '</span>';

/* one press on the stone. `o`: { kind, tone, at, sel, icon, half (two icons), lock, shut, name, state, tip } */
function press(ctx, sc, o) {
  const on = sc.sel === o.sel || (o.kind === 'road' && sc.sel === o.alt), planned = o.tone === 'planned';
  return '<button type="button" class="ik-sock v0 itl-n is-' + o.kind + ' is-' + (planned ? 'locked is-planned' : o.tone) + (o.tone === 'learned' || o.kind === 'road' ? ' is-eq' : '') + (on ? ' is-cur' : '') + (o.shut ? ' is-shut' : '') + (o.big ? ' is-big' : '') + (sc.pulse && sc.pulse.sel === o.sel ? ' is-landing' : '')
    + '"' + at(...o.at) + ' data-hs-act="tl-pick" data-sel="' + esc(o.sel) + '" data-ic-tip="' + o.tip + '" aria-pressed="' + on + '" aria-label="' + esc(o.name + ', ' + o.state) + '">'
    + (o.half ? '<span class="itl-half">' + o.half.map((x) => img(iconOf(ctx.doc, x))).join('') + '</span>' : img(iconOf(ctx.doc, o.icon), 'itl-art')) + (o.lock ? img(pieceUrl(ctx.doc, 'lock'), 'itl-lock') : '') + '</button>';
}
const stud = (sc, o) => '<button type="button" class="itl-stop' + (sc.sel === o.sel ? ' is-cur' : '') + '"' + put({ left: o.x - 10, top: o.y - 9 }) + ' data-hs-act="tl-pick" data-sel="' + esc(o.sel) + '" data-ic-tip="' + o.tip + '" aria-label="' + esc(o.name + ', ' + o.state) + '"></button>';

/* the + where one press spends a point: on a Road or an attribute, while its next step is a rank the hero can pay for. It stands still, so it can be pressed again */
function addHtml(v, book, sel, p, X, Y, o) {
  if (!onBoard(v, p)) return '';
  const words = v.plan ? t('roads.add_plan') : p.kind === 'bonus' ? t('roads.bonus_rank') : t('roads.learn_ranks', { count: 1 });
  return '<button type="button" class="itl-add"' + put({ left: X, top: Y }) + ' data-hs-act="tl-add" data-sel="' + esc(sel) + '" data-ic-tip="' + book.add('add|' + sel, { name: words, sub: o.name, lines: o.lines, rows: v.plan ? [] : [[t('roads.cost'), costWords(o.hearth, 1)], [t('roads.points_available'), whole(o.hearth ? v.left.hearth : v.left.road)]] })['data-ic-tip']
    + '" aria-label="' + esc(words + ', ' + o.name) + '"></button>';
}

// ── THE ROADS ───────────────────────────────────────────────────────────
function roadHtml(ctx, sc, v, book, r, i) {
  const X = ROAD_X[i], n = stepsOn(v.b, r.id), bonus = v.b.bonus[r.id] || 0, last = i === ROAD_X.length - 1, tone = n ? toneOf(v, r.id, 0) : opensNext(v, r.id, 0) ? 'available' : 'locked';
  const tip = (key, card) => book.add('n|' + key, card)['data-ic-tip'];
  let html = press(ctx, sc, { kind: 'road', tone, at: [X, PLACE.base, PLACE.road], sel: roadSel(r.id), icon: ['road', r.id], name: r.n, state: r.focus,
    tip: tip(r.id, { name: r.n, sub: r.focus, rows: [[t('roads.invested'), t('roads.rank_max', { n, max: FULL })], [t('roads.each_rank'), eachRank(r.rank)]].concat(bonus ? [[t('roads.bonus_ranks'), whole(bonus)]] : []) }) })
    + label('is-road', { left: X - 74, top: PLACE.base + 48, width: 148 }, r.n, esc(r.focus)) + (bonus ? label('is-more', { left: X + 53, top: PLACE.base - 46, width: 44 }, '+' + whole(bonus)) : '');
  html += addHtml(v, book, roadSel(r.id), pressOf(v, { sel: roadSel(r.id) }), X + 24, PLACE.base + 20, { name: n < FULL ? stepName(r.id, n) : r.n, lines: saysAll(r.rank, v.weapon) });
  STEPS.forEach((kind, k) => {
    const y = PLACE.base + UP[k], sel = stepSel(r.id, k), name = stepName(r.id, k), state = stateOf(v, r.id, k), got = n > k;
    if (kind === 'rank') { html += stud(sc, { x: X, y, sel, name, state, tip: tip(sel, { name, sub: state, lines: saysAll(r.rank, v.weapon) }) }); return; }
    const vow = kind === 'vow', both = got && !vow && keepsBoth(v.b, r.id, kind), held = got && !vow && !both ? r[kind].findIndex((o) => o.id === v.b.picks[r.id + '.' + kind]) : -1, o = held >= 0 ? r[kind][held] : null, stTone = toneOf(v, r.id, k), lock = !got && !!lockOf(v, r.id, k);
    /* the spot of the Road's Ultimate goes by the Ultimate, learned or not: it comes with either Talent, and the one picked stands under it */
    const skill = kind === 'c2' ? skillOf(r.id) : null, taught = skill ? abilityName(skill.id) : '';
    const deep = deepRoads(v.b), card = skill ? { name: taught, sub: t('roads.big_move'), lines: [abilitySays(skill.id)], rows: [[t('roads.status'), state], [name, o ? o.n : both ? t('roads.both') : t('roads.either', { a: r.c2[0].n, b: r.c2[1].n })]] } : vow ? { name: r.vow.n, sub: t('roads.vow'), lines: saysAll(r.vow.fx.concat(r.vow.cost), v.weapon), rows: [[t('roads.status'), state]] }
      : o ? { name: o.n, sub: name, lines: saysAll(o.fx, v.weapon), rows: [] }
        : { name, sub: both ? t('roads.both') : t('roads.choose_one'), lines: r[kind].map((x) => x.n + ': ' + saysAll(x.fx, v.weapon).join(' ')), rows: both ? [] : [[t('roads.status'), state]] };
    html += press(ctx, sc, { kind: 'pick', tone: stTone === 'available' && !opensNext(v, r.id, k) ? 'locked' : stTone, at: [X, y, PLACE.pick], sel, name: skill ? taught + ', ' + t('roads.big_move') : o ? o.n : name, state, lock, big: !!skill, shut: k >= ROAD_RULES.half && !deep.includes(r.id) && deep.length >= roadsOpen(v), tip: tip(sel, card),
      icon: skill ? ['ability', skill.id] : vow ? ['talent', r.id, 'vow', 0] : ['talent', r.id, kind, Math.max(0, held)], half: vow || o || skill ? null : r[kind].map((x, i) => ['talent', r.id, kind, i]) });
    const words = skill ? taught : o ? o.n : name, small = skill && got ? (o ? o.n : t('roads.both')) : skill ? t('roads.big_move') : both ? t('roads.both') : vow && !got ? t('roads.vow') : !vow && opensNext(v, r.id, k) ? t('roads.choose_one') : '';
    html += '<span class="itl-label is-pick' + (got ? ' is-mine' : '') + (skill ? ' is-big' : '') + '"' + put({ left: X + (skill ? 33 : 29), top: y - 22, width: last ? 86 : skill ? 94 : 98 }) + '><i>' + esc(words) + (small ? '<small>' + esc(small) + '</small>' : '') + '</i></span>';
  });
  return html;
}
/* the line between the seven steps every Road may take and the Upper Talents */
function upperHtml(v, book) {
  const deep = deepRoads(v.b), two = roadsOpen(v) > 1, tip = book.add('upper', { name: t('roads.upper'), sub: t(two ? 'roads.two_roads_type' : 'roads.one_road_type'), rows: [[t('roads.points_range', { from: 1, to: ROAD_RULES.half }), t('roads.every_road')],
    [t('roads.points_range', { from: ROAD_RULES.half + 1, to: FULL }), t(two ? 'roads.two_roads' : 'roads.one_road')], [t('roads.chosen'), deep.map((id) => roadOf(id).n).join(', ') || '\u2013'], [t('roads.second_road'), t('roads.level', { level: ROAD_RULES.secondRoadLevel })]] })['data-ic-tip'];
  /* every other Talent Tree stands shut: what opens it, beside the ones it means */
  const shut = roadsOf(v.weapon).map((r) => heldBack(v, r.id)), held = shut.some(Boolean), sides = held ? [shut[0] || !shut[2] ? 0 : null, shut[2] ? 1 : null].filter((i) => i !== null) : [];
  return (held ? sides.map((i) => [ROAD_X[i], t('roads.requires_reset')]) : [[ROAD_X[0], t('roads.upper')], [ROAD_X[1], t(two ? 'roads.two_roads' : 'roads.one_road')]]).map(([x, words]) => '<span class="itl-upper"' + put({ left: x + 29, width: ROAD_X[1] - ROAD_X[0] - 58, top: PLACE.base - 189 }) + ' data-ic-tip="' + tip + '"><i></i>' + esc(words) + '<i></i></span>').join('');
}

// ── THE HEARTH'S ATTRIBUTES ─────────────────────────────────────────────
function attributesHtml(ctx, sc, v, book) {
  const { kind, id } = pickOf(sc.sel);
  let html = HEARTH.map((h, i) => {
    const X = STAT_X[i], n = ranksOn(v.b, h.id), mine = ranksOn(v.own, h.id), key = fxKey(h.fx), worth = (r) => signed(Math.round(h.fx.bp * hearthWorth(r))), more = Math.max(0, n - MAX), tip = (k, card) => book.add('h|' + h.id + k, card)['data-ic-tip'];
    const tone = n ? (mine ? 'learned' : 'planned') : opensRank(v, h.id, 0) ? 'available' : 'locked';
    return press(ctx, sc, { kind: 'attribute', tone, at: [X, PLACE.base, PLACE.pick], sel: rankSel(h.id, Math.min(MAX, n + 1)), icon: ['emblem', h.id], name: h.n, state: t('roads.rank_n', { n: Math.min(n, MAX) }),
      tip: tip('', { name: h.n, sub: t('roads.rank_n', { n: Math.min(n, MAX) }), rows: [[fxName(key), worth(n)]].concat(more ? [[t('roads.bonus_ranks'), whole(more)]] : [], [[t('roads.each_rank'), signed(h.fx.bp)]]) }) }).replace(' aria-pressed="false"', kind === 'h' && id === h.id ? ' aria-pressed="true"' : '$&')
      + label('is-road', { left: X - 40, top: PLACE.base + 28, width: 80 }, hasShort(key) ? fxShort(key) : h.n, esc(t('roads.rank_max', { n: Math.min(n, MAX), max: MAX })) + (more ? ' <b>+' + whole(more) + '</b>' : ''))
      + addHtml(v, book, rankSel(h.id, Math.min(MAX, n + 1)), pressOf(v, { sel: rankSel(h.id, Math.min(MAX, n + 1)) }), X + 11, PLACE.base + 6, { name: n < MAX ? t('roads.rank_of', { name: h.n, n: n + 1 }) : h.n, hearth: true, lines: [fxSays(h.fx, v.weapon)] })
      + label('is-value' + (n ? '' : ' is-zero'), { left: X - 40, top: rankY(MAX - 1) - 31, width: 80 }, worth(n))
      + Array.from({ length: MAX }, (_, k) => stud(sc, { x: X, y: rankY(k), sel: rankSel(h.id, k + 1), name: t('roads.rank_of', { name: h.n, n: k + 1 }), state: t(n > k ? (mine > k ? 'roads.learned' : 'roads.planned') : 'roads.available'), tip: tip('|' + k, { name: t('roads.rank_of', { name: h.n, n: k + 1 }), sub: n > k ? t(mine > k ? 'roads.learned' : 'roads.planned') : '', rows: [[fxName(key), worth(k + 1)]] }) })).join('');
  }).join('');
  const early = v.now < ROAD_RULES.favoredLevel;
  html += label('is-road is-favored', { left: 236, top: 18, width: 92 }, t('roads.favored'), early ? esc(t('roads.level', { level: ROAD_RULES.favoredLevel })) : '');
  FAVORED.forEach((f, i) => {
    const on = v.tl.favored === f.id, X = FAVORED_X[i];
    html += press(ctx, sc, { kind: 'favored', tone: on ? 'learned' : early ? 'locked' : 'open', at: [X, FAVORED_Y, PLACE.pick], sel: 'f|' + f.id, icon: ['emblem', f.id], lock: early, name: f.n, state: t(on ? 'roads.active' : 'roads.favored'), tip: book.add('f|' + f.id, { name: f.n, sub: t('roads.favored'), rows: [[fxName('dealt'), '+' + share(f.bp)]], lines: [t('roads.free_town')] })['data-ic-tip'] })
      + '<span class="itl-label is-pick' + (on ? ' is-mine' : '') + '"' + put({ left: X + 28, top: FAVORED_Y - 22, width: FAVORED_W[i] }) + '><i>' + esc(f.n) + '</i></span>';
  });
  html += label('is-road is-favored', { left: 236, top: EXPERT_Y - 20, width: 92 }, t('roads.expertise'), '');
  EXPERTISE.forEach((x, i) => {
    const on = v.b.expertise === x.id, X = EXPERT_X[i];
    html += press(ctx, sc, { kind: 'favored', tone: on ? 'learned' : 'open', at: [X, EXPERT_Y, PLACE.pick], sel: 'e|' + x.id, icon: ['item', x.icon], name: x.n, state: t(on ? 'roads.active' : 'roads.expertise'), tip: book.add('e|' + x.id, { name: x.n, sub: t('roads.expertise'), lines: [fxSays(x.fx, v.weapon), t('roads.free_town')] })['data-ic-tip'] })
      + '<span class="itl-label is-pick' + (on ? ' is-mine' : '') + '"' + put({ left: X + 28, top: EXPERT_Y - 22, width: EXPERT_W[i] }) + '><i>' + esc(x.n) + '<small>+' + esc(share(x.fx.bp)) + '</small></i></span>';
  });
  return html;
}

// ── THE BUILD ADDED UP ──────────────────────────────────────────────────
/* what this build is about first, then what every build has: ten rows at most, the rest under All Bonuses. A row the picked talent would change
   shows both numbers */
const BASE = Object.freeze(['dealt', 'crit', 'taken', 'hp', 'heal', 'mana']), ROWS = 10;
/** Does a name stand on two lines beside its number (and what that becomes)? Then one row fewer fits over the fire (tests/talents-iron.mjs TI-1). */
export const twoLines = (name, now, next = '') => name.length + now.length + (next ? next.length + 1 : 0) > 24;
/* while no talent is picked the numbers stand in Overview: here, only which Talent Tree the points follow */
function standsHtml(v) {
  const main = v.b.follow || mainRoad(v.b), r = main ? roadOf(main) : null, own = v.weapon === v.tl.hand, auto = own && !!v.b.follow, line = (k, x, tone = '') => '<div class="itl-line"><span>' + esc(k) + '</span><b' + (tone ? ' class="is-' + tone + '"' : '') + '>' + esc(x) + '</b></div>';
  return '<h4>' + esc(r ? r.n : t('roads.no_road')) + '</h4><p>' + esc(r ? r.focus : weaponName(v.weapon)) + '</p>' + (auto ? line(t('roads.tree'), t('roads.following'), 'gain') : '') + (own ? line(t('roads.new_points'), t(auto ? 'roads.automatic' : 'roads.manual')) : '');
}
function summaryHtml(v, sc, book) {
  if (sc.side !== 'talent' && !v.plan && !v.isHearth) return standsHtml(v);
  const S = totalsOf(v.b), p = pressOf(v, sc), next = p && (!p.block || p.block.why === 'points') ? changesOf(v.b, p.build) : [], to = new Map(next.map((c) => [c.key, c.to])), bp = (k) => (S.has(k) ? S.get(k).bp : 0);
  const deep = deepRoads(v.b), main = mainRoad(v.b), r = main ? roadOf(main) : null, rank = new Set(r ? r.rank.concat(stepsOn(v.b, main) === FULL ? r.vow.fx.concat(r.vow.cost) : []).map(fxKey) : []);
  const mine = (k) => S.has(k) && S.get(k).src.some(([, , from]) => !/^(hearth|expertise):/.test(from)), weight = (k) => (to.has(k) ? 1e6 : 0) + (rank.has(k) ? 1e5 : 0) + (mine(k) ? 5e4 : 0) + Math.abs(bp(k)) * (forParty(k) ? 3 : 1);
  const two = (k) => twoLines(fxShort(k), signed(bp(k)), to.has(k) ? signed(to.get(k)) : ''), keys = [...new Set([...S.keys(), ...to.keys()])], base = BASE.filter((k) => keys.includes(k)), room = Math.max(3, ROWS - base.length - keys.filter(two).length), rest = keys.filter((k) => !BASE.includes(k)).sort((x, y) => weight(y) - weight(x)), shown = rest.length > room ? rest.slice(0, room - 1) : rest;
  const line = (k) => {
    const x = bp(k), full = atLimit(k, x), tone = x ? (goodOf(k, x) > 0 ? 'gain' : 'loss') : 'zero', card = S.has(k) ? sourcesCard(S.get(k)) : { name: fxName(k), sub: '0%' };
    return '<div class="itl-line' + (two(k) ? ' is-two' : '') + '" data-ic-tip="' + book.add('sum|' + k, card)['data-ic-tip'] + '"><span>' + esc(fxShort(k)) + '</span><b class="is-' + tone + '">' + signed(x) + (to.has(k) ? ' <i>\u203a</i> <em>' + signed(to.get(k)) + '</em>' : full ? ' <i>' + esc(t('roads.max')) + '</i>' : '') + '</b></div>';
  };
  const more = rest.length - shown.length;
  return '<h4>' + esc(r ? (deep.length > 1 ? deep : [main]).map((id) => roadOf(id).n).join(' & ') : t('roads.no_road')) + '</h4>' + '<p>' + esc(weaponName(v.weapon)) + '</p>' + shown.map(line).join('')
    + (more > 0 ? '<div class="itl-line"><button type="button" class="hs-goto" data-hs-act="tl-side" data-side="bonuses">' + esc(t('roads.more_n', { count: more })) + '</button></div>' : '') + (shown.length && base.length ? '<hr class="ik-groove">' : '') + base.map(line).join('')
    + (keys.length ? '' : '<div class="itl-line"><span>' + esc(t('roads.no_bonuses')) + '</span></div>');
}

// ── THE FIRE'S CLOCK ────────────────────────────────────────────────────
const RUNS = new WeakMap();
const calm = (win) => motionReduced(win);
const kindOf = (v) => (v.isHearth ? 'hearth' : 'roads');
/* how far along its way the heat of a spent point has come */
const pulseAt = (p, now) => { const f = (now - p.t0 - 90) / p.ms; return f <= 0 ? 0 : (1 - Math.pow(1 - Math.min(1, f), 1.5)) * p.len + Math.max(0, f - 1) * p.len; };

export function sendPulse(ctx, sc, v, p) {
  const win = ctx.doc.defaultView;
  if (calm(win) || !v || !['step', 'rank'].includes(p.kind)) return;
  const i = p.kind === 'rank' ? HEARTH.findIndex((h) => h.id === p.id) : roadsOf(v.weapon).findIndex((r) => r.id === p.id), k = p.kind === 'rank' ? Math.min(MAX, p.to) - 1 : p.k, stone = stoneOf(kindOf(v)), at0 = {};
  let sum = 0;
  for (const id of stone.wayTo(i, k)) { at0[id] = sum; sum += stone.lengths[id]; }
  sc.pulse = { col: i, from: k - p.n + 1, k, sel: p.kind === 'rank' ? rankSel(p.id, k + 1) : stepSel(p.id, k), at: at0, len: sum, t0: win.performance.now(), ms: Math.max(520, Math.min(1150, 300 + sum * 2.6)) };
}

function stonePaint(run) {
  const { sc, v } = run, now = run.win.performance.now(), stone = stoneOf(kindOf(v)), p = sc.pulse && stone.lengths[sc.pulse.col + '.' + sc.pulse.k] ? sc.pulse : null, pos = p ? pulseAt(p, now) : 0;
  if (p && now - p.t0 > p.ms + 700) sc.pulse = null;
  const cols = v.isHearth ? HEARTH.map((h) => h.id) : roadsOf(v.weapon).map((r) => r.id), held = v.isHearth ? ranksOn : stepsOn, opens = v.isHearth ? opensRank : opensNext;
  const part = (i, k) => (held(v.own, cols[i]) <= k || (v.plan && held(v.b, cols[i]) <= k) ? 0 : p && p.col === i && k >= p.from && k <= p.k ? Math.max(0, Math.min(1, (pos - p.at[i + '.' + k]) / stone.lengths[i + '.' + k])) : 1);
  const ready = (i, k) => opens(v, cols[i], k) || (v.plan && held(v.b, cols[i]) > k), of = (id) => id.split('.').map(Number), fed = (i) => cols.slice(i).some((c) => held(v.own, c) > 0), left = v.isHearth ? v.left.hearth : v.left.road;
  stone.paint(run.stone.getContext('2d'), {
    lit: (id) => (id.startsWith('low.') ? (fed(Number(id.slice(4))) ? 1 : 0) : part(...of(id))), open: (id) => (id.startsWith('low.') ? left > 0 : ready(...of(id))),
    pulse: p ? { at: p.at, pos } : null,
    seats: v.isHearth ? [] : cols.map((c, i) => [ROAD_X[i], PLACE.base, stepsOn(v.b, c) ? (part(i, 0) < 1 ? 1 : 2) : ready(i, 0) ? 1 : 0]),
    basins: cols.flatMap((c, i) => (v.isHearth ? Array.from({ length: MAX }, (_, k) => k) : [0, 1, 2, 4, 5, 6, 8, 9, 10]).map((k) => [(v.isHearth ? STAT_X : ROAD_X)[i], v.isHearth ? rankY(k) : PLACE.base + UP[k], part(i, k) >= 0.95 ? 2 : ready(i, k) ? 1 : 0])),
  }, run.T);
  return !!sc.pulse;
}
function hearthPaint(run) {
  const { sc, v, fire } = run, now = run.win.performance.now(), burst = sc.pulse && now - sc.pulse.t0 < 420, left = v.plan ? 0 : v.isHearth ? v.left.hearth : v.left.road;
  fire.step(burst ? 1.5 : Math.min(0.95, 0.5 + left * 0.09));
  fire.draw(run.hearth.getContext('2d'));
}

/* one slow clock a map, stopped with its window; the pulse borrows the frame clock while it runs */
function start(run) {
  if (run.timer || calm(run.win)) return;
  const stop = () => { run.win.clearInterval(run.timer); run.timer = 0; };
  run.timer = run.win.setInterval(() => {
    if (!run.stone.isConnected) { stop(); return; }
    if (!run.stone.offsetParent || run.stone.ownerDocument.hidden) return;
    run.T++;
    hearthPaint(run);
    if (!run.frame) stonePaint(run);
  }, TICK_MS);
}
function follow(run) {
  if (run.frame || !run.sc.pulse) return;
  const go = () => { run.frame = 0; if (run.stone.isConnected && stonePaint(run)) run.frame = run.win.requestAnimationFrame(go); };
  run.frame = run.win.requestAnimationFrame(go);
}

/** The points this page does not count, said beside those it does: Character's and the button's number is both together, and each page read its own as a third (reviews
    2026-12-29). '' with none, or in a plan. */
export const elsewhere = (v) => (v.plan ? '' : v.isHearth ? v.left.road && t('roads.trees') + ' ' + whole(v.left.road) : v.left.hearth && t('roads.hearth') + ' ' + whole(v.left.hearth)) || '';
/* the points by the fire: what is left to spend, or how many a plan holds */
function pointsHtml(map, v, sc, book) {
  const box = map.querySelector('.itl-points'), n = v.isHearth ? v.left.hearth : v.left.road, used = v.isHearth ? spentHearth(v.b) : spentRoad(v.b), next = (k) => { let L = v.now + 1; while (pointsAt(L)[k] <= pointsAt(v.now)[k]) L++; return t('roads.level', { level: L }); };
  const own = { road: Math.max(0, v.tl.points.road - spentRoad(v.own)), hearth: Math.max(0, v.tl.points.hearth - spentHearth(v.own)) };
  text(box.querySelector('b'), whole(v.plan ? used : n));
  text(box.querySelector('span'), v.plan ? t('roads.planned') : t(v.isHearth ? 'roads.hearth_points' : 'roads.road_points', { count: n }));
  text(box.querySelector('small'), elsewhere(v));
  attr(box, 'data-ic-tip', book.add('hearth', { name: t('roads.great_hearth'), sub: t('roads.level', { level: v.now }), rows: [[t('roads.trees'), t('roads.points_n', { count: own.road })], [t('roads.hearth'), t('roads.points_n', { count: own.hearth })], [t('roads.next_road'), next('road')], [t('roads.next_hearth'), next('hearth')]] })['data-ic-tip']);
  cls(box, 'is-spent', !!sc.pulse);
}

/** Paint the map from one reading. */
export function patchMap(root, ctx, sc, v, book) {
  const map = root.querySelector('.itl-map');
  let run = RUNS.get(map);
  if (!run) { run = { win: ctx.doc.defaultView, stone: map.querySelector('.itl-stone'), hearth: map.querySelector('.itl-hearth'), fire: hearthFire(), T: 0, timer: 0, frame: 0 }; RUNS.set(map, run); }
  Object.assign(run, { sc, v });
  attr(map, 'data-view', v.isHearth ? 'hearth' : v.weapon);
  pointsHtml(map, v, sc, book);
  draw(map.querySelector('.itl-sum'), summaryHtml(v, sc, book));
  draw(map.querySelector('.itl-over'), v.isHearth ? attributesHtml(ctx, sc, v, book) : upperHtml(v, book) + roadsOf(v.weapon).map((r, i) => roadHtml(ctx, sc, v, book, r, i)).join(''));
  if (!artReady()) return;
  stonePaint(run);
  hearthPaint(run);
  start(run);
  follow(run);
}

// ── THE KEYBOARD ────────────────────────────────────────────────────────
/** Where a pick stands, or null. */
export function placeOf(v, sel) {
  const { kind, id, n } = pickOf(sel), i = roadsOf(v.weapon).findIndex((r) => r.id === id);
  if (kind === 'f') return [FAVORED_X[FAVORED.findIndex((f) => f.id === id)], FAVORED_Y];
  if (kind === 'e') return [EXPERT_X[EXPERTISE.findIndex((x) => x.id === id)], EXPERT_Y];
  if (kind === 'h') return [STAT_X[HEARTH.findIndex((h) => h.id === id)], rankY(Math.max(1, n) - 1)];
  return i < 0 ? null : [ROAD_X[i], PLACE.base + (kind === 's' ? UP[n] : 0)];
}
export function toward(sc, v, dx, dy) {
  const all = v.isHearth ? HEARTH.flatMap((h) => Array.from({ length: MAX }, (_, k) => rankSel(h.id, k + 1))).concat(FAVORED.map((f) => 'f|' + f.id), EXPERTISE.map((x) => 'e|' + x.id)) : roadsOf(v.weapon).flatMap((r) => [roadSel(r.id), ...STEPS.map((_, k) => stepSel(r.id, k))]), from = placeOf(v, sc.sel);
  if (!from) return all[0];
  let best = null, least = Infinity;
  for (const sel of all) {
    const [x, y] = placeOf(v, sel), along = (x - from[0]) * dx + (y - from[1]) * dy, across = Math.abs((x - from[0]) * dy) + Math.abs((y - from[1]) * dx);
    if (sel === sc.sel || along <= 0 || across > along * 1.2) continue;
    if (along + across * 2 < least) { least = along + across * 2; best = sel; }
  }
  return best;
}
export { pickName };
