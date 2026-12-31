// ════════════════════════════════════════════════════════════════════════
// src/shell/bar-draft.js — ONE CHARACTER'S BAR EDIT: THE OPEN SLOT, ITS DRAFT, ONE INTENT.
//
// The bar is a priority list (src/data/condition-metrics.js): slot 1 is tried
// first, the next slot whose conditions pass is the fallback. The bar
// (widgets/action-bar.js: a press, a drag) and the Configure action window
// (windows/configure-action.js) share this state, so they never disagree.
// The draft is display scratch: nothing spends it and nothing else reads it.
// Save, Empty, a move and a drag each send ONE intent, the whole bar restated
// (hr_action_set_options { slots }); `pending` keeps the window's controls off
// until the server has answered and the re-read envelope has replaced
// hunt_settings (CLAUDE.md §6). A refusal names its slot and condition.
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES } from '../data/consumables.js';
import { METRICS, OPERATORS, VALUE_IDS } from '../data/condition-metrics.js';
import { STATUSES } from '../data/statuses.js';
import { BAR_SLOTS, BAR_ANSWER_MS } from '../data/hunt-hud.js';
import { BASIC_INDEX, CHARGE_SHEAF } from '../data/supply-basics.js';
import { isRune } from '../data/supplies.js';
import { runeTierOf, versionLevel } from '../data/runes.js';
import { ITEMS } from '../data/items.js';
import { WEAPON_LESSONS } from '../data/cellar-lessons.js';
import { suggestedConditions, aimsAtMonsters } from '../core/hunt/conditions.js';
import { ROLE_RULES } from '../data/rule-subjects.js';
import { fitConditions, subjectsFor } from './action-tests.js';
import { huntOf, settingsOf, wireSlot } from '../session/hunt-sections.js';
import { groundOfHunt } from '../data/hunt-grounds.js';
import { ABILITIES, abilitySkill, disciplineAbilities, isMove, moveName, moveOf, rivalsOf } from '../data/abilities.js';
import { refusalWords } from './intent-words.js';
import { skillName } from './widgets/bits.js';
import { t, hasText } from '../render/player-text.js';

export const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;
const METRIC = new Map(METRICS.map((m) => [m.id, m]));
const SCRATCH = new WeakMap();   // CharacterSession -> { open: index|null, draft, error, pending, msg }
/* THE HOST (the Hunt prep builder, windows/hunt-prep/builder.js): while it has Configure action open on one of ITS draft's
   slots, the window reads and writes that draft instead of the server's bar. Configure's Save and Empty slot then save the
   whole setup at once through the host's save() (the builder's own Save, ONE intent), so the player never saves twice
   (Tyler 2026-12-20: "it's still making me save action bar changes twice"). { bar(): the draft's slots (wire, a copy),
   set(): the setup's settings-shaped view, write(i, slot|null), move(i, j), after(), save() }. The HUD's own press
   (openSlot) clears it. Under ?ui=iron the window's own copy of the server's bar stands here too (windows/action-iron/copy.js), with
   changed() and send() besides. */
const HOST = new WeakMap();      // CharacterSession -> the host

/** A move the worn weapon (`discipline`, the server's hunt_settings) can't use: the engine drops it (conditions.js heroSlots), so it never fires and spends nothing. */
export function moveOffWeapon(discipline, abilityId) {
  return !!discipline && moveName(abilityId) !== null && moveOf(discipline, abilityId) === null;
}

/** THE BAR OF ANOTHER WEAPON TYPE: `set`'s bar (settingsOf) holds abilities that need a weapon type, and the worn weapon can use none of them (2026-12-23: a bow
    put on over a tank's loadout read Ready, and the hunt locked every ability of the bar). A slot switched Off never fires, so it asks for nothing. The small
    heal does not count: every weapon type has its own (Red Harvest reads as Bind Wounds with a bow on), so it plays on while every attack is locked. */
export function barForAnother(set) { const { off, on } = lockedOf(set); return off > 0 && on === 0; }
/** ...how many of its abilities the worn weapon can't use, and how many it can: { off, on }, read as above. */
export function lockedOf(set) {
  const held = set && set.discipline ? set.slots.filter((/** @type {any} */ sl) => sl && !sl.empty && sl.enabled !== false && sl.action.type === 'ability').map((/** @type {any} */ sl) => sl.action.id) : [];
  const typed = held.filter((id) => ABILITIES[id] && !ABILITIES[id].universal && !isMove(id, 'mend'));
  const off = typed.filter((id) => moveOffWeapon(set.discipline, id)).length;
  return { off, on: typed.length - off };
}

/** This character's bar edit state (created empty on first use). */
export function draftOf(cs) {
  let s = SCRATCH.get(cs);
  if (!s) { s = { open: null, draft: null, was: null, out: null, tab: null, ask: false, error: null, pending: false, msg: '' }; SCRATCH.set(cs, s); }
  return s;
}

/** The server's bar in the wire shape, one entry per slot (null = empty). */
export function serverBar(cs) {
  const set = settingsOf(cs);
  return set ? Array.from({ length: SLOTS }, (_, i) => wireSlot(set.slots[i])) : null;
}

/** Open slot `i` for editing: the draft starts as the server's slot (or a blank one). The HUD's own path: no host. */
export function openSlot(cs, i, kind, grp) {
  HOST.delete(cs);
  openSlotFrom(cs, i, serverBar(cs), kind, grp);
}

/** Open slot `i` of a builder's draft (the host's bar) for editing: Save and Empty slot write back to the host, nothing is sent. */
export function openSlotIn(cs, i, host, kind, grp) {
  HOST.set(cs, host);
  openSlotFrom(cs, i, host.bar(), kind, grp);
}

/* `kind`: what an EMPTY slot is opened for, so Configure action opens on its tab: 'ammo' as an ammo pick (the bar's Ammo socket, action-bar.js), 'food' and
   'spells' from the new interface's groups (hunt-prep/loadout-bar.js, iron-bar.js). Without one it opens on the tab last used.
   `s.grp`: the side of the bar whose + was pressed (widgets/iron-slots.js): that side's slot is the one lit. */
function openSlotFrom(cs, i, bar, kind, grp) {
  const s = draftOf(cs);
  s.open = Number.isInteger(i) && i >= 0 && i < SLOTS ? i : null;
  const cur = bar && s.open !== null ? bar[s.open] : null;
  /* the slot as it opened, so Cancel can put a host's copy back (keepInHost writes every change there as it is made) */
  s.was = cur ? JSON.parse(JSON.stringify(cur)) : null;
  s.out = [];
  s.draft = cur ? Object.assign(JSON.parse(JSON.stringify(cur)), { join: 'and' })
    : { action: { type: kind === 'ammo' ? 'attack_with_item' : 'consume', id: null }, conditions: [], join: 'and' };
  s.tab = !cur && kind ? kind : null;
  s.grp = grp || null;
  s.ask = false;
  s.error = null;
  s.msg = '';
}

/** Open another slot of the bar the open one belongs to, the host's draft or the server's bar (?ui=iron: windows/action-iron/strip.js). */
export function openOther(cs, i, kind) {
  openSlotFrom(cs, i, editBar(cs), kind);
}

/** The bar the open slot belongs to, in the wire shape: the host's draft, else the server's bar. */
export function editBar(cs) {
  const h = HOST.get(cs);
  return h ? h.bar() : serverBar(cs);
}

/** The settings-shaped view the open slot is edited against: the host's setup, else the envelope's hunt_settings. */
export function editSet(cs) {
  const h = HOST.get(cs);
  return h ? h.set() : settingsOf(cs);
}

/** The host whose copy Configure action edits, else null: the server's bar. */
export const hosted = (cs) => HOST.get(cs) || null;

/** Close the open slot and drop its draft (and let go of any host). */
export function closeSlot(cs) {
  const s = draftOf(cs);
  HOST.delete(cs);
  s.open = null; s.draft = null; s.out = []; s.ask = false; s.error = null; s.msg = '';
}

/* A number test starts at the middle of a percent (50) or the lowest count; a yes/no test at yes. */
const startValue = (m) => (m.value === 'pct' ? Math.round((m.range[0] + m.range[1]) / 2) : m.range ? m.range[0] : true);

/**
 * A NEW slot's starting conditions, written on it where the player sees and edits them
 * (Tyler 10-19: the Eat at / Drink at settings are gone; 10-23: nothing hidden stands
 * behind a slot): food under 50% HP, a drink under 30% mana (CONSUMABLE_RULES), an
 * ability its own trigger (a heal under its threshold, an area at two monsters), the
 * engine's one rule (src/core/hunt/conditions.js suggestedConditions). Ammo starts with none.
 */
export function startConditions(a) {
  return suggestedConditions(a);
}

/**
 * The conditions a slot keeps when its pick changes from `was` to `next`: the player's own, unless they are none or still
 * exactly what the game wrote for `was` (its starting conditions, or a default bar's: Raking Shot at 3 targets), which become
 * `next`'s. Of the player's own, one that says nothing about `next` goes: a count of Targets Hit never stays on a food or on an
 * ability that hits one (owner 2026-12-25: Unwrite held "at least 3" and was never used).
 */
export function conditionsAfterPick(conds, was, next) {
  const same = (x) => JSON.stringify(conds) === JSON.stringify(x);
  if (!conds || !conds.length || same(startConditions(was)) || DEFAULT_SLOTS.some((s) => was && s.action.id === was.id && same(s.conditions))) return startConditions(next);
  const kept = fitConditions(conds, next);
  return kept.length ? kept : startConditions(next);
}
/* every slot a default bar writes (rule-subjects.js ROLE_RULES) */
const DEFAULT_SLOTS = Object.values(ROLE_RULES).flat();

/** The rule a pick takes while the tutorial teaches the interrupt (cellar-lessons.js `interrupt`): the weapon's interrupt waits for a wind-up and
    nothing else. Null at any other time, or for any other action. `taught`: the tip up now is that lesson's. */
export function lessonRule(taught, a) {
  return taught && !!a && a.type === 'ability' && Object.values(WEAPON_LESSONS).some((r) => r.stop === a.id) ? [{ metric: 'target_winding_up', op: 'eq', value: true }] : null;
}

/** A fresh condition on the registry's first test. */
export function blankCondition() {
  const m = METRICS[0];
  return { metric: m.id, op: m.ops[0], value: startValue(m) };
}

/** The values a NAMED test offers (condition-metrics.js VALUE_IDS), or null for a number or a yes/no: every effect, and of the moves
    only the worn weapon's own (`discipline`, the server's), since no other can be this hero's last one, with `now`, the one picked. An
    ability reads the last one of its own lane (conditions.js last_move), so it offers that lane's (`a`, the slot's action). */
export function valueIds(m, discipline, now, a) {
  const all = VALUE_IDS[m.value] || null;
  if (m.value !== 'move' || !discipline) return all;
  const lane = a && a.type === 'ability' && ABILITIES[a.id] ? ABILITIES[a.id].lane : null;
  const own = disciplineAbilities(discipline).filter((id) => ABILITIES[id].active && (!lane || ABILITIES[id].lane === lane));
  return now && !own.includes(now) && all.includes(now) ? [now, ...own] : own;
}

/** A condition re-pointed at another test: that test's first comparison, first subject and lowest value. A count starts at
    "at least 1" (any at all: "the pack has at least 1 monster casting at me"), never "fewer than 0", which never holds. */
export function conditionFor(metric, discipline, a) {
  const m = METRIC.get(metric);
  if (!m) return null;
  const any = m.value === 'count' && m.ops.includes('gte'), ids = valueIds(m, discipline, undefined, a);
  const c = { metric: m.id, op: any ? 'gte' : m.ops[0], value: ids ? ids[0] : any ? Math.max(1, m.range[0]) : startValue(m) };
  if (m.subject) c.subject = subjectsFor(m, a)[0];
  return c;
}

/**
 * THE STORE BEHIND A SLOT (Tyler 2026-10-21, designer-confirmed: a slot names ONE
 * item, with no hidden fallback). `rows` are the SERVER's store rows
 * (settingsOf(cs).store, hr_hunt_basic_supplies at its price), never a client
 * copy: with no rows read yet the answer is null. What one use buys:
 *   a store food or drink   that row, per use (it is the slot's item)
 *   a crafted food or drink nothing: own stock only (null)
 *   an ammo line            an arrow's plain partner once yours are gone; a rune nothing (its store row
 *                           feeds spells only: supplies.js isRune); the loaded ammo nothing here: it names
 *                           no item until its caller reads the worn ammo (cast-facts.js stockOf, hunt-go.js shotPlan)
 *   a rune spell            the store rune the slot names; with none, carried runes only
 * { id, name, price, amount } or null.
 */
export function storeOf(a, rows) {
  if (!a || !a.id || !Array.isArray(rows)) return null;
  const row = (b) => ({ id: b.id, name: storeName(b.id), price: b.price, amount: b.amount });
  if (a.type === 'consume') { const b = rows.find((r) => r.id === a.id); return b ? row(b) : null; }
  if (a.type === 'ability') {
    const b = a.store ? rows.find((r) => r.id === a.store) : null;
    return b ? row(b) : null;
  }
  if (a.type === 'attack_with_item' && (a.id === 'loaded' || isRune(ITEMS[a.id]))) return null;
  const b = rows.find((r) => r.partner === a.id);
  return b ? row(b) : null;
}

/** THE SETTINGS AS THE HUNT ON SCREEN SPENDS THEM: in a room whose supplies are free (world-boss.js `freeSupplies`, the engine's `hs.free`) the store
    serves whatever the hero saved and its rows cost nothing, so no tag, tooltip or warning names gold; anywhere else, settingsOf. Never sent. */
export function settingsInHunt(cs) {
  const set = settingsOf(cs), h = set && huntOf(cs), g = h && !h.ended ? groundOfHunt(h.huntId) : null;
  return g && g.freeSupplies === true ? { ...set, free: true, supplySource: 'store', store: set.store.map((r) => ({ ...r, price: 0 })) } : set;
}

/* A store row's name (a label only: every number is the server's row). */
export function storeName(id) {
  return BASIC_INDEX[id] ? BASIC_INDEX[id].n : String(id).replace(/_/g, ' ');
}

/**
 * A RUNE SPELL'S SHOP CHOICE (designer 2026-11-05: every default rune slot starts with its store rune on, shown, and the player can change it; the rune ladder, Tyler
 * 2026-11-05; RUNE SUPPLY PER SLOT, Tyler 2026-11-08: the shop is what "Buy from the rune shop" buys once the ticked runes run out, and
 * "Leave the hunt" is its own choice, src/shell/rune-supply.js): every store row of the spell's family, Plain first, at the
 * server's price a cast. Each row says `needs`, the level its version takes in the spell's skill, and `short` when the
 * hero (`skills`, the server's; null until it has said) is under it (the engine's rule, abilities.js runeFor: it waits,
 * it never casts a cheaper one).
 * [] for every other action (a food or drink slot names its one item).
 */
export function storeChoices(a, rows, skills) {
  if (!a || !Array.isArray(rows)) return [];
  const spell = a.type === 'ability' ? ABILITIES[a.id] : null;
  const family = spell && spell.rune && ITEMS[spell.rune] ? ITEMS[spell.rune].family : null;
  if (!family) return [];
  const skill = abilitySkill(spell);
  const have = skills && skills[skill] && Number.isInteger(skills[skill].level) ? skills[skill].level : null;
  const list = rows.filter((r) => ITEMS[r.partner] && ITEMS[r.partner].family === family && runeTierOf(ITEMS[r.partner]))
    .map((r) => {
      const tier = runeTierOf(ITEMS[r.partner]);
      return { id: r.id, name: storeName(r.id), price: r.price, tier,
        needs: skillName(skill) + ' ' + versionLevel(tier, skill), short: have !== null && have < versionLevel(tier, skill) };
    }).sort((x, y) => x.tier - y.tier);
  return list;
}

/** A shop rune in words: "Scored Fire Rune · 8 g each · 10–17 damage" (`out`: what one cast lands for this hero, cast-facts.js
    outputWords; Tyler 2026-11-08, never a share), or the level it waits for. */
export function storeChoiceWords(c, out) {
  return t(c.short ? 'bar.shop_rune_short' : out ? 'bar.shop_rune' : 'bar.shop_rune_plain', { name: c.name, price: c.price, n: CHARGE_SHEAF, needs: c.needs, out: out || '' });
}

/** The shop rune a freshly picked rune spell starts with: Plain, its family's cheapest row (shown, changeable), else
    none. Never a deeper tier: that is the player's own pick (Tyler 2026-10-21, the game never decides which supply is best). */
export function storeDefault(a, rows) {
  const c = storeChoices(a, rows);
  return c.length ? c[0].id : null;
}

/** A comparison in the words of metric `m`'s kind (condition-metrics.js OPERATORS): "is at most" for a percent, "at least"
    for a count, "has" for an effect. Configure action's picker and the slot's summary both read it. */
export function opWords(op, m) {
  const o = OPERATORS[op];
  return (o && (m && (m.value === 'pct' || m.value === 'count') ? o[m.value] : o.say)) || op;
}

/** What a picker's list is known by, so it is rebuilt only when it changes: its values AND their words (fin3, the owner's "Cast Mend when
    your HP fewer than 50%": a percent and a count take the same six operators in different words, and a list known by its values alone
    kept a count's "fewer than" when the line turned to a percent). `pairs`: [[value, label]]. */
export const pickerKey = (pairs) => pairs.map((p) => p[0] + '\u0001' + p[1]).join('|');

/** A number's unit, read right after it: '%' for a percent ("50%"), a count's noun by the number (" monster", " monsters"), else ''. */
export function unitWords(m, value) {
  if (!m || !m.unit) return '';
  return Array.isArray(m.unit) ? ' ' + m.unit[value === 1 ? 0 : 1] : m.unit;
}

/** A NAMED VALUE's name (condition-metrics.js VALUE_IDS): an effect's status name, a move's ability name; the id itself for an unknown one. */
export function valueName(m, id) {
  return (m && m.value === 'move' ? moveName(id) : m && m.value === 'effect' && STATUSES[id] ? STATUSES[id].name : null) || String(id);
}

/* Whose effect, as the subject of a sentence (an effect test reads "your target lacks Burn", "you have Shielded"). */
const EFFECT_WHO = Object.freeze({ target: 'bar.cond_who_target', ally: 'bar.cond_who_ally' });
const whoOf = (subject) => (subject === 'self' ? t('bar.cond_who_self') : t(EFFECT_WHO[subject] || EFFECT_WHO.target));
/* A yes/no test denied: its " is " read " is not " (every true/false `say` and `tip` holds " is "). */
const denied = (s) => s.replace(new RegExp(' (' + t('bar.cond_is') + ') '), (_, is) => ' ' + t('bar.cond_is_not', { is }) + ' ');

/** One condition as a plain sentence, word for word what Configure action's picker reads (Tyler 2026-11-08, "at or above 2
    what?"): "your HP is at most 50%", "the HP of the lowest ally is below 60%", "it would hit at least 2 monsters", "the party
    has at least 2 heroes under half health". A count names its noun after the number; never a form label. */
export function conditionWords(c) {
  const m = METRIC.get(c.metric);
  if (!m) return c.metric;
  /* ("an enemy is attacking the Healer") */
  if (m.value === 'bool') { const said = m.say + (m.subject ? ' ' + m.subject[subjectKey(m, c.subject)] : ''); return (c.op === 'eq') === (c.value === true) ? said : denied(said); }
  /* "your last move is Rend" */
  if (m.value === 'move') return m.say + ' ' + opWords(c.op, m) + ' ' + valueName(m, c.value);
  if (m.value === 'effect') {
    const who = whoOf(c.subject);
    const verb = c.subject === 'self' ? t(c.op === 'has_effect' ? 'bar.cond_i_have' : 'bar.cond_i_lack') : opWords(c.op, m);
    return who + ' ' + verb + ' ' + valueName(m, c.value);
  }
  /* the subject the picker shows: the condition's, else the first (conditionFor's default) */
  const key = subjectKey(m, c.subject);
  const subject = key ? ' ' + m.subject[key] : '';
  const tail = countTail(m, c.value, key);
  if (tail !== null) return m.say + ' ' + opWords(c.op, m) + ' ' + tail;
  return m.say + (m.subjectAfter ? '' : subject) + ' ' + opWords(c.op, m) + ' ' + c.value + unitWords(m, c.value) + (m.subjectAfter ? subject : '');
}

/* The subject a condition reads: its own when the metric has it, else the metric's first (conditionFor's default); null with none. */
const subjectKey = (m, k) => (m.subject ? (k && Object.prototype.hasOwnProperty.call(m.subject, k) ? k : Object.keys(m.subject)[0]) : null);
const countRow = (m) => 'bar.cond_n_' + m.id;
/* A COUNT READ WITH ITS NOUN (fin3, the owner's "Cast Mend when your HP fewer than 50%"): the text row bar.cond_n_<metric id> holds the
   number, its noun and the subject read after it, picked by the number, so a language with more plural forms than English writes them
   ("2 potwory", "5 potworów"); {who} is the subject's label, {name} a stacking status's name. Null for a metric with no row (it reads its
   data unit). */
function countTail(m, value, key) {
  if (m.value !== 'count' || !hasText(countRow(m))) return null;
  const st = key ? /** @type {Record<string, any>} */ (STATUSES)[key] : null;
  return t('bar.cond_n_' + m.id, { count: Number(value), who: key ? m.subject[key] : '', name: (st && (st.n || st.name)) || '' });
}

/** The noun Configure action's picker reads after its number box ("monsters", "heroes under"): the count's own row with no subject, the
    number taken off, so the picker and the sentence say the same words; else the data unit (unitWords). '' when the metric has none. */
export function countNoun(m, value) {
  if (!m || m.value !== 'count' || !m.unit) return '';
  const row = countRow(m);
  if (!hasText(row)) return unitWords(m, value).trim();
  const words = t('bar.cond_n_' + m.id, { count: Number(value), who: '', name: '' }).trim();
  return words.startsWith(String(value)) ? words.slice(String(value).length).trim() : words;
}

/** One condition as its short label (condition-metrics.js `tip`), the slot's tooltip: "Target health below 30%", "Target is Marked",
    "Target Bleed stacks 3+", "Last move: Rend". A test with no `tip` reads its sentence (conditionWords). */
export function conditionTip(c) {
  const m = METRIC.get(c.metric);
  if (!m || !m.tip) return conditionWords(c);
  const key = m.subject ? (c.subject && Object.prototype.hasOwnProperty.call(m.subject, c.subject) ? c.subject : Object.keys(m.subject)[0]) : null;
  const tip = !key ? m.tip : m.tip.includes('{who}') ? m.tip.replace('{who}', m.subject[key]) : m.tip + ' ' + m.subject[key];
  if (m.value === 'bool') return (c.op === 'eq') === (c.value === true) ? tip : denied(tip);
  if (m.value === 'move' || m.value === 'effect') return t(c.op === 'ne' || c.op === 'lacks_effect' ? 'bar.cond_tip_named_not' : 'bar.cond_tip_named', { label: tip, name: valueName(m, c.value) });
  if (m.value === 'count' && c.op === 'gte') return t('bar.cond_tip_count_plus', { label: tip, value: c.value });
  return t('bar.cond_tip_' + c.op, { label: tip, value: c.value, unit: m.value === 'pct' ? '%' : '' });
}


/**
 * The server's answer to one intent, or { ok:false, error:'timeout' } once
 * BAR_ANSWER_MS has passed (a throw reads as 'network'). Never rejects, so a
 * status line and a pending flag always come back: on the answer, on a
 * refusal or on the timeout. A late answer is not shown here; its effect
 * arrives with the re-read envelope like any other (CLAUDE.md §6).
 */
export function answerWithin(send, ms = BAR_ANSWER_MS) {
  let timer = null;
  const late = new Promise((ok) => { timer = setTimeout(() => ok({ ok: false, error: 'timeout' }), ms); });
  const sent = Promise.resolve().then(send).then((r) => r || { ok: false, error: 'refused' }, () => ({ ok: false, error: 'network' }));
  return Promise.race([sent, late]).finally(() => clearTimeout(timer));
}

/**
 * Send the whole bar as ONE intent. Every control of both surfaces is off
 * until the server answers; on ok `onOk()` runs, on a refusal the error is
 * kept (its slot and condition are shown) with its words. `repaint` runs at
 * the start and the end.
 */
export async function sendBar(cs, bar, repaint, onOk) {
  const set = settingsOf(cs);
  const s = draftOf(cs);
  if (!set || s.pending) return { ok: false, error: 'busy' };
  s.pending = true; s.error = null; s.msg = t('shell.saving');
  repaint();
  const r = await answerWithin(() => cs.setHuntOptions(set.preset, { slots: bar }));
  s.pending = false;
  if (r.ok) { s.msg = ''; if (onOk) onOk(); }
  else { s.error = r; s.msg = refusalWords(r.error); }
  repaint();
  return r;
}

/**
 * THE SLOT AS SAVED: the draft, without an ignore list when its action never aims at a monster (a food, a drink,
 * a heal or a shield: conditions.js aimsAtMonsters, Coordinator 2026-10-23). Such a slot never reads one, so the
 * window hides the choice and a list carried over from an attack slot is dropped rather than kept unseen.
 */
export function slotForSave(d) {
  if (!d || !Array.isArray(d.ignore) || aimsAtMonsters(d)) return d;
  const out = Object.assign({}, d);
  delete out.ignore;
  return out;
}

/**
 * ONE OF A PAIR, AND ONE ULTIMATE (abilities.js rivalsOf: a bar plays one of them, conditions.js placeBar): the OTHER slots of `bar` that hold an ability
 * `action` competes with. The pick stands in the slot the player chose, and those empty on the same Save (Configure Action says so beside the pick:
 * windows/action-iron/facts.js). An Ultimate can take out two: the ability it blocks and the hero's other Ultimate. Pure.
 */
export function rivalSlots(bar, i, action) {
  const others = action && action.type === 'ability' ? rivalsOf(action.id) : [];
  return others.length && Array.isArray(bar) ? bar.flatMap((w, k) => (k !== i && !!w && w.action.type === 'ability' && others.includes(w.action.id) ? [k] : [])) : [];
}
/** `bar` with `slot` in place `i` and its rivals' slots empty. Pure. */
export function withPick(bar, i, slot) {
  const out = bar.slice(), gone = slot ? rivalSlots(bar, i, slot.action) : [];
  out[i] = slot;
  for (const k of gone) out[k] = null;
  return out;
}

/** Own stock that restores more is used before own stock that restores less: the Roast Rat a player just cooked, not the last of the shrimp. Pure. */
export function strongFirst(bar, id) {
  const c = CONSUMABLES[id], own = (w) => !!w && w.action.type === 'consume' && !!CONSUMABLES[w.action.id] && CONSUMABLES[w.action.id].kind === c.kind && CONSUMABLES[w.action.id].source !== 'store';
  const at = bar.map((w, i) => (own(w) ? i : -1)).filter((i) => i >= 0), mine = at.findIndex((i) => bar[i].action.id === id), to = at.findIndex((i) => CONSUMABLES[bar[i].action.id].amount < c.amount);
  if (mine < 0 || to < 0 || to >= mine) return bar;
  const order = at.map((i) => bar[i]), out = bar.slice();
  order.splice(to, 0, order.splice(mine, 1)[0]);
  at.forEach((i, k) => { out[i] = order[k]; });
  return out;
}

/* A host's copy follows the pick as it changes: the rivals a pick took out (`s.out`: [{ i, slot }]) come back once the pick is another's. */
function rivalInHost(h, s, action) {
  for (const o of s.out) h.write(o.i, o.slot);
  const bar = h.bar();
  s.out = rivalSlots(bar, s.open, action).map((i) => ({ i, slot: JSON.parse(JSON.stringify(bar[i])) }));
  for (const o of s.out) h.write(o.i, null);
}

/**
 * A HOSTED EDIT LANDS IN THE HOST'S COPY AS IT IS MADE (the 139 audit's B1: Hunt prep, slot 4, Salted Trout, then the window's Back and Save, and
 * the bar kept Salted Shrimp: Back leaves the page without Configure's own Save, and the pick went with it). The builder's copy is itself unsent
 * until ITS Save, so every change to the open slot is written there at once, whatever way the page is left; Cancel puts the slot back as it
 * opened (cancelOpen). A slot with no action picked yet writes nothing. With no host (the server's bar) nothing changes until Save.
 * Answers whether it wrote.
 */
export function keepInHost(cs) {
  const h = HOST.get(cs), s = draftOf(cs);
  if (!h || s.open === null || !s.draft || !s.draft.action || !s.draft.action.id) return false;
  rivalInHost(h, s, s.draft.action);
  h.write(s.open, JSON.parse(JSON.stringify(slotForSave(s.draft))));
  h.after();
  return true;
}

/**
 * MAY CONFIGURE ACTION BE SHUT NOW? (?ui=iron; owner 2026-12-22 on Supplies: "should be a save button here, clicking the x isn't intuitive".)
 * With changes not saved, the X, Escape and its key leave the window standing and its patch answers the try, as Supplies does (widgets/iron-draft.js).
 * A builder's copy has every change already (keepInHost).
 */
export function mayShutSlot(cs) {
  const h = HOST.get(cs), s = draftOf(cs);
  s.ask = !!h && !!h.send && !s.pending && h.changed();
  return !s.ask;
}

/** Cancel: a host's slot goes back to what it held when it opened (keepInHost may have written it since), then the slot closes. */
export function cancelOpen(cs) {
  const h = HOST.get(cs), s = draftOf(cs);
  if (h && s.open !== null) { rivalInHost(h, s, null); h.write(s.open, s.was ? JSON.parse(JSON.stringify(s.was)) : null); h.after(); }
  closeSlot(cs);
}

/* A host takes the slot as written, the window closes, and the host saves its whole setup (ONE intent, the builder's Save):
   Configure's Save is the only Save the player presses. */
function writeToHost(cs, slot, onOk) {
  const h = HOST.get(cs), s = draftOf(cs);
  rivalInHost(h, s, slot && slot.action);
  h.write(s.open, slot);
  closeSlot(cs);
  if (onOk) onOk();
  h.after();
  if (h.save) h.save();
}

/** Save the open slot's draft into the server's bar (one intent); the slot closes on ok. Into a host's draft: written there, then the host saves the setup. */
export function saveOpen(cs, repaint, onOk) {
  const s = draftOf(cs), h = HOST.get(cs);
  if (s.open === null || !s.draft) return;
  if (h && h.send) { h.send(repaint, onOk); return; }
  if (HOST.has(cs)) { writeToHost(cs, slotForSave(s.draft), onOk); return; }
  const bar = serverBar(cs);
  if (!bar) return;
  /* a food or drink put on an EMPTY slot takes its place among the hero's own, as in Supplies; one picked over another stands where the player put it */
  const next = withPick(bar, s.open, slotForSave(s.draft)), a = s.draft.action;
  sendBar(cs, !bar[s.open] && a && a.type === 'consume' && CONSUMABLES[a.id] && CONSUMABLES[a.id].source !== 'store' ? strongFirst(next, a.id) : next, repaint, () => { closeSlot(cs); if (onOk) onOk(); });
}

/** Empty the open slot on the server (one intent); the slot closes on ok. In a host's draft: emptied there, then the host saves the setup. */
export function emptyOpen(cs, repaint, onOk) {
  const s = draftOf(cs);
  if (s.open === null) return;
  if (HOST.has(cs)) { writeToHost(cs, null, onOk); return; }
  const bar = serverBar(cs);
  if (!bar) return;
  bar[s.open] = null;
  sendBar(cs, bar, repaint, () => { closeSlot(cs); if (onOk) onOk(); });
}

/* THE THREE DROPS (Tyler 10-19: a drag never moves anything it was not told to).
   Each is a pure plan over the server's bar, then ONE intent; nothing on screen
   moves until the re-read envelope says so. A plan is null when it cannot apply. */
const inRange = (i) => Number.isInteger(i) && i >= 0 && i < SLOTS;

/** Onto an EMPTY slot: the action moves there; its old slot empties. */
export function movePlan(bar, from, to) {
  if (!bar || !inRange(from) || !inRange(to) || from === to || !bar[from] || bar[to]) return null;
  const out = bar.slice();
  out[to] = out[from]; out[from] = null;
  return out;
}

/** Swap: the dragged action and the target change places; nothing else moves. */
export function swapPlan(bar, from, to) {
  if (!bar || !inRange(from) || !inRange(to) || from === to || !bar[from] || !bar[to]) return null;
  const out = bar.slice();
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

/**
 * Insert here: the dragged action takes the target slot; the target and the slots
 * after it shift one place later, up to the first empty slot (its old slot counts,
 * once emptied). With no empty slot after the target there is no room: null.
 */
export function insertPlan(bar, from, to) {
  if (!bar || !inRange(from) || !inRange(to) || from === to || !bar[from] || !bar[to]) return null;
  const out = bar.slice();
  const x = out[from];
  out[from] = null;
  let k = to;
  while (k < SLOTS && out[k]) k++;
  if (k >= SLOTS) return null;
  for (let j = k; j > to; j--) out[j] = out[j - 1];
  out[to] = x;
  return out;
}

/** Send a drop's plan (ONE intent); resolves to the server's answer, or { ok:false } when the plan cannot apply. */
export function sendPlan(cs, plan, repaint) {
  const bar = plan(serverBar(cs));
  if (!bar) return Promise.resolve({ ok: false, error: 'no_room' });
  return sendBar(cs, bar, repaint, () => closeSlot(cs));
}

/** Move slot `i` one place earlier (by -1) or later (+1) on the server; an open slot's draft follows it. In a host's draft: no intent. */
export function moveSlot(cs, i, by, repaint) {
  const j = i + by;
  if (!(i >= 0 && i < SLOTS) || j < 0 || j >= SLOTS) return false;
  const s = draftOf(cs);
  const follow = () => { if (s.open === i) s.open = j; else if (s.open === j) s.open = i; };
  const h = HOST.get(cs);
  if (h) { h.move(i, j); follow(); for (const o of s.out) o.i = o.i === i ? j : o.i === j ? i : o.i; repaint(); h.after(); return true; }
  const bar = serverBar(cs);
  if (!bar) return false;
  [bar[i], bar[j]] = [bar[j], bar[i]];
  sendBar(cs, bar, repaint, follow);
  return true;
}
