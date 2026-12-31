// ════════════════════════════════════════════════════════════════════════
// tests/outside-watch.mjs — THE OUTSIDE WATCH TELLS OF A STOPPED DATABASE WHILE IT IS STOPPED, ADDS NO LOAD TO IT, AND KEEPS THE EVIDENCE (services/outside-watch).
//
// The real watch.js and rules.js on a made-up clock: a stand-in server that can stop, refuse or slow down, and a stand-in Discord. No network, no waiting.
//   OW2-FREEZE   a short stop: Discord hears before it ends, one post, then the same post rewritten with its length
//   OW2-ONE      never more than one database question open at a time, however long the stop
//   OW2-AGAIN    three stops minutes apart are one incident, one closing word with a file
//   OW2-MINE     the watch's own line is down: nothing is said about the game
//   OW2-LOCAL    every road is down for 12 minutes, the watch's own: the page, the metrics and the view are not blamed; a page that is really down still is
//   OW2-BLINK    one refused question that works a moment later says nothing
//   OW2-DISCORD  Discord down during the stop: the word is kept and sent when it is back
//   OW2-FILE     the file holds the minutes before, the answers during, the metrics page and who waited on what, and no email, address or full id
//   OW2-SWAP     active swapping warns after two readings; swap merely in use, one bad reading, or the same page read twice never does
//   OW2-BLIND    a refused key is said, once
//   OW2-VIEW     the database's own numbers refused for 5 minutes is said, once
//   OW2-SQL      3780 takes short plain values only, sends no statement's text, and its write does not wait for the disk
//   OW2-LINE     one line each morning at 9 Central, summer and winter
//   OW2-DOOR     the Cloudflare home answers nobody and has no address
// --mutate: the watch's own lines broken one at a time; each must turn a rule red.
// ci-step: client-guards | The outside watch tells of a stopped database while it is stopped
// ci-run: node tests/outside-watch.mjs
// ci-run: node tools/mutant-gate.mjs node tests/outside-watch.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'services', 'outside-watch');
const src = (f) => readFileSync(join(DIR, f), 'utf8').replace(/\r\n/g, '\n');
const START = Date.UTC(2026, 11, 30, 20, 0, 0);

/* a clock that jumps to the next thing due */
function clock() {
  let now = START, n = 0; const due = [];
  return {
    now: () => now,
    sleep: (ms) => new Promise((r) => { due.push({ at: now + Math.max(0, ms), n: n++, r }); }),
    async until(end) {
      for (;;) {
        for (let i = 0; i < 60; i++) await Promise.resolve();
        due.sort((a, b) => a.at - b.at || a.n - b.n);
        if (!due.length || due[0].at > end) { now = end; return; }
        const d = due.shift(); now = d.at; d.r();
      }
    },
  };
}

const page = (w, t) => {
  const s = w.pageAt ? w.pageAt(t) : Math.floor(t / 60000) * 60;
  return `node_memory_MemTotal_bytes 1e10\nnode_memory_MemAvailable_bytes ${w.mem ?? 7e9}\nnode_memory_SwapTotal_bytes 1e9\nnode_memory_SwapFree_bytes ${w.swapFree ?? 1e9}\nnode_vmstat_pswpin ${Math.round((w.swapRate || 0) * (s - START / 1000) + (w.jump && t > w.jump ? 90000 : 0))}\nnode_vmstat_pswpout 0\nnode_vmstat_oom_kill 0\n`
    + `node_cpu_seconds_total{cpu="0",mode="idle"} ${s}\nnode_cpu_seconds_total{cpu="1",mode="idle"} ${s}\nnode_boot_time_seconds 5\nmax_connections_connection_count 100\npg_stat_database_num_backends 10\n`;
};

/** Play `ms` of a world. w: { stops: [[from, to]], refuse, elsewhere, discordDown: [from, to], ... } in ms after the start. */
async function play(mod, w, ms) {
  const c = clock(), kv = new Map(), rows = [], kept = [], posts = []; let open = 0, most = 0, asked = 0, msg = 0;
  const inside = (r) => r && c.now() - START >= r[0] && c.now() - START < r[1];
  const answer = (status, body) => ({ ok: status < 300, status, text: async () => body });
  const fetch = async (url, init = {}) => {
    const limit = init.signal.ms;
    const wait = async (t) => { if (t >= limit) { await c.sleep(limit); throw Object.assign(new Error('t'), { name: 'TimeoutError' }); } await c.sleep(t); };
    if (inside(w.lineDown)) throw new Error('no line');
    if (url === 'site' && inside(w.siteDown)) return answer(503, '');
    if (url.startsWith('db/rest')) {
      open++; most = Math.max(most, open); asked++;
      try {
        if (w.refuse && w.refuse(c.now() - START)) return answer(503, '{"code":"PGRST003"}');
        const s = (w.stops || []).find(inside);
        await wait(s ? START + s[1] - c.now() + 40 : 40);
        if (w.noView && url.endsWith('hr_outside_watch')) return answer(200, '{"ok":false,"error":"refused"}');
        if (url.endsWith('hr_outside_watch')) return answer(200, JSON.stringify({ ok: true, jobs_to: 'x', wal_bytes: 5, blocked: 0, blocked_s: 0, sessions: [{ pid: 1, wait: 'Lock:tuple', query: 'who@mail.example 10.1.2.3 11111111-2222-3333-4444-555555555555' }] }));
        return answer(200, 'null');
      } finally { open--; }
    }
    if (url === 'metrics') return w.key ? answer(200, page(w, c.now())) : answer(401, '');
    if (url.startsWith('logs')) return answer(200, '{"result":[]}');
    if (url.startsWith('discord')) {
      if (inside(w.discordDown)) return answer(500, '');
      const form = typeof init.body !== 'string', body = JSON.parse(form ? init.body.get('payload_json') : init.body);
      posts.push({ at: c.now() - START, how: init.method, text: body.content, users: body.allowed_mentions.users, file: form ? JSON.parse(await init.body.get('files[0]').text()) : null });
      return answer(200, JSON.stringify({ id: String(++msg) }));
    }
    if (w.elsewhere === false && (w.stops || []).some(inside)) throw new Error('no line');
    return answer(200, 'ok');
  };
  const real = AbortSignal.timeout; AbortSignal.timeout = (n) => ({ ms: n });
  try {
    const watch = new mod.Watch({ fetch, now: c.now, sleep: c.sleep, log() {}, get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => { kv.set(k, JSON.stringify(v)); }, drop: async (k) => { kv.delete(k); },
      addRow: async (at, o) => { rows.push([at, JSON.parse(JSON.stringify(o))]); }, rows: async (a, b) => rows.filter((r) => r[0] >= a && r[0] <= b).map((r) => r[1]), dropBefore: async () => {}, keep: async (id, t) => { kept.push([id, t]); } },
    { url: 'db', key: 'k', watchKey: 'w', discord: 'discord', site: 'site', elsewhere: 'elsewhere', ping: '7', machine: { iops: 500 }, metrics: { url: 'metrics', logs: 'logs', token: 't' } });
    let stop = false;
    const loop = (async () => { while (!stop) await c.sleep(await watch.turn()); })();
    loop.catch((e) => { stop = e; });
    await c.until(START + ms);
    if (stop) throw stop;
    stop = true;
  } finally { AbortSignal.timeout = real; }
  return { posts: posts.slice(1), hello: posts[0], most, asked, kept, rows };
}

const MIN = 60000;
async function rules(mod, workerText, toml, sql) {
  const red = [], ok = (id, pass, why) => { if (!pass) red.push(`${id}: ${why}`); };
  const k = { key: true };

  let r = await play(mod, { ...k, stops: [[302000, 315000]] }, 12 * MIN);
  const [a, b, z] = r.posts;
  ok('OW2-FREEZE', r.hello && a && a.how === 'POST' && a.at < 315000 && a.at - 302000 <= 13000 && a.users[0] === '7' && b && b.how === 'PATCH' && /for 1[0-3] s/.test(b.text) && r.posts.length === 3, JSON.stringify(r.posts.map((p) => [p.at, p.how, p.text])).slice(0, 400));
  ok('OW2-ONE', r.most === 1, `${r.most} open at once`);
  ok('OW2-FILE', z && z.file && z.file.before.length >= 3 && z.file.answers.some((x) => x.ms > 9000) && z.file.metricsPages.length > 0 && z.file.metricsPages[0].text.includes('MemAvailable') && z.file.database.length === 1
    && !/who@mail|10\.1\.2\.3|2222-3333/.test(JSON.stringify(z.file)) && r.kept.some(([id]) => id.startsWith('incident-')), z && z.file ? Object.entries(z.file).map(([n, v]) => `${n} ${v && v.length}`).join(', ') : 'no file');

  r = await play(mod, { ...k, stops: [[300000, 400000], [420000, 460000], [600000, 640000]] }, 20 * MIN);
  ok('OW2-AGAIN', r.most === 1 && r.posts.filter((p) => p.how === 'POST').length === 2 && /3 times/.test(r.posts.at(-1).text) && r.posts.at(-1).file.stops.length === 3 && r.posts.at(-1).file.stops[0].seconds >= 90, JSON.stringify(r.posts.map((p) => [p.at, p.how, p.text])).slice(0, 600));

  r = await play(mod, { ...k, stops: [[300000, 340000]], elsewhere: false }, 9 * MIN);
  ok('OW2-MINE', r.posts.length === 0, JSON.stringify(r.posts));
  r = await play(mod, { ...k, lineDown: [300000, 1020000] }, 25 * MIN);
  ok('OW2-LOCAL', r.hello && r.posts.length === 0, `own line: ${JSON.stringify(r.posts)}`);
  r = await play(mod, { ...k, siteDown: [300000, 900000] }, 20 * MIN);
  ok('OW2-LOCAL', r.posts.length === 1 && /page isn't opening/.test(r.posts[0].text) && r.posts[0].at < 540000, `page down: ${JSON.stringify(r.posts)}`);
  let times = 0;
  r = await play(mod, { ...k, refuse: (t) => t > 303000 && times++ === 0 }, 8 * MIN);
  ok('OW2-BLINK', times > 0 && r.posts.length === 0, JSON.stringify(r.posts));
  r = await play(mod, { ...k, stops: [[300000, 360000]], discordDown: [300000, 480000] }, 14 * MIN);
  ok('OW2-DISCORD', r.posts.length >= 2 && r.posts[0].at >= 480000 && /stopped answering/.test(r.posts[0].text) && /answering again/.test(r.posts.at(-1).text), JSON.stringify(r.posts.map((p) => [p.at, p.text])));

  r = await play(mod, { ...k, swapRate: 900 }, 8 * MIN);
  ok('OW2-SWAP', r.posts.length === 1 && /disk as memory/.test(r.posts[0].text) && r.posts[0].at > 2 * MIN, `active: ${JSON.stringify(r.posts)}`);
  r = await play(mod, { ...k, swapFree: 2e8, jump: START + 5 * MIN }, 12 * MIN);
  ok('OW2-SWAP', r.posts.length === 0, `parked or once: ${JSON.stringify(r.posts)}`);
  r = await play(mod, { ...k, mem: 1e9, pageAt: (t) => Math.min(60 * Math.floor(t / MIN), (START + MIN) / 1000) }, 6 * MIN);
  ok('OW2-SWAP', r.posts.length === 0, `a page read twice: ${JSON.stringify(r.posts)}`);
  r = await play(mod, { key: false }, 30 * MIN);
  ok('OW2-BLIND', r.posts.length === 1 && /key was refused/.test(r.posts[0].text), JSON.stringify(r.posts));
  r = await play(mod, { ...k, noView: true }, 30 * MIN);
  ok('OW2-VIEW', r.posts.length === 1 && /database's own numbers/.test(r.posts[0].text), JSON.stringify(r.posts));
  r = await play(mod, k, 44 * 60 * MIN);
  ok('OW2-LINE', r.posts.length === 2 && r.posts.every((p) => new Date(START + p.at).getUTCHours() === 15) && /no stops/.test(r.posts[0].text), JSON.stringify(r.posts.map((p) => [new Date(START + p.at).toISOString(), p.text])));
  ok('OW2-DOOR', /async fetch\(\) \{ return new Response\(null, \{ status: 404 \}\); \}/.test(workerText) && /^workers_dev = false$/m.test(toml) && /^preview_urls = false$/m.test(toml) && !/route/.test(toml.replace(/#.*/g, '')), 'the worker has a door');
  const fn = sql.slice(sql.indexOf('create or replace function public.hr_outside_watch('), sql.indexOf('end $fn$;'));
  ok('OW2-SQL', /^create or replace function public\.hr_outside_watch\(p_key text, p_detail boolean default false, p_since timestamptz default null\)/.test(fn) && !/\ba\.query\b/.test(fn)
    && fn.indexOf("set_config('synchronous_commit', 'off', true)") > 0 && fn.indexOf("set_config('synchronous_commit'") < fn.indexOf('hr_rate_ok('), '3780 takes, sends or waits for more than it may');
  return red;
}

async function load(edit = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-ow-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    for (const f of ['rules.js', 'watch.js']) {
      let t = src(f);
      if (edit.file === f) { if (t.split(edit.from).length !== 2) throw new Error(`mutant "${edit.name}": its line is not there once`); t = t.replace(edit.from, () => edit.to); }
      writeFileSync(join(dir, f), t);
    }
    return await import(pathToFileURL(join(dir, 'watch.js')).href);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const MUTANTS = [
  { name: 'told only when it is over', file: 'watch.js', from: 'if (!done || !done.ok) { this.tell(inc); await this.send(); await this.save(); }', to: '' },
  { name: 'a second question while the first waits', file: 'watch.js', from: "    const doors = await this.doors();\n", to: "    const doors = await this.doors(); this.rpc('hr_chat_history_floor', {}, 20000);\n" },
  { name: 'an incident ends with its first stop', file: 'watch.js', from: 'now - inc.wellSince >= this.t.well', to: 'now - inc.wellSince >= 0' },
  { name: 'its own dead line blamed on the game', file: 'watch.js', from: 'if (!doors.elsewhere)', to: 'if (false)' },
  { name: 'the page blamed for the watch\'s own dead line', file: 'watch.js', from: 'if (mine) site = null;', to: '' },
  { name: 'the metrics blamed for it', file: 'watch.js', from: 'if (this.env.metrics && !mine) {', to: 'if (this.env.metrics) {' },
  { name: 'the view blamed for it', file: 'watch.js', from: '!inc && !mine) {', to: '!inc) {' },
  { name: 'one refusal is an outage', file: 'watch.js', from: 'if (done && !done.ok) {  ', to: 'if (false) {  ' },
  { name: 'a word Discord missed is dropped', file: 'watch.js', from: 'o.refused = o.refused || 0; o.tries++;', to: 's.outbox.shift(); o.tries++;' },
  { name: 'evidence keeps emails', file: 'rules.js', from: "'<email>'", to: "'$&'" },
  { name: 'one bad reading warns', file: 'rules.js', from: "bad: (v) => v > 200, times: 2", to: "bad: (v) => v > 200, times: 1" },
  { name: 'the same page counts twice', file: 'watch.js', from: 'if (same) {', to: 'if (false) {' },
  { name: 'a refused key is silent', file: 'watch.js', from: 'if (s.blind === 5)', to: 'if (s.blind === -1)' },
  { name: 'a refused view is silent', file: 'watch.js', from: 'if (s.noView === 5)', to: 'if (s.noView === -1)' },
  { name: 'the morning line at 9 UTC', file: 'watch.js', from: "timeZone: 'America/Chicago'", to: "timeZone: 'UTC'" },
];

const worker = src('worker.js'), toml = src('wrangler.toml'), sql = readFileSync(join(DIR, '..', '..', 'supabase', 'migrations', '3780-outside-watch.sql'), 'utf8').replace(/\r\n/g, '\n');
const SQL_MUTANTS = [
  ['a fourth value to take', 'p_since timestamptz default null)', 'p_since timestamptz default null, p_more jsonb default null)'],
  ["a statement's text sent", 'a.query_id::text)', "a.query_id::text, 'query', a.query)"],
  ['the write waits for the disk', "perform set_config('synchronous_commit', 'off', true);", ''],
];
if (process.argv.includes('--mutate')) {
  const left = [];
  for (const m of MUTANTS) { let red; try { red = await rules(await load(m), worker, toml, sql); } catch (e) { red = []; console.log(`  ${e.message}`); } console.log(red.length ? `  caught  ${m.name} (${red[0].split(':')[0]})` : `  MISSED  ${m.name}`); if (!red.length) left.push(m.name); }
  const door = await rules(await load(), worker, toml.replace('workers_dev = false', 'workers_dev = true'), sql);
  if (!door.some((x) => x.startsWith('OW2-DOOR'))) left.push('an address on the internet');
  for (const [name, from, to] of SQL_MUTANTS) { const hit = sql.includes(from) && (await rules(await load(), worker, toml, sql.replace(from, () => to))).some((x) => x.startsWith('OW2-SQL')); console.log(`  ${hit ? 'caught' : 'MISSED'}  ${name}`); if (!hit) left.push(name); }
  console.log(left.length ? `outside-watch --mutate: ${left.length} missed` : `outside-watch --mutate: all ${MUTANTS.length + SQL_MUTANTS.length + 1} caught`);
  process.exit(left.length ? 1 : 0);
}
const red = await rules(await load(), worker, toml, sql);
for (const x of red) console.log(`  ✗ ${x}`);
console.log(red.length ? `outside-watch: ${red.length} red` : 'outside-watch: every rule holds');
process.exit(red.length ? 1 : 0);
