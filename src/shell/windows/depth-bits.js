// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/depth-bits.js — WHAT HUNTING DEPTH'S TWO PLACES SHARE (?ui=iron): the Hunts window's section (./hunts-depth.js) and the
// Depth Guide (./depth-guide.js).
//
//   depthFacts(cs, hunt, v)   where this hero stands on a ground: { of (the Depths its Depth Limit lets it reach), levels, factors, live, last, whole, deep, start, xpH, profitH, mode }, each the server's
//   returnWords(f)            "Your last hunt ended at Depth 9...", or where the full party last hunted together, when that is where it starts from
//   ROWS, times(x)            the six things a Depth changes, and "1.42×"
//   mountBar(host, o)         the bar, a segment a Depth: hover reads a Depth, a press, the arrow keys, Home and End pick one
//   tipCard(...), hover(...)  the game's own tooltip (./item-tip.js) with label and value rows
//
// Display only: a Depth here is read, never chosen. No press of this module's sends anything.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { attr, markup } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { DEPTHS, SAFE_DEPTH } from '../../data/danger.js';
import { dangerOf, depthOf, depthsOn, limitOn, nextOpen, onScale, riskOn } from '../../session/danger-sections.js';
import { estimateOf } from '../../session/gold-estimate-sections.js';
import { factorsOf, startOf } from '../depth-math.js';
import { stepped } from '../window-focus.js';
import { creatureArt } from '../../render/creature-sprite.js';
import { residentsOf } from '../hunt-ground-facts.js';
import { showHtml, hideTip } from './item-tip.js';
import { WHOLE, drawBar, markEvery, segAt, spriteOf } from './depth-scene.js';
import '../../data/text/late/depth.js';

/** [the row's words, the column's, factorsOf's key]. */
export const ROWS = Object.freeze([['depth.enemy_health', 'health'], ['depth.enemy_damage', 'damage'], ['depth.xp_kill', 'xp'], ['depth.gold_kill', 'gold'], ['depth.loot_chance', 'loot'], ['depth.rare', 'rare']]);
/** Is it a row of the enemies', red where it grows? */
export const isFoe = (k) => k === 'health' || k === 'damage';
export const times = (x) => t('depth.times', { n: dec(x.toFixed(2)) });
/** "5 of 20"; `of`: the Depths its limit lets it reach, 20 unless the caller knows better. */
export const ofDepths = (n, of = DEPTHS) => t('depth.of', { n, of: Math.max(n, of) });

/** The one rule's two halves: to the last safe Depth a fight breaks off as Steady does, past it as Bold does (src/core/hunt/danger.js stanceAt). */
export const HALVES = Object.freeze([['steady', 'depth.to_safe', 'depth.about_safe'], ['bold', 'depth.past_safe', 'depth.about_past']]);
/** The Depths a landing table reads, to the deepest `of`; a death lands nowhere from a Depth nobody dies at. */
export const landingRows = (of) => (of > SAFE_DEPTH ? [10, 20, SAFE_DEPTH, of] : [5, 10, 15, of]);

/** The party's hunts where it hunts as one and has a record, else the other kind's: { mode, best } (huntBestsOf's grounds row). Pure. */
export function modeBest(row, party) {
  const first = party ? 'party' : 'solo', other = party ? 'solo' : 'party';
  return row && row[first] ? { mode: first, best: row[first] } : row && row[other] ? { mode: other, best: row[other] } : { mode: first, best: null };
}

/** The Depths a page draws under `limit`, for a party that has been to Depth `been`: every one to a limit of up to WIDE (review 2026-12-31: under a limit of 60 the bar, the multipliers and
    the guide all ended at 50); under a deeper limit, to the next ten well past the
    party, so a limit of 500 never squashes its own Depths into a corner of the bar. Pure. */
const FULL = 50, AHEAD = 15, WIDE = 100;
export const drawnTo = (limit, been) => (limit <= WIDE ? limit : Math.max(FULL, Math.ceil((been + AHEAD) / 10) * 10));

/* the pay of the Depths the page draws */
const within = (all, of) => (all ? Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.slice(0, of)])) : all);

/**
 * `v`: { level, party (partyMembershipOf), bests (huntBestsOf) }. Null off the scale or before the hero's Level has come. `last` is the Depth the last hunt
 * there held (`live`: the open hunt's, now), null for a ground never hunted; `start` the server's opening Depth for this company, else the same rule read here.
 * `limit`: its Depth Limit there; `of`: the Depths the page draws (drawnTo).
 * `whole`: a hero left that hunt early, so `last` is where the full party last stood together, which is what the server starts it from.
 */
export function depthFacts(cs, hunt, v) {
  if (!onScale(hunt) || !Number.isInteger(v.level)) return null;
  const seats = v.party ? v.party.seats.map((s) => (s.seat === v.party.me ? v.level : s.level)) : [v.level], levels = seats.filter(Number.isInteger);
  const d = dangerOf(cs), live = !!d && !!d.playing && d.playing.hunt === hunt, held = d ? (live ? d.playing.step : d.held[hunt]) : undefined;
  const depth = (step) => { const at = depthOf(hunt, step); return at ? at.depth : null; };
  const limit = live ? depthsOn(d.playing.risk, d.playing.limit) : depthsOn(riskOn(cs, hunt), limitOn(cs, hunt));
  const { mode, best } = modeBest(v.bests && v.bests.grounds[hunt], levels.length > 1), est = estimateOf(cs, hunt);
  const next = live ? null : nextOpen(d, hunt), whole = !!next && next.held !== null, last = depth(whole ? next.held : held), reached = best ? depth(best.deep) : null;
  const deep = reached === null || last === null ? reached : Math.max(reached, last);   // a running hunt is in no record yet (review 2026-12-30: Depth 35 under "Deepest Reached 25")
  const start = last === null ? 1 : Math.min(limit, (next && depth(next.open)) || (est && depth(est.open)) || startOf(hunt, held, limit)), of = drawnTo(limit, Math.max(start, last || 0, deep || 0));
  return { of, limit, levels, factors: within(factorsOf(hunt, levels), of), live, last, whole, deep, mode,
    start, xpH: best && best.xpH > 0 ? best.xpH : null, profitH: best && best.balanceH > 0 ? best.balanceH : null };
}

export const returnWords = (f) => t(f.whole ? 'depth.returns_whole' : 'depth.returns', { last: f.last, start: f.start });

/* ── THE GROUND'S CREATURE, for the picture: its commonest that is no boss ── */
const VERSION = new URL(import.meta.url).searchParams.get('v') || '', ART = new Map();
export function featuredSprite(doc, hunt, then) {
  const who = residentsOf(hunt).find((m) => !m.boss);
  if (!who) return null;
  if (!ART.has(who.id)) { ART.set(who.id, null); creatureArt(doc, VERSION, [who.id]).then((a) => { ART.set(who.id, spriteOf(doc, a, who.id)); then(); }, () => ART.delete(who.id)); }
  return ART.get(who.id) || null;
}

/* ── TOOLTIPS ── */
export const tipRow = (label, value) => '<p class="hw-tip-line is-row"><small>' + esc(label) + '</small>' + esc(value) + '</p>';
export const tipLine = (words) => '<p class="hw-tip-line">' + esc(words) + '</p>';
export const tipCard = (name, sub, body) => '<b class="hw-tip-name">' + esc(name) + '</b>' + (sub ? '<span class="hw-tip-kind">' + esc(sub) + '</span>' : '') + body;
export const depthTip = (f, d, more = '') => tipCard(t('depth.at_of', { n: d, of: f.limit }), t('depth.tip_sub'), ROWS.map(([label, k]) => tipRow(t(label), times(f.factors[k][d - 1]))).join('') + more);
export const previewWords = (f) => t(f.levels.length > 1 ? 'depth.tip_preview' : 'depth.tip_preview_one');

/** Say `html()` beside `el` while the pointer is on it, or the focus the player stepped there (never a window's own: H lit the picked ground, and its
    card lay over two heroes, hunting review H74). A pointer that rests where the window opens says nothing until it moves: the browser names what came under
    it as entered, but sends no mousemove. Bound once an element, which may still be in the template it was built in: its page is read when it is asked. */
export function hover(el, html) {
  const on = () => { const h = html(); if (h) showHtml(el.ownerDocument, el, h, () => h); }, off = () => { el.removeEventListener('mousemove', on); hideTip(el.ownerDocument); };
  el.addEventListener('mouseenter', () => el.addEventListener('mousemove', on, { once: true })); el.addEventListener('mouseleave', off);
  el.addEventListener('focus', () => { if (stepped(el.ownerDocument)) on(); }); el.addEventListener('blur', off);
}

/* ── THE BAR ── */
export const barHtml = (cls = '') => '<div class="dp-bar ' + cls + '" role="slider" tabindex="0" aria-valuemin="1" aria-label="' + esc(t('depth.bar_aria')) + '"><canvas aria-hidden="true"></canvas></div>';
export const endsHtml = () => '<div class="dp-ends" aria-hidden="true"></div>';
/** The numbers under a bar of `of` Depths: every fifth (on a long one every twentieth, fiftieth or hundredth) and its last. */
export const marksOf = (of) => (of > WHOLE ? [1, ...Array.from({ length: Math.floor(of / markEvery(of)) }, (_, i) => (i + 1) * markEvery(of)), of] : [1, 5, 10, 15, DEPTHS, 25, 30, of]).filter((d, i, l) => d <= of && l.indexOf(d) === i && (d === of || d === 1 || of - d > of / 20));

const STEP_KEYS = Object.freeze({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 });
/** `o`: { w (art px), of (its Depths), start, deep, last, sel, at (the Depth read now), paper, pick(d), over(d or 0), tip(d) }. Patched by calling it again. With no `pick` it is a picture: the
    pointer reads a Depth, and nothing on it is pressed or stepped to. */
export function mountBar(host, o) {
  const cv = host.querySelector('canvas'), was = host.dpBar;
  const st = host.dpBar = { o, hover: was ? was.hover : 0, draw() { drawBar(cv, st.o.w, { ...st.o, hover: st.hover }); } };
  st.draw();
  attr(host, 'role', o.pick ? 'slider' : 'img');
  attr(host, 'tabindex', o.pick ? '0' : null);
  attr(host, 'aria-valuemax', o.of);
  attr(host, 'aria-valuenow', o.at);
  attr(host, 'aria-valuetext', t('depth.at_of', { n: o.at, of: o.of }));
  const ends = host.nextElementSibling;
  if (ends && ends.classList.contains('dp-ends')) markup(ends, marksOf(o.of).map((d) => '<span style="left:' + (d - 0.5) * cv.width * 2 / o.of + 'px">' + d + '</span>').join(''));
  if (was) return;
  const read = (d) => {
    const at = host.dpBar;
    if (at.hover === d) return;
    at.hover = d; at.draw();
    if (at.o.over) at.o.over(d);
    if (!d) { hideTip(host.ownerDocument); return; }
    const h = at.o.tip(d);
    showHtml(host.ownerDocument, host, h, () => h);
  };
  const under = (e) => segAt(cv, e.clientX - cv.getBoundingClientRect().left, host.dpBar.o.of);
  cv.addEventListener('pointermove', (e) => read(under(e)));
  cv.addEventListener('pointerleave', () => read(0));
  cv.addEventListener('click', (e) => { if (host.dpBar.o.pick) host.dpBar.o.pick(under(e)); });
  host.addEventListener('keydown', (e) => {
    const at = host.dpBar.o.at, to = e.key === 'Home' ? 1 : e.key === 'End' ? host.dpBar.o.of : STEP_KEYS[e.key] ? Math.max(1, Math.min(host.dpBar.o.of, at + STEP_KEYS[e.key])) : null;
    if (to === null || !host.dpBar.o.pick) return;
    e.preventDefault(); e.stopPropagation();
    if (to !== at) host.dpBar.o.pick(to);
  });
}
