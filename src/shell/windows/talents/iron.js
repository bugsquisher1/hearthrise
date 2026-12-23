// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron.js — THE NEW TALENTS WINDOW (?ui=iron), the owner-approved composition (Talents, 2026-12-22).
//
//   ‹ Character   Sword 14   Restoration 2   All Weapons      [Search Talents]   [face][face][face][face]
//   ( the roads of one weapon, cut in stone and filled with fire )              ( the picked talent, its press, what comes next )
//   Auto-Allocate Points On | Reset Talents  Free Until Level 40       Saved Builds  Share Build  Build Planner
//
// Loaded with its own sheet (styles/iron-talents.css) by the window's door (../talents.js) the first time it opens under the switch, so no
// player without it carries a byte. renderBody / patchBody / actBody are the door's three calls.
//   iron-facts.js  one reading of the server's build     iron-map.js  the roads (iron-stone.js, iron-art.js draw them)
//   iron-side.js   the picked talent and its press        iron-panels.js  the foot: auto, reset, saved build, code, planner
// A press sends ONE intent and the map changes from the answer alone. What is picked, planned or typed is display scratch, kept a hero.
// ════════════════════════════════════════════════════════════════════════
import { nameKey } from '../../inline-name.js';
import '../../../data/text/late/roads.js';
import '../../../data/text/late/talents.js';
import { COUNTRY_ROADS, NODE_INDEX } from '../../../data/talents.js';
import { roleName } from '../../role-name.js';
import { attr, rows, text, cls, prop, element } from '../../../render/paint.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import '../../../data/text/late/character.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { levelOf } from '../../../session/character-sections.js';
import { nameOf as heroName } from '../../../session/item-sections.js';
import { roleIdOf } from '../../../session/party-sections.js';
import { talentsOf } from '../../../session/talent-sections.js';
import { spendTalent } from '../../../session/talent-intents.js';
import { runIntent } from '../../intent-words.js';
import { paintFace } from '../../face-socket.js';
import { hideTip, showHtml } from '../item-tip.js';
import { askSheet } from '../character/sheet-ask.js';
import { bookOf, cardHtml, draw } from '../character/iron-parts.js';
import { findTalents } from './find.js';
import { artReady, loadArt } from './iron-art.js';
import { mapHtml, patchMap, sendPulse, sharedOf, toward } from './iron-map.js';
import { PLACE, placeOf } from './iron-stone.js';
import { fitSide, pickedAt, sideHtml } from './iron-side.js';
import { actPanels, footHtml, panelHtml, planAdd, planDrop } from './iron-panels.js';
import { canLearn, countryName, countryOf, isPick, own, toneOf, upcoming, viewOf } from './iron-facts.js';

/* a face's crop, in art px (drawn x2) */
const FACE = 16;

const SCRATCH = new WeakMap();
function scratchOf(cs) {
  let sc = SCRATCH.get(cs);
  if (!sc) {
    /* view: the weapon shown; sel: the talent picked; pick: the option looked at; side: the panel's tab; far: at full size;
       all: every weapon's tab; plan: the build being planned; pop: the panel over the foot; pulse: the fire's run after a spend */
    sc = { view: null, sel: null, pick: null, side: 'talent', far: false, all: false, find: '', none: false, plan: null, planWhy: '', pop: null, pulse: null, pending: false, msg: '', codeSays: '', codeBad: false, opening: 'due' };
    SCRATCH.set(cs, sc);
  }
  return sc;
}
/** Every opening starts on the hero's own weapon, at the talent the path takes next. */
const fresh = (sc) => Object.assign(sc, { view: null, sel: null, pick: null, side: 'talent', far: false, all: false, find: '', none: false, plan: null, planWhy: '', pop: null, pulse: null, msg: '', codeSays: '', opening: 'due' });

export function renderBody(ctx) {
  if (ctx.character) fresh(scratchOf(ctx.character));
  return '<div class="itl" data-hs-act="it"><div class="itl-top"><button type="button" class="itl-back" data-hs-act="itl-back"><i aria-hidden="true"></i>' + esc(t('roads.back')) + '</button><div class="itl-tabs"></div>'
    + IK.search({ placeholder: t('roads.search'), label: t('roads.search'), cls: 'itl-find', attrs: { 'data-hs-act': 'itl-find' } }) + '<div class="itl-party" role="group" aria-label="' + esc(t('character.heroes')) + '"></div></div>'
    + '<div class="itl-main"><div class="itl-view">' + mapHtml() + '</div><div class="itl-side"></div></div><div class="itl-foot"></div><div class="itl-over-foot"></div></div>';
}

// ── WHERE IT STANDS ─────────────────────────────────────────────────────
const countryAt = (id) => { const n = NODE_INDEX[id]; return n.move ? countryOf(n.move) : n.country && COUNTRY_ROADS[n.country] ? n.country : null; };
/* the talent the window opens on: the path's next on this weapon, else a talent here a point can go to now, else the last choice made, else the
   weapon's first */
const CLIMB = Object.freeze(['r1', 'r2', 'r3', 'x1', 'r4', 'r5', 'x2']);
const learnHere = (v, moves) => moves.flatMap((m) => CLIMB.map((k) => m + '.' + k)).find((id) => canLearn(v, id));
function homeOf(v, sc) {
  const next = v.disc ? upcoming(v, 1)[0] : null;
  if (next && countryAt(next.id) === sc.view && NODE_INDEX[next.id].kind !== 'open') return next.id;
  const here = learnHere(v, COUNTRY_ROADS[sc.view]);
  if (here) return here;
  const mine = COUNTRY_ROADS[sc.view].flatMap((m) => [m + '.x1', m + '.x2']).filter((id) => own(v.nodes, id));
  return mine.pop() || COUNTRY_ROADS[sc.view][0] + '.x1';
}
function settle(v, sc) {
  if (!sc.view || !COUNTRY_ROADS[sc.view]) sc.view = v.disc && COUNTRY_ROADS[v.disc] ? v.disc : 'hearth';
  if (!v.disc) sc.all = true;
  if (!sc.sel || !NODE_INDEX[sc.sel]) { sc.sel = homeOf(v, sc); sc.pick = null; }
}
function show(sc, id, pick = null) {
  const c = countryAt(id);
  if (c) sc.view = c;
  Object.assign(sc, { sel: id, pick, side: 'talent', planWhy: '' });
}

// ── THE TOP ─────────────────────────────────────────────────────────────
/* the weapons the tabs offer: the hero's own and those the path visits, or every one */
function tabsHtml(v, sc) {
  const mine = [...new Set([v.disc].concat(sharedOf(v, v.disc).map(countryOf)).filter((c) => c && COUNTRY_ROADS[c]))], list = mine.concat((sc.all ? Object.keys(COUNTRY_ROADS) : [sc.view]).filter((c) => !mine.includes(c)));
  const count = (c) => Object.entries(v.nodes).reduce((n, [id, x]) => n + (countryAt(id) === c ? (typeof x === 'number' ? x : 1) : 0), 0);
  return IK.tabs(list.map((c) => IK.tab(countryName(c), { act: 'itl-view', on: c === sc.view, n: sc.all ? null : whole(count(c)), attrs: { 'data-country': c } })).join(''))
    + (v.disc ? '<button type="button" class="itl-more" data-hs-act="itl-all" aria-pressed="' + sc.all + '"><i aria-hidden="true"></i>' + esc(t('roads.all_weapons')) + '</button>' : '');
}
const leftOf = (cs) => { const tl = talentsOf(cs, null, 'party'); return tl ? Math.max(0, tl.left) : 0; };
function patchParty(root, ctx, book) {
  const all = (ctx.peers ? ctx.peers() : []).filter(Boolean).sort((a, b) => a.slot - b.slot);
  rows(root.querySelector('.itl-party'), all.length > 1 ? all : [], {
    key: (cs) => String(cs.slot),
    build: (cs) => element(ctx.doc, '<button type="button" class="ik-sock ic-face" data-hs-act="itl-hero" data-slot="' + cs.slot + '"><canvas width="' + FACE * 2 + '" height="' + FACE * 2 + '" aria-hidden="true"></canvas><b></b></button>'),
    patch: (b, cs) => {
      const on = cs.slot === ctx.character.slot, lv = levelOf(cs), name = heroName(cs) || '', left = leftOf(cs), role = roleName(roleIdOf(cs));
      cls(b, 'is-me', on);
      cls(b, 'is-eq', on);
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
  const cs = ctx.character, sc = scratchOf(cs), root = host.querySelector('.itl');
  const v = viewOf(cs, sc);
  if (!v) return;
  settle(v, sc);
  askSheet(cs, sc);
  const book = bookOf(root), now = Date.now();
  attr(root.querySelector('.itl-back'), 'data-ic-tip', book.add('back', { name: t('roads.back_tip') })['data-ic-tip']);
  cls(root, 'is-planning', !!v.plan);
  cls(root, 'is-all', sc.all);
  draw(root.querySelector('.itl-tabs'), tabsHtml(v, sc));
  const find = root.querySelector('.itl-find');
  cls(find, 'is-none', sc.none);
  prop(find.querySelector('input'), 'title', sc.none ? t('roads.search_none') : '');
  attr(find.querySelector('input'), 'aria-invalid', sc.none ? 'true' : null);
  patchParty(root, ctx, book);
  patchMap(root, ctx, sc, v, book);
  const side = root.querySelector('.itl-side');
  draw(side, sideHtml(ctx, sc, v, book));
  draw(root.querySelector('.itl-foot'), footHtml(v, sc, now, book));
  fit(root, sc);
  draw(root.querySelector('.itl-over-foot'), panelHtml(v, sc, now));
  if (!artReady()) loadArt(ctx.doc).then(() => { if (host.isConnected) patchBody(host, ctx); }, () => {});
}

// ── THE ROOM ────────────────────────────────────────────────────────────
// The map is drawn at one size. Where the window may not be as tall as that (a hunt on a 1366x768 screen: no window lies over the hunt's own
// controls), the top and the foot stand and the map scrolls between them (iron-talents.css), opened at the picked talent.
const STANDS = new WeakMap();   // the window's root -> the hero scratch it shows, watched since its first fit
function fit(root, sc) {
  const view = root.querySelector('.itl-view'), tall = view.clientHeight, short = tall > 0 && tall < PLACE.h, win = root.ownerDocument.defaultView;
  cls(root, 'is-short', short);
  const at = short ? sc.view + '|' + sc.sel : null, place = short ? placeOf(sc.view, sc.sel) : null;
  /* the picked press itself in the middle of what shows: an ability's place is its first stop, 48 px over its card, and its row's points stood under the foot at 1366x641 */
  const cur = place && view.querySelector('.itl-map [aria-pressed="true"]'), box = cur ? cur.getBoundingClientRect() : null;
  const mid = box && box.height ? box.top + box.height / 2 - view.getBoundingClientRect().top + view.scrollTop : place && place[1];
  if (sc.shown !== at && short) view.scrollTop = place ? Math.max(0, mid - tall / 2) : PLACE.h;
  sc.shown = at;
  fitSide(root.querySelector('.itl-side'));
  const watched = STANDS.has(root);
  STANDS.set(root, sc);
  if (watched || !win.ResizeObserver) return;
  const ro = new win.ResizeObserver(() => { if (root.isConnected) fit(root, STANDS.get(root)); else ro.disconnect(); });
  ro.observe(view);
}

// ── THE PRESSES ─────────────────────────────────────────────────────────
function onPointer(ctx, root, ev) {
  const near = (n) => (n && n.closest ? n.closest('[data-ic-tip]') : null), el = near(ev.target);
  if (!el) return;
  if (ev.type === 'mouseout') { if (near(ev.relatedTarget) !== el) hideTip(ctx.doc); return; }
  const card = bookOf(root).get(el.getAttribute('data-ic-tip'));
  if (card) { const html = cardHtml(card); showHtml(ctx.doc, el, html, () => html); }
}

function take(ctx, sc, v, id, pick, repaint) {
  const cs = ctx.character, n = NODE_INDEX[id];
  if (!canLearn(v, id)) return;
  runIntent(sc, repaint, () => spendTalent(ctx.account, cs, id, isPick(n) ? pick : null), t('talents.taking'), () => {
    const after = viewOf(cs, sc);
    sc.pick = null;
    if (!after) return '';
    sendPulse(ctx, sc, after, id);
    /* on to the path's next talent on this weapon, or this ability's next stop; one more bonus rank or a Vow keeps the panel where it is */
    const next = after.disc ? upcoming(after, 1)[0] : null;
    if (n.move && n.kind !== 'open' && next && countryAt(next.id) === sc.view && NODE_INDEX[next.id].kind !== 'open') sc.sel = next.id;
    else if (n.kind === 'rank') sc.sel = learnHere(after, [n.move]) || id;
    return '';
  }, cs);
}

const ARROWS = Object.freeze({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] });
function onKey(ctx, root, sc, ev, repaint, v) {
  const field = ev.target && ev.target.tagName === 'INPUT';
  if (ev.key === 'Escape') {
    if (!sc.pop && !sc.plan) return false;
    if (sc.pop) sc.pop = null; else sc.plan = null;
    sc.codeSays = '';
    ev.preventDefault();
    ev.stopPropagation();
    repaint();
    return true;
  }
  if (field) {
    if (nameKey(ev) !== 'commit' || !ev.target.closest('.itl-find')) return false;
    const hit = findTalents(ev.target.value)[0];
    sc.none = !hit;
    if (hit) { const n = NODE_INDEX[hit.id], o = isPick(n) ? (n.options || []).find((x) => x.n === hit.label) : null; show(sc, hit.id, o ? o.id : null); }
    repaint();
    return true;
  }
  if (!ARROWS[ev.key] || !(ev.target.closest && ev.target.closest('.itl-map'))) return false;
  const to = toward(sc, ...ARROWS[ev.key]);
  if (!to) return false;
  ev.preventDefault();
  show(sc, to);
  repaint();
  const at = root.querySelector('.itl-over [data-node="' + to + '"]');
  if (at) at.focus({ preventScroll: true });
  return true;
}

/** One gesture; true when it was the window's. */
export function actBody(ctx, host, action, ev, el) {
  const root = host.querySelector('.itl'), cs = ctx.character;
  if (!root) return false;
  if (ev.type === 'mouseover' || ev.type === 'mouseout') { onPointer(ctx, root, ev); return false; }
  const sc = scratchOf(cs), v = viewOf(cs, sc), repaint = () => { if (host.isConnected) patchBody(host, ctx); };
  if (!v) return false;
  if (ev.type === 'keydown') return onKey(ctx, root, sc, ev, repaint, v);
  if (ev.type === 'input') { if (sc.none) { sc.none = false; repaint(); } return false; }
  if (ev.type !== 'click') return false;
  hideTip(ctx.doc);
  const id = el && el.getAttribute('data-node');
  switch (action) {
    case 'itl-back': ctx.wm.toggle('talents'); if (!ctx.wm.isOpen('character')) ctx.wm.toggle('character'); return true;
    case 'itl-view': Object.assign(sc, { view: el.getAttribute('data-country'), sel: null, pick: null, side: 'talent' }); repaint(); return true;
    case 'itl-all': sc.all = !sc.all; if (!sc.all) { sc.view = null; sc.sel = null; } repaint(); return true;
    case 'itl-side': sc.side = el.getAttribute('data-side'); repaint(); return true;
    case 'itl-far': sc.far = el.getAttribute('data-far') === 'true'; repaint(); return true;
    case 'itl-pick':
      sc.far = false;
      show(sc, id);
      /* while planning, a press on the map adds the talent with the way to it, or takes it out */
      if (sc.plan && el.closest('.itl-map') && toneOf(v, id) !== 'learned') { if (v.planned.has(id) && NODE_INDEX[id].kind !== 'open') planDrop(v, sc, id); else planAdd(v, sc, id, null); }
      repaint();
      return true;
    case 'itl-goto': show(sc, id); repaint(); return true;
    case 'itl-option': {
      const pick = el.getAttribute('data-pick');
      sc.pick = pick;
      if (sc.plan && v.planned.has(sc.sel)) planAdd(v, sc, sc.sel, pick);
      repaint();
      return true;
    }
    case 'itl-plan': if (v.planned.has(id)) planDrop(v, sc, id); else planAdd(v, sc, id, pickedAt(v, sc, NODE_INDEX[id])); repaint(); return true;
    case 'itl-take': take(ctx, sc, v, id, el.getAttribute('data-pick'), repaint); return true;
    case 'itl-hero': {
      const slot = Number(el.getAttribute('data-slot'));
      if (slot !== cs.slot && ctx.goTo) ctx.goTo(slot, 'talents');
      return true;
    }
    default: return actPanels(ctx, sc, action, el, root, repaint, v);
  }
}
