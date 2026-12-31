// ============================================================================
// supabase/functions/hr-accrue/talent-test.js — VERB: TEST A TALENT BUILD BEFORE SPENDING POINTS.
//
// "What would this build do for me?" The caller names a hero and a draft. The server reads the account's own company
// (hr_talent_test_read, 1946-talent-roads.sql), plays the same practice fights with the build the hero holds and with the draft
// (src/core/practice-run.js, the engine every hunt plays), and answers damage, healing, damage taken and mana a minute for each
// with the spread those numbers carry.
//
// IT CHANGES NOTHING. One statement, the read; its only write is the rate counter. No envelope, no XP, no loot, no supply, no
// saved build. The fight is built from a copy of the hero, and nothing of it goes back to the database.
//
// THE SAME DRAFT GIVES THE SAME ANSWER. The dice are this file's constants, the clock is fixed, supplies never run out, and timed
// food and drink bonuses are left out. The answer moves only when the hero, its company or its ground does, or when a slow
// machine finishes fewer fights, which widens the spread it states.
//
// THE COST: about 0.6 s of engine time a press, 0.9 s on a cold start (tests/talent-test.mjs --cost, a 4-core container; the edge is unmeasured). TEST_BUDGET_MS stops it there,
// under the edge's 2 s of CPU a worker, and it is on the worker's one meter with every hunt it saves (hunt-settle.js WORKER_SAFE_MS): one with no
// room, or with less than the fewest fights need, answers test_busy: a page asks again, as boss-trials.js does.
//
// PURE ESM behind the injected one-statement `exec` seam. No `?v=`.
// ============================================================================

import { ITEMS } from '../../../src/data/items.js';
import { MONSTERS } from '../../../src/data/monsters.js';
import { SUPPLIES } from '../../../src/data/supplies.js';
import { huntGroundOf } from '../../../src/core/hunt-ground.js';
import { buildProblems, buildOn } from '../../../src/core/roads.js';
import { PRACTICE, practiceGround, practiceTest } from '../../../src/core/practice-run.js';
import { stanceAt } from '../../../src/core/hunt/danger.js';
import { memberInput, heroOf, meteredRun, workerReady } from './hunt-settle.js';
import { seederFor } from './hunt-seed.js';
import { INTENT_ERRORS } from './intents.js';

export const VERB = 'talent_test';
/** The engine time a press may spend, and the most it may take to reach the fewest fights a spread needs. */
export const TEST_BUDGET_MS = 1000;
export const TEST_MOST_MS = 1500;
/* THE PRACTICE DICE: this file's own words, never a hunt's secret, so an answer says nothing about any hunt under way */
const PRACTICE_SECRET = '1565';
const practiceSeeds = (i) => seederFor(PRACTICE_SECRET, 'practice:' + i);
/* supplies and gold that never run out in a minute: what a build does, not what is in the bag */
const PLENTY = 1000000;
const HOUR_MS = 3600000;

export const TEST_READ_SQL = 'select public.hr_talent_test_read($1::uuid, $2::int, $3::text::jsonb) as r';

const perfNow = () => (globalThis.performance && typeof globalThis.performance.now === 'function' ? globalThis.performance.now() : Date.now());
const no = (status, error) => ({ status, body: { ok: false, verb: VERB, error } });

/* every supply the bar names or the hero has loaded, in plenty */
function practiceBag(session, equipment) {
  const bag = {};
  const walk = (v) => {
    if (typeof v === 'string') { if (Object.prototype.hasOwnProperty.call(SUPPLIES, v)) bag[v] = { loaded: PLENTY }; } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(session.bar);
  walk(equipment);
  return bag;
}

/* what a hero has learned, the draft in place of its build on that weapon type, its Hearth and its Favored Enemy */
const withDraft = (talents, d) => ({ weapons: { ...(talents.weapons || {}), [d.weapon]: d.build }, hearth: d.hearth, favored: d.favored });

/**
 * THE COMPANY AS IT WALKS INTO A PRACTICE FIGHT: the settle's own member input (hunt-settle.js memberInput, heroOf) from the read, whole and
 * rested on the practice clock, the tested hero on `draft` (null: what it has learned). Built afresh for every fight: a fight moves its copy. Null when a hero has no role.
 */
export function practiceLineup(read, slot, draft) {
  const inst = { id: 'practice', hunt: read.hunt };
  const at = PRACTICE.startMs;
  const out = [];
  for (const m of read.members) {
    const mine = Number(m.slot) === slot;
    const s = m.session || {};
    const talents = m.state && m.state.talents;
    const session = { ...s, hunt_from_ms: at, settled_to_ms: at, next_swing_at_ms: at, swing_index: 0, bag: practiceBag(s, m.state && m.state.equipment), carry: {}, cover: {},
      gold_floor: 0, stamina_ms: null, hours_limit: null, leave_at_ms: null, change_at_ms: null, carry_at_ms: null, enabled: true,
      options: { ...(s.options || {}), stop_rules: [], risk: read.risk, danger: read.step } };
    const mi = memberInput({ ...m, session, live_xp: null, unit_id: null, leave_together: false, fall_together: false,
      state: { ...m.state, buffs: [], talents: talents && { ...talents, auto: false, ...(mine && draft ? withDraft(talents, draft) : {}) } },
      worn_imbues: Array.isArray(m.worn_imbues) ? m.worn_imbues.map((w) => ({ ...w, msLeft: HOUR_MS })) : null }, inst, m.perks && m.perks.ok === true ? m.perks : null);
    mi.hp = Number.MAX_SAFE_INTEGER;
    mi.gold = PLENTY * PLENTY;
    mi.bagCap = null;
    mi.hero = heroOf(mi);
    /* the asking hero needs a weapon with a role; a company hero with none stays home, as it does at a Start */
    if (!mi.hero) { if (mine) return null; continue; }
    out.push(mi);
  }
  return out;
}

/** The answer's body from the read and the draft, in at most `ms` of engine time: { ok, ... } or a named refusal's { status, body }. No I/O. */
export function testFrom(read, slot, draft, clock, ms = TEST_MOST_MS) {
  const where = huntGroundOf(read.hunt);
  const ground = where && practiceGround(where.ground, stanceAt(where.ground, read.risk, read.step), MONSTERS);
  if (!ground) return no(409, INTENT_ERRORS.NO_GROUND);
  if (buildProblems(buildOn(withDraft({}, draft), draft.weapon), read.level).length) return no(409, INTENT_ERRORS.BAD_DRAFT);
  const company = practiceLineup(read, slot, null);
  if (!company) return no(409, INTENT_ERRORS.NO_ROLE);
  const me = company.find((m) => m.slot === slot);
  /* a build for a weapon type the hero does not hold would answer no difference at all */
  if (!me.hero.roads || me.hero.roads.weapon !== draft.weapon) return no(409, INTENT_ERRORS.BAD_DRAFT);
  const r = practiceTest({ lineup: (which) => practiceLineup(read, slot, which ? draft : null), key: me.key,
    ground, grid: where.grid, items: ITEMS, monsters: MONSTERS, seedOf: practiceSeeds, clock, budgetMs: Math.min(TEST_BUDGET_MS, ms), mostMs: ms });
  if (!r.ok) return r.why === 'no_fight' ? no(409, INTENT_ERRORS.TEST_NO_FIGHT) : no(503, INTENT_ERRORS.TEST_BUSY);
  return { status: 200, body: { ok: true, verb: VERB, hunt: read.hunt, risk: read.risk, step: read.step, heroes: company.length, level: read.level,
    fights: r.pairs, seconds: r.seconds, metrics: r.metrics } };
}

/**
 * THE VERB.
 * @param o.exec   (text, params) => Promise<rows[]>
 * @param o.user   the VERIFIED JWT subject. Never a request field.
 * @param o.slot   the hero
 * @param o.draft  request.js readDraft: { weapon, build, hearth, favored }, or null
 * @param o.clock, o.worker  test seams: ms, and the worker's meter
 */
export async function runTalentTest(o) {
  if (!o.draft) return no(400, INTENT_ERRORS.BAD_DRAFT);
  if (!workerReady(o.worker)) return no(503, INTENT_ERRORS.TEST_BUSY);
  const draft = { ...o.draft };
  const [row] = await o.exec(TEST_READ_SQL, [o.user, o.slot, JSON.stringify(draft)]);
  const read = row && row.r;
  if (!read || read.ok !== true) {
    const why = (read && read.error) || INTENT_ERRORS.NO_CHARACTER;
    return no(why === 'rate_limited' ? 429 : why === 'closed' ? 403 : 409, why);
  }
  const clock = o.clock || perfNow;
  return meteredRun((_, ms) => testFrom(read, o.slot, draft, clock, ms), TEST_MOST_MS, o.worker, clock) || no(503, INTENT_ERRORS.TEST_BUSY);
}
