// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunts-depth.js — HUNTING DEPTH ON THE PICKED GROUND'S PAGE (?ui=iron; the owner-approved Hunts layout, 2026-12-22).
//
//   the hunt under way, while another ground is read: a press picks its page
//   the ground cut open at Depths 1, 10 and 20; Last Hunt, Personal Best and Starting Depth; the bar, a segment a Depth; what the Depth being read pays
//   HUNTING PERFORMANCE: the hero's best XP and Profit an hour there, once a hunt of ten minutes stands: recorded, never an estimate
//   the Depth Guide's press, and the guide itself over the ground list and the map (./depth-guide.js, fetched the first time it opens)
//   the fixed Depth Limit's tooltips, and the Loot tab, which reads the same previewed Depth (./hunt-loot.js)
//
// patchDepth(root, ctx, sc, v)   after every patch of the page. sc.guide, sc.gtab, sc.cmp, sc.stat: the guide's own place; sc.seen: the Depth being read
// actDepth(sc, action, el, repage)  the section's and the guide's presses. None of them sends anything.
// ════════════════════════════════════════════════════════════════════════
import { dangerSays, dangerTip, earlyOf } from './danger-words.js';
import '../../data/text/late/depth.js';
import { text, attr, cls, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gold, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { phoneLook } from '../../render/phone-look.js';
import { asks } from '../../render/ui-skin.js';
import { IK } from '../../render/iron-kit.js';
import { LANG } from '../../data/lang.js';
import { SAFE_DEPTH } from '../../data/danger.js';
import { riskOn, dangerOf, depthNow } from '../../session/danger-sections.js';
import { analyzerOf, sessionClockMs, serverNowOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { staminaWords } from './hunt-strip.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { readingAt } from '../depth-math.js';
import { dropAsk } from '../armed-ask.js';
import { ROWS, times, ofDepths, depthFacts, featuredSprite, tipCard, tipLine, depthTip, previewWords, returnWords, hover, barHtml, endsHtml, mountBar, modeBest } from './depth-bits.js';
import { drawScene, drawMark, sceneFit } from './depth-scene.js';
import { limitTip, pageOn } from './hunt-facts.js';
import { patchLoot } from './hunt-loot.js';
import { patchCompare } from './hunt-compare.js';

export { modeBest };

const stamp = new URL(import.meta.url).search;
const GUIDE = bodyLoader(new URL('./depth-guide.js', import.meta.url).href + stamp, 'controls.loading',
  lazySheet(new URL('../../styles/depth-guide.css', import.meta.url).href + stamp, 'depth-guide'));

/* the three readings, each with its mark on the bar */
const READINGS = Object.freeze(['last', 'deep', 'start']);

export function depthSectionHtml() {
  return '<section class="hd-depth" hidden><div class="hd-head">' + IK.sec(t('depth.head'), { attrs: { role: 'heading', 'aria-level': 4 } })
    + IK.btn(t('depth.guide'), { act: 'depth-guide', cls: 'hd-guide', attrs: { 'aria-pressed': 'false' } }) + '</div>'
    + '<p class="hd-intro"></p><canvas class="hd-scene" role="img"></canvas>'
    + '<div class="hd-trip">' + READINGS.map((k) => '<div data-read="' + k + '"><span><canvas aria-hidden="true"></canvas><i></i></span><b></b></div>').join('') + '</div>'
    + barHtml() + endsHtml() + '<p class="hd-note"></p><p class="hd-danger" tabindex="0" hidden><span>' + esc(t('depth.danger')) + '</span><b></b></p>'
    + '<div class="hd-read"><span><i></i><b></b></span>' + ROWS.map(([word, k]) => '<span data-k="' + k + '"><i>' + esc(t(word)) + '</i><b></b></span>').join('') + '</div></section>';
}

export const nowBarHtml = () => '<button type="button" class="hd-now" data-hs-act="pick" hidden><span>' + esc(t('hunts.current')) + '</span><b></b><span></span></button>';

const best = (k, small) => '<div data-k="' + k + '"><span>' + esc(t('depth.best_' + k)) + '</span><b></b><small>' + esc(t(small)) + '</small></div>';
export const perfHtml = () => '<section class="hd-perf">' + IK.sec(t('depth.perf'), { attrs: { role: 'heading', 'aria-level': 4 } })
  + '<div class="hd-perf-best">' + best('xp', 'depth.recorded') + best('profit', 'depth.after_supplies') + '</div>'
  + '<p class="hd-perf-none"><b>' + esc(t('depth.no_record')) + '</b><small>' + esc(t('depth.no_record_why')) + '</small></p></section>';

/* the hunt this hero is on, while the page shows another ground: where it stands now, by the server's own Depth and clock */
function patchNowBar(det, cs, hunt) {
  const bar = det.querySelector('.hd-now'), d = dangerOf(cs), on = d && d.playing && d.playing.hunt !== hunt ? d.playing : null, at = depthNow(on);
  prop(bar, 'hidden', !at);
  if (!at) return;
  const ms = sessionClockMs(analyzerOf(cs), serverNowOf(cs));
  attr(bar, 'data-hunt', on.hunt);
  text(bar.children[1], huntName(on.hunt));
  text(bar.children[2], [t('depth.at_of', { n: at.depth, of: at.of }), ms === null ? '' : staminaWords(ms)].filter(Boolean).join(' · '));
}

function patchPerf(det, row, party) {
  const { best: b } = modeBest(row, party), box = det.querySelector('.hd-perf'), any = !!b && (b.xpH > 0 || b.balanceH > 0);
  prop(box.querySelector('.hd-perf-best'), 'hidden', !any);
  prop(box.querySelector('.hd-perf-none'), 'hidden', any);
  if (!any) return;
  text(box.querySelector('[data-k="xp"] b'), b.xpH > 0 ? whole(b.xpH) : '–');
  text(box.querySelector('[data-k="profit"] b'), b.balanceH > 0 ? gold(b.balanceH) : '–');
}

const FRESH = new WeakSet();   // a window's root already met: a new opening starts on the map, at the party's own Depth
const HELD = new WeakMap();    // the section -> { f, sc, ctx } its listeners read

/** `v`: { r (huntRows row), level, party, bests }. */
export function patchDepth(root, ctx, sc, v) {
  const cs = ctx.character, hunt = v.r.hunt, det = root.querySelector('.hw-hunt-detail'), box = det.querySelector('.hd-depth');
  const f = depthFacts(cs, hunt, v), risk = riskOn(cs, hunt);
  if (!FRESH.has(root)) { FRESH.add(root); sc.guide = false; sc.records = null; sc.seen = null; }
  if (sc.seen && sc.seen.hunt !== hunt) sc.seen = null;
  patchNowBar(det, cs, hunt);
  patchPerf(det, v.bests && v.bests.grounds[hunt], !!v.party && v.party.seats.length > 1);
  prop(box, 'hidden', !f);
  wirePlates(det); limitPlace(det);
  if (f) { patchDanger(box, risk === 'bold' || earlyOf(hunt) ? hunt : ''); patchSection(box, ctx, sc, hunt, f); }
  patchLoot(root, ctx, sc, hunt, f, () => ctx.refresh('hunts'));
  patchCompare(root, ctx, sc, v);
  attr(box.querySelector('.hd-guide'), 'aria-pressed', String(!!sc.guide && !!f));
  const open = !!f && !!sc.guide;
  cls(root, 'is-guide', open && !!GUIDE.body);
  if (open && !GUIDE.body) { GUIDE.load(() => ctx.refresh('hunts')); return; }
  if (GUIDE.body) GUIDE.body.patchGuide(root, ctx, sc, open ? { ...v, f, risk } : null);
}

/* how tall the ground's picture may stand, by the screen's height, and the page width from which its art px may take three */
const BIG_PAGE = 640;
const sceneRoom = (high) => (high < 900 ? 112 : high < 1000 ? 140 : high < 1200 ? 208 : 340);

/* past the last safe Depth the ground's own danger (./danger-words.js) takes the line of where the next hunt starts, which stands over the bar as Starting Depth (HU-13: a line
   more put the record out of view) */
const DANGERS = new WeakMap();   // the row -> its ground, for the tooltip
function patchDanger(box, hunt) {
  const row = box.querySelector('.hd-danger'), says = dangerSays(hunt);
  if (!DANGERS.has(row)) hover(row, () => dangerTip(DANGERS.get(row)));
  DANGERS.set(row, hunt);
  prop(row, 'hidden', !says); text(row.lastElementChild, says);
  prop(box.querySelector('.hd-note'), 'hidden', !!says);
}

function patchSection(box, ctx, sc, hunt, f) {
  const first = !HELD.has(box);
  HELD.set(box, { f, sc, ctx });
  /* on a return the readings say the sentence over the picture in numbers: where the page is too short for both, it is their tooltip (hunts-iron.css) */
  if (first) hover(box.querySelector('.hd-trip'), () => { const g = HELD.get(box).f; return g.last === null || g.live ? '' : tipCard(t('depth.head'), '', tipLine(returnWords(g))); });
  if (first) hover(box.querySelector('.hd-read'), () => { const h = HELD.get(box); return tipCard(t('depth.tip_title'), t('depth.tip_sub'), tipLine(t('depth.tip_rows')) + tipLine(t('depth.per_hour')) + tipLine(previewWords(h.f))); });
  /* a hidden tab has no width: its picture waits for the tab */
  const wide = Math.floor(box.clientWidth / 2);
  if (wide < 80) return;
  /* in a hunt the bar stands at the party's Depth now; before one, at the Depth the next hunt starts at */
  const visited = f.last !== null, { own: at0, read } = readingAt(f, 0);
  const sprite = featuredSprite(ctx.doc, hunt, () => ctx.refresh('hunts')), fit = sceneFit(box.clientWidth, sceneRoom(ctx.doc.defaultView.innerHeight), box.clientWidth >= BIG_PAGE ? [2, 3] : [2]);
  const cv = box.querySelector('.hd-scene'), sig = [hunt, fit.size, fit.px, f.levels.join(), !!sprite].join('|');
  if (cv.getAttribute('data-sig') !== sig) {
    attr(cv, 'data-sig', sig);
    drawScene(cv, fit, { hunt, sprite, pay: [1, 10, f.of].map((d) => f.factors.loot[d - 1]), after: () => { attr(cv, 'data-sig', null); ctx.refresh('hunts'); } });
  }
  attr(cv, 'aria-label', t('depth.scene_aria', { ground: ctx.doc.defaultView ? box.closest('.hw-hunt-detail').querySelector('.hw-hd-name').textContent : '', of: f.of }));
  const cell = (k, label, n) => {
    const el = box.querySelector('[data-read="' + k + '"]'), mark = el.querySelector('canvas');
    prop(el, 'hidden', n === null);
    if (n === null) return;
    if (mark && !mark.dpDrawn) { mark.dpDrawn = true; drawMark(mark, k); }
    text(el.querySelector('i'), t(label)); text(el.querySelector('b'), ofDepths(n, f.limit));
  };
  cell('last', f.live ? 'depth.now' : 'depth.last', f.last);
  cell('deep', 'depth.deep', visited ? f.deep : null);
  cell('start', 'depth.start', f.live && visited ? null : f.start);
  cls(box.querySelector('.hd-trip'), 'is-one', !visited);
  cls(box, 'is-back', visited);
  /* a first visit reads what Depth is, a return where the last hunt ended and the next opens; in a hunt the readings say it all */
  prop(box.querySelector('.hd-intro'), 'hidden', f.live && visited);
  text(box.querySelector('.hd-intro'), visited ? returnWords(f) : t('depth.intro', { n: SAFE_DEPTH }));
  /* another Depth is read, never set: the line says where the hunt really starts */
  const aside = f.live && visited ? t('depth.stays_now', { at: ofDepths(at0, f.limit) }) : t('depth.stays_start', { at: ofDepths(at0, f.limit) });
  const say = (d) => {
    const at = d || read, line = box.querySelector('.hd-read');
    text(box.querySelector('.hd-note'), at !== at0 ? aside : f.live && visited ? '' : t('depth.starts', { n: at0 }));
    text(line.querySelector('i'), t(at === at0 ? 'depth.multipliers' : 'depth.previewing'));
    text(line.querySelector('b'), t('depth.at', { n: at }));
    for (const [, k] of ROWS) text(line.querySelector('[data-k="' + k + '"] b'), times(f.factors[k][at - 1]));
  };
  say(0);
  const bar = box.querySelector('.dp-bar'), key = [wide, f.of, f.limit, at0, f.deep, f.last, visited, LANG()].join('|');
  const o = { w: wide, of: f.of, start: at0, deep: Math.min(f.of, f.deep || 0), last: Math.min(f.of, f.last || 0), ...(f.of < f.limit ? {} : { end: (f.deep || 0) >= f.of }), sel: 0, at: read, over: say, tip: (d) => depthTip(f, d, tipLine(previewWords(f))) };   // no `pick`: the Depth a hunt starts at is the server's rule, so the bar here is read, never pressed (2026-12-24)
  if (bar.dpKey === key && bar.dpBar) { bar.dpBar.o = o; if (bar.dpBar.hover) say(bar.dpBar.hover); return; }
  bar.dpKey = key;
  mountBar(bar, o);
}

/* the guide opens comparing the Depth the next hunt starts at with the deepest reached, or Depth 1 with the deepest its limit allows on a ground never hunted */
function openGuide(sc, f) {
  sc.guide = true; sc.records = null;
  if (!f) return;
  /* where the party stands (in a hunt) or would start, against the next Depth or the deepest it has reached; a ground never hunted: both ends */
  const from = Math.min(f.live && f.last !== null ? f.last : f.start, f.of - 1);
  sc.cmp = f.last === null ? [1, f.of] : [from, Math.min(f.of, Math.max(from + 1, f.deep || 0))];
}

/** The presses: the guide, its leaves, and the way back. True when it was one. */
export function actDepth(root, ctx, sc, action, el, repage) {
  if (action === 'depth-guide' && !sc.guide) { dropAsk(sc); sc.versus = null; const h = HELD.get(root.querySelector('.hd-depth')); openGuide(sc, h && h.f); }
  else if (action === 'depth-guide' || action === 'depth-map') sc.guide = false;
  else if (action === 'depth-more') { pageOn(root.querySelector('.hw-hunt-detail')); return true; }
  else if (action === 'depth-stay') { dropAsk(sc); sc.versus = null; }
  else if (action === 'depth-loot') sc.lootTab = el.getAttribute('data-tab');
  else if (action === 'depth-tab') sc.gtab = el.getAttribute('data-tab');
  else return false;
  repage();
  return true;
}

/* A phone held upright has no room for a fixed foot that deep: the limit leads the Overview there, over what it changes, and the foot keeps its presses. Sideways it is the foot's again. */
function limitPlace(det) {
  const doc = det.ownerDocument, box = det.querySelector('.hf-risk'), top = phoneLook(doc) && asks(doc.defaultView, '(orientation: portrait)');
  const home = det.querySelector(top ? '.hw-hd-pane[data-pane="overview"]' : '.hw-hd-foot');
  if (box && home && box.parentNode !== home) home.prepend(box);
}

/* what each limit allows, pays and costs, over its press in the page's fixed foot */
const WIRED = new WeakSet();
function wirePlates(det) {
  const foot = det.querySelector('.hf-risk');
  if (WIRED.has(foot)) return;
  WIRED.add(foot);
  for (const b of foot.querySelectorAll('[data-to]')) hover(b, () => limitTip(Number(b.getAttribute('data-to')), det));
}
