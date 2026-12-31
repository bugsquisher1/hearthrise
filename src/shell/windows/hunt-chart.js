// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-chart.js — THE HUNTS WINDOW'S MAP under the new interface (?ui=iron, src/render/ui-skin.js): the region tabs, the
// region's drawn map (./hunt-map.js) and its legend, between the ground list and the picked ground's page.
//
// A ground is drawn in color once this hero has hunted there and in the pen alone before; its name is red above the hero's Level and paler
// when outgrown; the picked one is ringed, the plan's next hunt wears a pennant, and one whose last Depth was reached a small gold seal.
// The region follows the pick until a tab is pressed. Nothing here is a number the client authors: the fit is the list's (hunt-list.js
// fitWords), what was hunted and how deep the server's (hunt_bests, the danger section).
// ════════════════════════════════════════════════════════════════════════
import { HUNT_CHART, chartPinOf } from '../../data/hunt-chart.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { DEPTHS } from '../../data/danger.js';
import { attr, cls, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { groundsSeenOf } from '../../session/hunt-sections.js';
import { dangerOf, depthOf } from '../../session/danger-sections.js';
import { fitWords } from '../hunt-list.js';
import { huntMap } from './hunt-map.js';
import { keyArt } from './hunt-map-art.js';

/* the legend, in the order a player meets the marks: [the mark, its words] */
const KEYS = Object.freeze([['seen', 'hunts.key_hunted'], ['unseen', 'hunts.key_not_hunted'], ['above', 'hunts.fit_under'], ['next', 'hunts.next_mark'], ['crowned', 'hunts.key_last_depth']]);

/** The map's skeleton: the region tabs, the map's frame, the legend. */
export function chartHtml() {
  return '<section class="hmap" aria-label="' + esc(t('hunts.map_label')) + '">'
    + '<nav class="hmap-tabs" role="tablist">' + HUNT_CHART.map((c) => '<button type="button" role="tab" class="hmap-tab" data-hs-act="chart-region" data-region="' + c.region + '">'
      + esc(t('hunts.region_' + c.region)) + '</button>').join('') + '</nav>'
    + '<div class="hmap-frame ik-panel"><div class="hmap-map"></div>' + '<i class="hmap-tack"></i>'.repeat(4) + '</div>'
    + '<p class="hmap-legend">' + KEYS.map(([k, words]) => '<span class="hmap-key" data-key="' + k + '">' + esc(t(words, { n: DEPTHS })) + '</span>').join('') + '</p></section>';
}

/* The ink a ground's name takes from the list's own fit words: every ground under the hero is Outgrown, as the list says. */
function inkOf(r, level) {
  const fit = fitWords(r, level);
  return !fit || fit.tone === 'in' ? 'in' : fit.tone === 'below' ? 'out' : 'above';
}

/** The region a ground is in, or null: its pin's map, else its own row's (a ground no map draws). */
export function regionOf(hunt) {
  const at = chartPinOf(hunt), own = (HUNT_INDEX[hunt] || {}).region;
  return at ? at.chart.region : HUNT_CHART.some((c) => c.region === own) ? own : null;
}

/** The region shown: the one pressed, else the picked ground's, else the first. */
export function chartRegionOf(sc) {
  if (sc.chartRegion && HUNT_CHART.some((c) => c.region === sc.chartRegion)) return sc.chartRegion;
  return (sc.pick && regionOf(sc.pick)) || HUNT_CHART[0].region;
}

/** Whether this hero has ever hunted a ground: a record of ten minutes, a Depth the server holds for it, or the hunt it is on. Pure over the sections. */
export function huntedOf(cs) {
  const seen = groundsSeenOf(cs), d = dangerOf(cs);
  return (hunt) => seen.has(hunt) || !!d && Number.isInteger(d.held[hunt]);
}

/** The deepest Depth a hero has reached on a ground, alone or in a party (the server's record), or null. `bests`: huntBestsOf. Pure. */
export function deepestOn(bests, hunt) {
  const row = bests && bests.grounds[hunt], all = row ? [row.solo, row.party].flatMap((b) => { const at = b ? depthOf(hunt, b.deep) : null; return at ? [at.depth] : []; }) : [];
  return all.length ? Math.max(...all) : null;
}
/** Whether a ground's last Depth was reached, alone or in a party. Pure. */
export const lastDepthReached = (bests, hunt) => (deepestOn(bests, hunt) || 0) >= DEPTHS;

/** Paint the map for the list as the window holds it. `v`: { list (rows of ./hunts.js), level, next (the plan's next ground, the server's), bests }. */
export function patchChart(root, cs, sc, v) {
  const box = root.querySelector('.hmap');
  if (!box) return;
  const region = chartRegionOf(sc), host = box.querySelector('.hmap-map'), hunted = huntedOf(cs);
  for (const b of box.querySelectorAll('.hmap-tab')) {
    const on = b.getAttribute('data-region') === region;
    attr(b, 'aria-selected', String(on)); cls(b, 'is-on', on);
  }
  if (!host.huntMap) {
    host.huntMap = huntMap(host);
    for (const k of box.querySelectorAll('.hmap-key')) k.prepend(keyArt(host.ownerDocument, k.getAttribute('data-key')));
  }
  const pins = v.list.filter((r) => { const at = chartPinOf(r.hunt); return !!at && at.chart.region === region; }).map((r) => ({ hunt: r.hunt, name: r.name,
    tip: r.name + ', ' + t('hunts.band_short', { lo: r.band[0], hi: r.band[1] }), fit: inkOf(r, v.level), seen: hunted(r.hunt), crowned: lastDepthReached(v.bests, r.hunt) }));
  /* a mark the hero has none of yet, on any map, is not explained */
  prop(box.querySelector('[data-key="crowned"]'), 'hidden', !v.list.some((r) => lastDepthReached(v.bests, r.hunt)));
  host.huntMap.show({ region, pins, pick: sc.pick, next: v.next });
}
