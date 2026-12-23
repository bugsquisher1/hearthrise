// ════════════════════════════════════════════════════════════════════════
// src/session/job-then-sections.js — "TRAIN X WHEN THE JOB COMPLETES", AS THE SERVER HOLDS IT
//   (supabase/migrations/1687-job-then-train.sql, the `job_then` section, hr_job_then_section).
//
//   job_then.train   the combat skill this hero trains when a town job finishes by itself, or null (off)
//   job_then.last    what came of the last job that finished with a skill set: { job, skill, state, at, place?, fee?, why?, purse?, need? },
//                    state pending (the server opens the session within the minute) | started | waited (why says what stopped it)
// Display only: every envelope replaces it, and the server decides every start and its price.
// ════════════════════════════════════════════════════════════════════════
import { TRAINING_SKILLS } from '../data/training.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const STATES = Object.freeze(['pending', 'started', 'waited']);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);

/** The hero's train-after-a-job setting: { train, last }, `train` a TRAINING_SKILLS id or null, `last` null or { skill, state, place, fee,
    why, purse, need }; null when the server sends no section (an older database: the control stays hidden). */
export function jobThenOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('job_then') : undefined;
  if (!isObj(s) || !('train' in s)) return null;
  const train = TRAINING_SKILLS.includes(s.train) ? s.train : null;
  const l = isObj(s.last) && STATES.includes(s.last.state) && TRAINING_SKILLS.includes(s.last.skill) ? s.last : null;
  return {
    train,
    last: l ? {
      skill: l.skill, state: l.state, place: typeof l.place === 'string' ? l.place : null, fee: count(l.fee),
      why: typeof l.why === 'string' ? l.why : null, purse: count(l.purse), need: count(l.need),
      at: typeof l.at === 'string' ? Date.parse(l.at) : null,
    } : null,
  };
}
