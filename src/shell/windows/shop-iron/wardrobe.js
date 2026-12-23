// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/wardrobe.js — THE WARDROBE UNDER THE NEW INTERFACE (?ui=iron; the owner's leftover screens, 2026-12-22): every look
// stands full height on the Shop's shelves, and the counter is a fitting room: the look picked at four times its size, its back in a mirror.
//
// WHAT A LOOK IS TO A HERO, and the presses that wear it, take it off and keep it, are ../wardrobe.js's own (lookFacts, actWardrobe), asked for the
// hero picked at the counter. Two things are this drawing's: Keep asks first (`sc.ask`, held by what it said, so a moved price ends it), and the
// room's figure wears the hero's own dyes, as the World will draw it; the shelves show each look as it was drawn. No Crowns price shows anywhere
// while the server's store is closed. ../shop-iron.js fetches this file the first time the tab is shown. Styles: src/styles/iron-shop.css.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import '../../../data/text/late/character.js';
import { IK } from '../../../render/iron-kit.js';
import { OUTFIT_ROWS, VERSION_ROLES, lookColors, outfitOfLook, versionRoles } from '../../../data/outfits.js';
import { ROLE_OUTFIT } from '../../../data/hunt-outfits.js';
import { outfitOf } from '../../../session/character-sections.js';
import { crownsOf } from '../../../session/crowns-sections.js';
import { roleOf } from '../../../session/item-sections.js';
import { drawOutfit, dyesOf, outfitMasks } from '../../../render/outfit-sprite.js';
import { attr, cls, markup } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { TURN, actWardrobe, artNow, wantArt, wardrobeOf } from '../wardrobe.js';
import { hideTip, showHtml } from '../item-tip.js';
import { drawFor, lit, pxCanvas, rn } from '../town-iron/brush.js';
import { beat } from '../town-iron/strip.js';
import { askHtml, heroAt, heroesOf, paintFaces, saidHtml, whoHtml } from './parts.js';
import { fitShelves, shelfHtml } from './shelves.js';

/* a look on its shelf: this part of its 64 px frame, feet on the board (every wardrobe look's idle ends at row 58) */
const STAND = Object.freeze([2, 6, 60, 54]);
/* the mirror's glass in the room, art px (iron-shop.css .sp-glass stands on it) */
const MIRROR = Object.freeze({ x: 104, y: 6, w: 70 });
const ROOM_W = 186;

const heroOf = (ctx, view) => (view.who === null ? ctx.character : heroAt(ctx, view.who));
const swing = (id) => { const w = OUTFIT_ROWS[id].swing; return w ? t('shop.swing_' + w) : ''; };
const everyWeapon = (id) => { const r = versionRoles(id); return !r || r.length === VERSION_ROLES.length; };
const dyed = (id) => Object.values(OUTFIT_ROWS[id].parts).join(', ') || t('annex.dye_none');
const fits = (f) => f.state !== 'no_version';
const kindOf = (id) => t(OUTFIT_ROWS[id].shop === 'place' ? 'annex.regional' : 'annex.showpiece');

/** What the tab shows for the hero at the counter: { cs, o, c, list (../wardrobe.js lookFacts), premium: the server gives this hero looks it does not keep }. */
function readOf(ctx, view) {
  const cs = heroOf(ctx, view), o = outfitOf(cs), list = wardrobeOf(cs);
  return { cs, o, c: crownsOf(cs), list, premium: !!o && list.some((f) => !f.kept && o.owned.has(f.id)) };
}

/* the look on the figure: the one picked, else the hero's own, else the first the hero could put on */
function pickedOf(sc, r) {
  const w = sc.wd || (sc.wd = { pick: null, dir: 0 });
  const f = r.list.find((x) => x.id === w.pick) || r.list.find((x) => r.o && x.id === r.o.worn) || r.list.find((x) => x.canEquip) || r.list.find(fits) || r.list[0];
  w.pick = f.id;
  return f;
}

/* ── THE SHELVES ── */
const FILTERS = Object.freeze([['all', 'shell.all', () => true], ['show', 'shop.wd_show', (f) => OUTFIT_ROWS[f.id].shop === 'show'],
  ['place', 'shop.wd_place', (f) => OUTFIT_ROWS[f.id].shop === 'place'], ['kept', 'shop.wd_kept', (f) => f.kept]]);

function shelvesOf(r, view) {
  const note = r.premium ? t('annex.with_premium') : t('shop.wd_needs_premium'), pass = r.list.filter(FILTERS.find(([k]) => k === view.shelf)[2]);
  const kept = view.shelf === 'kept', all = t('annex.kept_note'), at = (shelf) => pass.filter((f) => fits(f) && OUTFIT_ROWS[f.id].shop === shelf);
  const rest = pass.filter((f) => !fits(f)), weapons = [...new Set(rest.map((f) => swing(f.id)))];
  const out = kept ? [[t('shop.wd_kept'), all, pass.filter(fits)], [t('shop.wd_other'), all, rest]]
    : [[t('shop.wd_show'), note, at('show')], [t('shop.wd_place'), note, at('place')],
      ...weapons.map((w) => [t('annex.other_weapon', { weapon: w }), t('annex.heroes_only', { weapon: w }), rest.filter((f) => swing(f.id) === w)])];
  return out.filter(([, , looks]) => looks.length);
}

function lookHtml(f, r) {
  const flag = f.state === 'worn' ? t('shop.wd_worn') : f.kept ? t('shop.wd_kept') : '', lock = fits(f) && !!r.o && !r.o.owned.has(f.id);
  const price = f.keep.shown ? t('annex.crowns_n', { n: whole(f.offer.crowns) }) : '';
  return '<button type="button" class="sp-ware sp-look' + (lock ? ' is-lock' : '') + '" data-hs-act="wd-pick" data-look="' + esc(f.id) + '" aria-label="' + esc([f.label, flag || (fits(f) ? '' : f.why), lock ? f.why : '', price].filter(Boolean).join(', ')) + '">'
    + '<span class="sp-ic"><canvas data-sprite="' + esc(f.sprite) + '" width="' + STAND[2] + '" height="' + STAND[3] + '" aria-hidden="true"></canvas></span><span class="sp-bd">' + esc(f.label) + '</span>'
    + (flag ? '<span class="sp-flag' + (f.state === 'worn' ? ' is-on' : '') + '">' + esc(flag) + '</span>' : '') + (price ? '<span class="sp-pt"><span class="sp-tag">' + esc(price) + '</span></span>' : '')
    + (lock ? '<i class="sp-pad"></i>' : '') + '</button>';
}

function patchLooks(host, r, view, pick) {
  const tabs = FILTERS.filter(([k]) => k !== 'kept' || (r.c && r.c.open) || r.list.some((f) => f.kept));
  if (!tabs.some(([k]) => k === view.shelf)) view.shelf = 'all';
  markup(host.querySelector('.sp-cats'), tabs.map(([k, w, has]) => IK.tab(t(w), { on: k === view.shelf, n: r.list.filter(has).length, act: 'wd-shelf', attrs: { 'data-shelf': k } })).join(''));
  const box = host.querySelector('.sp-case'), shelves = shelvesOf(r, view), kind = 'is-looks' + (r.c && r.c.open ? ' is-priced' : '');
  fitShelves(box, 'looks|' + view.shelf + '|' + r.cs.slot, (cols) => markup(box, shelves.map(([head, note, looks]) => shelfHtml(cols, { head, note }, looks.map((f) => lookHtml(f, r)), kind)).join('')
    || '<p class="sp-note">' + esc(t('annex.none_kept')) + '</p>'));
  for (const b of box.querySelectorAll('.sp-look')) attr(b, 'aria-pressed', String(b.getAttribute('data-look') === pick.id));
  const { art, gen } = artNow();
  if (art) for (const c of box.querySelectorAll('canvas[data-sprite]')) if (c.getAttribute('data-gen') !== String(gen) && drawOutfit(c, art, c.getAttribute('data-sprite'), { scale: 1, crop: STAND })) attr(c, 'data-gen', String(gen));
}

/* ── THE FITTING ROOM: a panelled wall, boards, a mat, and a standing mirror in a bronze frame, `h` art px high ── */
function room(h) {
  return pxCanvas(ROOM_W, h, (r, x) => {
    const n = rn(61), w = ROOM_W, floor = h - 30, { x: mx, y: my, w: mw } = MIRROR, mh = floor + 12 - my;
    r(0, 0, w, h, '#0c0806');
    for (let X = 1; X < w - 1; X += 23) {
      r(X, 1, 22, floor - 1, '#2b1c12'); r(X + 1, 2, 20, floor - 3, '#33231a'); r(X + 1, 2, 1, floor - 3, '#412d1f');
      for (let i = 0; i < 7; i++) r(X + 3 + (n() * 14 | 0), 4 + (n() * (floor - 10) | 0), 1, 3 + (n() * 9 | 0), n() < 0.5 ? '#291b12' : '#3b2a1e');
    }
    r(1, floor - 9, w - 2, 8, '#3b281a'); r(1, floor - 9, w - 2, 1, '#5a3f28'); r(1, floor - 2, w - 2, 1, '#1a100a');
    for (let y = floor; y < h - 1; y += 8) {
      r(1, y, w - 2, 7, '#3a2718'); r(1, y, w - 2, 1, '#4e3521');
      for (let i = 0; i < 8; i++) r(2 + (n() * (w - 14) | 0), y + 2 + (n() * 4 | 0), 5 + (n() * 12 | 0), 1, n() < 0.5 ? '#2f1f13' : '#442e1d');
    }
    for (let y = 0; y < 16; y++) {
      const k = Math.round(Math.abs(y - 7.5) * 0.9);
      r(12 + k, floor + 9 + y, 80 - 2 * k, 1, y === 0 || y === 15 ? '#1c0a08' : y === 1 || y === 14 ? '#8f7445' : y > 4 && y < 11 ? '#5e1a1f' : '#6d2323');
    }
    for (const [out, color] of /** @type {[number, string][]} */ ([[6, '#0a0705'], [5, '#5e4a2c'], [4, '#8f7445']])) r(mx - out, my - out, mw + 2 * out, mh + 2 * out, color);
    r(mx - 4, my - 4, mw + 8, 1, '#d8b46c'); r(mx - 4, my - 4, 1, mh + 8, '#b59658');
    r(mx - 2, my - 2, mw + 4, mh + 4, '#3a2c18'); r(mx - 1, my - 1, mw + 2, mh + 2, '#0a0705');
    for (const X of [mx - 6, mx + mw - 1]) for (const Y of [my - 6, my + mh - 1]) {
      r(X, Y, 7, 7, '#0a0705'); r(X + 1, Y + 1, 5, 5, '#b59658'); r(X + 2, Y + 2, 3, 3, '#5e4a2c'); r(X + 3, Y + 3, 1, 1, '#ffd994');
    }
    const g = x.createLinearGradient(mx, my, mx + mw, my + mh);
    g.addColorStop(0, '#1d2226'); g.addColorStop(0.5, '#14171b'); g.addColorStop(1, '#1a1512');
    x.fillStyle = g; x.fillRect(mx, my, mw, mh);
    r(mx, my + mh - 22, mw, 22, '#231810'); r(mx, my + mh - 22, mw, 1, '#2f2015');
    lit(x, 18, 16, 90, 0.34, '255,190,104');
  });
}

/* what the figure and its reflection show now, by stage: the beat reads it, so a pick or a turn never restarts the breath */
const STANDS = new WeakMap();
/* the mask set of the look last asked for; a look with no dye asks for none */
let MASKS = null, maskFor = '';
const masksFor = (doc, sprite, again) => {
  if (maskFor === sprite) return;
  maskFor = sprite;
  outfitMasks(doc, new URL(import.meta.url).searchParams.get('v') || '', [sprite]).then((m) => { MASKS = m; again(); }, () => { /* the look stays as it was drawn */ });
};

function patchRoom(stage, ctx, r, f, dir, priced, again) {
  cls(stage, 'is-priced', priced);
  const fresh = markup(stage, '<span class="sp-room"></span><canvas class="sp-me" width="64" height="64" role="img" aria-label="' + esc(t('shop.wd_preview')) + '"></canvas>'
    + '<span class="sp-glass" aria-hidden="true"><canvas class="sp-back" width="64" height="64"></canvas></span>' + IK.btn(t('shop.wd_turn'), { act: 'wd-turn', cls: 'sp-turn' }));
  const wall = stage.querySelector('.sp-room'), h = Math.round(stage.clientHeight / 2) || 158;
  if (wall.getAttribute('data-h') !== String(h)) { drawFor(ctx.doc); wall.replaceChildren(room(h)); attr(wall, 'data-h', String(h)); }
  const parts = OUTFIT_ROWS[f.id].regions, dyes = r.o && fits(f) && parts.length ? dyesOf(lookColors(f.sprite, r.o.base), ctx.doc) : [];
  if (dyes.some(Boolean)) masksFor(ctx.doc, f.sprite, again);
  const now = STANDS.get(stage) || { frame: 0 }, at = TURN.indexOf(dir);
  STANDS.set(stage, Object.assign(now, { sprite: f.sprite, dyes, dirs: [dir, TURN[(at + TURN.length / 2) % TURN.length]] }));
  const draw = () => {
    const { art } = artNow();
    if (art) [stage.querySelector('.sp-me'), stage.querySelector('.sp-back')].forEach((c, i) => { if (c) drawOutfit(c, art, now.sprite, { dir: now.dirs[i], frame: now.frame, dyes: now.dyes, masks: MASKS }); });
  };
  draw();
  if (fresh) beat(stage.querySelector('.sp-me'), 200, () => { now.frame++; draw(); return true; });
}

/* ── THE COUNTER ── */
function panHtml(ctx, r, f) {
  const own = r.cs && roleOf(r.cs), worn = r.o && r.o.worn && r.o.worn !== f.id ? outfitOfLook(r.o.worn) : own ? ROLE_OUTFIT[own.id] : null, had = worn ? OUTFIT_ROWS[worn] : null;
  const owned = !!r.o && r.o.owned.has(f.id), heroes = heroesOf(ctx);
  return (heroes.length > 1 ? whoHtml(heroes, r.cs.slot) : '') + '<header class="sp-look-h"><h3 class="sp-nm">' + esc(f.label) + '</h3><p class="sp-ty">' + esc(t('shop.wd_cosmetic')) + '</p></header>'
    + (fits(f) ? IK.row(t('character.weapon'), everyWeapon(f.id) ? t('annex.every_weapon') : swing(f.id)) : IK.row(t('character.weapon'), f.why, { tone: 'loss' }))
    + (OUTFIT_ROWS[f.id].regions.length ? IK.row(t('annex.dyeable'), dyed(f.id), { cls: 'is-hint', attrs: { 'data-hs-act': 'wd-dyes', 'data-look': f.id } }) : IK.row(t('annex.dyeable'), dyed(f.id)))
    + (!r.o ? '' : f.kept ? IK.row(t('character.available'), t('shop.wd_kept_line'), { tone: 'gain' }) : IK.row(t('character.available'), t(owned ? 'annex.premium_on' : 'shop.wd_needs_premium'), { tone: owned ? '' : 'loss' }))
    + (fits(f) && had ? IK.row(t('annex.replaces'), had.label) : '');
}

/* the question Keep asks, from the server's price and balance now; null when it no longer applies */
const askOf = (r, f) => (f.keep.shown && !f.keep.off ? { q: t('annex.keep_ask', { look: f.label, n: whole(f.offer.crowns) }),
  rows: [[t('annex.available_to'), t('annex.every_hero')], [t('annex.crowns_left'), whole(r.c.balance - f.offer.crowns)]], yes: t('annex.keep') } : null);

function footHtml(r, sc, f) {
  if (sc.ask && !sc.pending) return askHtml(askOf(r, f));
  const press = f.canTakeOff ? IK.btn(t('shop.wd_take_off'), { act: 'wd-off', off: sc.pending, cls: f.keep.shown ? '' : 'is-wide' })
    : IK.btn(t('controls.equip'), { act: 'wd-equip', primary: f.canEquip, off: sc.pending || !f.canEquip, cls: f.keep.shown ? '' : 'is-wide', attrs: { 'data-off-why': f.why || '' } });
  /* the balance, or why it cannot pay today, on one line over the presses */
  const have = r.c && r.c.balance !== null ? whole(r.c.balance) : '', purse = !f.keep.shown || !have ? '' : f.keep.why ? IK.row(f.keep.why, t('annex.crowns_n', { n: have }), { cls: 'is-short' }) : IK.row(t('annex.crowns'), have);
  return saidHtml(sc.msg) + purse
    + '<div class="sp-acts">' + press + (f.keep.shown ? IK.btn(t('annex.keep_press', { n: whole(f.offer.crowns) }), { act: 'wd-keep', off: sc.pending || f.keep.off, attrs: { 'data-off-why': f.keep.why || '' } }) : '') + '</div>';
}

/** Draw the tab: the shelves into `left`, the fitting room and the look's facts into `counter`. */
export function patchFitting(left, counter, ctx, sc, view, again) {
  const r = readOf(ctx, view), f = pickedOf(sc, r);
  wantArt(ctx.doc, r.list.map((x) => x.sprite), again);
  if (sc.ask && !sc.pending && JSON.stringify(askOf(r, f)) !== sc.ask.said) sc.ask = null;
  cls(counter, 'is-picked', false);
  patchLooks(left, r, view, f);
  patchRoom(counter.querySelector('.sp-stage'), ctx, r, f, TURN[sc.wd.dir % TURN.length], f.keep.shown, again);
  markup(counter.querySelector('.sp-pan'), panHtml(ctx, r, f));
  markup(counter.querySelector('.sp-foot'), footHtml(r, sc, f));
  paintFaces(counter, ctx);
}

function dyeTip(id) {
  return IK.tip({ name: t('annex.dyeable'), sub: OUTFIT_ROWS[id].label }, IK.row(t('annex.dye_parts'), dyed(id)) + IK.row(t('annex.dyed_in'), t('annex.dyed_in_v')), IK.row(t('annex.colors'), t('annex.colors_v')));
}
function lookTip(f, r) {
  const has = !!r.o && r.o.owned.has(f.id);
  return IK.tip({ name: f.label, sub: kindOf(f.id) }, IK.row(t('character.weapon'), everyWeapon(f.id) ? t('annex.every_weapon') : swing(f.id)) + IK.row(t('annex.dyeable'), dyed(f.id))
    + (f.keep.shown ? IK.row(t('annex.price_keep'), t('annex.crowns_n', { n: whole(f.offer.crowns) })) : ''),
  IK.row(t('character.available'), f.kept ? t('shop.wd_kept_line') : t(has ? 'annex.premium_on' : 'shop.wd_needs_premium'), { tone: f.kept || has ? '' : 'loss' }));
}

/** One gesture on the tab; true when it was the tab's. */
export function actFitting(ctx, sc, view, action, ev, el, repaint) {
  if (ev.type === 'mouseover') {
    const id = el.getAttribute('data-look');
    if (action === 'wd-dyes') showHtml(ctx.doc, el, 'dyes|' + id, () => dyeTip(id));
    else if (action === 'wd-pick') { const r = readOf(ctx, view), f = r.list.find((x) => x.id === id); if (f) showHtml(ctx.doc, el, ['look', id, r.cs.slot, f.state, f.keep.words].join('|'), () => lookTip(f, r)); }
    return false;
  }
  if (ev.type === 'click') {
    if (action === 'wd-shelf') { view.shelf = el.getAttribute('data-shelf'); const box = el.closest('.sp-left').querySelector('.sp-case'); repaint(); box.scrollTop = 0; return true; }
    if (action === 'who') {
      view.who = Number(el.getAttribute('data-slot'));
      /* the next hero stands in what they wear, else in the look on the figure when it has their weapon */
      const r = readOf(ctx, view), f = r.list.find((x) => x.id === sc.wd.pick);
      if ((r.o && r.list.some((x) => x.id === r.o.worn)) || !f || !fits(f)) sc.wd.pick = null;
      sc.ask = null; sc.msg = ''; repaint();
      return true;
    }
    if (action === 'confirm-no') { sc.ask = null; repaint(); return true; }
    if (['wd-pick', 'wd-equip', 'wd-off'].includes(action)) sc.ask = null;
    if (action === 'wd-pick') hideTip(ctx.doc);
    if (action === 'wd-keep' || action === 'confirm-yes') {
      const r = readOf(ctx, view), now = askOf(r, pickedOf(sc, r)), said = now ? JSON.stringify(now) : '';
      if (action === 'wd-keep' || !now || !sc.ask || sc.ask.said !== said) { sc.ask = action === 'wd-keep' && now ? { key: 'keep', said } : null; sc.msg = ''; repaint(); return true; }
      sc.ask = null;
      return actWardrobe({ ...ctx, character: r.cs }, sc, 'wd-keep', ev, el, repaint);
    }
  }
  return actWardrobe({ ...ctx, character: heroOf(ctx, view) }, sc, action, ev, el, repaint);
}
