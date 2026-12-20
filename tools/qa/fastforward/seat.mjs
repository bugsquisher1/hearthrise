#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/fastforward/seat.mjs — A BLIND PLAYTESTER'S SEAT: one signed-in page of the local world, played by eye from a shell (2026-12-19).
//
//   node tools/qa/fastforward/seat.mjs serve --shots DIR [--port 8811] [--viewport 1440x900]      opens the world and the page; runs until `stop`
//   node tools/qa/fastforward/seat.mjs look | click X Y | press "words" | hover X Y | key K | type "words" | scroll X Y DY
//        | watch MINUTES | away MINUTES | reload | text | stop            [--port 8811]
//
// For the playtest loop (docs/playtest-loop/log.md): an agent who has never seen the game plays its first hours and says when it
// would quit. Every verb answers with the PLAY CLOCK, the words that came up on the page since the last verb, and a screenshot's path.
// The real client and the real engine (tools/qa/local-world.mjs); nothing leaves the machine and production is never named.
//   watch N   sits and watches N minutes, fast-forwarded: the world's own wait() in half-minute steps, the page given a moment at each
//             so its notices, level-ups and windows really come up. It stops early when a window opens or closes (a hunt's end opens one).
//   away N    the page is closed, N minutes pass, the page opens again (wait with `away`), as a player who left and came back.
// PLAY CLOCK = the wall time since the first look plus every minute fast-forwarded, which is what the world itself lived.
// NOT COVERED: other players (the world is empty but for this account), sound, a real phone.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const PORT = Number(opt('--port', 8811));
const SHOTS = opt('--shots', null);
const [VW, VH] = String(opt('--viewport', '1440x900')).split('x').map(Number);
const [verb, ...rest] = argv;
const STEP_MIN = 0.5, STEP_WALL_MS = 1200;

if (verb !== 'serve') {
  const r = await fetch('http://127.0.0.1:' + PORT + '/', { method: 'POST', body: JSON.stringify({ verb, args: rest }) }).catch((e) => { console.error('no seat on port ' + PORT + ': ' + e.message); process.exit(2); });
  const out = await r.text();
  console.log(out);
  process.exit(r.ok ? 0 : 1);
}

if (!SHOTS) { console.error('seat serve wants --shots DIR'); process.exit(2); }
mkdirSync(SHOTS, { recursive: true });
const { openWorld } = await import('../local-world.mjs');
const world = await openWorld({ liveCalendar: true, dayTurns: true });
const p = await world.play({ account: 'newcomer', viewport: { width: VW, height: VH } });
const { page } = p;
page.setDefaultTimeout(8000);

let started = 0, skippedMin = 0, shots = 0, seen = new Set(), quiet = Promise.resolve();
const minutes = () => (started ? (performance.now() - started) / 60000 + skippedMin : 0);
const clock = () => { const m = minutes(); return Math.floor(m / 60) + ':' + String(Math.floor(m % 60)).padStart(2, '0') + ' played (minute ' + m.toFixed(1) + ')'; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = () => page.evaluate(() => document.body.innerText).catch(() => '');
const linesOf = (t) => t.split('\n').map((l) => l.trim()).filter((l) => /\p{L}{3}/u.test(l));
const shapeOf = (l) => l.replace(/[\d.,:]+/g, '#');
async function fresh() {          // the lines not on the page before, a changed number alone is not news
  const now = linesOf(await read()), news = [];
  for (const l of now) { const k = shapeOf(l); if (!seen.has(k)) { seen.add(k); news.push(l); } }
  return news;
}
/* what a watcher would stop for: the open windows */
const windowsOpen = () => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 80 && r.height > 60 && getComputedStyle(e).visibility !== 'hidden'; };
  return [...document.querySelectorAll('[role="dialog"], dialog[open]')].filter(vis).map((e) => e.getAttribute('aria-label') || (e.innerText || '').split('\n')[0]).sort().join(', ');
}).catch(() => '');
async function shot() {
  const file = join(resolve(SHOTS), String(++shots).padStart(3, '0') + '-m' + Math.round(minutes()) + '.png');
  await page.screenshot({ path: file, animations: 'allow', timeout: 30000 });
  return file;
}
async function answer(note, extra = []) {
  const news = [...extra, ...await fresh()];
  return [clock(), note, news.length ? 'New words on screen:\n  ' + [...new Set(news)].slice(0, 40).map((l) => l.slice(0, 220)).join('\n  ') : 'No new words on screen.', 'Screenshot: ' + await shot()].filter(Boolean).join('\n');
}

const VERBS = {
  async look() { return answer(''); },
  async click([x, y]) { await page.mouse.click(Number(x), Number(y)); await sleep(700); return answer('Clicked ' + x + ',' + y + '.'); },
  async press([words]) {
    const at = page.getByText(words, { exact: false }).locator('visible=true');
    const n = await at.count();
    if (!n) return answer('Nothing on screen says "' + words + '".');
    await at.first().click();
    await sleep(700);
    return answer('Pressed "' + words + '"' + (n > 1 ? ' (the first of ' + n + ' places that say it)' : '') + '.');
  },
  async hover([x, y]) { await page.mouse.move(Number(x), Number(y), { steps: 4 }); await sleep(900); return answer('Pointer at ' + x + ',' + y + '.'); },
  async key([k]) { await page.keyboard.press(k); await sleep(700); return answer('Pressed the ' + k + ' key.'); },
  async type([words]) { await page.keyboard.type(words, { delay: 15 }); await sleep(300); return answer('Typed it.'); },
  async scroll([x, y, dy]) { await page.mouse.move(Number(x), Number(y)); await page.mouse.wheel(0, Number(dy)); await sleep(500); return answer('Scrolled.'); },
  async text() { return clock() + '\n' + (await read()); },
  async watch([m]) {
    const want = Math.min(60, Math.max(STEP_MIN, Number(m) || 1));
    const before = await windowsOpen();
    const news = [];
    let done = 0, why = '';
    while (done < want && !why) {
      const part = Math.min(STEP_MIN, want - done);
      await world.wait(part);
      done += part; skippedMin += part;
      await sleep(STEP_WALL_MS);
      news.push(...await fresh());
      const now = await windowsOpen();
      if (now !== before) why = now.length > before.length ? 'a window opened: ' + now : 'a window closed';
    }
    return answer('Watched ' + done + ' min' + (why && done < want ? ', stopped early: ' + why : '') + '.', news);
  },
  async away([m]) {
    const n = Math.min(1440, Math.max(1, Number(m) || 1));
    await page.goto('about:blank');
    await world.wait(n, { away: true });
    skippedMin += n;
    await page.goto(world.url, { waitUntil: 'load' });
    await sleep(6000);
    seen = new Set();
    return answer('Closed the game, came back ' + n + ' min later.');
  },
  async reload() { await page.reload({ waitUntil: 'load' }); await sleep(5000); return answer('Reloaded the page.'); },
  async stop() { setTimeout(async () => { await world.close().catch(() => {}); process.exit(0); }, 100); return 'The seat is closed.'; },
};

createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    quiet = quiet.then(async () => {       // one verb at a time
      try {
        const { verb: v, args } = JSON.parse(body || '{}');
        if (!Object.hasOwn(VERBS, v)) { res.writeHead(404); return res.end('verbs: ' + Object.keys(VERBS).join(' | ')); }
        if (!started) started = performance.now();
        const out = await VERBS[v](args || []);
        const errs = p.errors.splice(0);
        for (const e of errs) console.log('[page error, minute ' + minutes().toFixed(1) + '] ' + e);
        res.end(out);
      } catch (e) { res.writeHead(500); res.end('It did not work: ' + String(e && e.message || e).split('\n')[0]); }
    });
  });
}).listen(PORT, '127.0.0.1', () => console.log('seat: ready on ' + PORT + ', shots in ' + resolve(SHOTS)));
