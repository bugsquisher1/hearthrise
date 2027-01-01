// ════════════════════════════════════════════════════════════════════════
// tests/site-status.mjs — DURING A DEPLOY OR AN OUTAGE THE GAME SAYS WHAT IS TRUE (audit 2026-12-17 launch #15).
//
// The game said "No connection. Your heroes keep hunting." whenever its server could not be reached, which is untrue while the
// server is down. The team's notice lives in status.json on the site (src/net/site-status.js, src/app/site-notice.js).
//   SS-1  readStatus: a planned deploy reads 'soon' (its time) then 'now'; an outage 'now'; past `until`, longer than STATUS_MAX_MS,
//         an unknown kind, a deploy time outside its window, `{}`, empty or broken text all read as nothing; a long message is dropped
//   SS-2  the connection line: offline it keeps its own words; online and lost it never says the heroes keep hunting, and says the
//         team's words while a notice is on; the waiting world's line says the same; the boot wires it (src/app/boot.js)
//   SS-3  the reader asks the site fresh every time (no-store, a ?n= query), at most once per askGapMs unless forced, and the
//         service worker keeps no status.json (sw.js isKept: only ?v= files and src/vendor/)
//   SS-4  the banner: shown while a notice is in force, gone when it is cleared
//   SS-5  the command (tools/site-status.mjs): set deploy / set outage write a file the game reads, clear writes {}, and a notice
//         longer than STATUS_MAX_MS or with an unknown kind is refused; status.json is published by the site build
//   SS-6  the new interface's switch for everyone (`ui`): read as said, null where the file could not be read; a notice set or cleared leaves it
//         and it leaves a notice; the page is handed every answer (src/app/site-notice.js startWith)
//   SS-7  a test's site and a guard's world answer their own status.json (testStatus): the new interface, as every computer draws it. A test of the
//         windows a tablet still draws says so (`// screen: tablet`), and its pages are a touch screen's (tests/_chrome.mjs leaseBrowser)
// --mutate: each rule is shown to bite on a broken copy of its source.
// ci-step: client-guards | The deploy and outage notice says what is true (status.json)
// ci-run: node tests/site-status.mjs
// ci-run: node tools/mutant-gate.mjs node tests/site-status.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const H = 60 * 60 * 1000, M = 60 * 1000;
const T0 = Date.parse('2026-12-17T12:00:00Z');

/* a DOM just big enough for a line and a banner */
function fakeDoc() {
  const listeners = {};
  const el = (tag) => {
    const e = { tagName: tag, children: [], attrs: {}, className: '', textContent: '', hidden: false, parentNode: null,
      setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      insertBefore(c) { c.parentNode = this; this.children.unshift(c); return c; },
      removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; },
      remove() { if (this.parentNode) this.parentNode.removeChild(this); },
      get firstChild() { return this.children[0] || null; } };
    return e;
  };
  const body = el('body');
  const cls = new Set();
  body.classList = { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) };
  const win = { navigator: { onLine: true }, setInterval: () => 1, clearInterval() {}, addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); }, removeEventListener() {} };
  const doc = { body, baseURI: 'https://hearthrise.test/play.html', visibilityState: 'visible', defaultView: win, createElement: el, addEventListener() {}, removeEventListener() {} };
  win.document = doc;
  return { doc, win, body };
}

async function load(root) {
  const at = (p) => pathToFileURL(join(root, p)).href + '?t=' + Math.random();
  return { S: await import(at('src/net/site-status.js')), C: await import(at('src/net/connection.js')) };
}

async function check(root) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + '  ' + msg); };
  const fam = async (id, body) => { try { await body(); } catch (e) { fails.push(id + '!  threw: ' + (e && e.message)); } };
  const { S, C } = await load(root);

  await fam('SS-1', () => {
    const iso = (t) => new Date(t).toISOString();
    const deploy = { kind: 'deploy', from: iso(T0), at: iso(T0 + 15 * M), until: iso(T0 + 45 * M) };
    const soon = S.readStatus(JSON.stringify(deploy), T0 + M, 'en-US');
    ok('SS-1', soon && soon.phase === 'soon' && /^Update at \d{1,2}:\d{2}/.test(soon.words), 'a planned deploy before its time must say when: ' + JSON.stringify(soon));
    const now = S.readStatus(JSON.stringify(deploy), T0 + 20 * M);
    ok('SS-1', now && now.phase === 'now' && now.words === S.SITE_WORDS.deploy, 'a deploy under way must say so: ' + JSON.stringify(now));
    ok('SS-1', S.readStatus(JSON.stringify(deploy), T0 + 45 * M) === null, 'a notice past its end must say nothing');
    ok('SS-1', S.readStatus(JSON.stringify(deploy), T0 - M) === null, 'a notice before its start must say nothing');
    const outage = S.readStatus(JSON.stringify({ kind: 'outage', from: iso(T0), until: iso(T0 + H), message: 'Database repair. Back by 2 PM.' }), T0 + M);
    ok('SS-1', outage && outage.phase === 'now' && outage.words === 'Database repair. Back by 2 PM.', 'an outage with a message must say the message: ' + JSON.stringify(outage));
    ok('SS-1', S.readStatus(JSON.stringify({ kind: 'outage', from: iso(T0), until: iso(T0 + S.STATUS_MAX_MS + M) }), T0 + M) === null, 'a notice longer than STATUS_MAX_MS must say nothing (it would outlive a forgotten clear)');
    ok('SS-1', S.readStatus(JSON.stringify({ kind: 'deploy', from: iso(T0), at: iso(T0 + 2 * H), until: iso(T0 + H) }), T0 + M) === null, 'a deploy time outside its window must say nothing');
    for (const bad of ['{}', '', 'not json', '{"kind":"party","from":"' + iso(T0) + '","until":"' + iso(T0 + H) + '"}', null]) ok('SS-1', S.readStatus(bad, T0 + M) === null, 'must read as nothing: ' + JSON.stringify(bad));
    const long = S.readStatus(JSON.stringify({ kind: 'outage', from: iso(T0), until: iso(T0 + H), message: 'x'.repeat(S.STATUS_MESSAGE_MAX + 1) }), T0 + M);
    ok('SS-1', long && long.words === S.SITE_WORDS.outage, 'an overlong message must fall back to the plain words');
    for (const w of Object.values(S.SITE_WORDS)) ok('SS-1', !/[;—]|keep hunting|\b(we|our|us)\b/i.test(w), 'player text breaks CLAUDE.md §10, promises the hunt, or says "we" for one developer: ' + w);
  });

  await fam('SS-2', async () => {
    const { doc, win } = fakeDoc();
    let state = 'lost';
    const subs = new Set();
    const conn = { shown: () => state, check() {}, online() {}, subscribe(fn) { subs.add(fn); return () => subs.delete(fn); } };
    let status = null;
    const words = (s) => S.lostWords(s, win.navigator.onLine !== false, status);
    const m = C.mountConnectionLine(doc, conn, { words, ask: () => Promise.resolve() });
    const line = doc.body.children.find((c) => c.className === 'conn-line');
    ok('SS-2', line && !/keep hunting/i.test(line.textContent) && line.textContent === S.SITE_WORDS.unreachable,
      'online and lost, the line must not promise the heroes keep hunting: ' + JSON.stringify(line && line.textContent));
    ok('SS-2', !/keep hunting/i.test(C.loadingWords('lost', 0, 'Loading')), 'online and lost, the waiting world must not promise the heroes keep hunting: ' + C.loadingWords('lost', 0, 'Loading'));
    status = { phase: 'now', words: S.SITE_WORDS.deploy };
    for (const f of subs) f('lost');
    ok('SS-2', line.textContent === S.SITE_WORDS.deploy, 'while a deploy is on the line must say so: ' + line.textContent);
    win.navigator.onLine = false;
    for (const f of subs) f('lost');
    ok('SS-2', line.textContent === C.CONNECTION_WORDS.lost, 'offline the line keeps its own words (the server plays on): ' + line.textContent);
    m.destroy();
    ok('SS-2', C.loadingWords('lost', 0, 'Loading') === C.CONNECTION_WORDS.loadingLost, 'with no line mounted the waiting world keeps its own words');
    const boot = readFileSync(join(root, 'src/app/boot.js'), 'utf8');
    ok('SS-2', /mountConnectionLine\(doc, undefined, \{ words: \(s\) => lostWords\(/.test(boot) && /mountSiteNotice\(win, site\)/.test(boot),
      'src/app/boot.js does not give the connection line the site\'s words, or mounts no notice');
  });

  await fam('SS-3', async () => {
    const { createSiteStatus } = await import(pathToFileURL(join(root, 'src/app/site-notice.js')).href + '?t=' + Math.random());
    const { win } = fakeDoc();
    const asks = [];
    let clock = T0;
    const body = JSON.stringify({ kind: 'outage', from: new Date(T0).toISOString(), until: new Date(T0 + H).toISOString() });
    const site = createSiteStatus(win, { now: () => clock, fetch: (url, init) => { asks.push([url, init]); return Promise.resolve({ ok: true, text: () => Promise.resolve(body) }); } });
    const a = await site.get(true);
    await site.get(false);
    clock += 31 * 1000;
    await site.get(false);
    ok('SS-3', a && a.kind === 'outage' && asks.length === 2, 'the reader must ask once per gap (' + asks.length + ' asks)');
    ok('SS-3', asks.every(([u, i]) => /status\.json\?n=\d+$/.test(u) && i && i.cache === 'no-store') && asks[0][0] !== asks[1][0], 'the reader must ask fresh (no-store, ?n=): ' + JSON.stringify(asks));
    const sw = readFileSync(join(root, 'sw.js'), 'utf8');
    const fn = /function isKept\(url\) \{[\s\S]*?\n\}/.exec(sw);
    const isKept = fn && new Function('self', 'BRAKE', 'SELF', 'VENDOR', 'VERSION', fn[0] + '; return isKept;')({ location: { origin: 'https://h.test' } }, '/src/platform/sw-killswitch.js', '/sw.js', '/src/vendor/', '0.3.15');
    ok('SS-3', !!isKept && !isKept(new URL('https://h.test/status.json?n=1')) && !isKept(new URL('https://h.test/status.json')) && isKept(new URL('https://h.test/src/app/boot.js?v=0.3.15')),
      'the service worker would keep status.json (or its rule could not be read)');
  });

  await fam('SS-4', async () => {
    const { mountSiteNotice } = await import(pathToFileURL(join(root, 'src/app/site-notice.js')).href + '?t=' + Math.random());
    const { win, body } = fakeDoc();
    let st = { phase: 'soon', words: 'Update at 2:30 PM. The game pauses for a few minutes.' };
    const n = mountSiteNotice(win, { get: () => Promise.resolve(st), last: () => st }, { timers: false });
    await new Promise((k) => setTimeout(k, 0));
    const shown = body.children.find((c) => c.attrs['data-site-notice'] !== undefined);
    ok('SS-4', n.shown() && shown && shown.firstChild.textContent === st.words && body.classList.contains('has-site-notice'), 'a planned update must show its notice above the app');
    st = null;
    await n.check(true);
    ok('SS-4', !n.shown() && !body.classList.contains('has-site-notice'), 'a cleared notice must go');
    n.destroy();
  });

  await fam('SS-5', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'site-status-'));
    try {
      const T = await import(pathToFileURL(join(root, 'tools/site-status.mjs')).href + '?t=' + Math.random());
      const f = T.setSiteStatus({ kind: 'deploy', inMinutes: 10, forMinutes: 20, now: T0, root: tmp });
      const r = JSON.parse(readFileSync(join(tmp, S.STATUS_FILE), 'utf8'));
      ok('SS-5', S.readStatus(JSON.stringify(r), T0 + M).phase === 'soon' && S.readStatus(JSON.stringify(r), T0 + 15 * M).phase === 'now' && !S.readStatus(JSON.stringify(r), T0 + 31 * M),
        'set deploy must write a notice that is soon, then on, then over: ' + JSON.stringify(f));
      T.setSiteStatus({ kind: 'outage', forMinutes: 60, message: 'Back soon.', now: T0, root: tmp });
      ok('SS-5', T.siteStatusNow({ now: T0 + M, root: tmp }).status.words === 'Back soon.', 'set outage must write a notice the game reads');
      T.clearSiteStatus({ root: tmp });
      ok('SS-5', readFileSync(join(tmp, S.STATUS_FILE), 'utf8').trim() === '{}' && !T.siteStatusNow({ now: T0 + M, root: tmp }).status, 'clear must write {}');
      let refused = 0;
      for (const bad of [{ kind: 'outage', forMinutes: 7 * 60 }, { kind: 'party' }, { kind: 'deploy', inMinutes: -1 }]) { try { T.setSiteStatus({ ...bad, now: T0, root: tmp }); } catch (e) { refused++; } }
      ok('SS-5', refused === 3, 'the command must refuse a notice that is too long, an unknown kind or a negative wait (' + refused + ' of 3)');
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    await fam('SS-6', async () => {
      const at = mkdtempSync(join(tmpdir(), 'site-ui-')), T = await import(pathToFileURL(join(root, 'tools/site-status.mjs')).href + '?t=' + Math.random());
      const file = () => readFileSync(join(at, S.STATUS_FILE), 'utf8');
      try {
        const said = [['{}', ''], ['{"ui":"iron"}', 'iron'], ['{"ui":"off"}', 'off'], ['{"ui":"new"}', ''], ['', null], ['<html>', null], ['null', null], ['[]', null]].filter(([t, want]) => S.uiOf(t) !== want);
        ok('SS-6', !said.length && S.uiOf(null) === null, 'the interface\'s switch is misread: ' + JSON.stringify(said));
        T.setSiteUi('iron', { root: at });
        ok('SS-6', S.uiOf(file()) === 'iron' && S.readStatus(file(), T0) === null, 'ui iron must turn it on and show no notice: ' + file());
        T.setSiteStatus({ kind: 'outage', now: T0, root: at });
        ok('SS-6', S.uiOf(file()) === 'iron' && !!S.readStatus(file(), T0 + M), 'a notice must not turn the new interface off: ' + file());
        T.setSiteUi('off', { root: at });
        ok('SS-6', S.uiOf(file()) === 'off' && !!S.readStatus(file(), T0 + M), 'the switch must not take a notice down: ' + file());
        T.clearSiteStatus({ root: at });
        ok('SS-6', S.uiOf(file()) === 'off' && !S.readStatus(file(), T0 + M), 'clear must leave the switch as it is: ' + file());
        T.setSiteUi('none', { root: at });
        ok('SS-6', file().trim() === '{}', 'ui none must leave no switch: ' + file());
        let refused = false;
        try { T.setSiteUi('new', { root: at }); } catch (e) { refused = true; }
        ok('SS-6', refused, 'an unknown word must be refused');
        const { createSiteStatus } = await import(pathToFileURL(join(root, 'src/app/site-notice.js')).href + '?t=' + Math.random()), heard = [];
        const site = createSiteStatus(fakeDoc().win, { heard: (t) => heard.push(t), fetch: () => (heard.length ? Promise.reject(new Error('down')) : Promise.resolve({ ok: true, text: () => Promise.resolve('{"ui":"iron"}') })) });
        await site.get(true); await site.get(true);
        ok('SS-6', heard.length === 2 && heard[0] === '{"ui":"iron"}' && heard[1] === null, 'every answer must be handed on, a failed one as null: ' + JSON.stringify(heard));
        /* a slow answer (2 s): a browser that never heard the team waits for it and starts in the new interface; one that did starts at once in what it was told */
        const { startWith } = await import(pathToFileURL(join(root, 'src/app/site-notice.js')).href + '?t=' + Math.random()), { skinPicked, COMPUTER_QUERY } = await import(pathToFileURL(join(root, 'src/render/ui-skin.js')).href);
        /* no answer within the wait: a first visit starts in the new interface all the same (outside audit 2026-12-25) */
        for (const [told, want, slow] of [['', '2000 iron'], ['iron', '700 iron'], ['', '2500 iron', true], ['off', '700 ', true]]) {
          const keep = new Map(told ? [['hr-ui-team', told]] : []), w = fakeDoc().win, due = [], real = globalThis.fetch;
          let began = null, answer = null;
          Object.assign(w, { location: { search: '' }, matchMedia: (q) => ({ matches: q === COMPUTER_QUERY }), setTimeout: (f, ms) => { due.push([ms, f]); }, HearthriseStorage: { get: (k) => keep.get(k) || null, set: (k, v) => keep.set(k, v), remove: (k) => keep.delete(k) } });
          globalThis.fetch = () => new Promise((done) => { answer = () => done({ ok: true, text: () => Promise.resolve('{"ui":"iron"}') }); });
          const tick = () => new Promise((done) => setTimeout(done, 5));
          try {
            let at = 0;
            startWith(w, () => {}, () => { began = began || at + ' ' + skinPicked(w); });
            for (at = 100; at <= 3000; at += 100) { for (const [ms, f] of due) if (ms === at) f(); if (at === 2000 && !slow) answer(); await tick(); }
          } finally { globalThis.fetch = real; }
          ok('SS-6', began === want, 'a page that ' + (told ? 'heard the team before' : 'never heard the team') + ' started at ' + began + (slow ? ' on no answer' : ' on an answer that took 2 s') + ', want ' + want);
        }
      } finally { rmSync(at, { recursive: true, force: true }); }
    });
    await fam('SS-7', async () => {
      const { testStatus } = await import(pathToFileURL(join(root, 'tools/site-status.mjs')).href + '?t=' + Math.random());
      ok('SS-7', testStatus() === '{"ui":"iron"}', 'a test\'s site must draw what a computer draws: ' + testStatus());
      const { leaseBrowser, ofTablet } = await import(pathToFileURL(join(root, 'tests/_chrome.mjs')).href + '?t=' + Math.random());
      const at = mkdtempSync(join(tmpdir(), 'hr-status-')), touched = join(at, 'a.mjs'), mouse = join(at, 'b.mjs'), asked = [], looks = [], args = process.argv, was = args[1];
      writeFileSync(touched, '// a.mjs\n// screen: tablet\n'); writeFileSync(mouse, '// b.mjs\nconst s = "// screen: tablet";\n');
      ok('SS-7', ofTablet(touched) && !ofTablet(mouse), 'a header alone says what screen a test reads');
      try {
        args[1] = touched;
        const b = await leaseBrowser({ launch: async () => ({ isConnected: () => true, newContext: async (o) => { asked.push(o); return { addInitScript: async (f) => { looks.push(String(f)); }, close: async () => {} }; } }) });
        await b.newContext({ viewport: null });
        ok('SS-7', asked[0].hasTouch === true && asked[0].viewport === null, 'a test of the tablet\'s windows opens a page with a mouse: ' + JSON.stringify(asked[0]));
        ok('SS-7', looks.length === 1 && looks[0].includes("'hr-phone-look', 'old'"), 'a test of the Classic windows opens on the new screens, a tablet\'s own since 2027-01-01');
      } finally { args[1] = was; rmSync(at, { recursive: true, force: true }); }
      for (const [f, line] of [['tests/_client-harness.mjs', "rel === 'status.json' ? testStatus()"], ['tools/qa/local-world.mjs', "held && rel === 'status.json' ? testStatus()"]]) ok('SS-7', readFileSync(join(root, f), 'utf8').includes(line), f + ' serves the live switch to its tests');
    });
    ok('SS-5', /\n  'status\.json',/.test(readFileSync(join(root, 'tools/build-site.mjs'), 'utf8')), 'the site build does not publish status.json');
    ok('SS-5', S.readStatus(readFileSync(join(root, 'status.json'), 'utf8'), Date.now()) === null || process.env.HR_SITE_STATUS_SET === '1', 'status.json in the repo carries a notice in force (clear it, or the release says so)');
  });
  return fails;
}

const MUTANTS = [
  ['an expired notice still shows (SS-1)', 'src/net/site-status.js', 'if (!(from <= now && now < until && until - from <= STATUS_MAX_MS)) return null;', 'if (!(from <= now)) return null;'],
  ['online and lost, the line promises the hunt (SS-2)', 'src/net/site-status.js', "  if (state !== 'lost' || !online) return null;", '  return null;'],
  ['the line ignores the page\'s words (SS-2)', 'src/net/connection.js', '    const own = o.words ? o.words(s) : null;', '    const own = null;'],
  ['the waiting world keeps promising the hunt (SS-2)', 'src/net/connection.js', "  if (state === 'lost') return lostSaid || CONNECTION_WORDS.loadingLost;", "  if (state === 'lost') return CONNECTION_WORDS.loadingLost;"],
  ['the reader is cached (SS-3)', 'src/app/site-notice.js', "readServed(url + '?n=' + now(), o.fetch)", 'readServed(url, o.fetch)'],
  ['the reader asks on every call (SS-3)', 'src/app/site-notice.js', 'if (!force && now() - askedAt < SITE_NOTICE_TIMING.askGapMs)', 'if (false)'],
  ['a cleared notice stays up (SS-4)', 'src/app/site-notice.js', '    if (!status) {\n      if (el && el.parentNode) el.parentNode.removeChild(el);', '    if (!status) {\n      return;'],
  ['clear leaves the notice up (SS-5)', 'tools/site-status.mjs', "  const file = uiKept(root);\n", "  const file = JSON.parse(readFileSync(join(root, STATUS_FILE), 'utf8'));\n"],
  ['a notice turns the new interface off (SS-6)', 'tools/site-status.mjs', '  Object.assign(file, uiKept(root));\n', ''],
  ['a page of errors reads as the switch let go (SS-6)', 'src/net/site-status.js', "try { s = JSON.parse(text); } catch (e) { return null; }\n  return s &&", "try { s = JSON.parse(text); } catch (e) { return ''; }\n  return s &&"],
  ['a test\'s site serves the live switch (SS-7)', 'tools/site-status.mjs', "export const testStatus = () => JSON.stringify({ ui: 'iron' });", "export const testStatus = () => '{}';"],
  ['the Classic windows are asked of a tablet on the new screens (SS-7)', 'tests/_chrome.mjs', 'if (all && all.hasTouch) await classic(c);', ''],
  ['the tablet\'s windows are asked of a computer (SS-7)', 'tests/_chrome.mjs', '(tablet ??= ofTablet()) ? { ...TABLET, ...o } : o', 'o'],
  ['a guard\'s world serves the live switch (SS-7)', 'tools/qa/local-world.mjs', "held && rel === 'status.json' ? testStatus() : ", ''],
  ['a slow first visit draws today\'s interface (SS-6)', 'src/app/site-notice.js', 'heardBefore(win) ? TEAM_WAIT_MS : FIRST_WAIT_MS', 'TEAM_WAIT_MS'],
  ['a first visit no answer reached draws today\'s interface (SS-6)', 'src/app/site-notice.js', "    if (!heard && !heardBefore(win)) heardTeam(win, 'iron');\n", ''],
  ['the page never hears the switch (SS-6)', 'src/app/site-notice.js', '        if (o.heard) o.heard(text);\n', ''],
];

if (process.argv.includes('--mutate')) {
  const files = ['src/net/site-status.js', 'src/net/connection.js', 'src/app', 'src/session', 'src/net', 'src/render', 'src/utils', 'src/data', 'tools/site-status.mjs', 'tests/_client-harness.mjs', 'tests/_chrome.mjs', 'tests/_no-live.mjs', 'tests/_is-main.mjs', 'tools/qa/local-world.mjs', 'tools/build-site.mjs', 'sw.js', 'status.json', 'src/build-info.js', 'src/data', 'src/utils', 'src/core', 'package.json'];
  let caught = 0;
  /* the copy itself is played first: one that could not load was red on every plant and proved none of them (2026-12-31) */
  for (const [what, file, from, to] of [['the copy untouched', 'tools/site-status.mjs', '', ''], ...MUTANTS]) {
    const dir = mkdtempSync(join(tmpdir(), 'site-status-mut-'));
    try {
      for (const f of files) { mkdirSync(dirname(join(dir, f)), { recursive: true }); cpSync(join(ROOT, f), join(dir, f), { recursive: true }); }
      const src = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
      if (!src.includes(from)) { console.error('site-status --mutate: the anchor for "' + what + '" is gone from ' + file); process.exit(1); }
      writeFileSync(join(dir, file), src.replace(from, to));
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--root', dir], { encoding: 'utf8' });
      const rule = (/\((SS-\d+)\)$/.exec(what) || [])[1], said = r.stdout + r.stderr;
      if (!rule) { if (r.status !== 0) { console.error('site-status --mutate: ' + what + ' is red, so no plant proves anything:\n' + said); process.exit(1); } continue; }
      if (r.status === 0 || !said.includes('  ' + rule + '  ')) { console.error('site-status --mutate: NOT CAUGHT by ' + rule + ': ' + what + '\n' + said); process.exit(1); }
      caught++;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log('site-status --mutate: ' + caught + ' of ' + MUTANTS.length + ' mutants caught');
  process.exit(0);
}

const i = process.argv.indexOf('--root');
const root = i >= 0 ? process.argv[i + 1] : ROOT;
const fails = await check(root);
if (fails.length) { console.error('site-status: RED\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('site-status: green (SS-1..SS-7)');
