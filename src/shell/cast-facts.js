// ════════════════════════════════════════════════════════════════════════
// src/shell/cast-facts.js — WHAT A SLOT'S NEXT USE SPENDS AND LANDS, FOR THIS HERO.
//
// Tyler 2026-11-08: a Fireball slot set to the store's Scored Fire Rune showed version I's 25 mana and 7–12
// damage while the engine casts version II at 30 mana and about 1.7 times as hard. Every screen that shows
// what a slot costs or lands reads it here, by the engine's own rule (src/core/hunt/abilities.js runeFor,
// suppliesFor, firstUsable) on the engine's own data functions (abilities.js versionOf):
//   the rune      of the runes the slot ticked (Tyler 2026-11-08, RUNE SUPPLY PER SLOT; conditions.js runeSupplyOf):
//                 the highest tier the hero carries whose version its level in the spell's skill has unlocked;
//                 else, only when the slot buys on empty and the store is on, exactly the store rune it names
//                 (cast at the store's share, BASIC_EFFECT_SHARE)
//   the version   the rune's tier: its mana (never more with level) and its step, permille of the row's
//                 share of the hero's blow (THE SPELL RULE), the store's share on top
//   the cost line "Cost: 30 mana · 1 Scored Fire Rune (8 g)", "(you have 12)" or "(none left)" (Tyler
//                 2026-11-08, "Yes, cost line only"), the same for food, drink and ammo without the mana
// Every input is the server's: the bag (carriedOf), the store rows (hunt_settings.store), the skills (skillsOf)
// and the supply setting (hunt_settings). Display only: nothing here gates or spends anything.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES, ABILITY_RULES, abilitySkill, versionOf, landsBlow, shells } from '../data/abilities.js';
import { BASIC_EFFECT_SHARE, CHARGE_SHEAF, sheafOfStore } from '../data/supply-basics.js';
import { RUNE_FAMILIES, runeTierOf, versionLevel } from '../data/runes.js';
import { CONSUMABLES, ownVersionOf } from '../data/consumables.js';
import { ATTACK_KINDS } from '../data/condition-metrics.js';
import { ITEMS } from '../data/items.js';
import { HUNT_ROLES, shootsItem } from '../data/hunt-roles.js';
import { ammoPerShot } from '../core/ammo.js';
import { runeSupplyOf } from '../core/hunt/conditions.js';
import { itemName, skillName } from './widgets/bits.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';

/* The store's share in permille, as the engine rounds it (abilities.js BASIC_PM). */
const STORE_PM = Math.round(BASIC_EFFECT_SHARE * 1000);
const qtyOf = (bag, id) => (bag || []).reduce((n, l) => (l && l.id === id ? n + (Number(l.qty) || 0) : n), 0);
/* May the store supply now (action-rules.js storeAllowed)? With no settings read (a catalogue list), the default: yes. */
const storeOn = (set) => !set || set.supplySource === 'store' || set.onEmpty === 'switch';
const priced = (r) => !!r && Number.isInteger(r.price) && r.price >= 0;   // 0 in a room whose supplies are free (bar-draft.js settingsInHunt)

/**
 * THE CAST `a` (an ability slot's action, its `store` the store rune it names) MAKES FOR THIS HERO:
 * { row, version, level, skill, pm, mana, rune }. `ctx` = { bag, store, skills, set }, all the server's. `rune` is
 * null for a spell that spends none, else { id, name, source: 'own' | 'store' | 'none', have, price }. `level` is null
 * until the server has sent the skills: the numbers are then version I's at level 1 (the version note says so).
 */
export function castOf(a, ctx) {
  const row = a && a.type === 'ability' ? ABILITIES[a.id] : null;
  if (!row) return null;
  const c = ctx || {};
  const skill = abilitySkill(row);
  const s = c.skills && c.skills[skill];
  const level = s && Number.isInteger(s.level) ? s.level : null;
  const lv = level === null ? 1 : level;
  let version = 1; let share = 1000; let rune = null;
  if (row.rune) {
    /* the slot's rune supply (conditions.js runeSupplyOf, the engine's rule): only the runes it ticked, lowest tier first */
    const sup = /** @type {{ family: string, own: string[], store: string|null, onEmpty: string }} */ (runeSupplyOf(a));
    const fam = sup.family;
    /* own runes first: the highest ticked tier unlocked (a tie in tier to the lower id, as the engine walks the ticked list) */
    let best = null;
    for (const id of sup.own) {
      const tier = qtyOf(c.bag, id) > 0 ? runeTierOf(ITEMS[id]) : 0;
      if (!tier || (level !== null && level < versionLevel(tier, skill))) continue;
      if (!best || tier > best.tier) best = { id, tier };
    }
    /* then, when the slot buys on empty, exactly the store rune it names, of the family, while the store is on (never a cheaper one) */
    const named = !best && sup.onEmpty === 'store' && storeOn(c.set) && typeof sup.store === 'string' ? (c.store || []).find((r) => r.id === sup.store) : null;
    const tier = named && priced(named) && ITEMS[named.partner] && ITEMS[named.partner].family === fam ? runeTierOf(ITEMS[named.partner]) : 0;
    if (best) { version = best.tier; rune = { id: best.id, name: itemName(best.id), source: 'own', have: qtyOf(c.bag, best.id), price: null }; }
    else if (tier) { version = tier; share = STORE_PM; rune = { id: named.id, name: itemName(named.id), source: 'store', have: 0, price: named.price }; }
    else {
      const have = sup.own.reduce((n, id) => n + qtyOf(c.bag, id), 0);
      rune = { id: null, name: fam && RUNE_FAMILIES[fam] ? t('bar.family_rune', { family: RUNE_FAMILIES[fam].label }) : itemName(row.rune), source: 'none', have, price: null };
    }
  }
  return { row, version, level, skill, pm: Math.floor((versionOf(row, version).outPm * share) / 1000), mana: versionOf(row, version).mana, rune };
}

/** A cast's numbers for THIS hero in a few words (Tyler 2026-11-08, "75% what?": Configure action's rune choices show what each
    lands, against a number the hero can read, its Max Hit or its max HP, never a bare share): "77–154% of Max Hit", "heals 349% of
    Max Hit", "shields 252% of Max Hit", or '' for a spell with none (a taunt, a mark). `k` is castOf's. */
export function outputWords(k) {
  const r = k && k.row;
  if (!r) return '';
  const words = (share) => (share ? [share, floorWords(r, k.pm, 'out')].filter(Boolean).join(', ') : '');
  if (landsBlow(r)) { const hi = sharePct(r.hitPm, k.pm); return words(t('bar.out_blow', { lo: Math.round((hi * ABILITY_RULES.hitLowPm) / 1000), hi })); }
  if (Number.isInteger(r.healPm)) return words(t('bar.out_heal_blow', { pct: sharePct(r.healPm, k.pm) }));
  if (Number.isInteger(r.healHpPm)) return t('bar.out_heal_hp', { pct: sharePct(r.healHpPm, k.pm) });
  return shells(r) ? words(t('bar.out_shield_blow', { pct: sharePct(r.shieldPm, k.pm) })) : '';
}

/* The floor's two lines by where they are read: Configure action's, and the rune choice's few words. */
const FLOOR_WORDS = Object.freeze({ effect: Object.freeze(['bar.effect_floor_hit', 'bar.effect_floor']), out: Object.freeze(['bar.out_floor_hit', 'bar.out_floor']) });
/** THE BEGINNER'S FLOOR in words (src/data/abilities.js `base`: a cast never lands under it), at the cast's `pm` as the engine lands it
    (castAmount, hitRange), or '' for a row with none. `kind` 'effect' is Configure action's line, 'out' the rune choice's few words. */
export function floorWords(r, pm, kind) {
  const at = (n) => (pm === 1000 || !Number.isInteger(pm) ? n : Math.floor((n * pm) / 1000));
  const [hit, whole] = FLOOR_WORDS[kind] || FLOOR_WORDS.effect;
  if (Array.isArray(r.base)) return t(hit, { lo: at(r.base[0]), hi: at(r.base[1]) });
  return Number.isInteger(r.base) ? t(whole, { points: at(r.base) }) : '';
}

/** A row's share `share` (permille of the hero's Max Hit or max HP) at the cast's `pm` permille, as a whole percent (THE SPELL
    RULE, src/data/abilities.js castAmount: what the engine lands is that share of the hero's own number). */
export function sharePct(share, pm) {
  return Math.round((share * (Number.isInteger(pm) ? pm : 1000)) / 10000);
}

/* One supply part of the cost line: "1 Scored Fire Rune (8 g)", "(you have 12)", "(none left)"; a shot "1 shot of …". */
function supplyPart(name, source, have, price, shot, sheaf) {
  const item = name, n = whole(have);
  if (shot) {
    if (source === 'free') return t('bar.cost_shot_free', { item });
    if (source === 'store') return t('bar.cost_price_shots', { item, price, n: sheaf || CHARGE_SHEAF });
    return have > 0 ? t('bar.cost_shot_have', { item, n }) : t('bar.cost_shot_none', { item });
  }
  if (source === 'store') return t('bar.cost_price', { item, price });
  return have > 0 ? t('bar.cost_have', { item, n }) : t('bar.cost_none', { item });
}

/** The food or drink a slot naming `id` uses next: the hero's own version of a Shop row while there is any to spend (`c` = castOf's), else `id` itself. */
export function nextUse(id, c) {
  const twin = ownVersionOf(id, c && c.set ? c.set.slots : null);
  return qtyOf(c && c.bag, twin) > 0 ? twin : id;
}

/* What one use of a food, drink or attack slot spends: { name, source, have, price, shot, after }, or null (it spends nothing:
   a loaded slot with nothing loaded, a shot the worn weapon can't loose, a whetstone or a rune: hunt-roles.js shootsItem,
   the engine's rule). Own stock first, then the store's row behind it (`after`, a Shop food's or drink's own row: { name, price }). */
function stockOf(a, c, worn) {
  const rows = c.store || [];
  if (a.type === 'consume') {
    const cr = CONSUMABLES[a.id];
    if (cr && cr.source === 'store') {
      const r = rows.find((x) => x.id === a.id);
      const twin = nextUse(a.id, c), have = qtyOf(c.bag, twin), buys = priced(r) && storeOn(c.set);
      if (twin !== a.id) return { name: itemName(twin), source: 'own', have, after: buys ? { name: itemName(a.id), price: r.price } : null };
      return buys ? { name: itemName(a.id), source: 'store', price: r.price } : { name: itemName(a.id), source: 'none', have: 0 };
    }
    return { name: itemName(a.id), source: 'own', have: qtyOf(c.bag, a.id) };
  }
  const id = Object.prototype.hasOwnProperty.call(ATTACK_KINDS, a.id) ? worn : a.id;
  /* the hero's weapon (the server's role) must shoot it; with no settings read, some weapon must */
  if (!id || !(c.set ? shootsItem(c.set.role, ITEMS[id], c.set.arm) : Object.keys(HUNT_ROLES).some((r) => shootsItem(r, ITEMS[id])))) return null;
  const have = qtyOf(c.bag, id);
  if (have > 0) return { name: itemName(id), source: ammoPerShot(ITEMS[id]) === 0 ? 'free' : 'own', have, shot: true };
  const r = storeOn(c.set) ? rows.find((x) => x.partner === id) : null;
  return priced(r) ? { name: itemName(r.id), source: 'store', price: r.price, shot: true, sheaf: sheafOfStore(r) } : { name: itemName(id), source: 'none', have: 0, shot: true };
}

/**
 * THE COST LINE of `a` for this hero: "Cost: 30 mana · 1 Scored Fire Rune (8 g)", "Cost: 1 Salted Shrimp (14 g)",
 * "Cost: 1 Cooked Shrimp, 20 left, then 1 Salted Shrimp (14 g)", "Cost: 1 shot of Steel Arrows (you have 26)", "No mana" for a free spell, or ''
 * for a slot that spends nothing.
 * `ctx` = castOf's, plus `worn`: the ammo slot's item (a loaded slot's shot).
 */
export function costLine(a, ctx) {
  if (!a || !a.id) return '';
  const c = ctx || {};
  if (a.type === 'ability') {
    const k = castOf(a, c);
    if (!k) return '';
    const parts = (k.mana ? [t('bar.cost_mana', { mana: k.mana })] : [])
      .concat(k.rune ? [k.rune.source === 'store' ? t('bar.cost_price_casts', { item: k.rune.name, price: k.rune.price, n: CHARGE_SHEAF })
        : supplyPart(k.rune.name, k.rune.source, k.rune.have, k.rune.price, false)] : [], k.row.ammo ? [t('bar.cost_ammo', { ammo: k.row.ammo })] : []);
    return parts.length ? t('bar.cost_line', { parts: parts.join(', ') }) : t('bar.cost_no_mana');
  }
  const s = stockOf(a, c, c.worn);
  return s ? t('bar.cost_line', { parts: supplyPart(s.name, s.source, s.have, s.price, s.shot, s.sheaf) + (s.after ? t('hunting.and_then') + ' ' + t('bar.cost_price', { item: s.after.name, price: s.after.price }) : '') }) : '';
}

