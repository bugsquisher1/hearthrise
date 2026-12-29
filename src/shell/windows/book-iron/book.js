// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/book.js — THE BOOK AND BESTIARY (?ui=iron; the owner-approved open book, 2026-12-22): one volume, its sections on
// tabs over the boards, an index down the left margin, two pages, and the ribbons of the creatures a player has bookmarked. ../wiki.js opens it.
//
//   patchBook(host, ctx)                       drawn again only when what a page says has changed; the index apart from the pages, so a search
//                                              being typed redraws nothing else
//   actBook(ctx, host, action, ev, el)         every press: a page, a tab, Back, a fold, a bookmark, the page arrows
//
// Kills, finds, chapters, titles and Level are the server's (./model.js recordOf); catalogue facts are the engine's. ONE press asks the server for
// anything: Claim Title, on a creature whose Slayer rank this hero has reached (hr_title_buy). The one thing kept here is
// the bookmarks, a display preference in the residue (`bookMarks`, one list for every hero: shared-view.js). A page's own art is asked for as it opens.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { element, attr } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { LANG } from '../../../data/lang.js';
import { IK } from '../../../render/iron-kit.js';
import { sharedView, setSharedView } from '../../../session/shared-view.js';
import { buyTitle, wearTitle } from '../../../session/title-intents.js';
import { runIntent } from '../../intent-words.js';
import { redrawn, trimEnds } from '../../window-fit.js';
import { MASTERY } from '../../../data/mastery.js';
import { slayerTitleId } from '../../../data/slayer-titles.js';
import { hideTip } from '../item-tip.js';
import { phoneLook } from '../../../render/phone-look.js';
import { drawBook, turnLeaf } from './binding.js';
import { setPictures } from './marks.js';
import { ink, hover, tipCard, tipRow } from './bits.js';
import { library, LISTS, SECTIONS, TARGETS, isDepthPage, isGuidePage, recordOf, recordKey } from './model.js';
import { want, headOf } from './pictures.js';
import { contents, PAGE_NAME } from './contents.js';
import { creaturePage } from './page-creature.js';
import { groundPage } from './page-ground.js';
import { depthPage, standing, standingKey } from './page-depth.js';
import { targetsPage } from './page-targets.js';
import { itemPage } from './page-item.js';
import { storyPage, skillPage, wordsPage, traitsPage, ladderOf, armsOf, storyGround } from './page-reading.js';
import { formulaPage } from './page-formula.js';
import { collectionPage } from './page-collection.js';
import { ALL_FINDS, shelfIds } from './collection.js';
import { whileOpen } from '../../while-open.js';

const PAGES = Object.freeze({ bestiary: creaturePage, collection: collectionPage, grounds: (k, L, R, o) => (o.id === TARGETS ? targetsPage : isDepthPage(o.id) ? depthPage : groundPage)(k, L, R, o), items: itemPage, chronicle: storyPage, skills: skillPage, glossary: wordsPage, traits: traitsPage, formulas: formulaPage });
export const MARKS_MAX = 5;
const NARROW = 1300, SHORT = 690;   // a book under this wide or this tall is set smaller (a 1366 x 768 World)
const HALF = 1000, HALF_L = 0.46;   // a half-screen page: the spine stands where the index leaves the left page this share of the room for words, and lists run in one column
const LEAST_W = 700, LEAST_H = 180;   // under this it is not laid out: its window is still opening. A hunt at 1366 x 641 leaves it 280 (H170: it kept its first size, over the bar)
const FIRST = Object.freeze({ bestiary: 'gray_wolf', collection: ALL_FINDS, grounds: 'mill_cellar', formulas: 'blow' });
/* how long the pages wait for the server's first word on this hero before they are shown without it */
const PATIENCE_MS = 6000;

const SCRATCH = new WeakMap();
const NOBODY = {};
function scratchOf(cs) {
  const key = cs || NOBODY;
  if (!SCRATCH.has(key)) SCRATCH.set(key, { sec: 'bestiary', pick: {}, q: '', past: [], shut: null, hl: '', rank: 1, sort: 'chance', full: null, since: Date.now(), turn: 0, look: false, led: new Set(), pending: false, msg: '', claim: null, list: true });
  return SCRATCH.get(key);
}
const listOf = (sec) => (sec === 'collection' ? shelfIds() : LISTS[sec]());
const pickOf = (sc, sec = sc.sec) => { const l = listOf(sec), id = sc.pick[sec] || FIRST[sec]; return l.includes(id) ? id : l[0]; };
export const marksOf = (cs) => { const v = cs ? sharedView(cs, 'bookMarks') : null; return ((v && v.ids) || []).filter((id) => library().creatures.has(id)); };
const keepMarks = (cs, ids) => { if (cs) setSharedView(cs, 'bookMarks', { ids }); };

function open(sc, sec, id, /** @type {{ hl?: string, back?: boolean }} */ o = {}) {
  const from = sc.sec, was = pickOf(sc), order = SECTIONS.indexOf(sec) - SECTIONS.indexOf(from), l = listOf(sec), next = l.includes(id) ? id : pickOf(sc, sec);
  if (sec === from && next === was) { sc.hl = o.hl || ''; return; }
  if (!o.back) sc.past.push([from, was]);
  sc.turn = sec === from ? (l.indexOf(next) >= l.indexOf(was) ? 1 : -1) : order >= 0 ? 1 : -1;
  Object.assign(sc, { sec, hl: o.hl || '', full: null });
  sc.pick[sec] = next;
  if (sec === 'bestiary' && sc.shut) sc.shut.delete(library().creatures.get(next).homes[0].hunt);
}

/* the grounds folded in the index at first: all but the picked creature's and those near this hero's Level */
const NEAR = 3;
function foldsFor(level, id) {
  const mine = library().creatures.get(id).homes[0].hunt;
  return new Set([...library().grounds.values()].filter((g) => g.id !== mine && level !== null && (g.band[0] > level + NEAR || g.band[1] < level - 3 * NEAR)).map((g) => g.id));
}

/* ── THE WINDOW ── */
function skeleton(doc) {
  const el = element(doc, '<section class="bk" aria-label="' + esc(t('book.name')) + '"><header class="bk-top"><div class="bk-tabs" role="tablist">'
    + SECTIONS.map((s) => '<button type="button" role="tab" class="bk-press bk-tab" data-hs-act="bk-tab" data-sec="' + s + '">' + esc(t('book.sec_' + s)) + '</button>').join('') + '</div>'
    + IK.btn(t('book.back'), { act: 'bk-back', cls: 'bk-back' }) + IK.search({ placeholder: t('book.search'), label: t('book.search'), attrs: { 'data-hs-act': 'bk-find', maxlength: 40 } }) + '</header>'
    + '<div class="bk-pages"><canvas aria-hidden="true"></canvas><nav class="bk-index"></nav><div class="bk-spread"><article class="bk-leaf"></article><article class="bk-leaf"></article></div><div class="bk-foot"></div><div class="bk-foot is-right"></div>'
    + '<button type="button" class="bk-press bk-more" data-hs-act="bk-more" data-leaf="0"></button><button type="button" class="bk-press bk-more" data-hs-act="bk-more" data-leaf="1"></button><div class="bk-ribbons"></div></div><p class="bk-wait"></p></section>');
  setPictures(doc, el);
  escapes(doc, el);
  const more = el.querySelectorAll('.bk-more');
  el.querySelectorAll('.bk-leaf').forEach((leaf, i) => { attr(more[i], 'aria-label', t('book.more')); leaf.addEventListener('scroll', () => { more[i].hidden = !(leaf.scrollHeight - leaf.clientHeight - leaf.scrollTop > 8); }); });
  return el;
}

/* Escape answers the open question (which bookmark to replace) with Cancel; the next one closes the Book */
function escapes(doc, el) {
  whileOpen(el, doc, 'keydown', (e) => {
    const no = e.key === 'Escape' ? el.querySelector('.bk-swap > .hh-tool') : null;
    if (no) { e.preventDefault(); e.stopPropagation(); no.click(); }
  });
}

/* a phone held upright: one page at a time, the section's list or what was picked in it (is-list), both leaves in one column that scrolls */
const LEAST_ONE = 260, LEAST_ONE_H = 120;
const oneLeaf = (doc, w) => w >= LEAST_ONE && w < LEAST_W && phoneLook(doc);
function layOne(el, w, h) {
  const at = drawBook(el.ownerDocument, el.querySelector('.bk-pages > canvas'), w, h, { one: true, gilt: el.bkGilt }), wide = (at.x1 - at.x0 - 28) & ~1;
  for (const e of el.querySelectorAll('.bk-index, .bk-leaf, .bk-foot, .bk-ribbons')) e.removeAttribute('style');
  el.classList.remove('is-narrow'); el.classList.add('is-short', 'is-half');
  return { ...at, w: wide, rw: wide, short: true, half: true, book: [w, h, 0] };
}

/* where everything lies on a book w x h, in screen px */
function layOut(el, w, h) {
  const narrow = w < NARROW, short = h < SHORT, half = w < HALF, index = half ? 192 : narrow ? 216 : 256, [far, near, near2, edge] = half ? [10, 18, 26, 42] : narrow ? [14, 26, 26, 42] : [24, 34, 36, 62];
  const mid = half ? 32 + index + far + near + Math.round((w - 56 - index - far - near - near2 - edge) * HALF_L) : 0;
  const at = drawBook(el.ownerDocument, el.querySelector('.bk-pages > canvas'), w, h, { index, mid, gilt: el.bkGilt });
  const [L, R] = el.querySelectorAll('.bk-leaf'), [lf, rf] = el.querySelectorAll('.bk-foot'), more = el.querySelectorAll('.bk-more'), put = (e, s) => Object.assign(e.style, Object.fromEntries(Object.entries(s).map(([a, v]) => [a, v + 'px'])));
  const top = at.y0 + (short ? 12 : 18), foot = at.y1 - (short ? 29 : 34), x = at.ix + index + far, wide = (at.mid - x - near) & ~1, x2 = at.mid + near2, wide2 = at.x1 - at.mid - edge;
  put(el.querySelector('.bk-index'), { left: at.ix, top: at.y0 + 8, width: index - 4, height: at.y1 - at.y0 - 16 });
  put(L, { left: x, top, width: wide, height: foot - top }); put(R, { left: x2, top, width: wide2, height: foot - top });
  /* clear of the gold band round a mastered page, and of its corner */
  const low = el.bkGilt ? foot - 1 : foot + 4;
  put(lf, { left: x, top: low, width: wide }); put(rf, { left: x2, top: low, width: wide2 - (el.bkGilt ? 16 : 0) });
  put(more[0], { left: x + wide - 22, top: foot + 5 }); put(more[1], { left: x2, top: foot + 5 });
  put(el.querySelector('.bk-ribbons'), { left: at.x1 - 4, top: at.y0 + 34 });
  el.classList.toggle('is-narrow', narrow); el.classList.toggle('is-short', short); el.classList.toggle('is-half', half);
  return { ...at, w: wide, rw: wide2, short, half, book: [w, h, index] };
}

export function patchBook(host, ctx) {
  const doc = ctx.doc, sc = scratchOf(ctx.character);
  let el = host.querySelector('.bk');
  if (!el) { el = skeleton(doc); host.replaceChildren(el); sc.past = []; sc.look = true; }
  wishes(ctx, sc);
  const again = () => { if (host.isConnected) patchBook(host, ctx); };
  const rec = recordOf(ctx, again), box = el.querySelector('.bk-pages'), w = box.clientWidth & ~1, h = box.clientHeight & ~1;
  const one = oneLeaf(doc, w);
  if ((w < LEAST_W && !one) || h < (one ? LEAST_ONE_H : LEAST_H)) return;
  const waiting = rec.waiting && Date.now() - sc.since < PATIENCE_MS;
  el.classList.toggle('is-waiting', waiting);
  el.querySelector('.bk-wait').textContent = waiting ? t('controls.loading') : '';
  if (waiting) return;
  if (sc.look) lead(sc, rec);
  const id = pickOf(sc);
  if (!sc.shut) sc.shut = foldsFor(rec.level, pickOf(sc, 'bestiary'));
  const drawn = want(doc, artFor(sc.sec, id), again), marks = marksOf(ctx.character), size = w + 'x' + h, gilt = sc.sec === 'bestiary' && rec.rank(id) >= MASTERY.length;
  if (el.bkSize !== size || el.bkGilt !== gilt) { el.bkGilt = gilt; el.bkSize = size; el.classList.toggle('is-one', one); el.bkAt = (one ? layOne : layOut)(el, w, h); }
  el.classList.toggle('is-list', one && sc.list);
  const base = [size, sc.sec, id, recordKey(rec), LANG()], o = { sec: sc.sec, id, rec, marks, q: sc.q, shut: sc.shut, hl: sc.hl, rank: sc.rank, sort: sc.sort, full: !!sc.full, busy: sc.pending, said: sc.claim === id ? sc.msg : '', at: sc.sec === 'grounds' && isDepthPage(id) ? standing(ctx.character) : null, ...el.bkAt };
  const pageKey = JSON.stringify([base, drawn, marks, sc.hl, sc.rank, sc.sort, sc.full, sc.past.length, sc.list, o.busy, o.said, o.at && standingKey(o.at)]), indexKey = JSON.stringify([base, sc.q, [...sc.shut]]);
  if (el.bkPage === pageKey && el.bkIndex === indexKey) return;
  const held = heldBy(el), k = ink(doc);
  if (el.bkIndex !== indexKey) { drawIndex(k, el, o, el.bkAsk !== size + sc.sec + sc.q); el.bkIndex = indexKey; el.bkAsk = size + sc.sec + sc.q; }
  /* fitted at once: the window's own pass comes a moment later, and a cut row would show until then */
  if (el.bkPage !== pageKey) { drawPages(k, el, sc, o); el.bkPage = pageKey; trimEnds(el.closest('.hs-win')); }
  if (sc.turn && el.bkShown && !one) turnLeaf(doc, box, el.bkAt, sc.turn);
  sc.turn = 0; el.bkShown = true;
  if (held && !doc.activeElement?.closest('.bk')) { const to = el.querySelector(held); if (to) to.focus({ preventScroll: true }); }
}

/* a link into the Book (goto.js): its section, and the page it names there; one Trait names its slot's page */
function wishes(ctx, sc) {
  const tab = ctx.wm && ctx.wm.takeTab ? ctx.wm.takeTab('wiki') : null, find = ctx.wm && ctx.wm.takeFind ? ctx.wm.takeFind('wiki') : null;
  /* a window already open is told its section a moment before the page in it (window-manager.js goTo): one turn, not two */
  const sec = tab === 'words' ? 'glossary' : tab || (find ? sc.sec : null);
  if (!sec || !PAGES[sec]) return;
  const trait = sec === 'traits' && find ? library().traits.find((x) => x.id === find) : null;
  sc.q = ''; sc.look = false; sc.list = !find;
  open(sc, sec, trait ? trait.slot : find, { hl: trait ? trait.id : '', back: !tab });
}

/* the Book's icon says a Slayer title waits (widgets/iron-slayer.js): opened from it, the Book stands at that creature's page, once a title */
function lead(sc, rec) {
  sc.look = false;
  const id = rec.ready.find((c) => !sc.led.has(c));
  if (!id) return;
  sc.led.add(id); sc.list = false;
  open(sc, 'bestiary', id, { back: true }); sc.turn = 0;
}

/** The art the open page draws. @returns {{ ids?: readonly any[], hunt?: any, items?: readonly any[] }} */
function artFor(sec, id) {
  if (sec === 'bestiary') return { ids: [id] };
  if (sec === 'grounds' && isGuidePage(id)) return {};
  if (sec === 'grounds') return { ids: library().grounds.get(id).creatures, hunt: id };
  if (sec === 'chronicle') return library().creatures.has(id) ? { ids: [id] } : { hunt: storyGround(id) };
  return sec === 'skills' ? { ids: ladderOf(id), items: armsOf(id) } : {};
}

/* the pressed thing is drawn anew: the same press takes the focus back */
function heldBy(el) {
  const a = el.ownerDocument.activeElement, b = a && a.closest ? a.closest('.bk [data-hs-act]') : null;
  if (!b || b.getAttribute('data-hs-act') === 'bk-find') return null;
  return ['data-hs-act', 'data-sec', 'data-pick', 'data-by', 'data-rank'].filter((n) => b.hasAttribute(n)).map((n) => '[' + n + '="' + b.getAttribute(n) + '"]').join('');
}

function drawIndex(k, el, o, fresh) {
  const box = el.querySelector('.bk-index'), top = box.scrollTop;
  box.replaceChildren();
  contents(k, box, o);
  box.scrollTop = fresh ? 0 : top;
  const on = box.querySelector('.bk-entry-row.is-on');   // the open page's row, never a lit kill mark
  if (on && (on.offsetTop < box.scrollTop + 28 || on.offsetTop > box.scrollTop + box.clientHeight - 44)) box.scrollTop = Math.max(0, on.offsetTop - Math.round(box.clientHeight * 0.4));
}

function drawPages(k, el, sc, o) {
  const [L, R] = el.querySelectorAll('.bk-leaf'), [lf, rf] = el.querySelectorAll('.bk-foot'), list = listOf(o.sec), i = list.indexOf(o.id), same = el.bkTurned === o.sec + o.id;
  hideTip(k.doc);
  for (const b of el.querySelectorAll('.bk-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-sec') === (o.sec === 'items' ? 'bestiary' : o.sec)));
  const tops = [L.scrollTop, R.scrollTop];
  /* a page is measured at its full height as it is drawn (window-fit.js ends it on a whole row afterwards) */
  for (const p of [L, R]) { p.replaceChildren(); p.classList.remove('is-gilt', 'is-tight', 'is-tighter', 'is-tightest'); p.style.maxHeight = ''; redrawn(p); }
  el.classList.toggle('is-gilt', !!el.bkGilt);
  PAGES[o.sec](k, L, R, o);
  [L, R].forEach((p, n) => { p.scrollTop = same ? tops[n] : p.scrollTop; p.dispatchEvent(new (k.doc.defaultView.Event)('scroll')); });
  if (el.classList.contains('is-one') && !(same && el.bkList === sc.list)) {
    const all = el.querySelector('.bk-spread'), on = all.querySelector('.bk-entry.is-on');   // the word that was picked, or the page's top
    all.scrollTop = 0;
    if (on) all.scrollTop = Math.max(0, on.getBoundingClientRect().top - all.getBoundingClientRect().top - 8);
  }
  el.bkList = sc.list;
  el.bkTurned = o.sec + o.id;
  const step = (by, words) => { const to = list[i + by], b = k.act(k.el('button', 'bk-step' + (by < 0 ? ' is-back' : '')), 'bk-step', { by }); attr(b, 'aria-label', t(words)); b.disabled = !to; return b; };
  const n = o.sec === 'bestiary' && o.rec.log ? t('book.discovered_n', { n: whole(list.filter(o.rec.known).length), of: whole(list.length) }) : o.sec === 'chronicle' ? t('book.unlocked_n', { n: whole(o.rec.story.found), of: whole(list.length) }) : '';
  lf.replaceChildren(step(-1, 'book.previous'), k.el('span', '', n));
  rf.replaceChildren(k.el('span', '', o.sec === 'glossary' ? '' : t('book.page_n', { n: whole(i + 1), of: whole(list.length) })), step(1, 'book.next'));
  el.querySelector('.bk-back').disabled = !sc.past.length && (sc.list || !el.classList.contains('is-one'));
  ribbons(k, el, sc, o);
}

/* ── BOOKMARKS ── */
function ribbons(k, el, sc, o) {
  const box = el.querySelector('.bk-ribbons'), shown = o.sec === 'bestiary' ? o.marks : [];
  box.replaceChildren(...shown.map((id, i) => {
    const b = k.page(k.el('button', 'bk-ribbon is-' + (i % 3) + (id === o.id ? ' is-on' : ''), headOf(k.doc, id, o.rec.known(id) ? 'color' : 'blot')), 'bestiary', id), name = PAGE_NAME.bestiary(id);
    attr(b, 'aria-label', name);
    hover(b, () => tipCard(name, t('book.bookmark'), o.rec.log ? tipRow(t('book.kills'), whole(o.rec.kills(id))) : ''));
    return b;
  }));
  const was = el.querySelector('.bk-swap');
  if (was) was.remove();
  if (!sc.full || o.sec !== 'bestiary') return;
  const name = PAGE_NAME.bestiary, L = el.querySelector('.bk-leaf'), swap = k.el('div', 'bk-swap', k.head(t('book.marks_full'), MARKS_MAX + '/' + MARKS_MAX), k.note(t('book.marks_choose', { name: name(sc.full) })),
    ...o.marks.map((id) => k.act(k.el('button', 'bk-swap-row', headOf(k.doc, id, o.rec.known(id) ? 'color' : 'blot'), k.el('b', '', name(id)), k.el('span', '', t('book.replace'))), 'bk-swap', { pick: id })));
  swap.append(element(k.doc, IK.btn(t('book.cancel'), { act: 'bk-swap' })));
  Object.assign(swap.style, { left: L.offsetLeft + L.offsetWidth - 280 + 'px', top: L.offsetTop + 36 + 'px' });
  el.querySelector('.bk-pages').append(swap);
}

/* ── PRESSES ── */
export function actBook(ctx, host, action, ev, el) {
  const sc = scratchOf(ctx.character), get = (a) => el.getAttribute('data-' + a), root = host.querySelector('.bk');
  if (!root) return false;
  if (action === 'bk-find') return find(ctx, host, sc, ev, el);
  if (ev.type === 'keydown') {
    const by = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
    if (!by || action === 'bk-tab') return false;
    step(sc, by); patchBook(host, ctx); return true;
  }
  if (ev.type !== 'click') return false;
  if (action === 'bk-more') { const leaf = root.querySelectorAll('.bk-leaf')[Number(get('leaf'))]; leaf.scrollTop += Math.round(leaf.clientHeight * 0.8); return true; }
  if (action === 'bk-tab') { sc.q = ''; root.querySelector('.bk-top input').value = ''; open(sc, get('sec'), null); sc.list = true; if (root.classList.contains('is-one')) sc.past = []; }
  else if (action === 'bk-go') { open(sc, get('sec'), get('pick'), { hl: get('hl') || '' }); fromList(sc, root); }
  else if (action === 'bk-back') { const was = sc.past.pop(); if (was) open(sc, was[0], was[1], { back: true }); else sc.list = true; }
  else if (action === 'bk-step') step(sc, Number(get('by')));
  else if (action === 'bk-fold') { const id = get('pick'); if (!sc.shut.delete(id)) sc.shut.add(id); }
  else if (action === 'bk-rank') sc.rank = Number(get('rank')) || 1;
  else if (action === 'bk-sort') sc.sort = get('by');
  else if (action === 'bk-mark') mark(ctx.character, sc, get('pick'));
  else if (action === 'bk-claim' || action === 'bk-wear') { title(ctx, host, sc, get('pick'), action === 'bk-wear'); return true; }
  else if (action === 'bk-swap') { const was = get('pick'), now = sc.full; if (was && now) keepMarks(ctx.character, marksOf(ctx.character).map((id) => (id === was ? now : id))); sc.full = null; }
  else return false;
  patchBook(host, ctx);
  return true;
}

/* on a phone a page opened from the list goes Back to the list, and one opened from another page to that page */
function fromList(sc, root) {
  if (sc.list && root.classList.contains('is-one')) sc.past = [];
  sc.list = false;
}

/* the Slayer title of creature `id`: put on (`wear`), or claimed at the price every one of them has, none. The server counts the kills; the page
   changes from its envelope */
function title(ctx, host, sc, id, wear) {
  if (sc.pending) return;
  sc.claim = id;
  runIntent(sc, () => { if (host.isConnected) patchBook(host, ctx); }, () => (wear ? wearTitle(ctx.account, ctx.character, slayerTitleId(id)) : buyTitle(ctx.account, ctx.character, slayerTitleId(id), 0)), '', () => '', ctx.character);
}

function step(sc, by) { const l = listOf(sc.sec), to = l[l.indexOf(pickOf(sc)) + by]; if (to) open(sc, sc.sec, to, { back: true }); }

function mark(cs, sc, id) {
  const had = marksOf(cs);
  if (had.includes(id)) keepMarks(cs, had.filter((x) => x !== id));
  else if (had.length >= MARKS_MAX) sc.full = sc.full ? null : id;
  else keepMarks(cs, [...had, id]);
}

/* Enter opens the first find */
function find(ctx, host, sc, ev, el) {
  if (ev.type === 'keydown') {
    const first = ev.key === 'Enter' && sc.q.trim() ? host.querySelector('.bk-index .bk-entry-row') : null;
    if (first) first.click();
    return !!first;
  }
  if (sc.q !== el.value) { sc.q = el.value; patchBook(host, ctx); }
  return false;
}
