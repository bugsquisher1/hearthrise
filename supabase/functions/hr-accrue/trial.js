// ============================================================================
// supabase/functions/hr-accrue/trial.js — VERBS: A BOSS TRIAL TRY, AND THE CALLER'S BEST PLAYED AGAIN (3231-boss-trials.sql)
//
//   trial_fight  { board } + slot + intentId   hr_trial_open spends a try and answers the hero as the server holds it; five fights on the one
//                engine (src/core/arena/trial.js); hr_trial_close keeps their mean, once. The answer carries the best of the five to watch.
//   trial_film   { board }                      the caller's own best score of the week, fought again from what was stored.
//
// THE WIRE NAMES A HERO AND A BOARD. The hero's gear, the boss, the allies, the dice and the score are the server's. A try spends no stamina, supply or
// gold and pays none; the hero may be hunting meanwhile (a copy fights). A lost answer costs nothing: the same key plays the same dice.
//
// A SECOND PAGE of the same try plays the same fight twice and the database keeps the first score: both are the same number.
//
// THE COST: about 0.7 s of engine time a try, on the worker's one meter with every hunt it settles (hunt-settle.js WORKER_SAFE_MS). A worker with no
// room, or a try still going at TRIAL_MOST_MS, answers test_busy: the try stays open and the next press plays the same dice. A film plays one fight.
// PURE ESM behind the injected one-statement `exec` seam. No `?v=`.
// ============================================================================

import { TRIAL_BOARDS, TRIAL_BOSSES, TRIAL_GROUPS } from '../../../src/data/trials.js';
import { trialFight, trialTry } from '../../../src/core/arena/trial.js';
import { trialClips } from '../../../src/core/arena/trial-clip.js';
import { trialHeroOf } from './trial-hero.js';
import { pack } from './death-replay.js';
import { INTENT_ERRORS } from './intents.js';
import { engineBudget, workerFull, WORKER_RUN_MS } from './hunt-settle.js';

export const TRIAL_OPEN_SQL = 'select public.hr_trial_open($1::uuid, $2::int, $3::text, $4::uuid) as r';
export const TRIAL_CLOSE_SQL = 'select public.hr_trial_close($1::uuid, $2::uuid, $3::bigint, $4::text::jsonb, $5::text::jsonb) as r';
export const TRIAL_SAVED_SQL = 'select public.hr_trial_saved($1::uuid, $2::text) as r';

/** The engine time a press may spend. */
export const TRIAL_MOST_MS = 1200;

/* a press's engine work, charged to the worker's meter before any await, whatever it ends in */
function metered(b, work) {
  const t0 = b.clock();
  try { return work(() => b.clock() - t0 > TRIAL_MOST_MS); } finally { if (b.worker) b.worker.cpuMs += Math.max(0, b.clock() - t0) + WORKER_RUN_MS; }
}

const no = (verb, status, error) => ({ status, body: { ok: false, verb, error } });
/* the database's own refusal, under its HTTP status */
const refused = (verb, r) => {
  const why = (r && typeof r.error === 'string' && r.error) || INTENT_ERRORS.NO_CHARACTER;
  return no(verb, why === 'rate_limited' ? 429 : why === 'closed' ? 403 : why === 'bad_request' ? 400 : 409, why);
};

/* the fight an answer of hr_trial_open or hr_trial_saved describes; null for one this engine has no rows for */
function setupOf(r) {
  const room = TRIAL_BOSSES.find((b) => b.boss === r.boss), group = TRIAL_GROUPS.find((g) => g.id === r.group);
  return room && group && trialHeroOf(r.member) ? { hero: () => trialHeroOf(r.member), room, group, board: r.board, seed: r.seed } : null;
}

/* fight `at` of a try, to watch; null when there was no room to play it */
async function filmOf(b, setup, at) {
  const f = metered(b, (stop) => trialFight({ ...setup, seed: setup.seed + ':' + at, keep: true, stop }));
  return f && { fight: at, score: f.score, ms: f.ms, ended: f.ended, clip: await pack(trialClips(f)) };
}

const bestOf = (fights) => fights.reduce((at, f, i) => (f.score > fights[at].score ? i : at), 0);

/** o.exec, o.user (the VERIFIED JWT subject), o.slot, o.board (request.js readBoard), o.intentId; o.clock and o.worker are the tests' */
export async function runTrialFight(o) {
  const verb = 'trial_fight';
  if (!o.board || !Object.hasOwn(TRIAL_BOARDS, o.board)) return no(verb, 400, INTENT_ERRORS.BAD_BOARD);
  const b = engineBudget(undefined, o.clock, undefined, o.worker);
  if (workerFull(b)) return no(verb, 503, INTENT_ERRORS.TEST_BUSY);
  const [open] = await o.exec(TRIAL_OPEN_SQL, [o.user, o.slot, o.board, o.intentId]);
  const r = open && open.r;
  if (!r || r.ok !== true) return refused(verb, r);
  /* the key was already answered: its score again, and no fight */
  if (r.done) return { status: 200, body: { ok: true, verb, score: r.score, fights: r.fights, view: r.view } };
  const setup = setupOf(r);
  if (!setup) return no(verb, 409, INTENT_ERRORS.NO_ROLE);
  const t = metered(b, (stop) => trialTry({ ...setup, stop }));
  if (!t) return no(verb, 503, INTENT_ERRORS.TEST_BUSY);
  const [close] = await o.exec(TRIAL_CLOSE_SQL, [o.user, r.try, t.score, JSON.stringify(t.fights), JSON.stringify(r.member)]);
  const c = close && close.r;
  if (!c || c.ok !== true) return refused(verb, c);
  return { status: 200, body: { ok: true, verb, score: c.score, fights: c.fights, was: c.was ?? null, title: c.title ?? null, view: c.view, boss: r.boss, film: workerFull(b) ? null : await filmOf(b, setup, bestOf(t.fights)) } };
}

/** o.exec, o.user, o.board. `same` is false when a later version of the game scores the stored fight differently: the page says so. */
export async function runTrialFilm(o) {
  const verb = 'trial_film';
  if (!o.board || !Object.hasOwn(TRIAL_BOARDS, o.board)) return no(verb, 400, INTENT_ERRORS.BAD_BOARD);
  const b = engineBudget(undefined, o.clock, undefined, o.worker);
  if (workerFull(b)) return no(verb, 503, INTENT_ERRORS.TEST_BUSY);
  const [row] = await o.exec(TRIAL_SAVED_SQL, [o.user, o.board]);
  const r = row && row.r;
  if (!r || r.ok !== true) return refused(verb, r);
  const setup = setupOf(r);
  if (!setup) return no(verb, 409, INTENT_ERRORS.NO_ROLE);
  if (!Array.isArray(r.fights) || !r.fights.length) return refused(verb, { error: 'no_replay' });
  const at = bestOf(r.fights), film = await filmOf(b, setup, at);
  if (!film) return no(verb, 503, INTENT_ERRORS.TEST_BUSY);
  return { status: 200, body: { ok: true, verb, score: r.score, same: film.score === r.fights[at].score, fights: r.fights, boss: r.boss, name: r.name, look: r.look, film } };
}
