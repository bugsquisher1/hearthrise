// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/vitals-hub.js — THE VITALS HUB AT THE CENTRE OF THE ACTION BAR.
//
// Ported from the hunt sim's emblem (prototypes/hunt-sim/ui.js `emblem`, our own
// design; function and layout, never its code), in style-1 tokens:
//   ring       ONE smooth vector ring (Tyler 10-25: "the circle just needs to be
//              smoothed out", overriding the pixel-only rule for this ring): a
//              steel bezel, the gauge channel, the XP ring, the inner disc with
//              "Lv", the level and "XP n%" inside it; flat token colours, no ticks
//   arcs       HP as a red arc on its left, mana as a blue arc on its right,
//              both filling from the bottom along the channel; the XP ring fills
//              gold clockwise from the top as the level fills
//   readouts   "HP 180/220" and its regen a second on the left, "MP 40/60" and
//              its regen on the right
//   stamina    the time left under the ring, with an hourglass, and the gold "+"
//              that buys a refill (stamina-buy.js)
//   sockets    Food (how many the bag holds, the best one's icon) and Charm; a hero whose weapon shoots has the Ammo socket in the
//              Charm's place (Tyler 2026-12-20: "have an Ammo icon on the action bar"): the ammo it shoots when no condition holds,
//              and a press opens its ammo slot in Configure action (action-bar.js), where the pick and its conditions are set
// ONE WIDTH, WHATEVER IT SAYS (QA pass 11: "Food: 4 gp each" widened it until the bar's right frame left a 1024 screen, four-figure HP and mana
// did at 1280): hunt.css .hb-hub gives the hub's sides 79 px each, its longest words' (tests/hud-reachable.mjs HR-14).
// EVERY hero has mana (ruling: 100 + 10 a level for everyone): the mana arc
// and readout always show, carrying whatever the server sends. Every number
// is the server's (CLAUDE.md §6): Level, XP, HP and mana from character-sections.js
// heroVitalsOf, the ONE reader the Character tab shares (r09: the two said Level 4
// and 11), stamina from staminaOf, regen from the hunt section. Built once, patched in place.
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES, ownVersionOf } from '../../data/consumables.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { huntOf, huntBagOf, staminaOf, slotStock } from '../../session/hunt-sections.js';
import { bankOf, equipmentOf, skillsOf } from '../../session/item-sections.js';
import { shootsItem } from '../../data/hunt-roles.js';
import { shotPlan, mainShot } from '../ammo-plan.js';
import { settingsInHunt } from '../bar-draft.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { text, attr, cls } from '../../render/paint.js';
import { whole, gold, hoursMinutes } from '../../render/format.js';
import { glyphSvg } from '../launcher.js';
import { itemIconHtml, itemName } from './bits.js';
import { staminaPlusHtml } from './stamina-buy.js';
import { t } from '../../render/player-text.js';
import { vitalsNow, carriedNow } from '../hud-predict.js';
import { dec } from '../../data/lang.js';

/* THE RING on a 120-unit grid, centre (60, 60), drawn smooth (no crispEdges) at any size the stylesheet gives it.
   From the outside in: the steel bezel (r 59), the gauge channel (r 52, 10 wide) with HP on its left from the bottom
   (104 deg) round to the top (256 deg) and mana the mirror on its right (28 deg gaps top and bottom, no ticks), the
   XP ring (r 43, 5 wide) clockwise from the top, and the inner disc (r 40) the words sit in. hunt.css colours it. */
const ARC_LEFT = 'M47.42 110.46 A52 52 0 0 1 47.42 9.54';
const ARC_RIGHT = 'M72.58 110.46 A52 52 0 0 0 72.58 9.54';
const XP_RING = 'M60 17 A43 43 0 1 1 60 103 A43 43 0 1 1 60 17';

const ok = (v) => Number.isFinite(v);
const share = (cur, max) => (ok(cur) && ok(max) && max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0);

/** The hub's skeleton (built once, inside the bar). */
export function hubHtml(glyphs) {
  const arc = (d, k) => '<path class="hb-arc is-' + k + '" d="' + d + '" pathLength="100" stroke-dasharray="0 100"/>';
  const ring = (k, r) => '<circle class="hb-ring-' + k + '" cx="60" cy="60" r="' + r + '"/>';
  return '<div class="hb-hub">'
    + '<div class="hb-read is-hp" title="' + t('hud.hp') + '"><span class="hb-read-k">' + t('hud.hp_k') + '</span><b class="hb-read-v" data-v="hp"></b><small class="hb-read-r" data-r="hp" title="' + t('hud.hp_rate') + '"></small></div>'
    + '<div class="hb-medal" role="group" aria-label="' + t('hud.medal') + '" data-coach-hook="level">'
    + '<svg class="hb-arcs" viewBox="0 0 120 120" aria-hidden="true">' + ring('bezel', 59) + ring('channel', 52)
    + '<path class="hb-arc-track" d="' + ARC_LEFT + '"/><path class="hb-arc-track" d="' + ARC_RIGHT + '"/>' + arc(ARC_LEFT, 'hp') + arc(ARC_RIGHT, 'mana')
    + ring('xp', 43) + arc(XP_RING, 'xp') + ring('disc', 40) + '</svg>'
    + '<span class="hb-medal-in"><small class="hb-lv-k">' + t('hud.lv') + '</small><b class="hb-lv"></b><small class="hb-xp"><i class="hb-xp-k">' + t('widgets.xp') + ' </i><span class="hb-xp-v"></span></small></span></div>'
    + '<div class="hb-read is-mana" title="' + t('hud.mana') + '"><span class="hb-read-k">' + t('hud.mana_k') + '</span><b class="hb-read-v" data-v="mana"></b><small class="hb-read-r" data-r="mana" title="' + t('hud.mana_rate') + '"></small></div>'
    + '<div class="hb-stam" title="' + t('hud.stamina') + '" data-coach-hook="stamina">' + glyphSvg(glyphs, 'uiHourglass') + '<b class="hb-stam-v"></b>' + staminaPlusHtml() + '</div>'
    + '<div class="hb-socket is-food"><span class="hb-socket-ico"></span><small class="hb-socket-k"></small></div>'
    + '<div class="hb-socket is-charm" title="' + t('hud.charm_empty') + '"><span class="hb-socket-ico">' + glyphSvg(glyphs, 'uiRing') + '</span><small class="hb-socket-k">' + t('hud.charm') + '</small></div>'
    + '<button type="button" class="hb-socket is-ammo" data-hs-act="ammo" hidden><span class="hb-socket-ico"></span><b class="hb-socket-mark" aria-hidden="true">!</b><small class="hb-socket-k"></small></button>'
    + '</div>';
}

/* The food the hero carries (an open hunt's hunt bag, else the bag): how many in all, and the stack with the most
   (its icon stands for them). Brannoc 10-22: the bag alone read "Food ×0" mid-hunt, Enter moves the food out of it. */
/* ONLY WHAT THE BAR NAMES (fast-forward playtest 2026-12-06: "Food ×400" over 400 Cooked Shark no slot named while the hero ate store
   Lobster): with the server's bar read, a food no working slot names is `idle`, the largest such stack, said in the title. */
export function foodOf(bag, set, kind = 'food') {
  const named = set ? new Set(set.slots.filter((s) => !s.empty && s.enabled && s.action.type === 'consume').flatMap((s) => [s.action.id, ownVersionOf(s.action.id, set.slots)])) : null;
  let n = 0, top = null, idle = null;
  for (const l of bag || []) {
    const c = CONSUMABLES[l.id];
    if (!c || c.source !== 'own' || c.kind !== kind) continue;
    if (named && !named.has(l.id)) { if (!idle || l.qty > idle.qty) idle = l; continue; }
    n += l.qty;
    if (!top || l.qty > top.qty) top = l;
  }
  return { n, top: top ? top.id : null, idle };
}

/** THE FOOD A START CAN DRAW (QA blind 12-11: 150 Cooked Shrimp put in Storage read "Food: 4 gp" while its bar slot read 150): in town the
    bag plus the account's Storage (1127); a hunt reads its own bag. A food the bar names counts what its slot's server count says, the
    number the slot shows and the start draws (1197: the bag plus this hero's SHARE of Storage; QA mid 12-11: four heroes in town over 292
    Cooked Shrimp read "Food ×292" beside slots of 73). Food no slot names stays the bag plus Storage, which the idle line names. */
export function foodStockOf(bag, bank, set) {
  if (!bank || !bank.length) return bag;
  const m = new Map();
  for (const l of (bag || []).concat(bank)) m.set(l.id, (m.get(l.id) || 0) + l.qty);
  for (const s of set ? set.slots : []) { const own = !s.empty && s.action.type === 'consume' ? slotStock(s) : null; if (own && m.has(own.id)) m.set(own.id, own.n); }
  return [...m].map(([id, qty]) => ({ id, qty }));
}

/** What this hero's slots can spend of `bag` (carriedOf, or carriedNow's reading of it): a hunt's own bag, in town the Storage a start draws too. */
export const spendable = (cs, bag, set) => (huntBagOf(cs) ? bag : foodStockOf(bag, bankOf(cs), set));

/* The store food the bar names first (a slot on, its store partner or the row itself), as the server prices it, or null. `kind` is the store
   row's: 'heal' for food, 'mana' for drink. */
export function storeFoodOf(settings, kind = 'heal') {
  if (!settings) return null;
  for (const s of settings.slots) {
    if (s.empty || s.enabled === false || s.action.type !== 'consume') continue;
    const row = settings.store.find((b) => b.kind === kind && b.id === (s.action.store || s.action.id));
    if (row) return row;
  }
  return null;
}

function fill(el, f) { attr(el, 'stroke-dasharray', (Math.round(f * 1000) / 10) + ' 100'); }

/** Patch the hub under `el` (the bar widget) from the character's envelope. */
export function patchHub(el, ctx) {
  const cs = ctx.character;
  const h = huntOf(cs);
  const hero = h && !h.ended ? h.hero : null;
  /* heroVitalsOf: hunting, HP is the bar's over the hero's head (the live timeline), never the last
     commit's; out of a hunt, the character's own vitals with mana full (Tyler 10-19). */
  const v = vitalsNow(cs, heroVitalsOf(cs));   // the XP ring rises between saves (../hud-predict.js), display only
  const stam = staminaOf(cs);
  const level = v.level;
  const xp = v.xpPct;
  const pair = (cur, max) => (ok(cur) && ok(max) ? whole(cur) + '/' + whole(max) : '–');
  /* Per second, one decimal (huntOf: manaPerS is the server's per-minute mana_regen over 60). */
  const regen = (r) => (ok(r) && r > 0 ? '+' + (r < 0.05 ? '<' + dec(0.1) : dec(r.toFixed(1))) + '/s' : '');
  text(el.querySelector('[data-v="hp"]'), pair(v.hp, v.hpMax));
  text(el.querySelector('[data-v="mana"]'), pair(v.mana, v.manaMax));
  /* HP SAYS THE RATE A WATCHER CAN SEE (designer 2026-10-31): the hero recovers twenty times faster between fights, and
     a screen reading "+0.6/s" over HP racing back looks wrong. In a fight the blows drown the slow rate, so that one is
     the title's. Whole numbers from 5 up: it has to fit beside the medallion. */
  const rest = hero ? hero.hpRestPerS : null;
  const hpRate = el.querySelector('[data-r="hp"]');
  text(hpRate, ok(rest) && rest > 0 ? t('hud.hp_rate_rest', { rate: rest >= 5 ? Math.round(rest) : dec(rest.toFixed(1)) }) : '');
  attr(hpRate, 'title', ok(rest) && rest > 0 ? t('hud.hp_rate_fight', { rate: regen(hero.hpPerS) }) : t('hud.hp_rate'));
  text(el.querySelector('[data-r="mana"]'), hero ? regen(hero.manaPerS) : '');
  fill(el.querySelector('.hb-arc.is-hp'), share(v.hp, v.hpMax));
  fill(el.querySelector('.hb-arc.is-mana'), share(v.mana, v.manaMax));
  fill(el.querySelector('.hb-arc.is-xp'), xp === null ? 0 : Math.max(0, Math.min(1, xp)));
  text(el.querySelector('.hb-lv'), level === null ? '–' : String(level));
  text(el.querySelector('.hb-xp-v'), xp === null ? '' : Math.floor(Math.max(0, Math.min(1, xp)) * 100) + '%');
  attr(el.querySelector('.hb-xp'), 'hidden', xp === null ? '' : null);
  attr(el.querySelector('.hb-medal'), 'title', level === null ? t('hud.level') : xp === null ? t('hud.level') + ' ' + level
    : t('hud.level_to_next', { level, pct: Math.floor(Math.max(0, Math.min(1, xp)) * 100), next: level + 1 }));
  text(el.querySelector('.hb-stam-v'), hoursMinutes(stam ? stam.shownMs : null));
  const set = settingsInHunt(cs);
  const food = foodOf(spendable(cs, carriedNow(cs), set), set);   // the uses played since the save taken off (../hud-predict.js), display only
  const sock = el.querySelector('.hb-socket.is-food');
  const ico = sock.querySelector('.hb-socket-ico');
  /* Out of own food with a store food on the bar, the socket says that's what the hero eats (blind playtest 2026-10-31:
     "Food ×0" while the hero ate store shrimp every 30 s). Its price is the server's (hunt_settings.store). */
  const store = food.n > 0 ? null : storeFoodOf(set);
  const icon = food.top || (store && store.id);
  if (ico.getAttribute('data-for') !== String(icon)) { ico.innerHTML = icon ? itemIconHtml(ctx.glyphs, icon) : glyphSvg(ctx.glyphs, 'uiFood'); attr(ico, 'data-for', String(icon)); }
  text(sock.querySelector('.hb-socket-k'), store ? t('hud.food_store', { price: gold(store.price) }) : t('hud.food_n', { n: whole(food.n) }));
  const where = huntBagOf(cs) ? t('hud.where_hunt') : t('hud.where_town');
  const idle = food.idle ? t('hud.food_idle', { where, item: itemName(food.idle.id) }) : '';
  attr(sock, 'title', food.top ? t(huntBagOf(cs) ? 'hud.food_title' : 'hud.food_title_town', { where, n: whole(food.n), item: itemName(food.top) }) + (idle ? ' ' + idle : '')
    : idle ? idle + (store ? ' ' + t('hud.food_buys', { item: itemName(store.id), price: gold(store.price) }) : '')
    : store ? t(huntBagOf(cs) ? 'hud.food_store_title' : 'hud.food_store_town_title', { where, item: itemName(store.id), price: gold(store.price) })
    : t('hud.food_none_title', { where }));
  patchAmmo(el, ctx, set);
}

/* THE AMMO SOCKET (Tyler 2026-12-20): for a hero whose weapon shoots, what it shoots when no condition holds (ammo-plan.js mainShot), how many
   it carries or what the store sells it for, and the press that opens its ammo slot. The Charm socket stands aside for it. */
function patchAmmo(el, ctx, set) {
  const cs = ctx.character;
  const sock = el.querySelector('.hb-socket.is-ammo');
  const shoots = !!set && shootsItem(set.role, { slot: 'ammo', reqSkill: 'ranged' });
  attr(sock, 'hidden', shoots ? null : '');
  attr(el.querySelector('.hb-socket.is-charm'), 'hidden', shoots ? '' : null);
  if (!shoots) return;
  const worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null;
  const shot = mainShot(shotPlan(set, worn, carriedNow(cs), skillsOf(cs)));
  const ico = sock.querySelector('.hb-socket-ico');
  const icon = shot ? shot.id : 'none';
  if (ico.getAttribute('data-for') !== icon) { ico.innerHTML = shot ? itemIconHtml(ctx.glyphs, shot.id) : glyphSvg(ctx.glyphs, 'uiChest'); attr(ico, 'data-for', icon); }
  const n = shot ? sheafOfStore(shot.store) : 0;
  text(sock.querySelector('.hb-socket-k'), !shot ? t('hud.ammo_none') : shot.free ? t('hud.ammo_free') : shot.n > 0 ? t('hud.ammo_n', { n: whole(shot.n) })
    : t('hud.ammo_store', { price: gold(shot.store.price), n }));
  cls(sock, 'is-dry', !shot);
  cls(sock, 'is-marked', !shot && !!carriedNow(cs));
  const item = shot ? itemName(shot.id) : '';
  attr(sock, 'title', (!shot ? t('hud.ammo_none_title') : shot.free ? t('hud.ammo_free_title', { item }) : shot.n > 0 ? t('hud.ammo_n_title', { item, n: whole(shot.n) })
    : t('hud.ammo_store_title', { item: itemName(shot.store.id), price: gold(shot.store.price), n })) + ' ' + t('hud.ammo_press'));
}
