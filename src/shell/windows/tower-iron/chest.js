// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest.js — THE HEARTH CHEST, the Tower window's third tab in the new interface (?ui=iron; the owner's approved
// prototype, 2026-12-22): the keys and their chance, the opening, what came out.
//
// The frame (../tower-iron.js) calls buildChest once, patchChest on every paint and actChest on every press; `sc` is the tab's scratch, the live tab's
// own fields (key, pending, msg, result) and three of its own: icN how many chests, icInfo "What Are Cinders?" open, icPlay { i, ready } the chest
// playing. The page is ./chest-view.js, its model ./chest-model.js, the hovers ./chest-tips.js, the opening ./chest-stage.js, the loot ./chest-loot.js.
//
// WHAT IT SENDS: a boost press is ONE hr_chest_stoke_default (the server keeps it for that key); Open is ONE hr_chest_open for every chest, naming the
// boost on screen. A BOOST THE CINDERS DO NOT COVER ON EVERY CHEST IS NEVER SENT (Open is off and the foot offers fewer chests or a lower boost), so the
// server never lowers it, and one that refuses instead (short_cinders) says so in the same place.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/tower.js';
import '../../../data/text/late/catacomb.js';
import '../../../data/text/late/hearthchest.js';
import { CHESTS } from '../../../data/chests.js';
import { openChest, saveStokes } from '../../../session/tower-intents.js';
import { attr, prop, markup } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { lazySheet } from '../../lazy-sheet.js';
import { runIntent } from '../../intent-words.js';
import { hideTip } from '../item-tip.js';
import { boostRow } from '../../../core/chest-odds.js';
import { readOf, contentsOf } from './chest-model.js';
import { leftHtml, rightHtml, footHtml } from './chest-view.js';
import { playsOf, saysOf, lootHtml, lootFootHtml } from './chest-loot.js';
import { playChest, hurryChest, clearStage, warmStage } from './chest-stage.js';
import { watchTips } from './chest-tips.js';

const CHEST_ID = Object.keys(CHESTS)[0];
const SHEET = lazySheet(new URL('../../../styles/iron-chest.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-chest');
/* what each root shows now, for its hovers and the stage's own calls */
const NOW = new WeakMap();

/** The tab's skeleton, once: the scene and the two columns, the opening's stage, the loot, and the one foot under whichever shows. */
export function buildChest(root, ctx) {
  root.innerHTML = '<div class="ic-chest" data-view="keys"><div class="ic-cols"><div class="ic-left"><div class="ic-scene is-half" aria-hidden="true"><i class="ic-fire"></i><i class="ic-box"></i><i class="ic-smoke"></i></div><div class="ic-holds"></div></div>'
    + '<div class="ic-right"></div></div><div class="ic-loot"></div><div class="ic-stage" data-hs-act="ic-tap"></div><div class="ic-sill"></div></div>';
  const el = root.querySelector('.ic-chest');
  /* shown once its sheet has applied, never unstyled; a sheet that failed is asked for again on the next opening, the page still readable */
  prop(el, 'hidden', true);
  SHEET().catch(() => null).then(() => { prop(el, 'hidden', false); const now = NOW.get(root); if (now) patchChest(root, now.ctx, now.sc); });
  watchTips(root, () => { const now = NOW.get(root); return now ? now.m : null; });
  if (ctx && ctx.character) NOW.delete(root);
}

/* THE KEYBOARD STAYS WHERE IT WAS over a redrawn page: the very press that was held is asked for again */
const MARKS = Object.freeze(['data-hs-act', 'data-n', 'data-key', 'data-group']);
function heldKey(root) {
  const el = root.ownerDocument.activeElement;
  return el && root.contains(el) && el.getAttribute('data-hs-act') ? MARKS.filter((a) => el.hasAttribute(a)).map((a) => '[' + a + '="' + el.getAttribute(a) + '"]').join('') : null;
}

const still = (ctx) => (typeof ctx.reducedMotion === 'function' ? ctx.reducedMotion() : false);

/* the opening: this chest on the stage, a bead a chest and the presses on the foot */
function patchPlay(el, root, ctx, sc, m) {
  const r = sc.result, plays = playsOf(r, m.k), i = Math.min(sc.icPlay.i, plays.length - 1), p = plays[i], n = plays.length, last = i + 1 >= n, best = p.finds.find((f) => f.rare) || p.finds[0];
  const again = () => { const now = NOW.get(root); if (now) patchChest(root, now.ctx, now.sc); };
  playChest(el.querySelector('.ic-stage'), { key: r.icAt + ':' + i, metal: r.metal, keyItem: m.k.item, boost: p.stokes, find: best ? best.id : null, always: contentsOf(m.k.inside).map(([id]) => id), says: saysOf(p, m.k, m.kind, last ? null : plays[i + 1]), seat: n > 1 ? t('hearthchest.chest_of', { i: i + 1, n }) : '',
    onReady: () => { if (sc.icPlay && sc.icPlay.i === i) { sc.icPlay.ready = true; again(); const go = el.querySelector('[data-hs-act="ic-next"]'), a = root.ownerDocument.activeElement; if (go && (!a || a === root.ownerDocument.body || root.contains(a))) go.focus({ preventScroll: true }); } },
    onNext: last ? null : () => { if (sc.icPlay && sc.icPlay.i === i) { sc.icPlay = { i: i + 1, ready: false }; again(); } } });
  const beads = n > 1 ? '<span class="ic-beads" aria-hidden="true">' + plays.map((x, at) => '<i class="' + (at < i ? (x.found ? 'is-hit' : 'is-miss') : at === i ? 'is-now' : '') + '"></i>').join('') + '</span>' : '';
  markup(el.querySelector('.ic-sill'), '<div class="ic-uses">' + beads + '</div>' + IK.btn(t(n > 1 ? 'hearthchest.skip_all' : 'hearthchest.skip'), { act: 'ic-skip' }) + IK.btn(sc.icPlay.ready ? t(last ? 'hearthchest.view' : 'hearthchest.next') : t('hearthchest.continue'), { act: 'ic-next', off: !sc.icPlay.ready }));
}

/** Paint the tab: the keys, the opening, or the loot. */
export function patchChest(root, ctx, sc) {
  const el = root.querySelector('.ic-chest'), m = ctx.character ? readOf(ctx.character, sc, ctx.peers()) : null;
  if (!el) return;
  if (!m) { NOW.delete(root); markup(el.querySelector('.ic-right'), '<p class="ic-note">' + t('tower.not_ready') + '</p>'); return; }
  NOW.set(root, { ctx, sc, m });
  if (el.hidden) return;
  if (!sc.result) sc.icPlay = null;
  const view = sc.icPlay ? 'play' : sc.result ? 'loot' : 'keys', held = heldKey(root), stage = el.querySelector('.ic-stage');
  attr(el, 'data-view', view);
  if (view !== 'play') clearStage(stage);
  if (view === 'play') patchPlay(el, root, ctx, sc, m);
  else if (view === 'loot') {
    markup(el.querySelector('.ic-loot'), lootHtml(m, sc.result));
    markup(el.querySelector('.ic-sill'), lootFootHtml(readOf(ctx.character, Object.assign({}, sc, { icN: 1 }), ctx.peers()), sc));
  } else {
    markup(el.querySelector('.ic-holds'), leftHtml(m));
    markup(el.querySelector('.ic-right'), rightHtml(m, sc, !!sc.pending));
    markup(el.querySelector('.ic-sill'), footHtml(m, sc));
  }
  const back = held && root.querySelector(held);
  if (back && root.ownerDocument.activeElement !== back) back.focus({ preventScroll: true });
}

/* a short screen scrolls the right column: more chests bring what they come to into view, over the count that stays put */
function seek(root, n) { const col = root.querySelector('.ic-right'); if (col) col.scrollTop = n > 1 ? col.scrollHeight : 0; }

/* ONE hr_chest_open for `n` chests at the boost on screen */
function open(ctx, sc, n, repaint) {
  const cs = ctx.character;
  sc.icN = n;
  const m = readOf(cs, sc);
  if (!m || m.why || m.n !== n) { repaint(); return; }
  /* the key pressed is the pick from now on: a refusal's re-read that finds it gone leaves it picked, Open off */
  sc.key = m.k.key;
  warmStage(ctx.doc, m.metal);
  runIntent(sc, repaint, async () => {
    const r = await openChest(ctx.account, cs, CHEST_ID, m.k.key, n, m.boost.n);
    if (r.ok && r.opens.length) { sc.result = Object.assign({}, r, { key: m.k.key, metal: m.metal, icDry: m.dry, icAt: Date.now() }); sc.icN = 1; sc.icPlay = still(ctx) ? null : { i: 0, ready: false }; }
    return r;
  }, t('hearthchest.opening'), () => '', cs).then((r) => { if (r.error === 'short_cinders') { sc.msg = t('tower.stoke_short'); repaint(); } });
}

/** A press in the tab: true when it was this tab's. */
export function actChest(ctx, root, sc, action, ev, el, repaint) {
  if (!action.startsWith('ic-')) return false;
  if (ev.type !== 'click') return true;
  const m = ctx.character ? readOf(ctx.character, sc, ctx.peers()) : null;
  if (!m) return true;
  const next = () => { if (sc.icPlay && sc.result && sc.icPlay.i + 1 < sc.result.opens.length) sc.icPlay = { i: sc.icPlay.i + 1, ready: false }; else sc.icPlay = null; repaint(); };
  if (action === 'ic-tap') { if (sc.icPlay && !hurryChest(el)) next(); return true; }
  if (action === 'ic-next') { if (sc.icPlay && sc.icPlay.ready) next(); return true; }
  if (action === 'ic-skip') { sc.icPlay = null; repaint(); return true; }
  if (action === 'ic-info') { sc.icInfo = !sc.icInfo; repaint(); return true; }
  if (sc.pending) return true;
  hideTip(ctx.doc);
  const pick = (k) => { if (k) { sc.key = k.key; sc.icN = 1; sc.msg = ''; sc.result = null; repaint(); } };
  if (action === 'ic-back') { sc.result = null; sc.msg = ''; repaint(); return true; }
  if (action === 'ic-group') { const g = m.groups.find((x) => x.id === el.getAttribute('data-group')); if (g && g !== m.group) pick(g.keys.find((k) => k.heldAll > 0) || g.keys[0]); return true; }
  if (action === 'ic-key') { pick(m.group.keys.find((k) => k.key === el.getAttribute('data-key'))); return true; }
  const n = Number(el.getAttribute('data-n'));
  if (action === 'ic-count') { if (Number.isSafeInteger(n) && n >= 1 && n <= m.most) { sc.icN = n; sc.msg = ''; repaint(); seek(root, n); } return true; }
  if (!ctx.account) return true;
  if (action === 'ic-boost') {
    if (boostRow(m.k, n) && n !== m.boost.n) { sc.key = m.k.key; runIntent(sc, repaint, () => saveStokes(ctx.account, ctx.character, m.k.key, n), t('hearthchest.saving'), () => '', ctx.character); }
    return true;
  }
  if (action === 'ic-open') { open(ctx, sc, m.n, repaint); return true; }
  if (action === 'ic-again') { open(ctx, sc, 1, repaint); return true; }
  return true;
}
