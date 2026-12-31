// services/outside-watch/watch.js — IS THE GAME'S SERVER ANSWERING, asked from outside it every five seconds, and what the machine looked like when it wasn't.
//
// It runs away from the game's own server on purpose: when the database stops, everything inside it stops too, its own alarm included.
// Discord hears from here, over a road that never touches the database. worker.js and tools/outside-watch.local.mjs are the two homes.
//
//   every 5 s    one small database read through the same door the players' pages use, timed. One at a time, always. It
//                waits up to 20 s for the one answer, so the wait is the length of the stop.
//   a stop       unanswered for 4 s: three other doors are asked (sign-in, the site, somewhere else entirely) to say whose fault it is.
//                Unanswered for 8 s: Discord. One incident until the server has been well for 5 minutes, however often it stops in between.
//   every minute the machine (memory, swapping, processor, disk) from Supabase's metrics page, and the database's own view (requests stuck
//                behind others, late jobs, hunts behind, connections) from hr_outside_watch, if its file is applied.
//   an incident  keeps by itself: the 30 minutes before, every answer during, the whole metrics page every 20 s, who was waiting on what as soon
//                as the database speaks again, and its log. In this watch's own store and to Discord as a file.
//   9 AM Central one line with the day's worst numbers beside the day before. No line that morning means the watch itself is dead.
//
// `host` gives { fetch, now, sleep, get, put, drop, addRow, rows, dropBefore, keep, log }; nothing here knows where it runs.
import { parse, reading, facts, judge, scrub } from './rules.js';

export const TIMES = Object.freeze({
  every: 5000, everyDown: 15000, stuck: 4000, tell: 8000, giveUp: 20000, again: 1500, door: 3500,
  minute: 60000, metricsWait: 12000, metricsDuring: 20000, well: 300000, still: 600000,
  before: 1800000, keepRows: 14 * 86400000, repeatWarn: 6 * 3600000, sendEvery: 1500, logsLater: 60000,
});
const MAX_WARNS_HOUR = 6, PAGES_FAST = 8, PAGE_SLOW = 180000, MAX_PAGES = 40, MAX_ANSWERS = 600, FILE_MAX = 7 * 1048576;
const CENTRAL = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' });
const central = (at) => { const p = Object.fromEntries(CENTRAL.formatToParts(new Date(at)).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) }; };
const T = (at, f = 'T') => `<t:${Math.floor(at / 1000)}:${f}>`;
const secs = (ms) => (ms < 10000 ? Math.round(ms / 100) / 10 : Math.round(ms / 1000));
const long = (ms) => (ms < 120000 ? `${secs(ms)} s` : `${Math.round(ms / 60000)} min`);

export class Watch {
  /** env: { url, key, watchKey?, metrics?: { url, logs?, token }, discord, site, elsewhere, ping?, machine: { iops } } */
  constructor(host, env, times = {}) { this.h = host; this.env = env; this.t = { ...TIMES, ...times }; this.s = null; }

  async load() {
    if (this.s) return;
    this.s = (await this.h.get('state')) || { runs: {}, told: {}, warns: [], incident: null, outbox: [], day: null, last: null, today: fresh(), yesterday: null, minuteAt: 0, siteBad: 0, blind: 0, buf: [] };
    if (!this.s.hello) { this.s.hello = true; this.post({ content: '🟢 The outside watch is on. I ask the game\'s server every 5 seconds from somewhere else, and I\'ll write here if it stops or if something is getting short. One line every morning says I\'m still here.' }); }
  }
  save() { return this.h.put('state', this.s); }

  /** One turn. Answers how long to wait before the next. */
  async turn() {
    await this.load();
    const t0 = this.h.now();
    await this.probe();
    if (this.h.now() - this.s.minuteAt >= this.t.minute || (this.s.incident && this.h.now() - (this.s.incident.pageAt || 0) >= this.t.metricsDuring)) await this.minute();
    await this.settle();
    await this.send();
    await this.save();
    const down = this.s.incident && this.s.incident.stopSince && this.h.now() - this.s.incident.stopSince > 60000;
    return Math.max(0, (down ? this.t.everyDown : this.t.every) - (this.h.now() - t0));
  }

  async ask(url, init = {}, wait = this.t.door) {
    const at = this.h.now();
    try {
      const r = await this.h.fetch(url, { ...init, signal: AbortSignal.timeout(wait) });
      const body = await r.text();
      return { ok: r.ok, status: r.status, ms: this.h.now() - at, body };
    } catch (e) { return { ok: false, status: 0, ms: this.h.now() - at, body: '', why: e && e.name === 'TimeoutError' ? 'no answer' : 'no connection' }; }
  }
  rpc(fn, args, wait) { return this.ask(`${this.env.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: this.env.key, 'content-type': 'application/json' }, body: JSON.stringify(args) }, wait); }

  /* ── the five second question ── */
  async probe() {
    const from = this.h.now();
    let done = null;
    let p = this.rpc('hr_chat_history_floor', {}, this.t.giveUp).then((r) => (done = r));
    await Promise.race([p, this.h.sleep(this.t.stuck)]);
    if (done && !done.ok) {                                       // a refusal comes back at once: one more try before it counts
      const first = done; done = null;
      await this.h.sleep(this.t.again);
      p = this.rpc('hr_chat_history_floor', {}, this.t.giveUp).then((r) => (done = r));
      await Promise.race([p, this.h.sleep(this.t.stuck)]);
      if (done && !done.ok) done.first = first.status;
    }
    if (done && done.ok && this.h.now() - from < this.t.stuck) { this.answered(from, done, 0, false); return; }
    const doors = await this.doors();
    if (!done) await Promise.race([p, this.h.sleep(Math.max(0, this.t.tell - (this.h.now() - from)))]);
    if (!doors.elsewhere) { await p; this.note({ at: from, ms: this.h.now() - from, ok: false, mine: true }); return; }   // this watch's own line is down: it says nothing about the game
    const inc = this.stop(from, doors);
    if (!done || !done.ok) { this.tell(inc); await this.send(); await this.save(); }
    await p;
    this.answered(from, done, this.h.now() - from, true);
  }

  async doors() {
    const [signIn, site, elsewhere] = await Promise.all([this.ask(`${this.env.url}/auth/v1/health`, { headers: { apikey: this.env.key } }), this.ask(this.env.site), this.ask(this.env.elsewhere)]);
    return { signIn: signIn.ok, site: site.ok, elsewhere: elsewhere.status > 0 };
  }

  note(a) {
    this.s.buf.push(a);
    if (this.s.incident && this.s.incident.answers.length < MAX_ANSWERS) this.s.incident.answers.push(a);
  }

  answered(from, r, waited, stuck) {
    const code = /"code"\s*:\s*"([A-Z0-9]{3,10})"/.exec(r.body || '');
    this.note({ at: from, ms: stuck ? waited : r.ms, ok: r.ok, status: r.status, ...(code && !r.ok ? { code: code[1] } : {}), ...(r.why ? { why: r.why } : {}) });
    const d = this.s.today;
    d.asked++; if (r.ok && r.ms > d.slowest) d.slowest = r.ms;
    const inc = this.s.incident;
    if (!inc) return;
    if (r.ok) {
      if (inc.stopSince) {
        const len = this.h.now() - inc.stopSince;
        inc.stops.push({ from: inc.stopSince, ms: len }); inc.stopSince = null; inc.backAt = this.h.now(); inc.wantDb = true;
        d.stops++; d.stopped += len; d.longest = Math.max(d.longest, len);
        this.tell(inc);
      }
      inc.wellSince = inc.wellSince || this.h.now();
    }
  }

  /* ── an incident ── */
  stop(from, doors) {
    let inc = this.s.incident;
    if (!inc) inc = this.s.incident = { id: String(from), from, stops: [], answers: this.s.buf.slice(-60), pages: [], db: [], messageId: null, told: 0, warns: [] };
    if (!inc.stopSince) { inc.stopSince = from; inc.stopTold = false; }
    inc.wellSince = null; inc.doors = doors;
    return inc;
  }
  words(inc) {
    const what = inc.doors && !inc.doors.signIn ? "The game's server isn't answering (database and sign-in both)." : "The game's database isn't answering. Sign-in is.";
    if (inc.stopSince) return `🔴 **${what}** Since ${T(inc.stopSince)}, ${long(this.h.now() - inc.stopSince)} so far.${inc.stops.length ? ` Stop number ${inc.stops.length + 1} since ${T(inc.from)}.` : ''}`;
    const n = inc.stops.length, worst = Math.max(...inc.stops.map((x) => x.ms));
    return `🟡 **The game's database stopped answering ${n === 1 ? `for ${long(worst)}` : `${n} times, the longest for ${long(worst)}`}.** First at ${T(inc.from)}, back since ${T(inc.backAt)}. Watching for ${Math.round(this.t.well / 60000)} more minutes.`;
  }
  /* The first word of an incident is a post (and a ping if it is set); later ones rewrite it. A stop that lasts, and one long after the last post, post again. */
  tell(inc) {
    const now = this.h.now(), again = inc.told && inc.stopSince && now - inc.told >= this.t.still;
    if (!inc.told || again) { inc.told = now; this.post({ content: this.words(inc), ping: !!inc.stopSince, incident: inc.id }); }
    else if (this.s.outbox.some((o) => o.incident === inc.id && !o.edit)) this.s.outbox.find((o) => o.incident === inc.id && !o.edit).content = this.words(inc);
    else { this.s.outbox = this.s.outbox.filter((o) => !(o.edit && o.incident === inc.id)); this.post({ content: this.words(inc), edit: true, incident: inc.id }); }
  }

  /* ── the minute: the machine, the database's own view, and the judgement ── */
  async minute() {
    const s = this.s, now = this.h.now(), inc = s.incident, whole = now - s.minuteAt >= this.t.minute;
    const f = { m: null, d: null };
    const jobs = [];
    if (this.env.metrics) jobs.push(this.metrics(whole).then((m) => { f.m = m; }));
    if (this.env.watchKey && !(inc && inc.stopSince) && (whole || (inc && inc.wantDb))) jobs.push(this.database(!!(inc && inc.wantDb)).then((d) => { f.d = d; }));
    let site = null;
    if (whole) jobs.push(this.ask(this.env.site).then((r) => { site = r.ok; }));
    await Promise.all(jobs);
    if (!whole) return;
    /* Something didn't come: is it the watch's own line? Then this minute says nothing about the page, the metrics or the view: no count grows, none ends. */
    const missed = site === false || (this.env.metrics && !f.m && s.metricsStatus === 0) || (this.env.watchKey && !f.d && !inc);
    const mine = missed && (await this.ask(this.env.elsewhere)).status === 0;
    if (mine) site = null;
    s.minuteAt = now;
    const row = { at: now, answers: s.buf, m: f.m, d: f.d, site };
    await this.h.addRow(now, row); await this.h.dropBefore(now - this.t.keepRows);
    s.buf = [];
    this.count(f);
    const { hits } = judge(f, s.runs);
    if (f.m && f.m.restarted) hits.push({ code: 'restarted', urgent: false, words: 'The database machine or its database restarted.' });
    if (site !== null) s.siteBad = site === false ? s.siteBad + 1 : 0;
    if (site === false && s.siteBad === 3) hits.push({ code: 'site', urgent: true, words: "The game's page isn't opening." });
    if (this.env.metrics && !mine) {
      s.blind = f.m || (s.metricsStatus === 200 && (s.stale || 0) < 4) ? 0 : s.blind + 1;
      if (s.blind === 5) hits.push({ code: 'blind', urgent: false, words: s.metricsStatus === 401 || s.metricsStatus === 403 ? 'I can no longer read the machine\'s memory and disk: the access key was refused. It may have expired.' : 'I haven\'t been able to read the machine\'s memory and disk for 5 minutes.' });
    }
    if (this.env.watchKey && !inc && !mine) {
      s.noView = f.d ? 0 : (s.noView || 0) + 1;
      if (s.noView === 5) hits.push({ code: 'no-view', urgent: false, words: "I haven't been able to read the database's own numbers (stuck requests, late jobs, hunts behind) for 5 minutes. Its key may have changed." });
    }
    if (hits.length) await this.warn(hits, row);
  }

  async metrics(whole) {
    const s = this.s, r = await this.ask(this.env.metrics.url, { headers: { authorization: `Bearer ${this.env.metrics.token}` } }, this.t.metricsWait);
    s.metricsStatus = r.status;
    const now = this.h.now(), inc = s.incident;
    if (inc) {
      inc.pageAt = now;
      const n = inc.pages.length;
      if (n < PAGES_FAST || (n < MAX_PAGES && now - inc.pages[n - 1].at >= PAGE_SLOW)) { inc.pages.push({ at: now, status: r.status, ms: r.ms, why: r.why }); if (r.ok) await this.h.put(`page-${n}`, r.body); }
    }
    if (!r.ok) return null;
    const is = reading(parse(r.body));
    if (is.mem_total === null) return null;
    const was = s.last, same = was && was.is.c.cpu === is.c.cpu;
    if (same) { s.stale = (s.stale || 0) + (whole ? 1 : 0); return null; }     // the page renews about once a minute: the same reading twice is no second reading
    s.stale = 0;
    const m = facts(was && was.is, is, this.env.machine);
    s.last = { at: now, is };
    this.page = r.body;                                          // in memory only: the page before trouble, for an incident that opens within the minute
    return m;
  }

  async database(detail) {
    const r = await this.rpc('hr_outside_watch', { p_key: this.env.watchKey, p_detail: detail, p_since: this.s.jobsTo || null }, this.t.door);
    let j = null; try { j = JSON.parse(r.body); } catch { j = null; }
    if (!r.ok || !j || j.ok !== true) return null;
    const inc = this.s.incident;
    if (detail && inc) { inc.wantDb = false; if (inc.db.length < 12) inc.db.push({ at: this.h.now(), ...j }); }
    const { sessions, jobs_to, ok, ...d } = j; this.s.jobsTo = jobs_to;
    const was = this.s.lastDb; this.s.lastDb = { at: this.h.now(), wal: d.wal_bytes, temp: d.temp_bytes, dead: d.deadlocks };
    if (was && d.wal_bytes >= was.wal) d.wal_mb_min = Math.round(((d.wal_bytes - was.wal) / 1048576 / (this.h.now() - was.at)) * 600000) / 10;
    return d;
  }

  count(f) {
    const d = this.s.today;
    const low = (k, v) => { if (v !== null && v !== undefined && (d[k] === null || v < d[k])) d[k] = v; }, high = (k, v) => { if (v !== null && v !== undefined && (d[k] === null || v > d[k])) d[k] = v; };
    if (f.m) { low('mem', f.m.mem_free_pct); high('proc', f.m.processes_mb); high('conns', f.m.conns); high('iops', f.m.iops_pct); high('cpu', f.m.cpu_pct); high('swapped', f.m.swapped_s); }
    if (f.d) { high('lag', f.d.hunt_lag_s); high('load', f.d.load_pct); high('gap', f.d.job_gap_s); d.failed += f.d.jobs_no_start || 0; high('blocked', f.d.blocked_s); }
  }

  async warn(hits, row) {
    const s = this.s, now = this.h.now();
    s.warns = s.warns.filter((at) => now - at < 3600000);
    const inc = s.incident;
    if (inc) { for (const h of hits) inc.warns.push({ at: now, code: h.code, words: h.words }); if (inc.told && !hits.some((h) => h.urgent)) return; }   // the incident is already being told
    const worse = now - (s.told['memory-gone'] || -Infinity) < this.t.repeatWarn;      // the smaller word adds nothing after the bigger one
    const tell = hits.filter((h) => !(h.code === 'memory' && worse) && !(now - (s.told[h.code] || -Infinity) < this.t.repeatWarn));
    if (!tell.length) return;
    for (const h of tell) s.told[h.code] = now;
    await this.h.keep(`warn-${now}`, JSON.stringify({ at: now, hits: tell, row, before: await this.h.rows(now - this.t.before, now), page: this.page || '' }));
    if (s.warns.length >= MAX_WARNS_HOUR) return;                  // kept, counted in the morning line, not posted
    s.warns.push(now); s.today.warned += tell.length;
    const urgent = tell.some((h) => h.urgent);
    this.post({ content: `${urgent ? '🔴' : '🟠'} ${tell.map((h) => h.words).join('\n')}${urgent ? '' : '\nPlayers may not have noticed yet.'}`, ping: urgent });
  }

  /* ── the end of an incident, and the morning line ── */
  async settle() {
    const s = this.s, inc = s.incident, now = this.h.now();
    if (inc && !inc.kept) { inc.kept = true; inc.before = await this.h.rows(inc.from - this.t.before, inc.from); await this.h.put('page-before', this.page || ''); }
    if (inc && inc.wellSince && now - inc.wellSince >= this.t.well) {
      s.incident = null;
      const logs = await this.logs(inc.from - 600000, Math.min(inc.backAt + 120000, inc.from + 3000000));
      const pages = [];
      for (let i = 0; i < inc.pages.length; i++) { pages.push({ ...inc.pages[i], text: await this.h.get(`page-${i}`) }); await this.h.drop(`page-${i}`); }
      const file = { id: inc.id, from: iso(inc.from), backAt: iso(inc.backAt), stops: inc.stops.map((x) => ({ from: iso(x.from), seconds: secs(x.ms) })), doors: inc.doors, warnings: inc.warns, answers: inc.answers, database: inc.db,
        during: await this.h.rows(inc.from, now), before: inc.before, log: logs, metricsPageBefore: await this.h.get('page-before'), metricsPages: pages };
      let text = scrub(JSON.stringify(file));
      await this.h.keep(`incident-${inc.id}`, text);
      if (text.length > FILE_MAX) text = scrub(JSON.stringify({ ...file, metricsPages: file.metricsPages.slice(0, 5), log: (logs || []).slice(0, 200) })).slice(0, FILE_MAX);
      const total = inc.stops.reduce((a, x) => a + x.ms, 0), worst = Math.max(...inc.stops.map((x) => x.ms));
      this.post({ content: `🟢 **The game's database is answering again.** ${inc.stops.length === 1 ? `It stopped once, for ${long(worst)}` : `It stopped ${inc.stops.length} times between ${T(inc.from)} and ${T(inc.backAt)}: ${long(total)} in all, the longest ${long(worst)}`}. What the server looked like before, during and after is in the file.`,
        file: { name: `incident-${iso(inc.from).slice(0, 16).replace(/:/g, '')}.json`, key: `file-${inc.id}` } });
      await this.h.put(`file-${inc.id}`, text);
    }
    const c = central(now);
    if (s.day === null) { s.day = c.hour >= 9 ? c.day : ''; }
    if (c.hour >= 9 && s.day !== c.day && !s.incident) {
      s.day = c.day; this.post({ content: morning(s.today, s.yesterday, this.env) });
      s.yesterday = s.today; s.today = fresh();
    }
  }

  /** The database's own log for the incident: one bounded read, at most 50 minutes, its errors, stops and disk writes only. */
  async logs(from, to) {
    const m = this.env.metrics;
    if (!m || !m.logs) return null;
    const sql = "select timestamp, event_message from logs where source = 'postgres_logs' and (event_message like '%checkpoint%' or event_message like '%terminat%' or event_message like '%timeout%' or event_message like '%FATAL%' or event_message like '%ERROR%' or event_message like '%still waiting%' or event_message like '%temporary file%' or event_message like '%out of memory%') order by timestamp limit 400";
    const q = new URLSearchParams({ sql, iso_timestamp_start: iso(from), iso_timestamp_end: iso(to) });
    const r = await this.ask(`${m.logs}?${q}`, { headers: { authorization: `Bearer ${m.token}` } }, this.t.giveUp);
    try { return JSON.parse(r.body).result.map((x) => ({ at: x.timestamp, line: String(x.event_message).slice(0, 300) })); } catch { return [{ line: `the log could not be read (${r.status})` }]; }
  }

  /* ── Discord: kept until it is taken, one at a time ── */
  post(o) { this.s.outbox.push({ ...o, at: this.h.now(), tries: 0 }); if (this.s.outbox.length > 30) this.s.outbox.splice(1, 1); }
  async send() {
    const s = this.s;
    while (s.outbox.length) {
      const o = s.outbox[0], inc = s.incident;
      if (o.next && this.h.now() < o.next) return;
      const id = o.incident && inc && inc.id === o.incident ? inc.messageId : null;
      if (o.edit && !id) { s.outbox.shift(); continue; }
      const late = this.h.now() - o.at > 60000 ? `\n(Sent late: this happened at ${T(o.at)}.)` : '';
      const body = { content: ((o.ping && this.env.ping ? `<@${this.env.ping}> ` : '') + o.content + late).slice(0, 1990), allowed_mentions: { parse: [], users: o.ping && this.env.ping ? [this.env.ping] : [] } };
      let init = { method: o.edit ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
      if (o.file) { const text = await this.h.get(o.file.key), f = new FormData(); f.set('payload_json', JSON.stringify(body)); f.set('files[0]', new Blob([text || ''], { type: 'application/json' }), o.file.name); init = { method: 'POST', body: f }; }
      const r = await this.ask(o.edit ? `${this.env.discord}/messages/${id}` : `${this.env.discord}?wait=true`, init, o.file ? 30000 : this.t.door);
      if (r.ok) {
        s.outbox.shift(); if (o.file) await this.h.drop(o.file.key);
        if (o.incident && !o.edit && inc && inc.id === o.incident) { try { inc.messageId = JSON.parse(r.body).id; } catch { /* the next word is then a new post */ inc.told = 0; } }
        continue;
      }
      if (o.edit || (r.status >= 400 && r.status < 500 && r.status !== 429 && ++o.refused >= 3)) { s.outbox.shift(); this.h.log(`Discord refused a line (${r.status})`); continue; }
      o.refused = o.refused || 0; o.tries++; o.next = this.h.now() + Math.min(60000, this.t.sendEvery * 2 ** Math.min(o.tries, 6));
      return;
    }
  }
}

const iso = (at) => new Date(at).toISOString();
const fresh = () => ({ asked: 0, slowest: 0, stops: 0, stopped: 0, longest: 0, mem: null, proc: null, conns: null, iops: null, cpu: null, swapped: null, lag: null, load: null, gap: null, failed: 0, blocked: null, warned: 0 });
function morning(d, y, env) {
  const v = (k, unit, label) => (d[k] === null ? null : `${label} ${d[k]}${unit}${y && y[k] !== null ? ` (${y[k]}${unit} the day before)` : ''}`);
  const parts = [d.stops ? `**${d.stops} stop${d.stops === 1 ? '' : 's'}**, the longest ${long(d.longest)}` : 'no stops', `slowest answer ${secs(d.slowest)} s`,
    v('mem', '%', 'least free memory'), v('conns', '', 'most connections'), v('cpu', '%', 'busiest processor'), v('iops', '%', 'busiest disk'), v('load', '%', 'most database work'), v('lag', ' s', 'hunts furthest behind'),
    env.watchKey ? `${d.failed} jobs that couldn't start` : null, d.warned ? `${d.warned} warning${d.warned === 1 ? '' : 's'}` : null].filter(Boolean);
  return `${d.stops || d.failed ? '🟠' : '🟢'} The server's last day: ${parts.join(', ')}.${env.metrics && d.mem === null ? ' **I couldn\'t read memory or disk.**' : ''}`;
}
