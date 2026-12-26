// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/gear-marks.js — THE MARKS ON A SQUARE OF GEAR (?ui=iron), the same in every window (Tyler 2026-12-25).
//
//   bottom left    the Item Level: gold on a Fine piece, red while the hero (in Storage, every hero) is short of its Required Level
//   top left       its cut: Reinforced, Fitted, True or Heavy. The icon carries that mark in the corner a stack's count covers, so the square
//                  draws the plain icon and says the cut here. A Rare's gem stands there, and a Rare has no cut
//   top right      a green arrow: an upgrade for the hero whose bag it is; a face: the hero it is an upgrade for
//   dimmed         spare: what Sell Spare Gear would sell
// What a piece is to whom is ../gear-use.js. The look is styles/iron.css (.gm-marks).
//   marksHtml(ctx, cs, x, use)   the marks as a string, for a grid written whole (All Heroes)     x: { id, piece?, eq? }
//   markSquare(el, ctx, cs, x, use)   the marks on a square that stands: Inventory, Storage, the Shop, the Hunt Report (`use`: what its own press does)
//   patchView(press, ctx)        the View Upgrades press of a window: it opens All Heroes on its Gear tab
//   paintFaces(root, ctx)        draws the faces the strings left          keyHtml(ctx)   what each mark means
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gear.js';
import { ITEMS } from '../../data/items.js';
import { CUT_OF } from '../../data/gear-cuts.js';
import { asks as fits, COMPUTER_QUERY } from '../../render/ui-skin.js';
import { cls, attr, markup, prop, text } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { rowNeed } from '../gear-gate.js';
import { askUpgrades, gearLevel, gearRead, isGear, upgradesWaiting, useOfSquare } from '../gear-use.js';
import { paintHead } from '../hero-face.js';
import { nameOf } from '../../session/item-sections.js';

/** All Heroes is a mouse's screen: is there the room for its columns (all-heroes.css)? */
export const heroesFit = (view) => !!view && view.innerWidth >= 1240 && fits(view, COMPUTER_QUERY);
const PRESSED = new WeakMap();   // each View Upgrades press and the window it stands in, as last painted
/** View Upgrades on a window: hidden with nothing waiting, or where All Heroes does not open. */
export function patchView(press, ctx, on = true) {
  if (!PRESSED.has(press)) press.addEventListener('click', () => { askUpgrades(); PRESSED.get(press).show('all-heroes'); });
  PRESSED.set(press, ctx);
  const n = on && heroesFit(ctx.doc.defaultView) ? upgradesWaiting(ctx) : 0;
  prop(press, 'hidden', !n);
  text(press, t('gear.view'));
}

const HEAD = 16;   // a face's square, in art px
const cutOf = (x) => (x.piece || !Object.prototype.hasOwnProperty.call(CUT_OF, x.id) ? null : CUT_OF[x.id]);
/** The item whose icon the square draws: a cut's plain base, since the cut is said beside it. */
export const iconOf = (x) => { const c = cutOf(x); return c ? c.base : x.piece || x.id; };

const levelMark = (il, tone) => '<b class="gm-il' + tone + '">' + il + '</b>';
const cutMark = (cut) => (cut === 'fine' ? '' : '<i class="gm-cut is-' + cut + '"></i>');
const faceMark = (cs) => '<img class="gm-who" alt="" draggable="false" data-who="' + esc(String(cs.slot)) + '">';

/** The marks of one square; `u` its use when the caller has read it (gear-use.js useOfSquare). '' for what is no gear. */
export function marksHtml(ctx, cs, x, u) {
  if (!x.piece && !isGear(x.id)) return '';
  const read = gearRead(ctx), use = u || useOfSquare(read, cs, x), cut = cutOf(x), short = !x.eq && (cs ? !!rowNeed(cs, x.id) : read.all && read.heroes.length > 0 && read.heroes.every((h) => rowNeed(h, x.id)));
  return '<span class="gm-marks" aria-hidden="true">' + levelMark(gearLevel(x.id, x.piece || null), short ? ' is-short' : cut && cut.cut === 'fine' ? ' is-fine' : '') + (cut ? cutMark(cut.cut) : '')
    + (use.use === 'up' ? '<i class="gm-up"></i>' : use.use === 'who' ? faceMark(use.hero) : '') + '</span>';
}

/** The marks on a square already in the page; a square that holds no gear loses them. */
export function markSquare(el, ctx, cs, x, u = null) {
  const read = gearRead(ctx), use = u || useOfSquare(read, cs, x), html = marksHtml(ctx, cs, x, use);
  let at = el.querySelector(':scope > .gm-at');
  if (!at) { if (!html) return use; at = el.ownerDocument.createElement('span'); at.className = 'gm-at'; el.append(at); }
  markup(at, html);
  cls(el, 'has-gm', !!html);
  cls(el, 'is-spare', use.use === 'spare');
  const img = el.querySelector('img.hh-icon'), icon = iconOf(x);
  if (img && typeof icon === 'string' && icon !== x.id && ITEMS[icon]) attr(img, 'src', img.getAttribute('src').replace('/' + x.id + '.png', '/' + icon + '.png'));
  paintFaces(at, ctx);
  return use;
}

/* ONE PICTURE A HERO, shared by every square that shows its face (../hero-face.js draws it): a drawing read the hero's colors again on each of some
   thirty squares, two thirds of the window's paint. Pictures, not canvases: a canvas under a stack's count is the fault paintHead tells of */
const FACES = new WeakMap(), fresh = new Set();
const showing = (doc, cs) => doc.querySelectorAll('img.gm-who[data-who="' + cs.slot + '"]');
function faceOf(doc, cs) {
  let face = FACES.get(cs);
  if (!face) {
    face = doc.createElement('img');
    face.addEventListener('load', () => { for (const el of showing(doc, cs)) attr(el, 'src', face.getAttribute('src')); });
    FACES.set(cs, face);
  }
  if (!fresh.size) queueMicrotask(() => fresh.clear());
  if (!fresh.has(cs)) { fresh.add(cs); paintHead(doc, face, cs, HEAD); }
  return face.getAttribute('src');
}
/** Put each hero's face on the squares under `root` that ask for one; one still being drawn comes when it lands. */
export function paintFaces(root, ctx) {
  const asks = root.querySelectorAll('img.gm-who'), heroes = asks.length ? gearRead(ctx).heroes : [];
  for (const el of asks) { const cs = heroes.find((h) => String(h.slot) === el.getAttribute('data-who')), src = cs && faceOf(ctx.doc, cs); if (src) attr(el, 'src', src); }
}

/** What a mark says in words, for the square's own name: ", Upgrade for Mirela". */
export const useWords = (use) => (use && use.hero ? ', ' + t('gear.upgrade_for', { hero: nameOf(use.hero) || '' }) : use && use.use === 'spare' ? ', ' + t('gear.spare') : '');

const KEY = 'steel_boots';
/** The key: each mark on a square beside what it means. `icon(id)` draws an item. */
export function keyHtml(ctx, icon) {
  const read = gearRead(ctx), other = read.heroes.find((h) => h !== ctx.character) || null;
  const row = (marks, words, extra = '') => '<li><span class="ik-sock has-gm' + extra + '">' + icon(KEY) + '<span class="gm-marks">' + marks + '</span></span><span>' + esc(words) + '</span></li>';
  const cut = (kind, words) => '<li class="is-cut">' + cutMark(kind) + '<span>' + esc(words) + '</span></li>';
  return '<ul class="gm-key">' + row(levelMark(40, ''), t('gear.key_level')) + row(levelMark(43, ' is-fine'), t('gear.key_fine')) + row(levelMark(60, ' is-short'), t('gear.key_short'))
    + row('<i class="gm-up"></i>', t('gear.key_up')) + (other ? row(faceMark(other), t('gear.key_who')) : '')
    + cut('reinforced', t('gear.key_reinforced')) + cut('fitted', t('gear.key_fitted')) + cut('heavy', t('gear.key_heavy')) + cut('true', t('gear.key_true')) + '</ul>';
}
