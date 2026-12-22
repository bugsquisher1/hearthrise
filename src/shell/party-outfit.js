// ════════════════════════════════════════════════════════════════════════
// src/shell/party-outfit.js — ONE PRESS OUTFITS THE PARTY FROM THE SHOP.
//
// Playtest loop 4 (2026-12-20): a fresh player bought six pieces for each of four heroes, about 24 presses and a hero switch for each six,
// and bought the wrong weapon among five like buttons. The Buy tab's first goal row names the next pieces of EVERY hero of the account and
// what they cost together; its one button buys them and puts them on.
//
//   outfitPlan(heroes, purse)   what one press buys: each hero's own upgrade picks (next-buy.js gearPicksOf, the plan every Equip press
//                               uses), weapons first, then bare slots, then the cheapest, while the purse lasts. Pure
//   outfitPress(...)            each hero's own `shop_buy` intents, one after another at the price the Shop showed, then its Equip
// The total is on the button before the press, as on every Buy. Every price is the server's and the server judges every buy; the first
// refusal stops the buying and is the answer, and what was bought before it still goes on.
// ════════════════════════════════════════════════════════════════════════
import { nameOf } from '../session/item-sections.js';
import { huntEquip } from '../session/hunt-equip-intents.js';
import { gearPicksOf } from './next-buy.js';
import { gearLockWhy, huntGear } from './gear-gate.js';
import { runIntent } from './intent-words.js';
import { itemName } from './widgets/bits.js';
import { upgradeOf, wearPlan } from './widgets/upgrade-line.js';
import { gold, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';

/* The server takes 30 shop calls a minute from one account (hr_rate_limit 'shop'): one press stays well under it, the next press buys on. */
export const BUYS_PER_PRESS = 24;
/* What it leaves in the purse: a hunt buys its food, drink and runes from the same gold */
export const KEEP_GP = 500;

/**
 * What one press buys for `heroes` ([{ slot, name, picks }], picks as next-buy.js gearPicks gives them) out of `purse`, or null when that is
 * fewer than two pieces (one piece is the Next buy row's).
 * @returns {{ buys: {slot:number, offer:string, id:string, gold:number}[], total: number, left: number, names: string[], title: string } | null}
 */
export function outfitPlan(heroes, purse) {
  if (!Number.isSafeInteger(purse)) return null;
  const all = heroes.flatMap((h, i) => h.picks.map((p) => ({ i, h, p })));
  all.sort((a, b) => Number(b.p.slot === 'weapon') - Number(a.p.slot === 'weapon') || Number(!!a.p.replaces) - Number(!!b.p.replaces)
    || a.p.gold - b.p.gold || a.i - b.i || (a.p.id < b.p.id ? -1 : 1));
  let left = purse - KEEP_GP;
  const took = [];
  for (const x of all) if (x.p.gold <= left && took.length < BUYS_PER_PRESS) { took.push(x); left -= x.p.gold; }
  if (took.length < 2) return null;
  const per = heroes.map((h) => ({ h, ids: took.filter((x) => x.h === h).map((x) => itemName(x.p.id)) })).filter((x) => x.ids.length);
  return { buys: per.flatMap(({ h }) => took.filter((x) => x.h === h).map((x) => ({ slot: h.slot, offer: x.p.offer, id: x.p.id, gold: x.p.gold }))), total: purse - KEEP_GP - left, left: left + KEEP_GP,
    names: per.map((x) => x.h.name), title: per.map((x) => x.h.name + ': ' + x.ids.join(', ')).join('\n') };
}

/** The account's heroes as outfitPlan reads them, the viewed one first. A hero whose sections are not read yet is left out, never guessed. */
export const outfitHeroes = (cs, peers) => [cs].concat((peers || []).filter((o) => o && o !== cs)).filter((h) => h && !gearLockWhy(h))
  .map((h) => ({ slot: h.slot, name: nameOf(h) || '', picks: gearPicksOf(h, upgradeOf(h)) }));

/** The row's words: whose gear it is, and what the purse keeps. */
export const outfitWords = (plan) => t('shop.outfit_words', { who: listWords(plan.names, 4), left: gold(plan.left) });

/* The buys of `plan`, one after another; `got` gathers the heroes that hold something new, `tick(n)` says which is out. The first refusal ends it. */
async function buyEach(plan, heroAt, got, tick) {
  let n = 0;
  for (const [i, b] of plan.buys.entries()) {
    const h = heroAt(b.slot);
    if (!h) continue;
    tick(i + 1);
    const r = await h.edgeIntent('shop_buy', { offer: b.offer, qty: 1, shown: b.gold });
    if (!r || !r.ok) return Object.assign({}, r || { ok: false, error: 'network' }, { bought: n });
    got.add(h); n += 1;
  }
  return { ok: true };
}

/* One hero's Equip: in a hunt by the hunt's own verb and rules (gear-gate.js huntPlan cut the plan to them), else the town's. */
async function putOn(account, h) {
  const up = upgradeOf(h);
  if (!Object.keys(up.ops).length && !(up.wear || []).length) return { ok: true };
  if (huntGear(h)) return huntEquip(account, h, Object.assign({}, up.ops));
  return wearPlan(account, h, up.ops, up.wear);
}

async function putOnEach(account, heroes) {
  for (const h of heroes) {
    const r = await putOn(account, h);
    if (!r || !r.ok) return r || { ok: false, error: 'network' };
  }
  return { ok: true };
}

/** THE PRESS: `plan` bought as shown, then each hero that got something puts it on, what was bought before a refusal too. */
export function outfitPress(ctx, cs, sc, repaint, plan) {
  const heroAt = (slot) => (slot === cs.slot ? cs : ctx.peers().find((o) => o.slot === slot) || null);
  const count = plan.buys.length, tick = (n) => { sc.msg = t('shop.outfit_busy', { n, count }); repaint(); };
  return runIntent(sc, repaint, async () => {
    const got = new Set(), bought = await buyEach(plan, heroAt, got, tick), worn = await putOnEach(ctx.account, got);
    return bought.ok ? worn : bought;
  }, t('town.buying'), () => t('shop.outfit_done', { count, total: gold(plan.total) }), cs).then((r) => {
    /* A BATCH THAT STOPS SAYS HOW FAR IT GOT (final walkthrough 2026-12-22 #11): the refusal, and how many of the pieces were bought before it */
    const part = /** @type {{ ok: boolean, bought?: number }} */ (r);
    if (part && !part.ok && Number.isInteger(part.bought)) { sc.msg = [sc.msg, t('shop.outfit_part', { n: part.bought, count })].filter(Boolean).join(' · '); repaint(); }
    return r;
  });
}
