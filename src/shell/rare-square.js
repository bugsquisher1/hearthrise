// ════════════════════════════════════════════════════════════════════════
// src/shell/rare-square.js — THE ONE SQUARE UNOPENED RARES STACK IN, WITH THEIR COUNT (?ui=iron; owner 2026-12-22: "they stack up in a
// single square"). The Hunt Report draws it over the hero row and the Inventory at the front of the bag: the same markup, the same words.
//
//   rareSquareHtml()              the square, hidden until something waits
//   patchRareSquare(el, ctx, on)  `el`: the square itself. Its seal, count and hover from the server's section; `on` marks it picked
//   pressRareSquare(ctx)          open the Hunt Report on the seal (the report's own square picks it there)
// A Rare takes no bag slot (trait_pieces, 1071), so the square is no stack of the bag's and counts toward no cap.
// ════════════════════════════════════════════════════════════════════════
import { unopenedOf } from '../session/piece-sections.js';
import { bodyLoader } from './body-loader.js';
import { text, prop, attr, cls } from '../render/paint.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { standingWord } from './piece-words.js';

const RARITIES = Object.freeze(['signature', 'very_rare', 'rare']);   // the best first

/* the wax is drawn by the report's own art, fetched when the first square stands (the town's boot path, SITE-10) */
const ART = bodyLoader(new URL('./windows/report-parchment.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

export function rareSquareHtml() {
  return '<button type="button" class="m-socket rr-square" data-hs-act="rare-square" hidden><canvas class="rr-seal" width="22" height="22"></canvas><span class="n"></span></button>';
}

/** The best rarity that waits in `list`, and the list's Seals by name, a rarity each: ["Very Rare Seal", "Rare Seal ×2"]. */
export const bestSeal = (list) => RARITIES.find((r) => list.some((p) => p.rarity === r)) || 'rare';
export const sealWords = (list) => RARITIES.map((r) => ({ r, n: list.filter((p) => p.rarity === r).length })).filter((s) => s.n)
  .map((s) => t('summary.rp_seal', { count: s.n, n: whole(s.n), rarity: standingWord({ rarity: s.r }) }));

/** Paint the square; answers how many wait. */
export function patchRareSquare(el, ctx, on = false) {
  const list = unopenedOf(ctx.character), n = list.length;
  prop(el, 'hidden', !n);
  if (!n) return 0;
  /* the seal is the best that waits, the one the report opens on */
  const rarity = bestSeal(list), canvas = el.querySelector('canvas');
  if (!ART.body) ART.load(() => { if (ART.body) patchRareSquare(el, ctx, on); });
  else if (canvas.getAttribute('data-r') !== rarity && ART.body.drawSeal(canvas, rarity)) attr(canvas, 'data-r', rarity);
  text(el.querySelector('.n'), n > 1 ? whole(n) : '');
  const words = sealWords(list).join('\n');
  attr(el, 'title', words + '\n' + t('summary.rr_rule'));
  attr(el, 'aria-label', words);
  attr(el, 'aria-pressed', on ? 'true' : 'false');
  cls(el, 'is-sel', on);
  return n;
}

/* what the report shows first when a square or a find's alert opened it: an account's wish, taken once (report-stage.js): the rarity whose
   Seal it asks for, '' for the best that waits, null for no wish */
const WISH = new WeakMap();
export function rareSquareWish(account, rarity = '') { if (account) WISH.set(account, rarity); }
export function pressRareSquare(ctx) {
  rareSquareWish(ctx.account);
  ctx.show('hunt-summary');
}
export function takeSquareWish(account) {
  const wish = account && WISH.has(account) ? WISH.get(account) : null;
  if (wish !== null) WISH.delete(account);
  return wish;
}
