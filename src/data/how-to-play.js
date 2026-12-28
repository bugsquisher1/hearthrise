// ════════════════════════════════════════════════════════════════════════
// src/data/how-to-play.js — WHAT A NEWCOMER MUST BE TOLD, IN PLAIN WORDS.
//
// Tyler 2026-10-22: "Assume they've never played Tibia, Huntera, or any other
// AFK game" and "the new player experience should explain the different combat
// styles ... and how they are chosen", and that a player can run several heroes
// and party them. The designer's fresh-hero play (PRIORITY_BOARD 2026-10-22)
// found a newcomer learns the weapon rule only by hovering a bow 13 minutes in,
// and is never told the hero keeps hunting with the game closed.
//
// HOW_YOU_FIGHT  the five ways to fight, one row each, in the order the hero
//                creation step shows them (src/app/hero-create.js). No class is
//                picked: the WEAPON held sets the role (src/data/hunt-roles.js
//                WEAPON_ROLES, the one weapon -> role source; validate() holds
//                every row to it), so the row names the starter weapons that play it.
// HELP_NOTES     the Settings > Help page (src/data/settings.js, type 'note'):
//                one short heading and one or two sentences each, searchable.
//
// No number is restated that the game holds elsewhere except the ruled ones
// (the stamina day, 4 heroes at once, one hero first and its recruits before the first hunt); copy only. Every line is held to what the game
// does now (QA pass 15: Help said a hunt stops a job, crafting uses the bag and all 4 slots open from the start, none of it true). The armor
// weights' words and numbers are read from src/data/armour-weights.js, the
// death's share and hours from src/data/hunt-sessions.js DEATH_XP_LOSS and DEATH_HOURS, the Blessing's free Level from
// src/data/blessings.js BLESSING (lane/level-costs: one Blessing).
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { ITEMS } from './items.js';
import { HUNT_ROLES, roleForWeapon, roleKeyOf } from './hunt-roles.js';
import { STARTER_SETS, START_CURRENCY } from './start-kit.js';
import { CHARGE_SHEAF } from './supply-basics.js';
import { WEIGHT_ORDER, weightSentence } from './armour-weights.js';
import { DEATH_XP_LOSS, DEATH_HOURS } from './hunt-sessions.js';
import { BLESSING } from './blessings.js';
import { STAMINA_MAX_MS } from './hunt-sessions.js';
import { RULED } from './time-blocks.js';
import { DEPTHS, FALLEN } from './danger.js';
import { ROAD_RULES } from './roads.js';
import { TALENT_RESET } from './talent-reset.js';
import { RECRUITS } from './recruits.js';

const style = (id, role, weapons, name, does, uses) => Object.freeze({ id, role, weapons: Object.freeze(weapons), name, does, uses });

/* The rule above the cards as rows (CLAUDE.md §11): [label key, value key] in src/data/text/heroes.js; the purse is the kit's number */
export const HOW_YOU_FIGHT_ROWS = Object.freeze([['class', 'class_none'], ['role', 'role_by'], ['swap', 'swap_when']]);   // heroes.create_<k>
export const START_GOLD = START_CURRENCY.gold;

/* ── THE WEAPON PICK AT CREATION (GR-24; designer ruling D-1, review/05-designer-rulings.md sections 1.2 and 1.5) ──
   One card for each STARTER_SETS row (a new way to fight is one more row there and here). `does` and `uses` say what the way
   does and what it spends. `mark`: the Club is the "Good first hero". `tag`: an honest line of the way's own, none today: every
   account hunts as a four, so "Best in a party. Slow alone." under Sword and shield and Staff described a hero nobody plays
   (blind newcomer audit v0.3.10). `cost`: the D-1 cost line. The wand's {gold} is C1's net gold to Level 5, rounded to 25,
   100 until C1 reads (PLAYED once: 251 gold spent on runes and drinks against 146 earned), and {purse} the account kit's gold. */
/** @param {string} set @param {string} name @param {string} does @param {string} uses @param {{ tag?: string, mark?: string, cost?: string }} [more] */
/* `uses` is null where the way spends nothing of its own: every hero eats food, so "Uses food" on every card set nothing apart (Tyler's
   playtest 2026-12-06; tests/hero-creation.mjs H-C8). It names only what a way alone spends: arrows, mana and drinks. */
const pick = (set, name, does, uses, more = {}) => Object.freeze({ set, name, does, uses: uses || null, tag: more.tag || null, mark: more.mark || null, cost: more.cost || null });
export const STARTER_PICKS = Object.freeze([
  pick('tank', 'Sword and Shield', 'Holds monsters off the party', null),
  /* the two up-close ways read apart (audit 2026-11-29 R-20: both cards said "Hits hardest, up close", and the Hatchets card named runes, which
     fuel spells only: src/data/hunt-roles.js SHOT_SKILL). Their own disciplines (src/data/abilities.js): two axes bleed, the club crushes. */
  pick('dual_axes', 'Hatchets', 'Up close, blows that bleed', null),
  pick('club', 'Club', 'Up close, heavy crushing blows', null, { mark: 'Recommended' }),
  pick('scythe', 'Scythe', 'Pulls monsters in and cuts them down up close', null),
  pick('javelin', 'Javelin and Shield', 'Throws from medium range, hard to kill', null),
  pick('ranger', 'Bow and Crossbow', 'Shoots from range', 'Free Bronze Arrows and Bolts'),
  /* the old line's "costs about 100 gold more than it earns" was a stub never measured on the wage (kit 0.2 to 0.3 of pay, 12-targets); no
     number is said until one is measured */
  pick('mage', 'Wand and Spellbook', 'Casts spells', 'Uses mana and drinks', {
    cost: 'Fireball uses Fire runes and some mana. Make runes in town, or buy them as you cast. A store rune is ' + CHARGE_SHEAF + ' casts.' }),
  pick('grimoire', 'Grimoire', 'Curses monsters from the back row', 'Uses mana and Poison runes', {
    cost: 'Curses use Poison runes and some mana. Make runes in town, or buy them as you cast. Each store rune lasts for ' + CHARGE_SHEAF + ' casts.' }),
  pick('spirit_blades', 'Spirit Blades', 'Three blades circle you and cut up close', 'Uses mana and Fire runes', {
    cost: 'Burning Blades uses Fire runes and some mana. Make runes in town, or buy them as you cast. Each store rune lasts for ' + CHARGE_SHEAF + ' casts.' }),
  pick('healer', 'Staff', 'Heals the party', 'Uses mana and drinks', {
    /* its heals are Water rune spells (abilities.js greater_mend); said like the wand's, never a bare "Uses runes" beside "Uses mana" (QA pass 8).
       THE KIT IS CRAFTED (20-v030-the-roads.md 1.4): runes are made in town, the store's the fallback a hunt buys as it casts */
    cost: 'Heals use Water runes and some mana. Make runes in town, or buy them as you cast. A store rune is ' + CHARGE_SHEAF + ' heals.' }),
]);
/* Heroes two to four are RECRUITS (Tyler RD-Q6 a, 2026-11-22): their jobs are src/data/recruits.js RECRUITS.jobs, the server's to pick. */

export const HOW_YOU_FIGHT = Object.freeze([
  style('hold', 'tank', ['practice_sword', 'practice_shield'], 'Sword and Shield',
    'Holds monsters off the party', null),
  /* Each name says the weapons the hero holds, by their item names (fresh-account play 11-13: this said "Two axes or a hammer"
     while the bag tip said "Hatchets or a club" over Practice Hatchets and a Practice Club). Ruling 4 (10-24) names the crush
     family Hammer; the starter item is still a Club, so the item's name wins here until the item is renamed. */
  style('hit', 'melee_dps', ['practice_hatchets', 'practice_club'], 'Hatchets or Club',
    'Hits hardest, up close', null),
  style('pull', 'melee_dps', ['practice_scythe'], 'Scythe',
    'Pulls monsters in and cuts them down up close', null),
  style('throw', 'skirmisher', ['practice_javelin', 'practice_shield'], 'Javelin and Shield',
    'Throws from medium range, hard to kill', null),
  style('shoot', 'ranger', ['practice_bow', 'practice_crossbow'], 'Bow or Crossbow',
    'Shoots from range', 'Free Bronze Arrows and Bolts'),
  style('cast', 'mage', ['practice_wand', 'practice_spellbook'], 'Wand and Spellbook',
    'Casts spells', 'Uses mana and drinks'),
  style('curse', 'mage', ['practice_grimoire'], 'Grimoire',
    'Curses monsters from the back row', 'Uses mana and Poison runes'),
  style('circle', 'melee_dps', ['practice_spirit_blades'], 'Spirit Blades',
    'Three blades circle you and cut up close', 'Uses mana and Fire runes'),
  style('heal', 'healer', ['practice_staff'], 'Staff',
    'Heals the party', 'Uses mana and drinks'),
]);

const note = (id, label, text) => Object.freeze({ id, label, text });

export const HELP_NOTES = Object.freeze([
  /* Each line is one short sentence a person would say (Tyler 2026-12-19: no "Label: fragment" telegrams, no arrow trails). */
  note('idle', 'Auto-fight',
    'Pick a hunt and your hero walks, fights and loots on its own.\nThe Action Bar decides what your hero uses and when.'),
  note('away', 'Offline hunting',
    'Hunts keep running with the game closed.\nA hunt ends when you run out of stamina, die, can\'t pay for supplies, or press Leave hunt.'),
  note('stamina', 'Stamina',
    'Hunting uses one minute of stamina a minute.\nOutside a hunt it refills just as fast, even offline.\nYou can hold up to ' + STAMINA_MAX_MS.free / 3600000
    + ' hours, or ' + STAMINA_MAX_MS.premium / 3600000 + ' with premium.\nA hunting block adds ' + RULED.hunt.blockMin / 60 + ' hours, and you can buy '
    + RULED.hunt.perDay + ' a day.'),
  note('depth', 'Depth and Risk',
    'Every ground has ' + DEPTHS + ' Depths. Your party goes deeper by itself while fights go well.\nIt backs off when a fight gets too close.\nEach Depth has tougher monsters and gives more XP, gold and loot.\n'
    + 'You set a Risk for each ground: Careful, Steady or Bold.\nSteady is the default.\nBold goes deeper for better rewards, past Depth ' + DEPTHS + ', and it\'s the only Risk where you can die.'),
  note('talents', 'Talents',
    'Each Level from Level ' + ROAD_RULES.opensAt + ' to ' + ROAD_RULES.steadyTo + ' grants 1 Talent Point, either a Tree Point or a Hearth Point. Later points come less often.\nTree Points go to the 3 Talent Trees of your weapon type. Hearth Points raise the 6 attributes every hero has.\n'
    + 'Auto-Allocate spends points on the Talent Tree you choose first, then on the other Trees, even while the game is closed.\nTalents can be reset in town, free until Level ' + TALENT_RESET.freeUntilLevel + '.'),
  note('weapon', 'Weapons and styles',
    'There are no classes. Your weapon sets how you fight.\nA sword and shield keep monsters on you.\nHatchets or a club hit hard up close.\nA scythe pulls monsters in and cuts them down.\nA bow or crossbow shoots from range.\nA javelin and shield attack from medium range and take hits well.\nA wand and spellbook cast spells.\nA grimoire curses monsters.\nSpirit Blades circle you and cut monsters up close.\nA staff heals.\nTo switch, equip another weapon from your bag.'),
  note('supplies', 'Food and drink',
    'Food heals and drink restores mana.\nSupplies you carry are used first and cost nothing.\nStore supplies cost gold each time you use one, and the hunt ends when your gold runs out.\nFor raw fish and meat, press Cook in your bag to open its Cooking job.'),
  note('bar', 'Action Bar',
    'Each slot holds one spell, food or drink, with up to 3 conditions.\nThe first slot that can fire, fires.\nPut your most important slot first.'),
  note('loot', 'Selling and keeping loot',
    'Loot goes into your bag as it drops.\nMaterials are used in recipes, the House and Tempering.\nIn the Shop, the Sell All Junk button sells all your junk in one press.\nThe Sell Spare Gear button sells armor and weapons that are now too weak for you, but never equipped or Rare items.\nChoose Sell or Deposit once in an item\'s menu to set its loot rule.\nIn town, the Apply Loot Rules button carries out every rule in one press.'),
  note('gold', 'Gold',
    'Store supplies cost gold as you use them.\nThe Shop sells starter weapons, gloves, belts, capes, jewelry and seeds.\nServices sells stamina and Blessings.'),
  note('armour', 'Armor and Defense',
    'Defense only rises while you wear armor, from the blows you take.\nMonsters drop helmets, bodies, legs and boots.\nThe Shop sells gloves and belts.\n'
    + WEIGHT_ORDER.map(weightSentence).join('\n') + '\nYou can mix weights freely and wear any piece at its Level.'),
  note('farm', 'Farm',
    'Open the Farm (J) and plant a seed in an empty plot.\nYour starting kit has turnip seeds.\nCrops grow while you hunt or are offline.\nWatering makes a crop grow twice as fast for 2 hours.\nThe Harvest and replant button plants the same crop again.\nThe Harvest only button leaves the plot empty.\nSome crops grow back after a harvest.'),
  note('levels', 'Level and skills',
    'Every kill earns Level XP.\nEach Level gives you more health and mana.\nEach piece of gear has a Level you must reach to wear it.\nArrows, whetstones and runes need their own skill instead.\nCombat skills rise as you use them.\nLevels have no cap.'),
  note('town', 'Work in town',
    'Between hunts, your heroes can gather, farm and craft in town.\nOpen Work (G), press a skill, then a job.\nJobs keep going while you\'re offline.\nCrafting uses materials from your bag first, then Storage.\nWhat you make goes to Storage.\nStop a job before you start a hunt.\nWhen the hunt ends, your hero can go back to the job, wait or train.'),
  note('heroes', 'Several heroes',
    'You start with one hero.\n' + RECRUITS.count + ' more join before the first hunt.\nAll ' + (RECRUITS.count + 1) + ' heroes play at once.\nYour own heroes join your party right away.'),
  note('death', 'Death',
    'You can only die on Bold. On Careful and Steady, your party retreats first.\nWhen a hero dies, that hero returns to town. After ' + FALLEN.backS / 60 + ' minutes, that hero returns to the hunt. In a party, the others hunt on Steady until then.\nYou lose ' + Math.round(DEATH_XP_LOSS * 100) + '% of your Level XP, at most ' + DEATH_HOURS + ' hours of progress, and that can drop you a Level.\nA Blessing cuts that loss. Get one in the Shop, under Services. It\'s free below Level ' + BLESSING.freeUntilLevel + '.'),
]);

/** Every problem with the tables, as strings. Empty = valid. */
export function validate() {
  const out = [];
  const roles = new Set();
  const named = new Set();
  for (const r of HOW_YOU_FIGHT) {
    if (!HUNT_ROLES[r.role]) out.push(r.id + ': role ' + r.role + ' is not in hunt-roles.js');
    roles.add(r.role);
    /* the row's off-hand (a shield or a spellbook), worn beside each of its weapons: the SHIELD makes the tank */
    const off = r.weapons.map((w) => ITEMS[w]).find((it) => it && it.slot === 'shield') || null;
    for (const w of r.weapons) {
      named.add(w);
      const it = ITEMS[w];
      if (!it) { out.push(r.id + ': ' + w + ' is not in items.js'); continue; }
      /* The row's weapon, with the row's off-hand, plays the row's role, by the ONE weapon -> role table. */
      const plays = roleForWeapon(roleKeyOf(it, off));
      if (it.slot === 'weapon' && plays !== r.role) out.push(r.id + ': ' + w + ' plays ' + plays + ', not ' + r.role);
    }
    if (!r.name || !r.does) out.push(r.id + ': a style needs a name and what it does');
  }
  for (const role of Object.keys(HUNT_ROLES)) if (!roles.has(role)) out.push('role ' + role + ' has no how-you-fight row');
  /* Every starter weapon the kit hands out is explained by some row. */
  for (const ids of Object.values(STARTER_SETS)) for (const id of ids) if (!named.has(id)) out.push('starter weapon ' + id + ' is in no how-you-fight row');
  /* the pick: one card for each starter set and no other, every pre-filled pick a card, and one healer among them */
  const picks = STARTER_PICKS.map((r) => r.set);
  if (picks.slice().sort().join() !== Object.keys(STARTER_SETS).sort().join()) out.push('the weapon pick cards are not the STARTER_SETS rows: ' + picks.join(', '));
  for (const r of STARTER_PICKS) if (!r.name || !r.does) out.push('pick ' + r.set + ': a card needs a name and what it does');
  /* audit 2026-11-29 R-20: each card reads as its own way (no two say the same), runes only on a card whose weapon casts (a rune fuels spells
     only), and the starting gold on no card (it is every way's: START_GOLD_LINE, said once) */
  const said = new Map();
  for (const r of STARTER_PICKS) {
    const line = r.uses ? r.does + ' · ' + r.uses : r.does;
    if (said.has(line)) out.push('pick ' + r.set + ' reads the same as ' + said.get(line) + ': ' + line);
    said.set(line, r.set);
    const casts = (STARTER_SETS[r.set] || []).some((id) => ITEMS[id] && ITEMS[id].weaponType === 'magic');
    if (!casts && /\brunes?\b/i.test([r.does, r.uses, r.tag, r.cost].join(' '))) out.push('pick ' + r.set + ' names runes, and its weapon casts no spell');
    if (/\bgold\b/i.test([r.does, r.uses, r.tag, r.cost].join(' '))) out.push('pick ' + r.set + ' says the starting gold, which is every way\'s');
  }
  const ids = new Set();
  for (const n of HELP_NOTES) {
    if (ids.has(n.id)) out.push('help note ' + n.id + ': duplicate');
    ids.add(n.id);
    if (!n.label || !n.text) out.push('help note ' + n.id + ': needs a label and a text');
  }
  return out;
}
