// ════════════════════════════════════════════════════════════════════════
// src/shell/action-table.js — CONFIGURE ACTION'S TABLE, SENTENCE AND COMPARISON (pure).
//
// Tyler 2026-10-21 (designer-confirmed): a bar slot names ONE item and the game
// never judges which is best. A crafted food or drink comes from the hero's own
// stock only; a store food or drink is bought per use; the player builds the
// fallback by slot ORDER. This module turns the catalogue into what the window
// shows (art direction spec 2026-10-21, docs/ART_DIRECTION.md):
//   tableOf(tab, ctx)     the rows a tab offers, in runs (Food, Drink, Ammo), each
//                         row its numbers; store numbers are the SERVER's rows
//                         (hunt_settings.store), never a client copy; sorted
//                         cheapest per point, unpriced last, ties the bigger first
//   sentenceOf(action)    the slot read as words ("Eat", "Cast", "Shoot with")
//   compareLines(a, b)    the hovered row against the picked one, in signed words
//   wasteLine(row, …)     "At 60% health you'll only be missing 162 HP, so 54 of this food's 216 HP would go to waste."
//   effectLine(row)       "Heals 108 HP right away, then 108 more over 6 seconds. Food and drink share a 2-second cooldown."
//   kindLine(row)         "Food from the store, bought as you eat it" / "Your own food, 12 carried"
// No DOM, no clock, no state. Nothing here gates or spends anything.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from '../data/abilities.js';
import { CONSUMABLES, CONSUMABLE_RULES } from '../data/consumables.js';
import { SUPPLIES } from '../data/supplies.js';
import { ITEMS } from '../data/items.js';
import { HUNT_ROLES, shootsItem } from '../data/hunt-roles.js';
import { ATTACK_KINDS } from '../data/condition-metrics.js';
import { itemName, abilityName, runeWords } from './widgets/bits.js';
import { CHARGE_SHEAF } from '../data/supply-basics.js';
import { shortOf } from './item-lore.js';
import { castOf } from './cast-facts.js';
import { rowNeed } from './action-facts.js';
import { t } from '../render/player-text.js';
import { dec } from '../data/lang.js';
import { whole } from '../render/format.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const secs = (ms) => dec(ms % 1000 ? (ms / 1000).toFixed(1) : ms / 1000);

/** The column headers of a run (the sort column says "cheapest first"). */
const cols = (...ids) => Object.freeze(ids.map((id) => (Array.isArray(id) ? t(id[0], id[1]) : id ? t(id) : '')));
export const RUN_COLUMNS = Object.freeze({
  /* three columns (Tyler 2026-12-20, "this is confusing"): what one heals, what one costs (the store's price, or how many of your own the bag
     holds), and whole gold per 100 points, the sorted column (0.07 g per HP read as nothing; a column of "store" read as nothing) */
  food: cols('bar.col_heals', 'bar.col_cost', 'bar.col_per_100_hp'),
  drink: cols('bar.col_mana', 'bar.col_cost', 'bar.col_per_100_mana'),
  /* an ammo's price is a sheaf's (CHARGE_SHEAF shots): one column says it (playtest 2026-12-01: "Gold" and "g per shot" stood side by side) */
  ammo: cols('bar.col_damage', '', ['bar.col_per_shot', { n: CHARGE_SHEAF }], 'bar.col_carry'),
  /* three numbers: what a locked spell needs is said under its name (rowNeed), not in a column of its own */
  spells: cols('bar.col_mana', 'bar.col_cooldown', 'bar.col_rune'),
});
const RUN_LABEL = Object.freeze({ food: t('bar.run_food'), drink: t('bar.run_drink'), ammo: t('bar.run_ammo') });

/* The store row a crafted ammo or rune falls back to, from the SERVER's rows. */
const partnerRow = (store, id) => (store || []).find((r) => r.partner === id) || null;
const countOf = (bag, id) => (bag ? (bag.find((l) => l.id === id) || { qty: 0 }).qty : null);

/* A food or drink row. A store row is priced by the server; a crafted one is own stock only. */
function supplyRow(c, store, bag) {
  const srv = c.source === 'store' ? (store || []).find((r) => r.id === c.id) : null;
  /* A store row the server has not sent reads "—" (never a client copy of its numbers). */
  const amount = srv ? srv.amount : c.source === 'store' ? null : c.amount;
  const price = srv ? srv.price : null;
  const carry = c.source === 'store' ? 'store' : countOf(bag, c.id);
  return { action: { type: 'consume', id: c.id }, kind: c.kind, name: itemName(c.id),
    store: c.source === 'store', amount, price, per: price !== null && amount > 0 ? price / amount : null, carry,
    unpriced: c.source === 'store' ? price === null : false, none: c.source !== 'store' && !(carry > 0) };
}

/* An ammo row: own stock first, then its plain partner per shot (the server's price; Tyler 2026-10-23:
   arrows are bought from the store like anything else). A rune is no ammo (tableOf leaves it out). */
function ammoRow(id, store, bag) {
  if (own(ATTACK_KINDS, id)) return { action: { type: 'attack_with_item', id }, kind: 'ammo', name: t('bar.loaded_ammo'), store: false, amount: null, price: null, per: null, carry: null, unpriced: false, none: false };
  const it = ITEMS[id] || {};
  const p = partnerRow(store, id);
  const carry = countOf(bag, id);
  return { action: { type: 'attack_with_item', id }, kind: 'ammo', name: itemName(id), store: false,
    amount: Number(it.rangeStrB || it.magicStrB || it.strB) || 0, price: p ? p.price : null, per: p ? p.price : null, carry,
    unpriced: !p, none: !(carry > 0) && !p };
}

/* Cheapest per point first; unpriced rows last; on a tie the bigger first, then the name. */
const byValue = (a, b) => ((a.per === null) - (b.per === null)) || ((a.per || 0) - (b.per || 0))
  || ((b.amount || 0) - (a.amount || 0)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/* Ammo up its ladder (playtest 2026-12-01: Steel stood over Iron): what the worn weapon shoots first, then the weaker shot, then the cheaper,
   then the name. */
const byTier = (a, b) => (a.locked - b.locked) || ((a.amount || 0) - (b.amount || 0)) || ((a.price === null) - (b.price === null))
  || ((a.price || 0) - (b.price || 0)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * The runs a tab shows: [{ kind, label, head (its name column's head: the run's name, else "Name"), cols, rows }], plus `empty` (why there is
 * nothing to pick) when no run has a row. `ctx` = { discipline, role (the server's, hunt_settings), bag (the server's
 * inventory rows), store (the server's store rows: settingsOf(cs).store), skills and set (the server's skills and
 * hunt_settings: a spell's mana is the version it would cast, cast-facts.js castOf), picked (the slot's action: the spell it
 * holds shows the price of the store rune it names, never Plain's) }.
 */
export function tableOf(tab, ctx) {
  const c = ctx || {};
  const disc = c.discipline || null;
  if (tab === 'spells') {
    /* Every spell in the game, a rune spell with its rune on its row (Tyler 2026-11-08: one Spells tab), the weapon's own first
       (castable, then the catalogue's order): one the weapon cannot cast, or that waits for a level in its skill (the server's
       `skills`), is still listed and can be picked, LOCKED, with what it needs (action-facts.js rowNeed: "Wand", "Melee 10"). */
    const rows = Object.values(ABILITIES).filter((a) => a.active).map((a) => {
      const p = a.rune ? partnerRow(c.store, a.rune) : null;
      const picked = c.picked && c.picked.id === a.id ? c.picked : null;
      /* its mana is the version it would cast for this hero (cast-facts.js castOf): the pick's own supply, else what a pick starts with */
      const cast = castOf(picked || { type: 'ability', id: a.id, ...(p ? { store: p.id } : {}) }, c);
      const need = rowNeed({ type: 'ability', id: a.id }, { discipline: disc, skills: c.skills });
      return { action: { type: 'ability', id: a.id }, kind: 'spells', name: abilityName(a.id), store: false,
        amount: cast ? cast.mana : a.mana, price: null, per: null, carry: null,
        cooldown: t('bar.secs', { secs: secs(a.cdMs) }), rune: a.rune ? t('bar.cost_rune', { rune: runeWords(a.rune, 1) }) : '—', unpriced: false, none: false,
        locked: !!need, need };
    });
    rows.sort((a, b) => a.locked - b.locked);
    return { runs: rows.length ? [{ kind: tab, label: null, head: t('bar.col_name'), cols: RUN_COLUMNS[tab], rows }] : [], empty: rows.length ? null : t('bar.no_spells') };
  }
  const runs = [];
  if (tab === 'food') {
    for (const kind of ['food', 'drink']) {
      const rows = Object.values(CONSUMABLES).filter((x) => x.kind === kind).map((x) => supplyRow(x, c.store, c.bag)).sort(byValue);
      if (rows.length) runs.push({ kind, label: RUN_LABEL[kind], head: RUN_LABEL[kind], cols: RUN_COLUMNS[kind], rows });
    }
    return { runs, empty: runs.length ? null : t('bar.no_food') };
  }
  if (tab !== 'ammo') return { runs, empty: null };
  /* THE SHOTS (hunt-roles.js shootsItem, the engine's rule): only ammo some weapon can loose is offered — a
     whetstone sharpens a Melee weapon from the ammo slot and is no one's shot (Andy 2026-10-23: a bow loosed
     Copper Whetstones from an attack slot), nor is a rune (it fuels spells only, Tyler 2026-10-23) — and one the
     worn weapon cannot shoot is listed LOCKED, as a spell is. */
  const roles = Object.keys(HUNT_ROLES);
  const ammo = Object.keys(ATTACK_KINDS).concat(Object.values(SUPPLIES).filter((r) => r.kind === 'ammo' && roles.some((k) => shootsItem(k, ITEMS[r.id]))).map((r) => r.id))
    .map((id) => {
      /* under its skill it is locked too, and keeps its place on a bar for the level (abilities.js shotLine); `skills` is the server's */
      const short = shortOf(id, c.skills, null);
      return Object.assign(ammoRow(id, c.store, c.bag), { locked: !own(ATTACK_KINDS, id) && (!shootsItem(c.role, ITEMS[id]) || !!short), lockWhy: short ? short.text : null,
        need: rowNeed({ type: 'attack_with_item', id }, { role: c.role, skills: c.skills }) });
    });
  const loaded = ammo.filter((r) => own(ATTACK_KINDS, r.action.id));
  runs.push({ kind: 'ammo', label: RUN_LABEL.ammo, head: RUN_LABEL.ammo, cols: RUN_COLUMNS.ammo, rows: loaded.concat(ammo.filter((r) => !own(ATTACK_KINDS, r.action.id)).sort(byTier)) });
  return { runs, empty: null };
}

/** What the details pane says before a row is pointed at or picked (an empty slot): "Pick a spell to see what it does". */
export const pickHint = (tab) => t('bar.pick_' + (tab === 'food' || tab === 'ammo' ? tab : 'spells'));

/** The row of `action` in a table, or null. */
export function rowIn(table, action) {
  if (!table || !action || !action.id) return null;
  for (const run of table.runs) for (const r of run.rows) if (r.action.type === action.type && r.action.id === action.id) return r;
  return null;
}

/** The row's cells as text, in its run's column order (unknown values read "—", never 0). */
export function cellsOf(r) {
  const dash = (v) => (v === null || v === undefined ? '—' : v);
  if (r.kind === 'spells') return [String(r.amount), r.cooldown, r.rune];
  const carry = r.carry === null ? '—' : r.carry > 0 ? '×' + r.carry : t('bar.cell_none');
  /* (its cell 1 is empty and hidden, hunt.css .is-ammo: the price stands once, under "g per shot", the sorted column) */
  if (r.kind === 'ammo') return [r.amount ? '+' + r.amount : '—', '', dash(r.price), carry];
  /* a store row's price, or how many of your own the bag holds; then whole gold per 100 points (Tyler 2026-12-20) */
  const cost = r.store ? (r.price === null ? '—' : t('bar.stat_gp', { n: whole(r.price) })) : r.carry > 0 ? t('bar.cell_in_bag', { n: whole(r.carry) }) : t('bar.cell_none_in_bag');
  return [dash(r.amount), cost, r.per === null ? '—' : t('bar.stat_gp', { n: whole(per100(r.per)) })];
}

/** Whole gold per 100 points of a cost per point (at least 1 when it costs anything). */
export const per100 = (per) => (per > 0 ? Math.max(1, Math.round(per * 100)) : 0);
function unusedEnd() {
}

/** The slot's verb and object, as the sentence starts: { verb, item, note }. */
export function sentenceOf(action) {
  if (!action || !action.id) return { verb: '', item: '', note: '' };
  /* (a spell's rune is its cost line's, in the detail pane: "Cost: 30 mana · 1 Scored Fire Rune (8 g)", Tyler 2026-11-08) */
  if (action.type === 'ability') return { verb: t('bar.verb_cast'), item: abilityName(action.id), note: '' };
  /* WHICH ARROWS FIRE (Andy #63; src/core/hunt/conditions.js attackOrder, the engine's one order): what you carry
     first, the worn ammo ahead of the bar's other ammo unless a slot has conditions, the store last. */
  if (action.type === 'attack_with_item') {
    const worn = own(ATTACK_KINDS, action.id);
    return { verb: t('bar.verb_shoot'), item: worn ? t('bar.the_loaded_ammo') : itemName(action.id), note: worn ? t('bar.note_loaded') : t('bar.note_shot') };
  }
  const c = CONSUMABLES[action.id];
  return { verb: c && c.kind === 'drink' ? t('bar.verb_drink') : t('bar.verb_eat'), item: itemName(action.id), note: '' };
}

/** The hovered row against the picked one, one fact a line, in words ([] when there is nothing to compare). */
export function compareLines(row, picked) {
  if (!row || !picked || row === picked || row.kind !== picked.kind || !['food', 'drink'].includes(row.kind)) return [];
  const food = row.kind === 'food';
  const by = (d, more, less, same, extra) => t(d > 0 ? more : d < 0 ? less : same, Object.assign({ n: Math.abs(d) }, extra));
  const out = [];
  if (row.amount !== null && picked.amount !== null) out.push(food ? by(row.amount - picked.amount, 'bar.cmp_heals_more', 'bar.cmp_heals_less', 'bar.cmp_same_heal')
    : by(row.amount - picked.amount, 'bar.cmp_mana_more', 'bar.cmp_mana_less', 'bar.cmp_same_mana'));
  if (row.price !== null && picked.price !== null) out.push(by(row.price - picked.price, 'bar.cmp_gold_more', 'bar.cmp_gold_less', 'bar.cmp_same_gold'));
  if (row.per !== null && picked.per !== null && picked.per > 0) {
    const ratio = Math.round((row.per / picked.per) * 10) / 10;
    if (ratio !== 1) out.push(t(food ? 'bar.cmp_per_more' : 'bar.cmp_per_more_mana', { ratio: dec(ratio) }));
  }
  return out;
}

/**
 * The honest cost of a big heal: "At 60% health you'll only be missing 162 HP, so 54 of this food's 216 HP would go to waste."
 * `pct` is the slot's own "at or below N%" (its first HP / mana test), `max` the server's max pool.
 */
export function wasteLine(row, pct, max) {
  if (!row || !['food', 'drink'].includes(row.kind) || !(row.amount > 0) || !(max > 0) || !Number.isFinite(pct)) return '';
  const missing = Math.round((max * (100 - pct)) / 100);
  const lost = row.amount - missing;
  return lost > 0 ? t(row.kind === 'food' ? 'bar.waste_hp' : 'bar.waste_mana', { pct, missing, lost, amount: row.amount }) : '';
}

/** Food and drink's shared rule, in this row's own numbers: what lands at once, what comes after, and the shared wait. */
export function effectLine(row) {
  if (!row || !['food', 'drink'].includes(row.kind)) return '';
  const now = row.amount > 0 ? Math.round((row.amount * CONSUMABLE_RULES.instantPct) / 100) : null;
  return now === null ? '' : t(row.kind === 'food' ? 'bar.effect_food' : 'bar.effect_drink',
    { now, later: row.amount - now, secs: secs(CONSUMABLE_RULES.overTimeMs), lane: secs(CONSUMABLE_RULES.laneMs) });
}

/** The detail pane's line under a food or drink's name: where it comes from ("Food from the store, bought as you eat it", "Your own food, 12 carried"). */
export function kindLine(row) {
  if (!row || !['food', 'drink'].includes(row.kind)) return '';
  if (row.store) return t('bar.kind_store_' + row.kind);
  return Number.isInteger(row.carry) && row.carry > 0 ? t('bar.kind_own_' + row.kind, { n: row.carry }) : t('bar.kind_own_none_' + row.kind);
}
