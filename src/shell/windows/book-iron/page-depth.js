// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-depth.js — THE BOOK'S TWO PAGES ON HUNTING DEPTH (?ui=iron; owner 2026-12-23: "Click depth takes me to the hunts
// screen, it should take me to the explanation on depth in the book"). Listed first under Hunting Grounds; the Depth on the hunt plate opens the first.
//
//   Hunting Depth   what a Depth changes, and how a party advances, retreats and comes back
//   Depth Limit     the lines a party holds to before and past the last safe Depth, what a death does, and what keeps a party from going deeper
//
// ONE TEXT FOR BOTH: every sentence is the Depth Guide's own (src/data/text/depth.js, ../depth-guide.js), every number the engine's rule
// (../../depth-math.js), read for the ground `standing()` names: the one being hunted, else the one that suits this hero's Level.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/depth.js';
import '../../../data/text/late/book.js';
import { t } from '../../../render/player-text.js';
import { dec } from '../../../data/lang.js';
import { CLIMB, DEPTHS, FALLEN, SAFE_DEPTH } from '../../../data/danger.js';
import { SCENE_SIZES } from '../../../data/depth-scenes.js';
import { dangerOf, limitOn, onScale } from '../../../session/danger-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { huntBestsOf } from '../../../session/hunt-sections.js';
import { huntName, partyMembershipOf } from '../../../session/party-sections.js';
import { deadly } from '../depth-limit.js';
import { dangerLine } from '../danger-words.js';
import { linesOf, landing } from '../../depth-math.js';
import { whole } from '../../../render/format.js';
import { ROWS, times, depthFacts, featuredSprite, HALVES, landingRows } from '../depth-bits.js';
import { drawScene, sceneFit, drawLines, lineX } from '../depth-scene.js';
import { library } from './model.js';
import { span } from './bits.js';

export const depthName = (id) => t(id === 'risk' ? 'depth.limit' : 'depth.head');

/** Where this hero stands: { hunt, limit, f (depthFacts, or null before its Level has come) }. The ground it hunts now, else the deepest one its Level
    suits. Pure but for the session's own reads. */
export function standing(cs) {
  const d = cs ? dangerOf(cs) : null, lv = cs ? levelOf(cs) : null, level = lv ? lv.level : null, now = d && d.playing ? d.playing.hunt : null;
  const scale = [...library().grounds.values()].filter((g) => onScale(g.id)), fits = scale.filter((g) => level !== null && g.band[0] <= level && level <= g.band[1]);
  const hunt = now && onScale(now) ? now : (fits[fits.length - 1] || scale[0]).id;
  return { hunt, limit: cs ? limitOn(cs, hunt) : null, f: cs ? depthFacts(cs, hunt, { level, party: partyMembershipOf(cs), bests: huntBestsOf(cs) }) : null };
}
/** All a page says of this hero, as one string: the page is drawn again when it changes. */
export const standingKey = ({ hunt, limit, f }) => JSON.stringify([hunt, limit, f && [f.levels, f.live, f.last, f.start, f.deep]]);

const SCENE = 0.34, CUT = 60;   // the most of the page's height the picture may take, none where the words would not fit under it, and the most px it may lose of the way in: never the first floor
const pct = (n) => dec(n) + '%';

export function depthPage(k, L, R, o) { (o.id === 'risk' ? riskPage : aboutPage)(k, L, R, o); }

function aboutPage(k, L, R, o) {
  const { hunt, limit, f } = o.at, ground = huntName(hunt), three = [1, 10, DEPTHS], lines = linesOf('steady');
  const para = (words) => k.el('p', 'bk-para', words), cells = (tag, list) => k.el('tr', '', ...list.map((c, i) => (Array.isArray(c) ? k.el(tag, c[1], c[0]) : k.el(i ? tag : 'th', '', c))));
  L.append(...k.title(depthName('depth'), ground, f && f.live && f.last ? t('depth.at_of', { n: f.last, of: f.limit }) : ''), para(t('depth.about', { n: SAFE_DEPTH })));
  if (f) {
    const high = Math.floor(L.clientHeight * SCENE), fit = sceneFit(o.w, high), cv = k.el('canvas', 'bk-depth');
    if (high > 100 && SCENE_SIZES[fit.size].w * fit.px <= o.w + CUT) {
      const paint = () => drawScene(cv, fit, { hunt, sprite: featuredSprite(k.doc, hunt, () => { if (cv.isConnected) paint(); }), pay: three.map((d) => f.factors.loot[d - 1]), after: () => { if (cv.isConnected) paint(); } });
      cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', t('depth.scene_aria', { ground, of: DEPTHS }));
      L.append(cv); paint();
    }
    L.append(k.el('table', 'bk-table is-depths', k.el('thead', '', cells('th', ['', ...three.map((d) => t('depth.at', { n: d }))])),
      k.el('tbody', '', ...ROWS.map(([label, key]) => cells('td', [[t(label), ''], ...three.map((d, i) => [times(f.factors[key][d - 1]), i < 2 ? '' : key === 'pack' ? 'is-foe' : 'is-good'])])))));
    const lo = Math.min(...f.levels), hi = Math.max(...f.levels), n = f.levels.length;
    L.append(k.note(t(n === 1 ? 'depth.for_one' : lo === hi ? 'depth.for_same' : 'depth.for_party', { n, lo, hi })));
  }
  /* the thresholds these sentences speak of, to the last safe Depth: the other page has both halves */
  const line = (label, n) => k.row(t(label), t('depth.health', { pct: dec(n) })), more = () => k.link(depthName('risk'), 'grounds', 'risk');
  /* the danger the hunt bar names leads: a press on it comes here to read it (review 2026-12-31), and at 1366x768 the page's foot is under the fold */
  if (dangerLine(hunt)) R.append(k.head(t('depth.danger'), ground), para(dangerLine(hunt)));
  R.append(k.head(t('depth.advancing'), more()), para(t('depth.advancing_1')), line('depth.advances_above', lines.advance),
    k.head(t('depth.retreating')), para(t('depth.retreating_1', { n: CLIMB.coolPulls })), line('depth.retreats_below', lines.retreat),
    k.head(t('depth.returning')), para(t('depth.returning_1')));
  if (f && f.start) R.append(k.row(t('depth.start'), whole(f.start)));
  R.append(k.head(t('depth.resulting'), ground), k.el('table', 'bk-table is-depths', k.el('thead', '', cells('th', ['depth.from', 'depth.to_retreat', 'depth.to_death', 'depth.to_next'].map((w) => t(w)))),
    k.el('tbody', '', ...landingRows(limit || SAFE_DEPTH).map((d) => { const to = landing(hunt, d); return cells('td', [[t('depth.at', { n: d }), ''], [span(/** @type {[number, number]} */ (to.back)), ''], deadly(d) ? [span(/** @type {[number, number]} */ (to.dead)), 'is-foe'] : ['–', ''], [String(to.next), '']]); }))));
}

function riskPage(k, L, R, o) {
  const deep = deadly(o.at.limit), on = (id, more = '') => (o.at.limit && (id === 'bold') === deep ? 'is-me ' : '') + more, para = (words) => k.el('p', 'bk-para', words), name = (words) => t(words, { n: SAFE_DEPTH });
  const bars = HALVES.map(([id, words]) => {
    const l = linesOf(id), w = Math.floor(o.w / 2), cv = k.el('canvas'), at = k.el('p', '', ...[l.retreat, l.advance].map((n) => { const s = k.el('span', '', pct(n)); s.style.left = lineX(w, n) * 2 + 'px'; return s; }));
    drawLines(cv, w, l);
    return k.el('div', 'bk-risk ' + on(id), k.el('b', '', name(words)), cv, at);
  });
  L.append(...k.title(depthName('risk'), t('depth.lowest'), ''), ...bars, k.el('p', 'bk-risk-key', ...['retreat', 'hold', 'advance'].map((w) => k.el('span', 'is-' + w, t('depth.key_' + w)))));
  const row = (label, say) => k.el('tr', '', k.el('td', '', t(label)), ...HALVES.map(([id]) => { const [words, c = ''] = [].concat(say(id)); return k.el('td', on(id, c), words); }));
  L.append(k.el('table', 'bk-table is-depths', k.el('thead', '', k.el('tr', '', k.el('th', ''), ...HALVES.map(([id, words]) => k.el('th', on(id), name(words))))),
    k.el('tbody', '', row('depth.tank_advances', (id) => pct(linesOf(id).tankAdvance)), row('depth.tank_retreats', (id) => pct(linesOf(id).tankRetreat)), row('depth.death_risk', (id) => (id === 'bold' ? [t('depth.possible'), 'is-foe'] : t('depth.risk_none'))))));
  R.append(...HALVES.flatMap(([, words, about], i) => [k.head(name(words), i ? null : k.link(depthName('depth'), 'grounds', 'depth')), para(name(about))]),
    k.head(t('depth.bold_head')), para(t('depth.bold_1', { minutes: FALLEN.backS / 60, drop: FALLEN.limitDrop, safe: SAFE_DEPTH })), k.head(t('depth.weakest')), para(t('depth.weakest_1')), k.head(t('depth.wisely')), para(t('depth.wisely_1')));
}
