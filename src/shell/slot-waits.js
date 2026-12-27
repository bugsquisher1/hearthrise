// ════════════════════════════════════════════════════════════════════════
// src/shell/slot-waits.js — WHY A SLOT WITH A CONDITION ISN'T FIRING, IN PLAIN WORDS.
//
// SAY WHY (Tyler 2026-10-25): a player who sets something up is told why it isn't working. A boss lane found the class:
// Fireball's suggested "2 or more monsters" never fires on a lone monster, Circle of Renewal's "2 or more hurt" never fires on a
// lone hero, and neither said so. A slot's conditions are the player's (Tyler 2026-10-21), so nothing here changes what one does
// and no engine decision reads this: it only says which condition holds the slot back.
//   canHold / neverWords  a condition that can't hold as things stand (too few heroes, more monsters than the action covers):
//                         known from the server's party and the catalogue, so it reads in town too
//   waitReason            that, or the one failing condition by the engine's own test (live-engine.js slotTesterOf)
//   setupNote             what the condition being set up will mean: Configure action's line, on a desktop and a phone
//   whyFacts / slotWhy    the ONE answer the bar, its tooltip and Configure action share
//
// A wait on how many monsters or heroes there are MARKS the slot (dim, a glyph, "2+" where an item shows its count): the screen
// shows nothing else that explains it. A wait on HP, mana or anything the player can already read is `rest`: words only, in the
// tooltip and on Configure action's first line, or every food slot on the bar would look broken at full health.
// Display only: an answer is worth one frame, and nothing spends it.
// ════════════════════════════════════════════════════════════════════════
import { METRICS } from '../data/condition-metrics.js';
import { ABILITIES, landsBlow } from '../data/abilities.js';
import { areaTopOf } from '../core/hunt/conditions.js';
import { huntOf, partyOf } from '../session/hunt-sections.js';
import { carriedOf, equipmentOf, skillsOf } from '../session/item-sections.js';
import { conditionWords, settingsInHunt } from './bar-draft.js';
import { reasonOf, holdingReason, aloneReason, aloneNote } from './action-facts.js';
import { carryRows } from './carry-in.js';
import { weakFoodOf, weakFoodWords, groundFloor } from './weak-food.js';
import { CONSUMABLES } from '../data/consumables.js';
import { heroVitalsOf } from '../session/character-sections.js';
import { t } from '../render/player-text.js';

const METRIC = new Map(METRICS.map((m) => [m.id, m]));
/* The tests that mark a slot, and the glyph each marks it with. */
const MARKS = Object.freeze({ enemies_in_range: 'uiTarget', enemies_in_aoe: 'uiTarget', allies_below: 'uiPeople' });

/* The least an "at least" count test wants ("at or above 2" and "above 1" both want 2); null for any other test. */
const atLeast = (c) => (c.op === 'gte' ? c.value : c.op === 'gt' ? c.value + 1 : null);
/* The most a count can read: the party's heroes, or the monsters the slot's action can hit (conditions.js areaTopOf: a Sweeping Blow's maxHits, else its footprint's tiles). */
function topOf(c, slot, party) {
  if (c.metric === 'allies_below') return party;
  if (c.metric === 'enemies_in_aoe') return areaTopOf(slot, null);
  return null;
}
/* Can `c` ever hold on `slot` in a party of `party`? */
function canHold(c, slot, party) {
  const m = METRIC.get(c.metric);
  if (m && m.value === 'pct') return !((c.op === 'lt' && c.value <= 0) || (c.op === 'gt' && c.value >= 100));
  if (m && m.value === 'count' && c.op === 'lt' && c.value <= 0) return false;
  const top = topOf(c, slot, party), need = c.op === 'eq' ? c.value : atLeast(c);
  return top === null || need === null || need <= top;
}

/* The registry's own words for "under 80% health" (allies_below's subjects). */
const HURT = /** @type {Record<string, string>} */ (/** @type {any} */ (METRIC.get('allies_below')).subject);
const heroesWord = (c, n) => t('shell.under', { n: n === 1 ? t('shell.a_hero') : t('shell.or_more_heroes', { n }), hurt: HURT[c.subject || 'under_50'] });
const monstersWord = (c, n) => t(c.metric === 'enemies_in_range' ? 'shell.in_range' : 'shell.in_its_area', { n: n === 1 ? t('shell.a_monster') : t('shell.or_more_monsters', { n }) });

function neverWords(c, slot, party) {
  const need = atLeast(c), top = topOf(c, slot, party);
  if (need !== null && c.metric === 'allies_below') return t('shell.waiting_needs', { c: heroesWord(c, need), party: party > 1 ? t('shell.party_of', { party }) : t('shell.not_in_a_party') });
  if (need !== null && c.metric === 'enemies_in_aoe') return t('shell.never_fires_reaches_at_most_condition', { top: top === 1 ? t('shell.t_1_monster') : t('shell.monsters', { top }), need });
  return t('shell.never_fires_never_happens', { c: conditionWords(c) });
}

/**
 * WHY `sl`'S CONDITIONS HOLD IT BACK, or null: { code, text, glyph, strike: false, quiet?, rest?, need? }. `party` is the party's
 * size; `test` the engine's test of a slot (slotTesterOf), or null when no fight is on or no prediction runs. `need` is the "2+" a
 * marked slot shows where an item shows its count.
 * @returns {{ code: string, text: string, glyph: string, strike: boolean, quiet?: boolean, rest?: boolean, need?: string } | null}
 */
export function waitReason(sl, party, test) {
  if (!sl || sl.empty || !Array.isArray(sl.conditions)) return null;
  const conds = sl.conditions;
  const mark = (code, text, c) => ({ code, text, glyph: MARKS[c.metric] || 'uiWarn', strike: false, ...(atLeast(c) !== null && MARKS[c.metric] ? { need: atLeast(c) + '+' } : {}) });
  const never = conds.find((c) => !canHold(c, sl, party));
  if (never) return mark('never_' + never.metric, neverWords(never, sl, party), never);
  const tt = test ? test(sl) : null;
  if (!tt || tt.pass) return null;
  if (tt.ignored) return { code: 'ignored', text: t('shell.waiting_ignores_the_current_monster'), glyph: 'uiTarget', strike: false };
  const failing = conds.filter((c, i) => !(tt.mask & (1 << i)));
  const c = failing.find((x) => MARKS[x.metric] && atLeast(x) !== null) || failing[0];
  if (!c) return null;
  if (MARKS[c.metric] && atLeast(c) !== null) {
    const words = c.metric === 'allies_below' ? heroesWord(c, atLeast(c)) : monstersWord(c, atLeast(c));
    return mark('wait_' + c.metric, t('shell.waiting_needs_2', { words }), c);
  }
  return { code: 'wait_until', text: t('shell.waiting_until', { c: conditionWords(c) }), glyph: 'uiHourglass', strike: false, quiet: true, rest: true };
}

/** Configure action's line: what the conditions being set up will mean, '' when they ask nothing surprising. `d` is the draft slot.
    A party spell for a hero alone says so first: it never fires there, whatever its conditions (abilities.js `party`; `role`: the
    hero's hunt role, a spell party only for some roles: abilities.js partyOnly). */
export function setupNote(d, party, role) { return setupState(d, party, role).text; }

/* AN ATTACK KEPT FOR HELPING (../core/hunt/help.js): an attack set to Enemy Attacking stands unused in every other fight, and on a main attack that cost real
   parties up to 13% of their kills (2026-12-27). A second slot of `bar` with the same attack and no such rule takes that away. */
const waitsToHelp = (s) => (s.conditions || []).some((c) => c.metric === 'enemy_attacking');
const keptToHelp = (d, bar) => d.action.type === 'ability' && landsBlow(ABILITIES[d.action.id]) && waitsToHelp(d)
  && !bar.some((s) => s && !s.empty && s.action.id === d.action.id && !waitsToHelp(s));

/** The same with its kind: { k: 'alone' | 'never' | 'waits' | 'kept' | '', text, need? (the fewest monsters a wait takes) }. `bar`: the whole bar's slots,
    asked for 'kept' alone, whose words are Configure Action's own. */
export function setupState(d, party, role, bar) {
  if (!d || !d.action || !d.action.id) return { k: '', text: '' };
  const alone = aloneNote(d.action, party, role);
  if (alone) return { k: 'alone', text: alone };
  for (const c of d.conditions) {
    if (!canHold(c, d, party)) return { k: 'never', text: neverWords(c, d, party) };
    const near = c.metric === 'enemies_in_range', need = near || c.metric === 'enemies_in_aoe' ? atLeast(c) : null;
    if (need >= 2) return { k: 'waits', need, text: near ? t('shell.waits_under_monsters_in_range', { need }) : need === 2 ? t('shell.waits_on_a_lone_monster') : t('shell.waits_under_monsters_in_its_area', { need }) };
  }
  return { k: bar && keptToHelp(d, bar) ? 'kept' : '', text: '' };
}

/** The server's facts every slot of this character is judged on: read once for a whole bar. */
export function whyFacts(cs) {
  const h = huntOf(cs), p = partyOf(cs), live = cs && cs.live;
  const hero = h && !h.ended ? h.hero : null;
  const v = heroVitalsOf(cs);
  return {
    /* the hero's mana is the one its orb shows (heroVitalsOf), so a slot never says "not enough" beside a full orb */
    set: settingsInHunt(cs), bag: carriedOf(cs), hero: hero && { ...hero, mana: v.mana }, worn: /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo, skills: skillsOf(cs), pack: carryRows(cs),
    party: p ? p.members.length : 1,
    /* the ground this hero hunts now, its Level and its full HP: what a weak store food is judged against (weakFood) */
    ground: hero ? h.huntId : null, level: hero ? v.level : null, hpMax: hero ? v.hpMax : null,
    /* Does the hero hunt alone (a party spell's gate)? The running prediction's own world when one runs (live-engine.js
       alone: the engine's aloneIn, so a party whose others went home reads alone, as the server does), else the server's party. */
    alone: (hero ? live?.alone?.(hero.unit) : null) ?? !(p && p.members.length > 1),
    /* (Bug #61: the viewed tank holds every engaged monster, so its Challenge slot reads "Holding".) */
    holding: !!hero && !!live?.holdsPack?.(hero.unit),
    test: hero ? live?.slotTester?.(hero.unit) ?? null : null,
  };
}

/**
 * WHY SLOT `sl` ISN'T FIRING NOW, or null. A strike first (the server would not fire it at all), then a marked wait, then mana,
 * then words alone: the engine tests a slot's conditions before its mana (conditions.js pickSlot), so a condition that fails is
 * the truer answer, unless it is one the player can already read.
 */
export function slotWhy(sl, f) {
  const r = reasonOf(sl, f.set, f.bag, f.hero, f.worn, f.skills, f.pack);
  if (r && r.strike) return r;
  const a = aloneReason(sl, f.alone, f.set ? f.set.role : null);
  if (a) return a;
  const w = waitReason(sl, f.party, f.test);
  if (w && !w.rest) return w;
  return weakFood(sl, f) || r || w || holdingReason(sl, f.holding);
}

/* THE FOOD SLOT SAYS ITS FOOD IS TOO WEAK (designer 2026-11-15, the audit's F14; every ground and a party too, 12-targets 22.8): a store food under
   the Level's, on the ground the hero hunts now: a marked wait on the slot and the one rule's sentence in its hover (weak-food.js, the Hunts page's
   own words less the slot number: it is the slot). The slot still fires; nothing is struck. It outranks a resting reason ("your HP is above 60%"), which is words
   only, and never a strike or a real wait. */
function weakFood(sl, f) {
  const a = sl && !sl.empty ? sl.action : null;
  const c = a && a.type === 'consume' ? CONSUMABLES[a.id] : null;
  if (!c || c.kind !== 'food' || c.source !== 'store' || !f.ground) return null;
  const floor = groundFloor(f.ground, f.level);
  const words = weakFoodWords('bar', weakFoodOf(f.set, floor, a.id), f.hpMax);
  return words ? { code: 'food_weak', text: words, glyph: 'uiWarn', strike: false } : null;
}
