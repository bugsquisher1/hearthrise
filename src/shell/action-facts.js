// ════════════════════════════════════════════════════════════════════════
// src/shell/action-facts.js — WHAT A BAR ACTION IS, IN PLAIN WORDS, FROM ITS CATALOGUE ROW.
//
// One home for the words the Configure action window and the bar's slot
// tooltip both show, so they can never disagree:
//   TABS / choicesFor   Spells (every spell, a rune spell with its rune on its row:
//                       Tyler 2026-11-08 merged the Runes tab in), Food & drink
//                       (own, or the store's behind it) and Ammo (its own tab,
//                       Tyler 2026-10-25)
//                       — the same ids the server accepts (src/core/hunt/
//                       conditions.js actionKnown), never a typed list
//   factsOf             type line, cost line, cooldown, effect, requirement, unlock, for THIS hero: the rune
//                       version its slot casts at its level (cast-facts.js castOf, the engine's rule); every
//                       line is read off the ability's own row, so the in-game wiki can print the same words
//   hoverLines          the bar hover: a short read-only subset of those facts (Tyler 2026-11-08)
//   conflictsOf        a slot that can NEVER fire because an earlier slot always
//                       wins, by the engine's own rule (pickSlot: slots in order,
//                       the first whose conditions pass AND that can act fires)
// Display only: every number is a catalogue row or the server's projection.
// ════════════════════════════════════════════════════════════════════════
import { ATTACK_KINDS } from '../data/condition-metrics.js';
import { ABILITIES, RETIRED_MOVES, abilitySkill, areaSpec, isUltimate, landsBlow, moveName, pairedWith, shells, partyOnly, rivalsOf, learnedMove, TREE_SKILL_STEP, alonePmOf } from '../data/abilities.js';
import { roadOf } from '../data/roads.js';
import { heldMorePct, heldLessPct } from '../core/hunt/amount.js';
import { aimsAtMonsters, runeSupplyOf } from '../core/hunt/conditions.js';
import { CONSUMABLES, CONSUMABLE_RULES } from '../data/consumables.js';
import { BURST_TILES, STATUSES, SWING_MAX, slowAt, slowScaleAt } from '../data/statuses.js';
import { SWORD_ALONE } from '../data/spirit-blades.js';
import { HUNT_ROLES, ROLE_KEYS, shootsItem } from '../data/hunt-roles.js';
import { ITEMS } from '../data/items.js';
import { MONSTER_ROLES } from '../data/monster-roles.js';
import { isRune } from '../data/supplies.js';
import { WEAPON_WORDS } from '../data/hunt-hud.js';
import { itemName, itemNameFor, abilityName, elementName, runeWords, skillName } from './widgets/bits.js';
import { ownCount } from './rune-supply.js';
import { shortOf } from './item-lore.js';
import { storeOf, storeChoices, conditionWords } from './bar-draft.js';
import { castOf, costLine, nextUse, sharePct, hitPct, basicPct } from './cast-facts.js';
import { listWords, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { dec, joinWords } from '../data/lang.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const secs = (ms) => dec(ms % 1000 ? (ms / 1000).toFixed(1) : ms / 1000);

/** The three tabs of the Configure action window: spells (a rune spell among them: Tyler 2026-11-08, "why bother having a
    'spells' and 'runes' section if rune selection already exists in the spells tab?"), food and drink, and ammo (Tyler
    2026-10-25: ammo keeps its own tab, never mixed in with food and drink). */
export const TABS = Object.freeze([['spells', t('bar.tab_spells')], ['food', t('bar.tab_food')], ['ammo', t('bar.tab_ammo')]]);

/** The tab an action belongs to (a spell under Spells; a shot under Ammo; food and drink under Food & drink). */
export function tabOf(a) {
  if (!a || a.type === 'ability') return 'spells';
  return a.type === 'attack_with_item' ? 'ammo' : 'food';
}

/** An action's player-facing name. */
export function actionName(a) {
  if (a.type === 'ability') return abilityName(a.id);
  return own(ATTACK_KINDS, a.id) ? t('bar.loaded_ammo') : itemName(a.id);
}

/* The worn sets that cast row `r`, in words: each worn set's word once ("Sword and shield", "Club, hammer or bare hands"), every role key playing
   its discipline (ROLE_KEYS). No two weapon types share a move (owner 2026-12-23). */
export function weaponsFor(r) {
  const ds = r.disciplines;
  return wordsOfKeys(Object.keys(ROLE_KEYS).filter((k) => ds.includes(ROLE_KEYS[k].discipline) && !(k === 'sword' && SWORD_ALONE.archived))) || joinWords(ds, 'or');
}

/* The worn sets that play any of `roles`, in words ("Bow or Crossbow"), each word once (ROLE_KEYS). */
function weaponsOf(roles) {
  return wordsOfKeys(Object.keys(ROLE_KEYS).filter((k) => ROLE_KEYS[k].roles.some((r) => roles.includes(r))));
}

/* In a list the hatchets are the pair they are: the only axe weapon (the Practice Hatchets, weaponType 'axe') plays as dual axes,
   so its word is the pair's and the list names it once (Tyler 2026-11-18: "are there even single axes in the game?"). */
/* (a shooter whose make is not known, `ranged`, plays the bow's list; the shield's list needs the sword too, since a crossbow or a wand
   beside a shield keeps its own) */
const LIST_WORDS = Object.freeze({ axe: WEAPON_WORDS.dual_axe, ranged: WEAPON_WORDS.bow });

/* One sentence: "Dual axes, club, hammer or bare hands", "Bow or crossbow" (the first word capitalized, each weapon once). */
function wordsOfKeys(keys) {
  const seen = new Set();
  const w = [];
  for (const k of keys) {
    for (const word of String((k === 'shield' && t('prep.basic_weapon_shield')) || LIST_WORDS[k] || WEAPON_WORDS[k] || k).split(/ (?:or|ou|albo|lub) /)) {
      const low = word.toLowerCase();
      if (!seen.has(low)) { seen.add(low); w.push(low); }
    }
  }
  if (!w.length) return '';
  const said = joinWords(w, 'or');
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/* What fires ammo `it`, in words: "Crossbow" for a bolt, "Bow" for an arrow (hunt-roles.js shootsItem, items.js firedBy). '' for no shot. */
function shootersOf(it) {
  const roles = Object.keys(HUNT_ROLES).filter((r) => shootsItem(r, it));
  return roles.length && it.firedBy ? wordsOfKeys([it.firedBy]) : weaponsOf(roles);
}

/* WHAT THE WORN WEAPON CAN SHOOT, in words: the engine's own rule (hunt-roles.js shootsItem; damage.js pickShot
   passes over any other item, Andy 2026-10-23: a bow loosed Copper Whetstones from an attack slot). '' when the
   hero's weapon (the server's role) can shoot the slot's item, or the slot is no item attack. A whetstone and a
   rune are no one's shot (the server refuses either in an attack slot: 2027-01-13-slot-truth.sql). A shot the weapon can
   loose whose skill the hero is under waits (abilities.js shotLine; SAY WHY, Tyler 2026-10-25): `skills` is the server's. */
function shotProblem(a, role, skills, arm = null) {
  if (!a || a.type !== 'attack_with_item' || own(ATTACK_KINDS, a.id)) return '';
  const it = ITEMS[a.id];
  if (shootsItem(role, it, arm)) { const need = shortOf(a.id, skills, null); return need ? t('bar.shot_waits', { need: need.text }) : ''; }
  if (it && it.reqSkill === 'melee') return t('bar.shot_whetstone');
  if (isRune(it)) return t('bar.shot_rune');
  const by = shootersOf(it);
  if (!by) return t('bar.shot_nobody');
  return role && HUNT_ROLES[role] ? t('bar.shot_wrong_weapon', { weapons: by }) : t('bar.shot_no_weapon');
}

/** "Your weapon can’t cast this. It works once you hold a Shield." for a spell the hero's worn
    set (the server's discipline, hunt_settings.discipline) cannot cast, or the same for an attack item its
    weapon (the server's role, hunt_settings.role) cannot shoot or the hero's skill (`skills`, the server's) cannot use yet; '' otherwise.
    A warning, never a refusal (art spec §8): the bar is configured for whichever weapon the hero wields next. */
export function weaponWarning(a, disc, role, skills, arm = null) {
  if (a && a.type === 'attack_with_item') return a.id ? shotProblem(a, role, skills, arm) : '';
  const r = a && a.type === 'ability' ? ABILITIES[a.id] : null;
  if (!r || r.universal || (disc && r.disciplines.includes(disc))) return '';
  return t('bar.cast_wrong_weapon', { weapons: weaponsFor(r) });
}

/* The hero's level in spell row `r`'s own skill while the row waits for one (`unlock`), from the server's `skills` (a skill it has
   not sent reads 1, as the engine's does), else null: the bar's refusal (reasonOf) and Configure action's row (rowNeed) read it. */
const unlockHave = (r, skills) => (r && r.unlock && skills ? (skills[abilitySkill(r)] || { level: 1 }).level : null);

/** What a Talent Tree's big move `r` (abilities.js `tree`) is unlocked by: "8 points in Siege". */
export const treeNeed = (r) => t('bar.row_need_tree', { n: TREE_SKILL_STEP, tree: roadOf(r.tree).n });

/**
 * WHAT A LOCKED ROW NEEDS, short, on Configure action's list (UI audit 2026-11-18: a lock with no requirement): the FIRST thing
 * that stops it, in the order the bar's refusal names it (reasonOf, without its "Requires"): the worn sets that cast or shoot it
 * when the hero's (the server's discipline and role) cannot ("Wand"), else the level it waits for when the server's `skills` put
 * the hero under it ("Melee 10"); null when nothing stops the row. The details pane says every requirement (factsOf). Display only:
 * a locked row can still be picked (the bar is set up for the next weapon).
 */
export function rowNeed(a, ctx) {
  const { discipline = null, role = null, skills = null, arm = null, trees = null } = ctx || {};
  const level = (skill, lv) => t('bar.row_need_level', { skill: skillName(skill), level: lv });
  if (a && a.type === 'ability' && ABILITIES[a.id]) {
    const r = ABILITIES[a.id];
    if (!discipline) return t('bar.no_weapon');
    if (!r.universal && !r.disciplines.includes(discipline)) return weaponsFor(r);
    if (learnedMove(r.id, trees) !== r.id) return treeNeed(r);
    const have = unlockHave(r, skills);
    return have !== null && have < r.unlock ? level(abilitySkill(r), r.unlock) : null;
  }
  if (a && a.type === 'attack_with_item' && !own(ATTACK_KINDS, a.id) && ITEMS[a.id]) {
    const it = ITEMS[a.id];
    /* (the list offers only a shot some weapon looses: action-table.js tableOf) */
    if (!shootsItem(role, it, arm)) return shootersOf(it);
    return shortOf(a.id, skills, null) ? level(it.reqSkill, it.reqLv) : null;
  }
  return null;
}

/* THE PARTY CALLOUT (Tyler 2026-11-09: "Make that callout clear to the player"): a spell marked `party` (the tank's rune spells, Tyler
   2026-11-19) casts only while another living hero shares its hunt: "Party only" on its card and tooltip, and on the slot while the hero
   hunts alone (bar.party_only). A spell party only for some roles (Brand and Reave: the tank, abilities.js partyOnly) says so to a hero
   playing one of them (`role`: the server's hunt_settings role), the engine's rule. (No spell is alone only: Undertow's gate is cut, and
   a strike that does more alone says so in its numbers, bar.effect_alone.) */
const GROUP_CODES = Object.freeze(['party_only']);

/**
 * WHY A PARTY SPELL'S SLOT WAITS (the engine's own rule, src/core/hunt/abilities.js aloneIn): `alone` is true when no other hero shares
 * the hunt (slot-waits.js whyFacts: the running prediction's world, else the server's party), so a party spell greys alone. Null for any
 * other slot, or while its rule holds. `role`: the hero's hunt role.
 */
export function aloneReason(sl, alone, role) {
  const r = sl && !sl.empty && sl.action && sl.action.type === 'ability' ? ABILITIES[sl.action.id] : null;
  return r && partyOnly(r, role) && alone === true ? { code: 'party_only', text: t('bar.party_only'), glyph: 'uiPeople', strike: true } : null;
}

/** Configure action's line for a draft of a party spell for a hero alone (bar.party_only_alone), else ''. `party`: the heroes in its
    party. `role`: the hero's hunt role (partyOnly). */
export function aloneNote(action, party, role) {
  const r = action && action.type === 'ability' ? ABILITIES[action.id] : null;
  return r && partyOnly(r, role) && !(party > 1) ? t('bar.party_only_alone') : '';
}

/* The line for each spell target (bar.target_<target>); a line and a ring say their own size (targetLine). */
const TARGET_LINE = Object.freeze({
  taunt: 'bar.target_taunt', mark: 'bar.target_mark', enemy: 'bar.target_enemy', area: 'bar.target_area',
  self: 'bar.target_self', ally: 'bar.target_ally', party: 'bar.target_party',
});

/* WHAT A SPELL STRIKES, one sentence from its row (the area abilities, lane/b-area-client): a line says how long it is, a
   ring how far it reaches and how many it can hit, by the engine's own shape (src/data/abilities.js areaSpec). An ally shield
   is a ward, not a heal. Null for a target with no line. */
function targetLine(r) {
  if (r.target === 'ally' && shells(r)) return t('bar.target_ward');
  if (r.target === 'party' && shells(r)) return t('bar.target_party_shield');
  const spec = areaSpec(r);
  /* one target that lands only its status (Parry): what the status does, by its own row (bar.target_status_enemy_<status>) */
  if (r.target === 'enemy' && !landsBlow(r) && r.status) return t('bar.target_status_enemy_' + r.status);
  if (spec && spec.shape === 'line') return t('bar.target_line', { len: spec.len });
  if (r.drags) return t('bar.target_drags');
  if (r.hooks) return t('bar.target_hooks');
  /* a strike that picks its mark (`prefers`): the roles it takes first, by their own names (monster-roles.js) */
  if (r.target === 'enemy' && Array.isArray(r.prefers)) return t('bar.target_prefers', { roles: r.prefers.map((id) => MONSTER_ROLES[id].name).join(', ') });
  if (spec && spec.shape === 'ring') {
    const far = spec.r > 1;
    return t('bar.target_ring' + (far ? '_far' : '') + (r.maxHits ? '_max' : ''), Object.assign({}, far ? { tiles: spec.r } : null, r.maxHits ? { max: r.maxHits } : null));
  }
  return own(TARGET_LINE, r.target) ? t(TARGET_LINE[r.target]) : null;
}

/* Who takes a share of the hero's own blow (a `hitPm` row), by what the row strikes: the targets with their own sentence
   (bar.effect_blow_<target>, a one-target row that hits more than once its _hits one); any other reads the plain one (bar.effect_blow). */
const BLOW_TARGETS = Object.freeze(['line', 'ring', 'enemy']);

/** A cast's damage in words: what each hit averages against the hero's basic attack (cast-facts.js hitPct), at the cast's `pm` (its rune
    version's step and the store's share, castOf), its element by the monster page's own word (Fire, never the id "ember"). */
function blowShareLine(r, pm) {
  const shape = BLOW_TARGETS.includes(r.target) ? '_' + r.target + (r.target === 'enemy' && r.hits > 1 ? '_hits' : '') : '';
  return t('bar.effect_blow' + shape + (r.element ? '_el' : ''), Object.assign({ pct: hitPct(r.hitPm, pm) }, r.hits > 1 ? { hits: r.hits } : null, r.element ? { element: elementName(r.element) } : null));
}

/** What a ticking status `st` lands a second at the rune `tier`, against the hero's basic attack: the middle of its roll times its share of the
   hero's largest blow (status.js tickScale), at the tier's step. */
export const tickPct = (st, tier) => Math.round(basicPct(((st.tick[0] + st.tick[1]) / 2) * st.blowPm, st.tierPermille ? st.tierPermille[Math.max(1, tier || 1) - 1] : 1000) * (1000 / st.everyMs));

/** What a thorned status `st` lands on each attacker at the rune `tier`, against the hero's basic attack (statuses.js `thorns`). */
export const thornPct = (st, tier) => basicPct(st.blowPm, st.tierPermille[Math.max(1, tier || 1) - 1]);

/** The abilities a raised next cast waits for (statuses.js `castOf`), each with the other of its pair: "Harrow or Windrow". */
export const nextCastName = (st) => listWords(st.castOf.flatMap((id) => [id, pairedWith(id)]).filter(Boolean).map(moveName), 4, 'or');

/** The abilities of row `r`'s own weapon type that pass `is`, by name: "Full Circle or Harvest Ring". */
const ownName = (r, is) => listWords(Object.values(ABILITIES).filter((a) => a.disciplines.includes(r.disciplines[0]) && is(a)).map((a) => moveName(a.id)), 4, 'or');

/** What a status does to the monster it lands on, from its row, at the rune `tier` the cast spends (a slow grows with it: statuses.js
    slowAt), as the hunt lands it (amount.js, held steps): "Causes chill for 4 s: enemy deals 7% less damage". */
function statusLine(st, tier) {
  const status = st.name.toLowerCase();
  if (!st.durationMs) return t('bar.effect_status', { status });
  if (st.tick && !st.heals) return t(st.pierces ? 'bar.effect_status_for_pierces' : 'bar.effect_status_for_ticks', { status, secs: secs(st.durationMs), pct: tickPct(st, tier) });
  if (st.burstPm) return t('bar.effect_status_for_burst', { secs: secs(st.durationMs), n: BURST_TILES, pct: st.burstPm / 10 });
  const does = st.slowPm ? ['_slow', heldLessPct(slowAt(st, slowScaleAt(st, tier)))] : st.dealtPm < 0 ? ['_slow', -heldMorePct(st.dealtPm)] : st.takenPm ? ['_taken', heldMorePct(st.takenPm)] : st.stuns ? ['_stuns', 0] : st.parry ? ['_parry', 0] : st.armorPm < 0 ? ['_armor', -st.armorPm / 10] : st.silence ? ['_silence', 0] : st.bares ? ['_bares', 0] : null;
  return t('bar.effect_status_for' + (does ? does[0] : ''), Object.assign({ status, secs: secs(st.durationMs) }, does ? { pct: does[1] } : null));
}

/** "Unlocks at Ranged 10." for a row that waits for a level in its own skill (`unlock`), else null. */
function unlockLine(r) {
  return r && r.unlock ? t('bar.unlock', { skill: skillName(abilitySkill(r)), level: r.unlock }) : null;
}

/**
 * What an action is FOR THIS HERO: { type, cost, cooldown, numbers[], effect[], version, requires } (absent fields are
 * null). `numbers` are the lines a hover shows (damage, heal, shield, mark); `effect` is those and the status a cast
 * causes. A spell's mana and numbers are the version its slot casts at the hero's level (cast-facts.js castOf: the rune
 * it would spend, own first, then the store rune the slot names), and its cost line is the same cast's (costLine). `ctx` =
 * { bag, store, skills, set, worn }, all the server's; without them the numbers are version I's at level 1, as `version` says.
 * `alone` is a party spell's callout (bar.party_only), else null. `unlock` is the level a row waits for in its own skill
 * ("Unlocks at Ranged 10."), else null.
 */
export function factsOf(a, ctx) {
  const none = { type: null, cost: null, cooldown: null, numbers: [], effect: [], requires: null, alone: null, unlock: null };
  if (a.type === 'ability') {
    const k = castOf(a, ctx);
    if (!k) return none;
    const r = k.row;
    const numbers = [];
    if (r.target === 'mark') numbers.push(t('bar.effect_mark', { pct: heldMorePct(r.bonusPct * 10), secs: secs(r.durMs) }));
    if (landsBlow(r)) numbers.push(blowShareLine(r, k.pm));
    const over = r.fx && r.fx.hotAll ? r.fx.hotMs : 0;
    if (Number.isInteger(r.healPm)) numbers.push(t(over ? 'bar.effect_heal_blow_over' : 'bar.effect_heal_blow', Object.assign({ pct: basicPct(r.healPm, k.pm) }, over ? { secs: secs(over) } : null)));
    if (r.few) numbers.push(t('bar.effect_few', { pct: (r.few.pm - 1000) / 10, n: r.few.n }));
    if (r.vsStatus) numbers.push(t('bar.effect_vs_status', { pct: (r.vsStatus.pm - 1000) / 10, status: STATUSES[r.vsStatus.status].name }));
    if (r.opens > 0) numbers.push(t('bar.effect_opens', { pct: r.opens / 10 }));
    if (r.again) numbers.push(t('bar.effect_again'));
    if (r.leechPm > 0) numbers.push(t('bar.effect_leech', { pct: r.leechPm / 10 }));
    if (Number.isInteger(r.healHpPm)) numbers.push(t(over ? 'bar.effect_heal_hp_over' : 'bar.effect_heal_hp', Object.assign({ pct: sharePct(r.healHpPm, k.pm) }, over ? { secs: secs(over) } : null)));
    const self = STATUSES[r.selfStatus || r.allyStatus] || null;
    if (self && self.quickPm) numbers.push(t('bar.effect_quick', { pct: self.quickPm / 10, secs: secs(self.durationMs) }));
    if (self && self.takenPm > 0) numbers.push(t('bar.effect_exposed', { pct: heldMorePct(self.takenPm), secs: secs(self.durationMs) }));
    if (self && self.takenPm < 0) numbers.push(t(self.each ? 'bar.effect_guard_hits' : 'bar.effect_guard', Object.assign({ pct: -heldMorePct(self.takenPm), secs: secs(self.durationMs) }, self.each ? { n: r.selfStacks } : null)));
    if (self && self.thorns) numbers.push(t('bar.effect_thorns', { pct: thornPct(self, k.version), secs: secs(self.durationMs) }));
    if (self && self.castPm) numbers.push(t('bar.effect_next', { action: nextCastName(self), pct: self.castPm / 10, secs: secs(self.durationMs) }));
    if (self && self.gathers && self.castPm) numbers.push(t('bar.effect_gathers', { pct: self.castPm / 10, max: (self.castPm * self.maxStacks) / 10 }));
    if (self && self.drinksPm) numbers.push(t('bar.effect_drinks', { pct: self.drinksPm / 10, secs: secs(self.durationMs) }));
    if (r.spreads) numbers.push(t('bar.effect_spreads', { n: r.spreads }));
    if (r.drags) numbers.push(t('bar.effect_drags', { n: r.drags, tiles: r.reach }));
    if (r.hooks) numbers.push(t('bar.effect_hooks', { tiles: r.reach }));
    if (r.hastens) numbers.push(t('bar.effect_hastens', { action: moveName(r.hastens.move), secs: secs(r.hastens.ms) }));
    if (self && (self.feedsPm || self.shellsPm)) numbers.push(t(self.feedsPm ? 'bar.effect_feeds' : 'bar.effect_shells', { action: ownName(r, (a) => a.target === 'ring'), secs: secs(self.durationMs), pct: (self.feedsPm || self.shellsPm) / 10, n: SWING_MAX }));
    if (self && self.stallsMs) numbers.push(t('bar.effect_stalls', { action: ownName(r, (a) => a.counter && a.drags), secs: secs(self.durationMs), delay: secs(self.stallsMs) }));
    if (r.costHpPm) numbers.push(t('bar.effect_cost_health', { pct: r.costHpPm / 10 }));
    if (r.sheds) numbers.push(t('bar.effect_shed', { secs: secs(STATUSES[r.selfStatus].durationMs) }));
    if (r.fx && r.fx.cleanse > 0) numbers.push(t('bar.effect_cleanse'));
    if (r.patch) {
      const st = STATUSES[r.patch], lay = st.lays ? STATUSES[st.lays] : null;
      numbers.push(t('bar.effect_patch', { status: st.name, secs: secs(st.durationMs), pct: tickPct(st, k.version) }));
      if (lay && lay.slowPm) numbers.push(t('bar.effect_patch_slows', { pct: heldLessPct(lay.slowPm) }));
    }
    if (shells(r)) numbers.push(t('bar.effect_shield_blow', { pct: basicPct(r.shieldPm, k.pm) }));
    /* the answers to a wind-up (Stagger): it ends one, and the monster's next attack waits */
    if (r.interrupts === true) numbers.push(t('bar.effect_interrupt'));
    if (r.pushMs > 0) numbers.push(t('bar.effect_push', { secs: secs(r.pushMs) }));
    /* the alone rule (abilities.js aloneHitPm): how much harder its hits land while the hero hunts alone */
    if (Number.isInteger(r.aloneHitPm)) numbers.push(t('bar.effect_alone', { pct: (alonePmOf(r, true) - 1000) / 10 }));
    const lays = r.status ? STATUSES[r.status] : null;
    const effect = numbers.concat(r.links ? [t('bar.effect_links', { n: r.links, secs: secs(lays.durationMs), pct: lays.linkPm / 10 })] : lays ? [statusLine(lays, k.version)] : [], lays && lays.deepens ? [t('bar.effect_deepens', { status: lays.name, n: lays.maxStacks })] : []);
    /* (the universal self-heal needs no particular weapon) */
    return { type: targetLine(r), cost: costLine(a, ctx), cooldown: t('bar.cooldown', { secs: secs(r.cdMs) }), numbers, effect, unlock: unlockLine(r),
      requires: r.universal ? t('bar.requires_any') : t('bar.requires', { weapons: weaponsFor(r) }), alone: partyOnly(r, ctx && ctx.set ? ctx.set.role : null) ? t('bar.party_only') : null };
  }
  const cost = costLine(a, ctx) || null;
  if (a.type === 'consume') {
    const r = CONSUMABLES[a.id] ? CONSUMABLES[nextUse(a.id, ctx)] : null;   // what a use lands is what it spends: the hero's own version of a Shop food first
    if (!r) return none;
    const restores = t(r.kind === 'drink' ? 'bar.restores_mana' : 'bar.restores_health', { amount: r.amount });
    return Object.assign({}, none, { type: r.kind === 'drink' ? t('bar.type_drink') : t('bar.type_food'), cost,
      numbers: [restores], effect: [restores, t('bar.spread', { secs: secs(CONSUMABLE_RULES.overTimeMs) })] });
  }
  /* (A rune is no ammo: it fuels spells only, Tyler 2026-10-23, so no attack slot names one.) */
  return Object.assign({}, none, { type: own(ATTACK_KINDS, a.id) ? t('bar.type_loaded') : t('bar.type_ammo'), cost });
}

/**
 * THE BAR HOVER (Tyler 2026-11-08: "all of this should be decided in the configure actions, and simplified when hovering
 * the skill on the bar"): short and read-only, a SUBSET of Configure action's facts (factsOf, the same cast), never other
 * numbers. [{ text, cls }] in order: why it can't fire (only when it can't), a party spell's callout, the cost line, its numbers for this hero and
 * version, its cooldown, one When line (only when it has conditions), and the slot that always fires first (only when one
 * does). `w` is the wire slot (wireSlot), `ctx` factsOf's, `why` slot-waits.js slotWhy's, `conflict` conflictsOf's entry.
 */
export function hoverLines(w, ctx, why, conflict) {
  const f = factsOf(w.action, ctx);
  const line = (text, cls) => (text ? { text, cls: cls || '' } : null);
  /* a party spell says so before the hunt starts (Tyler 2026-11-09), once: where it can't fire the why line already says it */
  const alone = f.alone && !(why && GROUP_CODES.includes(why.code)) ? line(f.alone, 'is-why') : null;
  return [why ? line(why.text, why.quiet ? 'is-why' : 'is-warn is-why') : null, alone, line(f.cost)]
    .concat(f.numbers.map((n) => line(n)), [line(f.cooldown), w.conditions.length ? line(setupWords(w), 'is-setup') : null, conflict ? line(conflict.why, 'is-warn') : null])
    .filter(Boolean);
}

/** How many of an action's ONE item the bag holds, from the server's inventory; null = not counted (a spell, the loaded ammo, a store item). */
export function carried(a, bag) {
  if (!bag || a.type === 'ability' || own(ATTACK_KINDS, a.id) || (CONSUMABLES[a.id] && CONSUMABLES[a.id].source === 'store')) return null;
  return (bag.find((l) => l.id === a.id) || { qty: 0 }).qty;
}

/* A slot's conditions in words, exactly as the engine tests them and as Configure action's picker reads them ("When it would
   hit at least 2 monsters."). Only a slot with conditions has the line: one with none fires whenever it is ready. */
function setupWords(w) {
  const conditions = listWords(w.conditions.map(conditionWords), Infinity, w.join === 'or' ? 'or' : 'and');
  return t(w.conditions.length > 1 && w.join === 'or' ? 'bar.setup_any' : 'bar.setup_when', { conditions });
}

/* A slot that heals its own hero: a food, or a self spell that heals. */
function healsSelf(a) {
  if (a.type === 'consume') return !!CONSUMABLES[a.id] && CONSUMABLES[a.id].kind === 'food';
  const r = a.type === 'ability' ? ABILITIES[a.id] : null;
  return !!r && r.target === 'self' && (r.healPm > 0 || r.healHpPm > 0);
}

/**
 * THE HEAL WARNING (designer ruling 2026-10-21, Andy's Sewer death): a heal slot whose HP % (its
 * own "My HP % below" test) is fewer HP than the biggest blow the hunt can land,
 * so one hit can kill before it fires. `blow` is pull-cycle.js biggestBlowOn, `hpMax` the server's.
 * Lines of parts (the window draws format.js sepHtml between two parts of a line); [] when it is safe or a number is unknown.
 * @returns {string[][]}
 */
export function healWarning(w, set, blow, hpMax) {
  const r = healRisk(w, blow, hpMax);
  /* Tyler 2026-11-14: "Max Hit {hit} · Your HP {hp}", then "Eat earlier" on its own line */
  return r ? [[t('bar.heal_warning_hit', { hit: r.hit }), t('bar.heal_warning_hp', { hp: r.at })],
    [t(w.action.type === 'consume' ? 'bar.heal_warning_eat' : 'bar.heal_warning_heal')]] : [];
}
/** That warning's numbers: { hit: the biggest blow, at: the HP the heal is used at }, or null when it is safe or a number is unknown. */
export function healRisk(w, blow, hpMax) {
  if (!w || !w.action || !w.action.id || !blow || !(hpMax > 0) || !healsSelf(w.action)) return null;
  const c = w.conditions.find((x) => x.metric === 'self_hp_pct' && (x.op === 'lt' || x.op === 'lte') && Number.isFinite(x.value));
  const at = c ? Math.floor((hpMax * c.value) / 100) : Infinity;
  return at < blow.hit ? { hit: blow.hit, at } : null;
}
const condKey = (c) => JSON.stringify([c.metric, c.op, c.value, c.subject || null]);
/* A passes whenever B passes: A is On, ignores no monster B fights, and A's conditions are all among B's
   (both "all of"), or A has none. An ignore list binds only a slot that aims at monsters (aimsAtMonsters):
   a food, drink, heal or shield slot never reads one. */
const ignoresOf = (s) => (aimsAtMonsters(s) && Array.isArray(s.ignore) ? s.ignore : []);
function weaker(a, b) {
  if (a.enabled === false) return false;
  const bIgnores = new Set(ignoresOf(b));
  if (ignoresOf(a).some((m) => !bIgnores.has(m))) return false;
  const ca = a.conditions, cb = b.conditions;
  if (!ca.length) return true;
  if ((ca.length > 1 && a.join === 'or') || (cb.length > 1 && b.join === 'or')) return false;
  const keys = new Set(cb.map(condKey));
  return ca.every((c) => keys.has(condKey(c)));
}

/** WHAT EVENT `ev` OF A HUNT DOES TO THE BAR'S CLOCKS `w` = { at: Map(ability -> the time hero `unit` cast it last), struck: Map(ability -> the monster
    it struck) }, `now()` its time here. Food and drink share one cooldown, 'supply'. A move that is ready again once the monster it struck falls
    (abilities.js `again`, Press On) stops cooling there, whoever felled it, as the server's does (src/core/hunt/damage.js landHit). */
export function noteCast(w, ev, unit, now) {
  if (ev.type === 'kill') { for (const [id, t] of w.struck) if (t === ev.t) { w.struck.delete(id); w.at.delete(id); } return; }
  if (ev.u !== unit) return;
  if (ev.type === 'eat' || ev.type === 'drink') w.at.set('supply', now());
  else if (ev.type === 'cast' && ABILITIES[ev.ability]) w.at.set(ev.ability, now());
  else if (ev.type === 'dmg' && ABILITIES[ev.ability] && ABILITIES[ev.ability].again) w.struck.set(ev.ability, ev.t);
}

/** The cooldown ability `id`'s slot shows: [the ability whose cast started it, when], the later of its own cast and the other's of its pair (the
    engine's gate: src/core/hunt/abilities.js gateOf), so an ability picked in a hunt never reads ready while the one it replaced still cools. `at`: Map
    of ability -> the time it was last cast. Pure. */
export function lastCast(id, at) {
  return rivalsOf(id).reduce((last, other) => { const its = at.get(other); return Number.isFinite(its) && !(last[1] >= its) ? [other, its] : last; }, [id, at.get(id)]);
}

/* The two slots of a pair (abilities.js `pair`), the first of them on. */
const rivals = (a, b) => a.enabled !== false && a.action.type === 'ability' && b.action.type === 'ability' && rivalsOf(a.action.id).includes(b.action.id);

/**
 * Which slots can never fire, and why: Map index -> { by: the index in its way, why, and for a pair `of`: the other's name }.
 * The engine walks a lane's slots in order and fires the first that passes and can
 * act (conditions.js pickSlot), so a later slot never fires when an earlier one
 * does the same action under conditions it always meets. The second of a pair (abilities.js `pair`) never fires either (placeBar), whatever
 * its conditions, while the first of the two is on.
 */
export function conflictsOf(wires) {
  const out = new Map();
  /* the Ultimate goes first wherever its slot stands (placeBar): the ability it blocks never fires, before it on the bar or after */
  const big = wires.findIndex((w) => !!w && w.enabled !== false && w.action.type === 'ability' && isUltimate(w.action.id));
  wires.forEach((b, j) => {
    if (!b) return;
    if (big >= 0 && j !== big && rivals(wires[big], b)) { out.set(j, { by: big, pair: true, of: actionName(wires[big].action), why: t('bar.pair_blocked', { action: actionName(wires[big].action), slot: big + 1 }) }); return; }
    for (let i = 0; i < j; i++) {
      const a = wires[i];
      if (a && j !== big && rivals(a, b)) { out.set(j, { by: i, pair: true, of: actionName(a.action), why: t('bar.pair_blocked', { action: actionName(a.action), slot: i + 1 }) }); break; }
      if (!a || !weaker(a, b)) continue;
      if (a.action.type === b.action.type && a.action.id === b.action.id) {
        out.set(j, { by: i, why: t('bar.blocked_by', { action: actionName(a.action), slot: i + 1 }) });
        break;
      }
    }
  });
  return out;
}

/* A SHOT SPELL'S SHOTS (Andy #62: Precision Shot and Flame Volley looked ready and never fired). A cast looses what
   the attack lane would (abilities.js castShotOf): the worn ammo, or the item of an ammo slot on the bar, that the worn
   weapon shoots and the hero's skill allows, carried, or bought from its store row while the store is on. With none the engine never casts it. */
export function hasShot(set, bag, worn, skills) {
  const storeOn = set.supplySource === 'store' || set.onEmpty === 'switch';
  const ids = new Set([worn]);
  for (const s of set.slots || []) if (s && !s.empty && s.enabled !== false && s.action.type === 'attack_with_item') ids.add(own(ATTACK_KINDS, s.action.id) ? worn : s.action.id);
  for (const id of ids) {
    if (!id || !shootsItem(set.role, ITEMS[id], set.arm) || shortOf(id, skills, null)) continue;
    if ((bag || []).some((l) => l && l.id === id && l.qty > 0)) return true;
    if (storeOn && storeOf({ type: 'attack_with_item', id }, set.store)) return true;
  }
  return false;
}

/* A food or drink slot after `sl` on its bar, of its kind, that the server would fire. */
function laterOfKind(sl, set) {
  const slots = (set && set.slots) || [], kind = CONSUMABLES[sl.action.id] && CONSUMABLES[sl.action.id].kind;
  return !!kind && slots.slice(slots.indexOf(sl) + 1).some((o) => o && !o.empty && o.action.type === 'consume' && o.usable !== false
    && CONSUMABLES[o.action.id] && CONSUMABLES[o.action.id].kind === kind);
}

/**
 * WHY A SLOT CANNOT FIRE NOW, from the server's own facts and the catalogue
 * rules the server applies (hr_hunt_settings_view `usable`: the ability is
 * active, of the worn weapon's discipline, a rune it can cast where the engine
 * spends it, or the store's behind the slot; a consume or
 * attack slot: stock, or the store behind it under the supply setting):
 *   { code, text, glyph, strike, cap? }   or null when nothing stops it (`cap`: the skill level a locked slot prints on itself).
 * `strike` = the server would not fire it at all; a reason without strike
 * (mana short) only waits. Order: the first rule that fails is the one named.
 * `worn` is the worn ammo (the equipment's `ammo`): the attack lane's default shot (hasShot). `skills` is the server's skills section.
 * `pack` is what a running hunt could carry in from the bag (carry-in.js carryRows: [{ id, have }]), or null: a
 * stock the hunt is out of but the bag holds says so, and that a press on the slot carries it in (Andy, 2026-11-02).
 * A shot under its skill reads its level wait first: stock could not make it fire, so it never offers a carry as the fix.
 */
export function reasonOf(sl, set, bag, hero, worn, skills, pack) {
  if (!sl || sl.empty) return null;
  const a = sl.action;
  /* "N Cooked Shrimp wait in your backpack. Press this slot to carry them in." for what the bag holds, or null. */
  const waiting = (n) => (n > 0 ? t('bar.waiting', { count: n, n: whole(n) }) : null);
  /* The same, naming the item ("3 Cooked Shrimp wait in your backpack…"). */
  const waitingItem = (n, id) => (n > 0 ? t('bar.waiting_item', { count: n, n: whole(n), item: itemNameFor(id, n > 1 ? 2 : 1) }) : null);
  const inPack = (id) => ((pack || []).find((r) => r.id === id) || {}).have || 0;
  const SERVER = { code: 'server', text: t('bar.server_refused'), glyph: 'uiLock', strike: true };
  if (a.type === 'ability') {
    const r = ABILITIES[a.id];
    if (!r) return { code: 'unknown', text: RETIRED_MOVES[a.id] ? t('bar.gone_ability', { ability: moveName(a.id) }) : t('bar.unknown_ability'), glyph: 'uiLock', strike: true };
    if (!r.active) return { code: 'inactive', text: t('bar.inactive', { ability: abilityName(a.id) }), glyph: 'uiLock', strike: true };
    const disc = set && set.discipline ? set.discipline : null;
    if (!disc) return { code: 'weapon', text: r.universal ? t('bar.no_weapon_any') : t('bar.no_weapon'), glyph: 'uiLock', strike: true };
    if (!r.universal && !r.disciplines.includes(disc)) return { code: 'weapon', text: t('bar.weapon_cant_use', { weapons: weaponsFor(r) }), glyph: 'uiLock', strike: true };
    /* NOT UNLOCKED YET (`unlock`, a level in the row's own skill, the server's `skills`): the slot is kept and waits, as the engine's does (abilities.js 'level') */
    const have = unlockHave(r, skills);
    if (have !== null && have < r.unlock) return { code: 'unlock', text: t('bar.unlock_wait', { skill: skillName(abilitySkill(r)), level: r.unlock, have }), glyph: 'uiLock', strike: true, cap: { skill: skillName(abilitySkill(r)), level: r.unlock } };
    const storeOn = !!set && (set.supplySource === 'store' || set.onEmpty === 'switch');
    /* RUNE SUPPLY PER SLOT (Tyler 2026-11-08): only the runes the slot ticked count, and the shop only when it buys on empty */
    const sup = r.rune ? runeSupplyOf(a) : null;
    const packed = sup ? waiting(ownCount(a, (pack || []).map((x) => ({ id: x.id, qty: x.have })))) : null;
    if (sup && sup.onEmpty === 'leave' && !(ownCount(a, bag) > 0)) {
      return { code: 'runes_out', text: packed ? t('bar.rune_leaves_packed', { waiting: packed }) : t('bar.rune_leaves'), glyph: 'uiChest', strike: true };
    }
    if (sup && !(ownCount(a, bag) > 0) && !(storeOn && sup.onEmpty === 'store' && storeOf({ ...a, store: sup.store }, set && set.store))) {
      const rune = runeWords(r.rune, 1);
      const an = /^[aeiou]/i.test(rune) ? 'an' : 'a';
      return { code: 'rune', text: packed ? t('bar.rune_needs_' + an + '_packed', { rune, waiting: packed }) : t('bar.rune_needs_' + an, { rune }), glyph: 'uiChest', strike: true };
    }
    if (r.ammo > 0 && set && !hasShot(set, bag, worn, skills)) {
      return { code: 'ammo', text: t('bar.no_shot'), glyph: 'uiChest', strike: true };
    }
    if (sl.usable === false && sl.why === 'rune_level') {
      return { code: 'rune_level', text: t('bar.rune_level', { runes: runeWords(r.rune, 2) }), glyph: 'uiLock', strike: true };
    }
    if (sl.usable === false && sl.why === 'store_level') {
      const c = storeChoices(a, set && set.store, skills).find((x) => x.id === a.store);
      return { code: 'store_level', text: c ? t('bar.store_level_named', { name: c.name, needs: c.needs }) : t('bar.store_level'), glyph: 'uiLock', strike: true };
    }
    if (sl.usable === false && sl.why === 'runes_out') return { code: 'runes_out', text: t('bar.rune_leaves'), glyph: 'uiChest', strike: true };
    if (sl.usable === false) return SERVER;
    /* the mana of the version this slot casts (castOf: the rune it would spend), never version I's */
    const need = /** @type {{ mana: number }} */ (castOf(a, { bag, store: set && set.store, skills, set })).mana;
    if (hero && Number.isFinite(hero.mana) && need > hero.mana) return { code: 'mana', text: t('bar.mana_short', { mana: need, have: Math.floor(hero.mana) }), glyph: 'uiPotion', strike: false };
    return null;
  }
  /* A food or drink's struck state is the SERVER's (hr_hunt_settings_view `usable` + `why`), never the browser's own count. */
  if (a.type === 'consume' && sl.usable === false) {
    if (sl.why === 'none_left') {
      const packed = waitingItem(inPack(a.id), a.id);
      /* IN TOWN, NONE WITH A SLOT AFTER IT IS NO ALARM (QA pass 16: a new hero's bar opened on "Out of Turnip Juice", the own juice its starter bar
         eats before the store's): words in the hover, the slot drawn as ever, while a later slot of its kind can fire. Hunting, it is struck. */
      if (!hero && !packed && laterOfKind(sl, set)) return { code: 'none_town', text: t('bar.none_town', { item: itemName(a.id), kind: CONSUMABLES[a.id].kind }), glyph: 'uiChest', strike: false, quiet: true, rest: true };
      return { code: 'none_left', text: packed ? t('bar.none_in_hunt', { waiting: packed }) : t('bar.none_left', { item: itemName(a.id) }), glyph: 'uiChest', strike: true };
    }
    if (sl.why === 'store_off') return { code: 'store_off', text: t('bar.store_off'), glyph: 'uiChest', strike: true };
  }
  /* An attack item the worn weapon cannot shoot, or the hero's skill cannot use yet, never fires (the engine passes it over: damage.js pickShot). */
  const shot = shotProblem(a, set && set.role, skills, set && set.arm);
  if (shot) return { code: shootsItem(set && set.role, ITEMS[a.id], set && set.arm) ? 'skill' : 'weapon', text: shot, glyph: 'uiLock', strike: true };
  if (sl.usable === false) return SERVER;
  if (a.type === 'consume') return null;
  const n = Number.isInteger(sl.count) && !own(ATTACK_KINDS, a.id) ? sl.count : carried(a, bag);
  if (n === null || n > 0) return null;
  const st = storeOf(a, set && set.store);
  const storeOn = !!set && (set.supplySource === 'store' || set.onEmpty === 'switch');
  if (st && storeOn) return null;
  const packed = waitingItem(inPack(a.id), a.id);
  if (packed) return { code: 'stock', text: t('bar.none_in_hunt', { waiting: packed }), glyph: 'uiChest', strike: true };
  if (st) return { code: 'store_off', text: t('bar.out_store_off'), glyph: 'uiChest', strike: true };
  return { code: 'stock', text: t('bar.out_no_store'), glyph: 'uiChest', strike: true };
}

/* THE CHALLENGE SLOT READS AS WORKING (bug #61; Coordinator ruling 2026-10-22): a tank that holds every engaged
   monster has nothing to Challenge (Tyler 10-16: it Challenges only what is not on it), so its taunt slot rests in a
   quiet state that says so, instead of looking broken. Not a stop: it fires the moment something leaves the tank. */
const HOLDING = Object.freeze({ code: 'holding', text: t('bar.holding'), glyph: 'uiShield', strike: false, quiet: true });

/** The slot's quiet "Holding" state: a taunt ability's slot while `holding` (live-engine.js holdsPack), else null. */
export function holdingReason(sl, holding) {
  if (!holding || !sl || sl.empty || sl.action.type !== 'ability') return null;
  const r = ABILITIES[sl.action.id];
  return r && r.target === 'taunt' ? HOLDING : null;
}

/**
 * The earlier slot sharing this ability's cooldown group (the catalogue's `lane`,
 * src/data/abilities.js ABILITY_LANES — the group the engine locks after a cast),
 * in words, or null. Not a stop: this slot still fires while that one cools down.
 */
export function sharedCooldownOf(wires, i) {
  const k = sharedWith(wires, i);
  return k < 0 ? null : t('bar.shared_cooldown', { action: abilityName(wires[k].action.id), slot: k + 1 });
}
/** That slot's ability by its name alone, '' for none. */
export function sharedCooldownWith(wires, i) {
  const k = sharedWith(wires, i);
  return k < 0 ? '' : abilityName(wires[k].action.id);
}
function sharedWith(wires, i) {
  const row = (w) => (w && w.action.type === 'ability' ? ABILITIES[w.action.id] : null), b = row(wires[i]);
  return b ? wires.findIndex((w, k) => { const a = k < i ? row(w) : null; return !!a && a.lane === b.lane; }) : -1;
}
