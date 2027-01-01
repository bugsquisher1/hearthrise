#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/one-machine-world.mjs — A REHEARSAL SERVER PLAYED AND FILLED (services/one-machine), run on that server itself. Made-up accounts alone.
//
//   node tools/qa/one-machine-world.mjs play  --env <.env> --db <the database's own address> [--at <address of its gate>] [--shots DIR] [--minutes 3]
//        one made-up account in the real page (Chromium): signs in, makes a hero, hunts, closes the page, comes back, and has what was won meanwhile
//   node tools/qa/one-machine-world.mjs crowd --env <.env> --db <..> [--at <..>] [--parties 250] [--open 0.4] [--seconds 120]
//        that many parties of four hunt at once (the Level 80 and the Level 50 four in turn), the first --open share with a page that asks every 16 s through the gate;
//        then what the whole machine used. In a container: --pid host, or it counts only itself
// It needs .env's REHEARSAL='yes', which no game with players has, and never prints a key. Built on tools/perf/hunt-host-load.mjs, whose database is its own.
// mutant-anchors: none — a bench and a helper to play with, no guard
// ════════════════════════════════════════════════════════════════════════
import { randomUUID, webcrypto, randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const [what, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; };
if (!['play', 'crowd'].includes(what) || !opt('env') || !opt('db')) { console.error('one-machine-world.mjs play | crowd --env <.env> --db <address> [...]'); process.exit(2); }
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), E = Object.fromEntries([...readFileSync(opt('env'), 'utf8').matchAll(/^([A-Z_]+)='(.*)'$/gm)].map((m) => [m[1], m[2]]));
if (E.REHEARSAL !== 'yes') { console.error("this .env has no REHEARSAL='yes': made-up accounts go nowhere else"); process.exit(2); }
if (!/^(127\.0\.0\.1|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(opt('db'))) { console.error('only a database on this machine'); process.exit(2); }
const AT = (opt('at', E.PUBLIC_URL)).replace(/\/$/, ''), wait = (ms) => new Promise((r) => setTimeout(r, ms)), pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]) : 0; };
const sql = postgres({ host: opt('db'), port: 6543, user: 'supabase_admin', password: E.POSTGRES_PASSWORD, database: 'postgres', max: 1, prepare: false, onnotice: () => {},
  types: { json: { to: 114, from: [114, 3802], serialize: (x) => (typeof x === 'string' ? x : JSON.stringify(x)), parse: (x) => JSON.parse(x) }, int8: { to: 20, from: [20], serialize: String, parse: Number } } });   // a string bound to JSON is the JSON itself (tools/pg-replay.mjs)
await sql.unsafe("set time zone 'UTC'");
const db = { query: async (t, p) => ({ rows: Array.from(await sql.unsafe(t, p || [])) }), exec: async (t) => { await sql.unsafe(t); } };
const one = async (t, p) => Object.values((await db.query(t, p)).rows[0] || {})[0];
let bad = 0; const t0 = Date.now(), ok = (n, yes, why = '') => { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s ${yes ? '✓' : '✗'} ${n}${why !== '' ? `: ${why}` : ''}`); if (!yes) bad += 1; };
/* the game as live has it: open, and its clock running */
const open = () => db.exec("update public.hr_flags set enabled = false where key = 'closed_mode'; update public.hr_tick_config set enabled = true where id and not enabled");

async function play() {
  const { chromium } = await import('playwright'), { launchOptions } = await import('../../tests/_chrome.mjs'), port = 8792, site = `http://127.0.0.1:${port}`, email = `made-up-${Date.now()}@example.test`, pass = randomBytes(12).toString('hex'), shots = opt('shots'); if (shots) mkdirSync(shots, { recursive: true });
  await open();
  await db.query(`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', $1, extensions.crypt($2, extensions.gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', '', '', '', '')`, [email, pass]);
  await db.query(`insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at) select gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id, 'email', email), now(), now() from auth.users where email = $1`, [email]);
  const uid = await one('select id::text from auth.users where email = $1', [email]);
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
  const web = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]), kind = p.split('.').at(-1); if (p.includes('..')) return r.end();
    try { let f = readFileSync(ROOT + p); if (kind === 'html' || kind === 'js') f = f.toString().replaceAll('wss://nezapsylztqbbwuwembx.supabase.co', AT.replace(/^http/, 'ws')).replaceAll('https://nezapsylztqbbwuwembx.supabase.co', AT).replaceAll('sb_publishable_0nx0mXKTfnU01UM4ZESflQ_RjYBEUU9', E.PUBLISHABLE_KEY);
      r.writeHead(200, { 'content-type': T[kind] || 'application/octet-stream' }); r.end(f); } catch { r.writeHead(404); r.end(); } }).listen(port, '127.0.0.1');
  const browser = await chromium.launch(launchOptions({ args: ['--no-proxy-server'] })), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), off = new Set(), failed = []; let g = await ctx.newPage();
  const watch = (p) => { p.setDefaultTimeout(30000); p.on('request', (r) => { const u = new URL(r.url()); if (/^(https?|wss?):$/.test(u.protocol) && ![new URL(AT).host, `127.0.0.1:${port}`].includes(u.host)) off.add(u.host); }); p.on('response', (r) => { if (r.status() >= 500) failed.push(`${r.status()} ${new URL(r.url()).pathname}`); }); p.on('pageerror', (e) => failed.push(e.message.slice(0, 120))); };
  const shot = async (n) => { if (shots) await g.screenshot({ path: join(shots, `${n}.png`) }); }, won = async () => Number(await one("select coalesce(sum(xp), 0)::float8 from (select (jsonb_each_text(to_jsonb(s))).* from public.player_state s where user_id = $1) x(k, v), lateral (select case when k ~ '(^|_)xp$' and v ~ '^[0-9.]+$' then v::float8 else 0 end as xp) y", [uid]));
  const clock = async () => Number(await one('select coalesce(max(extract(epoch from now() - settled_to)), -1)::float8 from public.hunt_sessions where user_id = $1 and ended_at is null', [uid])), shut = async () => { for (let i = 0; i < 4 && await g.$('.hs-win:not([hidden], .is-leaving)'); i += 1) { await g.keyboard.press('Escape'); await wait(400); } };
  watch(g);
  try {
    let t = Date.now(); await g.goto(`${site}/play.html?ui=iron`); await g.fill('input[name=email]', email); await g.fill('input[name=password]', pass); await g.keyboard.press('Enter'); await g.getByPlaceholder('3 to 20 characters').fill(`Re${randomBytes(3).toString('hex').replace(/\d/g, 'a')}`); await wait(1500); await g.getByText('Enter Hearthrise').click(); await g.waitForSelector('#panel-world .world-stage canvas'); ok('a made-up account signs in and has a hero in town', true, `${((Date.now() - t) / 1000).toFixed(0)} s`); await wait(4000); await shot('1-town');
    await shut(); await g.click('[data-hs-open="hunts"]'); await g.click('.hw-hunt[data-hunt="mill_cellar"]'); await g.click('.hw-hunt-enter');
    const out = '[data-hs-act="leave"]:not([hidden])', go = '.hs-win:not([hidden], .is-leaving) :is([data-hs-act="recruit-go"], [data-hs-act="recruit-send"])';
    if (await Promise.race([g.waitForSelector(out).then(() => false), g.waitForSelector(go).then(() => true)])) { await g.click(go); await wait(3000); if (!await g.isVisible(out)) { if (!await g.isVisible('.hw-hunt[data-hunt="mill_cellar"]')) await g.click('[data-hs-open="hunts"]'); await g.click('.hw-hunt[data-hunt="mill_cellar"]'); await g.click('.hw-hunt-enter'); } }
    await g.waitForSelector(out); ok('the first hunt begins', true); const before = await won(); await wait(30000); await shot('2-hunt');
    await g.close(); const gone = await won(); await wait(Number(opt('minutes', 3)) * 60000); const after = await won(), lag = await clock(); ok('with the page closed the hunt goes on and is saved', after > gone, `${Math.round(before)} XP at its start, ${Math.round(gone)} when the page closed, ${Math.round(after)} later; ${lag < 0 ? 'it ended by itself' : `${lag.toFixed(0)} s behind`}`);
    g = await ctx.newPage(); watch(g); t = Date.now(); await g.goto(`${site}/play.html?ui=iron`); await g.waitForSelector('.char-row, .hs-launchers'); ok('the page comes back signed in', true, `${((Date.now() - t) / 1000).toFixed(1)} s`); await wait(5000); await shot('3-back');
    ok('nothing was asked of any other address', off.size === 0, [...off].join(' ')); ok('no answer failed and no page error', failed.length === 0, [...new Set(failed)].slice(0, 6).join(' | '));
  } catch (e) { await shot('x-stopped'); ok('played to its end', false, String(e.message).split('\n').slice(0, 3).join(' ')); } finally { await browser.close(); web.close(); }
}

/* what the machine itself used: every process by what it is, in cores */
const KINDS = [['hunts', /services\/hunt-host/], ['database', /^postgres[: ]|\/postgres /], ['page server', /postgrest/], ['live updates', /beam|realtime/], ['sign-in', /^(\/usr\/local\/bin\/)?auth\b|gotrue/], ['gate', /^nginx/], ['lock', /caddy/], ['backups', /pg_receivewal|backup\.mjs/], ['this bench', /one-machine-world/]];
function used() {
  const out = { at: performance.now(), of: {}, mb: {} }, cpu = readFileSync('/proc/stat', 'utf8').split('\n')[0].split(/\s+/).slice(1, 9).map(Number); out.busy = cpu.reduce((n, v, i) => n + (i === 3 || i === 4 ? 0 : v), 0); out.steal = cpu[7];
  for (const p of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) try { const line = readFileSync(`/proc/${p}/cmdline`, 'utf8').replace(/\0/g, ' '), kind = KINDS.find(([, re]) => re.test(line))?.[0]; if (!kind) continue; const f = readFileSync(`/proc/${p}/stat`, 'utf8').split(') ')[1].split(' '); out.of[`${kind}|${p}`] = Number(f[11]) + Number(f[12]); } catch { /* it has just ended */ }
  const mem = readFileSync('/proc/meminfo', 'utf8'), kb = (k) => Number(new RegExp(`${k}:\\s+(\\d+)`).exec(mem)[1]); out.memory = Math.round((kb('MemTotal') - kb('MemAvailable')) / 1024); return out;
}
async function crowd() {
  const { HARNESS } = await import('../../tests/hunt-sessions-settle.mjs'), { HEAVY_FOUR, OWN_FOUR, oneAccountFour } = await import('../../tests/per-player-cost.mjs');
  const PARTIES = Number(opt('parties', 250)), OPEN = Math.round(PARTIES * Number(opt('open', 0.4))), SECONDS = Number(opt('seconds', 120)), M = await HARNESS.loadEdge(ROOT), b = Date.now();
  await open(); const keep = (await db.query('select to_jsonb(s) as s from public.hr_hero_slots s')).rows.length, base = 1000 + 8 * Number(await one("select count(*) from auth.users")), parties = [];
  for (let i = 0; i < PARTIES; i += 1) { await db.exec('begin'); try { parties.push(await oneAccountFour(db, M, i % 2 ? OWN_FOUR : HEAVY_FOUR, base + i * 8)); await db.exec('commit'); } catch (e) { await db.exec('rollback'); throw e; } if (i % 50 === 49) console.log(`${i + 1} parties made, ${Math.round((Date.now() - b) / 1000)} s`); }
  /* one time for a party's heroes and its instance: a second that turned between the two left one party of 250 on the rented server refused for good (bad_stamina), Jan 1 */
  for (let i = 0; i < PARTIES; i += 1) { const t = new Date(Math.floor(Date.now() / 1000 - (180 * i) / PARTIES) * 1000).toISOString();
    await db.query(`update public.hunt_sessions set entered_at = $2::timestamptz - interval '1 minute', hunt_from = $2, settled_to = $2, next_swing_at = $2 where id = any ($1::uuid[])`, [parties[i].sids, t]);
    await db.query(`update public.hunt_instances i set settled_to = $2, next_swing_at = $2 from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [parties[i].sids, t]); }
  await db.exec('analyze'); ok(`${PARTIES} parties of four hunt`, keep > 0, `made in ${Math.round((Date.now() - b) / 1000)} s`);
  const ec = JSON.parse(E.JWT_KEYS).find((k) => k.kty === 'EC'), key = await webcrypto.subtle.importKey('jwk', { kty: ec.kty, crv: ec.crv, x: ec.x, y: ec.y, d: ec.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), b64u = (x) => Buffer.from(x).toString('base64url');
  const token = async (uid) => { const now = Math.floor(Date.now() / 1000), t = `${b64u(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: ec.kid }))}.${b64u(JSON.stringify({ iss: `${E.PUBLIC_URL}/auth/v1`, sub: uid, aud: 'authenticated', role: 'authenticated', iat: now, exp: now + 7200, session_id: randomUUID() }))}`; return `${t}.${b64u(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(t)))}`; };
  let live = true, counting = false; const asks = [], outcomes = {}; let failed = 0;
  const page = async (p, i) => { const [uid, slot] = p.heroes[0], jwt = `Bearer ${await token(uid)}`; let have; await wait((16000 * i) / Math.max(1, OPEN));
    while (live) { const t = performance.now(); let k;
      try { const r = await fetch(`${AT}/functions/v1/hr-accrue`, { method: 'POST', headers: { Authorization: jwt, apikey: E.PUBLISHABLE_KEY, Origin: E.SITE_URL, 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, ...(Number.isSafeInteger(have) ? { have } : {}), confirm: true }), signal: AbortSignal.timeout(30000) });
        const a = await r.json().catch(() => ({})); if (r.status !== 200) throw new Error(`http ${r.status} ${a.error || ''}`); if (a.state && Number.isSafeInteger(a.version)) have = a.version; k = a.settled || a.accrued ? 'saved' : String(a.reason || 'checked'); if (counting) asks.push(performance.now() - t); }
      catch (e) { k = String(e.cause?.code || e.message).slice(0, 60); if (counting) failed += 1; }
      if (counting) outcomes[k] = (outcomes[k] || 0) + 1; await wait(Math.max(0, 16000 - (performance.now() - t))); } };
  parties.slice(0, OPEN).forEach((p, i) => { page(p, i); }); console.log('five minutes to settle'); await wait(Number(opt('settle', 300)) * 1000);
  counting = true; const a = used(), lags = [], ids = parties.flatMap((p) => p.sids), rows = () => one('select coalesce(sum(i.version), 0)::int from public.hunt_instances i where i.id in (select instance_id from public.hunt_sessions where id = any ($1::uuid[]))', [ids]), r0 = await rows(); let most = 0;
  while (performance.now() - a.at < SECONDS * 1000) { await wait(3000); lags.push(...(await db.query('select extract(epoch from now() - settled_to)::float8 as s from public.hunt_sessions where ended_at is null and id = any ($1::uuid[])', [ids])).rows.map((r) => r.s)); most = Math.max(most, Number(await one('select count(*) from pg_stat_activity'))); }
  const z = used(), secs = (z.at - a.at) / 1000, cores = {}; for (const [k, v] of Object.entries(z.of)) { const n = k.split('|')[0]; cores[n] = (cores[n] || 0) + (v - (a.of[k] || 0)) / 100 / secs; }
  const heroes = Number(await one('select count(*) from public.hunt_sessions where ended_at is null and id = any ($1::uuid[])', [ids])); live = false;
  console.log(JSON.stringify({ heroes, openPages: OPEN, coresBusy: +((z.busy - a.busy) / 100 / secs).toFixed(2), takenByTheHost: +((z.steal - a.steal) / 100 / secs).toFixed(3), cores: Object.fromEntries(Object.entries(cores).map(([k, v]) => [k, +v.toFixed(3)])), memoryMb: z.memory, connections: most,
    behindSeconds: { p50: pct(lags, 0.5), p95: pct(lags, 0.95), max: pct(lags, 1) }, pages: { answers: asks.length, failed, p50ms: pct(asks, 0.5), p95ms: pct(asks, 0.95), maxms: pct(asks, 1), outcomes }, saves: await rows() - r0, databaseMb: Number(await one("select round(pg_database_size('postgres') / 1e6)")) }, null, 1));
  ok('every hunt is kept up with', heroes > 0 && pct(lags, 1) < 240, `${pct(lags, 1)} s behind at most, of a 180 s save`); ok('every page got its answer', asks.length > 0 && failed === 0, `${failed} failed of ${asks.length + failed}`);
}
try {
  if (what === 'play') await play(); else await crowd();
} catch (e) { console.error(e?.stack || e); bad += 1; } finally { await sql.end({ timeout: 3 }); }
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
