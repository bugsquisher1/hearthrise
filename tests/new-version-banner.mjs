#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/new-version-banner.mjs — A TAB LEFT OPEN ACROSS A RELEASE IS TOLD TO RELOAD.
//
//   node tests/new-version-banner.mjs           the rules (pure node, a fake page)
//   node tests/new-version-banner.mjs --mutate  every planted defect must turn a NAMED rule RED; a rule that throws, a copy that cannot
//                                               load or a line with no NV id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/app/new-version.js src/session/server.js src/app/boot.js
// mutant-writes-tree: no — mutants are planted into a temp copy of the files below
//
// Tyler 2026-10-22: an old client kept running after a release and its hero
// snapped back on every answer. src/app/new-version.js asks which build the site
// serves (src/build-info.js, fresh) and raises ONE reload banner when it differs.
//   NV-1  a served version other than the running one shows the banner, once, with the copy;
//         the ask is no-store with a fresh query, so no cache answers it
//   NV-2  the same version, a failed fetch, an error status or a file stating no version: no banner
//   NV-3  Later hides it; the next check that finds the new build shows it again
//   NV-4  Reload deletes every cache and unregisters every service worker, THEN reloads
//   NV-5  the page start, focus and a tab becoming visible check; the interval is the stated cadence
//   NV-6  a stale client's answer (PGRST202, unknown_verb, version_conflict, *_mismatch) tells
//         the server link's `stale`; a yes, a plain refusal, the closed game or a network
//         failure does not
//   NV-7  forced checks (a burst of stale answers) ask at most once per forcedGapMs
//   NV-8  the real src/build-info.js states BUILD.version (bump-version.sh keeps it the release)
//   NV-9  boot mounts the watch on every screen and hands its check to the server link
//   NV-10 a page nobody touched reloads itself, once a version a tab; a press, a key or a word typed first, a link's hash
//         or a tab store that keeps nothing: the banner. (A phone player came back twice to a build three days old, 2026-12-22.)
//   NV-11 back after awayMs the page may reload itself again, unless words are half written, a hero is being made or a window is open;
//         Chat standing open and a number the page filled in are not that (Tyler 2026-12-25: they always were, so no tab ever updated on its return)
//   NV-13 a page left on screen untouched for awayMs reloads itself in town, never with a hunt on screen or a window open; a return whose first
//         check got no answer still updates on the next. tests/new-version-world.mjs asks the same of the real page.
//   NV-14 a page the server has left behind (check(true)) reloads itself with a hunt on screen once untouched for unfitMs, never over a
//         window or sooner, and an ordinary page never does (Tyler 2026-12-29: a hunt watched across a release jumped until Reload was pressed)
//   NV-15 a page whose server no longer answers (the game moved to another address, services/one-machine) does the same, and asks at once
//   NV-12 the running version is the PAGE's own `?v=`: new bytes handed to an old page do not hide it
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { harnessFail, judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = ['src/app/new-version.js', 'src/app/boot.js', 'src/build-info.js', 'src/session/server.js',
  'src/session/intent-ledger.js', 'src/net/supabase-bootstrap.js', 'src/net/auth-lock.js', 'src/session/refusal.js',
  'src/data/lang.js', 'src/data/text/pt-BR/sign-in.js', 'src/data/text/pl-PL/sign-in.js'];   // refusal.js: server.js reads JOB_OPEN_CODE (the bench cut's jobs); lang.js: the banner's words
let seq = 0;

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href + '?t=' + (++seq);
  return { N: await import(u('src/app/new-version.js')), S: await import(u('src/session/server.js')),
    B: await import(u('src/build-info.js')), boot: readFileSync(join(base, 'src/app/boot.js'), 'utf8'),
    newVersionUrl: pathToFileURL(join(base, 'src/app/new-version.js')).href };
}

/* ── A fake page: just the DOM the banner uses. ── */
function fakeEl(tag) {
  const attrs = {};
  const listeners = {};
  const el = {
    tag, className: '', type: '', textContent: '', children: [], parentNode: null,
    setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => (k in attrs ? attrs[k] : null),
    addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
    click: () => { for (const fn of listeners.click || []) fn({ target: el }); },
    appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
    insertBefore: (c, ref) => { c.parentNode = el; const i = ref ? el.children.indexOf(ref) : -1; el.children.splice(i < 0 ? el.children.length : i, 0, c); return c; },
    removeChild: (c) => { el.children.splice(el.children.indexOf(c), 1); c.parentNode = null; return c; },
    get firstChild() { return el.children[0] || null; },
  };
  return el;
}
function fakeWin(o) {
  const calls = [];
  const order = [];
  const winL = {};
  const docL = {};
  const classes = new Set();
  const body = fakeEl('body');
  body.classList = { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) };
  body.appendChild(fakeEl('div'));   // #app
  let served = o.served;
  const doc = { body, visibilityState: 'visible', createElement: fakeEl, querySelector: () => null, querySelectorAll: () => [],
    addEventListener: (ev, fn) => { (docL[ev] = docL[ev] || []).push(fn); }, removeEventListener: () => {} };
  const intervals = [];
  const win = {
    document: doc,
    fetch: async (url, init) => {
      calls.push([url, init]);
      if (served === 'throw') throw new Error('offline');
      if (served === 500) return { ok: false, status: 500, text: async () => '' };
      return { ok: true, status: 200, text: async () => (served === null ? '// nothing' : "export const BUILD = Object.freeze({\n  version:   '" + served + "',\n});") };
    },
    setInterval: (fn, ms) => { intervals.push(ms); return intervals.length; }, clearInterval: () => {},
    addEventListener: (ev, fn) => { (winL[ev] = winL[ev] || []).push(fn); }, removeEventListener: () => {},
    caches: { keys: async () => { order.push('keys'); return ['hearthrise-0.2.27', 'other']; }, delete: async (k) => { order.push('delete:' + k); return true; } },
    navigator: { serviceWorker: { getRegistrations: async () => [{ unregister: async () => { order.push('unregister'); return true; } }] } },
    location: { reload: () => order.push('reload'), hash: '' },
  };
  if (o.store) {
    const kept = o.kept || {};
    win.HearthriseStorage = { session: { get: (k) => (k in kept ? kept[k] : null), set: (k, v) => { if (o.store === 'refuses') return false; kept[k] = v; return true; } } };
  }
  return { win, doc, body, calls, order, intervals, classes, winL, docL, serve: (v) => { served = v; } };
}
const banner = (p) => p.body.children.find((c) => c.className === 'new-version') || null;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function rules(m) {
  const { N, S, B } = m;
  const fails = [];
  /* a rule that THREW never answered: HARNESS, never a catch (tests/_mutant-verdict.mjs, party-ui's t()) */
  const t = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(harnessFail(id, e)); } };
  const mount = (p, extra) => N.mountNewVersion(p.win, Object.assign({ running: '0.2.28', url: 'https://x/src/build-info.js', timers: false, now: () => 1000, fetch: p.win.fetch }, extra));

  await t('NV-1', async () => {
    const p = fakeWin({ served: '0.2.29' });
    const w = mount(p);
    const r1 = await w.check();
    const r2 = await w.check();
    const b = banner(p);
    if (!r1 || !r2 || !b || p.body.children.filter((c) => c.className === 'new-version').length !== 1) return 'the banner did not show once: ' + JSON.stringify([r1, r2, !!b]);
    if (p.body.children[0] !== b || !p.classes.has('has-new-version')) return 'the banner is not above the app';
    const text = b.children.map((c) => c.textContent);
    if (text[0] !== N.NEW_VERSION_COPY.line || text[0] !== 'A new version is ready. Reload to update.' || text[1] !== 'Reload') return 'the banner says ' + JSON.stringify(text);
    const [url, init] = p.calls[0];
    if (url !== 'https://x/src/build-info.js?n=1000' || !init || init.cache !== 'no-store') return 'the ask was ' + JSON.stringify(p.calls[0]);
    return true;
  });
  await t('NV-2', async () => {
    for (const served of ['0.2.28', 'throw', 500, null]) {
      const p = fakeWin({ served });
      const r = await mount(p).check();
      if (r || banner(p) || p.classes.has('has-new-version')) return 'a banner for served=' + served;
    }
    return true;
  });
  await t('NV-3', async () => {
    const p = fakeWin({ served: '0.2.29' });
    const w = mount(p);
    await w.check();
    banner(p).children.find((c) => c.getAttribute('data-nv') === 'later').click();
    if (banner(p) || w.shown() || p.classes.has('has-new-version')) return 'Later did not hide it';
    await w.check();
    return (banner(p) && w.shown()) || 'the next check did not bring it back';
  });
  await t('NV-4', async () => {
    const p = fakeWin({ served: '0.2.29' });
    const w = mount(p);
    await w.check();
    banner(p).children.find((c) => c.getAttribute('data-nv') === 'reload').click();
    for (let i = 0; i < 10; i++) await tick();
    const o = p.order.join(',');
    return o === 'keys,delete:hearthrise-0.2.27,delete:other,unregister,reload' || 'Reload did ' + o;
  });
  await t('NV-5', async () => {
    const p = fakeWin({ served: '0.2.29' });
    N.mountNewVersion(p.win, { running: '0.2.28', url: 'https://x/b.js', now: () => 1, fetch: p.win.fetch });
    await tick(); await tick();
    if (p.calls.length !== 1) return 'the page start asked ' + p.calls.length + ' times';
    if (p.intervals.join() !== String(N.NEW_VERSION_TIMING.checkEveryMs) || N.NEW_VERSION_TIMING.checkEveryMs > 5 * 60 * 1000) return 'the interval is ' + p.intervals.join();
    for (const fn of p.winL.focus || []) fn();
    await tick(); await tick();
    const afterFocus = p.calls.length;
    for (const fn of p.docL.visibilitychange || []) fn();
    await tick(); await tick();
    if (afterFocus !== 2 || p.calls.length !== 3) return 'focus/visible asked ' + afterFocus + ' then ' + p.calls.length;
    return !!banner(p) || 'a wake check showed nothing';
  });
  await t('NV-6', async () => {
    const answers = [
      [404, { code: 'PGRST202', message: 'Could not find the function' }, true],
      [400, { ok: false, error: 'unknown_verb' }, true],
      [409, { ok: false, error: 'version_conflict' }, true],
      [200, { ok: false, error: 'intent_mismatch' }, true],
      [200, { ok: true }, false],
      [200, { ok: false, error: 'insufficient_gold' }, false],
      [403, { code: 'hr_closed' }, false],
      ['network', null, false],
    ];
    for (const [status, body, want] of answers) {
      let told = 0;
      const fetch = async () => { if (status === 'network') throw new Error('down'); return { ok: status < 300, status, json: async () => body }; };
      const link = S.createServerLink({ url: 'https://x', publishableKey: 'sb_publishable_test', token: () => 'jwt', fetch, stale: () => { told++; } });
      await link.rpc('hr_town_move', { p_slot: 0 });
      if ((told === 1) !== want) return JSON.stringify([status, body]) + ' told stale ' + told + ' time(s)';
    }
    return true;
  });
  await t('NV-7', async () => {
    const p = fakeWin({ served: '0.2.28' });
    let clock = 0;
    const w = mount(p, { now: () => clock });
    for (let i = 0; i < 5; i++) await w.check(true);
    if (p.calls.length !== 1) return 'a burst asked ' + p.calls.length + ' times';
    clock = N.NEW_VERSION_TIMING.forcedGapMs;
    await w.check(true);
    return p.calls.length === 2 || 'after the gap the ask count is ' + p.calls.length;
  });
  await t('NV-8', async () => {
    const v = N.servedVersionOf(readFileSync(join(ROOT, 'src/build-info.js'), 'utf8'));
    return (v && v === B.BUILD.version) || 'build-info.js reads as ' + v + ', BUILD.version is ' + B.BUILD.version;
  });
  await t('NV-9', async () => {
    const s = m.boot;
    if (!/const fresh = mountNewVersion\(win, \{ lost: \(\) => connection\.state\(\) === 'lost' \}\);/.test(s)) return 'boot does not mount the watch for every screen';
    if (!/connection\.subscribe\(\(s\) => \{ if \(s === 'lost'\) fresh\.check\(\); \}\)/.test(s)) return 'a page that lost its server does not ask for a new version';
    return /createServerLink\(\{[^)]*stale: \(\) => fresh\.check\(true\)/.test(s) || 'the server link is not told to check on a stale answer';
  });
  const settle = async () => { for (let i = 0; i < 12; i++) await tick(); };
  const start = (p, clock, more) => N.mountNewVersion(p.win, { ...more, running: '0.2.28', url: 'https://x/b.js', now: clock || (() => 1), fetch: p.win.fetch });
  const fire = (list, e) => { for (const fn of list || []) fn(e || {}); };
  const did = (p) => (p.order.includes('reload') ? 'reload' : banner(p) ? 'banner' : 'nothing');
  await t('NV-10', async () => {
    const kept = {};
    const p = fakeWin({ served: '0.2.29', store: 'keeps', kept });
    start(p); await settle();
    if (p.order.join(',') !== 'keys,delete:hearthrise-0.2.27,delete:other,unregister,reload' || banner(p)) return 'an untouched old page did ' + p.order.join(',') + (banner(p) ? ' and a banner' : '');
    const again = fakeWin({ served: '0.2.29', store: 'keeps', kept });
    start(again); await settle();
    if (did(again) !== 'banner') return 'the same tab, still handed the old page, did ' + did(again) + ' (a loop)';
    const later = fakeWin({ served: '0.2.30', store: 'keeps', kept });
    start(later); await settle();
    if (did(later) !== 'reload') return 'the next release did ' + did(later);
    for (const ev of ['pointerdown', 'keydown', 'input']) {
      const q = fakeWin({ served: '0.2.29', store: 'keeps' });
      start(q); fire(q.winL[ev]); await settle();
      if (did(q) !== 'banner') return 'after a ' + ev + ' the page did ' + did(q);
    }
    const link = fakeWin({ served: '0.2.29', store: 'keeps' });
    link.win.location.hash = '#access_token=x&type=recovery';
    start(link); await settle();
    if (did(link) !== 'banner') return "a mailed link's page did " + did(link);
    const blocked = fakeWin({ served: '0.2.29', store: 'refuses' });
    start(blocked); await settle();
    return did(blocked) === 'banner' || 'with no tab store the page did ' + did(blocked);
  });
  await t('NV-11', async () => {
    const back = async (ms, page) => {
      let clock = 0;
      const p = fakeWin({ served: '0.2.28', store: 'keeps' });
      const field = { value: page.words || page.filled || '', defaultValue: '' };
      p.doc.querySelector = (q) => (page.open && /hs-win/.test(q) ? {} : null);
      p.doc.querySelectorAll = () => [field];
      start(p, () => clock); await settle();
      fire(p.winL.pointerdown);
      if (page.words) fire(p.winL.input, { type: 'input', target: field });
      p.doc.visibilityState = 'hidden'; fire(p.docL.visibilitychange);
      p.serve('0.2.29'); clock = ms;
      p.doc.visibilityState = 'visible'; fire(p.docL.visibilitychange); await settle();
      return did(p);
    };
    const long = N.NEW_VERSION_TIMING.awayMs;
    const got = [await back(long, {}), await back(long - 1, {}), await back(long, { words: 'selling 40 iron' }), await back(long, { open: true }), await back(long, { filled: '300' })].join();
    return got === 'reload,banner,banner,banner,reload' || 'a long return, a short one, half-written words, an open window, a number the page filled in did ' + got;
  });
  await t('NV-13', async () => {
    const left = async (ms, on) => {
      let clock = 0;
      const p = fakeWin({ served: '0.2.28', store: 'keeps' });
      p.doc.querySelector = (q) => ((on === 'hunt' && /panel-world/.test(q)) || (on === 'window' && /hs-win/.test(q)) ? {} : null);
      const w = start(p, () => clock); await settle();
      fire(p.winL.pointerdown);
      p.serve('0.2.29'); clock = ms;
      await w.check(); await settle();
      return did(p);
    };
    const long = N.NEW_VERSION_TIMING.awayMs;
    const got = [await left(long), await left(long - 1), await left(long, 'hunt'), await left(long, 'window')].join();
    if (got !== 'reload,banner,banner,banner') return 'left in town, not so long, with a hunt on screen, with a window open did ' + got;
    let clock = 0;
    const p = fakeWin({ served: '0.2.28', store: 'keeps' });
    p.doc.querySelector = (q) => (/panel-world/.test(q) ? {} : null);
    start(p, () => clock); await settle();
    fire(p.winL.pointerdown);
    p.doc.visibilityState = 'hidden'; fire(p.docL.visibilitychange);
    p.serve('throw'); clock = long;
    p.doc.visibilityState = 'visible'; fire(p.docL.visibilitychange); await settle();
    p.serve('0.2.29'); fire(p.winL.online); await settle();
    return did(p) === 'reload' || 'a return with no network yet did ' + did(p) + ' once it was back';
  });
  await t('NV-14', async () => {
    const watched = async (ms, told, open) => {
      let clock = 0;
      const p = fakeWin({ served: '0.2.28', store: 'keeps' });
      p.doc.querySelector = (q) => (/panel-world/.test(q) || (open && /hs-win/.test(q)) ? {} : null);
      const w = start(p, () => clock); await settle();
      fire(p.winL.pointerdown);
      if (told) await w.check(true);   // the server's half is out, the page's is not yet
      p.serve('0.2.29'); clock = ms;
      await w.check(); await settle();
      return did(p);
    };
    const idle = N.NEW_VERSION_TIMING.unfitMs;
    const got = [await watched(idle, true), await watched(idle - 1, true), await watched(idle, true, true), await watched(idle, false)].join();
    return got === 'reload,banner,banner,banner' || 'left behind with a hunt on screen, pressed a moment ago, with a window open, not left behind did ' + got;
  });
  await t('NV-15', async () => {
    const watched = async (ms, gone, open) => {
      let clock = 0, lost = false;
      const p = fakeWin({ served: '0.2.28', store: 'keeps' });
      p.doc.querySelector = (q) => (/panel-world/.test(q) || (open && /hs-win/.test(q)) ? {} : null);
      const w = start(p, () => clock, { lost: () => lost }); await settle();
      fire(p.winL.pointerdown); lost = gone;
      p.serve('0.2.29'); clock = ms;
      await w.check(); await settle();
      return did(p);
    };
    const idle = N.NEW_VERSION_TIMING.unfitMs;
    const got = [await watched(idle, true), await watched(idle - 1, true), await watched(idle, true, true), await watched(idle, false)].join();
    return got === 'reload,banner,banner,banner' || 'its server gone with a hunt on screen, pressed a moment ago, with a window open, its server there did ' + got;
  });
  await t('NV-12', async () => {
    const old = await import(m.newVersionUrl + '?v=0.0.1&t=' + (++seq));
    const p = fakeWin({ served: B.BUILD.version });
    old.mountNewVersion(p.win, { timers: false, now: () => 1, fetch: p.win.fetch, url: 'https://x/b.js' }).check();
    await settle();
    return did(p) === 'banner' || 'a page at 0.0.1 with the new bytes did ' + did(p);
  });
  return fails;
}

/* ── THE MUTANTS: each must turn at least one rule red. ── */
const MUTANTS = [
  ['the running build counts as new', 'src/app/new-version.js', 'const old = served !== running;', 'const old = true;'],
  ['a cache may answer the check', 'src/session/server.js', "(url, { cache: 'no-store' })", '(url, {})'],
  ['Reload keeps the caches', 'src/app/new-version.js', '      await purge(win);\n      win.location.reload();', '      win.location.reload();'],
  ['Later hides it forever', 'src/app/new-version.js', '  function hide() {\n', '  function hide() {\n    dead = true;\n'],
  ['focus never checks', 'src/app/new-version.js', "  win.addEventListener('focus', onWake);\n", ''],
  ['a burst of stale answers asks every time', 'src/app/new-version.js', 'if (now() - lastForced < NEW_VERSION_TIMING.forcedGapMs)', 'if (false)'],
  ['a stale answer tells nobody', 'src/session/server.js', 'return STALE_CODES.has(code) || /_mismatch$/.test(code);', 'return false;'],
  ['every refusal is a stale client', 'src/session/server.js', 'return STALE_CODES.has(code) || /_mismatch$/.test(code);', 'return true;'],
  ['nothing asks at page start', 'src/app/new-version.js', "  if (o.timers !== false) api.check();\n", ''],
  ['an untouched old page only gets the banner', 'src/app/new-version.js', 'if (old && mayReload(served)) await api.reload();\n    else if (old) show();', 'if (old) show();'],
  ['a page handed back old reloads for ever', 'src/app/new-version.js', 'tab.get(RELOADED_FOR) !== served && ', ''],
  ['a page in use reloads itself', 'src/app/new-version.js', '    fresh = false;\n    lastTouch = now();\n', ''],
  ["a mailed link's page reloads itself", 'src/app/new-version.js', '      if (win.location.hash) return false;\n', ''],
  ['a long return never updates itself', 'src/app/new-version.js', '&& !busy(doc, typed)) fresh = true;', '&& false) fresh = true;'],
  ['a long return loses what was half done', 'src/app/new-version.js', '&& !busy(doc, typed)) fresh = true;', ') fresh = true;'],
  ['a glance away counts as a return', 'src/app/new-version.js', 'now() - hiddenAt >= NEW_VERSION_TIMING.awayMs && ', ''],
  ['a number the page filled in counts as typed', 'src/app/new-version.js', 'typed.has(f) && ', ''],
  ['a hunt on screen is reloaded away', 'src/app/new-version.js', ' || (!left && huntShown(doc))', ''],
  ['a page left behind waits for Reload', 'src/app/new-version.js', '        unfit = true;\n', ''],
  ['a page left behind reloads under a press', 'src/app/new-version.js', '(left ? NEW_VERSION_TIMING.unfitMs :', '(left ? 0 :'],
  ['a page whose server is gone waits for Reload', 'src/app/new-version.js', ' || !!(o.lost && o.lost())', ''],
  ['an idle page with a window open reloads', 'src/app/new-version.js', ' || busy(doc, typed) || (!left', ' || (!left'],
  ['a return with no answer yet is forgotten', 'src/app/new-version.js', "if (dead || !served) return false;", "if (dead || !served) { fresh = false; return false; }"],
  ['new bytes hide an old page', 'src/app/new-version.js', "new URL(import.meta.url).searchParams.get('v') || ", ''],
  ['boot never hands the check to the link', 'src/app/boot.js', 'stale: () => fresh.check(true) });', '});'],
];

async function main() {
  const mutate = process.argv.includes('--mutate');
  if (!mutate) {
    const clean = await rules(await load(ROOT));
    for (const f of clean) console.log('  ✗ ' + f);
    console.log(clean.length ? 'new-version-banner: ' + clean.length + ' rule(s) RED' : 'new-version-banner: every rule holds (14 rules)');
    process.exit(clean.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(await load(ROOT)));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (NV-n) that answered; a rule that threw, a copy that cannot load, or a line with no rule id
     is HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: t() filed a throw under its rule id
     and this loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-newver-'));
    try {
      for (const f of FILES) { mkdirSync(dirname(join(tmp, f)), { recursive: true }); cpSync(join(ROOT, f), join(tmp, f)); }
      const text = readFileSync(join(tmp, file), 'utf8').replace(/\r\n/g, '\n');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(await load(tmp))), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(exitOf(counts) ? 'new-version-banner --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'new-version-banner --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}
main();
