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
import { OUTFIT_ROWS, VERSION_ROLES, lookColors, outfitOfLook, versionLacks, versionRoles } from '../../../data/outfits.js';
import { ROLE_OUTFIT, WEAPON_OUTFIT } from '../../../data/hunt-outfits.js';
import { WEAPON_WORDS } from '../../../data/hunt-hud.js';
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
import { drawFor } from '../town-iron/brush.js';
import { fittingRoom } from '../town-iron/fitting-room.js';
import { beat } from '../town-iron/strip.js';
import { askHtml, heroAt, heroesOf, paintFaces, saidHtml, whoHtml } from './parts.js';
import { fitShelves, shelfHtml } from './shelves.js';
import { breathAt } from '../../../render/motion.js';

/* a look on its shelf: this part of its 64 px frame, feet on the board (every wardrobe look's idle ends at row 58) */
const STAND = Object.freeze([2, 6, 60, 54]);

const heroOf = (ctx, view) => (view.who === null ? ctx.character : heroAt(ctx, view.who));
const swing = (id) => { const w = OUTFIT_ROWS[id].swing; return w ? t('shop.swing_' + w) : ''; };
/* the weapons a look is drawn with, in words: a look for the four older ones names the newer ones it lacks */
const weaponsOf = (id) => {
  const r = versionRoles(id), lacks = versionLacks(id);
  if (r && !VERSION_ROLES.every((k) => k === 'skirmisher' || r.includes(k))) return swing(id);
  return lacks.length ? t('annex.every_weapon_but', { weapons: lacks.map((w) => WEAPON_WORDS[w]).join(', ') }) : t('annex.every_weapon');
};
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

function patchLooks(host, r, view, pick, again) {
  const tabs = FILTERS.filter(([k]) => k !== 'kept' || (r.c && r.c.open) || r.list.some((f) => f.kept));
  if (!tabs.some(([k]) => k === view.shelf)) view.shelf = 'all';
  markup(host.querySelector('.sp-cats'), tabs.map(([k, w, has]) => IK.tab(t(w), { on: k === view.shelf, n: r.list.filter(has).length, act: 'wd-shelf', attrs: { 'data-shelf': k } })).join(''));
  const box = host.querySelector('.sp-case'), shelves = shelvesOf(r, view), kind = 'is-looks' + (r.c && r.c.open ? ' is-priced' : '');
  fitShelves(box, 'looks|' + view.shelf + '|' + r.cs.slot, (cols) => markup(box, shelves.map(([head, note, looks]) => shelfHtml(cols, { head, note }, looks.map((f) => lookHtml(f, r)), kind)).join('')
    || '<p class="sp-note">' + esc(t('annex.none_kept')) + '</p>'), false, again);
  for (const b of box.querySelectorAll('.sp-look')) attr(b, 'aria-pressed', String(b.getAttribute('data-look') === pick.id));
  const { art, gen } = artNow();
  if (art) for (const c of box.querySelectorAll('canvas[data-sprite]')) if (c.getAttribute('data-gen') !== String(gen) && drawOutfit(c, art, c.getAttribute('data-sprite'), { scale: 1, crop: STAND })) attr(c, 'data-gen', String(gen));
}

/* ── THE FITTING ROOM (../town-iron/fitting-room.js) and who stands in it ── */
/* what the figure and its reflection show now, by stage: the beat reads it, so a pick or a turn never restarts the breath */
const STANDS = new WeakMap();
/* the mask set of the look last asked for; a look with no dye asks for none */
let MASKS = null, maskFor = '';
const masksFor = (doc, sprite, again) => {
  if (maskFor === sprite) return;
  maskFor = sprite;
  outfitMasks(doc, new URL(import.meta.url).searchParams.get('v') || '', [sprite]).then((m) => { MASKS = m; again(); }, () => { /* the look stays as it was drawn */ });
};

/* the room behind them, drawn again only when it stands at another height */
function hangRoom(stage, ctx) {
  const wall = stage.querySelector('.sp-room'), h = Math.round(stage.clientHeight / 2) || 158;
  if (wall.getAttribute('data-h') !== String(h)) { drawFor(ctx.doc); wall.replaceChildren(fittingRoom(h)); attr(wall, 'data-h', String(h)); }
}
function patchRoom(stage, ctx, r, f, dir, priced, again) {
  cls(stage, 'is-priced', priced);
  const fresh = markup(stage, '<span class="sp-room"></span><canvas class="sp-me" width="64" height="64" role="img" aria-label="' + esc(t('shop.wd_preview')) + '"></canvas>'
    + '<span class="sp-glass" aria-hidden="true"><canvas class="sp-back" width="64" height="64"></canvas></span>' + IK.btn(t('shop.wd_turn'), { act: 'wd-turn', cls: 'sp-turn' }));
  hangRoom(stage, ctx);
  const parts = OUTFIT_ROWS[f.id].regions, dyes = r.o && fits(f) && parts.length ? dyesOf(lookColors(f.sprite, r.o.base), ctx.doc) : [];
  if (dyes.some(Boolean)) masksFor(ctx.doc, f.sprite, again);
  const now = STANDS.get(stage) || { frame: 0 }, at = TURN.indexOf(dir);
  STANDS.set(stage, Object.assign(now, { sprite: f.sprite, dyes, dirs: [dir, TURN[(at + TURN.length / 2) % TURN.length]] }));
  const draw = () => {
    const { art } = artNow();
    if (art) [stage.querySelector('.sp-me'), stage.querySelector('.sp-back')].forEach((c, i) => { if (c) drawOutfit(c, art, now.sprite, { dir: now.dirs[i], frame: breathAt(now.frame * 200), dyes: now.dyes, masks: MASKS }); });
  };
  draw();
  if (fresh) beat(stage.querySelector('.sp-me'), 200, () => { now.frame++; draw(); return true; });
}

/* ── THE COUNTER ── */
function panHtml(ctx, r, f) {
  const own = r.cs && roleOf(r.cs), worn = r.o && r.o.worn && r.o.worn !== f.id ? outfitOfLook(r.o.worn) : own ? WEAPON_OUTFIT[own.weapon] || ROLE_OUTFIT[own.id] : null, had = worn ? OUTFIT_ROWS[worn] : null;
  const owned = !!r.o && r.o.owned.has(f.id), heroes = heroesOf(ctx);
  return (heroes.length > 1 ? whoHtml(heroes, r.cs.slot, 'is-under') : '') + '<header class="sp-look-h"><h3 class="sp-nm">' + esc(f.label) + '</h3><p class="sp-ty">' + esc(t('shop.wd_cosmetic')) + '</p></header>'
    + (fits(f) ? IK.row(t('character.weapon'), weaponsOf(f.id)) : IK.row(t('character.weapon'), f.why, { tone: 'loss' }))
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
  patchLooks(left, r, view, f, again);
  patchRoom(counter.querySelector('.sp-stage'), ctx, r, f, TURN[sc.wd.dir % TURN.length], f.keep.shown, again);
  markup(counter.querySelector('.sp-pan'), panHtml(ctx, r, f));
  markup(counter.querySelector('.sp-foot'), footHtml(r, sc, f));
  paintFaces(counter, ctx);
  fit(counter);
  hangRoom(counter.querySelector('.sp-stage'), ctx);
}
/* EVERY FACT IS IN VIEW: a hunt's window is lower than the town's, so the fitting room is drawn at two times (src/styles/iron-shop.css [data-low]), then not at
   all: the look still stands on its shelf */
function fit(counter) {
  const pan = counter.querySelector('.sp-pan');
  for (const low of ['0', '1', '2']) { attr(counter, 'data-low', low); if (pan.scrollHeight <= pan.clientHeight + 1) return; }
}

function dyeTip(id) {
  return IK.tip({ name: t('annex.dyeable'), sub: OUTFIT_ROWS[id].label }, IK.row(t('annex.dye_parts'), dyed(id)) + IK.row(t('annex.dyed_in'), t('annex.dyed_in_v')), IK.row(t('annex.colors'), t('annex.colors_v')));
}
function lookTip(f, r) {
  const has = !!r.o && r.o.owned.has(f.id);
  return IK.tip({ name: f.label, sub: kindOf(f.id) }, IK.row(t('character.weapon'), weaponsOf(f.id)) + IK.row(t('annex.dyeable'), dyed(f.id))
    + (f.keep.shown ? IK.row(t('annex.price_keep'), t('annex.crowns_n', { n: whole(f.offer.crowns) })) : ''),
  IK.row(t('character.available'), f.kept ? t('shop.wd_kept_line') : t(has ? 'annex.premium_on' : 'shop.wd_needs_premium'), { tone: f.kept || has ? '' : 'loss' }));
}

/* what a press did, said of the look it did it to */
const SAID = Object.freeze({ on: (f) => t('annex.look_on', { look: f.label }), off: (f) => t('annex.look_off', { look: f.label }) });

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
  return actWardrobe({ ...ctx, character: heroOf(ctx, view) }, sc, action, ev, el, repaint, SAID);
}
