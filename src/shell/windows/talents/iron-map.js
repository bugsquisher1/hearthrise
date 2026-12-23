// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-map.js — THE NEW TALENTS WINDOW'S MAP (?ui=iron): one weapon's roads on the stone, a press for every talent.
//
// The canvases (the stone, the hearth) are made once and moved on by their own slow clock while the window shows; everything over them is markup
// drawn from one reading (iron-facts.js viewOf). A press picks a talent for the side panel, or adds it to the build being planned.
//   mapHtml()                      the skeleton
//   patchMap(root, ctx, sc, v, book)
//   sendPulse(sc, v, id)           a point was spent: white heat leaves the hearth, runs the channels already lit and fills the new one
//   toward(sc, v, dx, dy)          the talent an arrow key goes to
// FOUR STATES: learned (full color, lit bronze), available (a gold edge), locked (carved in cold stone, a lock where nothing leads to it yet), and
// recommended (the ember, on an available talent the path takes next).
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from '../../../data/abilities.js';
import { NODE_INDEX, TALENT_RULES } from '../../../data/talents.js';
import { attr, cls, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { joinWords } from '../../../data/lang.js';
import { moveLine, moveNow, talentLines } from '../../../render/talent-lines.js';
import { draw } from '../character/iron-parts.js';
import { abilityIcon, artReady, hearthFire, pieceUrl, talentIcon } from './iron-art.js';
import { PLACE, STOPS_AT, UP, layOf, passivesOf, placeOf, stoneOf, vowsIn } from './iron-stone.js';
import { abilityRows, borrowedCount, branchOf, canLearn, countryName, countryOf, inReach, leadsTo, levelNeeded, nameOf, needName, nextSlotAt, optionOf, optionsOf, own, pathPick, pays, rankOf, toneOf,
  upcoming, whenOf, RANKS, VOW_LEVEL } from './iron-facts.js';

const HEARTH = Object.freeze({ w: 72, h: 60 });
const TICK_MS = 95;

export const mapHtml = () => '<div class="itl-map" role="group" aria-label="' + esc(t('roads.map_label')) + '"><canvas class="itl-stone" width="' + PLACE.w / 2 + '" height="' + PLACE.h / 2 + '" aria-hidden="true"></canvas>'
  + '<canvas class="itl-hearth" width="' + HEARTH.w + '" height="' + HEARTH.h + '" aria-hidden="true"></canvas><div class="itl-points"><b></b><span></span></div><div class="itl-over"></div></div>';

/** The abilities of other weapons the path takes, at most three: the low channel's. */
export function sharedOf(v, country) {
  const out = [];
  for (const [id] of v.order) { const m = NODE_INDEX[id].move; if (m && countryOf(m) !== country && !out.includes(m)) out.push(m); }
  return out.slice(0, 3);
}

// ── THE CARDS ───────────────────────────────────────────────────────────
/* what a talent does at this Level, then at full strength where that differs */
const FULL = TALENT_RULES.pointLevels[TALENT_RULES.pointLevels.length - 1];
function saysCard(v, n, o, name, sub, needs) {
  const at = n.kind === 'vow' ? Math.max(VOW_LEVEL, v.level) : v.level, now = talentLines(n, o, at), full = talentLines(n, o, FULL), said = (x) => x.gain.concat(x.cost);
  const lines = said(now), last = said(full);
  return { name, sub, lines: lines.concat(last.join() === lines.join() ? [] : [t('roads.at_level', { level: FULL }) + ': ' + last.join(' ')]), rows: needs };
}
/* what stands between the hero and a talent */
export function needRows(v, id) {
  if (own(v.nodes, id) && NODE_INDEX[id].kind !== 'open') return [];
  if (!inReach(v, id)) return [[t('roads.requires'), needName(id)]];
  if (NODE_INDEX[id].kind === 'vow' && !v.vows.open) return [[t('roads.required_level'), whole(VOW_LEVEL)]];
  return [[t(v.left > 0 ? 'roads.cost' : 'roads.requires'), t('roads.one_point')]];
}
/** What an ability does, as this hero casts it. */
export function abilityLine(v, move) {
  const disc = ABILITIES[move].disciplines.includes(v.disc) ? v.disc : ABILITIES[move].disciplines[0];
  return moveLine(move, moveNow(v.nodes, disc, v.level, move));
}
const abilityCard = (v, move) => ({ name: ABILITIES[move].n, sub: rankWords(v, move), lines: [abilityLine(v, move)], rows: abilityRows(v, move).map(([, l, x]) => [l, x]) });
const rankWords = (v, move) => (rankOf(v.nodes, move) ? t('roads.rank_n', { n: rankOf(v.nodes, move) }) : whenOf(v, move + '.r1'));

// ── THE PIECES OVER THE STONE ───────────────────────────────────────────
/* a place on the stone's drawing, in its own pixels */
const put = (o) => ' style="' + Object.entries(o).map(([k, n]) => k + ':' + n + 'px').join(';') + '"';
const at = (x, y, size) => put({ left: x - size / 2, top: y - size / 2 });
const img = (src, c = '') => (src ? '<img class="' + c + '" src="' + src + '" alt="" draggable="false">' : '');

/* one talent's press. `o`: { icon, size class, name, card, lock } */
function press(ctx, sc, v, id, o) {
  const tone = toneOf(v, id), gem = o.next && !v.plan ? img(pieceUrl(ctx.doc, 'ember'), 'itl-ember') : '', lock = o.lock ? img(pieceUrl(ctx.doc, 'lock'), 'itl-lock') : '';
  const landing = sc.pulse && sc.pulse.id === id;
  return '<button type="button" class="ik-sock v0 itl-n is-' + o.kind + ' is-' + (tone === 'planned' ? 'locked is-planned' : tone) + (tone === 'learned' || o.eq ? ' is-eq' : '') + (o.on ? ' is-cur' : '') + (landing ? ' is-landing' : '') + '"' + at(...o.at)
    + ' data-hs-act="itl-pick" data-node="' + esc(o.goes || id) + '" data-ic-tip="' + esc(o.tip) + '" aria-pressed="' + !!o.on + '" aria-label="' + esc(o.name + ', ' + whenOf(v, id)) + '">' + img(o.icon, 'itl-art') + lock + gem + '</button>';
}
const label = (c, x, y, w, name, small) => '<span class="itl-label ' + c + '"' + put({ left: x, top: y, width: w }) + '>' + esc(name) + (small ? '<small>' + esc(small) + '</small>' : '') + '</span>';

function roadHtml(ctx, sc, v, book, p, i, n, next) {
  const m = p.move, nm = ABILITIES[m].n, rank = rankOf(v.nodes, m), first = m + '.r1', stop = RANKS.concat('open').find((k) => k === 'open' || !own(v.nodes, m + '.' + k)), last = i === n - 1;
  const sel = sc.sel || '', onRank = sel.startsWith(m + '.') && ['rank', 'open'].includes(NODE_INDEX[sel].kind);
  let html = press(ctx, sc, v, first, { kind: 'ability', at: [p.x, PLACE.road, PLACE.ability], icon: abilityIcon(m), goes: m + '.' + stop, eq: true, on: onRank, lock: !rank && !inReach(v, first), next: next.has(first), name: nm, tip: book.add('m|' + m, abilityCard(v, m))['data-ic-tip'] });
  html += i === 0 ? label('is-road is-left', 2, PLACE.road - 20, PLACE.hearth - 50, nm, rankWords(v, m)) : label('is-road is-under', p.x - 66, PLACE.road + 42, 132, nm, rankWords(v, m));
  for (const k of [...RANKS, 'open']) {
    const id = m + '.' + k, held = v.nodes[id];
    const rows = (k === 'open' ? [[t('roads.points_invested'), whole(held || 0)]] : []).concat([[t('roads.leads_to'), leadsTo(v, m, k)]], needRows(v, id));
    html += '<button type="button" class="itl-stop"' + put({ left: p.x - 10, top: PLACE.road + UP[k] - 9 }) + ' data-hs-act="itl-pick" data-node="' + id + '" data-ic-tip="'
      + book.add('n|' + id, { name: nameOf(NODE_INDEX[id]), sub: whenOf(v, id), rows })['data-ic-tip'] + '" aria-label="' + esc(nameOf(NODE_INDEX[id]) + ', ' + whenOf(v, id)) + '"></button>';
    if (k === 'open' && held) html += label('is-more', p.x + 13, PLACE.road + UP.open - 9, 40, '+' + whole(held));
  }
  for (const k of ['x1', 'x2']) {
    const id = m + '.' + k, c = NODE_INDEX[id], pick = (typeof v.nodes[id] === 'string' && v.nodes[id]) || (v.plan && v.plan[id]) || null, o = optionOf(c, pick || pathPick(c)), mine = own(v.nodes, id);
    const card = mine ? saysCard(v, c, o, o.n, nm, []) : { name: nameOf(c), sub: branchOf(id) ? t('roads.move_choose', { move: nm }) : t('roads.choose'),
      rows: optionsOf(c).map((x) => [x.n, x.id !== pathPick(c) ? '' : pays(v, c, x) ? t('roads.recommended') : '']).concat(needRows(v, id)) };
    html += press(ctx, sc, v, id, { kind: 'choice', at: [p.x, PLACE.road + UP[k], PLACE.choice], icon: talentIcon(ctx.doc, c, o), on: sel === id, lock: !mine && !inReach(v, id), next: next.has(id) && pays(v, c, optionOf(c, pathPick(c))), name: mine ? o.n : nameOf(c), tip: book.add('n|' + id, card)['data-ic-tip'] });
    /* five roads leave no room beside a choice: its card says it */
    if (n < 5) html += label('is-choice' + (mine ? ' is-mine' : ''), p.x + 29, PLACE.road + UP[k] - (k === 'x1' && !last ? (n > 3 ? 25 : 17) : 9), last ? PLACE.w - p.x - 36 : p.w - 94, mine ? o.n : branchOf(id) || t('roads.choose'), mine ? '' : whenOf(v, id));
  }
  for (const [id, , dx] of passivesOf(m)) {
    const w = NODE_INDEX[id], [x, y] = placeOf(countryOf(m), id);
    html += press(ctx, sc, v, id, { kind: 'passive', at: [p.x + dx, y, PLACE.passive], icon: talentIcon(ctx.doc, w, null, true), on: sel === id, lock: false, next: next.has(id) && pays(v, w, null), name: w.n, x, tip: book.add('n|' + id, saysCard(v, w, null, w.n, whenOf(v, id), needRows(v, id)))['data-ic-tip'] });
  }
  return html;
}

function vowsHtml(ctx, sc, v, book) {
  const list = vowsIn(sc.view);
  if (!list.length) return '';
  const slot = nextSlotAt(v), tip = book.add('vows', { name: t('roads.vows'), sub: t('roads.slots_used', { held: v.vows.held, open: v.vows.open }), lines: [t('roads.vow_tip', { list: joinWords(TALENT_RULES.vowSlots.map(whole)) })], rows: slot ? [[t('roads.next_slot'), t('roads.level', { level: slot })]] : [] })['data-ic-tip'];
  return '<span class="itl-label is-road is-vows" data-ic-tip="' + tip + '">' + esc(t('roads.vows')) + '<small>' + esc(v.vows.open ? t('roads.vows_active', { held: v.vows.held, open: v.vows.open }) : t('roads.level', { level: VOW_LEVEL })) + '</small></span>'
    + list.map((n) => press(ctx, sc, v, n.id, { kind: 'vow', at: placeOf(sc.view, n.id), icon: talentIcon(ctx.doc, n), on: sc.sel === n.id, lock: !own(v.nodes, n.id) && (!inReach(v, n.id) || !v.vows.open), name: n.n, tip: book.add('n|' + n.id, saysCard(v, n, null, n.n, whenOf(v, n.id), needRows(v, n.id)))['data-ic-tip'] })).join('');
}

function lowHtml(ctx, sc, v, book) {
  const list = sharedOf(v, sc.view), xs = STOPS_AT[list.length], room = xs.length > 1 ? xs[1] - xs[0] : 150, held = borrowedCount(v.nodes), of = TALENT_RULES.maxBorrowed, x = xs[xs.length - 1];
  /* three abilities leave a locked one no room for what it needs beside its name: the lock says it and its card names the points */
  const locked = (m) => !rankOf(v.nodes, m) && !inReach(v, m + '.r1'), short = (m) => list.length > 2 && locked(m);
  return list.map((m, i) => '<button type="button" class="ik-sock v0 itl-n is-shared is-' + toneOf(v, m + '.r1') + (rankOf(v.nodes, m) ? ' is-eq' : '') + '"' + at(xs[i], PLACE.low, PLACE.choice) + ' data-hs-act="itl-view" data-country="' + countryOf(m) + '" data-ic-tip="'
      + book.add('m|' + m, { ...abilityCard(v, m), sub: t('roads.country_talents', { country: countryName(countryOf(m)) }) })['data-ic-tip'] + '" aria-label="' + esc(ABILITIES[m].n) + '">' + img(abilityIcon(m), 'itl-art') + (locked(m) ? img(pieceUrl(ctx.doc, 'lock'), 'itl-lock') : '') + '</button>'
      + label('is-road is-low', xs[i] + 27, PLACE.low - 40, room - 50, ABILITIES[m].n, short(m) ? '' : rankWords(v, m))).join('')
    + '<button type="button" class="ik-sock v0 itl-n is-shared is-' + (held ? 'learned is-eq' : 'locked') + (sc.sel === 'havora' ? ' is-cur' : '') + '"' + at(x, PLACE.low, PLACE.choice) + ' data-hs-act="itl-pick" data-node="havora" data-ic-tip="'
    + book.add('n|havora', { name: t('roads.crossing'), sub: t('roads.crossing_sub'), rows: [[t('roads.borrowed_label'), whole(held) + '/' + whole(of)]] })['data-ic-tip'] + '" aria-label="' + esc(t('roads.crossing')) + '">' + img(pieceUrl(ctx.doc, 'sign'), 'itl-sign') + '</button>'
    + label('is-road', x + 27, PLACE.low - 42, PLACE.w - x - 34, t('roads.crossing'), t('roads.borrowed_n', { n: held, of }));
}

// ── THE FIRE'S CLOCK ────────────────────────────────────────────────────
const RUNS = new WeakMap();
const calm = (win) => !!(win && win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* how far along its way the heat of a spent point has come */
const pulseAt = (p, now) => { const f = (now - p.t0 - 90) / p.ms; return f <= 0 ? 0 : (1 - Math.pow(1 - Math.min(1, f), 1.5)) * p.len + Math.max(0, f - 1) * p.len; };

export function sendPulse(ctx, sc, v, id) {
  const win = ctx.doc.defaultView, len = stoneOf(sc.view, sharedOf(v, sc.view).length).lengths, way = [], at0 = {};
  if (calm(win) || !len[id]) return;
  for (let k = id; k && k !== 'hearth'; k = NODE_INDEX[k].after[0]) if (len[k]) way.unshift(k);
  let sum = 0;
  for (const k of way) { at0[k] = sum; sum += len[k]; }
  sc.pulse = { id, at: at0, len: sum, t0: win.performance.now(), ms: Math.max(520, Math.min(1150, 300 + sum * 2.6)) };
}

function stonePaint(run) {
  const { sc, v } = run, now = run.win.performance.now(), p = sc.pulse && sc.pulse.at[sc.pulse.id] !== undefined ? sc.pulse : null, shared = sharedOf(v, sc.view), lay = layOf(sc.view);
  if (p && now - p.t0 > p.ms + 700) sc.pulse = null;
  const pos = p ? pulseAt(p, now) : 0;
  const part = (id) => (!own(v.nodes, id) ? 0 : p && p.id === id && !(NODE_INDEX[id].kind === 'open' && v.nodes[id] > 1) ? Math.max(0, Math.min(1, (pos - p.at[id]) / (p.len - p.at[id]))) : 1);
  const ready = (id) => v.planned.has(id) || canLearn(v, id), lowLit = (i) => shared.slice(i).some((m) => rankOf(v.nodes, m) > 0), g = run.stone.getContext('2d');
  stoneOf(sc.view, shared.length).paint(g, {
    lit: (id) => (id.startsWith('low.') ? (lowLit(Number(id.slice(4))) ? 1 : 0) : part(id)),
    open: (id) => (id.startsWith('low.') ? v.left > 0 : !own(v.nodes, id) && ready(id)),
    pulse: p ? { at: p.at, pos } : null,
    seats: lay.map((r) => [r.x, PLACE.road, own(v.nodes, r.move + '.r1') ? (part(r.move + '.r1') < 1 ? 1 : 2) : canLearn(v, r.move + '.r1') ? 1 : 0]),
    basins: lay.flatMap((r) => [...RANKS, 'open'].map((k) => { const id = r.move + '.' + k; return [r.x, PLACE.road + UP[k], part(id) >= 0.95 ? 2 : !own(v.nodes, id) && ready(id) ? 1 : 0]; })),
  }, run.T);
  return !!sc.pulse;
}
function hearthPaint(run) {
  const { sc, v, fire } = run, now = run.win.performance.now(), burst = sc.pulse && now - sc.pulse.t0 < 420;
  fire.step(burst ? 1.5 : Math.min(0.95, 0.5 + v.left * 0.09));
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

/** Paint the map from one reading. */
export function patchMap(root, ctx, sc, v, book) {
  const map = root.querySelector('.itl-map'), lay = layOf(sc.view), next = new Set(v.left > 0 && v.disc ? upcoming(v, 1).map((u) => u.id) : []);
  let run = RUNS.get(map);
  if (!run) { run = { win: ctx.doc.defaultView, stone: map.querySelector('.itl-stone'), hearth: map.querySelector('.itl-hearth'), fire: hearthFire(), T: 0, timer: 0, frame: 0 }; RUNS.set(map, run); }
  Object.assign(run, { sc, v });
  attr(map, 'data-country', sc.view);
  const plan = v.plan ? levelNeeded(v.plan) : v.level + 1;
  text(map.querySelector('.itl-points b'), whole(v.left));
  text(map.querySelector('.itl-points span'), t('roads.points', { count: v.left }));
  attr(map.querySelector('.itl-points'), 'data-ic-tip', book.add('hearth', { name: t('roads.hearth'), sub: t('roads.talent_points'), rows: [[t('roads.points_available'), whole(v.left)], [t('roads.points_invested'), whole(v.spent)],
    [t(v.plan ? 'roads.required_level' : 'roads.next_point'), v.plan ? whole(plan) : t('roads.level', { level: plan })]] })['data-ic-tip']);
  cls(map.querySelector('.itl-points'), 'is-spent', !!sc.pulse);
  draw(map.querySelector('.itl-over'), lay.map((p, i) => roadHtml(ctx, sc, v, book, p, i, lay.length, next)).join('') + vowsHtml(ctx, sc, v, book) + lowHtml(ctx, sc, v, book));
  if (!artReady()) return;
  stonePaint(run);
  hearthPaint(run);
  start(run);
  follow(run);
}

/** The talent an arrow key goes to from the picked one: the nearest that way on this map, or null. */
export function toward(sc, dx, dy) {
  const all = layOf(sc.view).flatMap((r) => [...RANKS, 'x1', 'x2', 'open'].map((k) => r.move + '.' + k).concat(passivesOf(r.move).map(([id]) => id))).concat(vowsIn(sc.view).map((n) => n.id)), from = placeOf(sc.view, sc.sel);
  if (!from) return all[0];
  let best = null, least = Infinity;
  for (const id of all) {
    const [x, y] = placeOf(sc.view, id), along = (x - from[0]) * dx + (y - from[1]) * dy, across = Math.abs((x - from[0]) * dy) + Math.abs((y - from[1]) * dx);
    if (id === sc.sel || along <= 0 || across > along * 1.2) continue;
    if (along + across * 2 < least) { least = along + across * 2; best = id; }
  }
  return best;
}
