// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-ends.js — A TRAINING SESSION'S AND A CLIMB'S REPORT (?ui=iron), on the approved Hunt Report's own frame.
//
// Town review 2026-12-23 T92 and T93: both ended in today's card, gray boxes over an empty Details and a drawing that filled the screen. They keep
// the report's header, column, stage and foot (./report-side.js, ./report-stage.js); this module says what only they have:
//   TRAINING   the header's Duration, XP Gained and Total Cost   ·   on the stage the skill, from its level to its level, beside the hero
//   A CLIMB    on the stage the floor it reached, on the Tower's own picture   ·   in the column its floors, what stopped it, and the keys it earned
//   A DESCENT  (the Catacombs) its name and the room each hero reached
// Display only: every number is the stored card's or the server's `tower` section's (../tower-words.js climbEnd). A Rare that waits takes the
// stage's upper half, as on every report.
//
//   endKindOf(card)  ·  endOf(cur, climb)  ·  endCards(end, cards, heroes)  ·  trainFigures(card)  ·  dressEnd(root, stage, doc)  ·  patchEnd(root, stage, ctx, v)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import '../../data/text/late/yard.js';
import '../../data/text/late/ascent.js';
import '../../data/text/late/tower.js';
import { SHAFT_ART as A } from '../../data/tower-shaft-art.js';
import { trainingOf } from '../../data/training.js';
import { rows, text, prop, cls, attr, style, element } from '../../render/paint.js';
import { whole, gold, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { skillLevelsOf } from '../../session/item-sections.js';
import { towerOf } from '../../session/tower-sections.js';
import { itemIconHtml } from '../widgets/bits.js';
import { firstGoldOf, spotOf } from '../party-result.js';
import { climbEnd, rankWords } from '../tower-words.js';
import { skillWord } from '../training-words.js';
import { endKindOf, kindOf } from './report-kind.js';

const HOUR = 3600000, RATED_MS = 600000, PCT = 100;
const VIEW = Object.freeze({ h: 140, stand: 112 });   // CSS px: the picture's window, and where the floor reached stands in it

/** What a card is besides a hunt: { kind, climb }, or null for a hunt. `climb`: ../tower-words.js climbEnd's, null for none. A session still at the yard is
    told in the same rows as one that ended (H132: it read "Hunting Now" over a Net Profit of 0 gp); a climb still on keeps the hunt's. */
export function endOf(cur, climb) {
  const kind = endKindOf(cur) || (kindOf(cur) === 'train' ? 'train' : '');
  return kind ? { kind, climb: kind === 'climb' ? climb : null } : null;
}

/**
 * A PARTY'S CLIMB IS TOLD BY THE HERO WHO CLIMBED HIGHEST (play review, 2026-12-28: the leader fell on Floor 70, three climbed to 99, and the report read
 * "Knocked Out Floor 70"). The floors, the end and the record are that hero's (`by`), the first clears' gold is everyone's, and the keys stay the hero's on screen.
 */
export function partyClimb(end, cards, heroes, hunt) {
  if (!end || !end.climb) return end;
  let top = end.climb, by = null, paid = 0;
  for (const [slot, card] of cards) {
    const o = heroes.find((h) => h.slot === slot), c = o ? climbEnd(towerOf(o), card, hunt) : null;
    paid += o ? firstGoldOf(o, card, card.hunt) : 0;
    if (c && c.run && (!top.run || (c.run.top || 0) > (top.run.top || 0))) { top = c; by = o; }
  }
  const mine = new Set(['first', 'withheld', 'xp']), own = end.climb.rows.filter((r) => mine.has(r.id) && r.id !== 'first');
  const first = paid > 0 ? [{ id: 'first', k: t('tower.end_first'), v: t('tower.gold', { gold: whole(paid) }), gold: true }] : [];
  return Object.assign({}, end, { climb: Object.assign({}, top, { by, keys: end.climb.keys, rows: top.rows.filter((r) => !mine.has(r.id)).concat(own, first) }) });
}

/* a hero no screen shows holds only a glance of itself (../../session/glance.js), without the gold its climb paid: read whole, once a report */
const READ = new WeakMap();
export function readClimbers(ctx, cur, end, heroes) {
  if (!end || !end.climb || !cur || cur.live) return;
  for (const o of heroes) {
    if (o === ctx.character || !o.glance || READ.get(o) === cur.id || typeof o.whenCurrent !== 'function') continue;
    READ.set(o, cur.id);
    o.whenCurrent().then((ok) => { if (ok) ctx.refresh('hunt-summary'); });
  }
}

/** The party's cards with what only a climb pays and where each hero's own run ended: `spot` its floor (room), and the gold its first landings paid,
    which the hunt's ledger leaves out. Copies; a hunt's and a training's cards are as they were. */
export function endCards(end, cards, heroes) {
  if (!end || end.kind === 'train') return cards;
  return new Map([...cards].map(([slot, card]) => {
    const o = heroes.find((h) => h.slot === slot), paid = firstGoldOf(o, card, card.hunt), plus = (n) => (Number.isFinite(n) ? n + paid : n);
    return [slot, Object.assign({}, card, { spot: spotOf(o, card, card.hunt), room: end.kind === 'descent', gold: plus(card.gold), balance: plus(card.balance),
      balanceH: paid > 0 ? null : card.balanceH })];   // the server's hourly rate knows nothing of that gold
  }));
}

/** A training card's figures for the header, as ./report-side.js figures gives a hunt's. */
export function trainFigures(card) {
  const { xp, fee } = card.train, { ms } = card;
  return [ms > 0 ? ['ms', t('panes.for_how_long'), shortTime(ms), ''] : null,
    xp !== null ? ['xp', t('summary.ir_fig_xp'), whole(xp), ms >= RATED_MS ? t('summary.ir_xp_h', { amount: whole(Math.round(xp * HOUR / ms)) }) : ''] : null,
    fee !== null ? ['fee', t('yard.total_cost'), fee > 0 ? gold(fee) : t('yard.free'), ''] : null].filter(Boolean);
}

/** The groups and the panel a hunt's report has not, put in once. */
export function dressEnd(root, stage, doc) {
  if (stage.querySelector('.re-top')) return;
  const left = root.querySelector('.rr-left'), make = (html) => element(doc, html), sec = (c, body) => make('<section class="rp-grp ' + c + '" hidden><h4 class="ik-sec"><span></span></h4>' + body + '</section>');
  left.append(sec('re-rows', '<div class="rp-rows"></div>'), sec('re-keys', '<ul></ul>'));
  text(left.querySelector('.re-keys h4 span'), t('early.re_keys'));
  stage.querySelector('.rr-row').before(make('<section class="re-top" hidden><i class="re-view" aria-hidden="true"></i><div class="re-words"><p class="rn-kick"></p><h3></h3><div class="re-bar">' + IK.bar('xp', 0, '') + '<span></span></div><div class="rn-rows"></div></div></section>'));
}

const factRows = (host, doc, list) => rows(host, list.filter(Boolean).map(([label, value, tone = ''], i) => ({ i, label, value, tone })), { key: (f) => String(f.i), build: () => element(doc, IK.row('', '')),
  patch: (el, f) => { text(el.firstElementChild, f.label); const b = el.lastElementChild; text(b, f.value); cls(b, 'is-gold', f.tone === 'gold'); } });

/* THE CLIMB IN ROWS: the floors, what ended it and how strong that floor is, and what it paid. `said` finds a row of climbEnd's by its id. */
function climbRows(climb, said) {
  const fell = climb.fell, over = said('out'), value = (id, label, tone) => { const r = said(id); return r ? [t(label), r.v, tone] : null; };
  return [value('cleared', 'early.re_cleared'), over ? [fell ? t('early.re_out') : over.k, fell ? t('tower.start_floor', { floor: whole(fell.floor) }) : over.v] : null,
    fell ? [t('early.re_monster_level'), whole(fell.level)] : null, value('xp', 'summary.rp_xp_lost'), value('first', 'early.re_first', 'gold'), value('withheld', 'early.re_withheld')];
}

/* where the picture's window stands so floor `f` is on it: past the picture's last floor its last ten repeat, as in the Tower window */
function viewAt(f) {
  const drawn = f > A.tower.n ? A.tower.n - 9 + (f - 1) % 10 : f, y = (A.tower.top + (A.tower.n - drawn) * A.PPF) * A.SCALE;
  return -Math.max(0, Math.min(A.tower.h * A.SCALE - VIEW.h, y - VIEW.stand));
}

function patchClimb(top, ctx, climb) {
  const tw = towerOf(climb.by || ctx.character), { run } = climb, said = (id) => climb.rows.find((r) => r.id === id), at = (n) => (n > 0 ? t('tower.start_floor', { floor: whole(n) }) : t('ascent.none_yet'));
  const place = said('rank'), rank = place ? place.v : tw ? rankWords(tw.field) : '';
  text(top.querySelector('.rn-kick'), t(run.best ? 'tower.end_new_best' : 'early.re_highest')); text(top.querySelector('h3'), run.top === null ? t('ascent.none_yet') : at(run.top));
  style(top.querySelector('.re-view'), 'background-position-y', viewAt(run.top === null ? run.start : run.top) + 'px');
  factRows(top.querySelector('.rn-rows'), ctx.doc, [run.best ? [t('early.re_before'), at(run.before)] : [t('ascent.best'), at(tw ? tw.bestFloor : run.top)], rank ? [t('tower.rank'), rank] : null]);
}

/* the skill it raised: its two levels, then how far the hero is into the next one now, which only the newest card can say */
function patchTrain(top, ctx, cur, newest) {
  const { skill, from, to } = cur.train, now = newest ? (skillLevelsOf(ctx.character) || {})[skill] : null, pct = now && now.need > 0 ? now.into * PCT / now.need : null, bar = top.querySelector('.re-bar');
  text(top.querySelector('.rn-kick'), skillWord(skill)); attr(top.querySelector('.re-view'), 'data-skill', skill);
  text(top.querySelector('h3'), to === null ? (now ? t('yard.level', { level: now.level }) : '') : from !== null && to > from ? t('summary.rr_from_to', { from: t('yard.level', { level: from }), to }) : t('yard.level', { level: to }));
  prop(bar, 'hidden', pct === null);
  if (pct !== null) { style(bar.querySelector('.ik-bar').firstElementChild, 'width', pct.toFixed(2) + '%'); text(bar.lastElementChild, t('summary.rp_to_next', { level: now.level + 1, pct: Math.floor(pct) })); }
}

/**
 * Paint what the card is besides a hunt. `end` endOf's (null: a hunt, and nothing of this stands), `cur` its card, `open` false while a Rare holds the
 * stage's upper half, `newest` whether it is the last one.
 */
export function patchEnd(root, stage, ctx, { end, cur, open, newest }) {
  const kind = end ? end.kind : '', climb = end && end.climb, train = kind === 'train';
  attr(root, 'data-end', kind || null); cls(stage, 'is-train', train && open);
  if (!end && !stage.querySelector('.re-top')) return;
  dressEnd(root, stage, ctx.doc);
  const top = stage.querySelector('.re-top'), shown = open && (train || !!(climb && climb.run)), list = root.querySelector('.re-rows'), keys = root.querySelector('.re-keys');
  prop(top, 'hidden', !shown); attr(top, 'data-kind', kind || null);
  if (shown && train) patchTrain(top, ctx, cur, newest);
  else if (shown) patchClimb(top, ctx, climb);
  const top1 = climb && climb.run && !shown ? climb.run.top : null;
  const facts = climb ? [top1 !== null ? [t('early.re_highest'), t('tower.start_floor', { floor: whole(top1) })] : null, ...climbRows(climb, (id) => climb.rows.find((r) => r.id === id))] : train ? trainRows(cur, shown) : [];
  prop(list, 'hidden', !facts.some(Boolean));
  text(list.querySelector('h4 span'), train ? t('yard.sec_session') : t('tower.climb_head'));
  factRows(list.querySelector('.rp-rows'), ctx.doc, facts);
  prop(keys, 'hidden', !climb || !climb.keys.length);
  rows(keys.querySelector('ul'), climb ? climb.keys : [], { key: (k) => k.key, build: (k) => element(ctx.doc, '<li><span class="ik-sock">' + itemIconHtml(ctx.glyphs, k.item) + '<span class="ik-q"></span></span><b></b><small></small></li>'),
    patch: (li, k) => {
      text(li.querySelector('.ik-q'), k.count > 1 ? whole(k.count) : ''); text(li.querySelector('b'), k.name);
      text(li.querySelector('small'), k.from === k.landing ? t('tower.start_floor', { floor: whole(k.landing) }) : t('tower.end_key_floors', { from: whole(k.from), to: whole(k.landing) }));
    } });
  if (climb) text(root.querySelector('[data-hs-act="tower"]'), t('ascent.view_chest'));
}

/* what a Rare on the stage covers, the Levels it went from and to, stands in the rows then */
function trainRows(cur, shown) {
  const { skill, from, to } = cur.train, at = trainingOf(cur.hunt);
  return [[t('yard.skill'), skillWord(skill)], !shown && to > from ? [t('summary.rr_level'), t('summary.rr_from_to', { from, to })] : null, from !== null && to !== null ? [t('early.re_levels'), whole(to - from)] : null, at ? [t('yard.sec_place'), t(at.place === 'yard' ? 'yard.yard' : 'yard.home')] : null];
}
