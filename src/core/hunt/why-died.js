// ============================================================
// src/core/hunt/why-died.js — WHY A HERO DIED, FROM THE HUNT'S OWN RECORD (Tyler 2026-12-24, "Why did we die?")
//
// Reads what the server stored for each hero of a hunt (hr_death_facts, 2200-death-why.sql: its Level and its report, ./report.js) and
// ranks what was wrong. Nothing here is a combat number and nothing spends the answer: it only words the report.
//
// ONE CURRENCY. Every fault is weighed in Danger steps, the unit a Depth is made of: how many steps shallower a party holds a ground with
// that fault than without it. WEIGHT was measured on the engine (2026-12-24: one party with one thing broken, on nine grounds from Level 10
// to 94); tools/why-died-sim.mjs plays lost hunts with a known fault and counts how often the answer is right. The heaviest fault is the
// answer, and a second one is named only when it weighs nearly as much. With no fault worth naming, the party was whole and simply too
// deep for Bold.
//
// ONLY BOLD CAN LOSE A HERO on a Danger ground: Careful and Steady break the pull off at 1 HP (danger.js stanceSave), so "use Steady" is
// always true advice here. Off the scale (a boss room, the Tower) this answers null: those deaths are told by their own cards.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { ABILITIES, heals } from '../../data/abilities.js';
import { CONSUMABLES } from '../../data/consumables.js';
import { scaleRowOf, GEAR_STEPS } from '../../data/danger.js';

/** The causes, in the order a tie is settled. `deep` is what is left when nothing was wrong with the party. */
export const CAUSES = Object.freeze(['no_healing', 'no_mana', 'no_food', 'low_level', 'no_tank', 'low_gear', 'deep']);

/* Danger steps a fault costs, by the party's size where it matters (index: heroes, 0 to 4) */
export const WEIGHT = Object.freeze({
  noHealing: Object.freeze([0, 0, 45, 65, 90]),
  noMana: Object.freeze([0, 0, 45, 65, 90]),
  noFoodHealed: 30,
  noFoodAlone: 90,
  noFoodTank: 15,   // the least a fault may weigh: named before "too deep", never over a measured fault
  noTank: 42,
  gearTier: 15,
  levelMost: 12,
});
const NAMED = 15;          // a fault under this many steps is not worth a sentence
const NEARLY = 0.6;        // a second cause is named from this share of the first
const STARVED = 0.3;       // healing waits on mana this often: the healer was short, whatever its drinks

const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* What one hero brought and how its bar ran, off its report. */
function seatOf(s) {
  const r = isMap(s.report) ? s.report : {}, bar = Array.isArray(r.bar) ? r.bar : [];
  const fired = isMap(r.fired) ? r.fired : {}, waits = isMap(r.waits) ? r.waits : {};
  const wait = (rule, why) => num(isMap(waits[rule]) ? waits[rule][why] : 0);
  const kindOf = (id) => (own(CONSUMABLES, id) ? CONSUMABLES[id].kind : null);
  const slots = (kind) => bar.filter(([, id]) => kindOf(id) === kind).map(([rule]) => rule);
  /* a supply: 'none' with no slot for it, 'gold' or 'stock' when every slot that names it met that wall, else 'ok' */
  const supply = (kind) => {
    const rules = slots(kind);
    if (!rules.length) return 'none';
    if (rules.some((k) => !wait(k, 'no_stock') && !wait(k, 'gold_short'))) return 'ok';
    return rules.some((k) => wait(k, 'gold_short')) ? 'gold' : 'stock';
  };
  /* healing for others; the Staff's counter is no healing plan (it answers a boss) */
  const healRules = bar.filter(([, id]) => own(ABILITIES, id) && heals(ABILITIES[id]) && !ABILITIES[id].counter && ['ally', 'party'].includes(ABILITIES[id].target)).map(([rule]) => rule);
  const cast = healRules.reduce((n, k) => n + num(fired[k]), 0), dry = healRules.reduce((n, k) => n + wait(k, 'mana'), 0);
  const gear = isMap(r.gear) ? r.gear : null;
  return {
    seat: s.seat, died: s.died === true, level: Number.isInteger(s.level) ? s.level : null, known: bar.length > 0,
    healer: healRules.length > 0, cast, starved: cast + dry > 0 ? dry / (cast + dry) : 0,
    tank: bar.some(([, id]) => own(ABILITIES, id) && ABILITIES[id].target === 'taunt'),
    food: supply('food'), drink: supply('drink'),
    tier: gear && num(gear.n) ? (num(gear.w) + num(gear.a) / gear.n) / 2 : null,
  };
}

/* The tier a hero of this Level can wear, and how many tiers under it its kit stands (its weapon as much as its armor). */
const tierAt = (level) => Math.floor((level + GEAR_STEPS.wearAhead) / GEAR_STEPS.tierSteps) + 1;
const tiersUnder = (h, row) => (h.tier === null || h.level === null ? 0
  : Math.max(0, Math.min(tierAt(h.level), Math.round(num(row.gearLevel) / GEAR_STEPS.tierSteps) + 1) - h.tier));

/* The steps a hero under the ground's entry Level gives up. Measured, not the engine's rule alone (amount.js underEntrySteps): its smaller
   health, mana, blows and spell versions count for more, and each Level matters more the higher the ground. */
const stepsUnder = (h, row) => (h.level === null || !Number.isInteger(row.entryLevel) ? 0
  : Math.max(0, row.entryLevel - h.level) * Math.min(WEIGHT.levelMost, row.entryLevel / 3));

/**
 * WHY THIS PARTY LOST A HERO. `facts` = { hunt, risk, step (the Danger step it died at), monster, seats: [{ seat, died, level, report }] };
 * `died` marks the one hero whose death is told.
 * Answers { causes: [{ id, why, seat, steps, ...numbers }], heaviest first, one or two }, or null when the hunt is off the Danger scale or
 * the record is too thin to say (no bar for the hero that died): the caller then says the report shows no clear cause.
 */
export function whyDied(facts) {
  const f = isMap(facts) ? facts : {}, row = scaleRowOf(f.hunt);
  const party = (Array.isArray(f.seats) ? f.seats : []).filter(isMap).map(seatOf);
  const dead = party.find((h) => h.died);
  if (!row || !dead || !dead.known || party.some((h) => !h.known)) return null;
  const n = Math.min(4, party.length), found = [];
  const add = (id, steps, more) => { if (steps >= NAMED) found.push(Object.assign({ id, steps: Math.round(steps) }, more)); };

  const healer = party.filter((h) => h.healer).sort((a, b) => b.cast - a.cast)[0] || null;
  let healed = false;
  if (n > 1 && !healer) add('no_healing', WEIGHT.noHealing[n], {});
  else if (healer) {
    const out = healer.drink !== 'ok', short = healer.starved >= STARVED || (out && healer.starved > 0);
    if (n > 1 && short) add('no_mana', WEIGHT.noMana[n] * (out ? 1 : Math.min(1, healer.starved)), { seat: healer.seat, why: healer.drink });
    healed = !short;
  }
  if (dead.food !== 'ok') add('no_food', healed ? WEIGHT.noFoodHealed : WEIGHT.noFoodAlone, { seat: dead.seat, why: dead.food });
  /* the hero holding the monsters ran dry while another died: nobody else was to blame, and it is something the player can pack (party review 2026-12-30) */
  const dry = dead.food === 'ok' ? party.find((h) => h.tank && !h.died && h.food !== 'ok') : null;
  if (dry) add('no_food', WEIGHT.noFoodTank, { seat: dry.seat, why: dry.food });
  if (n > 2 && !party.some((h) => h.tank)) add('no_tank', WEIGHT.noTank, { seat: dead.seat });

  const under = party.map((h) => ({ h, steps: stepsUnder(h, row) })), most = under.reduce((a, b) => (b.steps > a.steps ? b : a));
  const mean = under.reduce((a, x) => a + x.steps, 0) / n, mine = under.find((x) => x.h === dead).steps;
  const low = mine > 0 ? dead : most.h;
  add('low_level', Math.max(mean, 0.7 * mine), { seat: low.seat, level: low.level, need: row.entryLevel });

  const behind = party.map((h) => tiersUnder(h, row)), worst = behind.indexOf(Math.max(...behind));
  add('low_gear', WEIGHT.gearTier * Math.max(behind.reduce((a, b) => a + b, 0) / n, behind[party.indexOf(dead)]), { seat: party[worst].seat, tiers: Math.round(behind[worst]) });

  found.sort((a, b) => b.steps - a.steps || CAUSES.indexOf(a.id) - CAUSES.indexOf(b.id));
  if (!found.length) return { causes: [{ id: 'deep', steps: 0, seat: dead.seat }] };
  return { causes: found.filter((c, i) => i === 0 || (i === 1 && c.steps >= NEARLY * found[0].steps)) };
}
