// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-medal.js — THE ACTION BAR'S MEDALLION UNDER ?ui=iron (the approved sixth-pass Hunting HUD, owner 2026-12-21).
//
// A drawn steel ring (assets/ui/iron/hud/medal.png) with two empty channels, 100 art pixels wide. Health fills the wide channel's left
// half and mana its right, both from the bottom; experience fills the thin outer channel clockwise from the top. The hearth inside grows
// with the way to the next Level in five stages (hearth.png, twelve frames a stage), and a Level gained while the bar is watched burns up
// for two seconds and settles to coals (its sixth row, the four lit fasteners in clasps.png, and the bar's coal trail).
//
// USE LINES (owner 2026-12-22, a switch in Settings: src/data/hunt-hud.js USE_LINES) cross the wide channel: gold where the hero eats or
// drinks by its own rules, white where the party falls back at the hero's Health.
//
// The fire is a stylesheet's (iron-hud.css: steps() over the sheet), so a still hero writes nothing; the channels are redrawn only when a
// share moves by a pixel. Every number is the caller's (the server's envelope through ../hud-predict.js vitalsNow); no colour is named here:
// they are read from arcs.png, the full channels on its left and their bright leading edge on its right (the use lines': tokens.css).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { attr, cls, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';

const SIDE = 100, MID = (SIDE - 1) / 2;
const GAP = 0.2;                    // radians left open at the top and the bottom of the wide channel
const XP_FROM = 35;                 // art px from the centre: the experience channel starts outside this
const EDGE = { wide: 1.3, xp: 1.6 };   // art px of bright leading edge
const ARCS = 'assets/ui/iron/hud/arcs.png';
/** The share of a Level at which each of the hearth's stages begins (coals, small flames, an established fire, tall flames, a golden roar). */
export const HEARTH_STAGES = Object.freeze([0, 0.12, 0.37, 0.62, 0.87]);
const BURST_MS = 2000;
/* a use line: from the channel's inner rim to its outer one (the fall-back line runs past it), its half width and its dark edge, in art px */
const LINE = Object.freeze({ from: 22.6, to: 33, past: 35, half: 0.75, edge: 1.7 });

const SHEETS = new WeakMap();   // document -> { full, edge, map } once arcs.png is read
const WAITS = new WeakMap();    // document -> what to draw again once it is
const SHOWN = new WeakMap();    // the medal -> { key, cs, level, until }

/** The hearth's stage (0 to 4) for a share of the way to the next Level. Pure. */
export function hearthStage(xp) {
  let s = 0;
  for (let i = 1; i < HEARTH_STAGES.length; i++) if (xp >= HEARTH_STAGES[i]) s = i;
  return s;
}

/** Where a channel pixel lies: { ch: 'hp' | 'mana' | 'xp', at: 0..1 along it, arc: its channel's length there in art px }. Pure. */
export function channelAt(x, y) {
  const dx = x - MID, dy = y - MID, r = Math.hypot(dx, dy);
  if (r > XP_FROM) {
    const a = Math.atan2(dx, -dy);
    return { ch: 'xp', at: (a < 0 ? a + Math.PI * 2 : a) / (Math.PI * 2), arc: 2 * Math.PI * r };
  }
  const span = Math.PI - 2 * GAP;
  return { ch: dx < 0 ? 'hp' : 'mana', at: (Math.atan2(Math.abs(dx), dy) - GAP) / span, arc: span * r };
}

function sheetOf(doc, ready) {
  if (SHEETS.get(doc)) return SHEETS.get(doc);
  if (WAITS.has(doc)) { WAITS.get(doc).push(ready); return null; }   // a second medallion (the phone's hearth) asked while it loads
  WAITS.set(doc, [ready]);
  const win = doc.defaultView, img = win ? new win.Image() : null;
  if (!img) return null;
  img.onload = () => {
    const c = doc.createElement('canvas');
    c.width = SIDE * 2; c.height = SIDE;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.drawImage(img, 0, 0);
    const full = g.getImageData(0, 0, SIDE, SIDE), edge = g.getImageData(SIDE, 0, SIDE, SIDE), map = [];
    for (let i = 0; i < SIDE * SIDE; i++) if (full.data[i * 4 + 3]) map.push(Object.assign({ i: i * 4 }, channelAt(i % SIDE, Math.floor(i / SIDE))));
    SHEETS.set(doc, { full, edge, map });
    for (const f of WAITS.get(doc)) f();
  };
  img.src = ARCS;
  return null;
}

/**
 * The art pixels of a use line at `share` (0..1) of a channel: [{ x, y, edge }], `left` the Health channel, `past` for the longer fall-back line.
 * It lies where a channel filled to `share` ends (channelAt's own angle). Pure.
 */
export function linePixels(share, left, past) {
  const a0 = GAP + share * (Math.PI - 2 * GAP), out = [];
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const dx = x - MID, dy = y - MID, r = Math.hypot(dx, dy);
      if ((left ? dx >= 0 : dx <= 0) || r < LINE.from || r > (past ? LINE.past : LINE.to)) continue;
      const off = Math.abs(Math.atan2(Math.abs(dx), dy) - a0) * r;
      if (off <= LINE.edge) out.push({ x, y, edge: off >= LINE.half });
    }
  }
  return out;
}

function drawLines(canvas, g, lines) {
  const s = canvas.ownerDocument.defaultView.getComputedStyle(canvas), ink = (n) => s.getPropertyValue(n).trim();
  const one = (pct, left, colour, past) => {
    if (!Number.isFinite(pct)) return;
    for (const p of linePixels(pct / 100, left, past)) { g.fillStyle = p.edge ? ink('--k-void') : colour; g.fillRect(p.x, p.y, 1, 1); }
  };
  one(lines.food, true, ink('--k-lamp-1'), false);
  one(lines.drink, false, ink('--k-lamp-1'), false);
  one(lines.fall, true, ink('--k-btn-hover'), true);
}

function drawChannels(canvas, share) {
  const sheet = sheetOf(canvas.ownerDocument, () => drawChannels(canvas, JSON.parse(canvas.getAttribute('data-share') || '{}')));
  if (!sheet) return;
  const g = canvas.getContext('2d');
  if (!g) return;
  const out = g.createImageData(SIDE, SIDE);
  for (const p of sheet.map) {
    const f = share[p.ch] || 0;
    if (f <= 0 || p.at > f) continue;
    const from = f < 1 && (f - p.at) * p.arc < (p.ch === 'xp' ? EDGE.xp : EDGE.wide) ? sheet.edge.data : sheet.full.data;
    for (let k = 0; k < 4; k++) out.data[p.i + k] = from[p.i + k];
  }
  g.putImageData(out, 0, 0);
  if (share.lines) drawLines(canvas, g, share.lines);
}

/** The medallion's skeleton (built once). The Level and the experience share are words over the art. */
export function medalHtml() {
  return '<div class="hi-medal" role="group" aria-label="' + t('hud.medal') + '" data-hs-act="hi-medal" data-coach-hook="level"><b class="hi-name"></b>'
    + '<i class="hi-hearth" aria-hidden="true"></i><canvas class="hi-ring" width="' + SIDE + '" height="' + SIDE + '" aria-hidden="true"></canvas>'
    + '<i class="hi-clasps" aria-hidden="true"></i><i class="hi-fireglow" aria-hidden="true"></i>'
    + '<i class="hi-shade" aria-hidden="true"></i><b class="hb-lv"></b><small class="hi-xp"></small></div>';
}

/**
 * Patch the medallion. v: { hp, mana, xp } as shares 0..1 (xp null when the server sends none), `level`, the hero's `name`, and `lines`, the use
 * lines' percents { food, drink, fall } (each null with none; null with the switch off); cs is the hero shown, so another
 * hero's higher Level is never a Level gained. `bar` wears .is-levelup while the burst plays (the coal trail's wave is its stylesheet's).
 */
export function patchMedal(medal, bar, cs, v, now) {
  const st = SHOWN.get(medal) || { key: '', cs: null, level: null, until: 0 };
  SHOWN.set(medal, st);
  if (st.cs === cs && Number.isFinite(st.level) && Number.isFinite(v.level) && v.level > st.level) st.until = now + BURST_MS;
  if (st.cs !== cs) st.until = 0;
  st.cs = cs; st.level = v.level;
  cls(bar, 'is-levelup', now < st.until);
  attr(medal, 'data-stage', String(hearthStage(v.xp || 0)));
  text(medal.querySelector('.hb-lv'), Number.isFinite(v.level) ? String(v.level) : '–');
  cls(medal, 'is-wide', v.level > 99);
  text(medal.querySelector('.hi-name'), v.name || '');
  text(medal.querySelector('.hi-xp'), v.xp === null ? '' : t('ironhud.xp_pct', { pct: Math.floor(v.xp * 100) }));
  /* a 200th of a channel is under half an art pixel of it */
  const share = { hp: Math.round(v.hp * 200) / 200, mana: Math.round(v.mana * 200) / 200, xp: Math.round((v.xp || 0) * 400) / 400, lines: v.lines || null };
  const key = JSON.stringify(share);
  if (key === st.key) return;
  st.key = key;
  const canvas = medal.querySelector('.hi-ring');
  attr(canvas, 'data-share', key);
  drawChannels(canvas, share);
}
