#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/_no-live.mjs — NO TEST PAGE REACHES THE LIVE SERVER, BY ANY ROAD.
//
// A page test serves the shipped files, which name the live project. Each test answers the requests it knows of (page.route), and page.route
// never sees a WebSocket, nor the last save a closing page sends: GitHub's runs opened the live push line dozens of times an hour and sent
// saves with a made-up sign-in (2026-12-30). Two locks, on every browser Playwright launches in a process that imports this (tests/_chrome.mjs
// does, and every page test launches through it):
//   THE WALL   Chromium's own host rule sends every *.supabase.co address to a closed port of this machine: page API, sign-in, functions,
//              push line, a page on its way out. Firefox by its own setting. A route a test sets still answers first.
//   THE ALARM  a request or a socket for the live project that no route of the test answered is stopped, named, and the run ends RED (exit 1).
//              Not for the save of a page being closed: no route can answer it, and the wall stops it.
// A test that talks to live ON PURPOSE does so from node, is read-only or refused by its grants, and stands in ON_PURPOSE; any other is RED.
//
//   node tests/_no-live.mjs            both locks on a real page, and the list
//
// ci-step: in-page | No test page reaches the live server - the wall, the alarm, and the tests that read live on purpose
// ci-run: node tests/_no-live.mjs
// mutant-anchors: none — the proof opens its own pages, with each lock and without
// ════════════════════════════════════════════════════════════════════════
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';

export const LIVE = /^(?:https?|wss?):\/\/[a-z0-9-]+\.supabase\.co(?:[:/]|$)/i;
/** Chromium's argument for a browser started by hand (tests/away-recap-world.mjs). */
export const WALL = '--host-resolver-rules=MAP *.supabase.co 127.0.0.1:1';
const LEAVING = /\/rpc\/hr_put_client_states?\b/;   // the last save, sent as the page goes

/** The node tests that ask the live server something, and what. */
export const ON_PURPOSE = Object.freeze({
  'rpc-resolution.mjs': 'about 41 calls with no sign-in: each player call still answers by its name (refused before it runs)',
  'run-smoke.mjs': '1 read: the engine on live is the one this tree packs',
  'cors-preflight.mjs': 'a few preflights: the engine lets the game\'s own site ask it',
  'edge-jwt-gate.mjs': 'one refused call a function: each still wants a sign-in',
  'jwt-verify.mjs': '1 read of the public sign-in keys',
  'pg-net-queue-unreachable.mjs': 'by hand only (--live)',
  'legacy-keys.mjs': 'by hand only (--live)',
  'live-hash-drift.mjs': 'by hand only (--live)',
});

const stopped = [];
const armed = new WeakSet(), RAW = new Map();   // RAW: an engine's own launch, for the proof of the wall alone
function alarm(url, page) {
  const at = url.replace(/\?.*/, '');
  stopped.push(at);
  if (stopped.length <= 5) console.error('✗ NO-LIVE a test page asked the live server: ' + at + (page ? ' (page ' + page.replace(/\?.*/, '') + ')' : '') + '. Answer it in the test (page.route, routeWebSocket).');
}
/* `diskCache` (newContext): any route turns the browser's own cache off, and a test of what that cache keeps (return-load) then reads nothing kept. Such a context
   has the wall alone in front of the project, every request is still named, and `diskCache` itself lists the roads its page asks by design. */
export async function guardContext(ctx, diskCache = null) {
  if (armed.has(ctx)) return ctx;
  armed.add(ctx);
  if (diskCache) {
    ctx.on('request', (r) => { const url = r.url(); if (LIVE.test(url) && !LEAVING.test(url) && !diskCache.test(url)) alarm(url, ''); });
    return ctx;
  }
  await ctx.route(LIVE, (r) => {
    const url = r.request().url();
    if (!LEAVING.test(url)) { let from = ''; try { from = r.request().frame().url(); } catch { /* its page is gone */ } alarm(url, from); }
    return r.abort().catch(() => {});
  });
  await ctx.routeWebSocket(LIVE, (ws) => { alarm(ws.url(), ''); return ws.close({ code: 1008, reason: 'no test reaches live' }).catch(() => {}); });
  return ctx;
}

/* behind a proxy (a cloud machine) the proxy finds the address, never the browser's own rule: the live project goes past it, to the wall */
const pastProxy = (env = process.env) => { const no = (env.no_proxy || env.NO_PROXY || '') + ',.supabase.co'; return { ...env, no_proxy: no, NO_PROXY: no }; };

/** Every browser `engine` launches from now on stands behind both locks. */
function lock(engine) {
  if (armed.has(engine)) return;
  armed.add(engine);
  const walled = (o = {}) => (engine.name() === 'chromium' ? { ...o, args: [...(o.args || []), WALL], env: pastProxy(o.env) }
    : engine.name() === 'firefox' ? { ...o, firefoxUserPrefs: { 'network.dns.localDomains': 'nezapsylztqbbwuwembx.supabase.co', ...o.firefoxUserPrefs } } : o);
  const { launch, launchPersistentContext } = engine;
  RAW.set(engine, launch);
  engine.launch = async function (o) {
    const b = await launch.call(this, walled(o)), { newContext, newPage } = b;
    b.newContext = async ({ diskCache = null, ...c } = {}) => guardContext(await newContext.call(b, c), diskCache);
    b.newPage = async (c) => { const page = await newPage.call(b, c); await guardContext(page.context()); return page; };
    return b;
  };
  engine.launchPersistentContext = async function (dir, o) { return guardContext(await launchPersistentContext.call(this, dir, walled(o))); };
}
try {
  const pw = createRequire(import.meta.url)('playwright');
  for (const name of ['chromium', 'firefox', 'webkit']) lock(pw[name]);
} catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }   // a job without Playwright opens no page
process.on('exit', () => {
  if (!stopped.length || isMain(import.meta.url)) return;
  console.error('✗ NO-LIVE ' + stopped.length + ' request(s) for the live server from test pages, all stopped: ' + [...new Set(stopped)].slice(0, 8).join(', '));
  process.exitCode = 1;
});

async function main() {
  const bad = [], here = dirname(fileURLToPath(import.meta.url));
  /* the list: a node test that fetches and knows the live address */
  for (const f of readdirSync(here).filter((n) => n.endsWith('.mjs') && n !== '_no-live.mjs')) {
    const src = readFileSync(join(here, f), 'utf8');
    const asks = /\bfetch\(\s*(?:url|`https:\/\/api\.supabase|`\$\{base\}|cfg\.url|JWKS_URL)/.test(src) && /supabase\.co|SUPABASE_CONFIG|supabase-bootstrap/.test(src);
    if (asks && !ON_PURPOSE[f]) bad.push('tests/' + f + ' asks the live server and is not on the list (ON_PURPOSE)');
  }
  for (const f of Object.keys(ON_PURPOSE)) if (!readdirSync(here).includes(f)) bad.push('the list names tests/' + f + ', which is gone');

  const { launchOptions } = await import('./_chrome.mjs'), { createServer } = await import('node:http');
  const site = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<p>a page</p>'); });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  const home = 'http://127.0.0.1:' + site.address().port + '/', host = 'no-such-project.supabase.co';   // never the real one, should a lock fail
  const { chromium } = await import('playwright');
  const browser = await chromium.launch(launchOptions({ headless: true }));
  const ask = (page) => page.evaluate(async (h) => {
    const http = (p) => fetch('https://' + h + p).then((r) => r.status, () => 'refused');
    const socket = await new Promise((ok) => { const ws = new WebSocket('wss://' + h + '/realtime/v1/websocket'); let open = false; ws.onopen = () => { open = true; }; ws.onclose = () => ok(open ? 'opened, then closed' : 'refused'); setTimeout(() => ok('hangs'), 5000); });
    return { api: await http('/rest/v1/rpc/x'), auth: await http('/auth/v1/token'), fn: await http('/functions/v1/x'), socket };
  }, host);
  for (const [how, open] of /** @type {[string, () => Promise<any>][]} */ ([['newPage', () => browser.newPage()], ['newContext', async () => (await browser.newContext()).newPage()]])) {
    const page = await open(), had = stopped.length;
    await page.goto(home);
    const got = await ask(page), named = stopped.slice(had);
    for (const k of ['api', 'auth', 'fn']) if (got[k] !== 'refused') bad.push(how + ': the ' + k + ' road answered ' + got[k]);
    if (named.length !== 4) bad.push(how + ': the alarm named ' + named.length + ' of 4 roads: ' + named.join(', '));
    /* a test's own answers come first, and are no alarm */
    await page.route('https://' + host + '/**', (r) => r.fulfill({ status: 207, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
    await page.routeWebSocket(/supabase\.co/, () => {});
    const mine = stopped.length, answered = await page.evaluate((h) => fetch('https://' + h + '/rest/v1/rpc/x').then((r) => r.status, () => 'refused'), host);
    if (answered !== 207 || stopped.length !== mine) bad.push(how + ': a test\'s own route no longer answers (' + answered + ')');
  }
  /* a context that keeps the browser's cache: a file is asked of its server once, the wall still holds and the alarm still names */
  {
    const asked = [], files = createServer((q, r) => { asked.push(q.url); r.setHeader('content-type', q.url === '/' ? 'text/html' : 'text/javascript'); if (q.url !== '/') r.setHeader('cache-control', 'public, max-age=600'); r.end(q.url === '/' ? '<script src="/kept.js"></script>' : ''); });
    await new Promise((ok) => files.listen(0, '127.0.0.1', ok));
    const ctx = await browser.newContext({ diskCache: /\/auth\/v1\/token/ }), at = 'http://127.0.0.1:' + files.address().port + '/';
    for (let n = 0; n < 2; n++) { const page = await ctx.newPage(); await page.goto(at); if (n) { const had = stopped.length, got = await ask(page), named = stopped.slice(had);
      if (Object.values(got).some((v) => v !== 'refused')) bad.push('diskCache: a road answered: ' + JSON.stringify(got));
      if (named.length !== 2 || named.some((u) => /token/.test(u))) bad.push('diskCache: the alarm named ' + named.join(', ') + ', not the two roads off its list'); } await page.close(); }
    if (asked.filter((u) => u === '/kept.js').length !== 1) bad.push('diskCache: the kept file was asked ' + asked.filter((u) => u === '/kept.js').length + ' times');
    await ctx.close(); files.close();
  }
  /* the wall alone: the same browser argument, with no alarm in front of it */
  const bare = await RAW.get(chromium).call(chromium, { ...launchOptions({ headless: true }), args: [WALL], env: pastProxy() }), page = await bare.newPage(), why = [];
  page.on('requestfailed', (r) => why.push(r.failure().errorText));
  await page.goto(home);
  const alone = await ask(page);
  if (Object.values(alone).some((v) => v !== 'refused') || why.length < 3 || why.some((w) => w !== 'net::ERR_CONNECTION_REFUSED')) bad.push('the wall alone: ' + JSON.stringify(alone) + ' ' + why.join());
  await bare.close();
  await browser.close(); site.close();
  for (const b of bad) console.error('✗ ' + b);
  console.log(bad.length ? '✗ _no-live: ' + bad.length + ' problem(s)' : '✓ _no-live: four roads stopped and named, a test\'s own answers first, the wall alone holds; ' + Object.keys(ON_PURPOSE).length + ' node tests read live on purpose');
  process.exit(bad.length ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error('✗ _no-live:', e); process.exit(1); });   // never awaited here: _chrome.mjs imports this file
