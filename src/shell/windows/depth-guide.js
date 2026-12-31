// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/depth-guide.js — THE DEPTH GUIDE (?ui=iron; the owner-approved Depth Guide, 2026-12-22): an open book over the ground list and
// the map, inside the Hunts window. The picked ground's page, its Depth Limit and its presses stay beside it.
//
//   Depth & Rewards        the ground at Depths 1, 10 and 20 with what each pays, and two Depths compared
//   Progression & Death    how a party advances, retreats and comes back, where it lands, and the lines it holds to before and past the last safe Depth
//   Strategy & Records     what holds a party back, hunting above a hero's Level, and this hero's records and recent hunts there
//
// patchGuide(root, ctx, sc, v)   v null: put it away. Else hunts-depth.js's { r, level, party, bests, f, risk }. Built again only when what it says
//   changed; a leaf's own presses (a Depth, a row) redraw it here. Every number is the engine's own rule (../depth-math.js) or the server's record.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { element, attr, cls } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, gold, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { phoneLook } from '../../render/phone-look.js';
import { dec, LANG } from '../../data/lang.js';
import { CLIMB, FALLEN, SAFE_DEPTH } from '../../data/danger.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { depthOf } from '../../session/danger-sections.js';
import { readRecords } from '../../session/hunt-records.js';
import { nameOf } from '../../session/item-sections.js';
import { deadly } from './depth-limit.js';
import { lastRow } from './hunt-facts.js';
import { linesOf, landing, entryBonus, kitExample } from '../depth-math.js';
import { ROWS, times, ofDepths, featuredSprite, depthTip, tipCard, tipRow, barHtml, mountBar, marksOf, modeBest, HALVES, landingRows } from './depth-bits.js';
import { drawScene, sceneFit, drawSpread, drawCurve, drawLines, columnTop, lineX, segAt } from './depth-scene.js';
import { showHtml, hideTip } from './item-tip.js';

const LEAVES = Object.freeze([['rewards', 'depth.tab_rewards'], ['moves', 'depth.tab_moves'], ['records', 'depth.tab_records']]);
/* a ground too low to show a hero 5 Levels under it borrows this one for the example */
const EXAMPLE = 'bellstone_cut';
const TAG = 40;   // a curve tag's room, in screen px
const KEPT = 5;   // the recent hunts the server answers a kind

const head = (words, note) => '<h4 class="dg-h"><span>' + esc(words) + '</span>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</h4>';
const para = (words, c = '') => '<p' + (c ? ' class="' + c + '"' : '') + '>' + esc(words) + '</p>';
const line = (label, value) => '<div class="dg-row"><span>' + esc(label) + '</span><i></i><b>' + esc(value) + '</b></div>';
/* a table's rows of cells: [words, class]; the first row is its heads */
const table = (rows, c = '') => '<div class="dg-t ' + c + '" role="table">' + rows.map((r, i) => '<div class="dg-tr" role="row">' + r.map(([w, k = ''], j) => '<span role="' + (i ? j ? 'cell' : 'rowheader' : 'columnheader')
  + '" class="' + (i ? '' : 'is-h ') + (j ? '' : 'is-l ') + k + '">' + esc(String(w)) + '</span>').join('') + '</div>').join('') + '</div>';
const span = (/** @type {number[]} */ [a, b]) => (a === b ? String(a) : a + '–' + b);

/* a book shorter than LOW px stands over a running fight at 1366 x 768 (data-size low); AXIS the columns' tags over them and the Depths' line under them */
const LOW = 440, AXIS = 42, PAGE = 560;   // PAGE: the height a phone's one long page draws its pictures for

/* a page longer than the book ends on a whole row, with the arrow of the ground's own page (hunt-facts.js) at its foot; data-hs-ends: the window leaves its end alone */
const LEAF = '<div class="dg-leaf" data-hs-ends></div><button type="button" class="hf-more dg-more" aria-label="' + esc(t('depth.scroll_down')) + '"><i aria-hidden="true"></i></button>', ARROW = 14;
function leafEnds(leaf) { cls(leaf, 'is-more', leaf.scrollHeight > leaf.clientHeight + 2); cls(leaf, 'is-end', leaf.scrollTop + leaf.clientHeight >= leaf.scrollHeight - 2); }
function cutLeaf(leaf) {
  leaf.style.maxHeight = '';
  const end = leaf.scrollHeight > leaf.clientHeight + 2 ? lastRow(leaf, leaf.clientHeight - ARROW, leaf.getBoundingClientRect().top - leaf.scrollTop) : 0;
  if (end) leaf.style.maxHeight = Math.ceil(end) + 'px';
  leaf.nextElementSibling.style.left = leaf.offsetLeft + (leaf.offsetWidth >> 1) - 10 + 'px';
  leafEnds(leaf);
}

/* the open book's two leaves laid on its drawn spread; answers a leaf's width */
function spread(book, leaves, w, h, tab) {
  const cv = book.firstElementChild;
  if (cv.width * 2 !== w || cv.height * 2 !== h || !cv.dgAt) cv.dgAt = drawSpread(cv, w, h);
  /* a column of whole segments (20 of them, at two screen px an art px) where the page is a sliver short of it */
  const at = cv.dgAt, room = Math.min(at.mid - at.x0 - 38, at.x1 - at.mid - 44) & ~1, wide = room % 40 > 27 ? room - room % 40 + 40 : room;
  [at.x0 + 16, at.mid + 26].forEach((x, i) => { Object.assign(leaves[i].style, { left: x + 'px', width: wide + 'px', top: at.y0 + 14 + 'px' }); if (leaves[i].dgTab !== tab) { leaves[i].scrollTop = 0; leaves[i].dgTab = tab; } });
  return wide;
}

/* ── THE BOOK ── */
export function patchGuide(root, ctx, sc, v) {
  const cols = root.querySelector('.hw-hunts-cols');
  let el = cols.querySelector('.dg');
  if (!v) { if (el) { el.remove(); hideTip(ctx.doc); } return; }
  const born = !el;
  if (!el) {
    el = element(ctx.doc, '<section class="dg" aria-label="' + esc(t('depth.guide')) + '"><div class="dg-tabs" role="tablist"></div>' + IK.btn(t(phoneLook(ctx.doc) ? 'controls.close' : 'depth.back'), { act: 'depth-map', cls: 'dg-back' }) + '<div class="dg-book"><canvas aria-hidden="true"></canvas>' + LEAF + LEAF + '</div></section>');
    for (const more of el.querySelectorAll('.dg-more')) {
      const leaf = more.previousElementSibling;
      leaf.addEventListener('scroll', () => leafEnds(leaf), { passive: true });
      more.addEventListener('click', () => leaf.scrollTo({ top: leaf.classList.contains('is-end') ? 0 : leaf.scrollTop + leaf.clientHeight - 40, behavior: 'smooth' }));
    }
    cols.append(el);
  }
  const tab = LEAVES.some(([k]) => k === sc.gtab) ? sc.gtab : 'rewards', book = el.querySelector('.dg-book'), page = phoneLook(ctx.doc), w = book.clientWidth & ~1, h = page ? PAGE : book.clientHeight & ~1;   // a phone reads both leaves down one page
  cls(el, 'is-page', page);
  if (w < 300 || h < 200) return;
  const hunt = v.r.hunt, sprite = tab === 'rewards' ? featuredSprite(ctx.doc, hunt, () => ctx.refresh('hunts')) : null;
  if (tab === 'records') askRecords(sc, ctx, hunt);
  const recent = sc.records && sc.records.hunt === hunt ? sc.records.rows : undefined;
  const sig = JSON.stringify([tab, hunt, w, h, !!sprite, v.risk, v.f.levels, v.f.start, v.f.last, v.f.deep, v.f.live, sc.cmp, sc.stat, v.bests && v.bests.grounds[hunt], recent, LANG()]);
  if (el.getAttribute('data-sig') === sig) return;
  attr(el, 'data-sig', sig);
  el.querySelector('.dg-tabs').innerHTML = LEAVES.map(([k, words]) => '<button type="button" role="tab" class="dg-tab" data-hs-act="depth-tab" data-tab="' + k + '" aria-selected="' + (k === tab) + '">' + esc(t(words)) + '</button>').join('');
  const leaves = el.querySelectorAll('.dg-leaf');
  let wide = w;
  if (page) { if (book.dgTab !== tab) book.scrollTop = 0; book.dgTab = tab; } else wide = spread(book, leaves, w, h, tab);
  attr(el, 'data-size', h > 900 ? 'big' : h > 660 ? 'large' : h < LOW ? 'low' : null);
  const o = { ctx, sc, v, hunt, w: wide, h: page ? h : h - book.firstElementChild.dgAt.y0 - 40, big: h > 900, sprite, recent, again: () => patchGuide(root, ctx, sc, v) };
  ({ rewards: rewardsLeaf, moves: movesLeaf, records: recordsLeaf })[tab](leaves[0], leaves[1], o);
  if (!page) leaves.forEach(cutLeaf);
  if (born) el.querySelector('.dg-tab[aria-selected="true"]').focus({ preventScroll: true });
}

/* ── DEPTH & REWARDS ── */
const partyWords = (f) => { const lo = Math.min(...f.levels), hi = Math.max(...f.levels), n = f.levels.length; return t(n === 1 ? 'depth.for_one' : lo === hi ? 'depth.for_same' : 'depth.for_party', { n, lo, hi }); };

function rewardsLeaf(L, R, o) {
  const { f } = o.v, art = Math.max(68, Math.min(o.big ? 230 : 120, Math.floor((o.h - (o.h > 620 ? 345 : 268)) / 2))) * 2, three = [1, 10, f.of];
  L.innerHTML = head(t('depth.head'), o.v.r.name) + para(t('depth.about', { n: SAFE_DEPTH })) + '<canvas class="dg-scene" role="img" aria-label="' + esc(t('depth.scene_aria', { ground: o.v.r.name, of: f.of })) + '"></canvas>'
    + table([[[t('hud.depth')], ...three.map((d) => [d])], ...ROWS.map(([label, k]) => [[t(label)], ...three.map((d, i) => [times(f.factors[k][d - 1]), i < 2 ? '' : k === 'pack' ? 'is-foe' : 'is-good'])])], 'is-three') + para(partyWords(f), 'dg-fine');
  const cv = L.querySelector('.dg-scene');
  /* a picture of another size comes after its page is drawn (a browser window made larger): it is painted as it comes, the page itself has nothing new */
  const paint = () => {
    drawScene(cv, sceneFit(o.w, art, o.big ? [2, 3] : [2]), { hunt: o.hunt, sprite: o.sprite, pay: three.map((d) => f.factors.loot[d - 1]), after: () => { if (cv.isConnected) paint(); } });
    /* the smallest picture is a sliver wider than a short World's page: the way in gives up what does not fit, never the third floor */
    const cut = parseFloat(cv.style.width) > o.w;
    cls(cv, 'is-cut', cut);
    if (cut) cv.style.width = o.w + 'px';
  };
  paint();
  L.querySelector('.is-three').style.width = cv.style.width;
  compare(R, o);
}

/* red where the enemies grow, green where the rewards do, and the other way about for a shallower Depth */
const tone = (k, up) => (up === 0 ? '' : (k === 'pack') === (up > 0) ? 'is-foe' : 'is-good');

function compare(R, o) {
  const { f } = o.v, { sc } = o, [a, b] = (sc.cmp || (sc.cmp = [1, f.of])).map((d) => Math.min(d, f.of)), stat = ROWS.some((r) => r[1] === sc.stat) ? sc.stat : 'xp', row = ROWS.find((r) => r[1] === stat);
  const go = (cmp, next) => { sc.cmp = cmp; sc.stat = next; o.again(); };
  R.innerHTML = head(t('depth.compare'), t('depth.preview_only')) + [a, b].map((d) => '<b class="dg-at">' + esc(t('depth.at_of', { n: d, of: f.limit })) + '</b>' + barHtml('is-paper')).join('')
    + table([[[t('hud.depth')], [a], [b], [t('depth.change')]], ...ROWS.map(([label, k]) => {
      const x = f.factors[k][a - 1], y = f.factors[k][b - 1], pct = Math.round((y / x - 1) * 100);
      return [[t(label)], [times(x)], [times(y)], [(pct > 0 ? '+' : pct < 0 ? '−' : '') + Math.abs(pct) + '%', tone(k, pct)]];
    })], 'is-pick') + head(t('depth.by_depth', { what: t(row[0]) }), t('depth.select_row')) + '<div class="dg-curve"><canvas aria-hidden="true"></canvas><div class="dg-axis"></div></div>';
  R.querySelectorAll('.dp-bar').forEach((bar, i) => mountBar(bar, { w: Math.floor(o.w / 2), of: f.of, start: [a, b][i], sel: [a, b][i], at: [a, b][i], paper: true, tip: (d) => depthTip(f, d), pick: (d) => go(i ? [a, d] : [d, b], stat) }));
  R.querySelectorAll('.dg-tr').forEach((tr, i) => {
    if (!i) return;
    attr(tr, 'tabindex', 0); attr(tr, 'aria-selected', ROWS[i - 1][1] === stat);
    const pick = () => go([a, b], ROWS[i - 1][1]);
    tr.addEventListener('click', pick);
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(); } });
  });
  curve(R.querySelector('.dg-curve'), o, { v: f.factors[stat], name: t(row[0]), foe: stat === 'pack', a, b, move: (d) => go(Math.abs(d - a) < Math.abs(d - b) ? [d, b] : [a, d], stat) });
}

/* one column a Depth: the two compared lit and labelled, any other by hover, a press moves the nearer of the two */
function curve(box, o, c) {
  const cv = box.querySelector('canvas'), low = o.h < LOW ? Math.floor((box.parentElement.clientHeight - box.offsetTop - AXIS) / 2) : 40;   // over a running fight the columns take what is left of the page, and stay whole
  const h = Math.max(20, Math.min(40, low), Math.min(170, Math.floor((o.h - (o.big ? 510 : 396)) / 2))), w = Math.floor(o.w / 2), most = Math.max(...c.v);
  let over = 0;
  const draw = () => drawCurve(cv, w, h, { v: c.v, on: [c.a, c.b], hover: over, foe: c.foe });
  draw();
  const of = c.v.length, wide = cv.width * 2 / of, mid = (d) => (d - 0.5) * wide - 1, pair = [...new Set([c.a, c.b])].sort((a, b) => a - b);
  /* each tag over its own column, held inside the page and clear of the other */
  const at = pair.map((d) => Math.max(TAG / 2, Math.min(cv.width * 2 - TAG / 2, mid(d)))), tight = pair.length > 1 ? TAG - (at[1] - at[0]) : 0;
  if (tight > 0) { at[0] = Math.max(TAG / 2, Math.min(at[0] - tight / 2, cv.width * 2 - 1.5 * TAG)); at[1] = at[0] + TAG; }
  pair.forEach((d, i) => {
    const tag = element(box.ownerDocument, '<span class="dg-tag">' + esc(times(c.v[d - 1])) + '</span>');
    const under = c.v.slice(Math.max(0, Math.floor((at[i] - TAG / 2) / wide)), Math.ceil((at[i] + TAG / 2) / wide));   // every column the tag stands over, not only its own
    tag.style.left = at[i] + 'px'; tag.style.top = ((columnTop(h, Math.max(...under) / most) - 1) * 2 - 17) + 'px'; tag.style.transform = 'translateX(-50%)';
    box.append(tag);
  });
  box.querySelector('.dg-axis').innerHTML = [...new Set([...marksOf(of), c.a, c.b])].filter((d) => d === c.a || d === c.b || ![c.a, c.b].some((q) => Math.abs(q - d) < 2))
    .map((d) => '<span class="' + (d === c.a || d === c.b ? 'is-on' : '') + '" style="left:' + mid(d) + 'px">' + d + '</span>').join('');
  const doc = box.ownerDocument, under = (e) => segAt(cv, e.clientX - cv.getBoundingClientRect().left, of);
  cv.addEventListener('pointermove', (e) => {
    const d = under(e);
    if (d === over) return;
    over = d; draw();
    const html = tipCard(t('depth.at_of', { n: d, of }), c.name, tipRow(t('depth.tip_sub'), times(c.v[d - 1])));
    showHtml(doc, cv, html, () => html);
  });
  cv.addEventListener('pointerleave', () => { over = 0; draw(); hideTip(doc); });
  cv.addEventListener('click', (e) => { hideTip(doc); c.move(under(e)); });
}

/* ── PROGRESSION & DEATH ── */
function movesLeaf(L, R, o) {
  const deep = o.v.f.of > SAFE_DEPTH, pct = (n) => dec(n) + '%', on = (id) => ((id === 'bold') === deep ? 'is-on' : ''), name = (words) => t(words, { n: SAFE_DEPTH });
  L.innerHTML = head(t('depth.advancing')) + para(t('depth.advancing_1')) + head(t('depth.retreating')) + para(t('depth.retreating_1', { n: CLIMB.coolPulls })) + head(t('depth.returning')) + para(t('depth.returning_1'))
    + head(t('depth.resulting'), o.v.r.name) + table([['depth.from', 'depth.to_retreat', 'depth.to_death', 'depth.to_next'].map((k) => [t(k)]), ...landingRows(o.v.f.of).map((d) => { const to = landing(o.hunt, d); return [[t('depth.at', { n: d })], [span(to.back)], deadly(d) ? [span(to.dead), 'is-foe'] : ['–'], [to.next]]; })], 'is-four');
  R.innerHTML = head(t('depth.limit'), t('depth.lowest')) + HALVES.map(([id, words]) => { const l = linesOf(id);
    return '<div class="dg-lines ' + on(id) + '"><b>' + esc(name(words)) + '</b><div><canvas aria-hidden="true"></canvas><p>' + [l.retreat, l.advance].map((n) => '<span data-pct="' + n + '">' + pct(n) + '</span>').join('') + '</p></div></div>'; }).join('')
    + '<p class="dg-key">' + ['retreat', 'hold', 'advance'].map((k) => '<span class="is-' + k + '">' + esc(t('depth.key_' + k)) + '</span>').join('') + '</p>'
    + table([[[''], ...HALVES.map(([id, words]) => [name(words), on(id)])], [[t('depth.tank_advances')], ...HALVES.map(([id]) => [pct(linesOf(id).tankAdvance), on(id)])], [[t('depth.tank_retreats')], ...HALVES.map(([id]) => [pct(linesOf(id).tankRetreat), on(id)])],
      [[t('depth.death_risk')], [t('depth.risk_none'), on('steady')], [t('depth.possible'), 'is-foe ' + on('bold')]]], 'is-risks')
    + para(name('depth.about_past'))
    + '<div class="dg-warn"><b>' + esc(t('depth.bold_head')) + '</b><p>' + esc(t('depth.bold_1', { minutes: FALLEN.backS / 60, drop: FALLEN.limitDrop, safe: SAFE_DEPTH })) + '</p></div>';
  R.querySelectorAll('.dg-lines').forEach((el, i) => {
    const l = linesOf(HALVES[i][0]), w = Math.floor(el.lastElementChild.clientWidth / 2);
    drawLines(el.querySelector('canvas'), w, l);
    for (const s of el.querySelectorAll('span')) s.style.left = lineX(w, Number(s.getAttribute('data-pct'))) * 2 + 'px';
  });
}

/* ── STRATEGY & RECORDS ── */
function askRecords(sc, ctx, hunt) {
  /* asked once an opening of the guide, and for each ground it is read on */
  if (sc.records && sc.records.hunt === hunt) return;
  sc.records = { hunt, rows: undefined };
  readRecords(ctx.account, ctx.character, hunt).then((rows) => { if (sc.records && sc.records.hunt === hunt) { sc.records.rows = rows || null; ctx.refresh('hunts'); } });
}

function recordsLeaf(L, R, o) {
  const { f, r, bests } = o.v, own = kitExample(o.hunt), eg = own || kitExample(EXAMPLE), egHunt = own ? o.hunt : EXAMPLE, bonus = eg ? [0, 5, 10].map((n) => entryBonus(egHunt, n)).filter(Boolean) : [];
  const got = (n) => [n ? t('depth.plus', { pct: n }) : t('depth.none'), n ? 'is-good' : ''];
  L.innerHTML = head(t('depth.weakest')) + para(t('depth.weakest_1')) + head(t('depth.wisely')) + para(t('depth.wisely_1'))
    + (eg ? head(t('depth.above')) + line(t('depth.above_low'), t('depth.above_low_is')) + line(t('depth.above_weak'), t('depth.above_weak_is'))
      + para(t('depth.above_eg', { level: eg.level, ground: own ? r.name : HUNT_INDEX[EXAMPLE].name, lo: eg.lo, hi: eg.hi, ok: eg.ok, low: eg.low, pct: eg.pct })) + para(t('depth.above_bonus'))
      + table([['depth.hero_level', 'depth.bonus_xp', 'depth.bonus_gold'].map((k) => [t(k)]), ...bonus.map((b) => [[t('hunting.level', { level: b.level })], got(b.xp), got(b.gold)])], 'is-bonus') : '');
  const { mode, best } = modeBest(bests && bests.grounds[o.hunt], f.levels.length > 1), list = (o.recent || []).filter((x) => x.mode === mode).slice(0, KEPT), dash = '–';
  const facts = [[f.live ? 'depth.now' : 'depth.last', f.last && ofDepths(f.last, f.limit)], ['depth.best_xp', best && best.xpH > 0 && whole(best.xpH)], ['depth.deep', f.deep && ofDepths(f.deep, f.limit)], ['depth.best_profit', best && best.balanceH > 0 && gold(best.balanceH)], ['depth.start', ofDepths(f.start, f.limit)]];
  const counted = list.filter((x) => x.xpH !== null), top = (k) => Math.max(...counted.map((x) => (x[k] === null ? -Infinity : x[k]))), at = (step) => { const d = depthOf(o.hunt, step); return d ? d.depth : dash; };
  const cell = (x, words, k) => [words, x.xpH === null ? 'is-off' : k && x[k] !== null && x[k] === top(k) ? 'is-top' : ''];
  R.innerHTML = head(t('depth.records'), t(mode === 'party' ? 'depth.who_party' : 'depth.who_solo', { name: nameOf(o.ctx.character) || t('away.your_hero') }))
    + '<div class="dg-facts">' + facts.filter((x) => x[1]).map(([k, say]) => line(t(k), say)).join('') + '</div>'
    + (list.length ? head(t('depth.recent'), counted.length > 1 ? t('depth.marked') : '') + table([['depth.col_duration', 'depth.col_final', 'depth.col_deep', 'depth.col_xp', 'depth.col_profit'].map((k) => [t(k)]),
      ...list.map((x) => [cell(x, shortTime(x.ms)), cell(x, at(x.end)), cell(x, at(x.deep), 'deep'), cell(x, x.xpH === null ? dash : whole(x.xpH), 'xpH'), cell(x, x.profitH === null ? dash : whole(x.profitH), 'profitH')])], 'is-log')
      : para(t(o.recent === undefined ? 'depth.loading' : 'depth.no_records'), 'dg-fine'))
    + head(t('depth.qualifying')) + para(t('depth.qualifying_1')) + head(t('depth.ideal')) + para(t('depth.ideal_1'));
}
