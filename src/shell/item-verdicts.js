// ════════════════════════════════════════════════════════════════════════
// src/shell/item-verdicts.js — WHAT ONE ITEM DOES FOR EACH HERO OF THE ACCOUNT (Item Details, owner's reviews 2026-12-22).
//
// PURE. One row a hero, over the server's own sections: every number that changes with the item on, the Traits it brings and takes away, the
// slot it goes in, and one verdict the row can be read by:
//   worn       the hero wears it              cannot    a Level or skill unmet, or no weapon that uses it (`need`, `ammo`)
//   build      it changes the hero's role, or leaves no weapon in hand: another build, never "worse"
//   upgrade    a number or Trait of the role gained, none lost        best   the one hero of several upgrades who gains most (Recommended)
//   tradeoff   one gained, one lost, or armor of another role's weight (`offRole`)           downgrade  only lost      same   nothing the role fights with moves
// A two-handed weapon given up for a one-handed one empties the other hand (`freed`), which is lost too: the slot's share of the hero's Item Level goes.
// A HERO WHO LOSES A NUMBER OF THE ROLE IS NEVER AN UPGRADE (owner), and a Trait counts only for a hero who can use it: healing for a Healer, spell
// damage for a Mage, a ranged move for a Ranger, a Trait on bleeding monsters for a party that bleeds them (trait-plays.js), one of a key already worn at that rank for nobody (src/data/traits.js: one key never stacks).
//   heroFacts(cs)                     the hero as this file reads one, or null while the server has not said
//   slotFor(item, hero)               the slot it goes in: an empty one of a pair first, then the one with the lower Item Level
//   ringsOf(item, hero)               a third ring: [{ slot, worn }], each ring it could replace, the one slotFor picks first; [] with a finger free
//   changesOf(item, hero, slot)       [{ key, delta, main }], the role's own numbers first
//   verdictFor(item, hero, at)        one row, in slot `at` or slotFor's          verdictsFor(item, heroes)   every row, `best` picked
//   rowsFor(x, heroes, worn)          the same over the account's own sessions     bestHero(x, heroes, viewed)   the one it is Recommended for, or null
// ONE ANSWER EVERYWHERE (review 2026-12-23 H76): Item Details, the Hunt Report, Storage's Equip Rare and the Market all read these rows.
// `item`: { id, il, traits: [{ id, rank }], signature, piece (a Rare's own id, or null), worn: { hero slot, equip slot } | null }: itemOf makes one.
// Display only: no press reads a verdict to decide what the server accepts (gear-gate.js does that).
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { SIGNATURES } from '../data/signatures.js';
import { expandItemSlot } from '../data/gathering.js';
import { ABILITIES, disciplineAbilities, isMove, rivalsOf } from '../data/abilities.js';
import { shootsItem, shotArmOf, disciplineOf, wornRoleKey, roleWeaponOf } from '../data/hunt-roles.js';
import { JEWEL_PERKS } from '../data/jewelry.js';
import { armorSetBonus, jewelPerksOf } from '../core/combat.js';
import { armourWeights, maxHpFor, maxManaFor } from '../core/vitals.js';
import { baneIndex, baneMultFor, MONSTER_CLASSES as BANE_CLASSES } from '../core/bane.js';
import { honeOf } from '../core/ammo.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { reqHave, banePctOf, traitHelps, offRoleWeight } from '../core/upgrade-pick.js';
import { ratioAt, ammoStepsOf } from '../core/hunt/amount.js';
import { HERO_RESIST_KEYS } from '../data/elements.js';
import { bagOf, equipmentOf, skillsOf, roleOf, nameOf } from '../session/item-sections.js';
import { levelOf } from '../session/character-sections.js';
import { defenseOf, plusOf } from './iron-stats.js';
import { wornPiecesOf } from '../session/piece-sections.js';
import { partyOf, traitPlays } from './trait-plays.js';
import { traitUse, traitCovered, traitSeat, itemTraits, traitSlots, slotTraits } from '../render/source-names.js';
import { equipOps, roleOfSet } from './bag-model.js';
import { huntGear, huntBase } from './gear-gate.js';

/** The catalogue numbers a comparison reads, in reading order. */
export const STAT_KEYS = Object.freeze(['defB', 'atkB', 'strB', 'rangeAtkB', 'rangeStrB', 'magicAtkB', 'magicStrB', 'critB', 'mightPm', 'steadyPm', 'meleePlus', 'rangedPlus', 'magicPlus', 'defensePlus']);
/* the numbers each role fights with, the ones that decide first */
const CASTER = Object.freeze(['magicAtkB', 'magicStrB', 'magicPlus', 'mightPm', 'critB', 'defB', 'steadyPm', 'mana', 'hp']);
export const ROLE_KEYS = Object.freeze({
  tank: Object.freeze(['defB', 'hp', 'steadyPm', 'mightPm', 'defensePlus', 'strB', 'atkB', 'meleePlus', 'critB']),
  melee_dps: Object.freeze(['atkB', 'strB', 'meleePlus', 'mightPm', 'defB', 'critB', 'steadyPm', 'hp']),
  skirmisher: Object.freeze(['rangeAtkB', 'rangeStrB', 'defB', 'hp', 'rangedPlus', 'mightPm', 'critB', 'steadyPm']),
  ranger: Object.freeze(['rangeAtkB', 'rangeStrB', 'rangedPlus', 'mightPm', 'defB', 'critB', 'steadyPm', 'hp']),
  mage: CASTER,
  healer: Object.freeze(['magicAtkB', 'magicStrB', 'magicPlus', 'mightPm', 'defB', 'steadyPm', 'mana', 'hp']),
});
/* ...and a front-row Magic weapon's (Spirit Blades, a melee_dps by its place): its damage reads Magic Attack and Magic Strength, so by the melee list a 21,000 gp
   pair over the practice one read No Difference (first-hour reviews, 2026-12-29) */
const FRONT_MAGIC = Object.freeze(['magicAtkB', 'magicStrB', 'magicPlus', 'mightPm', 'defB', 'critB', 'steadyPm', 'hp']);
const keysOf = (hero) => (hero.role === 'melee_dps' && num(ITEMS[hero.eq.weapon], 'magicAtkB') > 0 ? FRONT_MAGIC : ROLE_KEYS[hero.role] || []);
/* one point of each on one scale, to tell the best of several upgrades; a Trait of the hero's own seat outweighs a Tier of numbers */
const WEIGH = Object.freeze({ hp: 1 / 40, mana: 1 / 40, critB: 200, mightPm: 1, steadyPm: 1 / 10, resist: 1 / 20, bane: 50 });
/* a jewelry perk's size is no measure of its worth (Surge at 6.7% and Steady at 20% are sized to the same 1%: jewelry.js): each weighs as Keen's Critical Chance does */
const weighOf = (key) => { const [k, p] = key.split('.'); return k === 'perk' ? 8000 / JEWEL_PERKS[p].pm[2] : WEIGH[k === 'resistPm' ? 'resist' : k] || 1; };
const SEAT_TRAIT = 24, USED_TRAIT = 4;

const num = (it, k) => (it && Number.isFinite(it[k]) ? it[k] : 0);
const round = (v) => Math.round(v * 1e4) / 1e4;

/** An item as this file reads one: a catalogue id, or one of the account's Rares (piece-sections.js). `worn`: where it is worn, or null. */
export function itemOf(x, worn = null) {
  const p = x && typeof x === 'object' ? x : null, id = p ? p.base : x;
  return { id, piece: p ? p.id : null, rare: p, plus: plusOf(id, p), traits: p ? p.traits : itemTraits(id), signature: p ? p.signature : null, il: (p && p.il > 0 ? p.il : itemLevelOf(ITEMS[id]) || 0) + plusOf(id, p), worn };
}

/** The hero as this file reads one, over the server's sections (in a hunt: the worn set with the pieces already on their way), or null. */
export function heroFacts(cs) {
  const eq = cs ? (huntGear(cs) ? huntBase(cs) : equipmentOf(cs)) : null, lv = cs ? levelOf(cs) : null;
  if (!eq || !lv) return null;
  const r = roleOf(cs);
  return { cs, slot: cs.slot, name: nameOf(cs) || '', level: lv.level, skills: skillsOf(cs), eq, bag: bagOf(cs) || [], pieces: wornPiecesOf(cs), party: partyOf(cs), role: roleOfSet(eq) || (r && r.id) || null };
}

const slotsOf = (id) => (ITEMS[id] && ITEMS[id].slot ? expandItemSlot(ITEMS[id].slot) : []);
/* what the hero wears in a slot, as an item */
const wornIn = (hero, k) => (hero.eq[k] ? itemOf(hero.pieces[k] && hero.pieces[k].base === hero.eq[k] ? hero.pieces[k] : hero.eq[k]) : null);

export function slotFor(item, hero) {
  const all = slotsOf(item.id);
  if (item.worn && item.worn.hero === hero.slot) return item.worn.slot;
  return all.find((k) => !hero.eq[k]) || all.slice().sort((a, b) => wornIn(hero, a).il - wornIn(hero, b).il)[0] || null;
}

/** The pieces of a full pair `item` could take the place of, for the player to pick from (a third ring went over the one just put on, played
    2026-12-24: the one with the lower Item Level). Never a copy of itself, and two of one kind are one choice. */
export function ringsOf(item, hero) {
  const all = slotsOf(item.id), first = slotFor(item, hero);
  if (all.length < 2 || item.worn || !all.every((k) => hero.eq[k])) return [];
  const list = [first].concat(all.filter((k) => k !== first)).map((slot) => ({ slot, worn: wornIn(hero, slot) })), plain = (x) => (x.worn.piece ? null : x.worn.id);
  return list.filter((x, i) => plain(x) === null || ((item.piece || plain(x) !== item.id) && list.findIndex((y) => plain(y) === plain(x)) === i));
}

/** The worn set once `item` is on in `slot`, two hands and all (bag-model.js equipOps). */
export function setAfter(item, hero, slot) {
  const ops = equipOps(slot, item.id, hero.eq), eq = Object.assign({}, hero.eq);
  for (const [k, v] of Object.entries(ops)) { if (v === null) delete eq[k]; else eq[k] = v; }
  return { eq, off: Object.keys(ops).filter((k) => k !== slot && ops[k] === null && hero.eq[k]) };
}

const sumOf = (eq, k) => Object.values(eq).reduce((n, id) => n + num(ITEMS[id], k), 0);
/* Defense as each piece wears it, its rarity's part and all; `item` is the one going into `slot` */
const defenseIn = (eq, hero, slot = '', item = null) => Object.keys(eq).reduce((n, k) => { const x = k === slot && item ? item : wornIn(hero, k); return n + (x ? defenseOf(x.id, x.rare) : 0); }, 0);
const resistOf = (eq, k) => Object.values(eq).reduce((n, id) => n + num((ITEMS[id] || {}).resistPm, k), 0);

export function changesOf(item, hero, slot) {
  const now = hero.eq, then = setAfter(item, hero, slot).eq, own = keysOf(hero), out = [];
  const add = (key, delta, main) => { const d = round(delta); if (d) out.push({ key, delta: d, main }); };
  /* five pieces of one tier and weight give Critical Chance (core/combat.js armorSetBonus): the piece that breaks a set gives it up (gear check G5) */
  const setCrit = (eq) => (armorSetBonus(eq, ITEMS) || { critB: 0 }).critB;
  for (const k of STAT_KEYS) add(k, (k === 'defB' ? defenseIn(then, hero, slot, item) - defenseIn(now, hero) : sumOf(then, k) - sumOf(now, k)) + (k === 'critB' ? setCrit(then) - setCrit(now) : 0), own.includes(k));
  const w0 = armourWeights(now, ITEMS), w1 = armourWeights(then, ITEMS);
  add('hp', maxHpFor(hero.level, w1.heavy) - maxHpFor(hero.level, w0.heavy), own.includes('hp'));
  add('mana', maxManaFor(hero.level, w1.light) - maxManaFor(hero.level, w0.light), own.includes('mana'));
  for (const k of HERO_RESIST_KEYS) add('resistPm.' + k, resistOf(then, k) - resistOf(now, k), true);
  const b0 = baneIndex(now, ITEMS), b1 = baneIndex(then, ITEMS);
  for (const c of BANE_CLASSES) add('bane.' + c, (banePctOf(baneMultFor(c, b1)) - banePctOf(baneMultFor(c, b0))) / 100, hero.role !== 'healer');
  /* a jewelry perk counts once a hero, the larger one (jewelPerksOf): it moves only when the set's best of it does. Equip Upgrades never gives one up for any role,
     so it decides here too, and it leads its row (2026-12-25: a ring that cost a hero Surge read as an Upgrade, and said nothing of Surge) */
  const p0 = jewelPerksOf(now, ITEMS) || {}, p1 = jewelPerksOf(then, ITEMS) || {};
  for (const p of Object.keys(JEWEL_PERKS)) add('perk.' + p, ((p1[p] || 0) - (p0[p] || 0)) / 1000, true);
  const at = (r) => (r.key.startsWith('perk.') ? -1 : own.includes(r.key) ? own.indexOf(r.key) : own.length);
  return out.sort((a, b) => Number(b.main) - Number(a.main) || at(a) - at(b));
}

/* does a Trait do anything for this hero? `others`: the Traits of what stays worn */
function helps(tr, hero, others, eq) {
  const u = traitUse(tr.id);
  return !!u && !others.some((o) => o.id && traitCovered(tr, o)) && traitHelps(tr.id, hero.role)
    && traitPlays(tr.id, eq, { ...hero.party, signatures: others.map((o) => o.signature) });
}
const seatOf = (tr) => (tr.signature ? ((SIGNATURES[tr.signature] || {}).best || {}).seat || null : traitSeat(tr.id));
/* CAN THE WORN SET PLAY THIS SIGNATURE (gear check 2026-12-23 G4: by seat alone, Riverstone Earrings helped a Tank with no Water heal and Pikeman's Gauntlets a
   hatchet hero with no Flame Strike)? Its moves and rune spells must be ones the weapon's discipline holds; a rule that names none helps everyone. */
function plays(s, eq) {
  if (!s) return false;
  const has = disciplineAbilities(disciplineOf(wornRoleKey(eq, ITEMS))).map((id) => ABILITIES[id]);
  /* a rule that names an ability is the weapon's own in that place too (data/abilities.js isMove); an `itself` rule is that ability alone */
  const move = (id, itself) => !id || has.some((a) => (itself ? a.id === id : isMove(a.id, id)));
  const runes = (family, of) => has.filter((a) => a.rune && (ITEMS[a.rune] || {}).family === family && (of === 'heal' ? a.lane === 'heal' : of === 'shell' ? a.shieldPm > 0 : true));
  const rune = (family, of) => !family || runes(family, of).length > 0;
  /* a rule that starts from one element and pays in another (Stoker's Ring) needs both on one bar: a Bow's Flame Volley and Rime Volley are a pair, so it holds one */
  const both = (r) => !r.family || !s.family || r.family === s.family || runes(r.family, r.on).some((a) => runes(s.family).some((b) => !rivalsOf(a.id).includes(b.id)));
  const saves = s.saves || {}, raise = s.raise || {};
  /* one rule the hero can play is enough: Bannerman's Pavise hears a Challenge or a Pinning Throw. */
  /* "when a shield you cast breaks" names no ability: any shield cast will do, and `move` is only the picture it is drawn with (Grave Guard's Mail) */
  const starts = s.reacts.some((r) => r.on === 'shield_break' && !r.of) ? has.some((a) => a.shieldPm > 0)
    : s.reacts.length ? s.reacts.some((r) => move(r.of || s.move, r.itself) && move(r.move)) : move(s.move);
  return starts && s.reacts.every((r) => rune(r.family, r.on) && both(r))
    && rune(s.family, s.reacts.some((r) => r.on === 'heal') ? 'heal' : raise.of) && move(saves.of) && (!saves.ammo || has.some((a) => a.disciplines.includes('ranged') && !a.universal))
    && (!s.costs || s.costs.of !== 'spell' || has.some((a) => a.rune));
}
/* a Signature's rule as a Trait row */
const traitsOf = (it) => (it ? it.traits.map((tr) => ({ id: tr.id, rank: tr.rank })).concat(it.signature ? [{ id: null, rank: 1, signature: it.signature }] : []) : []);
const used = (tr, hero, others, eq) => (tr.signature ? plays(SIGNATURES[tr.signature], eq) : helps(tr, hero, others, eq));
const beats = (tr, list) => !list.some((o) => (tr.signature ? o.signature === tr.signature : o.id === tr.id && o.rank >= tr.rank));

/** The other Traits an open ground gives that never stack with Trait `id` (one key, traits.js), by the server's own rule: only the higher rank counts. */
export function stackMates(id) {
  const u = traitUse(id);
  return u ? traitSlots().flatMap(slotTraits).filter((x) => x !== id && traitUse(x).key === u.key) : [];
}
/** What already takes Trait `id`'s place once `item` is worn by the hero of `row` (rowsFor's): { id, item, hero } of a piece that stays worn, or for a Trait
 *  that counts once a party the copy another of `rows` wears (`hero`, else null). null when nothing does. */
export function stackClash(id, item, row, rows = []) {
  const u = traitUse(id);
  if (!u || !row || !row.slot || row.need) return null;
  const find = (hero, slots, ok) => slots.map((k) => ({ it: wornIn(hero, k) })).flatMap(({ it }) => (it ? it.traits.map((tr) => ({ id: tr.id, rank: tr.rank, item: it })) : [])).find((x) => ok(traitUse(x.id) || {}));
  const mine = find(row.hero, Object.keys(setAfter(item, row.hero, row.slot).eq).filter((k) => k !== row.slot), (o) => o.key === u.key);
  if (mine) return { ...mine, hero: null };
  for (const r of u.party ? rows : []) {
    const x = r.hero.slot === row.hero.slot ? null : find(r.hero, Object.keys(r.hero.eq), (o) => o.party && o.key === u.key);
    if (x) return { ...x, hero: r.hero };
  }
  return null;
}

/** The requirement this hero does not meet, { req, level, have }, or null (an unknown number is never claimed). */
export function unmetOf(id, hero) {
  const it = ITEMS[id];
  if (!it || !it.reqSkill || !(it.reqLv > 1)) return null;
  const have = reqHave(it.reqSkill, hero.skills, hero.level);
  return have !== null && have < it.reqLv ? { req: it.reqSkill, level: it.reqLv, have } : null;
}

/** What the ammo `id` adds to its hero's damage, 0.043 for +4.3%: the steps the fight reads (data/amount.js ammoSteps), never the catalogue's Strength, which no
    ground's fight reads any more (gear check 2026-12-23: Iron Arrows over Mithril read as an Upgrade and hit 2.8% softer). None loaded, or the free rung: 0. */
export const ammoDamage = (id) => (id ? round(ratioAt(ammoStepsOf(id)) - 1) : 0);

/* ANOTHER ROLE'S ARMOR IS NEVER AN UPGRADE (Tyler 2026-12-25: his tank was led to a Rare Apprentice Robe Bottom over Fine Bronze Platelegs, for 7 item Levels
   and a Trait that raises healing). True for armor of a weight the hero's role does not wear, over a piece of its own weight or with one in its bag it can put
   on. Over a bare slot with nothing better at hand it is judged on its numbers. */
function offRole(item, hero, worn) {
  if (!offRoleWeight(item.id, hero.role, hero.eq.weapon)) return false;
  return (!!worn && !offRoleWeight(worn.id, hero.role, hero.eq.weapon))
    || (hero.bag || []).some((r) => ITEMS[r.id] && ITEMS[r.id].slot === ITEMS[item.id].slot && !offRoleWeight(r.id, hero.role, hero.eq.weapon) && !unmetOf(r.id, hero));
}

/* ANOTHER KIND OF WEAPON IS THE PLAYER'S OWN PICK (a player's report, 2026-12-28: a tank went from sword and shield to a wand on one press of Equip). Equip Upgrades never
   changes the kind (upgrade-pick.js sameHands), so no screen recommends one either: with better numbers it is a Trade-off, never an Upgrade
   (play review 2026-12-29: a club read Upgrade for a scythe hero). Empty hands have no kind to keep. */
const otherArm = (item, slot, worn) => slot === 'weapon' && !!worn && roleWeaponOf(ITEMS[item.id]) !== roleWeaponOf(ITEMS[worn.id]);

/** May a screen lead the player to put this on, its press lit? A Trade-off only when it gives more than it costs and is armor of the hero's own weight; never another role
    or another kind of weapon. */
export const ledTo = (row) => !!row && !row.offRole && !row.otherArm && row.verdict !== 'build' && !(row.score < 0);
/** The hero's role before and after, when putting it on changes it to another, else null: such a press asks first. */
export const roleMove = (row) => (row && row.verdict === 'build' && row.role && row.hero.role ? { from: row.hero.role, to: row.role } : null);

export function verdictFor(item, hero, at = null) {
  const slot = at || slotFor(item, hero), worn = slot ? wornIn(hero, slot) : null;
  const row = { hero, slot, worn, off: null, freed: false, changes: [], gain: [], lost: [], levels: 0, score: 0, verdict: 'cannot', need: null, ammo: false, copy: false, offRole: false, otherArm: false, role: hero.role };
  if (item.worn && item.worn.hero === hero.slot) { row.verdict = 'worn'; return row; }
  row.need = unmetOf(item.id, hero);
  if (!slot || row.need) return row;
  if (slot === 'ammo') {
    const it = ITEMS[item.id], fits = (hero.role && shootsItem(hero.role, it, shotArmOf(ITEMS[hero.eq.weapon]))) || (honeOf({ ammo: item.id }, ITEMS) === item.id && (hero.role === 'tank' || hero.role === 'melee_dps'));
    row.ammo = !fits;
    if (!fits || hero.eq.ammo === item.id) { if (fits) row.verdict = 'worn'; return row; }
    row.changes = [{ key: 'damage', delta: round(ammoDamage(item.id) - ammoDamage(hero.eq.ammo)), main: true }].filter((c) => c.delta);
    return judge(row);
  }
  if (!item.piece && !(hero.pieces[slot] && hero.pieces[slot].base === hero.eq[slot]) && hero.eq[slot] === item.id) { row.verdict = 'same'; row.copy = true; return row; }
  /* a set with no weapon says no role: the server's stands, and only a weapon that comes off changes it */
  const after = setAfter(item, hero, slot), role = roleOfSet(after.eq) || (roleOfSet(hero.eq) ? null : hero.role);
  row.offRole = offRole(item, hero, worn);
  row.otherArm = otherArm(item, slot, worn);
  row.off = after.off.length ? wornIn(hero, after.off[0]) : null;
  /* a two-handed weapon counts for both hands (gear check G13: an iron sword over a maul read as an Upgrade) */
  row.freed = slot === 'weapon' && !!worn && (ITEMS[worn.id] || {}).twoHanded === true && ITEMS[item.id].twoHanded !== true && !after.eq.shield;
  row.changes = changesOf(item, hero, slot);
  /* a rarity's item Levels stand in no attribute but armor's Defense: where the two pieces' differ, the whole step in item Level is said and weighed beside them */
  if (item.plus !== (worn ? worn.plus : 0)) row.levels = item.il - (worn ? worn.il : 0);
  const stays = Object.keys(after.eq).filter((k) => k !== slot).flatMap((k) => traitsOf(wornIn(hero, k)));
  const mine = traitsOf(item), theirs = traitsOf(worn).concat(traitsOf(row.off));
  /* what is gained is read in the set it comes to, what is lost in the set it leaves */
  const mark = (eq) => (tr) => Object.assign({ used: used(tr, hero, stays, eq) }, tr);
  row.gain = mine.filter((tr) => beats(tr, theirs)).map(mark(after.eq));
  row.lost = theirs.filter((tr) => beats(tr, mine)).map(mark(hero.eq));
  if (role !== hero.role) { row.verdict = 'build'; row.role = role; return row; }
  return judge(row);
}

/* `row` with its verdict and score, from the role's own numbers and the Traits the hero can use */
function judge(row) {
  const main = row.changes.filter((c) => c.main), up = main.some((c) => c.delta > 0) || row.levels > 0 || row.gain.some((tr) => tr.used), down = main.some((c) => c.delta < 0) || row.levels < 0 || row.lost.some((tr) => tr.used) || row.freed;
  row.score = row.levels + main.reduce((n, c) => n + c.delta * weighOf(c.key), 0)
    + row.gain.reduce((n, tr) => n + (!tr.used ? 0 : seatOf(tr) === row.hero.role ? SEAT_TRAIT : USED_TRAIT), 0);
  row.verdict = up && (down || row.offRole || row.otherArm) ? 'tradeoff' : up ? 'upgrade' : down ? 'downgrade' : 'same';
  return row;
}

export function verdictsFor(item, heroes) {
  const out = (heroes || []).filter(Boolean).map((h) => verdictFor(item, h));
  if (out.length && out[0].slot === 'ammo') return out;
  /* a Signature is Recommended only to a hero whose weapon plays it; for the rest its numbers stay a plain Upgrade (Riverstone Earrings, a Water heal's, for a hammer hero: played 2026-12-25) */
  const best = out.filter((r) => r.verdict === 'upgrade' && !r.otherArm && !r.gain.some((tr) => tr.signature && !tr.used)).sort((a, b) => b.score - a.score)[0];
  if (best) best.verdict = 'best';
  return out;
}

/** Every open hero of the account over one item, in slot order. `x`: a catalogue id or a Rare; `heroes`: its CharacterSessions; `worn`: itemOf's. */
export function rowsFor(x, heroes, worn = null) {
  return verdictsFor(itemOf(x, worn), (heroes || []).filter((c) => c && c.status !== 'closed').sort((a, b) => a.slot - b.slot).map(heroFacts));
}

/** The hero `x` is Recommended for, in piece-suits.js's shape ({ cs, name, mine: it is the `viewed` one }) with the `slot` it goes in, or null when it is an Upgrade for nobody. */
export function bestHero(x, heroes, viewed) {
  const row = rowsFor(x, heroes).find((r) => r.verdict === 'best');
  return row ? { cs: row.hero.cs, name: row.hero.name, mine: row.hero.cs === viewed, slot: row.slot } : null;
}
