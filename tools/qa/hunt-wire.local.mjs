#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/hunt-wire.local.mjs — WHAT THE BROWSER SENDS AND HEARS WHILE A PARTY HUNTS, MINUTE BY MINUTE (2026-12-07).
//
//   node tools/qa/hunt-wire.local.mjs [--viewed 10] [--blurred 10] [--hidden 10] [--shown 2] [--level 10]
//        [--hunt millrace_sewer] [--site DIR] [--json FILE]
//
// On tools/qa/local-world.mjs (the real page, the real hr-accrue handler, the replayed chain, the real 10 s world tick with
// production's 90 s flush; no production, no secrets). One account, four own heroes in a party (tank, healer, ranger, mage),
// levels, gear and stamina written as LOCAL fixtures to the in-memory database (as tools/qa/party-soak.mjs does).
//
// PHASES, each recorded per wall minute:
//   boot      a reload with the four heroes open, the party formed, in town: every request until the town is interactive
//             (the launchers and four hero tabs on screen), then until the API is quiet for 3 s. The API chain's SERIAL
//             depth (a request that starts after another API answer landed is one round trip deeper) and its widest fan-out.
//   windows   every launcher window opened once in town: the API requests each open sends within 2.5 s.
//   viewed    the leader's Enter with party on the real Hunts window; the hunt on screen for --viewed minutes.
//   blurred   another window focused, the page still visible (a second monitor): window blur and hasFocus() false.
//   hidden    the page hidden (a covered or minimized window, a background tab): visibilityState and no animation frames,
//             emulated in the page (headless cannot truly background a tab, tools/qa/long-session.local.mjs). Playwright also
//             turns off Chrome's background timer throttling, so a real hidden tab sends at most what this counts.
//   shown     the page shown again: the catch-up, --shown minutes.
//   reload    a reload mid-hunt: requests until the hunt is on screen again.
// WHAT IS COUNTED (CDP Network, the page's own target): every request by endpoint (RPC name; hr-accrue by verb, or ask /
//   ask(have) / confirm for a read), its body bytes up, its HTTP/1.1 header bytes up, its wire bytes down and its JSON body
//   gzip'd (what a compressing gateway would send), every websocket frame by topic and event with its bytes, every
//   envelope (an object with ok, an integer version and a state object: hr_state_of's shape) in an answer or a frame,
//   and every read of a slot (hr_load, an hr-accrue read) that starts within 3 s of a write answer for that slot (CLAUDE.md
//   §6 rule 11: a write answers with the state it changed). Also: a pushed frame's bytes by section, an envelope answer's by
//   top-level key, the residue fields each hr_put_client_state names, and THE SERVER'S SIDE: every message realtime.send
//   queued (a trigger on realtime.messages in this in-memory database), so a frame built for a topic no tab holds shows.
//   Bytes are exact for THIS harness: same-origin HTTP/1.1 with no compression and no CORS preflight; production is
//   cross-origin HTTP/2 to Supabase (preflights cached 3600 s; its Realtime answered no permessage-deflate, 2026-12-07),
//   so read the counts and body bytes.
// Exit 0 when every phase ran (the numbers are the verdict); 2 harness. One browser, one world: run it alone.
// mutant-anchors: none — a manual measuring tool, not a CI guard
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { charXpForLevel, skillXpForLevel } from '../../src/core/xp.js';
import { openWorld, LOCAL_PASSWORD } from './local-world.mjs';
import { kitOf } from '../lib/qa-kit.mjs';
import { pressMade } from '../../tests/_slots.mjs';

const arg = (name, d) => { const i = process.argv.indexOf(name); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const O = { viewed: arg('--viewed', 10), blurred: arg('--blurred', 10), hidden: arg('--hidden', 10), shown: arg('--shown', 2), level: arg('--level', 10),
  hunt: arg('--hunt', 'millrace_sewer'), site: arg('--site', ''), json: arg('--json', '') };
const ROLES = ['tank', 'healer', 'ranger', 'mage'];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const t0 = Date.now();
const say = (s) => console.log('[' + String(Math.round((Date.now() - t0) / 1000)).padStart(5) + ' s] ' + s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bytes = (s) => (s ? Buffer.byteLength(s) : 0);

/* The page's switches: blur (another window focused) and hide (a covered window), in place before the page's own code. */
const SWITCHES = String.raw`(() => {
  const H = window.__wire = { hidden: false, blurred: false };
  const oRAF = window.requestAnimationFrame.bind(window), held = [];
  window.requestAnimationFrame = function (cb) { if (H.hidden) { held.push(cb); return -1; } return oRAF(cb); };
  const vis = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  const hid = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get() { return H.hidden ? 'hidden' : vis.get.call(this); } });
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get() { return H.hidden ? true : hid.get.call(this); } });
  const hf = Document.prototype.hasFocus;
  Document.prototype.hasFocus = function () { return H.blurred ? false : hf.call(this); };
  H.blur = () => { H.blurred = true; window.dispatchEvent(new FocusEvent('blur')); };
  H.focus = () => { H.blurred = false; window.dispatchEvent(new FocusEvent('focus')); };
  H.hide = () => { H.hidden = true; document.dispatchEvent(new Event('visibilitychange')); };
  H.show = () => { H.hidden = false; document.dispatchEvent(new Event('visibilitychange')); for (const cb of held.splice(0)) oRAF(cb); };
})();
//# sourceURL=__wire.js
`;

// ── THE TAP ──────────────────────────────────────────────────────────────
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
/** An envelope (hr_state_of's shape) anywhere in the first three levels of an answer or a frame. */
function envelopeIn(v, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 3) return null;
  if (!Array.isArray(v) && v.ok === true && Number.isSafeInteger(v.version) && v.state && typeof v.state === 'object') return v;
  for (const x of Array.isArray(v) ? v : Object.values(v)) { const e = envelopeIn(x, depth + 1); if (e) return e; }
  return null;
}
function endpointOf(url, post) {
  const u = new URL(url), p = u.pathname, b = parse(post);
  let m = /^\/rest\/v1\/rpc\/([a-z_0-9]+)/.exec(p);
  /* a residue put names the fields it writes (the names only: the allowlist, src/session/residue.js RESIDUE_FIELDS) */
  const fields = m && b && b.p_patch && typeof b.p_patch === 'object' ? Object.keys(b.p_patch) : null;
  if (m) return { api: true, name: m[1], slot: b && Number.isInteger(b.p_slot) ? b.p_slot : null, ...(fields ? { fields } : {}) };
  if (p === '/functions/v1/hr-accrue') {
    const kind = b && b.verb ? b.verb : b && b.confirm ? 'confirm' : b && 'have' in b ? 'ask(have)' : 'ask';
    return { api: true, name: 'hr-accrue:' + kind, slot: b && Number.isInteger(b.slot) ? b.slot : null, read: !(b && b.verb) };
  }
  if (p.startsWith('/functions/v1/')) return { api: true, name: 'fn:' + p.slice(14), slot: null };
  if (p.startsWith('/auth/v1/')) return { api: true, name: 'auth:' + p.slice(9), slot: null, read: true };
  if (p.startsWith('/__world/')) return null;
  return { api: false, name: 'file', slot: null };
}
const isRead = (r) => r.read === true || r.name === 'hr_load';
/* the timers that ask on their own (src/data/town-presence.js, src/social/social-session.js, the hunt's confirm) */
const POLLS = new Set(['hr_town_here', 'hr_town_view', 'hr_town_move', 'hr_social_poll', 'hr-accrue:confirm']);

function tap(page) {
  const T = { phase: 'setup', phaseAt: Date.now(), reqs: new Map(), done: [], ws: new Map(), frames: [], sections: {}, answerSections: {}, cdp: null };
  T.mark = (phase) => { T.phase = phase; T.phaseAt = Date.now(); };
  T.attach = async () => {
    const cdp = T.cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable', { maxPostDataSize: 4 * 1024 * 1024 });
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
    cdp.on('Network.requestWillBeSent', (e) => {
      if (e.redirectResponse) return;
      const ep = endpointOf(e.request.url, e.request.postData);
      if (!ep) return;
      const hdr = Object.entries(e.request.headers || {}).reduce((a, [k, v]) => a + k.length + String(v).length + 4, 0) + e.request.method.length + e.request.url.length + 12;
      T.reqs.set(e.requestId, { ...ep, id: e.requestId, phase: T.phase, at: Date.now(), min: Math.floor((Date.now() - T.phaseAt) / 60000), ts: e.timestamp, method: e.request.method,
        type: e.type, up: bytes(e.request.postData), upHdr: hdr, status: 0, down: 0, body: 0, gz: 0, env: 0, carries: false, end: null, sw: false });
    });
    cdp.on('Network.requestWillBeSentExtraInfo', (e) => {
      const r = T.reqs.get(e.requestId);
      if (r && e.headers) r.upHdr = Object.entries(e.headers).reduce((a, [k, v]) => a + k.length + String(v).length + 4, 0) + r.method.length + 40;
    });
    cdp.on('Network.responseReceived', (e) => { const r = T.reqs.get(e.requestId); if (r) { r.status = e.response.status; r.sw = !!e.response.fromServiceWorker; r.cache = !!e.response.fromDiskCache; } });
    cdp.on('Network.loadingFailed', (e) => { const r = T.reqs.get(e.requestId); if (r) { r.failed = e.errorText; r.end = e.timestamp; T.reqs.delete(e.requestId); T.done.push(r); } });
    cdp.on('Network.loadingFinished', async (e) => {
      const r = T.reqs.get(e.requestId);
      if (!r) return;
      T.reqs.delete(e.requestId);
      r.end = e.timestamp; r.down = e.encodedDataLength;
      T.done.push(r);
      if (!r.api) return;
      try {
        const got = await cdp.send('Network.getResponseBody', { requestId: e.requestId });
        const text = got.base64Encoded ? Buffer.from(got.body, 'base64').toString('utf8') : got.body;
        r.body = bytes(text); r.gz = text ? gzipSync(text).length : 0;
        const body = parse(text), env = envelopeIn(body);
        if (env) { r.carries = true; r.env = bytes(JSON.stringify(env)); r.version = env.version; }
        /* an answer that carries the character: its bytes by top-level key (the whole envelope, the hunt's timeline, the check) */
        if (env && body && typeof body === 'object' && !Array.isArray(body)) for (const [k, v] of Object.entries(body)) {
          const s = T.answerSections[r.name + ' ' + k] || (T.answerSections[r.name + ' ' + k] = { n: 0, bytes: 0 });
          s.n++; s.bytes += bytes(JSON.stringify(v));
        }
      } catch { /* a body CDP no longer holds */ }
    });
    cdp.on('Network.webSocketCreated', (e) => { T.ws.set(e.requestId, { url: e.url.replace(/\?.*/, ''), phase: T.phase, at: Date.now() }); });
    cdp.on('Network.webSocketClosed', (e) => { const w = T.ws.get(e.requestId); if (w) w.closedAt = Date.now(); });
    const frame = (dir) => (e) => {
      const data = e.response && e.response.payloadData || '';
      const m = parse(data);
      let topic = '?', event = '?', inner = '';
      if (Array.isArray(m)) { topic = m[2]; event = m[3]; inner = m[4] && m[4].event || ''; }
      else if (m && typeof m === 'object') { topic = m.topic; event = m.event; inner = m.payload && m.payload.event || ''; }
      const payload = Array.isArray(m) ? m[4] : m && m.payload;
      const t = payload && payload.payload && typeof payload.payload === 'object' ? payload.payload.t : undefined;
      const env = envelopeIn(payload);
      /* a frame's sections and their bytes (a delta carries only the ones that moved: 1076-frame-delta.sql) */
      const sec = payload && payload.payload && payload.payload.env && typeof payload.payload.env === 'object' ? payload.payload.env : null;
      if (dir === 'rx' && sec && t) for (const [k, v] of Object.entries(sec)) {
        const s = T.sections[t + ' ' + k] || (T.sections[t + ' ' + k] = { n: 0, bytes: 0 });
        s.n++; s.bytes += bytes(JSON.stringify(v));
      }
      T.frames.push({ dir, phase: T.phase, at: Date.now(), min: Math.floor((Date.now() - T.phaseAt) / 60000),
        key: String(topic || '?').replace(UUID, '<uid>') + ' ' + event + (inner ? '/' + inner : '') + (t ? '/' + t : ''),
        bytes: bytes(data), gz: data ? gzipSync(data).length : 0, env: env ? bytes(JSON.stringify(env)) : 0 });
    };
    cdp.on('Network.webSocketFrameSent', frame('tx'));
    cdp.on('Network.webSocketFrameReceived', frame('rx'));
  };
  return T;
}

// ── THE SUMS ─────────────────────────────────────────────────────────────
const kb = (n) => (n / 1024).toFixed(1);
function sumBy(rows, keyOf) {
  const m = {};
  for (const r of rows) {
    const k = keyOf(r);
    const s = m[k] || (m[k] = { n: 0, up: 0, upHdr: 0, down: 0, body: 0, gz: 0, env: 0, envN: 0, bytes: 0, ms: [] });
    s.n++; s.up += r.up || 0; s.upHdr += r.upHdr || 0; s.down += r.down || 0; s.body += r.body || 0; s.gz += r.gz || 0; s.bytes += r.bytes || 0;
    if (r.env) { s.env += r.env; s.envN++; }
    if (r.end && r.ts) s.ms.push((r.end - r.ts) * 1000);
  }
  for (const s of Object.values(m)) { const v = s.ms.sort((a, b) => a - b); s.msMed = v.length ? Math.round(v[Math.floor(v.length / 2)]) : null; delete s.ms; }
  return m;
}
/** Per minute of a phase: API requests, bytes, frames, envelopes. */
function minutes(T, phase, n) {
  const out = [];
  for (let m = 0; m < n; m++) {
    const reqs = T.done.filter((r) => r.api && r.phase === phase && r.min === m);
    const rx = T.frames.filter((f) => f.phase === phase && f.min === m && f.dir === 'rx');
    const tx = T.frames.filter((f) => f.phase === phase && f.min === m && f.dir === 'tx');
    out.push({ min: m + 1, api: reqs.length, by: Object.fromEntries(Object.entries(sumBy(reqs, (r) => r.name)).map(([k, v]) => [k, v.n])),
      upBody: reqs.reduce((a, r) => a + r.up, 0), upHdr: reqs.reduce((a, r) => a + r.upHdr, 0), down: reqs.reduce((a, r) => a + r.down, 0),
      gz: reqs.reduce((a, r) => a + r.gz, 0), envN: reqs.filter((r) => r.env).length, envBytes: reqs.reduce((a, r) => a + r.env, 0),
      wsRx: rx.length, wsRxBytes: rx.reduce((a, f) => a + f.bytes, 0), wsRxGz: rx.reduce((a, f) => a + f.gz, 0), wsTx: tx.length, wsTxBytes: tx.reduce((a, f) => a + f.bytes, 0),
      frameEnvN: rx.filter((f) => f.env).length, frameEnvBytes: rx.reduce((a, f) => a + f.env, 0),
      wsBy: Object.fromEntries(Object.entries(sumBy(rx, (f) => f.key)).map(([k, v]) => [k, [v.n, v.bytes]])) });
  }
  return out;
}
/* THE WRITES, as rule 11's own judge reads them off the replayed chain (tests/write-answers-state.mjs --list): an RPC it calls
   `allowed` (a write on the allowlist, answering no envelope) or `carries` (a write answering one). Every hr-accrue verb is a write. */
function judgedWrites() {
  const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'write-answers-state.mjs'), '--list'], { encoding: 'utf8', timeout: 600000 });
  const m = new Map();
  for (const line of String(r.stdout || '').split('\n')) { const x = /^\s+(allowed|carries)\s+([a-z_0-9]+)\(/.exec(line); if (x) m.set(x[2], x[1]); }
  return m;
}
/** Reads of a slot (hr_load, an hr-accrue read) that start within 3 s of a write's answer for that slot (rule 11). */
function rereads(rows, writes) {
  const api = rows.filter((r) => r.api && r.end).sort((a, b) => a.ts - b.ts);
  const hits = [];
  for (const w of api) {
    const verb = w.name.startsWith('hr-accrue:') && !w.read;
    if (!verb && !writes.has(w.name)) continue;
    if (w.slot === null) continue;
    const r = api.find((x) => x !== w && isRead(x) && x.slot === w.slot && x.ts >= w.end && x.ts - w.end <= 3);
    if (r) hits.push({ phase: w.phase, write: w.name, judged: verb ? 'engine verb' : writes.get(w.name), carried: w.carries, read: r.name, gapMs: Math.round((r.ts - w.end) * 1000), readBytes: r.down });
  }
  return hits;
}
/** The same read (name and slot) asked more than once in a stretch. */
function dupes(rows) {
  const m = {};
  for (const r of rows.filter((x) => x.api)) { const k = r.name + (r.slot === null ? '' : ' slot ' + r.slot); m[k] = (m[k] || 0) + 1; }
  return Object.fromEntries(Object.entries(m).filter(([, n]) => n > 1));
}
/** The API chain's serial depth: a request starting after another's answer landed is one round trip deeper. */
function chain(rows) {
  const api = rows.filter((r) => r.api && r.end).sort((a, b) => a.ts - b.ts);
  const depth = new Map();
  let max = 0, widest = 0;
  for (const r of api) {
    let d = 1;
    for (const q of api) if (q !== r && q.end <= r.ts && depth.has(q)) d = Math.max(d, depth.get(q) + 1);
    depth.set(r, d); max = Math.max(max, d);
    widest = Math.max(widest, api.filter((q) => q.ts <= r.ts && (q.end || Infinity) > r.ts).length);
  }
  const levels = {};
  for (const [r, d] of depth) (levels[d] = levels[d] || []).push(r.name);
  const first = api.length ? api[0].ts : 0;
  return { requests: api.length, serialDepth: max, widest, spanMs: api.length ? Math.round((Math.max(...api.map((r) => r.end)) - first) * 1000) : 0, levels };
}

// ── THE RUN ──────────────────────────────────────────────────────────────
const world = await openWorld({ tickMs: 10000, liveCalendar: true, ...(O.site ? { site: O.site } : {}) });
say('world up ' + world.url + (O.site ? ' (site ' + O.site + ')' : ' (repository modules)'));
const q = async (sql, p) => (await world.db.query(sql, p)).rows;
const out = { tool: 'hunt-wire', at: new Date().toISOString(), options: O, notes: [] };
let code = 0, T = null;
try {
  const p = await world.play({ account: 'wire', viewport: { width: 1440, height: 900 } });
  await p.createHero('Wirra');
  const post = async (path, body, token) => {
    const res = await fetch(world.origin + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const login = (await post('/auth/v1/token?grant_type=password', { email: p.email, password: LOCAL_PASSWORD })).body;
  const uid = login.user.id, token = login.access_token;
  const rpc = async (fn, a) => (await post('/rest/v1/rpc/' + fn, a, token)).body;
  const fresh = () => q('delete from public.hr_rate_counters where user_id = $1', [uid]);

  // LOCAL FIXTURES (this in-memory database only): the purse, heroes 1-3, levels, gear, a full stamina bar
  await q(`insert into public.account_wallet (user_id, gold) values ($1, 50000000) on conflict (user_id) do update set gold = 50000000`, [uid]);
  await pressMade((sql) => q(sql), uid);   // the recruit press counts as made (hr_create_hero, 1345)
  for (let s = 1; s < 4; s++) {
    const hero = () => rpc('hr_create_hero', { p_slot: s, p_name: 'Wirra' + 'ABC'[s - 1], p_colors: { head: 0, body: 0, legs: 0, feet: 0 }, p_idem: randomUUID() });
    let r = await hero();
    if (!r || r.ok !== true) { await rpc('hr_buy_hero_slot', { p_slot_id: s, p_slot: 0, p_idem: randomUUID() }); r = await hero(); }
    if (!r || r.ok !== true) throw new Error('hero ' + s + ': ' + JSON.stringify(r).slice(0, 300));
    await fresh();
  }
  for (let s = 0; s < 4; s++) {
    await q('update public.player_state set level_xp = $3, hp = 1000000, stamina_ms = 43200000, stamina_at = now() where user_id = $1 and slot = $2', [uid, s, charXpForLevel(O.level)]);
    for (const k of ['melee', 'ranged', 'magic', 'defense']) {
      await q(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, $4) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [uid, s, k, skillXpForLevel(k, O.level)]);
    }
    await q('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, s]);
    for (const [eq, id] of Object.entries(kitOf(O.level, ROLES[s]))) await q('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, eq, id]);
  }
  for (let s = 1; s < 4; s++) { const r = await rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: s, p_idem: randomUUID() }); if (!r || r.ok !== true) out.notes.push('invite ' + s + ': ' + JSON.stringify(r).slice(0, 200)); await fresh(); }
  out.fixtures = { level: O.level, roles: ROLES, gold: 50000000, staminaMs: 43200000, note: 'LOCAL: written to the in-memory database' };
  /* THE SERVER'S SIDE OF THE PUSH: every message realtime.send queues, kept as it is queued (the push shim deletes each once
     delivered), so a frame built and sent to a topic no tab holds (a hidden page that left its heroes' topics) is counted too.
     A LOCAL instrument in this in-memory database only. */
  await world.db.exec(`create table if not exists public.__wire_sent (at timestamptz not null default clock_timestamp(), topic text, event text, t text, bytes int);
    create or replace function public.__wire_sent_tap() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$ begin
      insert into public.__wire_sent (topic, event, t, bytes) values (new.topic, new.event, new.payload->>'t', octet_length(new.payload::text)); return new; end $f$;
    drop trigger if exists __wire_sent_tap on realtime.messages;
    create trigger __wire_sent_tap after insert on realtime.messages for each row execute function public.__wire_sent_tap();`);
  const sentSince = async (from) => q(`select regexp_replace(topic, '[0-9a-f]{8}-[0-9a-f-]{27}', '<uid>') as topic, t, count(*)::int as n, coalesce(sum(bytes), 0)::int as bytes
    from public.__wire_sent where at >= $1 group by 1, 2 order by 1, 2`, [new Date(from).toISOString()]);

  // every hero open in this tab (the reload reopens them from sessionStorage), under the switches
  await p.page.context().addInitScript({ content: SWITCHES });
  await p.reload();
  const seen = (sel, timeout = 120000) => p.page.locator(sel).first().waitFor({ state: 'attached', timeout });
  for (let s = 0; s < 4; s++) {
    if (await p.page.locator('.char-tab[data-app="show"][data-slot="' + s + '"]').count()) continue;
    if (await p.page.locator('.char-pick[data-app="play"][data-slot="' + s + '"]').count()) { await p.page.click('.char-pick[data-app="play"][data-slot="' + s + '"]'); }
    else { await p.page.click('[data-app="characters"]'); await seen('[data-app="play"][data-slot="' + s + '"]'); await p.page.click('[data-app="play"][data-slot="' + s + '"]'); }
    await seen('.char-tab[data-app="show"][data-slot="' + s + '"]');
  }
  await p.page.click('.char-tab[data-app="show"][data-slot="0"]');
  await fresh();
  await sleep(8000);

  // ── BOOT: a reload, four heroes open, in town ──
  T = tap(p.page);
  await T.attach();
  const interactive = () => p.page.waitForFunction(() => !!document.querySelector('.hs-launchers [data-hs-open]') && document.querySelectorAll('.char-tab[data-app="show"]').length >= 4, null, { timeout: 180000, polling: 50 });
  const quiet = async (capMs) => { const from = Date.now(); for (;;) { const last = Math.max(0, ...T.done.filter((r) => r.api).map((r) => r.at), ...[...T.reqs.values()].filter((r) => r.api).map(() => Date.now())); if (Date.now() - last >= 3000 || Date.now() - from > capMs) return; await sleep(250); } };
  async function bootPhase(name, ready) {
    T.mark(name);
    const from = Date.now();
    await p.page.reload({ waitUntil: 'load' });
    const loadedMs = Date.now() - from;
    await ready();
    const readyMs = Date.now() - from;
    const atReady = T.done.filter((r) => r.phase === name && r.at <= from + readyMs).slice();
    await quiet(30000);
    const all = T.done.filter((r) => r.phase === name);
    const files = (rows) => { const f = rows.filter((r) => !r.api); return { n: f.length, fromSw: f.filter((r) => r.sw).length, fromCache: f.filter((r) => r.cache).length, down: f.reduce((a, r) => a + r.down, 0) }; };
    return { loadMs: loadedMs, readyMs, untilReady: { api: chain(atReady), files: files(atReady), byEndpoint: sumBy(atReady.filter((r) => r.api), (r) => r.name), dupes: dupes(atReady) },
      untilQuiet: { api: chain(all), files: files(all), byEndpoint: sumBy(all.filter((r) => r.api), (r) => r.name), dupes: dupes(all) },
      envelopes: all.filter((r) => r.env).map((r) => [r.name, r.slot, r.env]) };
  }
  out.bootTown = await bootPhase('boot', interactive);
  say('boot (town, 4 heroes): ready ' + out.bootTown.readyMs + ' ms, API until ready ' + out.bootTown.untilReady.api.requests + ' (serial depth ' + out.bootTown.untilReady.api.serialDepth + '), until quiet ' + out.bootTown.untilQuiet.api.requests);

  // ── WINDOWS: each launcher window opened once ──
  T.mark('windows');
  const ids = await p.page.evaluate(() => [...new Set([...document.querySelectorAll('[data-hs-open]')].map((e) => e.getAttribute('data-hs-open')))]);
  out.windows = [];
  for (const id of ids) {
    const from = Date.now();
    const opened = await p.page.evaluate((w) => { const el = document.querySelector('[data-hs-open="' + w + '"]'); if (!el) return false; el.click(); return true; }, id);
    await sleep(2500);
    /* the town's own timers (presence, the social poll) keep running under an open: counted apart, never as the window's */
    const all = T.done.filter((r) => r.api && r.phase === 'windows' && r.at >= from), rows = all.filter((r) => !POLLS.has(r.name));
    out.windows.push({ id, opened, api: rows.length, by: Object.fromEntries(Object.entries(sumBy(rows, (r) => r.name)).map(([k, v]) => [k, v.n])), down: rows.reduce((a, r) => a + r.down, 0),
      serialDepth: chain(rows).serialDepth, pollsMeanwhile: all.length - rows.length });
    for (let i = 0; i < 4 && await p.page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving)').length > 0); i++) { await p.page.keyboard.press('Escape'); await sleep(250); }
  }
  say('windows: ' + out.windows.map((w) => w.id + '=' + w.api).join(' '));
  for (let i = 0; i < 4 && await p.page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving)').length > 0); i++) { await p.page.keyboard.press('Escape'); await sleep(250); }

  // ── START: the leader's Enter with party ──
  T.mark('start');
  await fresh();
  try { await p.enterHunt(O.hunt); out.startedBy = 'the leader\'s Enter with party on the real Hunts window'; }
  catch (e) {
    const st = await rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: O.hunt, p_idem: randomUUID() });
    if (!st || st.ok !== true) throw new Error('hr_hunt_party_start: ' + JSON.stringify(st).slice(0, 300));
    out.startedBy = 'hr_hunt_party_start by RPC (' + String(e.message).split('\n')[0].slice(0, 100) + '), then a reload';
    await p.reload();
    await seen('[data-hs-act="leave"]');
  }
  const open = await q('select slot, hunt_id from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid]);
  out.open = open;
  say('hunting: ' + open.length + ' heroes in ' + (open[0] && open[0].hunt_id) + ' (' + out.startedBy + ')');
  if (open.length !== 4) out.notes.push('expected 4 open sessions, the server holds ' + open.length);
  out.start = sumBy(T.done.filter((r) => r.api && r.phase === 'start'), (r) => r.name);
  await sleep(5000);

  const ended = [];
  out.serverSent = {};
  async function watch(phase, mins) {
    T.mark(phase);
    const from = Date.now();
    for (let m = 0; m < mins; m++) {
      await sleep(60000);
      out.serverSent[phase] = await sentSince(from);
      const n = (await q('select count(*)::int as n from public.hunt_sessions where user_id = $1 and ended_at is null', [uid]))[0].n;
      const rows = T.done.filter((r) => r.api && r.phase === phase && r.min === m);
      const rx = T.frames.filter((f) => f.phase === phase && f.min === m && f.dir === 'rx');
      say(phase.padEnd(7) + ' min ' + String(m + 1).padStart(2) + ': API ' + rows.length + ' (' + Object.entries(sumBy(rows, (r) => r.name)).map(([k, v]) => k + ' ' + v.n).join(', ') + ')  down ' + kb(rows.reduce((a, r) => a + r.down, 0)) + ' KB  ws rx ' + rx.length + ' / ' + kb(rx.reduce((a, f) => a + f.bytes, 0)) + ' KB  open hunts ' + n);
      if (n < 4) { ended.push({ phase, min: m + 1, open: n, rows: await q('select slot, end_reason from public.hunt_sessions where user_id = $1 order by id desc limit 4', [uid]) }); }
    }
  }
  await watch('viewed', O.viewed);
  await p.page.evaluate(() => window.__wire.blur());
  await watch('blurred', O.blurred);
  await p.page.evaluate(() => window.__wire.hide());
  await watch('hidden', O.hidden);
  await p.page.evaluate(() => { window.__wire.show(); window.__wire.focus(); });
  await watch('shown', O.shown);
  out.ended = ended;

  out.bootHunt = await bootPhase('reload', () => seen('[data-hs-act="leave"]', 180000));
  say('reload (mid-hunt): hunt on screen ' + out.bootHunt.readyMs + ' ms, API until then ' + out.bootHunt.untilReady.api.requests + ' (serial depth ' + out.bootHunt.untilReady.api.serialDepth + ')');

  // ── THE NUMBERS ──
  for (const [ph, n] of [['viewed', O.viewed], ['blurred', O.blurred], ['hidden', O.hidden], ['shown', O.shown]]) {
    const rows = T.done.filter((r) => r.api && r.phase === ph), rx = T.frames.filter((f) => f.phase === ph && f.dir === 'rx'), tx = T.frames.filter((f) => f.phase === ph && f.dir === 'tx');
    out[ph] = { minutes: minutes(T, ph, n), byEndpoint: sumBy(rows, (r) => r.name), wsRx: sumBy(rx, (f) => f.key), wsTx: sumBy(tx, (f) => f.key),
      residueFields: rows.filter((r) => r.fields).reduce((a, r) => { for (const f of r.fields) a[f] = (a[f] || 0) + 1; return a; }, {}),
      perMinute: { api: rows.length / n, upBody: rows.reduce((a, r) => a + r.up, 0) / n, upHdr: rows.reduce((a, r) => a + r.upHdr, 0) / n, down: rows.reduce((a, r) => a + r.down, 0) / n,
        gz: rows.reduce((a, r) => a + r.gz, 0) / n, wsRx: rx.length / n, wsRxBytes: rx.reduce((a, f) => a + f.bytes, 0) / n, wsTx: tx.length / n, wsTxBytes: tx.reduce((a, f) => a + f.bytes, 0) / n,
        envN: rows.filter((r) => r.env).length / n, envBytes: rows.reduce((a, r) => a + r.env, 0) / n, frameEnvN: rx.filter((f) => f.env).length / n, frameEnvBytes: rx.reduce((a, f) => a + f.env, 0) / n } };
  }
  out.sockets = [...T.ws.values()];
  out.frameSections = T.sections;
  out.answerSections = T.answerSections;
  out.rereads = rereads(T.done, judgedWrites());
  out.pageErrors = p.errors.slice(0, 20);
  out.pushed = world.pushed();

  console.log('\n== per minute (API requests | body up KB | wire down KB | gzip KB | envelopes n/KB | ws rx n/KB | ws tx n) ==');
  for (const ph of ['viewed', 'blurred', 'hidden', 'shown']) for (const m of out[ph].minutes) {
    console.log(ph.padEnd(8) + String(m.min).padStart(3) + ' | ' + String(m.api).padStart(3) + ' | ' + kb(m.upBody).padStart(6) + ' | ' + kb(m.down).padStart(7) + ' | ' + kb(m.gz).padStart(6) + ' | '
      + (m.envN + '/' + kb(m.envBytes)).padStart(9) + ' | ' + (m.wsRx + '/' + kb(m.wsRxBytes)).padStart(10) + ' | ' + m.wsTx + '   ' + JSON.stringify(m.by));
  }
  for (const ph of ['viewed', 'blurred', 'hidden', 'shown']) {
    console.log('\n== ' + ph + ': by endpoint (n, median ms, wire down KB, gzip KB, envelopes) ==');
    for (const [k, v] of Object.entries(out[ph].byEndpoint).sort((a, b) => b[1].n - a[1].n)) console.log('  ' + k.padEnd(36) + String(v.n).padStart(4) + String(v.msMed).padStart(7) + ' ms ' + kb(v.down).padStart(8) + ' KB ' + kb(v.gz).padStart(7) + ' KB  env ' + v.envN + ' / ' + kb(v.env) + ' KB');
    console.log('  websocket rx by topic/event (n, KB):');
    for (const [k, v] of Object.entries(out[ph].wsRx).sort((a, b) => b[1].n - a[1].n)) console.log('    ' + k.padEnd(60) + String(v.n).padStart(5) + kb(v.bytes).padStart(9) + ' KB  env ' + v.envN + ' / ' + kb(v.env) + ' KB');
    console.log('  websocket tx: ' + Object.entries(out[ph].wsTx).map(([k, v]) => k + ' ' + v.n).join(', '));
    if (Object.keys(out[ph].residueFields).length) console.log('  residue fields written: ' + JSON.stringify(out[ph].residueFields));
    console.log('  the server queued (realtime.send, delivered or not): ' + (out.serverSent[ph] || []).map((s) => s.topic + (s.t ? '/' + s.t : '') + ' ' + s.n + ' / ' + kb(s.bytes) + ' KB').join(', '));
  }
  console.log('\n== rule 11 re-reads (a read of the slot within 3 s of a judged write\'s answer) ==');
  console.log(out.rereads.length ? out.rereads.map((r) => '  ' + r.phase + ' ' + r.write + ' [' + r.judged + (r.carried ? ', carried an envelope' : ', no envelope') + '] -> ' + r.read + ' +' + r.gapMs + ' ms ' + kb(r.readBytes) + ' KB').join('\n') : '  none');
  console.log('\n== pushed frames by section (frame type, section: frames carrying it, mean KB) ==');
  for (const [k, v] of Object.entries(out.frameSections).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 16)) console.log('  ' + k.padEnd(34) + String(v.n).padStart(4) + kb(v.bytes / v.n).padStart(8) + ' KB');
  console.log('\n== answers that carry the character, by top-level key (endpoint key: answers carrying it, mean KB) ==');
  for (const [k, v] of Object.entries(out.answerSections).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 14)) console.log('  ' + k.padEnd(44) + String(v.n).padStart(4) + kb(v.bytes / v.n).padStart(8) + ' KB');
  console.log('\n== the party start (n, wire down KB) ==\n  ' + Object.entries(out.start).map(([k, v]) => k + ' ' + v.n + ' / ' + kb(v.down) + ' KB').join(', '));
  console.log('\n== windows (API requests each open sends) ==\n  ' + out.windows.map((w) => w.id + ': ' + JSON.stringify(w.by) + (w.pollsMeanwhile ? ' (+' + w.pollsMeanwhile + ' timer polls meanwhile)' : '')).join('\n  '));
  console.log('\n== boot (town): load ' + out.bootTown.loadMs + ' ms, ready ' + out.bootTown.readyMs + ' ms; static files are no-store in this harness (cold) ==');
  console.log('  until ready: ' + out.bootTown.untilReady.api.requests + ' API, serial depth ' + out.bootTown.untilReady.api.serialDepth + ', widest ' + out.bootTown.untilReady.api.widest + '; until quiet: ' + out.bootTown.untilQuiet.api.requests + ' API, depth ' + out.bootTown.untilQuiet.api.serialDepth);
  console.log('  asked more than once until quiet: ' + JSON.stringify(out.bootTown.untilQuiet.dupes));
  for (const [k, v] of Object.entries(out.bootTown.untilQuiet.byEndpoint)) console.log('    ' + k.padEnd(28) + String(v.n).padStart(3) + kb(v.down).padStart(8) + ' KB  gz ' + kb(v.gz) + ' KB  env ' + v.envN);
  console.log('\n== boot (town) API by serial level ==');
  for (const [d, names] of Object.entries(out.bootTown.untilQuiet.api.levels)) console.log('  ' + d + ': ' + names.join(', '));
  console.log('\n== reload (mid-hunt) API by serial level ==');
  for (const [d, names] of Object.entries(out.bootHunt.untilQuiet.api.levels)) console.log('  ' + d + ': ' + names.join(', '));
  if (out.notes.length) console.log('\nnotes:\n  ' + out.notes.join('\n  '));
  if (ended.length) console.log('\nhunt ends seen: ' + JSON.stringify(ended));
} catch (e) {
  console.error('hunt-wire: ' + (e && e.stack || e));
  out.error = String(e && e.message || e);
  code = 2;
} finally {
  if (O.json) writeFileSync(O.json, JSON.stringify(out, null, 1));
  await world.close().catch(() => {});
}
process.exit(code);
