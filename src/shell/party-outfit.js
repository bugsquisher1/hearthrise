// ════════════════════════════════════════════════════════════════════════
// src/shell/party-outfit.js — ONE PRESS OUTFITS THE PARTY FROM THE SHOP.
//
// Playtest loop 4 (2026-12-20): a fresh player bought six pieces for each of four heroes, about 24 presses and a hero switch for each six,
// and bought the wrong weapon among five like buttons. The Buy tab's first goal row names the next pieces of EVERY hero of the account and
// what they cost together; its one button buys them and puts them on.
//
//   outfitPlan(heroes, purse, keep)   what one press buys: each hero's own upgrade picks (next-buy.js gearPicksOf, the plan every Equip press
//                               uses), weapons first, then bare slots, then the cheapest, while the purse lasts. Pure
//                               `keep` is the account's Gold Reserve (hunt-sections.js goldFloorOf), never spent: one reserve, no second of the Shop's own
//                               A piece that lies in Storage or another hero's bag is put on, never bought again (equip-across.js)
//   outfitPress(...)            each hero's own `shop_buy` intents, one after another at the price the Shop showed, then its Equip
//   outfitWear(cs, bought)      that Equip: the hero's upgrades, and every piece the press paid for, a tie with a piece of the bag's or not. Pure
// The total is on the button before the press, as on every Buy. Every price is the server's and the server judges every buy; the first
// refusal stops the buying and is the answer, and what was bought before it still goes on. A hero whose bag has no space is left out of the plan
// and named (`full`), and the rest are served: one full bag stopped the whole party's buy (the 50-party audit, 2026-12-26, 15 of 50 parties).
// ════════════════════════════════════════════════════════════════════════
import { bagTakes, nameOf } from '../session/item-sections.js';
import { slotsToCome } from '../session/quest-sections.js';
import { ITEMS } from '../data/items.js';
import { huntEquip } from '../session/hunt-equip-intents.js';
import { gearPicksOf } from './next-buy.js';
import { acrossOf, equipAcross, lessOwned } from './equip-across.js';
import { huntGear, huntPlan } from './gear-gate.js';
import { gearSteps } from './gear-use.js';
import { runIntent } from './intent-words.js';
import { itemName } from './widgets/bits.js';
import { upgradeOf, wearInput, wearPlan } from './widgets/upgrade-line.js';
import { upgradePlan } from './upgrade-plan.js';
import { gold, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';

/* The server takes 30 shop calls a minute from one account (hr_rate_limit 'shop'): one press stays under it, the next press buys on.
   28 is a full Shop set for four, seven pieces each: at 24 three necklaces waited for a second press (the third party audit, 2026-12-27) */
export const BUYS_PER_PRESS = 28;

/**
 * What one press buys for `heroes` ([{ slot, name, picks }], picks as next-buy.js gearPicks gives them) out of `purse` with the
 * Gold Reserve `keep` left in it, or null when that is fewer than two pieces (one piece is the Next buy row's) or either number is unread.
 * @returns {{ buys: {slot:number, at:string, offer:string, id:string, gold:number}[], total: number, left: number, names: string[], title: string, full?: string[] } | null}
 */
export function outfitPlan(heroes, purse, keep) {
  if (!Number.isSafeInteger(purse) || !Number.isSafeInteger(keep)) return null;
  const all = heroes.flatMap((h, i) => h.picks.map((p) => ({ i, h, p })));
  all.sort((a, b) => Number(b.p.slot === 'weapon') - Number(a.p.slot === 'weapon') || Number(!!a.p.replaces) - Number(!!b.p.replaces)
    || a.p.gold - b.p.gold || a.i - b.i || (a.p.id < b.p.id ? -1 : 1));
  let left = purse - keep;
  const took = [];
  for (const x of all) if (x.p.gold <= left && took.length < BUYS_PER_PRESS) { took.push(x); left -= x.p.gold; }
  if (took.length < 2) return null;
  const per = heroes.map((h) => ({ h, ids: took.filter((x) => x.h === h).map((x) => itemName(x.p.id)) })).filter((x) => x.ids.length);
  return { buys: per.flatMap(({ h }) => took.filter((x) => x.h === h).map((x) => ({ slot: h.slot, at: x.p.slot, offer: x.p.offer, id: x.p.id, gold: x.p.gold }))), total: purse - keep - left, left: left + keep,
    names: per.map((x) => x.h.name), title: per.map((x) => x.h.name + ': ' + x.ids.join(', ')).join('\n'), full: heroes.filter((h) => h.full).map((h) => h.name) };
}

/** The account's heroes as outfitPlan reads them, the viewed one first. A hero whose sections are not read yet is left out, never guessed.
    `full`: the bag has no space for a piece the hero would wear, so those are not offered: they would go to Storage (2346-shop-to-storage.sql). */
const partyOf = (cs, peers) => { const heroes = [cs].concat((peers || []).filter((o) => o && o !== cs)).filter(Boolean); return { character: cs, peers: () => heroes }; };
/** What outfitHeroes reads first, in parts a caller can wait between (gear-use.js gearSteps). */
export const outfitSteps = (cs, peers) => gearSteps(partyOf(cs, peers));
export const outfitHeroes = (cs, peers) => {
  const ctx = partyOf(cs, peers), heroes = ctx.peers(), free = acrossOf(ctx), gifts = slotsToCome(heroes);
  /* a Level 1 piece First Steps are about to give is not sold first (a fresh player, 2026-12-31: four Hunter Necklaces for 1,080 gp, then four as the reward) */
  const given = (p) => gifts.has(p.slot) && !((ITEMS[p.id] || {}).reqLv > 1);
  return heroes.map((h) => { const all = lessOwned(free, h, gearPicksOf(h, upgradeOf(h))).filter((p) => !given(p)), picks = all.filter((p) => bagTakes(h, p.id)); return { slot: h.slot, name: nameOf(h) || '', picks, full: picks.length < all.length }; });
};

/** "Tansy: Bag full": the heroes a full bag leaves out, or ''. */
export const fullWords = (names) => (names && names.length ? listWords(names, 4) + ': ' + t('party.seat_bag') : '');

/** The row's words: whose gear it is, and what the purse keeps. */
export const outfitWords = (plan) => [t('shop.outfit_words', { who: listWords(plan.names, 4), left: gold(plan.left) }), fullWords(plan.full)].filter(Boolean).join(' · ');

/* The pieces of `left` the hero's bag has space for, bought into `took`; answers the first refusal, or null */
async function buySome(h, left, took, tick) {
  for (const b of left) {
    if (!bagTakes(h, b.id)) continue;
    tick();
    const r = await h.edgeIntent('shop_buy', { offer: b.offer, qty: 1, shown: b.gold });
    if (!r || !r.ok) return r || { ok: false, error: 'network' };
    took.push(b);
  }
  return null;
}

/* One hero's buys, `mine`: as many as its bag has space for, put on, then the rest into the space that made (what comes off goes to Storage when the bag is
   full: wear-room.js). `no`: the first refusal of a buy, which ends the press; `worn`: of an Equip; `full`: pieces are left and the bag takes none. */
async function buyFor(account, h, mine, tick) {
  let left = mine, n = 0;
  while (left.length) {
    const took = [];
    const no = await buySome(h, left, took, tick);
    if (!took.length) return { n, no, full: !no };
    n += took.length;
    const worn = await putOn(account, h, took);
    if (no || !worn || !worn.ok) return { n, no, worn: worn && worn.ok ? null : worn || { ok: false, error: 'network' } };
    left = left.filter((b) => !took.includes(b));
  }
  return { n };
}

/* Every hero's, one hero after another; `stuck` gathers the names a full bag stopped */
async function buyAll(account, plan, heroAt, tick, stuck) {
  let bought = 0, worn = null;
  for (const slot of new Set(plan.buys.map((b) => b.slot))) {
    const h = heroAt(slot);
    if (!h) continue;
    const r = await buyFor(account, h, plan.buys.filter((b) => b.slot === slot), tick);
    bought += r.n;
    if (r.no) return Object.assign({}, r.no, { bought });
    if (r.worn && !worn) worn = r.worn;
    if (r.full) stuck.push(nameOf(h) || '');
  }
  return worn || (stuck.length ? { ok: false, error: 'bag_full', verb: 'shop_buy', bought } : { ok: true });
}

/**
 * What hero `h` puts on after the press bought it `bought` ([{ at, id }]). Equip upgrades leaves a slot to the player when two pieces trade
 * off, so a piece paid for here stayed in the bag beside a rival it held (played 2026-12-23: 15,000 gp of gloves). The press chose: each goes
 * on, but where the plan put a piece in that slot or this one elsewhere. In a hunt, still only what its rules let on.
 */
export function outfitWear(h, bought) {
  const plan = upgradePlan(wearInput(h)), ops = Object.assign({}, plan.ops), picks = plan.picks.slice();
  for (const b of bought) {
    if (ops[b.at] !== undefined || plan.wear.some((w) => w.slot === b.at) || Object.values(ops).includes(b.id)) continue;
    ops[b.at] = b.id;
    picks.push({ slot: b.at, id: b.id, replaces: null, gains: [] });
  }
  return huntPlan(h, Object.assign({}, plan, { ops, picks }));
}

/* One hero's Equip: in a hunt by the hunt's own verb and rules (gear-gate.js huntPlan cut the plan to them), else the town's. */
async function putOn(account, h, bought) {
  const up = outfitWear(h, bought);
  if (!Object.keys(up.ops).length && !(up.wear || []).length) return { ok: true };
  if (huntGear(h)) return huntEquip(account, h, Object.assign({}, up.ops));
  return wearPlan(account, h, up.ops, up.wear);
}

/** THE RECEIPT (playtest loop 14: a 45,900 gp press never said what it got): the count and total, then each hero's pieces;
    `short` (a phone, where 24 pieces filled the Shop: the 50-party audit, 2026-12-26) stops at the count and total. Pure. */
export const doneWords = (plan, short = false) => [t('shop.outfit_done', { count: plan.buys.length, total: gold(plan.total) }), ...(short ? [] : plan.title.split('\n'))].join('\n');

/** THE PRESS: what the account already owns goes on first (equip-across.js), then `plan` bought as shown, a hero at a time, each putting on what it got, what was bought before a refusal too. */
export function outfitPress(ctx, cs, sc, repaint, plan) {
  const heroAt = (slot) => (slot === cs.slot ? cs : ctx.peers().find((o) => o.slot === slot) || null);
  const count = plan.buys.length;
  let out = 0, on = 0;
  const tick = () => { out += 1; sc.msg = t('shop.outfit_busy', { n: out, count }); repaint(); }, stuck = [];
  /* no gold is spent on a press whose own pieces failed to go on */
  return runIntent(sc, repaint, () => equipAcross(ctx).then((free) => { on = free.on; return free.stop || buyAll(ctx.account, plan, heroAt, tick, stuck); }), t('town.buying'), () => [doneWords(plan, !!(ctx.isPhone && ctx.isPhone())), on ? t('shop.outfit_owned', { count: on }) : ''].filter(Boolean).join('\n'), cs).then((r) => {
    /* A BATCH THAT STOPS SAYS HOW FAR IT GOT (final walkthrough 2026-12-22 #11): the refusal, and how many of the pieces were bought before it */
    const part = /** @type {{ ok: boolean, bought?: number }} */ (r);
    if (part && !part.ok && Number.isInteger(part.bought)) { sc.msg = [(r.error === 'bag_full' && fullWords(stuck.filter(Boolean))) || sc.msg, t('shop.outfit_part', { n: part.bought, count })].filter(Boolean).join(' · '); repaint(); }
    return r;
  });
}
