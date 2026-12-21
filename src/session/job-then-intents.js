// ════════════════════════════════════════════════════════════════════════
// src/session/job-then-intents.js — THE WORK JOB'S "ON COMPLETION" (Tyler 2026-12-21: "Train X skill when job completes";
//   supabase/migrations/1471-job-then-train.sql, staged on claude/project-thread-13w51h).
//
//   jobThenOf(cs)                       the `job_then` section: { train: skill | null, last } or null on a server without 1471 (the
//                                       Work window then draws no On Completion row: nothing is offered that the server cannot keep)
//   setJobThen(account, cs, skill)      ONE hr_job_then_set(p_slot, p_skill, p_idem): the skill to train once a job finishes by itself,
//                                       or null for none. Moves no value; the server checks the skill against its own training grounds
// On ok the hero is taken from the answer's envelope (rule 11); a refusal re-reads once (A20). Display reads only: the server starts the
// training (its sweep), charges the yard and decides every refusal.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const SKILL = /^[a-z_]{1,32}$/;

/** The hero's standing "then", as the server holds it, or null while the server sends no `job_then` section. */
export function jobThenOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('job_then') : undefined;
  if (!isObj(s)) return null;
  const last = isObj(s.last) && typeof s.last.state === 'string' ? { skill: SKILL.test(s.last.skill) ? s.last.skill : null, state: s.last.state,
    why: typeof s.last.why === 'string' ? s.last.why : null } : null;
  return { train: typeof s.train === 'string' && SKILL.test(s.train) ? s.train : null, last };
}

const ready = (account, cs) => !!(account && account.server && cs && cs.status !== 'closed' && Number.isInteger(cs.slot));

/** Set (a skill) or clear (null) the skill this hero trains when a job finishes by itself. */
export function setJobThen(account, cs, skill) {
  if (!ready(account, cs) || !(skill === null || (typeof skill === 'string' && SKILL.test(skill)))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'job_then_set', async () => {
    const ans = await account.server.rpc('hr_job_then_set', { p_slot: cs.slot, p_skill: skill, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) { await afterRefusal(cs, ans); return Object.assign(refusalOf(ans || {}), { verb: 'job_then_set', body: b }); }
    if (typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
    return { ok: true, body: b };
  });
}
