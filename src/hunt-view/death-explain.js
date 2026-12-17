// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/death-explain.js — WHY A HERO DIED, IN PLAIN WORDS (QoL 8).
//
// PURE. From the last EXPLAIN_WINDOW_MS of the server's event timeline
// (src/core/hunt/events.js: dmg, heal, eat, drink, slot_dry, death, wipe) it
// answers the player's question "what just happened?":
//
//   "Knight died: 3 Rat King hits (42, 38, 51), no heal for 6 s, Druid at
//    4 mana. Rule 'Knight below 50%' was waiting for mana."
//
// It READS events, it authors nothing: every number is one the server sent,
// and an event with the same id counts once (the recorder de-duplicates).
//
// Events arrive as the timeline delivers them, each stamped by the recorder
// with the names resolved AT THE TIME (`an` attacker, `tn` target), because
// the pose forgets a unit once it is gone:
//   { id|key, type, atMs, u, t, amount, ability, element, item, monster, ... }
//
// RULES (the action engine's lane adds these; this degrades without them):
// an event may carry `rule` (the rule's id, optionally `rule_label`) when a
// rule fired it, and a `rule_wait` event
//   { type: 'rule_wait', u, rule, rule_label?, why: 'mana'|'supplies'|'cooldown'|<text> }
// says a rule's action was ready to run but a condition kept it waiting.
// Without either, the explanation names damage, healing gaps and supplies
// only. Nothing is guessed.
// ════════════════════════════════════════════════════════════════════════

import { listWords, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { spellRow } from '../data/monster-spells.js';
import { roleSpellRow } from '../data/monster-roles.js';
import { HUNT_TUNING } from '../data/hunt-tuning.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { DRINK_ITEMS } from '../data/drinks.js';
import { sourceName } from '../render/source-names.js';
import { joinWords } from '../data/lang.js';

/* the window's one home is src/data/hunt-tuning.js (the Balance Lab reads the same window) */
export const EXPLAIN_WINDOW_MS = HUNT_TUNING.explainWindowMs;

/** Does an XP map of the server's death row (its `xpLost`, its `saved`) name any skill? Pure. */
export const anySkill = (map) => !!map && Object.keys(map).some((k) => k !== 'level' && map[k] > 0);
/** ONE UNIT FOR A DEATH, EVERYWHERE (12-targets 20; QA pass 12 B: the popup said Level XP and Melee XP, the summary and the Deaths tab the Level XP alone): "15,149 Level XP",
    "15,149 Level XP + skill XP" when `skills` went too, as the ground's page says before the hunt. The popup and the Deaths tab's opened row list them. */
export const deathXp = (level, skills) => t(skills ? 'death.xp_level_skills' : 'death.xp_level', { xp: whole(level) });
/* A fall on a ground whose death costs (every hunt): "Knight died: ...", "The killing blow was ...". */
const DIED = Object.freeze({ fell: (name) => t('battle.died', { name }), blow: t('battle.the_killing_blow') });
const MAX_HITS_LISTED = 4;
const MAX_GROUPS = 3;
const LOW_MANA = 0.15;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const secs = (ms) => Math.max(1, Math.round(ms / 1000));
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const spell = (id) => String(id).replace(/_/g, ' ');

const WHY_WORDS = Object.freeze({
  mana: t('battle.why_mana'), supplies: t('battle.why_supplies'), cooldown: t('battle.its_cooldown'), range: t('battle.why_range'), target: t('battle.a_target'), level: t('battle.a_higher_skill_level_for_its_rune'),
  /* the engine's own words for the same (src/core/hunt/abilities.js, damage.js) */
  out_of_range: t('battle.why_range'), no_target: t('battle.a_target'), no_stock: t('battle.why_supplies'), no_ammo: t('battle.why_ammo'), no_rune: t('battle.why_runes'), runes_out: t('battle.why_runes'), gold_short: t('battle.why_gold'), none: '',
});
const whyWords = (why) => (typeof why === 'string' && why ? (WHY_WORDS[why] ?? spell(why).slice(0, 40)) : null);

/* a rule's label is the id of what it casts or uses (src/core/hunt/conditions.js), so it reads by that thing's name */
const thing = (id) => { const it = ITEMS[id] || DRINK_ITEMS[id]; return it && it.n ? it.n : id === 'basic' ? t('widgets.basic_attack') : sourceName(id); };
const ruleName = (ev) => (typeof ev.rule_label === 'string' && ev.rule_label ? thing(ev.rule_label) : String(ev.rule)).slice(0, 48);

/** The tail of an ability name / element for a damage line; '' when the event names neither. */
const kindOf = (ev) => (typeof ev.element === 'string' && ev.element ? spell(ev.element) : 'physical');

/**
 * Explain ONE fall.
 * @param {object[]} events   the retained events, any order, ids unique
 * @param {object} fall       the `fall` event
 * @param {{name: string, vitals?: {mana?: number, manaMax?: number}, others?: {name: string, mana: number, manaMax: number}[]}} who
 * @returns {{unit: number, name: string, atMs: number, headline: string, lines: string[], damageByType: {type: string, total: number}[], hits: number, killingBlow: object|null}}
 */
function explainFall(events, fall, who, words) {
  const v = fall.u;
  const to = fall.atMs, from = to - EXPLAIN_WINDOW_MS;
  const inWin = events.filter((e) => Number.isInteger(e.atMs) && e.atMs >= from && e.atMs <= to).sort((a, b) => a.atMs - b.atMs);
  const hits = inWin.filter((e) => e.type === 'dmg' && e.t === v && num(e.amount) !== null);
  const heals = inWin.filter((e) => e.type === 'heal' && e.t === v);
  const ate = inWin.filter((e) => (e.type === 'eat' || e.type === 'drink') && e.u === v);
  const dry = inWin.filter((e) => e.type === 'slot_dry' && (e.u === undefined || e.u === v));
  const waits = inWin.filter((e) => e.type === 'rule_wait' && (e.u === v || e.t === v || (e.u === undefined && e.t === undefined)) && typeof e.rule === 'string');
  const fired = inWin.filter((e) => typeof e.rule === 'string' && e.type !== 'rule_wait' && e.u === v);

  const parts = [];
  const groups = new Map();
  for (const h of hits) {
    const k = h.an || t('battle.something');
    if (!groups.has(k)) groups.set(k, { who: k, amounts: [], total: 0 });
    const g = groups.get(k);
    g.amounts.push(h.amount);
    g.total += h.amount;
  }
  const ordered = Array.from(groups.values()).sort((a, b) => b.total - a.total).slice(0, MAX_GROUPS);
  for (const g of ordered) {
    const shown = g.amounts.slice(-MAX_HITS_LISTED);
    parts.push(plural(g.amounts.length, t('battle.hit', { who: g.who }), t('battle.hits', { who: g.who })) + ' (' + shown.join(', ') + (g.amounts.length > shown.length ? ', …' : '') + ')');
  }
  if (!hits.length) parts.push(t('battle.no_damage_was_seen_in_the_last_s', { explainwindowms: secs(EXPLAIN_WINDOW_MS) }));

  const lastHeal = heals.length ? heals[heals.length - 1].atMs : null;
  if (lastHeal === null) parts.push(t('battle.no_heal_in_the_last_s', { explainwindowms: secs(EXPLAIN_WINDOW_MS) }));
  else if (to - lastHeal >= 3000) parts.push(t('battle.no_heal_for_s', { to: secs(to - lastHeal) }));
  if (dry.length) parts.push(t('battle.ran_out_of', { x: joinWords(dry.map((d) => thing(d.item)).filter((x, i, a) => a.indexOf(x) === i)) }));
  else if (!ate.length && lastHeal === null) parts.push(t('battle.nothing_eaten_or_drunk'));

  const low = [];
  const vit = who.vitals;
  if (vit && num(vit.mana) !== null && num(vit.manaMax) > 0 && vit.mana / vit.manaMax <= LOW_MANA) low.push(t('battle.at_mana', { name: who.name, mana: Math.round(vit.mana) }));
  for (const o of who.others || []) if (num(o.mana) !== null && num(o.manaMax) > 0 && o.mana / o.manaMax <= LOW_MANA) low.push(t('battle.at_mana', { name: o.name, mana: Math.round(o.mana) }));
  parts.push(...low);

  const rules = [];
  const seenRule = new Set();
  for (const w of waits) {
    if (seenRule.has(w.rule)) continue;
    seenRule.add(w.rule);
    const why = whyWords(w.why);
    rules.push(t('battle.rule_was_waiting', { w: ruleName(w), why: why ? ' ' + t('battle.for', { why }) : '' }));
  }
  const firedBy = new Map();
  for (const f of fired) firedBy.set(f.rule, (firedBy.get(f.rule) || { n: 0, label: ruleName(f) }));
  for (const f of fired) firedBy.get(f.rule).n++;
  for (const [id, r] of firedBy) if (!seenRule.has(id)) rules.push(t('battle.rule_fired', { count: r.n, label: r.label, n: r.n }));

  const last = hits.length ? hits[hits.length - 1] : null;
  const killingBlow = last ? { by: last.an || t('battle.something'), amount: last.amount, ability: typeof last.ability === 'string' ? last.ability : null } : null;
  /* by its name, never its id ("came from a rat king called") */
  const killer = typeof fall.monster === 'string' ? (Object.hasOwn(MONSTERS, fall.monster) ? MONSTERS[fall.monster].name : spell(fall.monster)) : null;

  const lines = [];
  /* the bar's rules, a sentence of their own on the same line (copy 11-06: no "; " joins) */
  const ruled = rules.length ? listWords(rules, Infinity) : '';
  lines.push(words.fell(who.name) + ': ' + parts.join(', ') + '.' + (ruled ? ' ' + ruled.charAt(0).toUpperCase() + ruled.slice(1) + '.' : ''));
  /* a monster's spell names itself: "from Barn Spider’s Venom Spray" (src/data/monster-spells.js), a formula monster's its role's (Heavy Blow) */
  const cast = killingBlow && spellRow(killingBlow.ability);
  const said = cast || (killingBlow && roleSpellRow(killingBlow.ability));
  if (killingBlow) lines.push(t(said ? 'battle.was_from_spell' : 'battle.was_from', { blow: words.blow, amount: killingBlow.amount, by: killingBlow.by, spell: said ? said.n : '' }));
  else if (killer) lines.push(t('battle.came_from_a', { blow: words.blow, killer }));

  const byType = new Map();
  for (const h of hits) byType.set(kindOf(h), (byType.get(kindOf(h)) || 0) + h.amount);
  const damageByType = Array.from(byType, ([type, total]) => ({ type, total })).sort((a, b) => b.total - a.total);

  return { unit: v, name: who.name, atMs: to, headline: lines[0], lines, damageByType, hits: hits.length, killingBlow };
}

/**
 * Explain every death in the retained events whose time is inside the last
 * `sinceMs` window (or all of them), oldest first; a `wipe` is the party
 * dying together, so a wipe reads as one lead line over each hero's story.
 * @param {object[]} events
 * `words` (optional): how a fall and its last blow are said. A mode whose death costs nothing says it its own way (the Burning Tower:
 * "Ashby was spat out", "The last blow"), so its card never reads "died" (src/hunt-view/summary-recorder.js FALL_WORDS).
 * @param {{whoOf: (unit: number, death: object) => object, since?: number, words?: {fell: (name: string) => string, blow: string}}} o
 * @returns {{kind: 'none'|'death'|'wipe', wipe: boolean, deaths: object[]}}
 */
export function explainDeaths(events, o) {
  const since = Number.isInteger(o.since) ? o.since : -Infinity;
  const deaths = events.filter((e) => e.type === 'death' && Number.isInteger(e.u) && e.atMs >= since).sort((a, b) => a.atMs - b.atMs);
  const wipe = events.some((e) => e.type === 'wipe' && e.atMs >= since);
  const words = o.words || DIED;
  const out = deaths.map((f) => explainFall(events, f, o.whoOf(f.u, f), words));
  return { kind: wipe ? 'wipe' : out.length ? 'death' : 'none', wipe, deaths: out };
}
