// ════════════════════════════════════════════════════════════════════════
// src/core/upgrade-pick.js — "WEAR UPGRADES": WHICH PIECES ARE STRICTLY BETTER, FOR THE CLIENT AND THE SERVER ALIKE.
//
// Designer D-2 (review/05-designer-rulings.md section 2.1 rule 3): "The pick moves to src/core so the server makes it." This is the pick the
// Inventory's Equip upgrades always made (src/shell/upgrade-plan.js), moved whole and unchanged: the shell words it (gains, ties), and the
// company's Start wears it on the server (supabase/functions/hr-accrue/company-wear.js, the "Wear upgrades" plan line), so a hero whose hunt
// ended with the browser closed is dressed by the server's own pick, never the browser's.
// PURE, dual-runtime (Node and Deno), no words and no DOM. WHAT "BETTER" MEANS and WHAT IT NEVER DOES: src/shell/upgrade-plan.js's header,
// the rules this file holds.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { EQUIP_SLOT_META, expandItemSlot } from '../data/gathering.js';
import { ARMOUR_WEIGHT, ARMOUR_SLOTS } from '../data/core-model.js';
import { JEWEL_PERKS } from '../data/jewelry.js';
import { LEVEL_REQ } from '../data/gear-tiers.js';
import { loadoutOf } from './member.js';
import { jewelPerksOf, playerCombatRolls } from './combat.js';
import { baneIndex, baneMultFor, classOfMonster, MONSTER_CLASSES } from './bane.js';
import { heldMorePct } from './hunt/amount.js';
import { MONSTERS } from '../data/monsters.js';
import { OPEN_HUNTS } from '../data/hunts.js';
import { castsOf, spellRow, mends, SPELL_SWITCH } from '../data/monster-spells.js';
import { ELEMENTS, PHYSICAL } from '../data/elements.js';
import { armourWeights, maxHpFor, maxManaFor } from './vitals.js';
import { armourValues } from './mitigation.js';
import { roleWeaponOf, wornRoleKey, WEIGHT_FOR_ROLE, suitedWeight, roleForWeapon, shootsItem, shotArmOf } from '../data/hunt-roles.js';
import { GEAR_STEPS, POWER, TRAITS, fixedTraitsOf } from '../data/danger.js';
import { itemLevelOf } from './hunt/danger.js';
import { AMMO_ORDER, ammoRungOf } from '../data/ammo-order.js';
import { startShots } from './hunt/start-shots.js';
import { plusLevelsOf } from './gear-level.js';

/* ── A WORN TRAIT PIECE IS WEIGHED IN THE ENGINE'S OWN STEPS (lane/piece-gear-fixes, 2026-11-27; gear-steps.js, 12-targets 8) ──
   The numbers below see only a piece's base (a plain piece a tier up stripped a Rare's Traits: 1072-piece-verbs.sql). A slot wearing a
   piece (the server's `pieces`) takes a plain one only when its GEAR PART beats the piece's gear part AND Traits, in thousandths of a step:
   plain = item Level x the slot's weight (GEAR_STEPS.slotPm, twoHand's for a two-handed weapon: danger.js gearPartPm), as often as a hunt counts
   gear (POWER.groundGearPm: twice since 2026-12-25, where a Trait counts once); piece = its base's
   + 1000 x each Trait's steps by rank (a trade: tradeSteps), added up: its budget, half of what it lands while it holds (traitPower), since one
   holds for a third to a half of a hunt. It must still beat the base on the numbers below. A Signature or an unknown Trait is the player's call.
   An item that always carries a Trait (a Tower weapon: fixedTraitsOf) is priced so, worn or in the bag, as hr_worn_traits_of (1071) plays
   it: a piece's Traits plus hr_piece_fixed's of every worn item. */
const slotWeightPm = (slot, it) => (slot === 'weapon' && it && it.twoHanded === true
  ? GEAR_STEPS.twoHand.reduce((a, s) => a + (GEAR_STEPS.slotPm[s] || 0), 0) : GEAR_STEPS.slotPm[slot] || 0);
/** An item's gear part in equip slot `slot`, worn plain or as a piece of `rarity` (src/core/gear-level.js), thousandths of a step (0 for a row the catalogue does not hold). */
export function plainStepsPm(slot, id, rarity = null) {
  const it = ITEMS[id];
  return it ? ((itemLevelOf(it) + plusLevelsOf(id, it, rarity)) * slotWeightPm(slot, it) * POWER.groundGearPm) / 1000 : 0;
}
/** Does Trait `id` do anything for a hero of `role` who wears it? A TRAIT COUNTS ONLY FOR A HERO WHO CAN USE IT (Tyler 2026-12-25: a tank stood in Rare robe
    legs whose Trait raises healing, and the four steps of that Trait kept Fitted Iron Platelegs, two of which were in the bag, off every upgrade list). A
    party Trait works for the party whoever wears it. True with no role. The one reader: Item Details asks it too (src/shell/item-verdicts.js). */
export function traitHelps(id, role) {
  const row = Object.prototype.hasOwnProperty.call(TRAITS, id) ? TRAITS[id] : null;
  if (!row || !role) return !!row;
  if (row.users) return row.users.includes(role);
  if (row.scope === 'party' || row.raises === 'defense') return true;
  if (row.raises === 'heal') return role === 'healer';
  return row.move === 'spell' ? role === 'mage' : row.move === 'ranged' ? role === 'ranger' || role === 'skirmisher' : role !== 'healer';
}
/* Traits' steps for `role`, x 1000; null for one the steps do not price */
function traitsPm(list, role) {
  let steps = 0;
  for (const x of list) {
    const row = x && Object.prototype.hasOwnProperty.call(TRAITS, x.id) ? TRAITS[x.id] : null;
    if (!row || !Number.isInteger(x.rank) || x.rank < 1 || x.rank > GEAR_STEPS.traitSteps.length) return null;
    if (!traitHelps(x.id, role)) continue;
    steps += (row.trade === true ? GEAR_STEPS.tradeSteps : GEAR_STEPS.traitSteps)[x.rank - 1];
  }
  return steps * 1000;
}
/* ONE TRAIT OF A KEY COUNTS (src/core/hunt/trait-rules.js, the key rule): a free Rare's Trait whose key another slot already wears at its rank or higher would do nothing, so it
   weighs nothing here (two Rare rings of one Trait took both fingers, and the second's Trait never counted) */
const keyOf = (id) => TRAITS[id].key + (TRAITS[id].scope === 'party' ? ' party' : '');
function counted(p, slot, worn, o) {
  const held = new Map(), add = (list) => { for (const x of list) if (x && Object.prototype.hasOwnProperty.call(TRAITS, x.id)) held.set(keyOf(x.id), Math.max(held.get(keyOf(x.id)) || 0, x.rank)); };
  for (const s of Object.keys(worn)) if (s !== slot) { add((pieceIn(o, s, worn[s]) || { traits: [] }).traits); add(fixedTraitsOf(worn[s])); }
  const traits = p.traits.filter((x) => !x || !Object.prototype.hasOwnProperty.call(TRAITS, x.id) || !(held.get(keyOf(x.id)) >= x.rank));
  return traits.length === p.traits.length ? p : { ...p, traits };
}
const carries = (id, role) => fixedTraitsOf(id).some((x) => traitHelps(x.id, role));
/* a plain item's (or a bare slot's, 0) worth with the Traits it always carries */
const itemStepsPm = (slot, id, role) => { const t = traitsPm(fixedTraitsOf(id), role); return t === null ? null : plainStepsPm(slot, id) + t; };
/** A worn piece's worth in equip slot `slot` to a hero of `role` (none: every Trait counted), thousandths of a step (the header), or null where the steps do not price it. */
export function pieceStepsPm(slot, piece, role = null) {
  if (!piece || piece.rarity === 'signature' || piece.signature || !ITEMS[piece.base]) return null;
  const t = traitsPm([...(Array.isArray(piece.traits) ? piece.traits : []), ...fixedTraitsOf(piece.base)], role);
  return t === null ? null : plainStepsPm(slot, piece.base, piece.rarity) + t;
}
const PIECE_RARITIES = new Set(['rare', 'very_rare', 'hearthforged', 'signature']);
/* the pieces input, kept to what the pick reads: { equip slot: { base, rarity, traits, signature } } */
function piecesInput(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, p] of Object.entries(raw)) {
    if (!/^[a-z0-9_]{1,32}$/.test(k) || !p || typeof p !== 'object' || typeof p.base !== 'string' || !PIECE_RARITIES.has(p.rarity)) continue;
    out[k] = { base: p.base, rarity: p.rarity, traits: Array.isArray(p.traits) ? p.traits : [], signature: typeof p.signature === 'string' ? p.signature : null };
  }
  return out;
}
/* the piece worn in `slot` now: one the input names whose base the slot still holds (the server's own join, hr_worn_traits_of) */
const pieceIn = (o, slot, cur) => (o.pieces && o.pieces[slot] && cur && o.pieces[slot].base === cur ? o.pieces[slot] : null);
/* THE ACCOUNT'S FREE RARES THIS HERO MAY PUT ON: [{ id, base, rarity, traits }] the caller chose (the shell: the ones whose Trait's seat is this hero's). A Rare or a
   Very Rare only (a Signature is the player's call). Each weighs as its base's numbers and its steps, as a worn piece does
   (pieceStepsPm): a plain piece of more steps still beats it. */
const FREE_RARITIES = new Set(['rare', 'very_rare', 'hearthforged']);
function freeInput(raw) {
  const out = [];
  for (const p of Array.isArray(raw) ? raw : []) {
    if (!p || typeof p.id !== 'string' || typeof p.base !== 'string' || !ITEMS[p.base] || !FREE_RARITIES.has(p.rarity) || p.signature) continue;
    out.push({ id: p.id, base: p.base, rarity: p.rarity, traits: Array.isArray(p.traits) ? p.traits : [], signature: null });
  }
  return out;
}

/** A skill or Level requirement against the server's numbers: the hero's Level for gear (`LEVEL_REQ`, Tyler 2026-10-24), else the skill's
    level; null when the server has not sent it (item-lore.js and Next buy read it too). */
export function reqHave(req, skills, level) {
  if (req === LEVEL_REQ) return Number.isInteger(level) ? level : null;
  const s = skills && typeof req === 'string' ? skills[req] : null;
  return s && Number.isInteger(s.level) ? s.level : null;
}

/* The worn armor's weight: the most-worn among helmet, body, legs and boots, the heavier on a tie; null for none (hunt-ground-facts.js says it). */
const WORN_WEIGHT_SLOTS = Object.freeze(['helmet', 'body', 'pants', 'boots']);
const WEIGHTS = Object.freeze(['heavy', 'medium', 'light']);
/** The armour weight an equipment map (slot -> item id) wears most among helmet, body, legs and boots; the heavier on a tie; null for none. */
export function wornWeightOf(eq) {
  const n = { heavy: 0, medium: 0, light: 0 };
  for (const slot of WORN_WEIGHT_SLOTS) {
    const it = eq && ITEMS[eq[slot]];
    const w = it && ARMOUR_WEIGHT[it.armourClass];
    if (w) n[w]++;
  }
  const best = WEIGHTS.reduce((a, w) => (n[w] > n[a] ? w : a), 'heavy');
  return n[best] ? best : null;
}

/* The off-hand and the quiver: the player's own choice, never this one. */
const STYLE_SLOTS = new Set(['shield', 'ammo']);
/* Every other equip slot, in the catalogue's order (a new slot row joins with no code). */
const UPGRADE_SLOTS = Object.freeze(Object.keys(EQUIP_SLOT_META).filter((s) => !STYLE_SLOTS.has(s)));
/* The one style slot a press may touch, and only like for like (sameOffhand below). */
const OFFHAND = 'shield';
export const EPS = 1e-9;
/* The armor weights a player picks (Tamsin's tally: tally-sections.js), the same words ARMOUR_WEIGHT maps to. */
const PREFER = new Set(['heavy', 'medium', 'light']);
const num = (v) => (Number.isFinite(v) ? v : 0);
export const weightOf = (it) => (it && ARMOUR_WEIGHT[it.armourClass]) || 'none';
/* A piece whose worth the numbers do not hold (an away effect, an effect kind other than a bane) is the player's call. A bane is priced: banesOf. */
const unpriced = (it) => !!(it && (it.awayEffect || (Array.isArray(it.effects) && it.effects.some((e) => e !== 'bane'))));
/* The damage multiplier the worn set has against each monster kind, as the engine clamps it (bane.js baneMultFor), 1 = none. */
const banesOf = (worn) => { const ix = baneIndex(worn, ITEMS); return Object.fromEntries(MONSTER_CLASSES.map((c) => [c, baneMultFor(c, ix)])); };

/** The server's own number against the row's requirement (the hero's Level for gear, Tyler 2026-10-24; item-lore.js
    reqHave, the one reader); a number the server has not sent reads as "cannot", the safe side. Next buy reads it too. */
export function meets(it, skills, level) {
  if (!it.reqSkill || !(it.reqLv > 1)) return true;
  const have = reqHave(it.reqSkill, skills, level);
  return have !== null && have >= it.reqLv;
}

/** What a bane of multiplier `mult` lands on an open ground, a whole percent: its steps held to their cap (hunt/amount.js), 7 for a +10% and a +40% alike.
    Every line that prices a bane says this one (systems audit 2026-12-22, item 1). */
export const banePctOf = (mult) => heldMorePct(Math.round((mult - 1) * 1000));
/* THE GROUNDS A LEVEL HUNTS: the open grounds whose Level band holds it, the one place a bane (preyAt) and a resistance (threatsAt) are weighed. */
const groundsAt = (level) => OPEN_HUNTS.filter((h) => Array.isArray(h.band) && !(level < h.band[0] || level > h.band[1]));
/* WHERE A BANE CAN MATTER: the monsters of each kind on those grounds ({ kind: [monster id] }), one answer a Level. */
const PREY = new Map();
function preyAt(level) {
  if (PREY.has(level)) return PREY.get(level);
  const out = {};
  for (const h of groundsAt(level)) {
    for (const s of h.spawns || []) { const c = classOfMonster(MONSTERS[s.monster]); if (c && !(out[c] || (out[c] = [])).includes(s.monster)) out[c].push(s.monster); }
  }
  PREY.set(level, out);
  return out;
}
/* WHERE A RESISTANCE CAN MATTER: the kinds of damage the monsters on those same grounds deal (a Set of resist keys): `physical` for a monster
   that swings (a monster's swing carries no element, damage.js swing), and each spell's own element, `physical` for one with none (a mend
   strikes nobody). The spells are the ones the engine plays now (castsOf: the switch), so the answer is cached a Level and a switch. */
const THREATS = new Map();
export function threatsAt(level) {
  const key = level + (SPELL_SWITCH.live === true ? ':on' : ':off');
  if (THREATS.has(key)) return THREATS.get(key);
  const out = new Set();
  for (const h of groundsAt(level)) {
    for (const s of h.spawns || []) {
      const m = MONSTERS[s.monster];
      if (!m) continue;
      if (m.atk > 0) out.add(PHYSICAL);
      for (const id of castsOf(m)) { const r = spellRow(id); if (r && !mends(r)) out.add(r.element || PHYSICAL); }
    }
  }
  THREATS.set(key, out);
  return out;
}
/* The server's skills as the engine reads them ({ skill: xp }: item-sections.js skillsOf keeps only rows with their xp). No curve is read here
   (session-core LVL-0): a skill the server has not sent reads as 0 xp, the weakest blow, so it never makes a bane look stronger than it is. */
const xpOf = (skills) => Object.fromEntries(Object.entries(skills || {}).map(([k, r]) => [k, r && Number.isFinite(r.xp) ? r.xp : 0]));

/* The numbers a worn set fights with, for the style its weapon sets; `set` false leaves the set bonus out. `prey`: the blow it lands
   (accuracy x largest hit, the engine's) on each monster a bane could matter against (preyAt), by kind. */
function numbersOf(worn, level, set = true, skills = null) {
  const { eq, setBonus, profile } = loadoutOf(worn, ITEMS);
  const at = preyAt(level), xp = xpOf(skills), prey = {};
  for (const c of Object.keys(at)) {
    /* the bane goes on the blow here: the largest hit is a whole number, so +7% rounded away */
    const more = 1 + banePctOf(baneMultFor(c, eq.bane)) / 100;
    prey[c] = at[c].map((id) => { const r = playerCombatRolls(MONSTERS[id], { equipment: worn, items: ITEMS, eq: { ...eq, bane: null }, profile, setBonus: null, skills: xp }); return r.accuracy * r.maxHit * more; });
  }
  let acc = 0, dmg = 0;
  for (const id of Object.values(worn)) {
    const it = ITEMS[id];
    if (!it) continue;
    acc += num(it[profile.accuracyBonusField]);
    dmg += num(it[profile.strengthBonusField]);
  }
  const w = armourWeights(worn, ITEMS);
  return { acc, dmg, def: num(eq.defB), steady: num(eq.steadyPm), might: num(/** @type {{ mightPm?: number }} */ (eq).mightPm), crit: num(eq.critB) + (set && setBonus ? num(setBonus.critB) : 0),
    /* each weight's armor value (shown as Heavy, Medium or Light armor; the rest of def is the to-hit Defense, combat.js guardB) */
    armor: armourValues(worn, ITEMS),
    hp: maxHpFor(level, w.heavy), mana: maxManaFor(level, w.light), style: profile.accuracySkill, perks: jewelPerksOf(worn, ITEMS) || {}, banes: banesOf(worn), prey,
    /* the worn set's resistance as the engine resolves and caps it (absent: none), and what deals damage in range (threatsAt) */
    resist: /** @type {{ resistPm?: Record<string, number> }} */ (eq).resistPm || {}, threats: threatsAt(level) };
}

/* The critical chance a worn set's armour-set bonus adds (combat.js, through loadoutOf), 0 with none. */
const setCritOf = (worn) => { const { setBonus } = loadoutOf(worn, ITEMS); return setBonus ? num(setBonus.critB) : 0; };
/* A worn armour piece, and in the bag one of its weight from a higher material tier. */
const tierStep = (it, cur) => !!cur && it.type === 'armor' && cur.type === 'armor' && num(it.tier) > num(cur.tier);

/** A worn armor piece (a catalogue row) of a weight other than `chosen`, the one the hero picked at Tamsin's (null: none picked, so nothing is off it).
    Jewelry, capes, weapons and shields carry no weight and are never off it. Next buy's line on where to find that weight reads it (next-buy.js findPiece). */
export function offWeight(cur, chosen) {
  return !!cur && PREFER.has(chosen) && ARMOUR_SLOTS.includes(cur.slot) && PREFER.has(weightOf(cur)) && weightOf(cur) !== chosen;
}
/* Never a lower tier: the material tier where both pieces have one, else (a unique with none) the Level each is worn from. */
const notLower = (it, cur) => (Number.isFinite(it.tier) && Number.isFinite(cur.tier) ? it.tier >= cur.tier : num(it.reqLv) >= num(cur.reqLv));
/**
 * THE WEIGHT RULE (the header; designer ruling 2b of 2026-11-18), the ONE reader Equip upgrades (bestFor), Next buy (next-buy.js, through
 * upgradePlan) and its line on where to find that weight (findPiece) share: may `it` take the slot `cur` holds (catalogue rows; `cur` null:
 * bare) for a hero who chose `chosen` at Tamsin's? Bare: any weight. Worn off the chosen weight: only that weight, the same tier or higher.
 * Worn otherwise (of the chosen weight, no weight chosen, or a piece with none): only the worn piece's own weight. Pure.
 */
export function weightFits(cur, it, chosen) {
  if (!cur) return true;
  if (offWeight(cur, chosen)) return weightOf(it) === chosen && notLower(it, cur);
  return weightOf(it) === weightOf(cur);
}

export const DIMS = Object.freeze(['acc', 'dmg', 'might', 'def', 'steady', 'crit', 'hp', 'mana']);
/* The perks either side plays, in the catalogue's order, and one side's size of one (permille, 0 when it plays none). */
export const perksIn = (a, b) => Object.keys(JEWEL_PERKS).filter((p) => p in a.perks || p in b.perks);
export const perkOf = (n, p) => num(n.perks[p]);
/* A BANE IS WEIGHED WHERE IT PLAYS (the header): for a kind the two sets' banes differ on, the blow each lands on that kind's monsters in the hero's
   range: -1 `a` lands less on one, 1 it lands more on one and less on none, 0 neither (or no such monster: the bane is no reason either way). */
function baneSide(a, b, c) {
  if (Math.abs(a.banes[c] - b.banes[c]) < EPS || !a.prey[c] || !b.prey[c]) return 0;
  let more = false;
  for (let i = 0; i < a.prey[c].length; i++) { if (a.prey[c][i] < b.prey[c][i] - EPS) return -1; if (a.prey[c][i] > b.prey[c][i] + EPS) more = true; }
  return more ? 1 : 0;
}
/* A RESISTANCE IS WEIGHED WHERE IT PLAYS (the header): the keys either side resists that something in range deals, in the engine's key order
   (the order resistProfile writes), and one side's permille of one (0 when it resists none). */
const RESIST_ORDER = Object.freeze([...ELEMENTS, PHYSICAL]);
export const resistsIn = (a, b) => RESIST_ORDER.filter((k) => (k in a.resist || k in b.resist) && a.threats.has(k));
export const resistOf = (n, k) => num(n.resist[k]);
/* `traits` false judges the plain numbers only (the trades below): a worn bane or resistance that plays in range is still never traded away by this. */
function dominates(a, b, traits = true) {
  let more = false;
  for (const k of DIMS) { if (a[k] < b[k] - EPS) return false; if (a[k] > b[k] + EPS) more = true; }
  for (const p of perksIn(a, b)) { if (perkOf(a, p) < perkOf(b, p)) return false; if (perkOf(a, p) > perkOf(b, p)) more = true; }
  if (traits) for (const c of MONSTER_CLASSES) { const side = baneSide(a, b, c); if (side < 0) return false; if (side > 0) more = true; }
  if (traits) for (const k of resistsIn(a, b)) { if (resistOf(a, k) < resistOf(b, k)) return false; if (resistOf(a, k) > resistOf(b, k)) more = true; }
  return more;
}
/* The monster kinds a swap would lose a bane against WHERE THAT BANE WINS, each with the worn piece's own clamped number (the set's best for that kind is the worn piece's, since the swap drops it). */
const banesLost = (now, after) => MONSTER_CLASSES.filter((c) => after.banes[c] < now.banes[c] - EPS && baneSide(after, now, c) < 0).map((c) => ({ cls: c, pct: banePctOf(now.banes[c]) }));
/* The resistances a swap would lower WHERE THEY PLAY, each by how much (whole percent points of the engine's capped profile). */
const resistsLost = (now, after) => resistsIn(now, after).filter((k) => resistOf(after, k) < resistOf(now, k)).map((k) => ({ resist: k, pct: (resistOf(now, k) - resistOf(after, k)) / 10 }));
const same = (a, b) => DIMS.every((k) => Math.abs(a[k] - b[k]) < EPS) && perksIn(a, b).every((p) => perkOf(a, p) === perkOf(b, p))
  && MONSTER_CLASSES.every((c) => baneSide(a, b, c) === 0) && resistsIn(a, b).every((k) => resistOf(a, k) === resistOf(b, k));
/* Two pieces that differ only in plain numbers: no Trait on either, the same perks, banes and resistances where they play. */
const plainTie = (x, y) => !x.carries && !y.carries && perksIn(x.after, y.after).every((p) => perkOf(x.after, p) === perkOf(y.after, p))
  && MONSTER_CLASSES.every((c) => baneSide(x.after, y.after, c) === 0) && resistsIn(x.after, y.after).every((k) => resistOf(x.after, k) === resistOf(y.after, k));
/* A weapon that plays what the worn one plays: its family (hunt-roles.js roleWeaponOf: sword, hammer, axe, wand, staff, ranged), a bow and a crossbow two of them), and the
   worn set's role unmoved. A family's weapons all fill the same hands (tests/style-gear.mjs SG-10). Empty hands have no family, so they stay the player's choice of style. */
const sameHands = (id, cur, worn) => roleWeaponOf(ITEMS[id]) === roleWeaponOf(ITEMS[cur])
  && wornRoleKey(Object.assign({}, worn, { weapon: id }), ITEMS) === wornRoleKey(worn, ITEMS);
/* An off-hand that plays what the worn one plays: its kind (a shield, a spellbook), its discipline, and the worn set's role unmoved. An empty off-hand stays the player's choice. */
const sameOffhand = (id, cur, worn) => !!cur && !!ITEMS[cur] && !!ITEMS[id].offhand && ITEMS[id].offhand === ITEMS[cur].offhand && (ITEMS[id].discipline || null) === (ITEMS[cur].discipline || null)
  && wornRoleKey(Object.assign({}, worn, { [OFFHAND]: id }), ITEMS) === wornRoleKey(worn, ITEMS);

/* A WORN BANE OR RESISTANCE AGAINST A PLAIN STRONGER PIECE IS THE PLAYER'S CALL, SAID (designer 2026-11-11 small call 2: Iron Sword +7/+6 everywhere
   against a worn Bramble Blade +6/+5 and +40% on plant monsters; where the hero hunts next decides it). Nothing goes on, and the slot is named as a
   choice: the plain pieces that beat the worn one on every number and lose only a bane (the hands: a bane is a weapon's, bane.js) or a resistance
   (any slot, lane/a-next-steps) WHERE IT PLAYS, with what the worn piece keeps (its own clamped numbers). A swap by hand sticks: the worn piece does
   not dominate the plain one, so the next press leaves it. `gain`: a resistance trade's words name what the plain piece adds. */
function tradeOf(slot, cur, now, fits, worn, o, set) {
  if (!cur) return null;
  const plain = [];
  for (const id of fits) {
    const after = numbersOf(Object.assign({}, worn, { [slot]: id }), o.level, set, o.skills);
    const lost = [...(slot === 'weapon' ? banesLost(now, after) : []), ...resistsLost(now, after)];
    if (lost.length && dominates(after, now, false)) plain.push({ id, after, lost });
  }
  const front = plain.filter((c) => !plain.some((x) => x !== c && dominates(x.after, c.after, false))).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!front.length) return null;
  /* a resistance trade's words name what the plain piece adds: the shell words it from these two (upgrade-plan.js gainsOf) */
  const gain = front[0].lost.some((l) => 'resist' in l) ? { gainFrom: now, gainTo: front[0].after } : null;
  return { choice: front.map((c) => c.id), keeps: cur, lost: front[0].lost, ...(gain || {}) };
}

/* THE +SKILL A ROLE FIGHTS WITH (`meleePlus` and its kin, special-attributes.js) stands in none of the numbers: a tank's Mossback Defense Cloak went off for the
   Focus Cloak of the same Level, by itself at a Start. Does `id` give up some of what `cur` has without standing at a higher item Level? */
const SKILL_PLUS = Object.freeze({ tank: ['defensePlus', 'meleePlus'], melee_dps: ['meleePlus'], ranger: ['rangedPlus'], skirmisher: ['rangedPlus'], mage: ['magicPlus'], healer: ['magicPlus'] });
/* (a worn piece this page's catalogue doesn't hold, in a tab older than the item, has no skill to lose) */
const losesSkill = (id, cur, role) => !!ITEMS[cur] && (SKILL_PLUS[role] || []).some((k) => num(ITEMS[id][k]) < num(ITEMS[cur][k])) && itemLevelOf(ITEMS[id]) <= itemLevelOf(ITEMS[cur]);

/* A FREE RARE GOES ON FOR ITS TRAIT (Tyler 2026-12-27; 44 loose Rares of live heroes stood refused): its steps hold its item Levels AND its Traits, as they do for a
   worn one, so more steps than the slot's is an upgrade though a plain number falls. What the steps do not price is never given up for it: a jewelry perk, a cape's or a
   ring's own cut and might, a +skill, and a bane or a resistance where it plays. */
const keepsRest = (after, now) => after.steady >= now.steady - EPS && after.might >= now.might - EPS && perksIn(after, now).every((p) => perkOf(after, p) >= perkOf(now, p))
  && !resistsLost(now, after).length && !banesLost(now, after).length;

/* one bag piece over another: better numbers (and, a Trait on either, no fewer steps), more steps at the same numbers, or a free Rare of more steps (keepsRest) */
const beats = (x, c, role) => !losesSkill(x.id, c.id, role) && (x.carries || c.carries
  ? (dominates(x.after, c.after) && x.at >= c.at) || (x.at > c.at && (same(x.after, c.after) || (!!x.piece && keepsRest(x.after, c.after)))) : dominates(x.after, c.after));

/* An empty slot takes the piece of most steps, then the plain cut, then the one that guards most, then the lower id. */
const bareFirst = (c, a, key) => {
  const cut = (x) => (ITEMS[x.id].cut ? 1 : 0);
  const by = (c.at - a.at) || (cut(a) - cut(c)) || (c.after.def - a.after.def);
  return by ? by > 0 : key(c) < key(a);
};

/* The best piece in the bag for one slot, or { choice } when two trade off (`keeps`: the worn bane or resistance a plain stronger piece would lose), or null. */
/** @returns {{ choice?: string[], keeps?: any, lost?: any, gainFrom?: any, gainTo?: any, id?: string, piece?: any, before?: any, after?: any, moved?: boolean }|null}
    `moved`: a move to the chosen weight; `piece`: a free Rare (freeInput) goes on, `id` its base */
function bestFor(slot, worn, left, o, wasBare = false) {
  const cur = worn[slot] || null;
  const curIt = cur ? ITEMS[cur] : null, bare = !curIt || wasBare;
  if (curIt && unpriced(curIt)) return null;
  /* a worn Trait piece or Tower weapon: only a piece of more steps may take its slot (the header); one the steps do not price stays on */
  const piece = pieceIn(o, slot, cur);
  /* A START TAKES NO RARE OFF FOR ITS IDLE TRAITS (`o.start`, security 2026-12-25): with no press, every Trait of what is worn counts, whoever wears it, so a Rare
     gives way only to a plain piece of more steps than all of it. A press reads the Traits by the role. */
  const on = o.start ? null : o.role;
  /* (a Hearthforged piece is taken off by its owner alone: docs/design/hearthforged.md) */
  const wornAt = piece ? (piece.rarity === 'hearthforged' ? null : pieceStepsPm(slot, piece, on)) : itemStepsPm(slot, cur, on);
  if (wornAt === null) return null;
  /* a worn piece off the chosen weight moves to it (weightFits) without beating the worn one on every number */
  const move = offWeight(curIt, o.chosen);
  /* ...and one whose Traits do nothing for this hero moves as a plain one does: its rarity's item Levels never hold a tank in a robe. Of its own weight, it
     gives way to a piece of as many steps and better numbers */
  const dull = !carries(cur, on) && !(piece && (o.start || piece.traits.some((x) => traitHelps(x && x.id, o.role)))), idle = move && dull;
  const traited = !idle && (!!piece || carries(cur, on)), enough = (n) => n > wornAt || (dull && n === wornAt);
  /* may an item of the catalogue go in this slot for this hero: its slot, its Level, the weight rule, the hands, the off-hand's kind */
  const goes = (id) => {
    const it = ITEMS[id];
    return !!it && !!it.slot && expandItemSlot(it.slot).includes(slot) && !unpriced(it) && meets(it, o.skills, o.level) && weightFits(curIt, it, o.chosen)
      && !(slot === 'weapon' && !sameHands(id, cur, worn)) && !(STYLE_SLOTS.has(slot) && !sameOffhand(id, cur, worn));
  };
  const fits = [], at = new Map();
  for (const [id, n] of left) {
    if (n < 1 || !goes(id) || (curIt && losesSkill(id, cur, o.role))) continue;
    /* a Trait on either side: more steps than the worn one, the bag's own fixed Traits counted */
    const its = itemStepsPm(slot, id, o.role);
    if (its === null || ((traited || (!idle && carries(id, o.role))) && !enough(its))) continue;
    at.set(id, its);
    fits.push(id);
  }
  /* a free Rare of the account's (freeInput): always Traited, so only one of more steps than the worn piece, never one another slot took */
  const weigh = (p) => pieceStepsPm(slot, counted(p, slot, worn, o), o.role);
  const free = (o.free || []).filter((p) => !(o.used && o.used.has(p.id)) && goes(p.base) && weigh(p) > wornAt);
  /* A tier step in the bag: every piece for this slot is judged with the set bonus out of both sides (the header). */
  const set = !fits.some((id) => tierStep(ITEMS[id], curIt)) && !free.some((p) => tierStep(ITEMS[p.base], curIt));
  const now = numbersOf(worn, o.level, set, o.skills);
  const better = [];
  for (const id of fits) {
    const after = numbersOf(Object.assign({}, worn, { [slot]: id }), o.level, set, o.skills);
    /* the move, like every swap here, never trades away a resistance where it plays (the header); a Tower weapon goes on at the worn
       numbers, its Trait the gain */
    if (move ? !resistsLost(now, after).length : dominates(after, now) || (carries(id, o.role) && same(after, now))) better.push({ id, after, at: at.get(id), carries: carries(id, o.role) });
  }
  /* ...and a free Rare the same way, its Traits a gain. `asRare`: its rarity's Defense */
  const held = piece ? o.asRare(now, cur, piece) : now;
  for (const p of free) {
    const after = o.asRare(numbersOf(Object.assign({}, worn, { [slot]: p.base }), o.level, set, o.skills), p.base, p);
    if (move ? !resistsLost(held, after).length : keepsRest(after, held) && !(curIt && losesSkill(p.base, cur, o.role))) better.push({ id: p.base, piece: p, after, at: weigh(p), carries: true });
  }
  let front = better.filter((c) => !better.some((x) => x !== c && beats(x, c, o.role)));
  if (!front.length) return tradeOf(slot, cur, now, fits, worn, o, set);
  /* A tie between weights is settled by the weight the player already chose (Tamsin's, the server's tally row):
     a decision made once is not asked again (playtest 2026-10-29: a heavy-paid tank came home with a Bronze
     Platebody and a Leather Body and wore neither). No choice made: the tie stands. */
  if (o.prefer && front.some((c) => !same(c.after, front[0].after))) {
    const mine = front.filter((c) => weightOf(ITEMS[c.id]) === o.prefer);
    if (mine.length) front = mine;
  }
  const key = (c) => c.id + (c.piece ? ':' + c.piece.id : '');
  /* NO TIE OF PLAIN PIECES WAITS: an empty slot (played 2026-11-04, 12-18) or a worn one (playtest loop 6: five pieces sat in the bag because two better
     ones tied). Each beats what is worn, so one goes on; a swap by hand sticks, since the others do not beat it. A tie over a Trait, a perk, a bane or a resistance is the player's. */
  if (bare || front.every((c) => plainTie(c, front[0]))) front = [front.reduce((a, c) => (bareFirst(c, a, key) ? c : a))];
  front.sort((a, b) => (key(a) < key(b) ? -1 : 1));
  if (front.some((c) => !same(c.after, front[0].after))) return { choice: front.map((c) => c.id) };
  /* ONE PRESS DOES WHAT TWO WOULD: a bare slot's pick off the chosen weight is followed by the move the next press would make (a heavy bow hero's
     bare boots take the Leather Boots that beat bare, and the next press would move them to the Bronze Boots), so the line never shows again. */
  if (!curIt && !front[0].piece && offWeight(ITEMS[front[0].id], o.chosen)) {
    const moved = bestFor(slot, Object.assign({}, worn, { [slot]: front[0].id }), left, o, true);
    if (moved && moved.id) return { id: moved.id, ...(moved.piece ? { piece: moved.piece } : {}), before: now, after: moved.after, moved: true };
  }
  return { id: front[0].id, ...(front[0].piece ? { piece: front[0].piece } : {}), before: now, after: front[0].after, ...(move ? { moved: true } : {}) };
}

/** IS PIECE `id` OF AN ARMOR WEIGHT `role` DOES NOT WEAR (hunt-roles.js WEIGHT_FOR_ROLE)? Never for jewelry, a cape, a weapon or a shield, nor with no role. Pure. */
export const offRoleWeight = (id, role, weapon = null) => offWeight(ITEMS[id] || null, suitedWeight(role, ITEMS[weapon]));

/** THE WEIGHT A HERO IS DRESSED IN (the pick's `chosen`): its role's (Tyler 2026-12-23), null with no weapon. The one place a player's own choice
    of armor would go in. Never Tamsin's pick, the armor she PAYS in: a live tank paid in light lost its heavy pieces at each Start. Pure. */
export function dressWeight(equipment) {
  return ITEMS[equipment.weapon] ? suitedWeight(roleForWeapon(wornRoleKey(equipment, ITEMS)), ITEMS[equipment.weapon]) : null;
}

/**
 * THE WEIGHT A TIE GOES TO: the one the player chose at Tamsin's, else the one the hero already wears most, else the one her board and her first card call right for the way it fights
 * (hunt-roles.js WEIGHT_FOR_ROLE). So Equip upgrades never leaves a hero bare for want of a choice nobody asked for. Pure.
 */
export function preferredWeight(chosen, equipment, role) {
  return chosen || wornWeightOf(equipment || {}) || suitedWeight(role, ITEMS[(equipment || {}).weapon]);
}


/** The best of `ids` (ammo the hero can use) by the played order (ammo-order.js): the highest rung, and the first its rung names. Or null.
 * @param {string[]} ids @returns {string|null} */
export const bestAmmo = (ids) => AMMO_ORDER.reduce((a, r) => r.find((id) => ids.includes(id)) || a, /** @type {string|null} */ (null));

/**
 * WHAT "WEAR UPGRADES" PUTS ON: the pick, no words (the shell's upgrade-plan.js upgradePlan words it; the Start's server half,
 * supabase/functions/hr-accrue/company-wear.js, wears its `ops`).
 * @param {{ bag: {id:string, qty:number}[], equipment: object, skills: object|null, level: number|null, prefer?: string|null, chosen?: string|null, pieces?: object|null, free?: any[]|null, held?: Record<string, number>, shots?: number, start?: boolean, asRare?: Function }} o
 *        all from the server's state (the bag, the worn set, the skills with their xp, the Level, `chosen`: dressWeight's, the only weight a worn piece is moved to, `prefer`: preferredWeight's, which settles a tie, and `pieces`: the Trait
 *        pieces this hero wears, { equip slot: { base, rarity, traits, signature } }, weighed in steps: the header above bestFor's helpers;
 *        `free`: the account's free Rares this hero may put on, freeInput's; `held`: ammoHeld's; `shots`: startShots')
 * @returns {{ ops: object, picks: {slot:string, id:string, piece?:string, replaces:string|null, before:any, after:any, moved?:boolean, ends?:number, byHand?:boolean}[],
 *             choices: {slot:string, ids:string[], keeps?:string, lost?:any[], gainFrom?:any, gainTo?:any}[] }}  `ops` is the ONE `equip` delta;
 *             a pick with `piece` (a free Rare's id, `id` its base) is no part of it: it goes on by its own verb (hr_piece_wear)
 */
export function pickUpgrades(o) {
  const worn = Object.assign({}, (o && o.equipment) || {});
  const left = new Map();
  for (const r of (o && o.bag) || []) if (r && Number.isInteger(r.qty) && r.qty > 0) left.set(r.id, r.qty);
  /* a weight picked at Tamsin's is the one a tie goes to as well (preferredWeight puts it first) */
  const chosen = o && PREFER.has(o.chosen) ? o.chosen : null;
  const ctx = { role: null, start: !!(o && o.start), skills: (o && o.skills) || null, level: Math.max(1, Math.floor(num(o && o.level)) || 1),
    /* the Trait pieces this hero wears, weighed in steps (the header above slotWeightPm) */
    pieces: piecesInput(o && o.pieces),
    /* the free Rares it may put on, each at most once (`used`) */
    free: freeInput(o && o.free), used: new Set(), asRare: (o && o.asRare) || ((n) => n),
    chosen, prefer: chosen || (o && PREFER.has(o.prefer) ? o.prefer : null) };
  const ops = {}, picks = [], choices = [];
  /* the pick never changes the role (sameHands, sameOffhand), so one read serves it */
  ctx.role = ITEMS[worn.weapon] ? roleForWeapon(wornRoleKey(worn, ITEMS)) : null;
  /* THE QUIVER (playtest 2026-12-06): the best ammo the weapon uses and the hero meets, over none it can use or a lower rung (ammo-order.js). Crafted ammo
     in use goes off only for a stack that lasts the shots a Start packs, or as long as it would itself: 1,000 Iron Arrows went off for a single Rune
     Arrow, and the Shop's that follow it hit no harder than Iron and cost gold each. The free rung is never used up, so anything better goes over it */
  const role = ctx.role, arm = shotArmOf(ITEMS[worn.weapon]);
  const now = shootsItem(role, ITEMS[worn.ammo], arm) ? ammoRungOf(worn.ammo) : -1, has = (id) => num(o && o.held ? o.held[id] : left.get(id)), packs = num(o && o.shots) || startShots(null);
  const up = [...left.keys()].filter((id) => shootsItem(role, ITEMS[id], arm) && meets(ITEMS[id], ctx.skills, ctx.level) && ammoRungOf(id) > now);
  const shot = bestAmmo(up.filter((id) => ammoRungOf(id) > 0 && has(id) >= (now > 0 ? Math.min(packs, has(worn.ammo)) : packs))) || (now > 0 ? null : bestAmmo(up));
  if (shot) {
    picks.push({ slot: 'ammo', id: shot, replaces: worn.ammo || null, before: numbersOf(worn, ctx.level, true, ctx.skills), after: numbersOf({ ...worn, ammo: shot }, ctx.level, true, ctx.skills) });
    ops.ammo = worn.ammo = shot;
  }
  /* Empty slots first (the second ring goes beside the first, never over it), then worn ones, by the weight rule (weightFits). */
  const took = new Set();
  for (const pass of [(s) => !worn[s], (s) => !!worn[s] && !took.has(s)]) {
    for (const slot of UPGRADE_SLOTS.concat(OFFHAND)) {
      if (!pass(slot)) continue;
      const b = bestFor(slot, worn, left, ctx);
      if (!b) continue;
      /* a worn Rare the company's Start would leave on: this pick waits for a press */
      const byHand = !ctx.start && !!b.id && !b.piece && !!pieceIn(ctx, slot, worn[slot]) && (bestFor(slot, worn, left, { ...ctx, start: true }) || {}).id !== b.id;
      if (b.choice) { choices.push({ slot, ids: b.choice, ...(b.keeps ? { keeps: b.keeps, lost: b.lost } : {}), ...(b.gainFrom ? { gainFrom: b.gainFrom, gainTo: b.gainTo } : {}) }); continue; }
      /* the set bonus this pick ends, if it ends one (the set's own critical chance, so a piece's own that a move gives up is a cost, not a set) */
      const lost = setCritOf(worn) - setCritOf(Object.assign({}, worn, { [slot]: b.id }));
      picks.push({ slot, id: b.id, ...(b.piece ? { piece: b.piece.id } : {}), replaces: worn[slot] || null, before: b.before, after: b.after, ...(b.moved ? { moved: true } : {}), ...(byHand ? { byHand } : {}),
        ...(lost > EPS ? { ends: lost } : {}) });
      took.add(slot);
      worn[slot] = b.id;
      /* a free Rare goes on by its own verb, never the `equip` delta; the slot then wears it, weighed in steps like any worn piece */
      if (b.piece) { ctx.used.add(b.piece.id); ctx.pieces[slot] = b.piece; continue; }
      ops[slot] = b.id;
      left.set(b.id, left.get(b.id) - 1);
    }
  }
  return { ops, picks, choices };
}

/* ── THE COMPANY'S START: WHAT EVERY GOING HERO PUTS ON (designer D-2: the "Wear upgrades" plan line, lane/c-company) ───────────────── */
const ID = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* the stacks the player locked: worn by hand only */
const lockedIn = (r) => new Set(isObj(r) && Array.isArray(r.locked) ? r.locked : []);

/**
 * The pick's inputs from the server's own projection of one hero: `read(key)` answers a section of hr_state_of (the edge's envelope, or a
 * CharacterSession's record): the bag, the worn set, the skills with their xp, the Level, the role's weight (dressWeight) and the role the worn
 * set gives (preferredWeight's tie-break), and the Trait pieces hero `slot` wears (the account's `pieces` section: worn by this hero, in a
 * slot that holds its base). A section the server did not send reads as nothing, the safe side (no `slot`: no pieces read, so a piece's
 * slot reads as its plain base: a caller that can name the hero names it).
 */
export function wearInputOf(read, slot) {
  const inv = read('inventory'), eq = read('equipment'), sk = read('skills'), lv = read('level'), set = read('hunt_settings');
  const locked = lockedIn(read('bag_rules'));
  const bag = isObj(inv) ? Object.entries(inv).filter(([id, n]) => ID.test(id) && Number.isSafeInteger(n) && n > 0 && !locked.has(id)).map(([id, qty]) => ({ id, qty })) : [];
  const equipment = isObj(eq) ? Object.fromEntries(Object.entries(eq).filter(([s, id]) => /^[a-z0-9_]{1,32}$/.test(s) && typeof id === 'string' && ID.test(id))) : {};
  const skills = {};
  if (isObj(sk)) {
    for (const [id, r] of Object.entries(sk)) {
      if (/^[a-z_]{1,32}$/.test(id) && isObj(r) && Number.isSafeInteger(r.xp) && r.xp >= 0 && Number.isInteger(r.level) && r.level >= 1) skills[id] = { xp: r.xp, level: r.level };
    }
  }
  const level = isObj(lv) && Number.isInteger(lv.level) && lv.level >= 1 ? lv.level : null;
  const chosen = dressWeight(equipment);
  const role = isObj(set) && typeof set.role === 'string' ? set.role : null;
  return { bag, equipment, skills, level, chosen, prefer: preferredWeight(chosen, equipment, role), pieces: wornPiecesIn(read('pieces'), slot, equipment),
    held: ammoHeld(inv, read('bank'), read('hunt')), shots: startShots(set), keeps: loadoutNeeds(read('hunt_presets'), isObj(set) ? set.discipline : null, equipment) };
}

/** How much ammo a hunt can spend, { item: n }, from the envelope's sections: the bag's (a locked stack is spent too), Storage's, which tops a hunt up by
    itself, and an open hunt's own, where Enter moved the worn ammo. Pure. */
export function ammoHeld(inv, bank, hunt) {
  const n = /** @type {Record<string, number>} */ ({}), open = isObj(hunt) && hunt.ended !== true && isObj(hunt.session) && Array.isArray(hunt.session.bag) ? hunt.session.bag : [];
  for (const s of [inv, bank, ...open.filter(isObj).map((l) => ({ [l.item]: l.left }))]) for (const [id, q] of Object.entries(isObj(s) ? s : {})) if (ammoRungOf(id) >= 0 && Number.isSafeInteger(q) && q > 0) n[id] = (n[id] || 0) + q;
  return n;
}

/**
 * WHAT A HERO'S SAVED LOADOUTS NEED FROM ITS BAG ({ item: copies }): of each item the most one loadout wears, less the copies on the hero now. A slot that
 * saved a Rare needs no plain copy. The loadout in use needs nothing while the hero wears its weapon type: the next hunt writes the worn set over it
 * (1794-setup-keeps-gear.sql). `presets`: `hunt_presets` as the server sends it; `fights`: the worn set's discipline (hunt_settings). Pure.
 */
export function loadoutNeeds(presets, fights, equipment) {
  const most = /** @type {Record<string, number>} */ ({}), worn = Object.values(equipment || {});
  for (const p of Array.isArray(presets) ? presets : []) {
    if (!isObj(p) || !isObj(p.gear) || (p.wearing === true && (!fights || !p.discipline || p.discipline === fights))) continue;
    const n = /** @type {Record<string, number>} */ ({});
    for (const [slot, id] of Object.entries(p.gear)) if (typeof id === 'string' && ID.test(id) && !(isObj(p.pieces) && p.pieces[slot])) n[id] = (n[id] || 0) + 1;
    for (const id of Object.keys(n)) most[id] = Math.max(most[id] || 0, n[id]);
  }
  return Object.fromEntries(Object.entries(most).map(([id, n]) => /** @type {[string, number]} */ ([id, n - worn.filter((x) => x === id).length])).filter(([, n]) => n > 0));
}

/** The Trait pieces hero `slot` wears, from the `pieces` section as the server sends it (1071/1072: { pieces: [{ base, rarity, traits,
    signature, worn: { slot, equip_slot } }] }): { equip slot: { base, rarity, traits, signature } }, only where the slot holds the piece's
    base (the server's own join). {} for no section (the switch off), no slot, or none worn. Pure. */
export function wornPiecesIn(section, slot, equipment) {
  const out = {};
  if (!Number.isInteger(slot) || !isObj(section) || !Array.isArray(section.pieces)) return out;
  for (const p of section.pieces) {
    const w = isObj(p) && isObj(p.worn) ? p.worn : null;
    if (!w || w.slot !== slot || typeof w.equip_slot !== 'string' || typeof p.base !== 'string' || !equipment || equipment[w.equip_slot] !== p.base) continue;
    out[w.equip_slot] = { base: p.base, rarity: p.rarity, traits: Array.isArray(p.traits) ? p.traits : [], signature: typeof p.signature === 'string' ? p.signature : null };
  }
  return out;
}

/**
 * The wear lines for the heroes going out ([{ slot, input }] in slot order, input: wearInputOf's): each hero's own bag first, then across the
 * company a piece another going hero holds, does not wear and has in no saved loadout (its `from` slot: the server passes it through the account's
 * Storage, D-2 rule 4). A leader's spare Iron Platebody went to another hero, and its own loadout was refused at every Start after (2026-12-23).
 * A trade-off is never on it (it stays a choice: a "Needs you" row). At most 48 lines. Pure.
 * @returns {{ slot:number, equip_slot:string, item:string, from?:number }[]}
 */
export function companyWearLines(heroes) {
  const lines = [], left = new Map(), worn = new Map();
  for (const { slot, input } of heroes) {
    left.set(slot, new Map(input.bag.map((r) => [r.id, r.qty])));
    worn.set(slot, Object.assign({}, input.equipment));
  }
  const take = (slot, id) => { const m = left.get(slot); m.set(id, (m.get(id) || 0) - 1); };
  const keeps = new Map(heroes.map(({ slot, input }) => [slot, input.keeps || {}]));
  const spare = (slot, id) => (left.get(slot).get(id) || 0) - (keeps.get(slot)[id] || 0);
  for (const { slot, input } of heroes) {
    for (const [eq, id] of Object.entries(pickUpgrades({ ...input, start: true }).ops)) {
      if (typeof id !== 'string') continue;
      lines.push({ slot, equip_slot: eq, item: id });
      take(slot, id);
      worn.get(slot)[eq] = id;
    }
  }
  for (const { slot, input } of heroes) {
    const pool = new Map();
    /* (ammo from the hero's own stack only) */
    for (const [s2, m] of left) for (const id of m.keys()) { const n = s2 === slot ? m.get(id) : ITEMS[id] && ITEMS[id].slot === 'ammo' ? 0 : spare(s2, id); if (n > 0) pool.set(id, (pool.get(id) || 0) + n); }
    const plan = pickUpgrades(Object.assign({}, input, { start: true, bag: [...pool].map(([id, qty]) => ({ id, qty })), equipment: worn.get(slot) }));
    for (const [eq, id] of Object.entries(plan.ops)) {
      if (typeof id !== 'string' || worn.get(slot)[eq] === id) continue;
      const own = (left.get(slot).get(id) || 0) > 0;
      const donor = own ? null : [...left].find(([s2]) => s2 !== slot && spare(s2, id) > 0);
      if (!own && !donor) continue;
      lines.push(own ? { slot, equip_slot: eq, item: id } : { slot, equip_slot: eq, item: id, from: donor[0] });
      take(own ? slot : donor[0], id);
      worn.get(slot)[eq] = id;
    }
  }
  return lines.slice(0, 48);
}

/* ── ONE FOUND PIECE FOR ONE HERO (loot sidegrades, 2026-12-13; docs/design/redesign/30-gear-cuts.md section 3) ──────────────────────
   What the hunt summary says beside a piece it found: whether it is THIS hero's upgrade, a sidegrade this hero might want, a piece this hero
   grows into, or nothing to this hero. The same rules as the pick above (its weight rule, its hands, its Level, its Trait steps), one piece:
     upgrade    Wear upgrades would put it on (pickUpgrades with the piece alone in the bag)
     sidegrade  a cut (src/data/gear-cuts.js) on either side, never a lower tier, its numbers trading with the worn piece's (neither better
                on every number): the player's call, never worn by itself. `up` and `down` name the numbers that move (DIMS keys)
     later      above the hero's Level, a higher tier than the worn one, of a weight and hands it would wear: a piece it grows into
     null       anything else: a lesser copy, another way's piece, a trade the steps do not price
   Pure; `input` is pickUpgrades' (wearInputOf). */
export function judgePiece(input, id) {
  const it = ITEMS[id];
  if (!it || !it.slot || unpriced(it)) return null;
  const slots = expandItemSlot(it.slot).filter((s) => UPGRADE_SLOTS.includes(s) || s === OFFHAND);
  if (!slots.length) return null;
  const pick = pickUpgrades(Object.assign({}, input, { bag: [{ id, qty: 1 }] }));
  const up = pick.picks.find((p) => p.id === id);
  if (up) return { verdict: 'upgrade', slot: up.slot, before: up.before, after: up.after };
  const worn = Object.assign({}, (input && input.equipment) || {});
  const chosen = input && PREFER.has(input.chosen) ? input.chosen : null;
  const level = Math.max(1, Math.floor(num(input && input.level)) || 1);
  const skills = (input && input.skills) || null;
  const pieces = piecesInput(input && input.pieces);
  for (const slot of slots) {
    const cur = worn[slot] || null, curIt = cur ? ITEMS[cur] : null;
    if ((curIt && unpriced(curIt)) || (pieces[slot] && pieces[slot].base === cur) || !weightFits(curIt, it, chosen)) continue;
    if (slot === 'weapon' && (!cur || !sameHands(id, cur, worn))) continue;
    if (slot === OFFHAND && !sameOffhand(id, cur, worn)) continue;
    if (!meets(it, skills, level)) {
      if (!curIt || num(it.tier) > num(curIt.tier)) return { verdict: 'later', slot };
      continue;
    }
    if (!curIt || !(it.cut || curIt.cut) || !notLower(it, curIt) || id === cur) continue;
    const now = numbersOf(worn, level, true, skills), after = numbersOf(Object.assign({}, worn, { [slot]: id }), level, true, skills);
    if (dominates(now, after) || same(now, after)) continue;
    return { verdict: 'sidegrade', slot, before: now, after,
      up: DIMS.filter((k) => after[k] > now[k] + EPS), down: DIMS.filter((k) => after[k] < now[k] - EPS) };
  }
  return null;
}
