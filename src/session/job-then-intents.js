// ════════════════════════════════════════════════════════════════════════
// src/session/job-then-intents.js — "TRAIN X WHEN THE JOB COMPLETES": THE ONE ASK (supabase/migrations/1687-job-then-train.sql).
//
//   setJobThen(account, cs, skill)   ONE hr_job_then_set(p_slot, p_skill, p_idem): the combat skill this hero trains when a town job finishes
//                                    by itself, or null for off. The server checks the skill against its own training grounds and stores it;
//                                    it prices nothing here. The yard's fee or the house dummy is the server's call when the job ends.
// On ok the hero is taken from the answer's envelope (rule 11); a refusal re-reads once (A20).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';
import { TRAINING_SKILLS } from '../data/training.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ready = (account, cs) => !!(account && account.server && typeof account.server.rpc === 'function' && cs && cs.status !== 'closed' && Number.isInteger(cs.slot));

/** Store the skill this hero trains when a job finishes by itself (`skill` a TRAINING_SKILLS id), or turn it off (null). */
export function setJobThen(account, cs, skill) {
  if (!ready(account, cs) || (skill !== null && !TRAINING_SKILLS.includes(skill))) return Promise.resolve({ ok: false, error: 'bad_intent', verb: 'job_then_set' });
  return askVia(cs, 'job_then_set', async () => {
    const ans = await account.server.rpc('hr_job_then_set', { p_slot: cs.slot, p_skill: skill, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) {
      await afterRefusal(cs, ans);
      return Object.assign(refusalOf(ans || {}), { verb: 'job_then_set', body: b });
    }
    if (typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
    return { ok: true, body: b };
  });
}
