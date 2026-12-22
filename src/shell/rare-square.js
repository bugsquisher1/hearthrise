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

/* the wax is drawn by the report's own art, fetched when the first square stands (the town's boot path, SITE-10) */
const ART = bodyLoader(new URL('./windows/report-parchment.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

export function rareSquareHtml() {
  return '<button type="button" class="m-socket rr-square" data-hs-act="rare-square" hidden><canvas class="rr-seal" width="22" height="22"></canvas><span class="n"></span></button>';
}

/** Paint the square; answers how many wait. */
export function patchRareSquare(el, ctx, on = false) {
  const list = unopenedOf(ctx.character), n = list.length;
  prop(el, 'hidden', !n);
  if (!n) return 0;
  /* the seal is the next one to open: the oldest */
  const rarity = list[0].rarity, canvas = el.querySelector('canvas');
  if (!ART.body) ART.load(() => { if (ART.body) patchRareSquare(el, ctx, on); });
  else if (canvas.getAttribute('data-r') !== rarity && ART.body.drawSeal(canvas, rarity)) attr(canvas, 'data-r', rarity);
  text(el.querySelector('.n'), n > 1 ? whole(n) : '');
  const words = t('summary.rr_square', { count: n, n: whole(n) });
  attr(el, 'title', words + '\n' + t('summary.rr_rule'));
  attr(el, 'aria-label', words);
  attr(el, 'aria-pressed', on ? 'true' : 'false');
  cls(el, 'is-sel', on);
  return n;
}

/* what the report shows first when a square opened it: an account's wish, taken once (report-stage.js) */
const WISH = new WeakSet();
export function pressRareSquare(ctx) {
  if (ctx.account) WISH.add(ctx.account);
  ctx.show('hunt-summary');
}
export const takeSquareWish = (account) => !!account && WISH.delete(account);
