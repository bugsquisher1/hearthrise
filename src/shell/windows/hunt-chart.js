// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-chart.js — THE HUNTS MAP under the new interface (?ui=iron, src/render/ui-skin.js).
//
// The region's chart (src/data/hunt-chart.js) between the ground list and the picked ground's page: an ink seal a
// ground and its name, in one of four inks (picked, in range, above the hero, outgrown); the plan's next ground wears a red wax mark. A pin is the
// list's own press (data-hs-act="pick", hunts.js), so the map and the list pick the same way and the page beside
// them answers either. The region tabs follow the pick until one is pressed; the sheet pans so the picked ground
// stands in view (the chart is drawn at one art px a chart unit, --m-ap, so it is whole device px at every zoom).
// Nothing here is a number the client authors: the band and the fit are the list's (hunt-list.js fitWords).
// ════════════════════════════════════════════════════════════════════════
import { HUNT_CHART, CHART, chartPinOf } from '../../data/hunt-chart.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { text, attr, cls, prop, style, markup } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { fitWords } from '../hunt-list.js';

const ART = 'assets/ui/iron/map/';
/* the paper round the chart, in chart units (hunts-iron.css --hmap-pad): the drawn country never touches the paper's edge */
const PAD = 24;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The map's skeleton: the region tabs, then the sheet the chart pans in. */
export function chartHtml() {
  return '<section class="hmap" aria-label="' + esc(t('hunts.map_label')) + '">'
    + '<nav class="hmap-tabs" role="tablist">' + HUNT_CHART.map((c) => '<button type="button" role="tab" class="hmap-tab" data-hs-act="chart-region" data-region="' + c.region + '">'
      + esc(t('hunts.region_' + c.region)) + '</button>').join('') + '</nav>'
    + '<div class="hmap-frame ik-panel"><div class="hmap-sheet"><div class="hmap-chart"><img class="hmap-art" alt="" draggable="false">'
    + '<div class="hmap-marks" aria-hidden="true"></div><div class="hmap-pins"></div></div>'
    + '<p class="hmap-blank" hidden><b class="hmap-blank-name"></b><small class="hmap-blank-note">' + esc(t('hunts.map_uncharted')) + '</small></p></div>'
    + '<i class="hmap-tack"></i><i class="hmap-tack"></i><i class="hmap-tack"></i><i class="hmap-tack"></i></div>'
    + '<p class="hmap-legend"><span class="hmap-key is-in">' + esc(t('hunts.fit_in')) + '</span><span class="hmap-key is-above">' + esc(t('hunts.fit_under'))
    + '</span><span class="hmap-key is-out">' + esc(t('hunts.fit_outgrown')) + '</span><span class="hmap-key is-next">' + esc(t('hunts.next_mark')) + '</span></p></section>';
}

/* One pin: the seal at the ground's spot and the name on the side its anchor names; its Levels are the list's, and its own tooltip's. */
function pinHtml(p, r) {
  const words = String(r.name).split(' '), cut = p.wrap && p.wrap < words.length ? p.wrap : words.length;
  const name = esc(words.slice(0, cut).join(' ')) + (cut < words.length ? '<br>' + esc(words.slice(cut).join(' ')) : '');
  return '<button type="button" class="hmap-pin" data-hs-act="pick" data-hunt="' + esc(p.hunt) + '" data-anchor="' + (p.anchor || 'middle') + '" title="' + esc(r.name + ', ' + t('hunts.band_short', { lo: r.band[0], hi: r.band[1] })) + '"'
    + ` style="--pin-x:${p.x};--pin-y:${p.y}">`
    + '<span class="hmap-seal"><img src="' + ART + 'seal-' + esc(p.head) + '.png" alt="" draggable="false"></span>'
    + '<span class="hmap-label"><b class="hmap-name">' + name + '</b></span></button>';
}

/* The ink a pin takes from the list's own fit words. */
function inkOf(r, level) {
  const fit = fitWords(r, level);
  if (!fit) return 'in';
  /* the legend's three: every ground under the hero is Outgrown, as the list says (hunt-list.js fitWords) */
  return fit.tone === 'below' ? 'out' : fit.tone === 'in' ? 'in' : 'above';
}

/** The region a ground is in, or null: its pin's chart, else its own row's (a ground no chart draws). */
export function regionOf(hunt) {
  const at = chartPinOf(hunt), own = (HUNT_INDEX[hunt] || {}).region;
  return at ? at.chart.region : HUNT_CHART.some((c) => c.region === own) ? own : null;
}

/** The region shown: the one pressed, else the picked ground's, else the first. */
export function chartRegionOf(sc) {
  if (sc.chartRegion && HUNT_CHART.some((c) => c.region === sc.chartRegion)) return sc.chartRegion;
  return (sc.pick && regionOf(sc.pick)) || HUNT_CHART[0].region;
}

/** What a chart with no drawing says on its paper: the picked ground's name where it is in that region, else the region's; null for a drawn
    chart. `list`: the window's rows ({ hunt, name }). Pure. */
export function blankNameOf(chart, pick, list) {
  if (!chart || chart.art) return null;
  const mine = pick && regionOf(pick) === chart.region ? (list || []).find((r) => r.hunt === pick) : null;
  return mine ? mine.name : t('hunts.region_' + chart.region);
}

/** Paint the map for the list as the window holds it (rows from hunts.js), the hero's Level, the pick and the plan's next ground (`next`,
    the server's, marked in red wax). */
export function patchChart(root, sc, list, level, next = null) {
  const box = root.querySelector('.hmap');
  if (!box) return;
  const region = chartRegionOf(sc), chart = HUNT_CHART.find((c) => c.region === region);
  const byHunt = new Map(list.map((r) => [r.hunt, r]));
  for (const b of box.querySelectorAll('.hmap-tab')) {
    const on = b.getAttribute('data-region') === region;
    attr(b, 'aria-selected', String(on)); cls(b, 'is-on', on);
  }
  /* A REGION WITH NO CHART YET (hunt-chart data `art` null): the bare paper carries the picked ground's name, else the region's, over
     Uncharted, with no legend for pins it has none of (final play-through 2026-12-22 s11b: a blank sheet read as a missing picture) */
  const blank = blankNameOf(chart, sc.pick, list);
  cls(box, 'is-blank', blank !== null);
  prop(box.querySelector('.hmap-blank'), 'hidden', blank === null);
  text(box.querySelector('.hmap-blank-name'), blank || '');
  const drawnArt = box.querySelector('.hmap-art');
  if (chart.art) attr(drawnArt, 'src', ART + chart.art + '.png');
  prop(drawnArt, 'hidden', !chart.art);
  const pins = chart.pins.filter((p) => byHunt.has(p.hunt));
  /* the chart's own names (hunt-chart data `marks`), redrawn with the region */
  const marks = box.querySelector('.hmap-marks');
  /** @type {readonly any[]} each { key, x, y, anchor?, ink? } */
  const names = chart.marks || [];
  if (marks.getAttribute('data-region') !== region) {
    markup(marks, names.map((m) => '<span class="hmap-mark" data-anchor="' + (m.anchor || 'middle') + '"' + (m.ink ? ' data-ink="' + m.ink + '"' : '')
      + ` style="--pin-x:${m.x};--pin-y:${m.y}">` + esc(t('hunts.map_' + m.key)) + '</span>').join(''));
    attr(marks, 'data-region', region);
  }
  const host = box.querySelector('.hmap-pins');
  markup(host, pins.map((p) => pinHtml(p, byHunt.get(p.hunt))).join(''));
  for (const el of host.querySelectorAll('.hmap-pin')) {
    const r = byHunt.get(el.getAttribute('data-hunt')), on = sc.pick === r.hunt;
    attr(el, 'data-ink', inkOf(r, level));
    cls(el, 'is-picked', on);
    cls(el, 'is-next', !!next && next === r.hunt);
    attr(el, 'aria-pressed', String(on));
  }
  /* the sheet pans so the picked ground stands in view (whole px, clamped to the chart's edges) */
  const sheet = box.querySelector('.hmap-sheet'), drawn = box.querySelector('.hmap-chart'), pick = chart.pins.find((p) => p.hunt === sc.pick);
  const sw = sheet.clientWidth || 0, sh = sheet.clientHeight || 0, cw = drawn.offsetWidth || 0, ch = drawn.offsetHeight || 0, u = cw / (CHART.w + 2 * PAD);
  const fx = pick ? (pick.x + PAD) * u : cw / 2, fy = pick ? (pick.y + PAD) * u : ch / 2;
  /* ...or where the player dragged it, until the region or the pick changes */
  const key = region + '|' + sc.pick, held = sc.mapPan && sc.mapPan.key === key ? sc.mapPan : null;
  const place = (room, size, want) => (room >= size ? Math.floor((room - size) / 2) : Math.round(Math.min(0, Math.max(room - size, want))));
  let dx = place(sw, cw, held ? held.x : sw / 2 - fx), dy = place(sh, ch, held ? held.y : sh / 2 - fy);
  /* no ground is cut by the sheet's edge: a pin half in view moves wholly in or wholly out (the prototype's rule), the pick always in */
  if (!held) {
    const at = drawn.getBoundingClientRect(), spans = Array.from(host.querySelectorAll('.hmap-pin')).map((el) => {
      const b = [el, ...el.children].map((c) => c.getBoundingClientRect());
      return { on: el.classList.contains('is-picked'), x: [Math.min(...b.map((r) => r.left)) - at.left, Math.max(...b.map((r) => r.right)) - at.left],
        y: [Math.min(...b.map((r) => r.top)) - at.top, Math.max(...b.map((r) => r.bottom)) - at.top] };
    });
    dx = clearEdges(dx, sw, cw, spans.map((p) => ({ on: p.on, s: p.x })));
    dy = clearEdges(dy, sh, ch, spans.map((p) => ({ on: p.on, s: p.y })));
  }
  style(drawn, 'transform', 'translate(' + dx + 'px,' + dy + 'px)');
  const at = drawn.getBoundingClientRect();
  for (const el of drawn.querySelectorAll('.hmap-mark, .hmap-pin')) {
    const b = [el, ...el.children].map((c) => c.getBoundingClientRect());
    el.hmSpan = [Math.min(...b.map((r) => r.left)) - at.left, Math.min(...b.map((r) => r.top)) - at.top, Math.max(...b.map((r) => r.right)) - at.left, Math.max(...b.map((r) => r.bottom)) - at.top];
  }
  fitMarks(drawn, dx, dy, sw, sh);
  dragOnce(sheet, drawn, sc, key, () => [sw, sh, cw, ch]);
  prop(box, 'hidden', false);
}

/* DRAG TO PAN: the chart is larger than its sheet at most sizes, so a press-and-drag on the parchment moves it (a pin still takes
   a plain press). Display only: the offset lives in the window's scratch and resets when the region or the pick changes. */
function dragOnce(sheet, drawn, sc, key, sizes) {
  if (sheet.hmapDrag) { sheet.hmapDrag.key = key; return; }
  const st = sheet.hmapDrag = { key, from: null };
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.hmap-pin')) return;
    const m = /translate\((-?\d+)px,\s*(-?\d+)px\)/.exec(drawn.style.transform || '') || [0, 0, 0];
    st.from = { x: e.clientX, y: e.clientY, ox: +m[1], oy: +m[2] };
    sheet.setPointerCapture(e.pointerId); sheet.classList.add('is-dragging');
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!st.from) return;
    const [sw, sh, cw, ch] = sizes(), clamp = (v, room, size) => (room >= size ? Math.floor((room - size) / 2) : Math.round(Math.min(0, Math.max(room - size, v))));
    const x = clamp(st.from.ox + e.clientX - st.from.x, sw, cw), y = clamp(st.from.oy + e.clientY - st.from.y, sh, ch);
    sc.mapPan = { key: st.key, x, y };
    drawn.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    fitMarks(drawn, x, y, sw, sh);
  });
  const end = () => { st.from = null; sheet.classList.remove('is-dragging'); };
  sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
}

/* A chart name, or a ground's pin, that the sheet's edge would cut is not shown at all (its span in the chart, measured as it was drawn, against
   the sheet at offset dx, dy): where no pan clears every pin (clearEdges), the one left straddling the edge goes, never "WICK" (critic audit
   2026-12-21 P2-2). The picked ground always shows; the list names every ground, and a drag brings a hidden one in. */
function fitMarks(drawn, dx, dy, sw, sh) {
  if (!drawn) return;
  for (const el of drawn.querySelectorAll('.hmap-mark, .hmap-pin')) {
    const s = el.hmSpan, cut = !el.classList.contains('is-picked') && (!s || !sw || s[0] + dx < 0 || s[2] + dx > sw || s[1] + dy < 0 || s[3] + dy > sh);
    el.style.visibility = cut ? 'hidden' : '';
  }
}

/* The offset nearest `d` (whole px, inside the chart's edges) that leaves no span straddling the sheet's edge and keeps the picked span in
   view; `d` itself when none does better. A few passes, since moving one pin in can push another onto the far edge. */
function clearEdges(d, room, size, spans) {
  if (room >= size || !spans.length) return d;
  const ok = (v) => v <= 0 && v >= room - size, cut = (v) => spans.filter((p) => (p.s[0] + v < 0 && p.s[1] + v > 0) || (p.s[0] + v < room && p.s[1] + v > room));
  const seen = (v) => spans.every((p) => !p.on || (p.s[0] + v >= 0 && p.s[1] + v <= room));
  let best = d;
  for (let pass = 0; pass < 4 && cut(best).length; pass++) {
    const tries = [];
    for (const p of cut(best)) tries.push(-p.s[0], room - p.s[1], -p.s[1], room - p.s[0]);
    const fits = tries.map(Math.round).filter((v) => ok(v) && seen(v)).sort((a, b) => cut(a).length - cut(b).length || Math.abs(a - d) - Math.abs(b - d));
    if (!fits.length) break;
    best = fits[0];
  }
  return best;
}
