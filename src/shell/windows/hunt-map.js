// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-map.js — THE HUNTS MAP, LAID OUT (?ui=iron; owner-approved, 2026-12-22).
//
//   huntMap(host)          the map in `host`, filling it: { show(o) }. Built once an opening of the window
//   show({ region, pins, pick, next })   `pins`: [{ hunt, name, tip, fit: 'in' | 'above' | 'out', seen, crowned }], this region's grounds the
//                          window lists. A new region or a ground newly crowned redraws; anything else is patched in place
//   lay, spotOf, bestSpots  where a sheet, a place and the names go. Pure
//
// It opens on the whole region and zooms to twice that; larger than its box, it drags. The land is the largest sheet that fits the box
// (src/data/hunt-chart.js SHEETS), one px a px. A name finds its own room: under its drawing where that is free, else beside or over it,
// where the least is drawn. A pin is the list's own press (data-hs-act="pick", ./hunts.js), so the map and the list pick the same way.
// Nothing here is a number the client authors: what a ground is to the party is handed in (./hunt-chart.js).
// ════════════════════════════════════════════════════════════════════════
import { motionReduced } from '../../render/motion.js';
import { HUNT_CHART, CHART, SHEETS, EDGE } from '../../data/hunt-chart.js';
import { cls, attr, prop, style, markup, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { mapArt, landOf, groundArt, placeArt, soak, ringArt, flagArt, sealArt, CELL } from './hunt-map-art.js';

/* a sheet still counts as fitting when the box is this many px short of it: only worn paper is lost */
const SLACK = 4;
/* how near a place the land keeps its own size: wholly inside NEAR - FADE chart units, not at all past NEAR */
const NEAR = 46, FADE = 24;
/* the drawing's foot stands this far under its spot, px */
const FOOT = 19;
const ZOOM = 2;

/** The sheet for a box of `w` x `h` px, laid in its middle: { z, W, H (the map, at least the box), kx, ky (px a chart unit), x0, y0 }. Pure. */
export function lay(w, h) {
  const z = Object.keys(SHEETS).find((k) => SHEETS[k][0] <= w + SLACK && SHEETS[k][1] <= h + SLACK) || 's', [sw, sh] = SHEETS[z], W = Math.max(w, sw), H = Math.max(h, sh);
  return { z, W, H, kx: (sw - 2 * EDGE) / CHART.w, ky: (sh - 2 * EDGE) / CHART.h, x0: Math.floor((W - sw) / 2) + EDGE, y0: Math.floor((H - sh) / 2) + EDGE };
}

/** A spot in chart units on the laid sheet, in px: distances stretch with the size, except close to a place, whose drawing does not. Pure. */
export function spotOf(L, chart, x, y) {
  const far = (p) => Math.hypot(x - p[0], y - p[1]), places = [...chart.pins.map((p) => [p.x, p.y]), ...chart.still];
  const near = places.reduce((a, b) => (far(b) < far(a) ? b : a)), k = Math.min(1, Math.max(0, (NEAR - far(near)) / FADE)), hold = k * k * (3 - 2 * k);
  return [Math.round(L.x0 + x * L.kx + (1 - L.kx) * (x - near[0]) * hold), Math.round(L.y0 + y * L.ky + (1 - L.ky) * (y - near[1]) * hold)];
}

/* ── THE NAMES FIND ROOM ── */
const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/* two names on a line stand this far apart at least, px: nearer, they read as one ("The Sewer Wickstead", review 2026-12-23) */
const APART = 12;
const beside = (/** @type {number[]} */ b) => [b[0] - APART / 2, b[1], b[2] + APART / 2, b[3]];

/* the places a ground's name can stand, each with what choosing it costs: under the drawing first, then lower, beside it and over it */
function spotsFor(p, s, busy) {
  const { x, y, w, h, art } = p, out = [];
  const put = (left, top, cost) => { const box = [left - 2, top - 2, left + w + 2, top + h + 2]; out.push({ left, top, box, cost: cost + busy(box) * 20 }); };
  for (const dx of [0, -0.25, 0.25, -0.45, 0.45]) put(x - w / 2 + dx * w, y + (FOOT + 1) * s, Math.abs(dx) * 8);
  for (const dy of [6, 12, 18]) put(x - w / 2, y + (FOOT + 1) * s + dy, 4 + dy / 6);
  for (const dy of [-6, 4, -16]) { put(art[2] + 3, y + dy * s, 7); put(art[0] - w - 3, y + dy * s, 7); }
  for (const dx of [0, -0.3, 0.3]) put(x - w / 2 + dx * w, art[1] - h - 2, 16 + Math.abs(dx) * 8);
  return out;
}

/**
 * Where every ground's name stands: [{ left, top, box }] in `pins`' order. `pins`: [{ x, y, w, h (the name), art (its drawing's box) }]; `fixed` the boxes
 * nothing may cover; `inside(box)` false for one that leaves the paper; `busy(box)` how much is drawn there, 0 to 1. Pure.
 */
export function bestSpots(pins, { s = 1, fixed = [], inside, busy }) {
  const all = pins.map((p) => { const spots = spotsFor(p, s, busy); return { p, spots, at: spots[0] }; });
  const cost = (me, spot) => {
    let c = spot.cost + (inside(spot.box) ? 0 : 4000);
    for (const f of fixed) c += over(spot.box, f) * 6;
    for (const o of all) { if (o !== me) c += over(beside(spot.box), beside(o.at.box)) * 20; c += over(spot.box, o.p.art) * (o === me ? 3 : 5); }
    return c;
  };
  for (let pass = 0; pass < 6; pass++) for (const me of all) me.at = me.spots.reduce((a, b) => (cost(me, b) < cost(me, a) ? b : a));
  return all.map((me) => me.at);
}

/* how far a name of the land may move to clear the grounds, nearest first; a river's name stays on its river */
const NUDGES = Object.freeze([[0, 0], [0, -10], [0, 10], [-16, 0], [16, 0], [0, -20], [0, 20], [-30, 0], [30, 0], [-24, -14], [24, -14], [-24, 14], [24, 14], [-50, 0], [50, 0], [0, 34], [0, -34],
  [0, 5], [0, -5], [-8, 6], [8, -6], [-14, 12], [14, -12], [-20, 14], [20, -14]]);
const RIVER_REACH = 26;
/* a name still covering more than this many square px is left off at that zoom */
const COVERS = 6;

/* a smooth line through points, as an SVG path */
function curve(pts) {
  return pts.map(([x, y], i) => {
    if (!i) return 'M' + x + ' ' + y;
    const a = pts[i - 2] || pts[i - 1], b = pts[i - 1], d = pts[i + 1] || pts[i];
    return 'C' + [b[0] + (x - a[0]) / 6, b[1] + (y - a[1]) / 6, x - (d[0] - b[0]) / 6, y - (d[1] - b[1]) / 6, x, y].join(' ');
  }).join('');
}
const SIDES = Object.freeze({ start: ['0%', 'start'], end: ['100%', 'end'], middle: ['50%', 'middle'] });
let ids = 0;
function namesHtml(L, chart, s) {
  const id = 'hmap' + (++ids);
  return '<svg class="hmap-names" aria-hidden="true">' + chart.names.map((n, i) => {
    const [at, anchor] = SIDES[n.side || 'middle'];
    return '<g><path id="' + id + '-' + i + '" d="' + curve(n.path.map(([x, y]) => spotOf(L, chart, x, y).map((v) => v * s))) + '" fill="none"/>'
      + '<text class="is-' + n.kind + '" text-anchor="' + anchor + '"><textPath href="#' + id + '-' + i + '" startOffset="' + at + '">' + esc(t('hunts.map_' + n.key)) + '</textPath></text></g>';
  }).join('') + '</svg>';
}

const pinHtml = (p, x, y) => '<button type="button" class="hmap-pin" data-hs-act="pick" data-hunt="' + esc(p.hunt) + '" title="' + esc(p.tip) + '" style="' + ['left:' + x + 'px', 'top:' + y + 'px'].join(';') + '">'
  + '<span class="hmap-hit"></span><b class="hmap-name">' + esc(p.name) + '</b></button>';

/** The map in `host`. */
export function huntMap(host) {
  const doc = host.ownerDocument, view = doc.defaultView;
  markup(host, '<div class="hmap-sheet"><div class="hmap-chart"></div></div><div class="hmap-zoom"><button type="button" class="hmap-step is-out" aria-label="' + esc(t('hunts.map_zoom_out'))
    + '"></button><button type="button" class="hmap-step is-in" aria-label="' + esc(t('hunts.map_zoom_in')) + '"></button></div>');
  const box = host.querySelector('.hmap-sheet'), board = host.querySelector('.hmap-chart'), [out, into] = host.querySelectorAll('.hmap-zoom button');
  /* the map as it stands: what it shows, its sheet, its zoom, where it is dragged to, and the land drawn for it */
  const st = { o: null, L: null, s: 1, x: 0, y: 0, w: 0, h: 0, land: null, dragged: false };
  const chartOf = () => HUNT_CHART.find((c) => c.region === st.o.region), pinsNow = () => [...board.querySelectorAll('.hmap-pin')];
  const rowOf = (el) => st.o.pins.find((p) => p.hunt === el.getAttribute('data-hunt'));
  let art = null;

  const clamp = (v, room, size) => Math.round(Math.min(0, Math.max(room - size, v)));
  function move(x, y) {
    st.x = clamp(x, box.clientWidth, st.L.W * st.s); st.y = clamp(y, box.clientHeight, st.L.H * st.s);
    style(board, 'transform', 'translate(' + st.x + 'px,' + st.y + 'px)');
  }
  function center() {
    const chart = chartOf(), pin = chart.pins.find((p) => p.hunt === (st.o.pick || 'mill_cellar')), [x, y] = pin ? spotOf(st.L, chart, pin.x, pin.y) : [st.L.W / 2, st.L.H / 2];
    /* a box a little short of the whole land gives up the bare paper under it, never the names along its head */
    const low = st.L.H * st.s - box.clientHeight;
    move(box.clientWidth / 2 - x * st.s, low <= EDGE ? 0 : box.clientHeight / 2 - y * st.s);
  }

  /* how much is drawn under a box, 0 to 1 */
  function busy(b) {
    const D = st.land && st.land.cv.isConnected ? st.land.dense : null, k = CELL * st.s;
    if (!D) return 0;
    let sum = 0, n = 0;
    for (let y = Math.max(0, Math.floor(b[1] / k)); y <= Math.min(D.height - 1, b[3] / k); y++) {
      for (let x = Math.max(0, Math.floor(b[0] / k)); x <= Math.min(D.width - 1, b[2] / k); x++) { sum += D.data[(y * D.width + x) * 4 + 3]; n++; }
    }
    return n ? sum / n / 255 : 0;
  }

  function settle() {
    const { L, s } = st, chart = chartOf(), W = L.W * s, H = s === 1 && L.H - box.clientHeight <= EDGE ? Math.min(L.H, box.clientHeight) : L.H * s;
    const inside = (b) => b[0] >= 17 * s && b[1] >= 15 * s && b[2] <= W - 17 * s && b[3] <= H - 15 * s;
    /* the zoom presses and the four tacks stand over the paper, wherever it is dragged; at rest they are in its corners */
    const fixed = s === 1 ? [[W - 86, H - 38, W, H], [0, 0, 22, 22], [W - 22, 0, W, 22], [0, H - 22, 22, H]] : [];
    const pins = pinsNow().map((el) => {
      const name = el.querySelector('.hmap-name'), [, , w, h] = chart.pins.find((p) => p.hunt === el.getAttribute('data-hunt')).art, x = el.offsetLeft, y = el.offsetTop;
      return { name, x, y, w: name.offsetWidth, h: name.offsetHeight, art: [x - w / 2 * s, y + (FOOT - h) * s, x + w / 2 * s, y + FOOT * s] };
    });
    const spots = bestSpots(pins, { s, fixed, inside, busy });
    pins.forEach((p, i) => { style(p.name, 'left', Math.round(spots[i].left - p.x) + 'px'); style(p.name, 'top', Math.round(spots[i].top - p.y) + 'px'); });
    const taken = [...spots.map((q) => beside(q.box)), ...pins.map((p) => p.art), ...fixed];
    for (const g of board.querySelectorAll('.hmap-names g')) {
      const text = /** @type {SVGTextContentElement} */ (g.querySelector('text')), town = text.classList.contains('is-town'), letters = [];
      for (let i = 0; i < text.getNumberOfChars(); i++) { const e = text.getExtentOfChar(i); letters.push([e.x, e.y, e.x + e.width, e.y + e.height]); }
      const at = (dx, dy) => letters.map((b) => [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy]);
      const cost = (/** @type {number[]} */ [dx, dy]) => at(dx, dy).reduce((c, b) => c + (inside(b) ? 0 : 99) + taken.reduce((n, f) => n + over(b, f), 0), 0);
      const open = NUDGES.filter(([dx, dy]) => !text.classList.contains('is-water') || Math.hypot(dx, dy) <= RIVER_REACH).map((n) => ({ n, c: cost(n) })), best = open.reduce((a, b) => (b.c < a.c ? b : a));
      attr(g, 'transform', 'translate(' + best.n.join(' ') + ')');
      const kept = town || best.c <= COVERS;
      style(g, 'display', kept ? '' : 'none');
      if (kept) taken.push(...at(...best.n));
    }
  }

  /* everything a ground's state changes, in place */
  function mark() {
    const chart = chartOf();
    for (const el of pinsNow()) {
      const p = rowOf(el), on = p.hunt === st.o.pick;
      attr(el, 'data-ink', p.fit);
      cls(el, 'is-picked', on); cls(el, 'is-next', p.hunt === st.o.next); attr(el, 'aria-pressed', String(on));
      if (!art) continue;
      const pin = chart.pins.find((q) => q.hunt === p.hunt), was = /** @type {HTMLCanvasElement} */ (el.querySelector('.hmap-place')), seen = String(!!p.seen);
      if (was && was.getAttribute('data-seen') === seen) continue;
      if (was && p.seen && !motionReduced(view)) { attr(was, 'data-seen', seen); soak(was, doc, art, pin); continue; }
      if (was) was.remove();
      const cv = placeArt(doc, art, pin, p.seen);
      attr(cv, 'data-seen', seen);
      Object.assign(cv.style, { width: cv.width * st.s + 'px', height: cv.height * st.s + 'px', left: -Math.round(cv.width / 2) * st.s + 'px', top: (FOOT - cv.height) * st.s + 'px' });
      el.insertBefore(cv, el.querySelector('.hmap-hit'));
    }
  }

  function draw() {
    const w = box.clientWidth, h = box.clientHeight;
    /* hidden (a hunt on a small laptop), it holds no drawing: what stood there may be another region's, and is drawn anew once there is room (the 50-party
       audit, 2026-12-26: a press marked the old region's pins, threw, and the ground's page never turned) */
    if (!w || !h) { st.L = null; return; }
    const { o, s } = st, chart = chartOf(), L = st.L = lay(w, h), key = [o.region, L.z, L.W, L.H].join(' ');
    style(host, '--hmap-s', String(s));
    cls(host, 'is-far', s === 1); cls(host, 'is-large', L.z === 'n' || L.z === 'l');
    style(board, 'width', L.W * s + 'px'); style(board, 'height', L.H * s + 'px');
    board.replaceChildren();
    if (st.land && st.land.key === key) board.append(st.land.cv);
    board.append(element(doc, namesHtml(L, chart, s)));
    /* nearer grounds stand over farther ones */
    for (const pin of [...chart.pins].sort((a, b) => a.y - b.y)) {
      const p = o.pins.find((q) => q.hunt === pin.hunt);
      if (!p) continue;
      const [x, y] = spotOf(L, chart, pin.x, pin.y), el = element(doc, pinHtml(p, x * s, y * s));
      el.prepend(ringArt(doc)); el.append(flagArt(doc));
      if (p.crowned) el.querySelector('.hmap-name').prepend(sealArt(doc));
      board.append(el);
    }
    mark(); settle();
    prop(into, 'disabled', s === ZOOM); prop(out, 'disabled', s === 1);
    if (st.land && st.land.key === key) return;
    Promise.all([mapArt(doc), landOf(doc, o.region, L.z)]).then(([pictures, land]) => {
      art = pictures;
      if (st.L !== L) return;
      st.land = { key, ...groundArt(doc, L, art, land) };
      board.prepend(st.land.cv);
      mark(); settle();
    }, () => { /* the paper and the names stay; the next draw asks again */ });
  }

  function zoom(s, at) {
    if (s === st.s || !st.L) return;
    const [x, y] = at || [box.clientWidth / 2, box.clientHeight / 2], u = (x - st.x) / st.s, v = (y - st.y) / st.s;
    st.s = s;
    draw();
    if (!at && s === ZOOM) center(); else move(x - u * s, y - v * s);
  }

  /* ── THE HAND ON IT: a drag moves the paper, and is no press of the ground it began on ── */
  let from = null;
  box.addEventListener('pointerdown', (e) => { if (!e.button && st.L) from = { x: e.clientX, y: e.clientY, ox: st.x, oy: st.y, far: false }; });
  box.addEventListener('pointermove', (e) => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.far && Math.abs(dx) + Math.abs(dy) > 4) { from.far = true; box.setPointerCapture(e.pointerId); box.classList.add('is-dragging'); }
    if (from.far) move(from.ox + dx, from.oy + dy);
  });
  const drop = () => { if (from && from.far) { st.dragged = true; setTimeout(() => { st.dragged = false; }); } from = null; box.classList.remove('is-dragging'); };
  box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  box.addEventListener('click', (e) => { if (st.dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = box.getBoundingClientRect(), k = r.width / box.clientWidth || 1;
    zoom(e.deltaY < 0 ? ZOOM : 1, [(e.clientX - r.left) / k, (e.clientY - r.top) / k]);
  }, { passive: false });
  /* a ground reached by Tab is brought into view */
  box.addEventListener('focusin', (e) => {
    const el = /** @type {HTMLElement} */ (e.target).closest('.hmap-pin');
    if (!el || !el.matches(':focus-visible')) return;
    const { offsetLeft: x, offsetTop: y } = /** @type {HTMLElement} */ (el), w = box.clientWidth, h = box.clientHeight;
    if (x + st.x < 60 || y + st.y < 60 || x + st.x > w - 60 || y + st.y > h - 60) move(w / 2 - x, h / 2 - y);
  });
  out.addEventListener('click', () => zoom(1)); into.addEventListener('click', () => zoom(ZOOM));
  if (view.ResizeObserver) new view.ResizeObserver(() => { if (st.o && (!st.L || box.clientWidth !== st.w || box.clientHeight !== st.h)) refit(); }).observe(box);
  /* a box narrower than the smallest sheet shows part of the map: whether the picked ground's drawing or name runs out of it */
  function cut() {
    const el = pinsNow().find((e) => e.getAttribute('data-hunt') === st.o.pick), b = box.getBoundingClientRect();
    return !!el && [...el.querySelectorAll('.hmap-place, .hmap-name')].some((e) => { const r = e.getBoundingClientRect(); return r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom; });
  }
  function refit() { st.w = box.clientWidth; st.h = box.clientHeight; draw(); if (st.L) center(); }
  /* the names were measured in a stand-in face until the page's own came */
  if (doc.fonts && doc.fonts.status !== 'loaded') doc.fonts.ready.then(() => { if (st.L) settle(); });

  /* what only a new drawing can show: the region, which grounds are on it, their names and their seals */
  const shape = (o) => [o.region, ...o.pins.map((p) => p.hunt + (p.crowned ? '*' : '') + p.name)].join('|');
  return {
    show(o) {
      const was = st.o, turned = !was || was.region !== o.region, redrawn = turned || shape(was) !== shape(o);
      st.o = o;
      if (!st.L || redrawn) { if (turned) st.s = 1; refit(); return; }
      mark();
      if (was.pick !== o.pick && (st.s > 1 || cut())) center();
    },
  };
}
