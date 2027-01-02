// ════════════════════════════════════════════════════════════════════════
// src/session/item-sections.js — THE BAG, THE GEAR, THE SKILLS AND THE SHOP, READ SAFELY.
//
// PURE. Like hunt-sections.js, this only READS the record a CharacterSession
// holds and answers each section in the shape the windows draw, or null when
// the server did not send it. Null means "show nothing / keep the control
// off", never a default: a count the server did not send is not invented, and
// a feature whose section is missing stays switched off (CLAUDE.md §6,
// residue-ahead: a gate reads the server's value and fails safe).
//
// What hr_state_of projects today:
//   inventory  { item: qty }        the bag
//   equipment  { equip_slot: item } the worn set
//   skills     { skill: { xp, level } }   the hero's skill rows: what a gate reads
//   skill_levels { skill: { xp, level, into, need } }   every skill in the server's catalogue, its level and the XP
//              into it and across it on the SERVER's curve (2027-04-04-skills-from-server.sql): what a skill bar draws
//   state.gold, state.gold_v (the ACCOUNT purse and its version), state.bank_cap (the bag's stack cap)
//   bag_expand    { cap, rung, max, next: { offer, gold, adds } | null } (hr_bag_expand_view: the bag's next rung at the server's price)
//   bank       { item: qty }        the home storage (hr_bank_move)
//   skill_inputs { from: ['bag', 'storage'] }  where a town skill's inputs come from, in order (heldOf)
//   buffs      [{ type, magnitude, until, remaining_ms }]
// What the alpha-windows server lane adds (CONFLICTS.md, 2026-10-18; the
// fixture is tests/fixtures/alpha-envelope.json):
//   bag_rules     { locked: [item], loot: { item: deposit|sell|ignore } }  (the loot plan; keep = absent)   (its `restock` is not read:
//                 restock targets drove the retired one-tap refill)
//   shop          { offers: [{ offer, item, kind, price }], bids: { item: gold each }, stored?: { item: gold each } (Storage's, on the first hero alone), store?: { limit, left, goods: [item] } }
//                   (offers: tools, gear and seeds; the Shop sells no supplies, Tyler 2026-10-20; store: 1288-store-day-budget.sql, the gold
//                   the ACCOUNT's UTC day still has for town goods and which of them this bag holds; absent with none held and none sold today)
//   hunt.loot     [{ item, count }]  what this hunt has picked up (not premium-gated)
//   hunt_presets  [{ preset, name, action_set, gear: { slot: item }, pieces?: { slot: piece id }, gone?: [slot] }]
//   role          { id, weapon }      the hunt role the worn weapon gives
// The Services window's (lane S2, 2026-10-25-blessings.sql; 1058-hunting-blocks.sql):
//   time_blocks    { hunt: { available, why, block_ms, price, n, bought, per_day, level, party?, heroes?, skipped? } }  the hunting
//                  block one press buys, priced (a hero seated with others of its account: every one of them, 1090-party-hunting-blocks.sql)
//   blessings      { held: [tier], permille, free_until, tiers: [{ tier, permille, price, held }] }
// The Characters window's (2026-12-04-hero-rename.sql):
//   rename         { price, full_price, free, level, per_day, today, available, why }  what a new name costs, and whether it may
// ════════════════════════════════════════════════════════════════════════
import { huntBagOf } from './hunt-sections.js';
import { SHOP_SOLD_KINDS } from '../data/supply-basics.js';
import { IMBUE_RULES, IMBUE_SLOTS } from '../data/imbue-rules.js';
import { BAG_NEAR_FULL_PM } from '../data/hunt-sessions.js';
import { say } from '../data/lang.js';
import { presetName } from '../data/server-words.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ID = /^[a-z0-9_]{1,64}$/;
const OFFER = /^[a-z0-9_]{1,40}(?:\.[a-z0-9_]{1,40}){1,3}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const str = (v, max = 64) => (typeof v === 'string' && v.length && v.length <= max ? v : null);

function read(cs, key) {
  return cs && typeof cs.read === 'function' ? cs.read(key) : undefined;
}

/* A SECTION IS READ ONCE. The record's sections are frozen and every answer replaces them whole (envelope.js), so one object always holds the same stacks;
   one paint asked for four bags and Storage hundreds of times, each a fresh read of every row (the freeze of 2026-12-31). The list is the caller's own. */
const STACKS = new WeakMap();
function stacksOf(section) {
  if (!isObj(section)) return null;
  let rows = STACKS.get(section);
  if (!rows) {
    rows = [];
    for (const [id, n] of Object.entries(section)) if (ID.test(id) && count(n) && n > 0) rows.push(Object.freeze({ id, qty: n }));
    if (Object.isFrozen(section)) STACKS.set(section, rows);
  }
  return rows.slice();
}

/** The bag: [{ id, qty }] (positive counts only), or null when the server sent no inventory. */
export function bagOf(cs) {
  return stacksOf(read(cs, 'inventory'));
}

/**
 * WHAT THE HERO CAN USE NOW: an open hunt's hunt bag (Enter moved its supplies out of the bag, hr_hunt_enter_for),
 * else the bag. The ONE reader of supply stock for the bar's counts, its out-of-stock and rune reasons, the low-supply
 * alert and the food socket (Brannoc 10-22: "Food ×0" with 20 Cooked Shrimp in the hunt bag). [{ id, qty }] or null.
 */
export function carriedOf(cs) {
  return huntBagOf(cs) || bagOf(cs);
}

/**
 * WHAT THE HERO CAN SPEND IN ALL, Storage counted (Tyler, 2026-12-30: an empty bag over a full Storage read red): in town the bag plus the account's
 * Storage, which a start draws from (1197). In a hunt each supply it set out with, plus what Storage holds of the same, which a save refills it from
 * (1176; one it never set out with waits for the next hunt). `carried`: carriedOf, or the screen's reading of it. [{ id, qty }] or null.
 */
export function usableOf(cs, carried = carriedOf(cs)) {
  const bank = bankOf(cs);
  if (!carried || !bank || !bank.length) return carried;
  const out = huntBagOf(cs) ? new Set(read(cs, 'hunt').session.bag.map((l) => l && l.item)) : null, m = new Map(carried.map((l) => [l.id, l.qty]));
  for (const l of bank) if (!out || out.has(l.id)) m.set(l.id, (m.get(l.id) || 0) + l.qty);
  return [...m].map(([id, qty]) => ({ id, qty }));
}

/** The worn set { equip_slot: item }, or null. */
export function equipmentOf(cs) {
  const eq = read(cs, 'equipment');
  if (!isObj(eq)) return null;
  /** @type {Record<string, string>} */
  const out = {};
  for (const [slot, id] of Object.entries(eq)) if (/^[a-z0-9_]{1,32}$/.test(slot) && typeof id === 'string' && ID.test(id)) out[slot] = id;
  return out;
}

/** The skills { skill: { xp, level } }, or null. */
export function skillsOf(cs) {
  const sk = read(cs, 'skills');
  if (!isObj(sk)) return null;
  const out = {};
  for (const [id, r] of Object.entries(sk)) {
    if (!/^[a-z_]{1,32}$/.test(id) || !isObj(r) || count(r.xp) === null || !Number.isInteger(r.level) || r.level < 1) continue;
    out[id] = { xp: r.xp, level: r.level };
  }
  return out;
}

/**
 * Every skill as the SERVER draws it: the envelope's `skill_levels` section, { skill: { xp, level, into, need } }
 * (hr_skill_block: into = XP into this level, need = XP across it, 0 = no next level), or null when it was not sent.
 * The skill ledgers' one source. A bar is never worked out here from `xp`: this build's copy of the skill curves
 * (src/core/xp.js) can be a release away from the server's, the class lane/c-level-from-server closed for the Level.
 * A cell that is not whole is left out, so its skill draws nothing rather than a number of the browser's own.
 * @returns {Object<string, {xp: number, level: number, into: number, need: number}> | null}
 */
export function skillLevelsOf(cs) {
  const sk = read(cs, 'skill_levels');
  if (!isObj(sk)) return null;
  const out = /** @type {Object<string, {xp: number, level: number, into: number, need: number}>} */ ({});
  for (const [id, r] of Object.entries(sk)) {
    if (!/^[a-z_]{1,32}$/.test(id) || !isObj(r)) continue;
    const xp = count(r.xp), into = count(r.into), need = count(r.need);
    if (xp === null || into === null || need === null || !Number.isInteger(r.level) || r.level < 1 || (need > 0 && into >= need)) continue;
    out[id] = { xp, level: r.level, into, need };
  }
  return out;
}

/* ── GOLD IS THE ACCOUNT'S (Tyler 2026-10-23; 2026-12-15-account-gold.sql) ──────────
   ONE purse per account: every hero's envelope states the same `state.gold` and the
   wallet version it was read at (`state.gold_v`). A hero that is not the one spending
   holds an older copy until its next answer, so the newest version any open hero has
   read wins (AccountSession keeps it, raise-only: the client never rolls a server
   version back, CLAUDE.md §6). */

/** This record's purse, { gold, v }, or null when the server did not state it. Pure. */
export function purseOf(cs) {
  const st = read(cs, 'state');
  if (!isObj(st) || count(st.gold) === null) return null;
  return { gold: st.gold, v: count(st.gold_v) ?? 0 };
}

/** The newer of two purses (a higher wallet version; the first on a tie), or null. Pure. */
export function newerPurse(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return b.v > a.v ? b : a;
}

/** The ACCOUNT's gold as the server last said it to any open hero, or null. */
export function goldOf(cs) {
  const acct = cs && typeof cs.accountPurse === 'function' ? cs.accountPurse() : null;
  const p = newerPurse(purseOf(cs), acct && count(acct.gold) !== null && count(acct.v) !== null ? acct : null);
  return p ? p.gold : null;
}

/** The character's name: the envelope's, the hunt hero's, or null. */
export function nameOf(cs) {
  const n = str(read(cs, 'name'), 40);
  if (n) return n;
  const h = read(cs, 'hunt');
  return isObj(h) && isObj(h.hero) ? str(h.hero.name, 40) : null;
}

const RULES = Object.freeze(['keep', 'deposit', 'sell', 'ignore', 'open_gear', 'open_parts', 'open_coin']);   // the open plans: a cache's (1438)

/** `bag_rules`: locks and the loot filter. Null = the server has none of it yet (controls stay off). */
export function rulesOf(cs) {
  const r = accountSection(cs, 'bag_rules');
  if (!isObj(r)) return null;
  const locked = new Set(Array.isArray(r.locked) ? r.locked.filter((id) => typeof id === 'string' && ID.test(id)).slice(0, 512) : []);
  const loot = {};
  if (isObj(r.loot)) for (const [id, v] of Object.entries(r.loot)) if (ID.test(id) && RULES.includes(v)) loot[id] = v;
  return { locked, loot };
}

/* What the Shop sells: gear, tools and seeds, never supplies (Tyler 2026-10-20; the outfitter's gear and the seed
   counter, designer 2026-10-22). One list, the data's (supply-basics.js SHOP_SOLD_KINDS). Another kind is dropped. */
const KINDS = SHOP_SOLD_KINDS;

/* What an offer still needs before the server sells it (1089-shop-seed-gate.sql: a seed's planting gates, the company's Farming and
   the account's plot tier), each { need, have } as the server sent it; null when it needs nothing. A gate this client has no word for
   still shuts the row (its name is kept): the server refuses it whatever the screen says, so the screen never says otherwise. */
const NEED = /^[a-z_]{1,24}$/;
function needsOf(n) {
  if (n === undefined || n === null || (isObj(n) && Object.keys(n).length === 0)) return null;
  if (!isObj(n)) return Object.freeze({ unread: Object.freeze({ need: null, have: null }) });
  const out = {};
  for (const [k, v] of Object.entries(n).slice(0, 8)) {
    if (!NEED.test(k)) continue;
    out[k] = Object.freeze({ need: isObj(v) && count(v.need) ? v.need : null, have: isObj(v) && count(v.have) !== null ? v.have : null });
  }
  return Object.keys(out).length ? Object.freeze(out) : Object.freeze({ unread: Object.freeze({ need: null, have: null }) });
}

/* The store's day as this envelope stated it, { at, limit, left }, or null. */
function storeDayOf(cs) {
  const s = read(cs, 'shop'), d = isObj(s) ? s.store : null, at = serverMs(read(cs, 'now'));
  return isObj(d) && count(d.limit) !== null && count(d.left) !== null && Number.isFinite(at) ? { at, limit: d.limit, left: d.left } : null;
}
/* What the store still pays today for the town goods this bag holds (`goods`): the newest any open hero was told, as another hero's sale takes
   from the same day, and whole again in a later UTC day. Null: none stated (the server judges the sale). */
function storeOf(cs, goods) {
  const own = storeDayOf(cs), acct = cs && typeof cs.accountStorage === 'function' ? cs.accountStorage() : null;
  const d = acct && acct.store && !(own && own.at >= acct.store.at) ? acct.store : own;
  if (!d) return null;
  const now = typeof cs.serverNow === 'function' ? cs.serverNow() : null, dayOf = (ms) => Math.floor(ms / 86400000);
  return { limit: d.limit, left: Number.isFinite(now) && dayOf(now) > dayOf(d.at) ? d.limit : d.left,
    goods: new Set((Array.isArray(goods) ? goods : []).filter((id) => ID.test(String(id)))) };
}

/** `shop`: the server's offers and prices (each with what it still needs, or null), its bid for each bag item (`stored`: each stack in Storage), and what it still pays
    today for town goods (`store`, or null). Null = no prices yet. */
export function shopOf(cs) {
  const s = read(cs, 'shop');
  if (!isObj(s)) return null;
  const offers = [];
  for (const o of Array.isArray(s.offers) ? s.offers.slice(0, 200) : []) {
    if (!isObj(o) || !OFFER.test(String(o.offer)) || !ID.test(String(o.item)) || !KINDS.includes(o.kind) || !count(o.price)) continue;
    offers.push({ offer: o.offer, item: o.item, kind: o.kind, price: o.price, needs: needsOf(o.needs) });
  }
  const priced = (o) => new Map(isObj(o) ? Object.entries(o).filter(([id, g]) => ID.test(id) && count(g) !== null) : []);
  return { offers, bids: priced(s.bids), stored: priced(s.stored), store: storeOf(cs, isObj(s.store) ? s.store.goods : null) };
}

/** `hunt.loot`: what this hunt has picked up, or null (no hunt, or the server sends none). */
export function huntLootOf(cs) {
  const h = read(cs, 'hunt');
  if (!isObj(h) || !Array.isArray(h.loot)) return null;
  return h.loot.slice(0, 200).filter((l) => isObj(l) && ID.test(String(l.item)) && count(l.count)).map((l) => ({ item: l.item, count: l.count }));
}

/** `hunt_presets`: the saved hunt setups, or null. */
export function presetsOf(cs) {
  const p = read(cs, 'hunt_presets');
  if (!Array.isArray(p)) return null;
  const out = [];
  for (const r of p.slice(0, 8)) {
    if (!isObj(r) || !Number.isInteger(r.preset) || r.preset < 0 || r.preset > 7 || !str(r.name, 24)) continue;
    const gear = {};
    if (isObj(r.gear)) for (const [slot, id] of Object.entries(r.gear)) if (/^[a-z0-9_]{1,32}$/.test(slot) && typeof id === 'string' && ID.test(id)) gear[slot] = id;
    /* The Trait pieces the setup wears ({ slot: piece id }) and its slots whose piece is no longer the account's (sold: Use refuses
       piece_gone): 1074-setup-pieces.sql, sent only for a setup that holds one. */
    const pieces = {};
    if (isObj(r.pieces)) for (const [slot, id] of Object.entries(r.pieces)) if (/^[a-z0-9_]{1,32}$/.test(slot) && typeof id === 'string' && UUID.test(id)) pieces[slot] = id;
    const gone = Array.isArray(r.gone) ? r.gone.filter((s) => typeof s === 'string' && s in pieces) : [];
    out.push({ preset: r.preset, name: presetName(r.name), actionSet: Number.isInteger(r.action_set) ? r.action_set : null, gear, pieces, gone,
      /* What the setup fights as and that key's ability list (the server's hr_setup_fights_as), and whether its saved gear is the
         worn set (false on the setup in use after a mid-hunt swap moved only the bar). Null when the server sent none: no mid-hunt Use. */
      fightsAs: str(r.fights_as, 32) && ID.test(r.fights_as) ? r.fights_as : null,
      discipline: str(r.discipline, 32) && ID.test(r.discipline) ? r.discipline : null,
      wearing: typeof r.wearing === 'boolean' ? r.wearing : null });
  }
  return out;
}

/** `setup_slots`: how many setup numbers this hero may open and the most any hero may (both the limit: saving a setup is free,
    1049-setups-free.sql), or null when the server sent none. */
export function setupSlotsOf(cs) {
  const s = read(cs, 'setup_slots');
  if (!isObj(s) || count(s.count) === null || count(s.max) === null) return null;
  return { count: s.count, max: s.max };
}

/** `role`: the hunt role the server says the worn weapon gives, or null. */
export function roleOf(cs) {
  const r = read(cs, 'role');
  return isObj(r) && str(r.id, 32) ? { id: r.id, weapon: str(r.weapon) } : null;
}

/* THE ACCOUNT'S STORAGE IS ONE (2026-11-27-account-depot.sql) while each hero's envelope holds the copy it was read
   with: a town skill on another hero spends from it (2027-01-24-skills-from-storage.sql), a Storage move changes it.
   So `bank` and `depot` read as the NEWEST any open hero was told, by the server's clock (`now`, hr_state_of's
   transaction instant): this envelope's own copy, unless AccountSession holds a later one (Andy, 2026-10-26: the window
   showed stacks the server no longer held and every press on them was refused). REPLACED whole, never merged. */
const serverMs = (v) => (typeof v === 'string' ? Date.parse(v) : NaN);

/** This envelope's OWN account storage, { at, bank, depot, pieces, store } (at: the server's ms), or null without a `bank` or a clock.
    `pieces` (the account's Trait pieces, 1072-piece-verbs.sql) rides along: one hero's wear or sale moves the list every open hero shows
    (lane/piece-gear-fixes: another hero's list stayed stale until its own next envelope). So does `store`, the store's day (storeOf), and
    `bag_rules`, the account's one set of locks and loot rules (4031-account-item-rules.sql): set on one hero, every hero shows it. */
export function storageOf(cs) {
  const at = serverMs(read(cs, 'now')), bank = read(cs, 'bank');
  return Number.isFinite(at) && isObj(bank) ? { at, bank, depot: isObj(read(cs, 'depot')) ? read(cs, 'depot') : null,
    pieces: isObj(read(cs, 'pieces')) ? read(cs, 'pieces') : null, store: storeDayOf(cs), bag_rules: read(cs, 'bag_rules') } : null;
}

/** The account's copy of an account-wide section (AccountSession keeps the newest of every open hero's reads, this one's included), else
    this envelope's own (a session read alone, or a section the newest read did not carry). */
export function accountSection(cs, key) {
  const acct = cs && typeof cs.accountStorage === 'function' ? cs.accountStorage() : null;
  return acct && isObj(acct[key]) ? acct[key] : read(cs, key);
}

/** `bank` (hr_state_of; written only by hr_bank_move): the ACCOUNT's storage, [{ id, qty }], or null. */
export function bankOf(cs) {
  return stacksOf(accountSection(cs, 'bank'));
}

/**
 * WHAT A TOWN SKILL CAN DRAW ON (Tyler 2026-10-25, skills from Storage): { item: qty }, the hero's bag plus the
 * ACCOUNT's Storage where the server's `skill_inputs` section names it (the server spends the bag first, then
 * Storage: hr_materials_take), else the bag alone. Both halves are the server's sections, replaced by each envelope.
 * The bench counts ("Makes up to N"), Cook all / Bury all and the farm's seeds read this; tools and the bag's room
 * read the bag.
 */
export function heldOf(cs) {
  const out = {};
  const inv = read(cs, 'inventory');
  if (isObj(inv)) for (const [id, n] of Object.entries(inv)) if (ID.test(id) && count(n) && n > 0) out[id] = n;
  if (drawsOnStorage(cs)) for (const r of bankOf(cs) || []) out[r.id] = (out[r.id] || 0) + r.qty;
  return out;
}

/** `skill_inputs` (2027-01-24-skills-from-storage.sql): does the server say a town skill draws on Storage after the bag? */
export function drawsOnStorage(cs) {
  const si = read(cs, 'skill_inputs');
  return isObj(si) && Array.isArray(si.from) && si.from.includes('storage');
}

/** `depot` (hr_depot_view; the ACCOUNT storage's space): { used, cap, next: { name, stacks } | null }, or null. */
export function depotOf(cs) {
  const d = accountSection(cs, 'depot');
  if (!isObj(d) || count(d.used) === null || !count(d.cap)) return null;
  const n = isObj(d.next) && str(d.next.name, 40) && count(d.next.stacks) ? { name: say(d.next.name), stacks: d.next.stacks } : null;
  return { used: d.used, cap: d.cap, next: n, reserved: count(d.reserved) || 0 };
}

/** THE BAG'S ROOM (lane/bag-full-party): { used, cap, near } — the kinds the bag holds as the server counts them against `state.bank_cap`,
    the cap, and whether it stands at BAG_NEAR_FULL_PM of it or over (a full bag ends the hero's hunt) — or null before both have come. */
export function bagRoomOf(cs) {
  const bag = bagOf(cs), cap = bagCapOf(cs);
  return bag && cap ? { used: bag.length, cap, near: bag.length * 1000 >= cap * BAG_NEAR_FULL_PM } : null;
}

/** THE ROOM A HUNT'S LOOT HAS (2580-hunt-loot-to-storage.sql): what the bag has no space for goes to Storage, and the hunt ends only with both full.
    { used, cap } the bag's own, `near` when both stand at the near-full line (Storage counts what the Market holds a place for), `full` when neither
    has a space, or null before the bag has come. With Storage not read yet, the bag alone speaks. */
export function lootRoomOf(cs) {
  const bag = bagRoomOf(cs), d = depotOf(cs), held = d ? d.used + d.reserved : 0;
  return bag && { used: bag.used, cap: bag.cap, near: bag.near && (!d || held * 1000 >= d.cap * BAG_NEAR_FULL_PM), full: bag.used >= bag.cap && (!d || held >= d.cap) };
}

/** Can the bag take the stack `id`: one it already holds, or a free space? An unknown bag or cap never blocks (the server judges). */
export function bagTakes(cs, id) {
  const bag = bagOf(cs) || [], cap = bagCapOf(cs);
  return !cap || bag.length < cap || bag.some((r) => r.id === id);
}

/** `state.bank_cap`: how many stacks the bag holds (hr_apply's and hr_bank_move's bag fuse), or null. */
export function bagCapOf(cs) {
  const st = read(cs, 'state');
  return isObj(st) && count(st.bank_cap) ? st.bank_cap : null;
}

/** `bag_expand` (hr_bag_expand_view): { cap, rung, max, next: { offer, gold, adds } | null }, or null. Every number is the server's. */
/** `key_ring` (2027-04-27-tower-chest.sql hr_key_ring_section): { unlocked, offer: { offer, gold } | null, keys: [{ id, qty }] }, or null
    (no section: the Tower off for the account, or a database before the ring). Every number is the server's. */
export function keyRingOf(cs) {
  const s = read(cs, 'key_ring');
  if (!isObj(s) || typeof s.unlocked !== 'boolean' || !Array.isArray(s.keys)) return null;
  const o = s.offer;
  const offer = !s.unlocked && isObj(o) && OFFER.test(String(o.offer)) && count(o.gold) ? { offer: o.offer, gold: o.gold } : null;
  const keys = s.keys.filter((k) => isObj(k) && ID.test(String(k.item)) && count(k.qty)).map((k) => ({ id: k.item, qty: k.qty }));
  return { unlocked: s.unlocked, offer, keys };
}

export function bagExpandOf(cs) {
  const s = read(cs, 'bag_expand');
  if (!isObj(s) || !count(s.cap) || count(s.rung) === null || count(s.max) === null) return null;
  const n = s.next;
  const next = isObj(n) && OFFER.test(String(n.offer)) && count(n.gold) && count(n.adds) ? { offer: n.offer, gold: n.gold, adds: n.adds } : null;
  return { cap: s.cap, rung: s.rung, max: s.max, next };
}

/** `buffs` (hr_state_of, the consumable queue): the live ones, [{ type, magnitude, msLeft }], soonest first. */
export function buffsOf(cs) {
  const b = read(cs, 'buffs');
  if (!Array.isArray(b)) return null;
  return b.slice(0, 32).filter((x) => isObj(x) && str(x.type, 32) && Number.isFinite(x.magnitude) && count(x.remaining_ms) && x.remaining_ms > 0)
    .map((x) => ({ type: x.type, magnitude: x.magnitude, msLeft: x.remaining_ms }));
}

/**
 * `temper_steps` (hr_temper_steps_view, 1063-flame-temper.sql; 21 section 2.6; null while the `temper_steps` switch is off): each equip
 * slot's Temper as the server holds it, { equip_slot: { rank, cap, seated, seatedTier, itemLevel, nextAt } }: the ranks bought, the most this hero's
 * Level opens, whether they count on what the slot wears, the worn piece's item Level (null with nothing worn) and the Level the next
 * rank opens at. A row that is no count is dropped. Null with none.
 * `quote` is the server's price for the slot's next press (1071-tp-im-server.sql hr_temper_steps_view), or null when there is none:
 * { rank, fee, kits, kit, kitsOwed } for the next rank (hr_temper_rank re-quotes it), { seat, tier } for a re-seat (hr_temper_seat). A
 * kit the server did not say is buyable reads kitsOwed (the press stays off: CLAUDE.md §6, failing safe).
 */
export function temperStepsOf(cs) {
  const s = read(cs, 'temper_steps');
  if (!isObj(s)) return null;
  const out = {};
  for (const [slot, v] of Object.entries(s)) {
    if (!/^[a-z0-9]{1,16}$/.test(slot) || !isObj(v) || count(v.rank) === null || count(v.cap) === null) continue;
    out[slot] = { rank: v.rank, cap: v.cap, seated: v.seated === true, seatedTier: count(v.seated_tier), itemLevel: count(v.item_level), nextAt: count(v.next_at), quote: temperQuoteOf(v.quote) };
  }
  return Object.keys(out).length ? out : null;
}
function temperQuoteOf(q) {
  if (!isObj(q)) return null;
  if (count(q.seat) !== null && count(q.tier) !== null) return { seat: q.seat, tier: q.tier };
  if (count(q.fee) === null || !count(q.kits) || !count(q.rank)) return null;
  const kit = str(q.kit) && ID.test(q.kit) ? q.kit : null;
  return { rank: q.rank, fee: q.fee, kits: q.kits, kit, kitsOwed: !kit || q.kits_owed !== false };
}

/** @type {Set<string>} */
const IMBUE_SLOT_SET = new Set(Object.values(IMBUE_SLOTS));
/**
 * `imbues` (hr_imbues_view, 1063-flame-temper.sql; 21 section 3.6; null while the `imbuements` switch is off): what each equip slot wears
 * and the hunted time it has left, { equip_slot: { id, name, band, quality, msLeft } }. An unknown imbuement, a slot no kind sits in and a
 * timer that is no count are dropped. Null with none: the Inventory then shows nothing for it. The timer is the server's.
 */
export function imbuesOf(cs) {
  const s = imbueSectionOf(cs);
  return s && Object.keys(s.worn).length ? s.worn : null;
}

const knownImbue = (id) => Object.prototype.hasOwnProperty.call(IMBUE_RULES, id);
/**
 * The whole `imbues` section (hr_imbues_view, restated by 2755-imbue-nine.sql; null while the `imbuements` switch is off): { worn, fees,
 * wearable, hours, made }. `worn` is imbuesOf's ({} with none). `fees` { imbue: gold } is the price hr_imbue_apply re-quotes and burns, listed only where
 * the imbuement's slot wears a piece (the verb answers no_piece elsewhere). `wearable` { imbue: bool } is the band lock at this hero's Level
 * on the server (hr_imbue_wearable). `hours` { imbue: ms } is what the account got back unused from ones that were replaced, and `made`
 * { imbue: [fine, master] } its better ones, which only Storage holds; both {} from a server that sends neither. An unknown imbuement or a value that is no count or flag is dropped: an Imbue press with no fee or no
 * `true` here stays off (CLAUDE.md §6: the gate reads the server's value, failing safe).
 */
export function imbueSectionOf(cs) {
  const s = read(cs, 'imbues');
  if (!isObj(s)) return null;
  const worn = {}, fees = {}, wearable = {}, hours = {}, made = {};
  for (const [slot, v] of Object.entries(isObj(s.worn) ? s.worn : {})) {
    if (!IMBUE_SLOT_SET.has(slot) || !isObj(v) || !knownImbue(v.imbue) || count(v.ms_left) === null || count(v.band) === null) continue;
    worn[slot] = { id: v.imbue, name: IMBUE_RULES[v.imbue].name, band: v.band, quality: str(v.quality, 16) ? v.quality : 'plain', msLeft: v.ms_left };
  }
  for (const [id, g] of Object.entries(isObj(s.fees) ? s.fees : {})) if (knownImbue(id) && count(g) !== null) fees[id] = g;
  for (const [id, b] of Object.entries(isObj(s.wearable) ? s.wearable : {})) if (knownImbue(id) && typeof b === 'boolean') wearable[id] = b;
  for (const [id, ms] of Object.entries(isObj(s.hours) ? s.hours : {})) if (knownImbue(id) && count(ms)) hours[id] = ms;
  for (const [id, m] of Object.entries(isObj(s.made) ? s.made : {})) if (knownImbue(id) && Array.isArray(m) && m.length === 2 && m.every((n) => count(n) !== null)) made[id] = [m[0], m[1]];
  return { worn, fees, wearable, hours, made };
}

const WHY = Object.freeze(['stamina_full', 'block_limit']);
const SKIP_WHY = Object.freeze(['other_player', 'stamina_full', 'block_limit']);
const MAX_SEATS = 5;

/** `time_blocks.hunt`: the hunting block ONE press buys, as the server prices it (1058-hunting-blocks.sql; the party's since
    1090-party-hunting-blocks.sql), or null (control off). `blockMs` is what it adds to each hero it covers; `boughtToday` of `perDay`
    and `n` are THIS hero's count of the server's UTC day, `level` its Level. `party`: the hero sits with others, and the press buys for
    `heroes` ({ slot, name, level, price, n }: each covered hero, `price` their sum) and names `skipped` ({ name, why }: each other seat,
    `why` other_player, block_limit or stamina_full). A hero alone has heroes and skipped empty. */
export function huntBlockOf(cs) {
  const all = read(cs, 'time_blocks');
  const q = isObj(all) ? all.hunt : null;
  if (!isObj(q) || typeof q.available !== 'boolean' || count(q.bought) === null || count(q.per_day) === null || !count(q.block_ms)) return null;
  if (q.available && !count(q.price)) return null;
  const party = q.party === true;
  const heroes = party && Array.isArray(q.heroes) ? q.heroes.slice(0, MAX_SEATS).filter((h) => isObj(h) && Number.isInteger(h.slot) && count(h.price))
    .map((h) => ({ slot: h.slot, name: str(h.name), level: count(h.level), price: h.price, n: count(h.n) })) : [];
  const skipped = party && Array.isArray(q.skipped) ? q.skipped.slice(0, MAX_SEATS).filter(isObj)
    .map((s) => ({ name: str(s.name), why: SKIP_WHY.includes(s.why) ? s.why : 'block_limit' })) : [];
  /* a party block the server says it can sell names who it is for, or there is nothing to press */
  if (party && q.available && !heroes.length) return null;
  return {
    available: q.available, why: q.available ? null : (WHY.includes(q.why) ? q.why : 'unavailable'),
    price: q.available ? q.price : null, blockMs: q.block_ms,
    perDay: q.per_day, boughtToday: q.bought, level: count(q.level), party, heroes, skipped,
  };
}

const RENAME_WHY = Object.freeze(['hunt_open', 'renamed_today']);

/** `rename`: what changing this hero's name costs now and whether it may, or null (Rename stays off). `moderated`: a Game Master took
    the name back (1325-mod-force-rename-heroes.sql), so the next one is free (CharacterSession.nameHero), never the paid rename. `free`: this
    hero's one free rename is still there (1648-first-rename-free.sql), so price is 0 and fullPrice is what the next one costs. */
export function renameOf(cs) {
  const q = read(cs, 'rename');
  if (isObj(q) && q.moderated === true && q.price === 0 && count(q.level) && q.available === true) {
    return { price: 0, level: q.level, available: true, why: null, moderated: true };
  }
  const free = isObj(q) && q.free === true && q.price === 0 && !!count(q.full_price);
  if (!isObj(q) || !(free || count(q.price)) || !count(q.level) || typeof q.available !== 'boolean') return null;
  return { price: q.price, free, fullPrice: free ? q.full_price : q.price, level: q.level, available: q.available,
    why: q.available ? null : (RENAME_WHY.includes(q.why) ? q.why : 'unavailable') };
}

/** `blessings`: the held tiers and every tier's price at this character's level, or null. */
export function blessingsOf(cs) {
  const b = read(cs, 'blessings');
  if (!isObj(b) || !Array.isArray(b.tiers) || count(b.permille) === null) return null;
  const tiers = [];
  for (const t of b.tiers.slice(0, 9)) {
    if (!isObj(t) || !Number.isInteger(t.tier) || t.tier < 1 || count(t.price) === null || count(t.permille) === null) continue;
    tiers.push({ tier: t.tier, permille: t.permille, price: t.price, held: t.held === true });
  }
  tiers.sort((a, c) => a.tier - c.tier);
  return { tiers, permille: b.permille, freeUntil: Number.isInteger(b.free_until) ? b.free_until : null };
}
