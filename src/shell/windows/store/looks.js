// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/store/looks.js — LOOKS: every look the Store sells hung in a case, and the picked one worn in the fitting room, front and back.
//
// What a look is to the hero on screen is the Wardrobe's own answer (../wardrobe.js lookFacts), and it is worn through the same intent. A look bought or
// held by a pack is kept by the account for every hero; a hero needs the look's weapon to put it on.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/store.js';
import { SHOP_LOOKS, SHOP_TIERS, usd } from '../../../data/paid-shop.js';
import { OUTFITS } from '../../../data/hunt-outfits.js';
import { OUTFIT_ROWS, VERSION_ROLES, versionRoles } from '../../../data/outfits.js';
import { outfitOf } from '../../../session/character-sections.js';
import { roleOf } from '../../../session/item-sections.js';
import { crownsOf } from '../../../session/crowns-sections.js';
import { drawOutfit } from '../../../render/outfit-sprite.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { TURN, artNow, lookFacts, wantArt } from '../wardrobe.js';
import { drawFor } from '../town-iron/brush.js';
import { fittingRoom } from '../town-iron/fitting-room.js';
import { beat } from '../town-iron/strip.js';
import { nameOf, offerOf, sellHtml, termsRows } from './parts.js';

const CROP = Object.freeze([2, 6, 60, 54]);
/* the room's height in art px (its picture is 186 wide) */
const ROOM_H = 128;

export const looksHtml = () => '<div class="st-looks"><div class="st-case" role="listbox" aria-label="' + esc(t('store.tab_looks')) + '"></div><div class="st-side"><div class="st-room"><span class="st-wall"></span>'
  + '<canvas class="st-me" width="64" height="64" aria-hidden="true"></canvas><span class="st-glass" aria-hidden="true"><canvas class="st-back" width="64" height="64"></canvas></span>' + IK.btn(t('store.turn'), { act: 'st-turn', cls: 'st-turn' }) + '</div>'
  + '<div class="st-facts is-one"></div><div class="st-foot"></div></div></div>';

const lookOf = (shop, row) => {
  const o = offerOf(shop, row.id), kept = shop.looks.includes(row.look);
  return { row, o, kept, end: kept ? t('store.owned') : !o || o.why ? t('store.closed') : usd(o.cents) };
};
const weaponOf = (id) => { const r = versionRoles(id), w = OUTFIT_ROWS[id].swing; return !r || r.length === VERSION_ROLES.length || !w ? t('store.any_weapon') : t('shop.swing_' + w); };

function patchRoom(page, ctx, sc, sprite) {
  const wall = page.querySelector('.st-wall'), me = page.querySelector('.st-me');
  if (!wall.firstChild) { drawFor(ctx.doc); wall.append(fittingRoom(ROOM_H)); }
  const now = sc.room || (sc.room = { frame: 0 });
  Object.assign(now, { sprite, dir: sc.dir % TURN.length, me, back: page.querySelector('.st-back') });
  now.draw = () => {
    const { art } = artNow();
    if (!art) return;
    drawOutfit(now.me, art, now.sprite, { dir: TURN[now.dir], frame: now.frame });
    drawOutfit(now.back, art, now.sprite, { dir: TURN[(now.dir + TURN.length / 2) % TURN.length], frame: now.frame });
  };
  now.draw();
  if (!me.hasAttribute('data-on')) { attr(me, 'data-on', ''); beat(me, 200, () => { now.frame++; now.draw(); return true; }); }
}

/** The look picked and what the hero on screen may do with it. */
export function pickedOf(ctx, store, sc) {
  const cs = ctx.character, row = SHOP_LOOKS.find((l) => l.id === sc.look) || SHOP_LOOKS[0], o = outfitOf(cs);
  return Object.assign(lookOf(store.shop, row), { facts: lookFacts(row.look, o, roleOf(cs), crownsOf(cs)) });
}

export function patchLooks(page, ctx, store, sc, again) {
  const shop = store.shop, now = pickedOf(ctx, store, sc), { facts } = now, id = now.row.look, box = page.querySelector('.st-case');
  sc.look = now.row.id;
  wantArt(ctx.doc, [facts.sprite, ...SHOP_LOOKS.map((l) => OUTFITS[l.look])], again);
  markup(box, SHOP_LOOKS.map((row) => { const l = lookOf(shop, row);
    return '<button type="button" role="option" class="st-hung' + (row === now.row ? ' is-on' : '') + '" aria-selected="' + (row === now.row) + '" data-hs-act="st-look" data-id="' + esc(row.id) + '"><canvas data-sprite="' + esc(OUTFITS[row.look]) + '" width="' + CROP[2] + '" height="' + CROP[3]
      + '" aria-hidden="true"></canvas><span>' + esc(nameOf(row.id)) + '</span><b class="' + (l.kept ? 'is-owned' : '') + '">' + esc(l.end) + '</b></button>'; }).join(''));
  const { art, gen } = artNow();
  if (art) for (const c of box.querySelectorAll('canvas')) if (c.getAttribute('data-gen') !== String(gen) && drawOutfit(c, art, c.getAttribute('data-sprite'), { scale: 1, crop: CROP })) attr(c, 'data-gen', String(gen));
  patchRoom(page, ctx, sc, facts.sprite);
  const pack = SHOP_TIERS.find((r) => r.looks.includes(id));
  markup(page.querySelector('.st-facts'), '<div><h3 class="st-name">' + esc(facts.label) + '</h3>' + IK.row(t('store.used_by'), t('store.every_hero')) + IK.row(t('store.weapon'), weaponOf(id), { tone: facts.state === 'no_version' ? 'loss' : '' })
    + (pack && !now.kept ? IK.row(t('store.in_pack'), nameOf(pack.id)) : '') + (now.o && !now.o.why && !now.kept ? IK.row(t('store.price'), usd(now.o.cents), { tone: 'gold' }) + termsRows() : '') + '</div>');
  markup(page.querySelector('.st-foot'), now.kept
    ? '<div class="st-acts">' + (facts.canTakeOff ? IK.btn(t('store.take_off'), { act: 'st-off', off: sc.pending }) : IK.btn(t('store.equip'), { act: 'st-wear', primary: facts.canEquip, off: sc.pending || !facts.canEquip, attrs: { 'data-off-why': facts.why || '' } })) + '</div>'
    : now.o && !now.o.why ? sellHtml(store, sc, now.row.id, t('store.buy', { price: usd(now.o.cents) })) : '');
}
