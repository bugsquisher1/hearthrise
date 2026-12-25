// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/slot-doors.js — THE SLOT LINE'S IMBUE BLOCK, CARRY OVER PAGE AND GIVE PRESS, LOADED WHEN A LINE CAN SHOW THEM
// (lane/boot-path-cut, the town's boot path, tools/build-site.mjs SITE-10).
//
// The Imbue block (./imbue-line.js) stands in the open slot's line (doll.js) and the Carry over page (./carry.js) over the window only while the
// server offers them, so a first town never carries their code. Same names and arguments as the two modules':
//   Imbue      asked for the first time a line opens on a slot an imbuement sits on while the server sends `imbues`
//   Carry over asked for the first time a line shows a free Trait piece (its Carry over press), drawn once a press opens it
//   Reroll     (./reroll.js, 1368-trait-reroll.sql) asked for once a Rare's Reroll is pressed, which opens its panel in the line
//   Cache      (./cache.js, 1438-ground-caches.sql) asked for once a cache's Open is pressed, which opens its panel under the picked line
//   Give       (./piece-give.js, 1267-piece-give.sql) asked for the first time a line shows a free piece the server says may be given
//              (its `give`); its presses are drawn once it has come, so none can be pressed before
// Until a panel has come its place says so (../../body-loader.js, asked again after a lost fetch). Every number, gate and press is the
// panel's own, unchanged: nothing here reads a price, holds a press or decides what is on.
// ════════════════════════════════════════════════════════════════════════
import { prop, text, cls } from '../../../render/paint.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';
import { imbueSectionOf } from '../../../session/item-sections.js';
import { IMBUE_RULES } from '../../../data/imbue-rules.js';
import { imbueSlotOf } from '../../imbue-words.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { actScroll } from './scroll-door.js';
import { actMold } from './mold-door.js';
export { partTypeOf } from './mold-door.js';

/* each at this module's own stamp (the site build writes one on every import), so the panel's imports are the page's own instances */
const imbue = bodyLoader(new URL('./imbue-line.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const carry = bodyLoader(new URL('./carry.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../../styles/carry.css', import.meta.url).href + new URL(import.meta.url).search, 'carry'));
const reroll = bodyLoader(new URL('./reroll.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const cache = bodyLoader(new URL('./cache.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const give = bodyLoader(new URL('./piece-give.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

/* A panel's place in the line, hidden while it shows nothing. */
const place = (name) => '<div class="' + name + '" hidden><p class="hh-empty is-on" role="status"></p></div>';
/** The Imbue block's place (doll.js slotLineHtml). */
export const imbueLineHtml = () => place('hw-imb-host');
/** The Carry over page's place, the Inventory's last child (index.js). */
export const carryHtml = () => '<div class="hw-co"><p class="hh-empty is-on" role="status"></p></div>';
/** The Reroll panel's place (doll.js slotLineHtml). */
export const rerollLineHtml = () => place('hw-reroll-host');
/** A free piece's row's place for its Give presses (doll.js pieceFitHtml, inside .hw-fit-acts). */
export const giveHtml = () => '<span class="hw-fit-give"></span>';

const repaintOf = (ctx) => () => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); };

/* The place drawn by its panel once that has come: the host to patch, or null. `want` asks for the panel, `on` shows its place. */
function drawn(line, ctx, host, want, on, door, html) {
  const el = line.querySelector('.' + host);
  if (want && !door.body) door.load(repaintOf(ctx));
  prop(el, 'hidden', !on);
  if (!on) return null;
  if (!door.body) { text(el.firstElementChild, door.words()); return null; }
  if (!el.hasAttribute('data-panel')) { el.innerHTML = door.body[html](); el.setAttribute('data-panel', ''); }
  return el;
}

/* the open slot holds an imbuement's kind (an Edge on the weapon, a Ward on the body, a Leech on the helmet) while the server sends `imbues` */
const imbueOffered = (st) => !!st.sc.slot && imbueSectionOf(st.cs) !== null && Object.keys(IMBUE_RULES).some((id) => imbueSlotOf(id) === st.sc.slot);

/** The Imbue block (imbue-line.js patchImbueLine), once it has come. */
export function patchImbueLine(line, st, ctx) {
  const on = imbueOffered(st);
  if (drawn(line, ctx, 'hw-imb-host', on, on, imbue, 'imbueLineHtml')) imbue.body.patchImbueLine(line, st, ctx);
}

/** The block's press (imbue-line.js actImbue); its buttons are drawn only once it has come. */
export function actImbue(ctx, st, action, el, repaint) {
  if (action !== 'imbue' && action !== 'imbue-more') return false;
  return imbue.body ? imbue.body.actImbue(ctx, st, action, el, repaint) : true;
}

/* A piece's Carry over pressed before the page's module came: the press, played once it comes (or the line painted again, saying it was lost).
   Whichever ask brought the panel plays it: one load is out at a time (body-loader.js), and its `then` is the one that runs. */
let owed = null;
const carryCame = (ctx) => () => { const o = owed; owed = null; if (o) o(); else if (ctx) repaintOf(ctx)(); };

/** The Carry over page (carry.js patchCarry) in `root`'s own place for it: its module asked for once the line shows a free piece; while a press holds it
    open the window shows it and nothing else (windows.css .hw-inv.is-carry). The piece gone (sold, worn) or its slot let go (a Rare opened in Storage beside it), the page goes with it. */
export function patchCarry(root, st, ctx, o) {
  const sc = st.sc, page = root.querySelector('.hw-co');
  if ((o.pieces.length > 0 || !!sc.carry) && !carry.body) carry.load(carryCame(ctx));
  if (sc.carry && (!sc.slot || !freePiecesOf(st.cs).some((p) => p.id === sc.carry))) Object.assign(sc, { carry: null, carryTo: null, carryDone: null, carryItem: false });
  const on = !!sc.carry || owed !== null;
  cls(root, 'is-carry', on);
  if (!on) return;
  if (!carry.body) { text(page.firstElementChild, carry.words()); return; }
  if (!page.hasAttribute('data-panel')) { page.innerHTML = carry.body.carryPageHtml(); page.setAttribute('data-panel', ''); }
  if (sc.carry) carry.body.patchCarry(page, st, ctx, o);
}

/** A key pressed while the page stands (carry.js keyCarry). */
export const keyCarry = (st, ev, el, repaint) => (carry.body ? carry.body.keyCarry(st, ev, el, repaint) : false);

/** The page's presses (carry.js actCarry). A piece's Carry over pressed before the page has come opens it when it comes. */
export function actCarry(st, action, el, repaint, send) {
  if (action === 'carry-piece') st.sc.reroll = null;
  if (carry.body) return carry.body.actCarry(st, action, el, repaint, send);
  if (action === 'carry-piece') {
    const piece = el.getAttribute('data-piece');
    const pressed = { getAttribute: (k) => (k === 'data-piece' ? piece : null) };
    owed = () => (carry.body ? carry.body.actCarry(st, action, pressed, repaint, send) : repaint());
    carry.load(carryCame(null));
    repaint();
  }
  return true;
}

/** The Reroll panel (reroll.js patchReroll) while a press holds it open on this slot. */
export function patchReroll(line, st, ctx, o) {
  const open = st.sc.reroll;
  if (open && open.slot !== st.sc.slot) st.sc.reroll = null;
  const on = !!st.sc.reroll;
  cls(line, 'is-reroll', on);   // ?ui=iron: the panel stands alone in the line
  if (drawn(line, ctx, 'hw-reroll-host', on, on, reroll, 'rerollLineHtml')) reroll.body.patchReroll(line, st, ctx, o);
}

/** A Rare's Reroll opens or closes its panel; the panel's own presses are reroll.js actReroll's (drawn only once it has come). */
export function actReroll(st, action, el, repaint, send) {
  const sc = st.sc;
  if (action !== 'reroll-piece') return reroll.body ? reroll.body.actReroll(st, action, el, repaint, send) : true;
  const id = el.getAttribute('data-piece');
  if (sc.pending || !id) return true;
  const was = sc.reroll && sc.reroll.id === id;
  Object.assign(sc, { reroll: was ? null : { id, slot: sc.slot }, carry: null, msg: '', msgAt: null });
  repaint();
  return true;
}

/** A free piece's Give presses (piece-give.js patchGive), once the press has come: asked for when the server says the piece may be given. */
export function patchGive(li, p, st, ctx, left) {
  if (!p || !p.give) { if (give.body) give.body.patchGive(li, p, st.sc, left, ctx.doc, give.body.friendsOf(st.account)); return; }
  if (!give.body) { give.load(repaintOf(ctx)); return; }
  give.body.patchGive(li, p, st.sc, left, ctx.doc, give.body.friendsOf(st.account));
}

/** A Give press (piece-give.js actGive); a press exists only once the module has come and drawn it. */
export function actGive(st, el, repaint, send) {
  if (give.body) return give.body.actGive(st, el, repaint, send);
  return true;
}

/** The cache panel's place, under the picked line (grid.js toolsHtml). */
export const cacheLineHtml = () => place('hw-cache-host');

/** Whether the panel stays open on `sc.cache`: the cache still in the bag (`qty`), an offer the server holds (`standing`), or the panel's own
    press still in flight or its answer not yet aged out (intent-words.js answerAges): a Keep that took the last pick says what was kept there,
    never left at "Saving…" in a closed panel (live play 2026-12-22). Pure. */
export const cacheStays = (sc, qty, standing) => !!sc.cache && (qty.has(sc.cache.id) || !!standing || (sc.msgAt === 'cache' && (sc.pending || !!sc.msg)));

/** The cache panel (cache.js patchCache) while a press holds it open; the cache gone from the bag with no offer standing, it closes. */
export function patchCacheLine(root, st, ctx) {
  const sc = st.sc;
  /* AN OFFER THE SERVER HOLDS STANDS IN VIEW, a reload or a closed panel after (blind player 2026-12-20: a paid barrel's pick was lost when its
     line left the bag): the panel's module comes with the bag, and reads the quote once a character session (cache.js standingOffer) */
  if (!cache.body) cache.load(repaintOf(ctx));
  const standing = cache.body ? cache.body.standingOffer(st, ctx) : null;
  /* the new interface has the Cache window (../cache.js): the bag only says that a paid cache's reward is still to be chosen */
  if (st.group) { sc.cache = null; prop(root.querySelector('[data-hs-act="cache-owed"]'), 'hidden', !standing); return; }
  if (!sc.cache && standing) sc.cache = { id: standing };
  if (sc.cache && !cacheStays(sc, st.qty, standing)) sc.cache = null;
  const on = !!sc.cache;
  const el = drawn(root, ctx, 'hw-cache-host', on, on, cache, 'cacheLineHtml');
  if (el) cache.body.patchCache(el.firstElementChild, st, ctx);
}

/** A cache's Open (the picked line's press, the menu's) opens or closes its panel; the panel's own presses are cache.js actCache's. */
export function actCacheDoor(st, action, el, repaint, send, id) {
  const sc = st.sc;
  if (st.group && (action === 'cache-open' || action === 'cache-owed')) {
    if (!sc.pending && st.wm) { sc.menu = null; st.wm.openTab('cache', id || 'owed'); if (st.refresh) st.refresh('cache'); }
    return true;
  }
  if (action !== 'cache-open') return cache.body ? cache.body.actCache(st, action, el, repaint, send) : true;
  if (sc.pending || !id) return true;
  const was = sc.cache && sc.cache.id === id;
  Object.assign(sc, { cache: was ? null : { id }, menu: null, msg: '', msgAt: null });
  repaint();
  return true;
}

/** A press of a panel that stands under the bag, to its own door: a cache's (above) or the Scrolls of Wrongful Death's (./scroll-door.js), or a Hearth Mold's (./mold-door.js). */
export const actBagDoor = (st, action, ...rest) => (action.startsWith('scroll-') ? actScroll : action.startsWith('mold-') ? actMold : actCacheDoor)(st, action, ...rest);
