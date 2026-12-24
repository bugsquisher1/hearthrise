// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/store/packs.js — FOUNDER PACKS: the ladder on the left, each pack's fire taller than the last; the picked pack's looks round the Great
// Hearth, the hero on screen under its title, and what it holds in rows. A pack owned puts its title on a hero and a name on the Founders' Stone.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/store.js';
import { NAME_COLOR_FROM_TIER, SHOP_LOOKS, SHOP_TIERS, shopTier, tierLooks, usd } from '../../../data/paid-shop.js';
import { OUTFITS, OUTFIT_VERSIONS } from '../../../data/hunt-outfits.js';
import { OUTFIT_ROWS } from '../../../data/outfits.js';
import { say } from '../../../data/lang.js';
import { roleOf, nameOf as heroName } from '../../../session/item-sections.js';
import { heroSprite } from '../../../session/hero-look.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, markup, text } from '../../../render/paint.js';
import { listWords, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { artNow, wantArt } from '../wardrobe.js';
import { loadArt } from '../town-iron/brush.js';
import { STATE_WORDS, days, nameOf, offerOf, sellHtml, soldWords, stateOf, termsRows } from './parts.js';
import { STAGE, paintFlame, playScene } from './scene.js';

export const stageHtml = (plate) => '<div class="st-stage"><canvas class="st-scene" width="' + STAGE[0] + '" height="' + STAGE[1] + '" aria-hidden="true"></canvas>' + plate + '</div>';
export const packsHtml = () => '<div class="st-packs"><div class="st-ladder" role="listbox" aria-label="' + esc(t('store.tab_packs')) + '"></div><div class="st-side">'
  + stageHtml('<p class="st-plate"><b></b> <span></span></p>')
  + '<div class="st-facts"></div><div class="st-foot"></div></div></div>';

/* the pack a first look opens on: the next one up from what the account owns, and the middle of the ladder for one that owns none */
const firstPick = (shop) => (shop.tier < 2 ? 4 : Math.min(SHOP_TIERS.length, shop.tier));
/** The ladder's rungs: the packs, and the game alone for an account that has not bought it. */
const rungsOf = (shop) => SHOP_TIERS.filter((r) => r.tier > 1 || (shop.tier === 0 && !shop.tester));

function rungHtml(shop, row, on) {
  const st = stateOf(shop, row.tier), o = offerOf(shop, row.id), left = !st && o && Number.isInteger(o.left) ? t('store.left_n', { n: whole(o.left) }) : '';
  const end = st ? '<b class="st-is is-' + st + '">' + esc(t(STATE_WORDS[st])) + '</b>' : '<b>' + esc(usd(o.cents)) + '</b>';
  return '<button type="button" role="option" class="st-rung' + (on ? ' is-on' : '') + '" aria-selected="' + on + '" data-hs-act="st-pack" data-tier="' + row.tier + '"><canvas class="st-flame" width="36" height="32" data-tier="' + row.tier + '" aria-hidden="true"></canvas>'
    + '<span class="st-rn">' + esc(nameOf(row.id)) + (left ? '<small>' + esc(left) + '</small>' : '') + end + '</span></button>';
}

/* the pack's looks as the hero on screen would wear them, or as each was drawn where that hero's weapon has no version */
const spritesOf = (cs, n) => { const role = roleOf(cs), looks = tierLooks(n); return looks.length ? looks.map((id) => (role && (OUTFIT_VERSIONS[id] || {})[role.id]) || OUTFITS[id]) : [heroSprite(cs)]; };
const looksWords = (n) => { const all = tierLooks(n); return all.length > 5 ? t('store.every_look', { n: whole(all.length) }) : listWords(all.map((id) => OUTFIT_ROWS[id].label), 5); };

function factsHtml(shop, row, hero) {
  const n = row.tier, o = offerOf(shop, row.id), st = stateOf(shop, n), up = !st && shop.tier > 0;
  const holds = IK.row(nameOf('game'), t('store.full_game')) + IK.row(t('store.premium'), up && o.days ? '+' + days(o.days) : days(row.days))
    + (row.title ? IK.row(t('store.title'), say(row.title)) : '') + (tierLooks(n).length ? IK.row(t('store.looks'), looksWords(n), { cls: 'is-long' }) : '')
    + (n >= NAME_COLOR_FROM_TIER ? IK.row(t('store.name_color'), '<span data-founder="' + n + '">' + esc(hero) + '</span>', { html: true }) : '') + (row.title ? IK.row(t('store.stone'), t('store.stone_v')) : '');
  const price = st ? IK.row(t('store.price'), usd(row.cents)) + IK.row(t('store.status'), t(STATE_WORDS[st]), { tone: st === 'owned' ? 'gain' : '' }) : (up ? IK.row(t('store.full_price'), usd(o.full)) + IK.row(t('store.upgrade'), usd(o.cents), { tone: 'gold' }) : IK.row(t('store.price'), usd(o.cents), { tone: 'gold' }))
    + termsRows() + (row.limited ? IK.row(t('store.sold'), soldWords(shop)) : '') + (Number.isInteger(o.left) ? IK.row(t('store.left'), t('store.left_n', { n: whole(o.left) })) : '');
  return '<div>' + IK.sec(t('store.includes')) + holds + '</div><div>' + IK.sec(t('store.purchase')) + price + '</div>';
}

/* what an owned pack does for the hero on screen */
function wearHtml(shop, sc, cs) {
  const on = shop.title_slots.includes(cs.slot), stone = shop.stone_slot === cs.slot;
  return '<div class="st-acts">' + IK.btn(t(stone ? 'store.off_stone' : 'store.on_stone'), { act: 'st-show', off: sc.pending, attrs: { 'data-what': 'stone', 'data-on': stone ? '0' : '1' } })
    + IK.btn(t(on ? 'store.title_off' : 'store.wear_title'), { act: 'st-show', primary: !on, off: sc.pending, attrs: { 'data-what': 'title', 'data-on': on ? '0' : '1' } }) + '</div>';
}

export function patchPacks(page, ctx, store, sc, again) {
  const shop = store.shop, cs = ctx.character, rungs = rungsOf(shop);
  if (!rungs.some((r) => r.tier === sc.pack)) sc.pack = firstPick(shop);
  const row = shopTier(sc.pack), hero = heroName(cs) || '', st = stateOf(shop, row.tier);
  markup(page.querySelector('.st-ladder'), rungs.map((r) => rungHtml(shop, r, r === row)).join(''));
  const plate = page.querySelector('.st-plate');
  attr(plate, 'data-founder', row.tier >= NAME_COLOR_FROM_TIER ? String(row.tier) : null);
  text(plate.querySelector('b'), hero);
  text(plate.querySelector('span'), row.title ? say(row.title) : '');
  markup(page.querySelector('.st-facts'), factsHtml(shop, row, hero));
  markup(page.querySelector('.st-foot'), row.tier > 1 && st === 'owned' ? wearHtml(shop, sc, cs) : st ? '' : sellHtml(store, sc, row.id, t(shop.tier ? 'store.upgrade_for' : 'store.buy', { price: usd(offerOf(shop, row.id).cents) })));

  stage(page, ctx, sc, row.tier, spritesOf(cs, row.tier), again);
}

/** The picture of `sprites` by the fire of pack `n`, kept moving; the page's `.st-scene` and any rung's flame. */
export function stage(page, ctx, sc, n, sprites, again) {
  const canvas = page.querySelector('.st-scene'), now = sc.scene || (sc.scene = { tier: 0, sprites: [] });
  Object.assign(now, { tier: n, sprites });
  wantArt(ctx.doc, [...now.sprites, ...SHOP_LOOKS.map((l) => OUTFITS[l.look])], again);
  loadArt(ctx.doc, 'store').then(() => {
    if (!canvas.isConnected) return;
    for (const f of page.querySelectorAll('.st-flame:not([data-lit])')) if (paintFlame(f, Number(f.getAttribute('data-tier')))) attr(f, 'data-lit', '');
    const sig = n + '|' + artNow().gen + '|' + now.sprites.join();
    if (!canvas.hasAttribute('data-on')) { attr(canvas, 'data-on', ''); playScene(canvas, now); } else if (canvas.getAttribute('data-sig') !== sig && now.draw) now.draw();
    attr(canvas, 'data-sig', sig);
  });
}
