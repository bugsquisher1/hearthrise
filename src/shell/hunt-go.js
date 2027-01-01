// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-go.js — GOING HUNTING: AS WHICH SETUP, WITH WHAT, AND WITH WHOM.
//
// PURE readers of the server's projection for the Hunts window's ground page
// (designer plan 2026-10-22: Hunt prep is absorbed into the moment a hunt is
// chosen). Every number is the envelope's, read again for every patch and
// replaced by the next envelope, never merged upward (CLAUDE.md §6). Nothing
// here gates a press: the server decides each one.
//   setupsOf(cs)        "Go as" (A #1): the setups this hero can put on (the server's
//                       hunt_presets) and the one it is on (hunt_settings.preset), each
//                       with its weapon, the role that weapon plays and, for the one in
//                       use, its bar's first four actions (the only bar the envelope
//                       carries). The default is the setup in use.
//   supplyWords(s, cs, c) THE ONE READER of what a bar will spend, said per kind (Before you go and
//                       Hunt prep both print it, so they can never disagree; Andy #74): food, drink
//                       and runes in slot order ("Food: 20 Cooked Shrimp of yours, then Salted Shrimp
//                       from the store, 14 gp each"), ammo in the engine's own order (shotPlan). `c` is
//                       what the hero can use NOW (item-sections.js carriedOf: the hunt bag in a hunt).
//   beforeLines(cs, o)  "Before you go" (A #5): supplyWords, the stamina when it will end the hunt
//                       soon, the gold when the store is paid from it, no weapon, held tasks that do
//                       not count on this ground, and the Blessings on. A line shows only when it informs, and never stops the press.
//   freeHeroes(cs, all) "Bring your heroes" (B #3): this account's other open
//                       characters that sit in no party (own characters join at once,
//                       PARTY_SPEC 10-19).
// ════════════════════════════════════════════════════════════════════════
import { settingsOf, staminaOf, huntOf, goldFloorOf, huntBagOf } from '../session/hunt-sections.js';
import { presetsOf, equipmentOf, goldOf, nameOf, carriedOf, usableOf, skillsOf, blessingsOf, bankOf, lootRoomOf } from '../session/item-sections.js';
import { partyMembershipOf, huntName, bringable } from '../session/party-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { tallyOf, countsWords } from '../session/tally-sections.js';
import { ITEMS } from '../data/items.js';
import { HUNT_ROLES, wornRoleKey, roleForWeapon, shootsItem } from '../data/hunt-roles.js';
import { runeSupplyOf } from '../core/hunt/conditions.js';
import { shotPlan, mainShot } from './ammo-plan.js';
import { ammoPerShot } from '../core/ammo.js';
import { CONSUMABLES, ownVersionOf } from '../data/consumables.js';
import { ABILITIES, rivalsOf } from '../data/abilities.js';
import { BAR_SLOTS } from '../data/hunt-hud.js';
import { storeOf, storeName, moveOffWeapon, barForAnother, lockedOf } from './bar-draft.js';
import { basicMoves } from './basic-setup.js';
import { itemName, itemNameFor, runeWords } from './widgets/bits.js';
import { ownCount } from './rune-supply.js';
import { shortOf } from './item-lore.js';
import { whole, gold, hoursWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { heroVitalsOf } from '../session/character-sections.js';
import { weakFoodOf, weakFoodWords, weakVars, groundFloor } from './weak-food.js';
import { cookNextOf } from './cook-next.js';
import { storeUsePrice, CHARGE_SHEAF, sheafOfStore } from '../data/supply-basics.js';
import { DANGER_GROUNDS, DANGER, DEEP, DEPTHS, openStepOf } from '../data/danger.js';
import { depthStep } from '../core/wage.js';
import { dangerOf, depthsOn, limitOn, onScale, riskOn } from '../session/danger-sections.js';
import { joinWords } from '../data/lang.js';

/* How many of the bar's actions a setup line shows. */
const SETUP_ICONS = 4;
/* Stamina under this much is said as the short of it; above it, what it means for a player about to walk away (panel 2026-11-01:
   8 h away on 3 h 17 of stamina, 5 h 46 idle with no word before leaving). */
const STAMINA_SAY_MS = 2 * 3600000;

/* The role a worn set plays (src/data/hunt-roles.js, the ONE weapon -> role source: the weapon and the shield
   beside it), or null with no weapon. */
const roleOfGear = (gear) => (gear && gear.weapon && ITEMS[gear.weapon] ? roleForWeapon(wornRoleKey(gear, ITEMS), null) : null);

/**
 * "Go as": [{ preset, name, inUse, weapon, role, roleWords, bar }] in setup order, or null when the server
 * sent no hunt_settings. `bar` is the first SETUP_ICONS actions of the setup in use, null for the others.
 */
export function setupsOf(cs) {
  const s = settingsOf(cs);
  if (!s) return null;
  const saved = presetsOf(cs) || [];
  const named = (n) => (s.presets.find((p) => p.preset === n) || saved.find((p) => p.preset === n) || {}).name || t('hunting.setup', { n: n + 1 });
  const ids = new Set(saved.map((p) => p.preset).concat([s.preset]));
  return Array.from(ids).sort((a, b) => a - b).map((n) => {
    const inUse = n === s.preset;
    const p = saved.find((x) => x.preset === n);
    /* The setup in use wears what the hero has on now (the server's equipment); another wears its saved gear. */
    const weapon = inUse ? (equipmentOf(cs) || {}).weapon || null : (p && p.gear.weapon) || null;
    const role = inUse && s.role && HUNT_ROLES[s.role] ? s.role : roleOfGear(inUse ? equipmentOf(cs) : p && p.gear);
    return {
      preset: n, name: named(n), inUse, weapon, role, roleWords: role ? HUNT_ROLES[role].label : null,
      bar: inUse ? s.slots.filter((sl) => !sl.empty).slice(0, SETUP_ICONS).map((sl) => sl.action) : null,
    };
  });
}

const KIND_WORDS = Object.freeze({ food: t('hunting.food'), drink: t('hunting.drink'), rune: t('hunting.runes') });
/* A STORE RUNE IS A SHEAF OF CASTS (supply-basics.js CHARGE_SHEAF, the server's hr_hunt_basic_supplies.sheaf; QA pass 11 A9) */
const A_CAST = t('prep.per_casts', { n: CHARGE_SHEAF });

/* WHAT A STORE USE WILL COST ON A GROUND NOT YET ENTERED (QA pass 11 F5: the page read Salted Shrimp (4 gp) and the Depth 1 hunt charged 3). A use is
   priced at the depth the hunt stands at (1062-store-step.sql hr_store_step), and in town the server's row is priced at the hero's Level, so the
   page says the whole range the ground can charge: from the depth this hero opens at (its held step, startMargin under; a party opens at its
   lowest, so from the floor) to the deepest step its Risk may reach, by the server's own rule (storeUsePrice; tests/store-step.mjs holds the two as one). Off the
   scale, or with no ground picked, the server's row stands as it is. Display only. */
function onGround(s, cs, hunt) {
  if (!onScale(hunt) || !Array.isArray(s.store)) return s;
  const g = DANGER_GROUNDS[hunt], open = openStepOf(g), d = dangerOf(cs), held = d && Number.isInteger(d.held[hunt]) ? d.held[hunt] : open;
  const from = partyMembershipOf(cs) ? open : Math.max(open, held - DANGER.startMargin);
  const end = g.topStep + (depthsOn(riskOn(cs, hunt), limitOn(cs, hunt)) - DEPTHS) * DEEP.stepsPerDepth;
  const at = (id, step) => storeUsePrice(id, depthStep(hunt, Math.min(step, end)));
  return Object.assign({}, s, { store: s.store.map((r) => {
    const lo = at(r.id, from), hi = at(r.id, end);
    return lo === null || hi === null ? r : Object.assign({}, r, { price: lo, to: hi });
  }) });
}
/* A row's gold a use: "4", or a ground's range, "3 to 5". */
const useAt = (x) => (x.to > x.price ? t('prep.price_range', { from: whole(x.price), to: whole(x.to) }) : whole(x.price));
/* The dearest use of store row `id` on the ground (onGround), null for a row with one price. */
const dearest = (s, id) => { const r = Array.isArray(s.store) ? s.store.find((x) => x.id === id) : null; return r && r.to > r.price ? r.to : null; };

/* What one bar slot spends: { kind, own: { id, n } | null, store: { name, price, each } | null, off }, or null. A slot
   switched Off never fires. An ammo slot is shotPlan's: the bar's order is not the order arrows fly in. */
function slotSupply(sl, s, carried) {
  if (!sl || sl.empty || sl.enabled === false) return null;
  const a = sl.action;
  const have = (id) => (carried.find((r) => r.id === id) || {}).qty || 0;
  const st = storeOf(a, s.store);
  const store = st && st.price !== null ? { id: st.id, name: st.name, price: st.price, each: a.type === 'ability' ? A_CAST : 'each' } : null;
  if (store) Object.assign(store, { to: dearest(s, st.id) });
  /* A slot the server struck because the store is off for this hero buys nothing, nor does one naming a store rune above its level. */
  const off = sl.why === 'store_off' || sl.why === 'store_level';
  if (a.type === 'consume') {
    const c = CONSUMABLES[a.id];
    if (!c || !KIND_WORDS[c.kind]) return null;
    /* A store row spends the hero's own version of it first (`twin`, the server's count), then is bought per use; anything else is own stock. */
    return c.source === 'store' ? { kind: c.kind, own: sl.twin && sl.twin.n > 0 ? { ...sl.twin } : null, store: off ? null : store, off }
      : { kind: c.kind, own: { id: a.id, n: Number.isInteger(sl.count) ? sl.count : have(a.id) }, store: null, off };
  }
  if (a.type === 'ability' && ABILITIES[a.id] && ABILITIES[a.id].rune) {
    /* a move the worn weapon can't use never fires, so it spends nothing (a club hero warned about Flame Volley's runes, QA 2026-11-04) */
    if (moveOffWeapon(s.discipline, a.id)) return null;
    /* a rune spell spends the runes its slot ticked (Tyler 2026-11-08, RUNE SUPPLY PER SLOT: rune-supply.js ownCount), and buys only
       when the slot says so, the shop rune it names or its family's tier-1 one (conditions.js runeSupplyOf, the engine's rule) */
    const sup = /** @type {{ onEmpty: string, store: string|null }} */ (runeSupplyOf(a));
    const r = ABILITIES[a.id].rune, n = ownCount(a, carried);
    const bought = sup.onEmpty === 'store' ? storeOf({ ...a, store: sup.store || undefined }, s.store) : null;
    const buys = bought && bought.price !== null ? { id: bought.id, name: bought.name, price: bought.price, each: A_CAST, to: dearest(s, bought.id) } : null;
    /* the store's rune of that family, the way to fix a slot that leaves the hunt when its runes run out */
    const fam = Array.isArray(s.store) ? s.store.find((x) => x && x.partner === r && Number.isInteger(x.price)) : null;
    return { kind: 'rune', spell: ABILITIES[a.id].n, own: { id: r, n, name: runeWords(r, n) }, store: off ? null : buys, off,
      fix: fam ? { name: storeName(fam.id), price: fam.price, to: dearest(s, fam.id) } : null };
  }
  return null;
}

/* What a kind with nothing usable means for the hunt. An empty food or drink slot is a heads-up, never a stop: hunting
   without them is a fair choice, HP and mana come back between fights (designer 2026-10-29, Tyler's "0 food" report); food
   the bag carries but the bar does not name is said with the fix. A rune spell that cannot fire only loses that spell, and
   says which. Empty ammo leaves a hero that shoots unable to attack (shotLine's short line). */
const BARE_WORDS = Object.freeze({ food: 'prep.go_bare_food', drink: 'prep.go_bare_drink' });
/* The kinds an empty slot of which stops nothing: food and drink (a heads-up line). */
const HEADS_UP_KINDS = Object.freeze(new Set(['food', 'drink']));

/* The biggest own stack of a food or drink in `rows` (what the hero can use now) that the bar does not name (`named`, a Set of item
   ids): { id, qty }, or null. */
function spareOf(kind, rows, named) {
  let best = null;
  for (const r of rows || []) {
    const c = CONSUMABLES[r.id];
    if (c && c.kind === kind && c.source !== 'store' && !named.has(r.id) && r.qty > 0 && (!best || r.qty > best.qty)) best = r;
  }
  return best;
}
/* "Carried: 12 Cooked Trout, put it on the bar", or '' (spareOf). Display only. */
function spareWords(kind, rows, named, carriedOnly = false) {
  const best = spareOf(kind, rows, named);
  if (best && carriedOnly) return t('hunts.not_slotted', { qty: whole(best.qty), item: itemNameFor(best.id, best.qty > 1 ? 2 : 1) });
  return best ? t(best.stored ? 'hunting.stored_put_it_on_the_bar' : 'hunting.carried_put_it_on_the_bar', { qty: whole(best.qty), item: itemNameFor(best.id, best.stored || best.qty < 2 ? best.qty : 2) }) : '';
}
/* WHAT A START COULD DRAW: the bag, and the Storage stacks the bag has none of (a job's goods land in Storage, and a start draws what the bar names:
   1127-storage-first.sql; playtest loop 12: 1,460 Turnip Juice there, and the store's bought beside it) */
const drawable = (carried, stored) => [...carried, ...[...stored].filter(([id]) => !carried.some((r) => r.id === id && r.qty > 0)).map(([id, qty]) => ({ id, qty, stored: true }))];

function bareWords(kind, parts, carried, carriedOnly = false) {
  if (kind !== 'rune') return spareWords(kind, carried, new Set(parts.map((p) => (p.own ? p.own.id : null))), carriedOnly) || t(BARE_WORDS[kind]);
  const spells = Array.from(new Set(parts.map((p) => p.spell).filter(Boolean)));
  if (!spells.length) return t('prep.go_no_cast');
  /* NO UNEXPLAINED DEAD BUTTON (designer 2026-10-29, lane/a-starter-bars): a slot the player set to Carried runes only, with none left
     (no default bar: rule-subjects.js); this line says the fix before the hunt */
  const fixes = Array.from(new Map(parts.filter((p) => p.spell && p.fix).map((p) => [p.fix.name, p.fix])).values());
  return t('hunting.will_not_fire', { x: joinWords(spells), fixes: fixes.length ? t('hunting.pick_on_the_slot', { x: joinWords(fixes.map((x) => t('hunting.gp', { name: x.name, x: useAt(x) })), 'or') }) : '' });
}

/* Every food and drink the bar's slots spend: the item each names, and its own version. */
const barNames = (s) => new Set(s.slots.filter((sl) => !sl.empty && sl.enabled !== false && sl.action.type === 'consume').flatMap((sl) => [sl.action.id, ownVersionOf(sl.action.id, s.slots)]));

/* One part of a supply line: "20 Cooked Shrimp", "40 Cooked Shrimp in Storage", "no Cooked Shrimp left", "Salted Shrimp (14 gp)", a rune's "(14 gp per 2 casts)". */
function partWords(p) {
  const name = p.own ? p.own.name || itemNameFor(p.own.id, p.own.n > 0 ? p.own.n : 1) : '';
  /* a rune a new hero never had is not "left": "no Fire runes of yours". With the store behind it the empty stock says
     nothing ("no Fire runes of yours, then Plain Fire Rune..." read like a robot, first-hour play 2026-10-31). */
  /* none carried but some in the account's Storage (a job's goods land there: QA pass 7): said where it is, and Before you go offers Take */
  /* carried AND more in Storage (QA pass 8: 114 in the bag, 1,022 in Storage read as 114 then the store): both stacks named */
  const own = p.own ? (p.own.n > 0 ? whole(p.own.n) + ' ' + name + (p.own.stored > 0 ? ' (' + t('prep.plus_storage', { n: whole(p.own.stored) }) + ')' : '') : p.own.stored > 0 ? t('prep.in_storage', { n: whole(p.own.stored), item: itemNameFor(p.own.id, p.own.stored) })
    : p.kind === 'rune' && p.store ? null : t(p.kind === 'rune' ? 'hunting.no_carried' : 'hunting.no_left', { item: name })) : null;
  const store = p.store ? t('hunting.gp_2', { name: p.store.name, store: useAt(p.store), each: p.store.each === 'each' ? '' : ' ' + p.store.each }) : null;
  return [own, store].filter(Boolean).join(t('hunting.and_then') + ' ');
}

/* What casts, in slot order. "Then" is a fallback, and it stays inside one spell's own runes and its store rune (partWords): two spells
   are two spends, so they never chain ("Plain Fire Rune..., then Plain Ice Rune..." read as if Ice took over when Fire ran out, played
   2026-11-05). The store runes bought at one price are said together, each once. */
function liveRunes(live) {
  const spends = [], said = new Set();
  for (const p of live) {
    if (p.own && p.own.n > 0) { spends.push({ words: partWords(p) }); if (p.store) said.add(p.store.name); continue; }
    if (said.has(p.store.name)) continue;
    said.add(p.store.name);
    const same = spends.find((x) => x.price === p.store.price && x.to === p.store.to);
    if (same) same.names.push(p.store.name);
    else spends.push({ price: p.store.price, to: p.store.to, names: [p.store.name] });
  }
  return spends.map((x) => x.words || t('hunting.gp_3', { names: joinWords(x.names), x: useAt(x), acast: A_CAST })).join('. ');
}

/* THE RUNES LINE: what casts (liveRunes), then the spells that will not fire and their fix. Nothing usable keeps the listed stocks (bareWords). */
function runeLine(parts, carried) {
  const live = parts.filter((p) => (p.own && p.own.n > 0) || p.store);
  if (!live.length) return parts.map(partWords).filter(Boolean).join(', ') + '. ' + bareWords('rune', parts, carried);
  const dead = parts.filter((p) => !live.includes(p) && p.spell);
  return liveRunes(live) + (dead.length ? '. ' + bareWords('rune', dead, carried) : '');
}

/* THE AMMO LINE: { id, text, short, pays }, or null for a hero whose weapon shoots nothing. `short` when nothing can be shot:
   the bar names no shot for a bow that shoots what is worn, so this line is the only warning of a hero that will not attack at
   all (first-hour play 2026-10-31). The free rung shows no count: "49 of yours" read as 49 shots left (designer 2026-10-31). A
   paid stack no shot reaches is said when the hero would otherwise shoot the free rung or pay the store (Andy #74: 27,300
   Mithril Arrows in the bag behind an empty worn slot and free Bronze); a stack the hero's skill can't use yet is never offered. */
function shotLine(s, cs, carried, carriedOnly = false) {
  if (!s.role || !shootsItem(s.role, { slot: 'ammo', reqSkill: 'ranged' })) return null;
  const worn = (equipmentOf(cs) || {}).ammo || null;
  const skills = skillsOf(cs);
  const all = usableOf(cs, carried) || [], plan = shotPlan(s, worn, all, skills);   // the worn kind's stock in Storage comes too (1176)
  const own = plan.steps.filter((x) => x.n > 0), store = plan.steps.filter((x) => x.store).map((x) => x.store);
  const waiting = plan.locked.map((l) => ', ' + itemName(l.id) + ': ' + l.text).join('');
  /* the worn ammo run dry is said only when the line reaches it: a pick on the bar that fires stands in front of it */
  const main = mainShot(plan);
  const dry = !!worn && (!main || main.id === worn) && shootsItem(s.role, ITEMS[worn], s.arm) && !((all.find((r) => r.id === worn) || {}).qty > 0) ? t('hunting.no_left', { item: itemName(worn) }) : null;
  if (!plan.steps.length) {
    const spare = carried.find((r) => r.qty > 0 && shootsItem(s.role, ITEMS[r.id], s.arm) && !shortOf(r.id, skills, null));
    return { id: 'ammo', text: t('hunting.ammo_no_attacks', { dry: dry || t('hunting.none_loaded'), itemName: spare ? t('hunting.bag_put_on_the_bar', { item: itemName(spare.id) }) : t('hunting.empty_slot_ammo_pick_a_store_shot'), waiting }), short: true, pays: false, ...(carriedOnly && spare ? { bar: spare.id } : {}) };
  }
  const parts = carriedOnly && !own.length ? [t('hunts.f_none')] : (dry ? [dry] : [])
    .concat(own.map((o) => (o.free ? itemName(o.id) : whole(o.n) + ' ' + itemNameFor(o.id, o.n)) + (carriedOnly ? (o.free ? ' (' + t('hunts.unlimited') + ')' : '') : o.id === worn ? ' ' + t('hunting.loaded_tag') : '')))
    .concat((carriedOnly && own.length ? [] : store).map((st) => t('hunting.gp_4', { name: st.name, x: useAt({ price: st.price, to: dearest(s, st.id) }), x2: t('prep.per_shots', { n: sheafOfStore(st) }) })));
  const idle = own.length && !own[0].free ? []
    : carried.filter((r) => r.qty > 0 && shootsItem(s.role, ITEMS[r.id], s.arm) && ammoPerShot(ITEMS[r.id]) > 0 && !plan.steps.some((x) => x.id === r.id) && !shortOf(r.id, skills, null));
  const spare = idle.reduce((best, r) => (!best || r.qty > best.qty ? r : best), null);
  return { id: 'ammo', text: t('hunting.ammo') + ': ' + parts.join(t('hunting.and_then') + ' ') + (!carriedOnly && own.some((o) => o.free) ? t('hunting.never_runs_out') : '')
    + (spare ? carriedOnly ? '. ' + t('hunts.not_slotted', { qty: whole(spare.qty), item: itemNameFor(spare.id, spare.qty > 1 ? 2 : 1) }) : t('hunting.not_on_the_bar', { qty: whole(spare.qty), item: itemNameFor(spare.id, spare.qty > 1 ? 2 : 1) }) : '') + waiting, short: false, pays: store.length > 0, ...(carriedOnly && spare ? { bar: spare.id } : {}) };
}

/** The hunt screen's warning: a hero hunting with a weapon that can shoot nothing won't attack at all (the panel 2026-11-01
    lost 10 minutes and 784 gp to a silent hunt screen before the no-fight end), or '' when it can. */
export function noShotWords(cs) {
  const s = settingsOf(cs);
  const shot = s ? shotLine(s, cs, carriedOf(cs) || []) : null;
  return shot && shot.short ? shot.text.replace(t('hunting.ammo') + ': ', '') : '';
}

/** That warning as an alert's own fields, null when the hero can shoot. ?ui=iron: one sentence, its button opening the pick itself, up until the
    hero can shoot (review A12, 2026-12-23: "Liss: none loaded", three steps to follow, See the hunt inside that hunt, gone in 30 seconds). */
export function noShotAlert(cs, name) {
  const words = noShotWords(cs);
  if (!words) return null;
  return typeof document !== 'undefined' && uiIron(document) ? { text: t('shell.no_ammo', { name }), action: 'ammo', button: t('shell.select_ammo'), stays: true, transient: true }
    : { text: name + ': ' + words };
}

/* HELD TASKS THAT DO NOT COUNT HERE (the panel 2026-11-01: 11 h at 0/120 because the list had moved its pick): said, never
   a stop. Quiet with no open task, or when any open task counts on this ground. */
function tallyElsewhere(cs, hunt) {
  const tally = tallyOf(cs);
  const open = tally && hunt ? tally.held.filter((h) => !h.done) : [];
  if (!open.length || open.some((h) => h.hunt === hunt)) return null;
  return { id: 'tally', text: t('prep.go_no_tamsin', { counts: open.map((h) => countsWords(h.task, huntName(h.hunt))).join(', ') }), short: false };
}

/**
 * WHAT THE BAR WILL SPEND, per kind: { lines: [{ id, text, short, take }], paysStore }. `carried` is what the hero can use now
 * (carriedOf). `short` marks a shooter with nothing to shoot; an empty food or drink slot or a dead spell is never a stop.
 * `take` (QA pass 7): the food or drink the bar names that the hero carries none of while the ACCOUNT's Storage holds it, [{ item, qty }]
 * (the server's `bank`), so the line says where it is and Before you go offers to move it into this hero's bag (ONE hr_bank_move a stack,
 * the server's own Storage door). `carriedOnly` leaves the store out of every line, None where a kind is
 * bought and never carried (Hunt Preparation says the store's price on the supply itself: supplyCells). A hunt packs only the bag (hunt-list.js packFor): Storage is a place the player moves goods from.
 */
export function supplyWords(s, cs, carried, carriedOnly = false) {
  const out = [];
  const kinds = new Map();
  const seen = new Set();
  const stored = new Map((bankOf(cs) || []).map((r) => [r.id, r.qty]));
  const could = drawable(carried, stored);
  const inHunt = !!huntBagOf(cs);
  for (const sl of s.slots) {
    const p = slotSupply(sl, s, carried);
    if (!p) continue;
    /* Two slots spending the same stock (two spells of one family) say it once. */
    if (p.own && seen.has(p.own.id)) p.own = null;
    else if (p.own) seen.add(p.own.id);
    /* town count = the bag + THIS hero's share of Storage, what its start draws (1195, 1197-party-storage-draw.sql); said apart */
    if (p.own && p.kind !== 'rune') {
      const bag = Math.min(p.own.n, (carried.find((r) => r.id === p.own.id) || {}).qty || 0);
      p.own.stored = inHunt ? stored.get(p.own.id) || 0 : p.own.n - bag;
      if (!inHunt) p.own.n = bag;
    }
    if (!p.own && !p.store && !p.off) continue;
    if (!kinds.has(p.kind)) kinds.set(p.kind, []);
    kinds.get(p.kind).push(p);
  }
  const shot = shotLine(s, cs, carried, carriedOnly);
  if (shot) out.push({ id: shot.id, text: shot.text, short: shot.short, ...(shot.bar ? { bar: shot.bar } : {}) });
  let paysStore = !!shot && shot.pays;
  for (const [kind, all] of kinds) {
    if (all.some((p) => p.store)) paysStore = true;
    const held = all.filter((p) => p.own && p.own.n > 0), bought = carriedOnly && !held.length && all.some((p) => p.store);
    const parts = carriedOnly && held.length ? held.map((p) => ({ ...p, store: null })) : all;
    const words = bought ? [t('hunts.f_none')] : parts.map(partWords).filter(Boolean);
    const usable = parts.some((p) => (p.own && p.own.n > 0) || p.store);
    if (kind === 'rune') { out.push({ id: kind, text: KIND_WORDS[kind] + ': ' + (bought ? words[0] : runeLine(parts, carried)), short: false }); continue; }
    /* A food or drink the bag holds and no slot names goes unused, whatever else the bar buys (panel 2026-11-01: 78 Turnip Juice sat
       through a hunt under "Drink: from the store"; a slot names ONE item, Tyler 2026-10-21): said beside what the bar will do. */
    /* a few left over from a bar that has its own are no line: one Roast Rat was a row on each of four heroes (played 2026-12-30) */
    const some = could.filter((r) => !usable || r.qty > 4);
    const spare = usable && HEADS_UP_KINDS.has(kind) ? spareWords(kind, some, barNames(s), carriedOnly) : '';
    /* ...WITH ITS ONE PRESS (fast-forward round 3, pass G: 400 Cooked Shark packed and a hunt that bought 820 store food): `bar` the stack
       Put on the bar sets ahead of the store's slot (bar-assign.js assignToBar), whatever else the bar holds */
    const spareId = HEADS_UP_KINDS.has(kind) ? (spareOf(kind, some, barNames(s)) || {}).id || null : null;
    /* nothing usable: the stocks are listed, never chained with "then" (no fallback runs between empties) */
    const take = parts.filter((p) => p.own && p.own.stored > 0).map((p) => ({ item: p.own.id, qty: p.own.stored }));
    /* ...and the store buys the food while the bag holds raw food a Cook job takes (cook-next.js; critic audit 2026-12-11 P1-2): `cook` its job */
    const cook = kind === 'food' && !spare && !take.length && !parts.some((p) => p.own && p.own.n > 0) && parts.some((p) => p.store) ? cookNextOf(cs) : null;
    out.push({ id: kind, take, ...(spareId ? { bar: spareId } : {}), ...(cook ? { cook: cook.job } : {}), text: KIND_WORDS[kind] + ': ' + (words.length ? words.join(usable ? t('hunting.and_then') + ' ' : ', ') : t('hunting.nothing_this_bar_can_use')) + (usable ? '' : '. ' + bareWords(kind, parts, could, carriedOnly)) + (spare ? '. ' + spare : '')
      + (cook ? '. ' + t('prep.go_cook', { n: whole(cook.n), item: itemNameFor(cook.raw, cook.n) }) : ''), short: false });
  }
  /* A kind the bar has no slot for at all, with a stack waiting. */
  for (const kind of HEADS_UP_KINDS) {
    const spare = !kinds.has(kind) && (kinds.has('food') || kinds.has('drink')) ? spareOf(kind, could, barNames(s)) : null;
    if (spare) out.push({ id: kind, bar: spare.id, text: t('hunting.no_bar_slot', { kindwords: KIND_WORDS[kind], kind: spareWords(kind, could, barNames(s), carriedOnly) }), short: false });
  }
  if (!kinds.has('food') && !kinds.has('drink')) out.push({ id: 'none', text: t('prep.go_no_food_drink'), short: false });
  return { lines: out, paysStore };
}

/**
 * WHAT ONE HERO TAKES TO GROUND `hunt`, a kind each: { food, drink, ammo, rune }, null for a kind its bar has no slot for, else { own: { id, name, n, stored,
 * free } | null, store: { id, name, price, each } | null }: the first stock in use (`n` with the `stored` part a start draws from Storage; `all` the hero can use, all of Storage counted; `free` never
 * runs out) and what the store sells in its place. Null when the server sent no bar. Pure over the sections.
 */
export function supplyCells(cs, hunt) {
  const set = settingsOf(cs);
  if (!set) return null;
  const s = onGround(set, cs, hunt), carried = carriedOf(cs) || [], usable = usableOf(cs) || [], inBag = (id) => (carried.find((r) => r.id === id) || {}).qty || 0;
  const out = { food: null, drink: null, ammo: null, rune: null };
  const sold = (st, each) => (st ? { id: st.id, name: st.name, price: useAt(st), each } : null);
  for (const [i, sl] of s.slots.entries()) {
    const p = slotSupply(sl, s, usable), was = p && out[p.kind];
    if (!p || (was && was.own)) continue;
    const own = p.own && p.own.n > 0 ? { id: p.own.id, name: p.own.name || itemNameFor(p.own.id, p.own.n), n: p.own.n, all: p.kind === 'rune' ? p.own.n : (usable.find((r) => r.id === p.own.id) || { qty: p.own.n }).qty, stored: p.kind === 'rune' || huntBagOf(cs) ? 0 : Math.max(0, p.own.n - inBag(p.own.id)), free: false } : null;
    const store = sold(p.store, p.kind === 'rune' ? A_CAST : 'each');
    out[p.kind] = { own, store: store || (was && was.store) || null, at: own || !was ? i : was.at };   // `at`: the slot it stands in, for the press that changes it
  }
  if (s.role && shootsItem(s.role, { slot: 'ammo', reqSkill: 'ranged' })) {
    const { steps } = shotPlan(s, (equipmentOf(cs) || {}).ammo || null, usable, skillsOf(cs)), own = steps.find((x) => x.n > 0), from = steps.find((x) => x.store);
    out.ammo = { own: own ? { id: own.id, name: itemNameFor(own.id, own.n), n: own.n, all: own.n, stored: 0, free: !!own.free } : null,
      store: from ? sold({ ...from.store, to: dearest(s, from.store.id) }, t('prep.per_shots', { n: sheafOfStore(from.store) })) : null };
  }
  return out;
}

/** THE PURSE BUYS NOTHING IN A HUNT: empty, or at the Gold Reserve the store never spends. The line that says so, or ''. Pure. */
export function reserveWords(cs) {
  const gp = goldOf(cs), keep = goldFloorOf(cs);
  return gp === null || keep === null || gp > keep ? '' : keep > 0 ? t('hunts.reserve_ends', { keep: gold(keep) }) : t('prep.go_no_gold');
}

/** ...and one of the `heroes` a press sends has already run out of what its bar buys: the hunt ends the moment it is needed (played 2026-12-23: with no food
    and 3 gp a party of four was home 14 seconds after Start Hunt, and Hunt Again did the same). What the press asks with (go-ask.js withDry), or ''. Pure. */
export function emptyWords(heroes, hunt) {
  const dry = heroes.find((h) => reserveWords(h) && Object.values(supplyCells(h, hunt) || {}).some((c) => c && !c.own && c.store));
  if (!dry) return '';
  const gp = goldOf(dry) || 0;   // today's Hunts names both amounts, as its Before You Go line does
  return gp > 0 && !(typeof document !== 'undefined' && uiIron(document)) ? t('prep.go_gold_under', { gold: gold(gp), keep: gold(goldFloorOf(dry) || 0) }) : reserveWords(dry);
}

/** ...or of Stamina: each of `heroes` whose Stamina reads 0m, "Maela ran out of stamina.", or '' (review 2026-12-23: one such hero had the party home
    10 seconds after an unasked Hunt Again). Pure. */
export const tiredWords = (heroes) => heroes.filter((h) => { const st = staminaOf(h); return !!st && st.shownMs < 60000; })
  .map((h) => t('away.lead_stamina_one', { name: nameOf(h) || t('away.your_hero') })).join(' ');

/** ...or of ammunition: each of `heroes` whose weapon has nothing to shoot, "Falk cannot attack without ammunition.", or '' (review 2026-12-31: said only once the hunt had begun). Pure. */
export const shotlessWords = (heroes) => heroes.filter((h) => noShotWords(h)).map((h) => t('shell.no_ammo', { name: nameOf(h) || t('away.your_hero') })).join(' ');

/** All three, for heroes going to one ground: what would end their hunt at once or leave one of them idle in it, or ''. Pure. */
export const dryWords = (heroes, hunt) => [tiredWords(heroes), shotlessWords(heroes), emptyWords(heroes, hunt)].filter(Boolean).join(' ');

/**
 * "Before you go": [{ id, text, short }] for the setup in use, or null when the server sent no bar.
 * `o.other` names another setup chosen under Go as: its bar is not in the envelope, so one line says
 * its supplies follow its own bar. `short` marks a line that will stop the hunt or leaves it bare. `o.hunt` names the
 * ground picked, for the line about held tasks. `o.carriedOnly`: supplyWords'.
 */
export function beforeLines(cs, o) {
  const s = settingsOf(cs);
  if (!s) return null;
  const out = [];
  let paysStore = false;
  if (o && o.other) out.push({ id: 'other', text: t('prep.go_other_setup', { setup: o.other }), short: false });
  else {
    const worn = equipmentOf(cs);
    if (worn && !worn.weapon) out.push({ id: 'weapon', text: t('prep.go_no_weapon'), short: true });
    const bar = barLine(cs, s);
    if (bar) out.push(bar);
    const said = supplyWords(onGround(s, cs, o && o.hunt), cs, carriedOf(cs) || [], !!(o && o.carriedOnly));
    out.push(...said.lines);
    paysStore = said.paysStore;
    const v = heroVitalsOf(cs);
    const weak = weakFoodLine(s, o && o.hunt, v.level, v.hpMax);
    if (weak) out.push(weak);
  }
  const tally = tallyElsewhere(cs, o && o.hunt);
  if (tally) out.push(tally);
  const st = staminaOf(cs);
  if (st && st.msLeft <= 0) out.push({ id: 'stamina', text: t('prep.go_no_stamina'), short: true });
  else if (st) {
    const left = hoursWords(st.shownMs);
    out.push({ id: 'stamina', text: st.shownMs < STAMINA_SAY_MS ? t('prep.go_stamina_low', { left }) : t('prep.go_stamina', { left }), short: false });
  }
  /* THE BAG'S ROOM (lane/bag-full-party; QA pass 18 P1-1 and the 160-hour playtest: prep named food, ammo, stamina and gold, never the bag, and
     a full bag ends that hero's hunt): this hero's spaces, and each own hero the press sends (`o.going`, go-ask.js goingOwn) whose bag stands at
     the near-full line (hunt-sessions.js BAG_NEAR_FULL_PM), short from there; Enter asks once about the same bags (go-ask.js) */
  for (const h of o && Array.isArray(o.going) && o.going.length ? o.going : [cs]) {
    const room = lootRoomOf(h);
    if (!room || (h !== cs && !room.near)) continue;
    const vars = { name: nameOf(h) || '', used: whole(room.used), cap: whole(room.cap) };
    out.push({ id: h === cs ? 'bag' : 'bag:' + h.slot, text: h === cs ? t('prep.ready_bag', vars) : t('prep.go_bag_of', vars), short: room.near });
  }
  const gp = goldOf(cs);
  /* a purse already under the reserve buys nothing in the hunt (QA pass 8: Enter went ahead without a word) */
  const keep = goldFloorOf(cs);
  const under = paysStore && gp !== null && gp > 0 && keep !== null && gp < keep;
  if (paysStore && gp !== null) {
    out.push(under ? { id: 'gold', text: t('prep.go_gold_under', { gold: gold(gp), keep: gold(keep) }), short: true }
      : gp > 0 ? { id: 'gold', text: t('prep.go_gold', { gold: gold(gp) }), short: false }
      : { id: 'gold', text: t('prep.go_no_gold'), short: true });
  }
  const bless = blessingWords(blessingsOf(cs));
  if (bless) out.push({ id: 'blessings', text: bless, short: false });
  return out;
}

/** THE BAR IS ANOTHER WEAPON TYPE'S: the hunt would lock every ability on it, so the hero only strikes. { id, text, short, moves } or null; `moves`: the line's press
    adds the worn weapon's own abilities (bar-assign.js addWeaponMoves). Nothing with no weapon on: that is the line. Hunt prep's checklist says the same (readiness.js). */
export function barLine(cs, s) {
  return (equipmentOf(cs) || {}).weapon && barForAnother(s) ? { id: 'bar', text: t('prep.ready_bar_weapon'), short: true, moves: true } : halfLocked(cs, s);
}

/* ...OR HALF OF IT IS (play review 2026-12-28: a hatchet hero took up a scythe, and its two hatchet attacks stood locked with none of the scythe's own beside
   them): at least as many attacks locked as fire, a basic ability of the worn weapon not on the bar, and a slot to put it in. */
function halfLocked(cs, s) {
  const { off, on } = (equipmentOf(cs) || {}).weapon ? lockedOf(s) : { off: 0, on: 0 };
  if (!off || off < on) return null;
  const held = new Set(s.slots.filter((sl) => sl && !sl.empty && sl.action.type === 'ability').map((sl) => sl.action.id)), used = s.slots.filter((sl) => sl && !sl.empty).length;
  const owed = basicMoves(s.discipline, skillsOf(cs)).filter((id) => !held.has(id) && !rivalsOf(id).some((o) => held.has(o)));
  return owed.length && used + owed.length <= BAR_SLOTS.rows * BAR_SLOTS.cols ? { id: 'bar', text: t('prep.ready_bar_locked', { count: off }), short: true, moves: true } : null;
}

/* STORE FOOD TOO WEAK (weak-food.js, the one rule: the slot, the server's heal and HP, the food to use instead): a slot names one item until the
   player changes it, so a bar edited at Level 10 buys Salted Shrimp for good. The page drops "Safe at your level" over it (hunts.js). A heads-up,
   never a stop. { id, text, short, weak } or null (`weak`: its names and numbers, for the new Preparation tab's own words). Hunt prep's checklist says the same line (readiness.js, post-140 audit C5). */
export const FOOD_WEAK_ID = 'food_weak';
export function weakFoodLine(s, hunt, level, hpMax) {
  const floor = groundFloor(hunt, level);
  const weak = weakFoodOf(s, floor), words = weakFoodWords('prep', weak, hpMax);
  return words ? { id: FOOD_WEAK_ID, text: words, short: true, weak: weakVars(weak, hpMax) } : null;
}

/* WHAT A DEATH WOULD COST, said before the risk is taken: the Blessings on, or the next one and its price. A heads-up, never a stop. All the server's. */
export function blessingWords(b) {
  if (!b || !b.tiers.length) return '';
  const on = b.tiers.filter((r) => r.held).length, next = b.tiers.find((r) => !r.held);
  const vars = { on, of: b.tiers.length, pct: Math.round(b.permille / 10), price: next ? gold(next.price) : '', level: b.freeUntil };
  if (!next) return t('prep.blessings_all', vars);
  /* While the next one is free, the summary's Bless step is the one place that says it, with its press (first-30 play 2026-11-12:
     a new hero was told three times); a priced Blessing is a real choice, so Before you go names its price. */
  if (next.price === 0 && Number.isInteger(b.freeUntil)) return '';
  const how = next.price > 0 ? '_cost' : '';
  return t('prep.blessings_' + (on ? 'some' : 'none') + how, vars);
}

/** "Bring your heroes": this account's other open characters in town (no open hunt in the server's `hunt` section;
    QA pass 2: "Staying in town" named a hero that was hunting) in no party, or in a party of the account's own heroes that is not
    hunting (the pair left behind when a friend joined, 1238-party-join-with.sql: Bring takes it across), [{ slot, name }]. */
export function freeHeroes(cs, all) {
  const inTown = (o) => { const h = huntOf(o); return !h || h.ended; };
  return (all || []).filter((o) => o && o !== cs && o.status !== 'closed' && Number.isInteger(o.slot) && bringable(o, cs) && inTown(o))
    .map((o) => Object.assign({ slot: o.slot, name: heroNameOf(o) }, openJobOf(o) ? { job: true } : {}));   // job: at Work, so it can't go now
}
/* A hero's name as the strip shows it, or its slot's when the server has not said one. */
const heroNameOf = (o) => nameOf(o) || t('hunting.character', { slot: o.slot + 1 });

/**
 * Why "Bring your heroes" may be empty while heroes play: this account's other open characters seated in a party `cs` is not in,
 * one entry a party, [{ names, leader }] (leader: the server's name for that party's leader, or null). [] when none. A hero in
 * `cs`'s own party is with it already, so not here. Pure (audit 2026-11-15 F23: "Play one from Characters" to a player whose three
 * other heroes were all playing, in Corwen's party).
 */
export function partiedHeroes(cs, all) {
  const mine = (partyMembershipOf(cs) || {}).id || null;
  const by = new Map();
  for (const o of all || []) {
    if (!o || o === cs || o.status === 'closed' || !Number.isInteger(o.slot)) continue;
    const p = partyMembershipOf(o);
    if (!p || p.id === mine || bringable(o, cs)) continue;
    if (!by.has(p.id)) by.set(p.id, { names: [], leader: p.leaderName || null });
    by.get(p.id).names.push(heroNameOf(o));
  }
  return [...by.values()];
}

/** How many of this account's other characters are open beside `cs` (any party or none). Pure. */
export function openOthers(cs, all) {
  return (all || []).filter((o) => o && o !== cs && o.status !== 'closed' && Number.isInteger(o.slot)).length;
}
