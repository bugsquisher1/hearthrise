// ════════════════════════════════════════════════════════════════════════
// src/shell/upgrade-plan.js — "EQUIP UPGRADES": WHAT ONE PRESS WOULD PUT ON, IN WORDS.
// THE PICK IS src/core/upgrade-pick.js (designer D-2, lane/c-company: the server's Start wears the same pick); this file words it (each
// pick's gains and costs, a tie's sentence) and keeps upgradePlan's shape for the Inventory, the Shop, Next buy and the end card.
//
// PURE (no DOM). A new hero buys gloves and a belt and may never wear them
// (gold-sinks designer + the 10-22 playtest: four menus per piece). This picks,
// from the server's bag, every piece that is STRICTLY BETTER for the hero's
// current way of fighting, and the Inventory and the Shop send the picks as
// ONE `equip` intent (the engine applies a multi-slot delta atomically; the
// server re-checks slot, requirement and ownership under the lock).
//
// WHAT "BETTER" MEANS (the same pure core every fight is priced by):
//   the style        src/core/member.js loadoutOf: the worn weapon's family picks
//                    which accuracy and damage fields count (Melee atkB/strB,
//                    Ranged rangeAtkB/rangeStrB, Magic magicAtkB/magicStrB)
//   the numbers      those two sums, worn defence and critical chance (with the
//                    armour-set bonus, combat.js), max health and max mana
//                    (src/core/vitals.js: armour weight against the Level)
//   strictly better  no number lower and at least one higher, over the WHOLE worn
//                    set (so breaking a set bonus or a -1 accuracy penalty counts)
//   a free Rare      goes on for its Trait and its Item Levels (Tyler 2026-12-27: 44 loose Rares on live beat the worn piece by the engine's own steps and
//                    were refused for one plain number): more steps than the slot's is enough, what falls is said beside what it adds (`costs`), and a perk,
//                    a +skill, a bane or a resistance that plays is never given up for it (upgrade-pick.js keepsRest). A Trait another slot already
//                    wears at its rank counts for nothing (counted)
//   jewelry perks    a crafted piece's perks (src/data/jewelry.js) are numbers too, as the
//                    worn set plays them (combat.js jewelPerksOf: each perk once, the largest
//                    worn): a Follow-through ring beats a plain one, a second Keen ring beside
//                    a Keen ring adds nothing, and Keen against Surge is the player's pick
//                    (played 2026-11-09: a plain Banded Signet stayed on over a perked one)
//   a bane           a weapon's damage against one monster kind (src/core/bane.js, the engine's clamped
//                    multiplier) is a number too: gaining one is a plus, losing one blocks the pick, so a
//                    better blade of the family goes on and a worn bane is never traded away unseen
//                    (designer re-read 2026-11-11: Level 16 with the Practice Sword and 6 Bramble Blades);
//                    a plain weapon that beats the worn bane on every number is a CHOICE the line says,
//                    never a swap (designer small call 2, 2026-11-11: tradeOf below).
//                    A BANE COUNTS ONLY WHERE IT WINS (audit 2026-11-15 F15: a Level 55 hero kept the Level 15 Bramble
//                    Blade over 40 Mithril Swords, told "each piece is better at something", and died twice at the
//                    Barrows, where nothing is a plant): two sets whose banes differ are compared by the blow each
//                    lands (the engine's own accuracy x largest hit, combat.js playerCombatRolls, on the server's
//                    skills) on every monster of that kind living on an open ground whose Level band holds the hero's
//                    Level. No such monster, or the plain piece lands more on each: the bane is not a reason, and the
//                    bigger numbers go on
//   a resistance     a worn set's resistance (`resistPm` on its pieces, as the engine resolves and caps it: combat.js equipmentStats,
//                    elements.js resistProfile; an element, and `physical` once lane/c-krell-uniques' Banded Legguards land) is
//                    a number too, WEIGHED THE SAME LEVEL-BAND WAY AS A BANE (lane/a-next-steps): it counts only where a monster
//                    on an open ground whose band holds the hero's Level deals that damage (its swing is physical, each of its
//                    spells its own element: monster-spells.js castsOf, what the engine plays). Gaining one there is a plus;
//                    losing one there is the player's call, said (tradeOf: "Iron Platelegs adds +4 Defense, and Bronze
//                    Platelegs cuts fire damage by 10%"); a resistance against what nothing in range deals is no reason
//   a tier step      a higher material tier of the weight worn is judged with the
//                    set bonus left out of both sides, and the line says which set
//                    bonus it ends (designer ruling 2026-10-31, played: Marlow, Level
//                    16 in a full Bronze plate set, wore none of ten Iron Platebodies,
//                    because each one alone broke the set's +1% critical chance). The
//                    set rewards finishing a tier; it never holds a hero below one.
//   the weapon       only for a better one of the SAME FAMILY in the same grip, which sets the
//                    same style and role (designer ruling 2026-11-03; blind panel: a sword
//                    hero wore the Practice Sword for 19 hunted hours over eight Iron Swords)
//   a role           is dressed in its own weight (upgrade-pick.js dressWeight; Tyler 2026-12-23), whatever weight Tamsin pays in:
//                    "the chosen weight" and "chosen at Tamsin's" below read as the role's
// WHAT IT NEVER DOES (the decisions, 2026-10-22):
//   · never changes the style: never another weapon family, never a weapon into empty
//     hands, never a piece into an empty off-hand, never the ammo: the hands set the style
//     and the role (ruling 2026-10-16) and the player picks every supply (ruling 2026-10-21).
//     A WORN off-hand takes a better one of its own kind (a shield for a shield, a spellbook
//     for a spellbook of its discipline; audit 2026-11-15 F8: a Level 31 tank still held the
//     Practice Shield over better shields), the same rule as the weapon's family: the role never moves
//   · never moves a worn armor piece to another weight but the one chosen at Tamsin's, nor takes
//     off one carrying an effect the numbers do not price (an away effect); it fills EMPTY slots
//     first, then upgrades worn ones. THE WEIGHT RULE (weightFits; designer ruling 2b of 2026-11-18,
//     the full-game audit's A11, undoing the 139 audit's B6): a bare armor slot takes the best piece
//     that beats bare in ANY weight; a worn piece OFF the chosen weight takes only a piece of that
//     weight of the same tier or higher (the weight was chosen once and isn't asked again), even
//     where it beats the worn one on no number; any other worn piece only a better one of its own
//   · never picks a piece the server's skills say the hero cannot wear yet
//     (unknown skills read as "cannot", the safe side)
//   · never puts on a stack the player locked
//   · ...but a practice weapon worn never waits on a tie: the best of the pieces that beat it goes on (pastPractice)
//   · never breaks a tie on a WORN slot for the player: when two pieces for one slot trade off
//     (a Trait, a perk, a bane or a resistance on either side), the slot is left and named in `choices`;
//     two plain pieces equal in the cut are no trade, one goes on (upgrade-pick.js plainTie). A tie between
//     weights goes to the weight preferredWeight names (designer 2026-11-04). An EMPTY slot never
//     waits (2026-12-18): of the pieces that beat bare it takes the highest item Level, then the
//     plain cut over a Fitted or Reinforced one, then the one that guards most (upgrade-pick.js bareFirst).
//     Every piece such a tie names beats what the slot wears, so its line is an upgrade to pick,
//     never "No clear upgrade" (v0.3.12 playthrough: a Level 40 hero in the Practice Sword with a
//     Steel Sword and a True Steel Sword in the bag); only a trade with the worn piece (its bane or
//     resistance, `keeps`) is no clear upgrade. The server's Start (company-wear.js) wears the same
//     core pick, so it leaves the same tie: the client says it, it never breaks it
// Display and intent NAMES only: nothing here is a gate the server trusts.
// ════════════════════════════════════════════════════════════════════════
import { EQUIP_SLOT_META } from '../data/gathering.js';
import { JEWEL_PERKS } from '../data/jewelry.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { MONSTER_CLASSES } from '../core/bane.js';
import { pickUpgrades, banePctOf, EPS, DIMS, perksIn, perkOf, resistsIn, resistOf } from '../core/upgrade-pick.js';
import { itemName } from './widgets/bits.js';
import { traitWords, pieceName, standingWord } from './piece-words.js';
import { t } from '../render/player-text.js';
import { MINUS } from '../render/format.js';
import { baneKindName, isStartKit } from './bag-model.js';
import { ITEMS } from '../data/items.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { defenseOf, ironStat, plusOf } from './iron-stats.js';
import { dec, joinWords } from '../data/lang.js';

export { meets, offWeight, weightFits, preferredWeight, dressWeight, threatsAt } from '../core/upgrade-pick.js';

const num = (v) => (Number.isFinite(v) ? v : 0);

/* A resist key's word, the monster page's own ("Fire", "Physical"). */
const elementWord = (k) => t('monster.el_' + k);

/* The way of fighting's word (shop.style_<melee|ranged|magic>). */
const STYLES = Object.freeze(['melee', 'ranged', 'magic']);
/* Its accuracy and damage fields (iron-stats.js names them). */
const STYLE_KEYS = Object.freeze({ melee: ['atkB', 'strB'], ranged: ['rangeAtkB', 'rangeStrB'], magic: ['magicAtkB', 'magicStrB'] });
/* The sheet line each part of a set's def moves (character/sheet.js COMBAT). */
const DEF_LINES = Object.freeze(['guard', 'heavy', 'medium', 'light']);
const defParts = (n) => ({ guard: num(n.def) - num(n.armor.heavy) - num(n.armor.medium) - num(n.armor.light), heavy: num(n.armor.heavy), medium: num(n.armor.medium), light: num(n.armor.light) });
function defGains(before, after, cost) {
  const b = defParts(before), a = defParts(after), out = [];
  for (const k of DEF_LINES) {
    const label = t('shop.def_' + k);
    const d = cost ? b[k] - a[k] : a[k] - b[k];
    if (d < EPS) continue;
    out.push({ label, text: (cost ? MINUS : '+') + Math.round(d) + (k === 'guard' ? ' ' + t('shell.defense') : ' ' + t('shell.armor_2', { label })) });
  }
  return out;
}

/** A set's numbers (core/upgrade-pick.js numbersOf reads catalogue rows) with the Defense the rarity of its piece `id`, worn as `piece`, adds: what Item Details says of it. */
export function asRare(n, id, piece) {
  const more = n && id && ITEMS[id] ? defenseOf(id, piece) - num(ITEMS[id].defB) : 0, w = more && ARMOUR_WEIGHT[ITEMS[id].armourClass];
  return w ? { ...n, def: n.def + more, armor: { ...n.armor, [w]: num(n.armor && n.armor[w]) + more } } : n;
}

/* What one pick adds, in words, in reading order: [{ label, text }]. `cost`: what it takes away instead, the numbers only (a move to the chosen
   weight may: weightFits; it never loses a resistance, and a bane or a perk is no armor piece's), so the line never calls a trade a plain gain. */
export function gainsOf(before, after, cost = false) {
  const style = t('shop.style_' + (STYLES.includes(after.style) ? after.style : 'melee'));
  const label = { acc: t('shell.accuracy', { style }), dmg: t('shell.damage', { style }), def: t('shell.defense'), steady: t('shell.damage_taken_2'), might: t('shell.damage_healing_2'), crit: t('shell.critical_chance_2'), hp: t('shell.health_word'), mana: t('shell.mana_word') };
  /* the new interface reads a trade under Item Details' own names, armor of every weight as one Defense (review 2026-12-23 H173: "+9 Melee Accuracy,
     −9 Heavy Armor" in the Hunt Report, "Attack +9, Defense −9" on the same piece's own page) */
  const [acc, dmg] = STYLE_KEYS[after.style] || STYLE_KEYS.melee, own = ironStat('defB');
  if (own) Object.assign(label, { acc: ironStat(acc), dmg: ironStat(dmg), def: own, steady: ironStat('steadyPm'), crit: ironStat('critB'), hp: ironStat('hp'), mana: ironStat('mana') });
  const out = [];
  for (const k of DIMS) {
    /* QA pass 2: armor's def is not the sheet's Defense. Each weight's value feeds its own line (Heavy, Medium or Light armor,
       src/core/hunt/amount.js defenseGearPm); only the rest (a shield, a cape) is the to-hit Defense. Named by the stat it moves. */
    if (k === 'def' && !own && before.armor && after.armor) { for (const g of defGains(before, after, cost)) out.push(g); continue; }
    const d = cost ? before[k] - after[k] : after[k] - before[k];
    if (d < EPS) continue;
    /* less damage taken reads with a minus, so a cost there reads with a plus */
    const sign = (k === 'steady') === cost ? '+' : MINUS;
    out.push({ label: label[k], text: sign + (k === 'steady' || k === 'might' ? dec(d / 10) + '%' : k === 'crit' ? dec(Math.round(d * 1000) / 10) + '%' : Math.round(d)) + ' ' + label[k] });
  }
  if (cost) return out;
  /* a perk gained, or raised by how much (a Level 30 ring over the Level 15 one of its perk), by the name the piece and the tooltip give it (upgradeWords drops it when the piece's name says it) */
  for (const p of perksIn(after, before)) if (perkOf(after, p) > perkOf(before, p)) out.push({ label: JEWEL_PERKS[p].name, perk: p, text: perkOf(before, p) > 0
    ? '+' + dec((perkOf(after, p) - perkOf(before, p)) / 10) + '% ' + JEWEL_PERKS[p].name : t('shop.upgrade_adds_perk', { perk: JEWEL_PERKS[p].name }) });
  /* a bane gained: listed after the stats, so the preview's first gain stays the accuracy or damage it adds */
  for (const c of MONSTER_CLASSES) if (after.banes[c] > before.banes[c] + EPS) out.push({ label: 'bane', bane: c, text: t('item.bane_more', { pct: banePctOf(after.banes[c]), kind: baneKindName(c) }) });
  /* a resistance gained where it plays, last for the same reason */
  for (const k of resistsIn(after, before)) if (resistOf(after, k) > resistOf(before, k)) out.push({ label: 'resist', resist: k, text: t('shop.upgrade_resist_gain', { pct: (resistOf(after, k) - resistOf(before, k)) / 10, element: elementWord(k) }) });
  return out;
}
/* The Traits a picked item always carries that the one it replaces does not, named last (lane/tower-weapon-keep: the pick puts a Tower
   weapon on over its plain twin at the same numbers, so its Trait is the gain: "Palisade Sword (adds <its Trait> I)", tests/piece-client.mjs PC-12) */
const traitGains = (id, was) => { const w = traitWords(id); return w && w !== traitWords(was) ? [{ label: 'trait', text: t('shop.upgrade_adds_perk', { perk: w }) }] : []; };


/* A PRACTICE WEAPON IS NOBODY'S CHOICE (played 2026-12-24: a Level 32 hero still held the Practice Sword under "Choose Upgrade"): over one, a tie between
   better weapons is broken for the player, by the highest item Level, then the plain cut, so the press puts the best one on. */
const PRACTICE_BLADES = new Set(['oak_practice_blade']);
function pastPractice(o) {
  const worn = o && o.equipment && o.equipment.weapon;
  if (!worn || !(isStartKit(worn) || PRACTICE_BLADES.has(worn))) return o;
  const tie = pickUpgrades(o).choices.find((c) => c.slot === 'weapon' && !c.keeps);
  if (!tie) return o;
  const cut = (id) => (ITEMS[id].cut ? 1 : 0), best = tie.ids.slice().sort((a, b) => itemLevelOf(ITEMS[b]) - itemLevelOf(ITEMS[a]) || cut(a) - cut(b))[0];
  return { ...o, bag: o.bag.filter((r) => r.id === best || !tie.ids.includes(r.id)), free: (o.free || []).filter((x) => x && (x.id === best || !tie.ids.includes(x.base || x.id))) };
}

/**
 * What "Equip upgrades" would put on: src/core/upgrade-pick.js's pick, with each pick's gains (and a move's costs) in words.
 * @param {{ bag: {id:string, qty:number}[], equipment: object, skills: object|null, level: number|null, prefer?: string|null, chosen?: string|null, pieces?: object|null, free?: any[]|null }} o
 *        `pieces`: the Trait pieces the hero wears (piece-sections.js wornPiecesOf), weighed in steps by the core's pick; `free`: the
 *        account's free Rares this hero may put on (upgrade-line.js freeFor)
 * @returns {{ ops: object, picks: {slot:string, id:string, piece?:string, name?:string, replaces:string|null, gains:{label:string,text:string,perk?:string}[], costs?:{label:string,text:string}[], ends?:number, byHand?:boolean}[],
 *             wear: {slot:string, piece:string}[], choices: {slot:string, ids:string[], keeps?:string}[] }}  `ops` is the ONE `equip` delta (empty: nothing to do);
 *             `costs`: what a move to the chosen weight, or a free Rare, gives up; `wear`: the free Rares it puts on, each its own hr_piece_wear
 */
export function upgradePlan(o) {
  /* ONE ANSWER WHILE NOTHING MOVED: the Hunt Report asks for four heroes and the Shop's whole shelf, several times over, on every tick, and one plan is up to 20 ms (the
     report held the page 400 ms as it opened and 105 ms of every 250 while it stood open, 2026-12-27). What it was read from is the key, read whole */
  const key = JSON.stringify(o), had = PLANS.get(key), plan = had || freshPlan(o);
  PLANS.delete(key);
  PLANS.set(key, plan);   // the last asked is the last to go
  if (PLANS.size > PLANS_KEPT) PLANS.delete(PLANS.keys().next().value);
  return plan;
}
/** @type {Map<string, ReturnType<typeof freshPlan>>} */
const PLANS = new Map(), PLANS_KEPT = 32;
function freshPlan(o) {
  const p = pickUpgrades({ ...pastPractice(o), asRare });
  /* a free Rare the pick puts on (its `piece`): named as itself, "Rare Oak Staff", its Traits the gain at its base's numbers */
  const freeOf = (id) => ((o && Array.isArray(o.free) ? o.free : []).find((x) => x && x.id === id) || null);
  const plusGain = (id, pc, slot, was) => { const n = plusOf(id, pc) - (was ? plusOf(was, (o && o.pieces && o.pieces[slot]) || null) : 0); return n > 0 ? [{ label: 'rarity', text: t('item.rarity_bonus_of', { n }) }] : []; };
  const wornRare = (slot) => (o && o.pieces && o.pieces[slot]) || null;
  /* a free Rare goes on for its Trait though a number falls (core keepsRest), so its line says what falls and the Trait that comes off */
  const traitCosts = (was, worn, pc) => { const w = worn && was ? traitWords(worn) : was ? traitWords(was) : ''; return w && w !== traitWords(pc) ? [{ label: 'trait', text: MINUS + w }] : []; };
  const pieceGains = (pc) => (traitWords(pc) ? [{ label: 'trait', text: t('shop.upgrade_adds_perk', { perk: traitWords(pc) }) }] : []);
  return {
    ops: p.ops,
    picks: p.picks.map((k) => {
      const pc = k.piece ? freeOf(k.piece) : null, before = asRare(k.before, k.replaces, wornRare(k.slot)), after = pc ? k.after : asRare(k.after, k.id, null);
      return { slot: k.slot, id: k.id, replaces: k.replaces, gains: gainsOf(before, after).concat(pc ? pieceGains(pc) : traitGains(k.id, k.replaces), plusGain(k.id, pc, k.slot, k.replaces)),
        ...(k.piece ? { piece: k.piece, name: pc ? (standingWord(pc) + ' ' + pieceName(pc)).trim() : itemName(k.id) } : {}),
        ...(k.byHand ? { byHand: true } : {}),
        ...(k.moved || k.piece ? { costs: gainsOf(before, after, true).concat(k.piece ? traitCosts(k.replaces, wornRare(k.slot), pc) : []) } : {}), ...(k.ends ? { ends: k.ends } : {}) };
    }),
    /* the free Rares it puts on, each its own hr_piece_wear (upgrade-line.js wearPlan): never part of `ops` */
    wear: p.picks.filter((k) => k.piece).map((k) => ({ slot: k.slot, piece: k.piece })),
    /* a resistance trade's line names what the plain piece adds */
    choices: p.choices.map(({ gainFrom, gainTo, ...c }) => (gainFrom ? { ...c, gain: (gainsOf(gainFrom, gainTo)[0] || { text: '' }).text } : c)),
  };
}


/** The preview: "Upgrade: Leather Gloves +1 Melee accuracy and Bronze Belt +2 Defense" naming at most `names` pieces
    with `gains` gains each (the button's title passes more). A slot left for the player says so after it. With
    nothing to put on but a tie standing, the line says why the button is off and which pieces it is between (playtest
    2026-10-29 #11: it said nothing): pieces that each beat the worn one are an upgrade to pick, a trade with the worn
    one is no clear upgrade. '' when there is neither. */
export function upgradeWords(plan, names = 2, gains = 1) {
  if (!plan) return '';
  if (!plan.picks.length) {
    if (!Array.isArray(plan.choices) || !plan.choices.length) return '';
    /* a worn bane against a plain stronger weapon: the plain one hits harder, the worn one's bane in the tooltip's own words (item.bane_more) */
    /* a worn resistance against a plain piece that adds a number: what the plain one adds, and what the worn one keeps off ("fire damage by 10%") */
    const tieOf = (c) => (c.keeps && !c.lost.some((l) => l.cls)
      ? t('shop.upgrade_tie_resist', { plain: joinWords(c.ids.map(itemName), 'or'), gain: c.gain || '', worn: itemName(c.keeps),
        cuts: joinWords(c.lost.filter((l) => l.resist).map((l) => t('shop.upgrade_resist_cut', { element: elementWord(l.resist).toLowerCase(), pct: l.pct }))) })
      : c.keeps
        ? t('shop.upgrade_tie_bane', { plain: joinWords(c.ids.map(itemName), 'or'), bane: itemName(c.keeps),
          more: joinWords(c.lost.filter((l) => l.cls).map((l) => t('item.bane_more', { pct: l.pct, kind: baneKindName(l.cls) }))) })
        : ((EQUIP_SLOT_META[c.slot] || {}).label || c.slot) + ': ' + joinWords(c.ids.map(itemName), 'or'));
    /* A TIE OF UPGRADES IS AN UPGRADE (the header): with no `keeps`, every piece named beats what the slot wears, so the player picks one */
    const ups = plan.choices.filter((c) => !c.keeps), trades = plan.choices.filter((c) => c.keeps);
    return [ups.length ? t('shop.upgrade_pick', { ties: ups.map(tieOf).join('. ') }) : '',
      trades.length ? t('shop.upgrade_tie', { ties: trades.map(tieOf).join('. ') }) : ''].filter(Boolean).join('. ');
  }
  const byId = new Map();
  /* a free Rare is one piece of its own (its `piece` id), never grouped with its plain base */
  for (const p of plan.picks) { const k = p.piece || p.id, g = byId.get(k); if (g) g.n++; else byId.set(k, { p, n: 1 }); }
  const groups = Array.from(byId.values());
  /* a perk the piece's own name already says ("Banded Signet (Follow-through)") is not said twice; the tooltip holds its sentence */
  /* a move to the chosen weight says what it gives up beside what it adds ("Bronze Gauntlets (+11 health, -1 Melee accuracy)") */
  const said = (p) => p.gains.filter((g) => !(g.perk && itemName(p.id).includes(g.label))).slice(0, gains).concat((p.costs || []).slice(0, gains));
  /* the gains follow the name in a bracket, "Leather Hood (+2 Defense)"; a catalogue name with its own bracket takes a comma, "Banded Signet (Keen), +2 Defense" */
  const named = groups.slice(0, names).map(({ p, n }) => {
    const name = (p.name || itemName(p.id)) + (n > 1 ? ' ×' + n : '');
    return said(p).length ? name + (name.includes('(') ? ', ' : ' (') + said(p).map((g) => g.text).join(', ') + (n > 1 ? ' ' + t('shell.each') : '') + (name.includes('(') ? '' : ')') : name;
  });
  const more = groups.length - named.length;
  if (more > 0) named.push(t('shell.more_pieces', { count: more, more }));
  const left = plan.choices.map((c) => (EQUIP_SLOT_META[c.slot] || {}).label || c.slot);
  const ends = plan.picks.reduce((n, p) => n + num(p.ends), 0);
  return t('shell.upgrade') + ': ' + joinWords(named) + (ends > EPS ? t('shell.set_bonus_lost_critical_chance', { math: Math.round(ends * 1000) / 10 }) : '')
    + (left.length ? '. ' + t('shell.pick_on_the_doll', { left: joinWords(left) }) : '');
}
