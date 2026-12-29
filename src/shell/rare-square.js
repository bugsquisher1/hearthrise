// ════════════════════════════════════════════════════════════════════════
// src/shell/rare-square.js — THE SQUARES UNOPENED RARES STACK IN, ONE A RARITY WITH ITS OWN COUNT, as the Hunt Report's shelf has them (owner 2026-12-29: one
// square for all of them wore the best Seal over the count of all, so four Rares and a Signature read as five Signature Seals). At the front of the
// Inventory's bag and on the return card: the same markup, the same words.
//
//   rareSquaresHtml()             the squares, the best rarity first, each hidden until one of its own waits
//   patchRareSquares(root, ctx)   the squares in `root`: seal, count and hover from the server's section; answers how many stand
//   pressRareSquare(ctx, rarity)  open the Hunt Report on that rarity's Seal, the best that waits without one
// A Rare takes no bag slot (trait_pieces, 1071), so a square is no stack of the bag's and counts toward no cap.
// ════════════════════════════════════════════════════════════════════════
import { unopenedOf } from '../session/piece-sections.js';
import { bodyLoader } from './body-loader.js';
import { text, prop, attr } from '../render/paint.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { standingWord } from './piece-words.js';

const RARITIES = Object.freeze(['signature', 'very_rare', 'rare']);   // the best first

/* the wax is drawn by the report's own art, fetched when the first square stands (the town's boot path, SITE-10) */
const ART = bodyLoader(new URL('./windows/report-parchment.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

export const rareSquaresHtml = () => RARITIES.map((r) => '<button type="button" class="m-socket rr-square" data-hs-act="rare-square" data-r="' + r
  + '" hidden><canvas class="rr-seal" width="22" height="22"></canvas><span class="n"></span></button>').join('');

/** What waits in `list`, a rarity each, the best first: [{ r, n }]. Pure. */
export const sealsBy = (list) => RARITIES.map((r) => ({ r, n: list.filter((p) => p.rarity === r).length })).filter((s) => s.n);
/** ...by name: ["Very Rare Seal", "Rare Seal ×2"]. */
export const sealWords = (list) => sealsBy(list).map((s) => t('summary.rp_seal', { count: s.n, n: whole(s.n), rarity: standingWord({ rarity: s.r }) }));

export function patchRareSquares(root, ctx) {
  const list = unopenedOf(ctx.character), held = new Map(sealsBy(list).map((s) => [s.r, s.n]));
  if (list.length && !ART.body) ART.load(() => { if (ART.body) patchRareSquares(root, ctx); });
  for (const el of root.querySelectorAll('.rr-square')) {
    const r = el.getAttribute('data-r'), n = held.get(r) || 0, canvas = el.querySelector('canvas');
    prop(el, 'hidden', !n);
    if (!n) continue;
    if (ART.body && canvas.getAttribute('data-r') !== r && ART.body.drawSeal(canvas, r)) attr(canvas, 'data-r', r);
    text(el.querySelector('.n'), n > 1 ? whole(n) : '');
    const words = sealWords(list.filter((p) => p.rarity === r))[0];
    attr(el, 'title', words + '\n' + t('summary.rr_rule'));
    attr(el, 'aria-label', words);
  }
  return held.size;
}

/* what the report shows first when a square or a find's alert opened it: an account's wish, taken once (report-stage.js): the rarity whose
   Seal it asks for, '' for the best that waits, null for no wish */
const WISH = new WeakMap();
export function rareSquareWish(account, rarity = '') { if (account) WISH.set(account, rarity); }
export function pressRareSquare(ctx, rarity = '') {
  rareSquareWish(ctx.account, rarity || '');
  ctx.show('hunt-summary');
}
export function takeSquareWish(account) {
  const wish = account && WISH.has(account) ? WISH.get(account) : null;
  if (wish !== null) WISH.delete(account);
  return wish;
}
