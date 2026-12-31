// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron.js — THE TALENTS WINDOW IN THE NEW INTERFACE (?ui=iron; owner approved 2026-12-23: three Roads a weapon type, and the
// Hearth every hero has).
//
//   ‹ Character   Sword 14   The Hearth 12   All Weapons                     [face][face][face][face]
//   ( three Roads, or six attributes, cut in stone and filled with fire )    ( the picked talent and its press )
//   Auto-Allocate Points Duel | Reset Talents  Free until Level 40                       Builds
//
// Loaded with its own sheet (styles/iron-talents.css) by the window's door (../talents.js) the first time it opens under the switch, so no
// player without it carries a byte. renderBody / patchBody / actBody are the door's three calls.
//   reading.js  one reading of the server's build     panel.js, overview.js, pops.js  what each panel says     presses.js  what each press sends
//   iron-map.js the map (iron-stone.js, iron-art.js draw it)     iron-side.js  the panels drawn with the kit
// ════════════════════════════════════════════════════════════════════════
import { nameKey } from '../../inline-name.js';
import { roleName } from '../../role-name.js';
import { attr, rows, text, cls, element } from '../../../render/paint.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import '../../../data/text/late/character.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { spentHearth, spentRoad } from '../../../core/roads.js';
import { levelOf } from '../../../session/character-sections.js';
import { nameOf as heroName } from '../../../session/item-sections.js';
import { roleIdOf } from '../../../session/party-sections.js';
import { buildOf, leftOf, talentsOf } from '../../../session/talent-sections.js';
import { paintFace } from '../../face-socket.js';
import { hideTip, showHtml } from '../item-tip.js';
import { phoneLook } from '../../../render/phone-look.js';
import { askSheet } from '../character/sheet-ask.js';
import { bookOf, cardHtml, draw } from '../character/iron-parts.js';
import { artReady, loadArt } from './iron-art.js';
import { elsewhere, mapHtml, patchMap, placeOf, sendPulse, toward } from './iron-map.js';
import { PLACE } from './iron-stone.js';
import { footHtml, popHtml, sideHtml } from './iron-side.js';
import { settle } from './panel.js';
import { actTalents, askOnce, openTalents, scratchOf } from './presses.js';
import { viewOf, weaponName } from './reading.js';

/* a face's crop, in art px (drawn x2) */
const FACE = 16;

export function renderBody(ctx) {
  if (ctx.character) {
    const sc = openTalents(ctx.character), v = viewOf(ctx.character, sc);
    /* the points wait on the Hearth alone (every other Level): it opens there, never on a weapon's Roads and "No Road Points" */
    if (v && !v.left.road && v.left.hearth && !sc.sel) sc.view = 'hearth';
  }
  return '<div class="itl" data-hs-act="it"><div class="itl-top"><button type="button" class="itl-back" data-hs-act="itl-back"><i aria-hidden="true"></i>' + esc(t('roads.back')) + '</button><div class="itl-tabs"></div><p class="itl-left"></p>'
    + '<div class="itl-party" role="group" aria-label="' + esc(t('character.heroes')) + '"></div></div>'
    + '<div class="itl-main"><div class="itl-view">' + mapHtml() + '</div><div class="itl-side"></div></div><div class="itl-foot"></div><div class="itl-over-foot"></div></div>';
}

// ── THE TOP ─────────────────────────────────────────────────────────────
/* the hero's own weapon type, the one looked at, the Hearth, and the way to every other */
function tabsHtml(v, sc) {
  const own = v.tl.hand, list = [own, v.weapon !== own ? v.weapon : null].filter(Boolean), n = (x) => (x ? whole(x) : null), on = (w) => (v.plan && w === v.weapon ? v.b : buildOf(v.tl, w));
  return IK.tabs(list.map((w) => IK.tab(weaponName(w), { act: 'tl-view', on: !v.isHearth && w === v.weapon, n: n(spentRoad(on(w))), cls: w === v.weapon && v.left.road ? 'has-left' : '', attrs: { 'data-view': w } })).join('')
    + IK.tab(t('roads.hearth'), { act: 'tl-view', on: v.isHearth, n: n(spentHearth(v.b)), cls: v.left.hearth ? 'has-left' : '', attrs: { 'data-view': 'hearth' } }))
    + '<button type="button" class="itl-more" data-hs-act="tl-pop" data-pop="weapons" aria-haspopup="dialog" aria-expanded="' + (sc.pop === 'weapons') + '">' + esc(t('roads.all_weapons')) + '</button>';
}
const waiting = (cs) => { const tl = talentsOf(cs); return tl ? leftOf(tl) : 0; };
function patchParty(root, ctx, book) {
  const all = (ctx.peers ? ctx.peers() : []).filter(Boolean).sort((a, b) => a.slot - b.slot);
  rows(root.querySelector('.itl-party'), all.length > 1 ? all : [], {
    key: (cs) => String(cs.slot),
    build: (cs) => element(ctx.doc, '<button type="button" class="ik-sock ic-face" data-hs-act="itl-hero" data-slot="' + cs.slot + '"><canvas width="' + FACE * 2 + '" height="' + FACE * 2 + '" aria-hidden="true"></canvas><b></b></button>'),
    patch: (b, cs) => {
      const on = cs.slot === ctx.character.slot, lv = levelOf(cs), name = heroName(cs) || '', left = waiting(cs), role = roleName(roleIdOf(cs));
      cls(b, 'is-me', on);
      cls(b, 'is-eq', on);
      cls(b, 'has-left', left > 0);
      attr(b, 'aria-pressed', String(on));
      attr(b, 'aria-label', on ? name : t('character.switch_to', { name }));
      text(b.querySelector('b'), lv ? whole(lv.level) : '');
      paintFace(ctx.doc, b.querySelector('canvas'), cs, FACE);
      attr(b, 'data-ic-tip', book.add('hero:' + cs.slot, { name, sub: role, rows: (lv ? [[t('character.level'), whole(lv.level)]] : []).concat(left ? [[t('roads.points_available'), whole(left)]] : []) })['data-ic-tip']);
    },
  });
}

/** Paint everything from the server's section. */
export function patchBody(host, ctx) {
  const cs = ctx.character, sc = scratchOf(cs), root = host.querySelector('.itl'), v = viewOf(cs, sc);
  if (!v) return;
  settle(v, sc);
  const asked = askOnce(v, sc);
  askSheet(cs, sc);
  const book = bookOf(root), over = root.querySelector('.itl-over-foot');
  attr(root.querySelector('.itl-back'), 'data-ic-tip', book.add('back', { name: t('roads.back_tip') })['data-ic-tip']);
  cls(root, 'is-planning', v.plan);
  draw(root.querySelector('.itl-tabs'), tabsHtml(v, sc));
  const left = v.isHearth ? 'hearth' : 'road';
  draw(root.querySelector('.itl-left'), '<span>' + esc(t(v.isHearth ? 'roads.hearth_available' : 'roads.road_available')) + ' <b>' + whole(v.left[left]) + '</b></span>' + (elsewhere(v) ? '<small>' + esc(elsewhere(v)) + '</small>' : ''));
  patchParty(root, ctx, book);
  patchMap(root, ctx, sc, v, book);
  draw(root.querySelector('.itl-side'), sideHtml(ctx, sc, v, book));
  draw(root.querySelector('.itl-foot'), footHtml(v, sc, book));
  draw(over, popHtml(ctx, sc, v, Date.now(), book));
  attr(over, 'data-pop', sc.pop || '');
  /* a question nobody pressed for takes the keys, so Escape shuts it and not the window under it */
  if (asked) over.querySelector('[aria-pressed="true"], button').focus({ preventScroll: true });
  /* the panel's lines would show through at the edges of one that stands over it */
  cls(root, 'is-under', ['saved', 'commit', 'vow'].includes(sc.pop) && !!over.firstChild);
  fit(root, sc, v);
  if (!artReady()) loadArt(ctx.doc).then(() => { if (host.isConnected) patchBody(host, ctx); }, () => {});
}

// ── THE ROOM ────────────────────────────────────────────────────────────
// The map is drawn at one size. Where the window may not be as tall as that (a hunt on a 1366x768 screen: no window lies over the hunt's own
// controls), the top and the foot stand and the map scrolls between them (iron-talents.css), opened at the picked talent. The hearth that holds the points
// left may be out of sight then, so the top says them.
const STANDS = new WeakMap();   // the window's root -> what it shows, watched since its first fit
function fit(root, sc, v) {
  const view = root.querySelector('.itl-view'), tall = view.clientHeight, short = tall > 0 && tall < PLACE.h, win = root.ownerDocument.defaultView;
  const wide = view.clientWidth, slim = wide > 0 && wide < PLACE.w;
  cls(root, 'is-short', short); cls(root, 'is-slim', slim);
  const at = short || slim ? sc.view + '|' + sc.sel : null, place = at ? placeOf(v, sc.sel) : null;
  /* the picked press itself in the middle of what shows: an ability's place is its first stop, 48 px over its card, and its row's points stood under the foot at 1366x641 */
  const cur = place && view.querySelector('.itl-map [aria-pressed="true"]'), box = cur ? cur.getBoundingClientRect() : null;
  const mid = box && box.height ? box.top + box.height / 2 - view.getBoundingClientRect().top + view.scrollTop : place && place[1];
  /* The Hearth opens at its top, where Armor Expertise and Favored Enemy stand: opened at its first rank they were out of sight (the 50-party audit, 98) */
  const opens = v.isHearth && !(sc.shown || '').startsWith(sc.view + '|');
  if (sc.shown !== at && short) view.scrollTop = opens ? 0 : place ? (mid - 40 > PLACE.h - tall ? PLACE.h : Math.max(0, mid - tall / 2)) : PLACE.h;
  const top = opens && phoneLook(root.ownerDocument);   // a phone's: Favored Enemy and Armor Expertise begin at 228 px
  if (sc.shown !== at && slim && (place || top)) view.scrollLeft = top ? 228 : place[0] - wide / 2;
  sc.shown = at;
  const watched = STANDS.has(root);
  STANDS.set(root, [sc, v]);
  if (watched || !win.ResizeObserver) return;
  const ro = new win.ResizeObserver(() => { if (root.isConnected) fit(root, ...STANDS.get(root)); else ro.disconnect(); });
  ro.observe(view);
}

// ── THE PRESSES ─────────────────────────────────────────────────────────
/* a lit word opens its card for the keyboard too: a Tab stop that opened nothing said nothing (the review, 2026-12-24) */
const POINTS = Object.freeze(['mouseover', 'mouseout', 'focusin', 'focusout']);
/* the windows whose open card the keyboard asked for: a focus that leaves takes that one away, never the pointer's */
const KEYED = new WeakSet();
function onPointer(ctx, root, ev) {
  const near = (n) => (n && n.closest ? n.closest('[data-ic-tip]') : null), el = near(ev.target);
  if (!el || (ev.type === 'focusin' && !ev.target.matches(':focus-visible')) || (ev.type === 'focusout' && !KEYED.has(root))) return;
  if (ev.type === 'focusin') KEYED.add(root); else KEYED.delete(root);
  if (ev.type === 'mouseout' || ev.type === 'focusout') { if (near(ev.relatedTarget) !== el) hideTip(ctx.doc); return; }
  if (phoneLook(ctx.doc) && el.matches('.itl-n')) return;   // a thumb picks it: the panel under the map says it, and a card would lie over the map
  const card = bookOf(root).get(el.getAttribute('data-ic-tip'));
  if (card) { const html = cardHtml(card); showHtml(ctx.doc, el, html, () => html); }
}

const ARROWS = Object.freeze({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] });
function onKey(ctx, root, sc, ev, repaint, v, act) {
  if (ev.key === 'Escape') {
    if (!sc.pop && (!sc.plan || sc.plan.made)) return false;   // a plan worked on is kept: the window shuts, and opens on it again
    if (sc.pop) sc.pop = null; else sc.plan = null;
    ev.preventDefault();
    ev.stopPropagation();
    repaint();
    return true;
  }
  if (ev.target && ev.target.tagName === 'INPUT') return nameKey(ev) === 'commit' ? act('tl-name', ev.target) : false;
  if (!ARROWS[ev.key] || !(ev.target.closest && ev.target.closest('.itl-map'))) return false;
  const to = toward(sc, v, ...ARROWS[ev.key]);
  if (!to) return false;
  ev.preventDefault();
  Object.assign(sc, { sel: to, pick: null, side: 'talent' });
  repaint();
  const at = root.querySelector('.itl-over [data-sel="' + to + '"]');
  if (at) at.focus({ preventScroll: true });
  return true;
}

/** One gesture; true when it was the window's. */
export function actBody(ctx, host, action, ev, el) {
  const root = host.querySelector('.itl'), cs = ctx.character;
  if (!root) return false;
  if (POINTS.includes(ev.type)) { onPointer(ctx, root, ev); return false; }
  const sc = scratchOf(cs), v = viewOf(cs, sc), repaint = () => { if (host.isConnected) patchBody(host, ctx); };
  if (!v) return false;
  const field = () => { const at = /** @type {HTMLInputElement | null} */ (root.querySelector('.itl-name input')); return at ? at.value : ''; };
  const act = (name, on) => actTalents(ctx, sc, v, name, on, repaint, { field, board: true, learned: (s, after, p) => sendPulse(ctx, s, after, p) });
  if (ev.type === 'keydown') return onKey(ctx, root, sc, ev, repaint, v, act);
  if (ev.type !== 'click' || action === 'tl-name') return false;
  hideTip(ctx.doc);
  if (action === 'itl-back') { ctx.wm.toggle('talents'); if (!ctx.wm.isOpen('character')) ctx.wm.toggle('character'); return true; }
  if (action !== 'itl-hero') return act(action, el);
  const slot = Number(el.getAttribute('data-slot'));
  if (slot !== cs.slot && ctx.goTo) ctx.goTo(slot, 'talents');
  return true;
}
