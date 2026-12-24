// ════════════════════════════════════════════════════════════════════════
// src/data/paid-shop.js — THE PAID SHOP: WHAT REAL MONEY BUYS, AND AT WHAT PRICE (data; the one place a price is written).
//
// Decided by Tyler, 2026-12-24: the game is paid up front at $14.99 with a month of Premium, and five Founder Packs, game included,
//   sit above it. Change a number here, then `node tools/gen-paid-shop.mjs` regenerates the server's copy; its --check fails a stale
//   one. The server charges and grants from ITS copy; a price the client sends is only compared.
//
// WHAT IS NEVER SOLD: strength (no stat, no XP, no drop, no gold), a random box, or anything not finished. A perk that still needs art
//   or code stays out of this file until it is built, because a sold promise is owed.
//
// THE LADDER (kind 'tier'). Tier 1 is the game; 2 to 6 are the Founder Packs. Each holds everything below it. An account that already
//   owns a tier pays the difference to a higher one, and gets the difference in Premium days.
//     cents    the full price in US cents, before sales tax
//     days     Premium days in total at this tier, 30 a month (a year is 365). The player starts them; they do not run from the purchase
//     cap      the most accounts that may hold this tier, or null
//     limited  sold only until the packs close (hr_shop_rule.packs_end_at), then never again
//     title    the founder title's words ("Marlow the Torchbearer"), or null
//     looks    outfit ids this tier adds to the ones below
// LOOKS (kind 'look'). One wardrobe look, every hero of the account, kept for good. Never sold to an account that already keeps it.
// PREMIUM (kind 'premium'). A block of Premium days, the one thing an account may buy again.
//
// PURE ESM DATA. No DOM. Node and Deno both.
// ════════════════════════════════════════════════════════════════════════

const tier = (row) => Object.freeze({ kind: 'tier', cap: null, limited: false, title: null, ...row, looks: Object.freeze(row.looks || []) });

/* The five looks every weapon can wear lead the packs: a founder's hero can always put them on. */
const ALL_WEAPON = ['barrow_king', 'mosslight_stalker', 'frost_reaver'];
const PLACE_LOOKS = ['grave_warden', 'copper_delver', 'harvest_reeve', 'bargeman_oilskins', 'pine_feller', 'salt_boiler_garb', 'bellstone_quarryman', 'pyre_stoker'];
const SHOWPIECES = ['roost_drakehide', 'bellstone_champion', 'muster_warlord', 'glade_staghunter', 'hold_captain', 'barrow_graveknight', 'slake_corsair', 'hearth_flamewarden'];

export const SHOP_TIERS = Object.freeze([
  tier({ id: 'game', tier: 1, cents: 1499, days: 30 }),
  tier({ id: 'pack_ember', tier: 2, cents: 1999, days: 30, limited: true, title: 'the Founder' }),
  tier({ id: 'pack_torch', tier: 3, cents: 2999, days: 60, limited: true, title: 'the Torchbearer', looks: ['pyre_sworn'] }),
  tier({ id: 'pack_hearth', tier: 4, cents: 3999, days: 90, limited: true, title: 'the Hearthbound', looks: ['bellfounder'] }),
  tier({ id: 'pack_forge', tier: 5, cents: 5999, days: 180, limited: true, title: 'the Forgemaster', looks: ALL_WEAPON }),
  tier({ id: 'pack_hearthlord', tier: 6, cents: 9999, days: 365, limited: true, cap: 50, title: 'the Hearthlord', looks: [...PLACE_LOOKS, ...SHOWPIECES] }),
]);

const look = (id, cents) => Object.freeze({ id: 'look_' + id, kind: 'look', look: id, cents });
export const SHOP_LOOKS = Object.freeze([...SHOWPIECES.map((l) => look(l, 799)), ...PLACE_LOOKS.map((l) => look(l, 399))]);

export const SHOP_PREMIUM = Object.freeze([Object.freeze({ id: 'premium_30', kind: 'premium', days: 30, cents: 599 })]);

/** Days one press of Start Premium begins. A smaller remainder starts whole. */
export const PREMIUM_START_DAYS = 30;
/** The tier from which a founder's name is drawn in its pack's color. */
export const NAME_COLOR_FROM_TIER = 3;

/** Days after a purchase in which it can be refunded, as the Store states it. The refund itself is made at the payment company. */
export const REFUND_DAYS = 14;

export const SHOP_PRODUCTS = Object.freeze([...SHOP_TIERS, ...SHOP_LOOKS, ...SHOP_PREMIUM]);
const BY_ID = new Map(SHOP_PRODUCTS.map((p) => [p.id, p]));
export const shopProduct = (id) => BY_ID.get(id) || null;
export const shopTier = (n) => SHOP_TIERS.find((t) => t.tier === n) || null;
/** The founder tier whose title these words are, or 0. The words come from the server (a chat line, the town), never from a player. */
export const founderTierOf = (words) => { const t = words && SHOP_TIERS.find((r) => r.title === words); return t ? t.tier : 0; };
/** Every look a tier holds, its own and the ones below. */
export const tierLooks = (n) => SHOP_TIERS.filter((t) => t.tier <= n).flatMap((t) => t.looks);

/** 1499 as "$14.99": US dollars, the one currency the shop charges. */
export const usd = (cents) => '$' + (Math.floor(cents / 100)).toLocaleString('en-US') + '.' + String(cents % 100).padStart(2, '0');

/** Every problem with the rows, as strings. Empty = valid. Pure. */
export function paidShopProblems(products = SHOP_PRODUCTS) {
  const out = [];
  const ids = new Set();
  const looks = new Map();
  const tiers = products.filter((p) => p.kind === 'tier');
  for (const p of products) {
    if (!/^[a-z0-9_]{1,40}$/.test(p.id || '')) out.push(p.id + ': not a short lower-case id');
    if (ids.has(p.id)) out.push(p.id + ': listed twice');
    ids.add(p.id);
    if (!['tier', 'look', 'premium'].includes(p.kind)) out.push(p.id + ': kind ' + p.kind);
    if (!Number.isSafeInteger(p.cents) || p.cents < 100 || p.cents > 50000) out.push(p.id + ': its price must be 100 to 50000 cents');
    if (p.kind !== 'look' && (!Number.isSafeInteger(p.days) || p.days < 1 || p.days > 3660)) out.push(p.id + ': its Premium days');
    if (p.kind === 'look') { if (looks.has(p.look)) out.push(p.id + ': look sold twice'); looks.set(p.look, p); }
  }
  tiers.forEach((t, n) => {
    if (t.tier !== n + 1) out.push(t.id + ': tiers run 1, 2, 3 in order');
    const under = tiers[n - 1];
    if (under && (t.cents < under.cents + 100 || t.days < under.days)) out.push(t.id + ': costs at least a dollar more than the tier below and holds at least its Premium days');
    if (t.title !== null && !/^[A-Za-z][A-Za-z' -]{0,39}$/.test(t.title)) out.push(t.id + ': its title words');
    if (t.cap !== null && (!Number.isSafeInteger(t.cap) || t.cap < 1)) out.push(t.id + ': its cap');
  });
  const all = tiers.flatMap((t) => t.looks);
  if (new Set(all).size !== all.length) out.push('a look is in two tiers');
  const titles = tiers.map((t) => t.title).filter(Boolean);
  if (new Set(titles).size !== titles.length) out.push('two tiers share a title');
  return out;
}
