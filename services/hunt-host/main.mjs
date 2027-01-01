#!/usr/bin/env node
// ============================================================================
// services/hunt-host/main.mjs — THE ALWAYS-ON HUNT PROGRAM (Tyler, 2026-12-30: "Yes, hunts first"). NOT RUNNING ANYWHERE; built to be tried on a copy.
//
//   HR_ENGINE_DB_URL=<the engine's own pooled login, port 6543; off this machine with ?sslmode=verify-full, ./link.mjs> SUPABASE_URL=<project url> node services/hunt-host/main.mjs [--port 8787] [--procs <cores - 1>]
//
// One process asks the database every ASK_MS which hunts are due (that ask is also its lease) and deals them to one process a core; those
// play and save them with the live engine's own files (engine.mjs), and answer the pages' own asks at /functions/v1/hr-accrue as the edge
// does. It holds nothing the database does not: stopped at any instant, the next save starts from the last one.
// IT STOPS: on a signal it lets the lease go and the scheduler's next fire has the hunts. Killed, cut off or hung, the lease runs out in 20 s.
// Needs the engine's login only, and the scheduler's secret where the database is on this machine too. Never the service key.
// ============================================================================
import cluster from 'node:cluster';
import { createServer } from 'node:http';
import { availableParallelism } from 'node:os';
import { randomBytes } from 'node:crypto';
import { createRoster } from './roster.mjs';
import { linkFault } from './link.mjs';

const ASK_MS = 2000;
const ASK_LOST_MS = 8000;       // an ask out this long is on a dead connection: a new one is opened
const LOST_ASKS = 3;            // /health says no after this many in a row: up, but playing nobody's hunt
const STUCK_MS = 60000;         // a hunt out this long: its process is ended and another takes its place
const STOP_MS = 8000;
const FULL_MB = 600;            // a process past this hands its hunts back and is replaced: the engine's lookup tables were written for one that is retired
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : Number(argv[i + 1]); };
const PORT = opt('port', 8787);
const say = (o) => console.log(JSON.stringify({ at: new Date().toISOString(), ...o }));
const wordOf = (e) => String((e && (e.code || e.message)) || e).slice(0, 80);

async function primary() {
  const { default: postgres } = await import('postgres');
  const { engineSql, engineExec } = await import('./engine.mjs');
  let sql = null;
  const exec = async (text, params) => {
    sql = sql || engineSql(postgres, process.env.HR_ENGINE_DB_URL, 1);
    let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('no answer')), ASK_LOST_MS); });
    const run = engineExec(sql)(text, params); run.catch(() => {});
    try { return await Promise.race([run, late]); }
    catch (e) { const old = sql; sql = null; old.end({ timeout: 1 }).catch(() => {}); throw e; }
    finally { clearTimeout(timer); }
  };
  const holder = 'host:' + randomBytes(8).toString('hex');
  const roster = createRoster();
  let stopping = false, why = null, failed = 0, tired = null, fresh = null;   // the process to be replaced, and the one taking its place
  const deal = () => { for (let n; !stopping && (n = roster.next());) cluster.workers[n.worker].send({ hunt: n.hunt }); };
  const tell = (w) => w && w.send({ lost: failed >= LOST_ASKS });   // each process answers /health for the whole program
  cluster.on('message', (w, m) => {
    if (m.ready) { tell(w); roster.join(w.id); say({ event: 'ready', worker: w.id, engine: m.ready }); if (w.id === fresh) roster.retire(tired); deal(); }
    else if (m.done) { roster.done(w.id, m.done, m.v); deal(); }
    /* one at a time, and its replacement answers before it rests: a page never meets nobody */
    else if (m.full && tired === null && !stopping) { say({ event: 'full', worker: w.id, mb: m.full }); tired = w.id; fresh = cluster.fork().id; }
  });
  cluster.on('exit', (w, code, sig) => { roster.gone(w.id); if (stopping) return; say({ event: 'worker_ended', worker: w.id, code, sig });
    if (w.id === tired) { tired = null; fresh = null; return; }
    if (w.id === fresh) { tired = null; fresh = null; }   // it never came up: the old one stays
    else setTimeout(() => { if (!stopping) cluster.fork(); }, 1000); });
  for (let i = 0; i < opt('procs', Math.max(1, availableParallelism() - 1)); i++) cluster.fork();

  const ask = async () => {
    try {
      const [r] = await exec('select public.hr_hunt_host_due($1::text, 1000) as a', [holder]);
      if (r.a.held !== roster.held || (r.a.why || null) !== why) say({ event: r.a.held ? 'holding' : 'not_holding', why: r.a.why || r.a.error || null });
      why = r.a.why || null; const back = failed >= LOST_ASKS; failed = 0; if (back) Object.values(cluster.workers).forEach(tell);
      roster.due(r.a); deal();
    } catch (e) { failed += 1; roster.due(null); if (failed === LOST_ASKS) Object.values(cluster.workers).forEach(tell); if (failed === 1 || failed % 30 === 0) say({ event: 'ask_failed', times: failed, why: wordOf(e) }); }
  };
  const loop = async () => { while (!stopping) { const t = Date.now(); await ask();
    for (const id of roster.stuck(STUCK_MS)) { say({ event: 'stuck', worker: id }); if (cluster.workers[id]) cluster.workers[id].process.kill('SIGKILL'); }
    for (const id of roster.idle()) if (cluster.workers[id]) cluster.workers[id].send({ rest: true });
    await new Promise((ok) => setTimeout(ok, Math.max(200, ASK_MS - (Date.now() - t)))); } };
  const report = setInterval(() => say({ event: 'minute', held: roster.held, out: roster.out, waiting: roster.waiting, ...roster.counts }), 60000);

  const stop = async () => {
    if (stopping) return;
    stopping = true; clearInterval(report); say({ event: 'stopping' });
    /* let the saves under way land, then let the lease go: the scheduler never meets one half done */
    for (let t = Date.now(); roster.out && Date.now() - t < STOP_MS;) await new Promise((ok) => setTimeout(ok, 50));
    try { await exec('select public.hr_hunt_host_leave($1::text)', [holder]); } catch (e) { say({ event: 'leave_failed', why: wordOf(e) }); }
    say({ event: 'stopped', ...roster.counts });
    process.exit(0);
  };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
  loop();
}

async function worker() {
  const { loadEngine } = await import('./engine.mjs');
  const { handler, HS, exec, hash, maxBody, maxTick } = await loadEngine();
  process.on('SIGINT', () => {}); process.on('SIGTERM', () => {});   // the first process says when
  process.on('disconnect', () => process.exit(0)); cluster.worker.on('error', () => process.exit(0));   // the first process is gone
  let server = null, dark = false;
  const ticks = !!process.env.HR_TICK_SHARED_SECRET;   // town work comes from the scheduler, signed (services/one-machine: its gate lets no such header in from outside)
  process.on('message', async ({ hunt, rest, lost }) => {
    if (lost !== undefined) { dark = lost; return; }
    /* replaced: it answers the asks it has, drops the idle connections and ends */
    if (rest) { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), STOP_MS); return; }
    let v;
    try {
      v = await HS.settleHunt({ exec, user: hunt.user, slot: hunt.slot, session: hunt.session, mode: 'tick', budget: HS.engineBudget(1e9) });
    } catch (e) { v = { outcome: 'refused', reason: 'error:' + wordOf(e) }; }
    process.send({ done: hunt.instance, v: { outcome: v.outcome, reason: v.reason || null } });
  });
  setInterval(() => { const mb = Math.round(process.memoryUsage.rss() / 1048576); if (mb > FULL_MB) process.send({ full: mb }); }, 60000).unref();
  server = createServer(async (req, res) => {
    try {
      const path = req.url.split('?')[0];
      if (path === '/health' && req.method === 'GET') { res.writeHead(dark ? 503 : 200).end(dark ? 'no database' : 'ok'); return; }
      /* on one machine the database has this program's address alone: its signed post for the daily bug summary is handed on to the part that writes it, which checks the signature */
      const on = ticks && process.env.FUNCTIONS_AT && path === '/functions/v1/bug-digest' && req.headers['x-hr-tick-auth'];
      if (path !== '/functions/v1/hr-accrue' && !on) { res.writeHead(404).end(); return; }
      const chunks = []; let size = 0;
      const most = ticks && req.headers['x-hr-tick-auth'] ? maxTick : maxBody;
      for await (const c of req) { size += c.length; if (size > most) { res.writeHead(413, { connection: 'close' }).end(); req.destroy(); return; } chunks.push(c); }
      if (on) {
        const r = await fetch(process.env.FUNCTIONS_AT + '/bug-digest', { method: 'POST', headers: { 'content-type': 'application/json', 'x-hr-tick-auth': req.headers['x-hr-tick-auth'] }, body: Buffer.concat(chunks), signal: AbortSignal.timeout(100000) });
        res.writeHead(r.status, { 'content-type': 'application/json' }).end(Buffer.from(await r.arrayBuffer())); return;
      }
      const headers = new Headers();
      for (const [k, x] of Object.entries(req.headers)) if (typeof x === 'string' && (ticks || k !== 'x-hr-tick-auth')) headers.set(k, x);
      const ans = await handler(new Request('http://host' + req.url, { method: req.method, headers, ...(size ? { body: Buffer.concat(chunks) } : {}) }));
      res.writeHead(ans.status, Object.fromEntries(ans.headers)).end(Buffer.from(await ans.arrayBuffer()));
    } catch (e) { say({ event: 'ask_threw', why: wordOf(e) }); if (!res.headersSent) res.writeHead(500); res.end(); }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000; server.maxConnections = 2000;
  server.listen(PORT, () => process.send({ ready: hash.slice(0, 12) }));
}

const fault = linkFault(process.env.HR_ENGINE_DB_URL || '');
if (fault) { say({ event: 'not_started', why: fault }); process.exit(2); }
if (cluster.isPrimary) await primary(); else await worker();
