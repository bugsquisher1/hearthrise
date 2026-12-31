// ════════════════════════════════════════════════════════════════════════
// src/shell/next-buy.js — "BACK IN TOWN": THE ONE THING THE PURSE SHOULD BUY NEXT.
//
// Audit 2026-11-15 F12/F20: a hero banked a million gold by Level 50 and wore the Practice Shield to 87, and the
// hunt summary's Back in town card said nothing once the bag was sorted. It names ONE buy, never a wall of options
// (lane/a-next-steps; the designer's handoff, board "2026-11-15 The audit's balance findings" F8 and F12: gear ahead as power):
//   weapon   the Shop's armory weapon of the hero's family it wears within WEAPON_AHEAD Levels (designer 2026-12-11), covered: gear's, ahead of the rest;
//            short: on the shelf, so the nearest names it with how much more it needs
//   perk     a ring or earrings with a perk of the player's choosing (perkRows), covered: after the weapon; short: on the shelf
//   gear     a Shop piece Equip upgrades would put on (upgrade-plan.js upgradePlan, the one plan every Equip press uses,
//            over the worn set after the bag's own upgrades go on): a weapon first, then a bare slot, then the cheapest, never one the bag holds. Its weight rule
//            is the plan's (weightFits, designer ruling 2b of 2026-11-18): a bare slot any weight, a worn piece off the
//            weight chosen at Tamsin's only that weight at its tier or higher, so a better piece of a worn off weight is never the buy
//   find     no Shop piece fills a bare armor slot, or one worn off the chosen weight: the piece of the hero's weight the plan
//            would then put on and where it comes from (a bench, a ground's drop), its Show opening there (findPiece); a bare jewelry
//            slot the same. NEVER FAR BEHIND (12-targets 23.8 (1)): a Shop piece more than a gear tier under what the hero's Level
//            wears is never the buy (a bare slot's, or one over a worn piece further behind still: QA played "Seam Jasper Band (1,500 gp)
//            vs Banded Signet" at Level 100), nor any find, so past the Shop's top tier a bare slot names the ground that drops the hero's piece
// ...then THE WHOLE SHELF (balance program L03, 2026-11-20; retention dive: at Level 9 with 14,206 gold "between 220 and 300,000 the
// screen names nothing"): each shelf's next rung, the CHEAPEST the purse covers, else the nearest with how much more it needs:
//   room     the cheapest next House room rung the house is ready for, materials in hand (home-sections.js; the first rung of a
//            bench's room also ends its tax, bench-tax.js BENCH_TAX_ROOMS)
//   deed     the House's next property rung, and the rooms it opens       chest  the account Storage's next chest
//   bag      the bag's next rung (bought in Storage; a hunt a full bag ended names it first)   dummy  the account's training dummy's next skill, a house owned
//   (no tool shelf: the bench cut left no tool item; no hero slot: all four are the account's from the start, 1036)
//   ring     the Key Ring, only while a chest key sits in the bag     glow   the hero's next weapon glow tier (a look)
//   work     the hall's next work, once the server opens the works (the House deed since 1228; designer 2026-12-11, lane/gold-economy)
// THE HALL'S GOAL (newcomer audit v0.3.10): small-change gear never holds the line over the deed the works wait on, and the Shop names the
// House deed or the next work the purse covers beside a buy that names something else (hallRows).
//   refill   a bought hunting block (2 h of stamina), only after a hunt that ran out of stamina
// SMALL CHANGE never holds the line: a covered rung under a twentieth of the purse waits behind a dearer covered one (SMALL_CHANGE).
// GOLD IS NEVER HIDDEN BY GEAR THAT DROPS (12-targets 22.9; QA pass 13: 4.7M gold at Level 38 and no House, because one bare slot held the line from 15 to
// 30 and a deed short of its materials was never named): what the purse can buy now stands ahead of a find, and the deed the purse covers is named with the
// materials it waits on. A tank's shield a tier behind what it may wear is a find too, as a caster's book (it wore Practice to 38).
// Its words are labels (Tyler 2026-11-14: "Recommended: 4+ players"), never sentences: "Next buy: Bronze-Rimmed Shield (140 gp)", "+1 Defense vs Practice Shield".
// PURE (nextBuy) over the server's sections; nextBuyOf reads them from a CharacterSession. Every price, rung, gate and count
// is the server's (CLAUDE.md §6): nothing here is a gate the server trusts, and the press only opens the window where the
// buy is made (goto.js targetOf), where the server prices it again.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { isShutItem } from '../session/open-jobs.js';
import { ROOM_PERKS } from '../data/perks.js';
import { EQUIP_SLOT_META, EQUIP_SLOTS, expandItemSlot } from '../data/gathering.js';
import { ARMOUR_WEIGHT, ARMOUR_SLOTS } from '../data/core-model.js';
import { MATERIAL_TIERS } from '../data/gear-tiers.js';
import { upgradePlan, preferredWeight, dressWeight, meets, offWeight, weightFits } from './upgrade-plan.js';
import { wherePlaces, perkNames } from './item-lore.js';
import { itemName } from './widgets/bits.js';
import { gold, hoursWords, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { huntEquipOf } from '../session/hunt-equip-sections.js';
import { owedOf } from '../session/quest-sections.js';
import { shopOf, bagOf, bankOf, goldOf, equipmentOf, skillsOf, bagExpandOf, huntBlockOf, keyRingOf } from '../session/item-sections.js';
import { weaponGlowOf } from '../session/weapon-glow-sections.js';
import { hallWorksOf } from '../session/hall-works-sections.js';
import { levelOf } from '../session/character-sections.js';
import { settingsOf, huntOf } from '../session/hunt-sections.js';
import { trainingOf } from '../session/training-sections.js';
import { homeOf, chestsOf } from '../session/home-sections.js';
import { piecesOf, wornPiecesOf } from '../session/piece-sections.js';

/* A BUY'S NAME AND PRICE, one string ({what}), so Next buy and the Shop's Saving for row name the same thing (designer 2026-12-11, lane/gold-economy). */
/* Two facts under a goal are two sentences, never strung on a dot; one alone stands as it is. */
const sentences = (parts) => {
  const list = parts.filter(Boolean);
  return list.length < 2 ? list.join('') : list.map((p) => (/[.!?\u2026]$/.test(p) ? p : p + '.')).join(' ');
};
const what = (name, price, level) => (Number.isInteger(level) ? t('summary.what_price_at', { name, price: gold(price), level }) : t('summary.what_price', { name, price: gold(price) }));
const buyLine = (w) => t('summary.buy_next', { what: w });

/* A room whose rungs do something (the House window offers no purchase for one that does nothing yet). */
const roomDoes = (room) => (ROOM_PERKS[room] || []).some((m) => Object.values(m || {}).some((v) => v > 0));
/* Every material a step asks for, in the bag then the account's Storage (the House window's own order, house.js costLines). */
const holds = (items, bag, bank) => {
  const have = (id) => ((bag || []).find((r) => r.id === id) || { qty: 0 }).qty + ((bank || []).find((r) => r.id === id) || { qty: 0 }).qty;
  return (items || []).every((it) => have(it.id) >= it.qty);
};

/* An armor piece's weight ('heavy' | 'medium' | 'light'), or null for a piece with none (jewelry, a weapon, a shield, a cape). */
/* THE OFF-HAND BEHIND ITS LEVEL: the best piece of the worn one's own kind (shield, spellbook) the hero may wear, of a higher tier, that the game hands out. */
function findOffhand(o) {
  const worn = o.equipment && o.equipment.shield ? ITEMS[o.equipment.shield] : null;
  if (!worn || !worn.offhand) return null;
  const level = Number.isInteger(o.level) ? o.level : null;
  const found = Object.entries(ITEMS).filter(([, it]) => it.slot === 'shield' && it.offhand === worn.offhand && (it.tier || 1) > (worn.tier || 1) && meets(it, o.skills, level))
    .sort((a, b) => b[1].tier - a[1].tier || (a[0] < b[0] ? -1 : 1));
  for (const [id] of found) {
    const w = wherePlaces(id)[0];
    if (w && w.place) return { kind: 'find', title: t('summary.find_gear', { item: itemName(id), what: t('summary.find_' + worn.offhand) }), words: w.words, icon: id, place: w.place };
  }
  return null;
}

const weightOf = (it) => (it && ARMOUR_WEIGHT[it.armourClass]) || null;

/* BOUGHT AND NOT WORN (critic 2026-12-13 C2-F19: the Shop named its next piece while the last one sat in the bag): a piece the bag already
   holds, or a finished quest is about to give, is never the buy (what lies in Storage goes to the hero it fits first: equip-across.js lessOwned); Equip upgrades or the hero's Level is what it waits on, never more gold. */
const inBag = (o, id) => (o.bag || []).concat(o.owed || []).some((r) => r && r.id === id && r.qty > 0);

/* NEVER A PIECE FAR BEHIND THE HERO (designer, 12-targets 23.8 (1), QA pass 15: "Next buy: Fang Studs (195 gp)" at Level 100). A piece is
   named only within TIERS_BEHIND gear tiers of the highest MATERIAL_TIERS row the hero's Level wears; past that the line is a find of the
   hero's own piece. A row's tier is its `tier`, else the tier its Level is worn at, so a new tier row moves the rule with no code. */
const TIERS_BEHIND = 1;
const tierAt = (lv) => MATERIAL_TIERS.reduce((top, m) => (m.level <= lv && m.tier > top ? m.tier : top), 1);
const tierOf = (it) => (Number.isInteger(it.tier) ? it.tier : tierAt(Number(it.reqLv) || 1));
/** Is `it` still of a hero's Level: no more than one tier behind it. The new Shop's arrow asks the same (shop-iron/shelves.js). */
export const fitsLevel = (it, level) => !Number.isInteger(level) || tierOf(it) >= tierAt(level) - TIERS_BEHIND;

/** Is pick `p` a clear gain: it fills a bare slot, or stands a gear tier over what it replaces? A few points inside a tier are not, whatever they cost. */
export const clearGain = (p) => !p.replaces || !ITEMS[p.replaces] || tierOf(ITEMS[p.id]) > tierOf(ITEMS[p.replaces]);

/* A Shop piece Equip upgrades would put on: the plan over the shop's affordable gear as if it were in the bag. The full-game audit's A11 (Next
   buy sold Leather Gloves, medium, to a heavy hero at Level 9 and they stayed on to 85) is the plan's weight rule now: the pair still fills a
   bare slot, and a heavy piece of their tier or higher moves them off (designer ruling 2b of 2026-11-18). */
export function gearPicks(o) {
  const offers = (o.shop && o.shop.offers ? o.shop.offers : []).filter((x) => x.kind === 'gear' && x.price <= o.purse && ITEMS[x.item] && ITEMS[x.item].slot);
  if (!offers.length) return [];
  const price = new Map(offers.map((x) => [x.item, x.price])), offer = new Map(offers.map((x) => [x.item, x.offer]));
  /* a ring for each finger: one of each left the second bare until the next round of Buy and Equip All (town review 2026-12-23) */
  const plan = upgradePlan({ bag: offers.map((x) => ({ id: x.item, qty: ITEMS[x.item].slot === 'ring' ? 2 : 1 })), equipment: o.equipment, skills: o.skills, level: o.level, pieces: o.pieces || null,
    prefer: o.prefer, chosen: o.chosen });
  const picks = plan.picks.filter((p) => price.has(p.id) && fitsLevel(ITEMS[p.id], o.level) && !inBag(o, p.id));
  /* POWER FIRST (critics 2026-12-13 C1-F7, C2-F14: "Banded Signet (390 gp)" named from Level 10 to 21 while the Iron Warhammer, +16 damage,
     sat covered and unnamed): the weapon the purse covers, then a bare slot, then the cheapest, then by id (one answer for one envelope) */
  picks.sort((a, b) => (Number(b.slot === 'weapon') - Number(a.slot === 'weapon')) || (Number(!!a.replaces) - Number(!!b.replaces)) || (price.get(a.id) - price.get(b.id)) || (a.id < b.id ? -1 : 1));
  return picks.map((p) => Object.assign({}, p, { gold: price.get(p.id), offer: offer.get(p.id) }));
}

/** Every Shop piece this character's purse covers that Equip upgrades would put on now, best first (party-outfit.js). `purse`: what to spend
    instead (the new Shop's Savings Goals ask with no limit: what the party would put on, whatever it costs). */
export const gearPicksOf = (cs, plan, purse = goldOf(cs)) => {
  /* a free Rare about to go on (`plan.wear`) counts as worn, so only what beats it is sold: a Rare Practice Scythe hid the Iron Scythe from a hero with 598,000 gp
     (play review 2026-12-29). A slot with a Rare on its way in a hunt is closed until it lands */
  const o = inputsOf(cs, plan), rares = (piecesOf(cs) || { pieces: [] }).pieces, taken = new Set(huntEquipOf(cs).filter((p) => p.piece).map((p) => p.slot));
  for (const w of (plan && plan.wear) || []) {
    const rare = rares.find((r) => r.id === w.piece);
    if (rare) { o.equipment[w.slot] = rare.base; o.pieces[w.slot] = rare; } else taken.add(w.slot);
  }
  return Number.isSafeInteger(purse) ? gearPicks(Object.assign(o, { purse })).filter((p) => !taken.has(p.slot)) : [];
};

function gearBuy(o) {
  const p = gearPicks(o)[0];
  if (!p) return null;
  /* a move to the chosen weight names what it gives up too, as the Equip upgrades line does (upgrade-plan.js `costs`) */
  /* a jewel's perk is what its price buys, so it is named before the point of accuracy beside it */
  const gains = p.gains.filter((g) => g.perk).concat(p.gains.filter((g) => !g.perk)).slice(0, 2).concat((p.costs || []).slice(0, 1)).map((g) => g.text).join(", ");
  const w = what(itemName(p.id), p.gold);
  return { kind: 'gear', gold: p.gold, what: w, title: buyLine(w),
    words: gains ? (p.replaces ? t('summary.buy_gear_better', { gains, worn: itemName(p.replaces) })
      : t('summary.buy_gear_empty', { gains, slot: ((EQUIP_SLOT_META[p.slot] || {}).label || p.slot).replace(/ \d$/, '').toLowerCase() })) : '',
    icon: p.id, place: { kind: 'shop', item: p.id } };
}

/* THE ARMORY AHEAD (designer 2026-12-11, lane/gold-sink; PRIORITY_BOARD "2026-12-11 What gold buys"): the Shop's weapon of the hero's own
   family the hero wears within WEAPON_AHEAD Levels (the plan's own pick, read as if the hero stood WEAPON_AHEAD Levels on), at ANY price, so a
   Level 7 club with 21,000 gold reads "Next buy: Iron Warhammer (21,000 gp, Level 10)" and saves for it, and one short reads the same with
   "Need N more" (the shelf's nearest). A pick the hero wears now and the purse covers is gearBuy's. One row or none. */
const WEAPON_AHEAD = 3;
function weaponRows(o) {
  const level = Number.isInteger(o.level) ? o.level : null;
  const offers = (o.shop && o.shop.offers ? o.shop.offers : []).filter((x) => x.kind === 'gear' && ITEMS[x.item] && ITEMS[x.item].slot === 'weapon' && Number.isSafeInteger(x.price));
  if (level === null || !offers.length) return [];
  const price = new Map(offers.map((x) => [x.item, x.price]));
  const plan = upgradePlan({ bag: offers.map((x) => ({ id: x.item, qty: 1 })), equipment: o.equipment, skills: o.skills, level: level + WEAPON_AHEAD,
    pieces: o.pieces || null, prefer: o.prefer, chosen: o.chosen });
  const p = plan.picks.find((x) => price.has(x.id) && ITEMS[x.id].slot === 'weapon' && !inBag(o, x.id));
  if (!p) return [];
  const it = ITEMS[p.id], now = meets(it, o.skills, level);
  const gains = p.gains.slice(0, 2).map((g) => g.text).join(', ');
  const w = what(itemName(p.id), price.get(p.id), now ? null : it.reqLv || 1);
  return [{ kind: 'weapon', gold: price.get(p.id), what: w, title: buyLine(w),
    words: gains && p.replaces ? t('summary.buy_gear_better', { gains, worn: itemName(p.replaces) }) : '', icon: p.id, place: { kind: 'shop', item: p.id } }];
}

/* A PERK TO CHOOSE (2026-12-22, src/data/journeyman-pieces.js): the Shop's rings and earrings that each beat what the slot wears and trade off
   among themselves (upgrade-plan.js `choices`), within WEAPON_AHEAD Levels as the weapon is. Equip upgrades never breaks that tie, so gearBuy never
   names one; this names the slot and its perks and the player picks. Rings first. None while the bag holds one of them. */
function perkRows(o) {
  const level = Number.isInteger(o.level) ? o.level : null;
  const offers = (o.shop && o.shop.offers ? o.shop.offers : []).filter((x) => x.kind === 'gear' && ITEMS[x.item] && ITEMS[x.item].jewelPerks && Number.isSafeInteger(x.price));
  if (level === null || !offers.length) return [];
  const price = new Map(offers.map((x) => [x.item, x.price]));
  const plan = upgradePlan({ bag: offers.map((x) => ({ id: x.item, qty: 1 })), equipment: o.equipment, skills: o.skills, level: level + WEAPON_AHEAD,
    pieces: o.pieces || null, prefer: o.prefer, chosen: o.chosen });
  const open = plan.choices.filter((c) => !c.keeps && c.ids.every((id) => price.has(id) && fitsLevel(ITEMS[id], level)) && !c.ids.some((id) => inBag(o, id)));
  const c = open.find((x) => ITEMS[x.ids[0]].slot === 'ring') || open[0];
  if (!c) return [];
  const id = [...c.ids].sort((a, b) => (price.get(a) - price.get(b)) || (a < b ? -1 : 1))[0], it = ITEMS[id];
  const w = what(t(it.slot === 'ring' ? 'summary.name_perk_ring' : 'summary.name_perk_earrings'), price.get(id), meets(it, o.skills, level) ? null : it.reqLv);
  return [{ kind: 'perk', gold: price.get(id), what: w, title: buyLine(w), words: listWords(c.ids.map((x) => itemName(x) + ' (' + perkNames(x) + ')'), 3, 'or'), icon: id,
    place: { kind: 'shop', item: id } }];
}

/* Every armor row for a slot, by weight, built once from the catalogue (a new piece's row joins with no code). */
let BY_SLOT = null;
function piecesFor(slot, weight) {
  if (!BY_SLOT) {
    BY_SLOT = new Map();
    for (const [id, it] of Object.entries(ITEMS)) {
      const w = weightOf(it);
      if (!w || isShutItem(id) || it.type !== 'armor' || !ARMOUR_SLOTS.includes(it.slot)) continue;
      const k = it.slot + ':' + w;
      if (!BY_SLOT.has(k)) BY_SLOT.set(k, []);
      BY_SLOT.get(k).push(id);
    }
  }
  return BY_SLOT.get(slot + ':' + weight) || [];
}

/* Every jewelry row by the worn slot it goes in (ring1 and ring2 both read the rings), and those worn slots in the doll's order, built once
   from the catalogue: 23.8 (1) "findPiece reads the earrings, ring and necklace slots as it reads armor". */
let JEWELS = null;
function jewels() {
  if (!JEWELS) {
    JEWELS = new Map();
    for (const [id, it] of Object.entries(ITEMS)) {
      if (!it || it.type !== 'jewelry' || !it.slot) continue;
      for (const s of expandItemSlot(it.slot)) { if (!JEWELS.has(s)) JEWELS.set(s, []); JEWELS.get(s).push(id); }
    }
  }
  return JEWELS;
}
const jewelSlots = () => EQUIP_SLOTS.filter((s) => jewels().has(s));

/* WHERE THE HERO'S WEIGHT COMES FROM (the full-game audit's A11): an armor slot bare, or worn off the weight chosen at Tamsin's, that no Shop piece
   fills. Names the best piece of the hero's weight for the slot the hero can wear now that the game hands out somewhere (item-lore.js wherePlaces:
   a bench, the Shop, a ground's drop), else the first one it grows into, and where it comes from, linked there. For a worn slot only a piece the
   plan would move it to (weightFits: the same tier or higher), so the line never names one Equip upgrades leaves in the bag. From the catalogue
   rows, so the drop homes move the answer with no code here. Bare slots first, in the doll's order, the jewelry slots after the armor (no
   weight). Never a piece more than a tier behind the hero's Level (fitsLevel, 23.8): a slot with no fitting piece anywhere names nothing. */
function findPiece(o) {
  const w = o.prefer, eq = o.equipment || {};
  const level = Number.isInteger(o.level) ? o.level : null;
  const open = (w ? ARMOUR_SLOTS.filter((s) => !eq[s]) : []).concat(jewelSlots().filter((s) => !eq[s]))
    .concat(w ? ARMOUR_SLOTS.filter((s) => eq[s] && offWeight(ITEMS[eq[s]], o.chosen)) : []);
  for (const slot of open) {
    const worn = eq[slot] ? ITEMS[eq[slot]] : null, jewel = !ARMOUR_SLOTS.includes(slot);
    const pool = jewel ? jewels().get(slot) : piecesFor(slot, w).filter((id) => weightFits(worn, ITEMS[id], o.chosen));
    const found = pool.filter((id) => fitsLevel(ITEMS[id], level)).map((id) => ({ id, it: ITEMS[id], now: meets(ITEMS[id], o.skills, level), where: null }));
    const now = found.filter((x) => x.now).sort((a, b) => (b.it.tier || 0) - (a.it.tier || 0) || (b.it.reqLv || 0) - (a.it.reqLv || 0) || (a.id < b.id ? -1 : 1));
    const later = found.filter((x) => !x.now).sort((a, b) => (a.it.reqLv || 0) - (b.it.reqLv || 0) || (a.id < b.id ? -1 : 1));
    /* best first, and only down to the first one with a place: a drop's words read every ground's table, 15 ms for a shelf of them on each second the report stood open (12-23) */
    const p = now.concat(later).find((x) => { x.where = wherePlaces(x.id)[0] || null; return !!x.where && !!x.where.place; });
    if (!p) continue;
    const label = ((EQUIP_SLOT_META[slot] || {}).label || slot).replace(/ \d$/, '').toLowerCase();
    const kind = jewel ? label : t('summary.find_kind', { weight: t('summary.weight_' + w), slot: label });
    return { kind: 'find', title: t(p.now ? 'summary.find_gear' : 'summary.find_gear_at', { item: itemName(p.id), what: kind, level: p.it.reqLv || 1 }),
      words: p.where.words, icon: p.id, place: p.where.place };
  }
  return null;
}

/* ── THE SHELF (balance program L03, docs/design/balance-program/30-plan.md; economy dive change 2: "Next buy walks the whole shelf") ──
   Every gold buy the account can make, one reader a shelf, each answering its own next rungs in its own order as candidates
   { kind, gold, title, words, icon, glyph, place }. A rung that needs a material, a property tier or a free dummy the hero has not got is
   never a candidate, so gold alone stands between the purse and every one. A new sink is one reader in SHELF. */

/* { name, what, title } of a shelf rung: its name, its name and price, and the Next buy line over them. */
const named = (name, price) => { const w = what(name, price); return { name, what: w, title: buyLine(w) }; };

/* The House's next room rungs the house is ready for, materials in hand (the bag, then Storage), cheapest first. */
function roomRows(o) {
  const h = o.home;
  if (!h) return [];
  return h.rooms.filter((r) => r.next && r.opens <= h.tier && r.next.need <= h.tier && roomDoes(r.room) && holds(r.next.items, o.bag, o.bank))
    .sort((a, b) => (a.next.gold - b.next.gold) || (a.room < b.room ? -1 : 1))
    .map((r) => ({ kind: 'room', gold: r.next.gold, ...named(t('summary.name_room', { room: r.name }), r.next.gold),
      words: r.next.name ? t('summary.buy_room_words', { rung: r.next.name }) : '', icon: null, glyph: 'navHouse', place: { kind: 'house' } }));
}

/* The House's next property rung (the deed), materials in hand; its words name the rooms it opens, the server's rows. */
function deedRows(o) {
  const h = o.home;
  const d = h ? h.tiers.find((x) => !x.owned) : null;
  if (!d || d.need > h.tier) return [];
  const opens = h.rooms.filter((r) => r.opens === d.tier).map((r) => r.name), ready = holds(d.items, o.bag, o.bank);
  return [{ kind: 'deed', gold: d.gold, ...(ready ? {} : { waits: true }), ...named(d.name, d.gold),
    words: !ready ? t('summary.buy_deed_needs', { items: listWords(d.items.map((it) => itemName(it.id) + ' ' + it.qty)) }) : opens.length ? t('summary.buy_deed_words', { rooms: listWords(opens) }) : '',
    icon: null, glyph: 'uiHome', place: { kind: 'house' } }];
}

/* The account Storage's next chest, its property tier reached (the server's can_build) and its materials in hand. */
function chestRows(o) {
  const c = o.chests && o.chests.next;
  if (!c || !c.canBuild || !holds(c.items, o.bag, o.bank)) return [];
  return [{ kind: 'chest', gold: c.gold, ...named(c.name, c.gold),
    words: t('summary.buy_chest_words', { count: c.stacks }), icon: null, glyph: 'uiChest', place: { kind: 'house' } }];
}

/* The bag's next rung (hr_bag_expand_view), bought in Storage. */
function bagRows(o) {
  const n = o.bagGrow && o.bagGrow.next;
  return n ? [{ kind: 'bag', gold: n.gold, ...named(t('summary.name_bag'), n.gold), words: t('summary.buy_bag_words', { count: n.adds }),
    icon: null, glyph: 'navInventory', place: { kind: 'storage' } }] : [];
}

/* The training dummy's next skill: a house owned, a skill left, nobody's training on it. */
function dummyRows(o) {
  const d = o.dummy;
  if (!d || !d.hasHome || !Number.isSafeInteger(d.nextPrice) || d.busy) return [];
  return [{ kind: 'dummy', gold: d.nextPrice, ...named(t('summary.name_dummy'), d.nextPrice), words: t('summary.buy_dummy_words'), icon: null, glyph: 'navHouse', place: { kind: 'house' } }];
}

/* A bought hunting block, only after a hunt that ran out of stamina (the caller passes the server's quote then, item-sections.js huntBlockOf). */
function refillRows(o) {
  const q = o.refill;
  return q && q.available && Number.isSafeInteger(q.price) ? [{ kind: 'refill', gold: q.price, ...named(t('summary.name_refill'), q.price),
    words: t('summary.buy_refill_words', { time: hoursWords(q.blockMs) }), icon: null, glyph: 'uiHourglass', place: { kind: 'services' } }] : [];
}

/* THE LATE SHELF (designer 2026-12-11, lane/gold-economy; PRIORITY_BOARD "Gold is worth earning"): the sinks a full purse never met. */
/* The hero's next weapon glow tier (weapon-glow-sections.js weaponGlowOf): a look, priced at the hero's own Level; Show opens the Outfit tab. */
function glowRows(o) {
  const g = o.glow;
  return g && g.next && Number.isSafeInteger(g.next.price) && g.next.price > 0 ? [{ kind: 'glow', gold: g.next.price, ...named(t('summary.name_glow'), g.next.price),
    words: t('summary.glow_words'), icon: null, glyph: 'navCharacter', place: { kind: 'look' } }] : [];
}
/* The hall's next work (hall-works-sections.js hallWorksOf), only once the hall holds every deed and rung (the server's `open`). */
function workRows(o) {
  const w = o.works;
  return w && w.open && w.next && Number.isSafeInteger(w.next.price) ? [{ kind: 'work', gold: w.next.price, ...named(t('summary.name_work'), w.next.price),
    words: t('summary.work_words'), icon: null, glyph: 'navHouse', place: { kind: 'house' } }] : [];
}
/* THE HALL'S GOAL (newcomer audit v0.3.10, 2026-12-13: 300,000 to 700,000 gold by day two, and nothing named the House deed or the works): the
   purse's next gold goal, gated by the server's own hall_works section. While the works are shut (its `open` false: 1228 opens them with the
   House deed), the deed they wait on, its price the server's offer, gold the only thing it asks; once open, the next work at the server's quote.
   Only once the purse covers it; none with no hall_works section (nothing is guessed). */
function hallRows(o) {
  const w = o.works;
  if (!w || !Number.isSafeInteger(o.purse)) return [];
  return (w.open ? workRows(o) : deedRows(o).filter((r) => !r.waits)).filter((r) => r.gold <= o.purse);
}
/* The Key Ring (item-sections.js keyRingOf), only while a chest key sits in the bag: it solves a problem the hero has, never a list price alone. */
function ringRows(o) {
  const r = o.ring;
  const keyed = (o.bag || []).some((x) => x && ITEMS[x.id] && ITEMS[x.id].type === 'key' && x.qty > 0);
  return r && !r.unlocked && r.offer && Number.isSafeInteger(r.offer.gold) && keyed ? [{ kind: 'ring', gold: r.offer.gold, ...named(t('summary.name_ring'), r.offer.gold),
    words: t('summary.ring_words'), icon: null, glyph: 'navInventory', place: { kind: 'bag' } }] : [];
}

/* Every shelf, in the order a tie of one price goes. */
const SHELF = Object.freeze([weaponRows, perkRows, roomRows, deedRows, chestRows, bagRows, dummyRows, ringRows, glowRows, workRows, refillRows]);

/* SMALL CHANGE NEVER HOLDS THE LINE (designer 2026-12-11, lane/gold-economy; critic 2026-12-11: "Leather Gloves (120 gp)" at 341,023): a covered
   rung under 1/SMALL_CHANGE of the purse is passed over while a dearer covered rung stands. It is still bought where it lives. */
const SMALL_CHANGE = 20;
export const worthIt = (purse) => (r) => r.gold * SMALL_CHANGE >= purse;

/**
 * The one buy to name, or null (no purse read yet, or nothing on the shelf at all):
 *   0. room in the bag, once a full one has ended the last hunt and the purse covers it
 *   1. a Shop piece Equip upgrades would put on (gearBuy), then the armory's weapon the hero grows into, then a perk to choose, the purse covering it (weaponRows, perkRows)
 *   2. else each shelf's next rung the purse covers (else its first), and of those the CHEAPEST the purse covers worth a twentieth of it (then
 *      the small change), its materials in hand (a refill after 4)
 *   3. else the deed the purse covers, with the materials it waits on
 *   4. else where the hero's weight or its off-hand comes from (findPiece, findOffhand), then a refill
 *   5. none covered: the nearest, the cheapest of them all, its words saying how much more it needs (the server's price less the server's purse)
 * @param {{ purse: number|null, equipment: object, skills: object|null, level: number|null, prefer?: string|null, chosen?: string|null, shop: {offers:{item:string,kind:string,price:number}[]}|null,
 *           dummy: object|null, home: object|null, bag: {id:string,qty:number}[]|null, bank: {id:string,qty:number}[]|null,
 *           chests?: object|null, bagGrow?: object|null, full?: boolean, refill?: object|null, pieces?: object|null, finds?: boolean,
 *           glow?: object|null, works?: object|null, ring?: object|null }} o
 *        `equipment`: the worn set with the bag's own Equip upgrades already on (so a piece the bag holds is never bought);
 *        `chosen`: dressWeight's and `prefer`: preferredWeight's, as upgradePlan reads them; `chests`: home-sections.js chestsOf;
 *        `bagGrow`: item-sections.js bagExpandOf; `full`: a full bag ended the last hunt; `refill`: huntBlockOf, given only after a hunt out of stamina; `pieces`: the Trait pieces
 *        worn (piece-sections.js wornPiecesOf), so the Shop never names a plain piece over a Rare the steps keep; `finds: false` skips step 4
 *        (the Shop's goal line names only what gold buys, shopGoals); `glow`: weaponGlowOf, `works`: hallWorksOf, `ring`: keyRingOf (the late shelf)
 * @returns {{ kind: string, title: string, what?: string, words: string, icon: string|null, glyph?: string, place: object, short?: number }|null}  `icon` an item's, else `glyph` (data/glyphs.js);
 *        `short`: the gold still needed, on a buy the purse does not cover yet
 */
export function nextBuy(o) {
  if (!o || !Number.isSafeInteger(o.purse) || o.purse <= 0) return null;
  /* A FULL BAG SENT THIS HERO HOME: room is the buy, small change or not (played 2026-12-23: 627,000 gp at Level 25, bags of 100 ending every
     night early, and the line named a 150,000 gp training dummy while 20 more spaces cost 3,000 gp) */
  const bag = o.full ? bagRows(o)[0] : null;
  if (bag && bag.gold <= o.purse) return bag;
  const power = gearBuy(o);
  /* AN IDLE PURSE BUYS THE HOUSE (newcomer audit v0.3.10): small change in gear never holds the line over the deed the hall's works wait on.
     The gear is still the Shop's to sell; once the deed is bought, power leads again (a work never stands over gear: hallRows' deed only). */
  const deed = hallRows(o).find((r) => r.kind === 'deed') || null;
  const small = (r) => !!deed && !worthIt(o.purse)(r);
  if (power && !small(power)) return power;
  /* the armory's weapon the hero grows into, once the purse covers it: power before comfort, as gearBuy */
  const ahead = weaponRows(o)[0];
  if (ahead && ahead.gold <= o.purse && !small(ahead)) return ahead;
  const perk = perkRows(o)[0];
  if (perk && perk.gold <= o.purse && !small(perk)) return perk;
  if (deed) return deed;
  const fronts = [];
  SHELF.forEach((read, rank) => {
    const c = read(o);
    const front = c.find((x) => x.gold <= o.purse && worthIt(o.purse)(x)) || c.find((x) => x.gold <= o.purse) || c[0];
    if (front) fronts.push({ rank, row: front });
  });
  fronts.sort((a, b) => (a.row.gold - b.row.gold) || (a.rank - b.rank));
  const all = fronts.filter((f) => f.row.gold <= o.purse).map((f) => f.row);
  const big = all.filter(worthIt(o.purse));
  /* the bigger rungs first, cheapest of them first; the small change after, so a purse with nothing else still names it */
  const covered = big.concat(all.filter((r) => !big.includes(r)));
  const buy = covered.find((r) => !r.waits && r.kind !== 'refill') || covered.find((r) => r.waits) || (o.finds === false ? null : findPiece(o) || findOffhand(o)) || covered[0];
  if (buy) return buy;
  if (!fronts.length) return null;
  const near = fronts[0].row, short = near.gold - o.purse;
  return Object.assign({}, near, { short, words: sentences([near.words, t('summary.buy_need', { short: gold(short) })]) });
}

/* What nextBuy reads, from what the server sent (`plan`: the bag's own Equip upgrades, upgrade-line.js upgradeOf, put on first). */
function inputsOf(cs, plan) {
  /* a piece put on in a hunt left the bag at the press and is worn a minute later: it counts as worn (playtest loop 2026-12-20: "Next buy:
     Iron Warhammer" while it was on its way onto the hero) */
  const eq = Object.assign({}, equipmentOf(cs) || {});
  const pieces = Object.assign({}, wornPiecesOf(cs)), all = piecesOf(cs);
  for (const p of huntEquipOf(cs)) {
    if (p.item === null) delete eq[p.slot]; else eq[p.slot] = p.item;
    /* ...a Rare with its Traits: read as its plain base, the Shop sold the hero the belt it had on (play review, 2026-12-28) */
    const rare = p.piece && all ? all.pieces.find((x) => x.id === p.piece) : null;
    if (rare) pieces[p.slot] = rare; else delete pieces[p.slot];
  }
  const lv = levelOf(cs), s = settingsOf(cs), tr = trainingOf(cs), h = huntOf(cs);
  const chosen = dressWeight(eq);
  return { purse: goldOf(cs), equipment: Object.assign({}, eq, plan && plan.ops ? plan.ops : {}), skills: skillsOf(cs), level: lv ? lv.level : null,
    chosen, prefer: preferredWeight(chosen, eq, s ? s.role : null), shop: shopOf(cs), dummy: tr ? tr.dummy : null,
    home: homeOf(cs), bag: bagOf(cs), bank: bankOf(cs), owed: owedOf(cs), chests: chestsOf(cs), bagGrow: bagExpandOf(cs), pieces,
    refill: h && h.ended && h.endReason === 'stamina' ? huntBlockOf(cs) : null, full: !!h && !!h.ended && h.endReason === 'bag_full', glow: weaponGlowOf(cs), works: hallWorksOf(cs), ring: keyRingOf(cs) };
}

/** What gold buys outside the Shop, for the new Shop's Savings Goals: the House's next deed first, then every other rung cheapest first
    ({ name, gold, place }), [] with no purse read. */
export function savingsOf(cs) {
  const o = inputsOf(cs, null);
  if (!Number.isSafeInteger(o.purse)) return [];
  const rest = [roomRows, chestRows, bagRows, dummyRows, ringRows, glowRows, workRows].flatMap((read) => read(o)).sort((a, b) => a.gold - b.gold);
  return deedRows(o).concat(rest);
}

/** This character's next buy, from what the server sent. `plan`: the bag's own Equip upgrades (upgrade-line.js upgradeOf), put on first. */
export function nextBuyOf(cs, plan) {
  return nextBuy(inputsOf(cs, plan));
}

/* ── THE SHOP NAMES THE GOAL (12-targets 26.5 SG-1, the economy ruling of 2026-12-06; 26.3: the Buy tab "sells the starting band and names
   none of the goals") ── The Buy tab opens with what the purse is for, above the gear, at most three rows, each with a Show press to where
   it is bought:
     buy    nextBuy's answer for GOLD: the same shelf and order as Back in town (a Shop piece, the room, deed, chest, bag rung or dummy skill
            the purse covers, else the nearest with "Need N more"), never a find (a drop is not bought) and never the refill (its own row)
     next   THE NEXT WEAPON (playtest loop 2026-12-20: at Level 17 with 315,000 gold the Shop named a 2,010,600 gp glow): the hero's next weapon
            of its own family and the ground that drops it, when the Shop sells none it is close to; it stands before a goal that is only a look
     save   SAVING FOR (designer 2026-12-11, lane/gold-economy): the cheapest rung on the whole shelf past the purse, with "Need N more",
            so a purse always has a goal past what it covers; none when buy is itself short
     block  the next bought hunting block, only while the server sells one now and the purse holds its price
   Labels, never sentences. DISPLAY ONLY: every price, rung and gate is the server's section; the press opens the window where the buy is
   made (goto.js targetOf) and sends nothing, and the server prices it again there. */

/* The next weapon of the hero's own family past the one worn, that a monster drops: the lowest Level first, and where. One row or null. */
const familyOf = (it) => [it.weaponType, it.twoHanded === true, it.discipline || ''].join('|');
function nextWeapon(o) {
  const worn = ITEMS[(o.equipment || {}).weapon], level = Number.isInteger(o.level) ? o.level : null;
  if (!worn || level === null) return null;
  const at = (it) => Number(it.iL) || 0;
  const found = Object.entries(ITEMS).filter(([id, it]) => it && !isShutItem(id) && it.slot === 'weapon' && familyOf(it) === familyOf(worn) && at(it) > at(worn) && Number(it.reqLv) > 0
      && fitsLevel(it, level) && !inBag(o, id))
    .sort((a, b) => (a[1].reqLv - b[1].reqLv) || (at(a[1]) - at(b[1])) || (a[0] < b[0] ? -1 : 1));
  for (const [id, it] of found) {
    const w = wherePlaces(id).find((x) => x.place && x.place.kind === 'hunt');
    if (w) return { kind: 'next', title: t('shop.goal_next', { item: itemName(id), level: it.reqLv }), words: w.words, icon: id, place: w.place };
  }
  return null;
}

/* The Shop's next armor step (playtest loop 10, 2026-12-20: Banded armor at Level 20 sat in the Buy list while the goal named a Level 30 weapon): the
   piece of the hero's own weight at the lowest Level still ahead, the dearest of that step first (the body). One row or null. */
const ARMOR_AHEAD = 10;   // Levels: a step further off is no next step yet
function nextArmor(o) {
  const level = Number.isInteger(o.level) ? o.level : null;
  const rows = (o.shop && o.shop.offers ? o.shop.offers : []).filter((x) => x.kind === 'gear' && ITEMS[x.item] && ITEMS[x.item].type === 'armor' && Number.isSafeInteger(x.price)
    && ITEMS[x.item].reqLv > level && ITEMS[x.item].reqLv <= level + ARMOR_AHEAD);
  if (level === null || !rows.length) return null;
  const at = Math.min(...rows.map((x) => ITEMS[x.item].reqLv)), step = rows.filter((x) => ITEMS[x.item].reqLv === at), price = new Map(step.map((x) => [x.item, x.price]));
  const plan = upgradePlan({ bag: step.map((x) => ({ id: x.item, qty: 1 })), equipment: o.equipment, skills: o.skills, level: at, pieces: o.pieces || null, prefer: o.prefer, chosen: o.chosen });
  const p = plan.picks.filter((x) => price.has(x.id) && !inBag(o, x.id)).sort((a, b) => price.get(b.id) - price.get(a.id))[0];
  return p ? { kind: 'next', title: t('shop.goal_next_armor', { item: itemName(p.id), level: at }), words: t('shop.goal_next_price', { price: gold(price.get(p.id)) }), icon: p.id,
    place: { kind: 'shop', item: p.id } } : null;
}
/* The sooner of the two steps: the armor's before a weapon of a later Level. */
function nextStep(o) {
  const a = nextArmor(o), w = weaponRows(o).length ? null : nextWeapon(o);
  return a && w ? (ITEMS[a.icon].reqLv <= ITEMS[w.icon].reqLv ? a : w) : a || w;
}

/* A goal that is only a look: the weapon glow and the hall's works. */
const LOOKS = ['glow', 'work'];

/**
 * The Shop's goal rows, pure over the server's sections: nextBuy's inputs plus `block` (item-sections.js huntBlockOf). [] with no purse read.
 * @returns {{ kind: string, title: string, words: string, icon: string|null, glyph?: string, place: object, short?: number }[]}
 */
export function shopGoals(o) {
  if (!o || !Number.isSafeInteger(o.purse) || o.purse <= 0) return [];
  const shelf = Object.assign({}, o, { refill: null, finds: false });
  const buy = nextBuy(shelf);
  /* SAVING FOR (designer 2026-12-11, lane/gold-economy): the cheapest rung on the whole shelf the purse does not cover, so a purse that covers
     its next buy still names what it grows toward; none when the buy above is already short (it is that goal) */
  const ahead = buy && Number.isSafeInteger(buy.short) ? null : SHELF.flatMap((read) => read(shelf)).filter((r) => r.gold > o.purse && r.kind !== 'refill')
    .sort((a, b) => a.gold - b.gold)[0];
  const save = ahead ? { kind: 'save', title: t('shop.goal_save', { what: ahead.what }), words: sentences([ahead.words, t('summary.buy_need', { short: gold(ahead.gold - o.purse) })]),
    icon: ahead.icon || null, glyph: ahead.glyph, place: ahead.place, short: ahead.gold - o.purse } : null;
  /* THE HALL'S GOAL (newcomer audit v0.3.10): the House deed or the next work the purse covers, when the buy above names something else */
  const h = hallRows(shelf)[0];
  const hall = h && (!buy || buy.what !== h.what) ? Object.assign({}, ready(h), { kind: 'hall' }, h.kind === 'deed' ? {} : { title: t('shop.goal_hall', { what: h.what }) }) : null;
  const q = o.block;
  const block = q && q.available === true && Number.isSafeInteger(q.price) && q.price > 0 && q.price <= o.purse
    ? { kind: 'block', title: t('shop.goal_block', { price: gold(q.price) }), words: t('summary.buy_refill_words', { time: hoursWords(q.blockMs) }),
      icon: null, glyph: 'uiHourglass', place: { kind: 'services' } } : null;
  /* at most three rows: a goal the purse covers stands before one it saves for; the House deed it saved for stays named until it is bought,
     as ready, with where (critic 2026-12-13 C1-F13: "Saving for: House" became "Saving for: Weapon glow" the moment the purse covered it) */
  /* power before a look: the next weapon or armor step stands in a look's place, and where the purse covers the whole shelf, a glow on it
     (2026-12-27: the first glow is cheap enough to be covered); a weapon only when the Shop has none the hero is close to */
  const goal = hall ? h : save ? ahead : null, look = goal ? LOOKS.includes(goal.kind) : !!buy && !Number.isSafeInteger(buy.short) && glowRows(shelf).length > 0;
  const next = look ? nextStep(shelf) : null;
  return [ready(buy), next || hall || save, block].filter(Boolean);
}

/* A deed the purse covers, its materials in hand: "Ready to buy: House (26,000 gp)" and where it is bought. Any other row as it is. */
function ready(r) {
  if (!r || r.kind !== 'deed' || r.waits || !r.what || Number.isSafeInteger(r.short)) return r;
  return Object.assign({}, r, { title: t('shop.goal_ready', { what: r.what }), words: sentences([t('shop.goal_where_house'), r.words]) });
}

/** This character's Shop goal rows, from what the server sent. `plan` as nextBuyOf's. */
export function shopGoalsOf(cs, plan) {
  return shopGoals(Object.assign(inputsOf(cs, plan), { block: huntBlockOf(cs) }));
}
