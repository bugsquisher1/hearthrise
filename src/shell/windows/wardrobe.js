// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/wardrobe.js — THE SHOP'S WARDROBE TAB: THE SHOP LOOKS ON TWO SHELVES (the wardrobe calls of 2026-12-14).
//
// Two shelves, "Place looks" and "Showpieces" (src/data/outfits.js `shop`), each look a small idle portrait (the World's own sprite at
// a whole-number scale, smoothing off), its name and its state for THIS hero: Wearing, Premium (worn while Premium runs), Kept (the
// account keeps it for every hero) or Needs Premium. A look is drawn with one weapon: the hero equips it only with a role it has a VERSION
// for (src/data/hunt-outfits.js OUTFIT_VERSIONS; the role is the server's `role` section, never a client value; hr_outfit_set refuses the
// rest, 1265-outfit-versions.sql). The looks with no version for this hero's weapon sit AFTER the shelves in one quiet rack under one
// counted line ("No Bow or crossbow version yet: 15 looks"), greyed, never hidden, so the player knows they exist (live playthrough
// 2026-12-15: a row of identical "No version" tiles read as a broken shop). Each look says how it is had (Comes with Premium, Yours while
// Premium runs, Kept for every hero). The worn look reads Wearing and its press is Take off (hr_outfit_set with no look, never refused).
// Picking one shows a large turning preview (the version for this hero's role, else the look as drawn) with Equip (ONE hr_outfit_set)
// and, ONLY while the server's `crowns.open` is true, Keep for its Crowns with the balance (ONE hr_crown_store_buy at the section's price,
// src/session/crown-intents.js): off with its why when the balance is short or the day's buys are spent. While the store is closed no
// Crowns price shows anywhere. Every state and number renders from the envelope (CLAUDE.md §6); every press is off while one is out.
// Loaded on the tab's first open (src/shell/window-door.js paneDoor): shop.js passes its own scratch, so the tab shares the Shop's line.
// ════════════════════════════════════════════════════════════════════════
import { OUTFIT_ROWS, OUTFIT_IDS } from '../../data/outfits.js';
import { OUTFITS, outfitSprite } from '../../data/hunt-outfits.js';
import { FACINGS } from '../../data/world/art-budget.js';
import { outfitOf } from '../../session/character-sections.js';
import { roleOf } from '../../session/item-sections.js';
import { crownsOf } from '../../session/crowns-sections.js';
import { keepLook } from '../../session/crown-intents.js';
import { outfitArt, drawOutfit, FIGURE } from '../../render/outfit-sprite.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent, sayOff } from '../intent-words.js';
import { t } from '../../render/player-text.js';
import { versionWhy, noVersionHead } from './character/outfit-looks.js';

/* The shelves in order: [shop value, heading key]; the quiet rack of looks with no version for this hero's weapon follows them */
const SHELVES = Object.freeze([['place', 'shop.wd_place'], ['show', 'shop.wd_show']]);
const QUIET = 'none';
/* The turn order of the preview: clockwise from facing the viewer. */
const TURN = Object.freeze(['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'].filter((d) => FACINGS.includes(d)));

/** The wardrobe's looks in shelf and row order. */
export const WARDROBE_IDS = Object.freeze(SHELVES.flatMap(([shelf]) => OUTFIT_IDS.filter((id) => OUTFIT_ROWS[id].shop === shelf)));

/**
 * One look's facts for this hero, every one from the server's sections: { id, label, shelf, state, word, why, get, worn, canEquip, kept,
 * sprite, offer, keep: { shown, off, why, words } }. `state`: 'worn' | 'premium' | 'kept' | 'needs_premium' | 'no_version' | 'unknown' (no
 * outfit section yet: everything off). A look with no version for the hero's role is no_version whatever else holds; `worn` still says
 * the hero has it on (a weapon change never takes a look off), so Take off is offered either way. `get`: how the look is had. Pure.
 * @param {string} id
 * @param {{ worn: string|null, owned: Set<string> }|null} o   outfitOf
 * @param {{ id: string, weapon: string }|null} role           roleOf (the server's)
 * @param {ReturnType<typeof crownsOf>} c                      crownsOf, or null
 */
export function lookFacts(id, o, role, c) {
  const r = OUTFIT_ROWS[id];
  const kept = !!c && c.owned.has(id);
  const noVersion = versionWhy(id, role);
  const fits = !noVersion;
  const owned = !!o && o.owned.has(id);
  const worn = !!o && o.worn === id;
  const state = !o ? 'unknown' : !fits ? 'no_version' : worn ? 'worn' : owned ? (kept ? 'kept' : 'premium') : 'needs_premium';
  const why = state === 'no_version' ? noVersion : state === 'needs_premium' ? t('shop.wd_needs_premium') : null;
  /** @type {Record<string, string>} */
  const wordOf = { worn: t('shop.wd_worn'), premium: t('shop.wd_premium'), kept: t('shop.wd_kept'), needs_premium: t('shop.wd_needs_premium') };
  /* a quiet tile carries no word of its own: its rack's one line says why (its title still does) */
  const word = worn ? t('shop.wd_worn') : wordOf[state] || '';
  /* HOW IT IS HAD: kept by the account, yours while Premium runs, or what it comes with (a shop look is a Premium outfit row) */
  const get = !o ? '' : kept ? t('shop.wd_kept_line') : owned ? t('shop.wd_premium_line')
    : r.premium && state !== 'needs_premium' ? t('shop.wd_get_premium') : '';
  /* THE STORE, only while the server says it is open: its price, the account's balance and the day's buys */
  const offer = c && c.open ? c.store.get(id) || null : null;
  const shown = !!offer && !kept;
  const short = shown && c.balance !== null && c.balance < offer.crowns ? offer.crowns - c.balance : 0;
  const spent = shown && c.perDay !== null && c.today !== null && c.today >= c.perDay;
  const keepWhy = !shown ? null : c.balance === null ? t('shop.wd_loading') : short ? t('shop.wd_short', { crowns: whole(short) }) : spent ? t('shop.wd_day') : null;
  return {
    id, label: r.label, shelf: r.shop, state, word, why, get, worn, kept,
    canEquip: state === 'premium' || state === 'kept',
    /* the version this hero's role draws; a look with none shows as it was drawn, so the player sees what it is */
    sprite: fits && role ? outfitSprite(id, role.id) : OUTFITS[id],
    offer,
    keep: { shown, off: !!keepWhy, why: keepWhy, words: shown ? t('shop.wd_keep', { crowns: whole(offer.crowns) }) : '' },
  };
}

/** Every look's facts for this hero, in shelf order, the looks with no version for its weapon after the rest. Pure (reads the session's sections). */
export function wardrobeOf(cs) {
  const o = outfitOf(cs), role = roleOf(cs), c = crownsOf(cs);
  const list = WARDROBE_IDS.map((id) => lookFacts(id, o, role, c));
  return list.filter((f) => f.state !== 'no_version').concat(list.filter((f) => f.state === 'no_version'));
}
/* the rack a look sits in: its shelf, or the quiet rack */
const rackOf = (f) => (f.state === 'no_version' ? QUIET : f.shelf);

/* The pane's own display scratch on the Shop's: the look picked and the preview's facing */
const wd = (sc) => { if (!sc.wd) sc.wd = { pick: null, dir: 0 }; return sc.wd; };
/* The look shown: the one picked, else the worn one when it is a shop look, else the first this hero can equip, else the first. */
function pickOf(sc, list, o) {
  const w = wd(sc);
  if (w.pick && list.some((f) => f.id === w.pick)) return w.pick;
  const worn = o && o.worn && list.find((f) => f.id === o.worn);
  return (worn || list.find((f) => f.canEquip) || list[0]).id;
}

/* THE ART: the hero sets the portraits need, each loaded once a page (outfit-sprite.js outfitArt); `gen` moves when more lands, so every
   canvas drawn before is drawn again. Nothing stands in while it loads: the canvases stay blank. */
let ART = null, artKey = null, gen = 0;
const wanted = new Set();
function wantArt(doc, sprites, again) {
  if (!doc || !doc.baseURI) return;
  let more = false;
  for (const s of sprites) if (!wanted.has(s)) { wanted.add(s); more = true; }
  if (!more && artKey !== null) return;
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const list = [...wanted], key = list.join();
  if (key === artKey) return;
  artKey = key;
  outfitArt(doc, v, list).then((a) => { if (artKey === key) { ART = a; gen++; again(); } }).catch(() => { if (artKey === key) artKey = null; });
}
function paint(canvas, sprite, dir) {
  if (!canvas || !ART) return;
  const sig = sprite + '|' + dir + '|' + gen;
  if (canvas.getAttribute('data-sig') === sig) return;
  if (drawOutfit(canvas, ART, sprite, { dir, scale: 1, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}

/** The tab's skeleton. */
export function wardrobeHtml() {
  return '<div class="hw-wd">'
    + '<div class="hw-wd-racks">' + SHELVES.map(([shelf, head]) => '<h3 class="hw-ledger-head hw-wd-head is-on" data-shelf="' + shelf + '">' + esc(t(head)) + '</h3>'
      + '<ul class="hw-wd-rack" data-shelf="' + shelf + '" aria-label="' + esc(t(head)) + '"></ul>').join('')
    + '<h3 class="hw-ledger-head hw-wd-head hw-wd-none" data-shelf="' + QUIET + '"></h3><ul class="hw-wd-rack is-quiet" data-shelf="' + QUIET + '"></ul></div>'
    + '<div class="hw-wd-look">'
    + '<div class="hw-wd-stage"><canvas class="hw-wd-preview" width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-label="' + esc(t('shop.wd_preview')) + '"></canvas>'
    + '<button type="button" class="hh-tool hw-wd-turn" data-hs-act="wd-turn">' + esc(t('shop.wd_turn')) + '</button></div>'
    + '<p class="hw-wd-name"></p><p class="hw-cap hw-wd-state"></p><p class="hw-cap hw-wd-get"></p>'
    + '<div class="hw-wd-do"><button type="button" class="hh-tool" data-hs-act="wd-equip">' + esc(t('controls.equip')) + '</button>'
    + '<button type="button" class="hw-primary hw-wd-keep" data-hs-act="wd-keep"></button></div>'
    + '<p class="hw-cap hw-wd-crowns"></p><p class="hs-note">' + esc(t('shop.wd_cosmetic')) + '</p>'
    + '</div></div>';
}

/** Patch the tab. `sc` is the Shop's scratch (pending, msg); `repaint` patches the Shop again. */
export function patchWardrobe(root, ctx, sc, repaint) {
  const cs = ctx.character;
  const o = outfitOf(cs), c = crownsOf(cs);
  const list = wardrobeOf(cs);
  const pick = pickOf(sc, list, o);
  const dir = TURN[wd(sc).dir % TURN.length];
  wantArt(ctx.doc, list.map((f) => f.sprite), repaint);
  const quiet = list.filter((f) => rackOf(f) === QUIET);
  const qh = root.querySelector('.hw-wd-none');
  text(qh, quiet.length ? noVersionHead(roleOf(cs), quiet.length) : '');
  cls(qh, 'is-on', quiet.length > 0);
  for (const [shelf] of [...SHELVES, [QUIET]]) {
    const here = list.filter((f) => rackOf(f) === shelf);
    cls(root.querySelector('.hw-wd-head[data-shelf="' + shelf + '"]'), 'is-on', here.length > 0);
    rows(root.querySelector('.hw-wd-rack[data-shelf="' + shelf + '"]'), here, {
      key: (f) => f.id,
      build: (f) => element(ctx.doc, '<li><button type="button" class="hw-wd-tile" data-hs-act="wd-pick" data-look="' + esc(f.id) + '">'
        + '<canvas class="hw-wd-face" width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-hidden="true"></canvas>'
        + '<b>' + esc(f.label) + '</b><small></small></button></li>'),
      patch: (li, f) => {
        const b = li.firstChild;
        attr(b, 'aria-pressed', String(f.id === pick));
        cls(b, 'is-worn', f.worn);
        cls(b, 'is-off', f.state === 'no_version' || f.state === 'needs_premium' || f.state === 'unknown');
        text(b.querySelector('small'), f.word);
        attr(b, 'title', f.why ? f.label + ', ' + f.why : null);
        paint(b.querySelector('canvas'), f.sprite, 's');
      },
    });
  }
  const f = list.find((x) => x.id === pick);
  paint(root.querySelector('.hw-wd-preview'), f.sprite, dir);
  text(root.querySelector('.hw-wd-name'), f.label);
  text(root.querySelector('.hw-wd-state'), [f.worn ? t('shop.wd_worn') : '', f.why || ''].filter(Boolean).join(' · '));
  cls(root.querySelector('.hw-wd-state'), 'is-off', !f.canEquip && !f.worn);
  text(root.querySelector('.hw-wd-get'), f.get);
  /* ONE press: Equip, or Take off on the look the hero has on */
  const eq = root.querySelector('[data-hs-act="wd-equip"]');
  text(eq, f.worn ? t('shop.wd_take_off') : t('controls.equip'));
  prop(eq, 'disabled', sc.pending || (!f.canEquip && !f.worn));
  attr(eq, 'data-off-why', f.canEquip || f.worn ? null : f.why);
  /* KEEP, only while the store is open: its Crowns on the button, the balance under it; off with its why */
  const kb = root.querySelector('[data-hs-act="wd-keep"]');
  cls(kb, 'is-on', f.keep.shown);
  text(kb, f.keep.words);
  prop(kb, 'disabled', sc.pending || !f.keep.shown || f.keep.off);
  attr(kb, 'data-off-why', f.keep.why);
  const open = !!c && c.open && c.balance !== null;
  text(root.querySelector('.hw-wd-crowns'), open ? t('shop.wd_balance', { balance: whole(c.balance) }) + (f.keep.why ? ' · ' + f.keep.why : '') : '');
}

/** One gesture on the tab; true when it was the tab's. */
export function actWardrobe(ctx, sc, action, ev, el, repaint) {
  const cs = ctx.character;
  /* a press on Equip or Keep while it is off says its why on the Shop's line (say-why); nothing is sent */
  if (ev.type === 'pointerdown') {
    if ((action === 'wd-equip' || action === 'wd-keep') && el.disabled && !sc.pending) sayOff(sc, repaint, el.getAttribute('data-off-why'));
    return action === 'wd-equip' || action === 'wd-keep';
  }
  if (ev.type !== 'click') return false;
  if (action === 'wd-pick') { wd(sc).pick = el.getAttribute('data-look'); sc.msg = ''; repaint(); return true; }
  if (action === 'wd-turn') { wd(sc).dir = (wd(sc).dir + 1) % TURN.length; repaint(); return true; }
  const list = wardrobeOf(cs);
  const f = list.find((x) => x.id === pickOf(sc, list, outfitOf(cs)));
  if (action === 'wd-equip') {
    if (f && f.worn) runIntent(sc, repaint, () => cs.saveOutfit(null), t('shop.wd_saving'), () => t('shop.wd_saved'), cs);
    else if (f && f.canEquip) runIntent(sc, repaint, () => cs.saveOutfit(f.id), t('shop.wd_saving'), () => t('shop.wd_saved'), cs);
    return true;
  }
  if (action === 'wd-keep') {
    if (f && f.keep.shown && !f.keep.off) runIntent(sc, repaint, () => keepLook(ctx.account, cs, f.offer), t('shop.wd_keeping'), () => t('shop.wd_kept_line'), cs);
    return true;
  }
  return false;
}
