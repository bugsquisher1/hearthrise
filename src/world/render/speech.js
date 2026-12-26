// ════════════════════════════════════════════════════════════════════════
// src/world/render/speech.js — WHAT A TOWNSPERSON SAYS, DRAWN OVER THEM (src/world/town-folk.js; the caller is ./canvas-backend.js).
//
// Their name, then their line on as many rows as it needs, in the World's own letters where the face has them all (Polish and Portuguese
// letters it lacks fall back to the web face, never under the 12 px floor). Stepped corners and a stepped tail in whole art px, as the art is.
//   wrapWords(text, max, measure)   the line in rows no wider than `max` (a word longer than that stands alone). Pure
//   evenWords(text, max, measure)   those rows evened out, no row more
//   drawSpeech(ctx, b, o)           paints { who, text } with its tail's tip on (b.x, b.y), kept on the canvas
// ════════════════════════════════════════════════════════════════════════

/** The widest row of a line, in art px of the type. */
const ROW_ART = 124;
/** The World's zoom buttons stand on its right edge: a bubble keeps this clear of it, CSS px. */
const RIGHT_CSS = 56;

export function wrapWords(text, max, measure) {
  const rows = [];
  for (const word of String(text).split(' ')) {
    const last = rows.length - 1;
    if (last >= 0 && measure(rows[last] + ' ' + word) <= max) rows[last] += ' ' + word;
    else rows.push(word);
  }
  return rows;
}
/** The same rows, evened out: the narrowest `max` that needs no row more, so no last word stands alone. Pure. */
export function evenWords(text, max, measure) {
  let rows = wrapWords(text, max, measure);
  for (;;) {
    const widest = Math.max(...rows.map(measure)), next = wrapWords(text, widest - 1, measure);
    if (next.length > rows.length || Math.max(...next.map(measure)) >= widest) return rows;
    rows = next;
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{who: string, text: string, x: number, y: number}} b  x, y in the canvas's px
 * @param {{wt: any, zs: number, px: number, dpr: number, width: number, tone: (name: string) => string, family: string}} o  px: the web face's size
 */
export function drawSpeech(ctx, b, o) {
  const { wt, zs, tone } = o, typed = wt.covers(b.who, 'plate') && wt.covers(b.text, 'plate'), k = wt.scale('plate', zs);
  ctx.font = '600 ' + o.px + 'px ' + o.family;
  const measure = (s) => (typed ? wt.width(s, 'plate') * k : Math.ceil(ctx.measureText(s).width));
  const lineH = typed ? (wt.height('plate') + 1) * k : Math.round(o.px * 1.25), pad = 4 * k, step = k;
  const rows = evenWords(b.text, Math.min(ROW_ART * k, o.width - 2 * pad - 4 - RIGHT_CSS * o.dpr), measure);
  const w = Math.max(measure(b.who), ...rows.map(measure)) + 2 * pad, h = lineH * (rows.length + 1) + 2 * pad - k, tail = 3 * step;
  const left = Math.max(4, Math.min(o.width - w - RIGHT_CSS * o.dpr, Math.round(b.x - w / 2))), top = Math.max(4, Math.round(b.y - h - tail)), over = top + h + tail <= b.y + 1;
  /* a box with its corners stepped in by one, drawn as three bars; the line's box under the paper's */
  const box = (l, t, bw, bh, fill) => { ctx.fillStyle = fill; ctx.fillRect(l + step, t, bw - 2 * step, bh); ctx.fillRect(l, t + step, bw, bh - 2 * step); };
  box(left - step, top - step, w + 2 * step, h + 2 * step, tone('bubble-line'));
  const mid = Math.max(left + 5 * step, Math.min(left + w - 5 * step, Math.round(b.x)));
  if (over) for (let i = 0; i < 3; i++) { ctx.fillStyle = tone('bubble-line'); ctx.fillRect(mid - (3 - i) * step, top + h + i * step, (3 - i) * 2 * step, 2 * step); }
  box(left, top, w, h, tone('bubble-bg'));
  if (over) for (let i = 0; i < 2; i++) { ctx.fillStyle = tone('bubble-bg'); ctx.fillRect(mid - (2 - i) * step, top + h + i * step, (2 - i) * 2 * step, step); }
  const { textAlign, textBaseline } = ctx;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [b.who, ...rows].forEach((s, i) => {
    const x = left + w / 2, y = Math.round(top + pad + lineH * i + (lineH - k) / 2), fill = tone(i ? 'bubble-ink' : 'bubble-name');
    if (typed) { wt.draw(ctx, s, x, y, { face: 'plate', fill, z: zs, base: 'middle' }); return; }
    ctx.fillStyle = fill;
    ctx.fillText(s, x, y);
  });
  Object.assign(ctx, { textAlign, textBaseline });
}
