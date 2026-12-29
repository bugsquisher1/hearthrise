// ════════════════════════════════════════════════════════════════════════
// src/session/job-queue.js — THE WORK QUEUE: THE JOBS LINED UP BEHIND THE ONE A HERO WORKS (supabase/migrations/3621-work-queue.sql).
//
//   queueOf(cs)                              { max, jobs: [{ id, recipe, amount }], skipped: [{ recipe, amount, why }] }: `skipped` what could not start the
//                                            last time one was due; null when the server sends no section (the queue stays hidden)
//   queueAdd(account, cs, recipe, amount)    ONE hr_job_queue_add: lines a job up; nothing is taken until it starts
//   queueDrop(account, cs, id)               ONE hr_job_queue_drop: takes it off again
// The server starts the next job by itself, for what the hero has then, at the terms a pressed Start has. On ok the hero is the answer's envelope (rule 11).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const RECIPE = /^[a-z][a-z0-9_]{1,63}$/;
const jobsOf = (v) => (Array.isArray(v) ? v.filter((j) => isObj(j) && RECIPE.test(j.recipe) && Number.isSafeInteger(j.amount) && j.amount > 0) : []);

export function queueOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('job_queue') : null;
  if (!isObj(s) || !Number.isInteger(s.max) || s.max < 1) return null;
  return { max: s.max, jobs: jobsOf(s.jobs).filter((j) => typeof j.id === 'string').map(({ id, recipe, amount }) => ({ id, recipe, amount })),
    skipped: jobsOf(isObj(s.last) ? s.last.skipped : null).map(({ recipe, amount, why }) => ({ recipe, amount, why: typeof why === 'string' ? why : null })) };
}

const ask = (cs, verb, send) => askVia(cs, verb, async () => {
  const ans = await send(), b = ans && isObj(ans.body) ? ans.body : {};
  if (!(ans && ans.ok && b.ok === true)) { await afterRefusal(cs, ans); return Object.assign(refusalOf(ans || {}), { verb, body: b }); }
  if (typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
  return { ok: true, body: b };
});
const ready = (account, cs) => !!(account && account.server && cs && cs.status !== 'closed' && Number.isInteger(cs.slot));

export function queueAdd(account, cs, recipe, amount) {
  if (!ready(account, cs) || typeof recipe !== 'string' || !RECIPE.test(recipe) || !Number.isSafeInteger(amount) || amount < 1) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(cs, 'job_queue_add', () => account.server.rpc('hr_job_queue_add', { p_slot: cs.slot, p_recipe: recipe, p_amount: amount, p_idem: newIdem() }));
}
export function queueDrop(account, cs, id) {
  if (!ready(account, cs) || typeof id !== 'string') return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(cs, 'job_queue_drop', () => account.server.rpc('hr_job_queue_drop', { p_slot: cs.slot, p_id: id }));
}
