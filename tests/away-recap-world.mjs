#!/usr/bin/env node
// ci-step: in-page-78 | While You Were Away, played - real absences, and the line the return reads
// ci-run: node tools/mutant-gate.mjs node tests/away-recap-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/away-recap-world.mjs — "WHILE YOU WERE AWAY", PLAYED: REAL ABSENCES, THE REAL GAME, NO PRODUCTION.
//
//   node tests/away-recap-world.mjs [--shots DIR] [--only AR-6,AR-9]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a real closed tab (with its goodbye), and
// world.wait(n, { away: true }) for the absence. Needs Node 23.6+ and, on a machine's first run, about 6 min to replay the chain;
// so it is a walk, played by night (in-page-78). The rules are mutation-proven in CI by tests/shell-core.mjs R3 and
// tests/hud-reachable.mjs HR-7, HR-9. The crafter's and the friends' panels, 2026-11-01:
//   AR-1  a hero who has only ever worked, eight hours into a ten hour job (09-crafting 4.17): the job and its time left. No hunt named.
//   AR-2  the hunt ended before the player left, then a job: the line is the job's and never names the hunt
//   AR-3  a job that ends while away: the server's own result, what it made and the XP
//   AR-4  a hunt that ended before the player left, then nothing: no line at all
//   AR-5  a job stopped in view, then away: no line at all
//   AR-6  a hunt still running: only what the absence earned, not the whole hunt (the goodbye stamps the numbers on the way out)
//   AR-6b the same with the goodbye LOST (every residue put dropped at the close, a crash's case): the server's watched mark
//         (1060-watched-stamp.sql) is the baseline, so the thirty watched minutes before the close are not counted as away
//   AR-7  a page left open is not an absence: no line through a long skip
//   AR-8  nothing left the machine, and no console error but the harness's
//   AR-9  THE CARD, PLAYED (UI audit 2026-11-18 #2; Tyler 2026-12-07, one results screen): a hunt that ran out of stamina with the page closed
//         comes back as ONE card: how long, what ended ("Cardy ran out of stamina."), the hero's row (the Level before and after, the gold), whether
//         the hero can hunt now; no hunt summary beside it; Carry on is the card's one press (Tyler 27-1), the hero's own Hunt again (under
//         Details) starts the hunt on the server and the card goes
//   AR-10 THE YARD TOOK OVER (full-game audit 2026-11-18 A2): a hunt that ended with the page closed and went on to the yard ("When the hunt
//         ends: Train Melee") comes back as its card: the yard, still training, and its fee. It ends on its hours: since v0.3.60 a hero that
//         falls goes back to its hunt, so a death hands over to nothing (tests/hero-back.mjs)
//   AR-11 THE CELLAR OUTGROWN (the board's 2026-11-19 complete balance look, change 1; hunt-grounds.js endsAtLevel): a fresh hero's Cellar ends
//         at Level 5 with the page closed; the card says why ("Ground outgrown"), its press is Go to the next ground (audit 2026-11-19 L2), never
//         Hunt again, and the summary leads with Recruit your party (recruits at Level 5) with the Next Hunting Ground beside it
//   AR-12 THE NIGHT AFTER (audit 2026-11-29 R-01, lane L2): the same Cellar ends itself at Level 5 WITH THE HUNT VIEWED, the player closes the
//         game for ten hours: one card says the hero waited in town and why the hunt ended, with no figure, and its press is the next ground
//         (AR-11 is the other path, the browser closed). Before R-01 this return said nothing at all (the casual's day 3, the phone's night).
//   AR-13 A PAGE LEFT OPEN BUT HIDDEN FOUR HOURS (UI audit 2026-12-21 away-fresh-read; Tyler 2026-12-20's stale "Reached Level 19"): a party of four
//         hunts the Sewer, the game's tab is HIDDEN FOR REAL (another tab brought to the front of its window, over a raw DevTools link: a page
//         Playwright is attached to reads 'visible' whatever is in front of it), four hours pass, the tab comes back: one card within 35 s, every
//         hero's Level on it the server's own after the return. The absence is aged with { away: true }: a hidden page renews no stamp, so the
//         stamp is as old as the hours that passed (a wait without it leaves the stamp a minute old, and no card is the right answer).
// screen: tablet (it reads the card's sentences, which only the old windows write; a computer's card is a table, read by alpha-windows-return and early-iron)
// AR-6 and AR-9 hunt the Thicket at Level 8, its first (the Cellar's hunt ends at 5, so a fresh hero's Cellar can no longer run for hours).
// The return is its own card (src/shell/windows/away.js): every check reads the card, never the alert lines.
// mutant-anchors: none — a walk of the real game; the rules are mutation-proven in shell-core.mjs and hud-reachable.mjs
// ════════════════════════════════════════════════════════════════════════
import { resolve as resolvePath } from 'node:path';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
/* the DevTools link AR-13 drives a hidden tab by: the world refuses this process's off-machine fetches, so the plain one is kept first */
const devFetch = globalThis.fetch;
import { openWorld, enterAccount, makeHero, clearHunts } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2);
/* --only AR-6[,AR-9]: run those sections alone (AR-8 always), e.g. to repeat one */
const only = args.includes('--only') ? String(args[args.indexOf('--only') + 1] || '').split(',') : null;
const want = (id) => !only || only.includes(id);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const fails = [];
const t0 = Date.now();
let last = 'the start';
const step = (name, ok, got) => {
  last = name;
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 1600)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  if (!ok) fails.push(name);
};
const VIEW = { width: 1440, height: 900 };

const world = await openWorld({ tickMs: false });
const errors = [], played = [];
const offsite = [];
const open = async (account) => {
  const p = await world.play({ account, viewport: VIEW, shots });
  played.push(p);
  p.page.on('pageerror', (e) => errors.push(account + ': ' + e.message));
  return p;
};
const enter = async (account) => {
  const p = await open(account);
  await p.page.click('[data-app="play"][data-slot="0"]');
  await p.page.waitForSelector('.hs-launchers');
  /* an account of one hero is met by Recruit 3 Heroes, and the card stands once that is closed */
  await p.page.waitForTimeout(1500);
  await p.shutFirstScreen();
  return p;
};
/* The player's press: this job's Start in the Work window (09-crafting 4.17). */
const startWork = async (p, row) => {
  await p.startJob(row);
  await p.page.keyboard.press('g');
  await p.page.waitForFunction(() => !document.querySelector('[data-hs-win="skills-trade"]'));
};
/* A real goodbye: the tab closes, the stamp and the debounce go on the way out. A minute after the last stamp, as a real close is. */
/* `goodbye`: the stamp must be the one written on the way out (AR-6, 2026-11-22: "some stamp exists" passed on the hunt's first in-view stamp
   while the goodbye was lost, and the card then counted the watched hunt). This account's own row, dated at the close, not a minute before. */
const leave = async (p, stampKey, { goodbye = false } = {}) => {
  await p.page.waitForTimeout(2500);
  const closedAt = Date.now();
  await p.page.close({ runBeforeUnload: true });
  await new Promise((ok) => setTimeout(ok, 800));
  if (stampKey) {
    const r = await world.db.query(`select (s.client_state->'awaySeen'->>'at')::bigint as at from public.player_state s join auth.users u on u.id = s.user_id
      where u.email = $1 and s.client_state->'awaySeen'->>'s' like $2`, [p.email, stampKey]);
    const at = Math.min(...r.rows.map((x) => Number(x.at)));   // every hero's own stamp (a new account hunts as four)
    step('CONTROL the ' + (goodbye ? 'goodbye ' : '') + 'stamp ' + stampKey + ' landed on the server', r.rows.length > 0 && (!goodbye || at >= closedAt - 5000),
      JSON.stringify({ rows: r.rows, closedAt }));
  }
};
const cardOf = async (p, ms = 15000) => {
  try { await p.page.waitForFunction(() => /\bAway \d/.test(document.querySelector('[data-hs-win="away"] .haway-gone')?.textContent || ''), null, { timeout: ms }); } catch { return null; }
  /* the card's Details open, as a player reads all of it (Tyler 2026-12-07: everything past the one press waits there) */
  await p.page.evaluate(() => { const d = document.querySelector('[data-hs-win="away"] .haway-each'); if (d) d.open = true; });
  await p.page.waitForTimeout(400);
  return p.page.evaluate(() => document.querySelector('[data-hs-win="away"] [data-hs-body]')?.innerText.replace(/\s+/g, ' ').trim() || null);
};
/* The account's gold, as the server holds it. A computer's card tells an absence by the Level it reached and the gold it earned (away.got_level_gold), so
   AR-6 and AR-6b hold that figure to the purse: what came in while nobody watched, never the watched stretch before it. */
const goldOf = async (p) => Number((await world.db.query('select w.gold from public.account_wallet w join auth.users u on u.id = w.user_id where u.email = $1', [p.email])).rows[0].gold);
const earnedIn = (line) => Number(((line || '').match(/earned (-?[\d,]+) gp|Earned (-?[\d,]+) gp/) || []).slice(1).find(Boolean)?.replace(/,/g, ''));
const noCard = async (p) => { await p.page.waitForTimeout(6000); return cardOf(p, 500); };
/* A HUNT LEFT BY HAND (AR-2, AR-4): a short watched stretch, then the player's Leave. The Cellar ends itself at Level 5 (hunt-grounds.js
   endsAtLevel) and twelve skipped minutes now carry a fresh hero past it, so the hunt ended "outgrown" before the press, and the return
   rightly told the night after an outgrown end (AR-12's rule): the subject was gone (lane/qa13-orphans). One minute stays under it for a party of four, and
   the control says so the day they no longer do. */
const leaveByHand = async (p) => {
  await world.skip(1);
  for (let ask = 0; ask < 2; ask++) await p.page.click('[data-hs-act="leave"]');
  await p.page.waitForSelector('[data-hs-win="hunt-summary"]', { timeout: 120000 });
  const ran = (await world.db.query('select h.end_reason from public.hunt_sessions h join auth.users u on u.id = h.user_id where u.email = $1', [p.email])).rows;
  step('CONTROL the hunt was left by hand, not outgrown', ran.length > 0 && ran.every((r) => r.end_reason === 'left'), JSON.stringify(ran));
};
/* The setup a player reaches in hours, as this world's own rows (AR-10's way): a Level, and gold for the store's food. */
const levelTo = async (p, L, gold) => {
  const uid = (await world.db.query('select id from auth.users where email = $1', [p.email])).rows[0].id;
  await world.db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1', [uid, L]);
  if (gold) await world.db.query('update public.account_wallet set gold = $2 where user_id = $1', [uid, gold]);
  await p.reload();
  if (!(await p.page.$('.hs-launchers'))) await p.page.click('[data-app="play"][data-slot="0"]');
  await p.page.waitForSelector('.hs-launchers');
};

/* A TAB THAT IS REALLY HIDDEN (AR-13): its own Chrome on a DevTools port. Playwright signs in and sets the party up, then lets go, since a page it
   is attached to always reads 'visible'; from there a raw link reads the page, and a second tab in the same window hides it. */
/* it is given no mouse, so to the page it is a touch screen, like the rest of this walk */
async function hiddenTabWorld(account) {
  const { chromium } = await import('playwright');
  const { launchOptions, classic } = await import('./_chrome.mjs'), { WALL } = await import('./_no-live.mjs');
  const exe = launchOptions({ headless: false }).executablePath || chromium.executablePath();
  const home = mkdtempSync(join(tmpdir(), 'ar13-'));
  const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + home, '--no-first-run',
    '--no-default-browser-check', '--no-sandbox', WALL, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  /* no sandbox, as Playwright starts its own: GitHub's machines refuse Chrome one and it stops at once (run 53125140693) */
  /* it picks a free port itself and writes it in its own folder: a port picked here could be another test's */
  let browser = null, dev = '', why = 'it named no port', gone = '';
  chrome.on('exit', (code, sig) => { gone = ' (it closed: ' + (sig || code) + ')'; });
  for (let i = 0; i < 240 && !browser && !gone; i++) {
    await new Promise((ok) => setTimeout(ok, 250));
    const port = await readFile(join(home, 'DevToolsActivePort'), 'utf8').then((x) => x.split('\n')[0], () => '');
    if (!port) continue;
    dev = 'http://127.0.0.1:' + port;
    browser = await chromium.connectOverCDP(dev).catch((e) => { why = String(e.message).split('\n')[0]; return null; });
  }
  if (!browser) { chrome.kill(); throw new Error('AR-13: its own browser did not answer: ' + why + gone); }
  const page = browser.contexts()[0].pages()[0];
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(account + ': ' + e.message));
  await classic(browser.contexts()[0]);   // the card read below is the older windows'; the new ones say it on the Hunt Report (iron-top.mjs)
  await page.setViewportSize(VIEW);
  await page.goto(world.url, { waitUntil: 'load' });
  const email = account + '@local-world.test';
  await enterAccount(page, email);
  const tab = async () => {
    const t = (await (await devFetch(dev + '/json/list')).json()).find((x) => x.type === 'page' && /play\.html/.test(x.url));
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const waits = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (waits.has(d.id)) { waits.get(d.id)(d); waits.delete(d.id); } };
    const ask = (method, params) => new Promise((ok) => { const i = ++id; waits.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });
    let other = null;
    return {
      read: async (expr) => ((await ask('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result || {}).result?.value,
      /* another tab in front of it: the game's tab is hidden as a player's is; closing that tab and bringing this one back shows it */
      async hide() { other = await (await devFetch(dev + '/json/new?about:blank', { method: 'PUT' })).json(); },
      async show() { await devFetch(dev + '/json/activate/' + t.id); await devFetch(dev + '/json/close/' + other.id); },
      close: () => ws.close(),
    };
  };
  return { page, email, letGo: async () => { await browser.close(); return tab(); }, close: () => chrome.kill() };
}
/* AR-13's look at the page: the away card's text once it says how long, else null */
const CARD_TEXT = "(() => { const w = document.querySelector('[data-hs-win=\"away\"] [data-hs-body]'); return w && /\\bAway \\d/.test(w.innerText) ? w.innerText.replace(/\\s+/g, ' ') : null; })()";

try {
  if (want('AR-13')) { // AR-13 a page left open but hidden four hours, on a really hidden tab
    const h = await hiddenTabWorld('hiddentab');
    try {
      const { page } = h;
      /* an account done with the first quests, so every window answers (local-world.mjs endQuests) */
      await world.db.query("insert into public.account_quests (user_id, quest_id, slot, paid) select u.id, q.quest_id, 0, '{0,1,2,3}' from auth.users u, public.hr_quests q where u.email = $1 on conflict do nothing", [h.email]);
      await makeHero(page, 'Hidda');
      /* a new hero recruits the other three at once (recruit.js), then the four pick the Cellar in Hunts like any ground */
      await page.waitForSelector('.hs-launchers');
      const FIRST = '.hs-win:is([data-hs-win="characters"], [data-hs-win="recruit"]):not([hidden], .is-leaving)';
      await page.click(FIRST + ' :is([data-hs-act="recruit-go"], [data-hs-act="recruit-send"])', { timeout: 40000 });
      await page.waitForFunction(() => document.querySelectorAll('.char-tab').length >= 4, null, { timeout: 60000 });
      /* a touch screen's press starts the Cellar with them; a computer's only recruits */
      if (!await page.waitForSelector('[data-hs-act="leave"]:not([hidden])', { timeout: 15000 }).catch(() => null)) {
        for (let i = 0; i < 3 && await page.$(FIRST); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
        await page.click('[data-hs-open="hunts"]');
        await page.click('.hw-hunt[data-hunt="mill_cellar"]');
        await page.click('.hw-hunt-enter');
      }
      await page.waitForSelector('[data-hs-act="leave"]');
      const uid = (await world.db.query('select id from auth.users where email = $1', [h.email])).rows[0].id;
      const last = 'select ended_at from public.hunt_sessions where user_id = $1 order by entered_at desc limit 1';
      for (let i = 0; i < 12 && !(await world.db.query(last, [uid])).rows[0].ended_at; i++) await world.skip(5);
      /* Level 5: the Cellar's end card, then the four enter the Sewer together */
      const report = page.locator('button:visible', { hasText: /^View Report$/ }).first();   // the Gnawler's card, where one stands before it
      await report.or(page.locator('[data-hs-win="hunt-summary"]').first()).first().waitFor({ timeout: 60000 });
      if (await report.isVisible()) await report.click();
      await page.waitForSelector('[data-hs-win="hunt-summary"]', { timeout: 60000 });
      await page.waitForTimeout(800);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      await clearHunts(page);
      await page.click('[data-hs-open="hunts"]');
      await page.click('.hw-hunt[data-hunt="millrace_sewer"]');
      await page.click('.hw-hunt-enter');
      await page.waitForSelector('[data-hs-act="leave"]');
      await world.skip(2);
      await page.waitForTimeout(6000);
      const levels = async () => (await world.db.query('select public.hr_level_of(user_id, slot) as lv from public.player_state where user_id = $1 order by slot', [uid])).rows.map((r) => r.lv);
      const hunting = (await world.db.query('select count(*)::int as n from public.hunt_sessions where user_id = $1 and ended_at is null and hunt_id = $2', [uid, 'millrace_sewer'])).rows[0].n;
      step('CONTROL AR-13 four heroes hunt the Sewer', hunting === 4, hunting);
      const tab = await h.letGo();
      await tab.read("window.__vis = []; document.addEventListener('visibilitychange', () => __vis.push(document.visibilityState)); 1");
      /* this world moves time by moving the server's hunts back, the browser's own last-seen stamps with them (local-world.mjs moveClocks): a page left open
         holds its copy in memory, so that copy is moved the same way */
      await tab.read(`(async () => { const { CharacterSession: C } = await import('/src/session/character-session.js?v=' + document.querySelector('script[src*="boot.js?v="]').src.split('?v=')[1]); window.__heroes = new Set(); const away = C.prototype.setAway; C.prototype.setAway = function (...a) { window.__heroes.add(this); return away.apply(this, a); }; return 1; })()`);
      await tab.hide();
      await new Promise((ok) => setTimeout(ok, 20000));   // past awayAfterMs (src/session/config.js): the page is away and asks nothing
      const hid = await tab.read('document.visibilityState');
      await world.wait(240, { away: true });
      const moved = await tab.read('(() => { for (const cs of __heroes) { const was = cs.record.residue.awaySeen; cs.setResidue("awaySeen", { ...was, at: was.at - 240 * 60000 }); } return __heroes.size; })()');
      await tab.show();
      const back = Date.now();
      let card = null;
      const lines = () => (card || '').split('Reached Level').length - 1;   // a hero's line joins the card as its own answer comes
      let first = 0;
      while (lines() < 4 && Date.now() - back < 35000) { await new Promise((ok) => setTimeout(ok, 1000)); card = await tab.read(CARD_TEXT); if (card && !first) first = Math.round((Date.now() - back) / 1000); }
      const after = Math.round((Date.now() - back) / 1000);
      const seen = await tab.read('JSON.stringify(__vis)');
      step('CONTROL AR-13 the tab was hidden for real, then shown', moved === 4 && hid === 'hidden' && seen === '["hidden","visible"]', JSON.stringify({ hid, seen, moved }));
      const said = card ? Array.from(card.matchAll(/Reached Level (\d+)/g), (m) => Number(m[1])).sort((a, b) => a - b) : [];
      const held = (await levels()).sort((a, b) => a - b);
      step('AR-13 a page hidden four hours comes back to its card within 35s, every hero\'s Level the server\'s',
        !!card && /Away 4h/.test(card) && said.length === 4 && JSON.stringify(said) === JSON.stringify(held),
        JSON.stringify({ first, after, said, held, card: card && card.slice(0, 400) }));
      tab.close();
    } finally { h.close(); }
  }
  if (want('AR-1')) { // AR-1 a hero who has only ever worked, away eight of its ten hours: still at it
    const p = await open('gatherer');
    await p.createHero('Tessel');
    await startWork(p, 'fish_b0');
    await leave(p, 'town:job:%');
    await world.wait(480, { away: true });
    const q = await enter('gatherer');
    const line = await cardOf(q, 30000);
    await q.shot('ar1-working');
    step('AR-1 eight hours into a job are told', !!line && /Away 8h\b/.test(line) && /Tessel Catch Shrimp\. Time Remaining: 1h \d+m\b/.test(line) && /Tessel has no Blessing\. It's free until Level 30\./.test(line) && !/hunt/i.test(line), line);   // its Next Step: what needs the player comes before "All heroes are busy."
    await q.close();
  }

  if (want('AR-2')) { // AR-2 a hunt that ended before the player left, then a job
    const p = await open('mixer');
    await p.createHero('Mixer');
    await p.enterHunt('mill_cellar');
    await leaveByHand(p);
    await p.page.keyboard.press('Escape');
    await startWork(p, 'fish_b0');
    await leave(p, 'town:job:%');
    await world.wait(180, { away: true });
    const q = await enter('mixer');
    const line = await cardOf(q, 30000);
    step('AR-2 the line is the job\'s and names no hunt', !!line && /Mixer Catch Shrimp/.test(line) && !/hunted|Mill Cellar|hunt has ended/.test(line), line);
    await q.close();
  }

  if (want('AR-3')) { // AR-3 a job that ends while away: the server's sweep collects it (pg_cron's hr-trade-jobs: a wait runs no job), the card says its result
    const p = await open('benchhand');
    await p.createHero('Benchy');
    await startWork(p, 'fish_b0');
    await leave(p, 'town:job:%');
    await world.wait(660, { away: true });
    await world.db.query('select public.hr_trade_jobs_sweep()');
    const q = await enter('benchhand');
    const line = await cardOf(q, 30000);
    await q.page.waitForFunction(() => /Raw Shrimp \+[\d,]+/.test(document.querySelector('[data-hs-win="away"]')?.innerText || ''), null, { timeout: 20000 }).catch(() => {});
    const told = await q.page.evaluate(() => document.querySelector('[data-hs-win="away"]')?.innerText.replace(/\s+/g, ' ') || null);
    await q.shot('ar3-job-done');
    step('AR-3 the job is told with what it made and the XP, the server\'s own', !!line && /Benchy Catch Shrimp\. Finished with [\d,]+ Raw Shrimp and [\d,]+ Fishing XP/.test(told), told);
    await q.close();
  }

  if (want('AR-4')) { // AR-4 a hunt over before the player left, then nothing
    const p = await open('homebody');
    await p.createHero('Homer');
    await p.enterHunt('mill_cellar');
    await leaveByHand(p);
    await p.page.waitForTimeout(1000);
    await leave(p);
    await world.wait(120, { away: true });
    const q = await enter('homebody');
    const line = await noCard(q);
    step('AR-4 a hunt that ended before the absence raises no line', line === null, line);
    await q.close();
  }

  if (want('AR-5')) { // AR-5 a job stopped in view, then away
    const p = await open('stopper');
    await p.createHero('Stopper');
    await startWork(p, 'fish_b0');
    await p.page.keyboard.press('g');
    await p.page.click('[data-hs-act="tjob-stop"]');
    await p.page.waitForFunction(() => !document.querySelector('.hw-jobs-now.is-on'));
    await leave(p, 'idle');
    await world.wait(120, { away: true });
    const q = await enter('stopper');
    const line = await noCard(q);
    step('AR-5 a job stopped before the absence raises no line', line === null, line);
    await q.close();
  }

  if (want('AR-6')) { // AR-6 a hunt still running: only the absence's earnings
    const p = await open('hunter');
    await p.createHero('Hunter');
    await levelTo(p, 8, 20000);
    const start = await goldOf(p);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]', { state: 'attached' });
    await world.skip(30);
    await p.page.waitForTimeout(3000);
    /* the goodbye writes at most one stamp a minute: leave after that minute, as any real hunt is left */
    await p.page.waitForTimeout(62000);
    const before = await goldOf(p);
    await leave(p, '%-%-%-%-%', { goodbye: true });
    await world.wait(62, { away: true });
    const q = await enter('hunter');
    const line = await cardOf(q, 30000);
    /* the card docks where the analyzer stands: read it, then OK, then the analyzer's total */
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-ok"]').catch(() => {});
    await q.page.waitForTimeout(1000);
    const gained = earnedIn(line);
    const after = await goldOf(q);
    step('AR-6 the line reports the absence, not the whole hunt', !!line && before > start && gained > 0 && Math.abs(gained - (after - before)) <= (before - start) / 4, JSON.stringify({ start, before, after, gained, line }));
    await q.close();
  }

  if (want('AR-6c')) { // AR-6c (audit 2026-11-29b B-09) eight hours away, the hunt still running on the server: the card is up
    const p = await open('nightowl');
    await p.createHero('Nightowl');
    await levelTo(p, 8, 200000);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]', { state: 'attached' });
    await world.skip(10);
    await p.page.waitForTimeout(62000);
    await leave(p, '%-%-%-%-%', { goodbye: true });
    await world.wait(480, { away: true });
    const running = (await world.db.query(`select count(*)::int n from public.hunt_sessions h join auth.users u on u.id = h.user_id where u.email = $1 and h.ended_at is null`, [p.email])).rows[0].n;
    const q = await enter('nightowl');
    const line = await cardOf(q, 30000);
    await q.shot('ar6c-eight-hours');
    step('AR-6c eight hours away with the hunt running: one card, the hunt still at it', running === 1 && !!line && /Away 8h/.test(line), JSON.stringify({ running, line }));
    await q.close();
  }

  if (want('AR-6d')) { // AR-6d B-09 as the audit played it: the page closes as soon as the hunt is up (no skip, no watched minute), eight hours away
    const p = await open('wren');
    await p.createHero('Wrenna');
    await levelTo(p, 8, 200000);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]', { state: 'attached' });
    await leave(p, null);
    await world.wait(480, { away: true });
    const running = (await world.db.query(`select count(*)::int n from public.hunt_sessions h join auth.users u on u.id = h.user_id where u.email = $1 and h.ended_at is null`, [p.email])).rows[0].n;
    const stamp = (await world.db.query(`select s.client_state->'awaySeen' a from public.player_state s join auth.users u on u.id = s.user_id where u.email = $1`, [p.email])).rows;
    const q = await enter('wren');
    const line = await cardOf(q, 30000);
    await q.shot('ar6d-level-one');
    step('AR-6d closed at once, eight hours away, the hunt running: one card', running === 1 && !!line && /Away 8h/.test(line), JSON.stringify({ running, line, stamp }));
    await q.close();
  }

  if (want('AR-6b')) { // AR-6b the goodbye lost (a crash, an OS kill): the card still reports only the absence
    const p = await open('crasher');
    await p.createHero('Crasher');
    await levelTo(p, 8, 20000);
    const start = await goldOf(p);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]', { state: 'attached' });
    await world.skip(30);
    await p.page.waitForTimeout(3000);
    await p.page.waitForTimeout(62000);
    const before = await goldOf(p);
    /* THE GOODBYE NEVER LEAVES: every residue put is dropped from here, so the page's last stamp is its first in-view one, from before
       the thirty skipped minutes it watched. Only the server's watched mark (1060-watched-stamp.sql) knows the player watched them.
       Dropped in the page (server.js fetches through globalThis.fetch at the call): a route never sees a keepalive sent in the
       page's teardown (played 2026-11-22: the goodbye landed through a context route). */
    await p.page.evaluate(() => {
      const f = window.fetch;
      window.fetch = (u, i) => (/\/rpc\/hr_put_client_state/.test(String(u)) ? Promise.reject(new TypeError('dropped: the tab crashed')) : f(u, i));
    });
    const closedAt = Date.now();
    await p.page.close({ runBeforeUnload: true });
    await new Promise((ok) => setTimeout(ok, 800));
    const r = await world.db.query(`select (s.client_state->'awaySeen'->>'at')::bigint as at from public.player_state s join auth.users u on u.id = s.user_id
      where u.email = $1`, [p.email]);
    step('CONTROL the goodbye did not land (the page\'s stamp is older than the close)', r.rows.length === 1 && Number(r.rows[0].at) < closedAt - 30000, JSON.stringify({ rows: r.rows, closedAt }));
    await world.wait(62, { away: true });
    const q = await enter('crasher');
    const line = await cardOf(q, 30000);
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-ok"]').catch(() => {});
    await q.page.waitForTimeout(1000);
    const gained = earnedIn(line);
    const after = await goldOf(q);
    step('AR-6b a lost goodbye: the line reports the absence, not the watched skip', !!line && before > start && gained > 0 && Math.abs(gained - (after - before)) <= (before - start) / 4, JSON.stringify({ start, before, after, gained, line }));
    await q.close();
  }

  if (want('AR-7')) { // AR-7 a page left open is not an absence
    const p = await open('watcher');
    await p.createHero('Watcher');
    await p.enterHunt('mill_cellar');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]', { state: 'attached' });
    await p.page.waitForTimeout(1500);
    await world.wait(30, { away: true });
    const line = await noCard(p);
    step('AR-7 a page left open raises no line', line === null, line);
    await p.close();
  }
  if (want('AR-9')) { // AR-9 the card, played: a hunt that ran out of stamina with the page closed
    const p = await open('cardplay');
    await p.createHero('Cardy');
    await levelTo(p, 8, 20000);
    await p.enterHunt('meadowbrook_thicket');
    await world.skip(3);
    await leave(p, '%-%-%-%-%');
    await world.wait(840, { away: true });
    const q = await enter('cardplay');
    const line = await cardOf(q, 30000);
    const beside = await q.page.evaluate(() => ({ summary: !!document.querySelector('[data-hs-win="hunt-summary"]'), lines: document.querySelectorAll('.hw-alert[data-kind="away"]').length,
      /* the press a player sees (the phone foot holds a second copy, hidden on a desktop) */
      gold: Array.from(document.querySelectorAll('[data-hs-win="away"] button.is-primary')).filter((b) => b.offsetParent !== null).map((b) => b.textContent),
      /* the hero's own block (Needs you and Carry on sit above it on the card), and its own press */
      hero: document.querySelector('[data-hs-win="away"] .haway-hero')?.innerText.replace(/\s+/g, ' ').trim() || null,
      own: document.querySelector('[data-hs-win="away"] .haway-hero [data-hs-act="away-go"]')?.textContent || null }));
    await q.shot('ar10-card');
    /* Tyler 27-1 (2026-11-20, src/shell/carry-on.js): Carry on is the card's ONE gold press for the account; the hero's block keeps Hunt again */
    step('AR-9 one card: what ended first, the hero\'s row, can it hunt now, Continue its one press, Hunt Again the hero\'s own under Details, nothing beside it',
      /* the row's gold is what the purse kept (audit 2026-11-18 A6) */
      !!line && /^Away 14h( \d+m)? Cardy ran out of stamina\. /.test(line) && /Cardy In town\. Reached Level \d+.*[\d,]+ gp/.test(line) && /stamina to hunt for |Out of stamina\. Full again/.test(line)
      && !!beside.hero && /^Cardy Meadowbrook Thicket/.test(beside.hero) && /Out of stamina/.test(beside.hero)
      && !beside.summary && !beside.lines && JSON.stringify(beside.gold) === '["Continue"]' && beside.own === 'Hunt Again', JSON.stringify({ line, beside }));
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-go"]');
    const went = await q.page.waitForFunction(() => !document.querySelector('[data-hs-win="away"]') && !!document.querySelector('[data-hs-act="leave"]'), null, { timeout: 30000 }).then(() => true, () => false);
    const open1 = (await world.db.query("select count(*)::int as n from public.hunt_sessions where ended_at is null and hunt_id = 'meadowbrook_thicket'")).rows[0].n;
    step('AR-9 Hunt Again: the server starts the hunt, the card goes', went && open1 >= 1, JSON.stringify({ went, open1 }));
    await q.close();
  }
  if (want('AR-10')) { // AR-10 THE YARD TOOK OVER (full-game audit 2026-11-18 A2): a hunt that ends with the page closed and goes on to the yard keeps its card
    const p = await open('yardroll');
    await p.createHero('Yardley');
    /* the setup a player reaches in hours, as this world's own rows: Level 12 (the yard opens at 10), gold for its fee, and
       "When the hunt ends: Train Melee at the yard" (frozen on the hunt at Enter) */
    const uid = (await world.db.query('select id from auth.users where email = $1', [p.email])).rows[0].id;
    await world.db.query(`update public.player_state set level_xp = public.hr_char_xp_for_level(12), after_choice = 'train', after_skill = 'melee' where user_id = $1`, [uid]);
    await world.db.query('update public.account_wallet set gold = 50000 where user_id = $1', [uid]);
    await p.reload();
    if (!(await p.page.$('.hs-launchers'))) await p.page.click('[data-app="play"][data-slot="0"]');
    await p.page.waitForSelector('.hs-launchers');
    /* The hunt ends on the hours the player set. Until v0.3.60 a death ended it; a hero that falls now goes back to its hunt after 15 minutes
       (3602-hero-back.sql, held by tests/hero-back.mjs), so a death no longer hands over to the yard. */
    await p.shutFirstScreen();
    await p.page.click('[data-hs-open="hunts"]');
    await p.page.click('.hw-hunt[data-hunt="millrace_sewer"]');
    for (let i = 0; i < 4 && !(await p.page.$('[data-hs-act="leave"]')); i++) {
      await p.page.click('.hw-hunt-enter').catch(() => {});
      await p.page.waitForTimeout(700);
    }
    await p.page.waitForSelector('[data-hs-act="leave"]');
    await world.db.query('update public.hunt_sessions set hours_limit = 2 where user_id = $1 and ended_at is null', [uid]);
    await leave(p, '%-%-%-%-%');
    const atClose = (await world.db.query('select count(*)::int n from public.hunt_sessions where user_id = $1 and ended_at is null', [uid])).rows[0].n;
    step('CONTROL AR-10 the hunt was still running when the page closed (its end is the absence\'s)', atClose === 1, String(atClose));
    await world.wait(240, { away: true });
    /* the plan's deferred start (pg_cron's hr-hunt-after: a wait runs no job) */
    await world.cron('hr-hunt-after');
    await world.wait(60, { away: true });
    const ran = (await world.db.query('select hunt_id, end_reason from public.hunt_sessions where user_id = $1 order by entered_at', [uid])).rows;
    step('CONTROL AR-10 the hunt ended on its hours and the yard took over', ran.length === 2 && ran[0].end_reason === 'hours' && ran[1].hunt_id === 'training_yard_melee', JSON.stringify(ran));
    const q = await enter('yardroll');
    const line = await cardOf(q, 30000);
    await q.shot('ar10-yard-took-over');
    step('AR-10 the card tells the hunt the yard took over: its end, then the yard',
      /* the row says where the hero is now (the yard, never the ground the hunt ended on), the fee apart from the hunt's gold */
      !!line && /Yardley Training Melee\./.test(line) && !/The Sewer\. Still going/.test(line) && /Training cost [\d,]+ gp\./.test(line), line);
    await q.close();
  }
  if (want('AR-11')) { // AR-11 the Cellar outgrown with the page closed
    const p = await open('outgrow');
    await p.createHero('Sprout');
    await p.enterHunt('mill_cellar');
    const skipAt = Date.now();
    await world.skip(1);   // under the two minutes the four take to outgrow it (leaveByHand)
    /* THE LEVEL THE PLAYER LAST SAW (1060-watched-stamp.sql): the viewed asks after the skip mark the hero as the page showed it, so
       the card counts from the last of them (the page's own stamp is the entry's, under a minute old at the close, and no goodbye is
       written over it: before the server's mark the card called the watched minutes away, "Level 1 → 5") */
    for (let i = 0; i < 60; i++) {
      const m = (await world.db.query(`select 1 from public.hunt_watch w join auth.users u on u.id = w.user_id
        where u.email = $1 and w.at > to_timestamp($2::float8 / 1000)`, [p.email, skipAt])).rows[0];
      if (m) break;
      await p.page.waitForTimeout(500);
    }
    await leave(p, '%-%-%-%-%');
    const seenLv = ((await world.db.query(`select (w.mark->>'lv')::int as lv from public.hunt_watch w join auth.users u on u.id = w.user_id
      where u.email = $1 and w.at > to_timestamp($2::float8 / 1000)`, [p.email, skipAt])).rows[0] || {}).lv;
    step('CONTROL AR-11 a viewed ask after the skip marked the hero', Number.isInteger(seenLv), String(seenLv));
    await world.wait(180, { away: true });
    const uid = (await world.db.query('select id from auth.users where email = $1', [p.email])).rows[0].id;
    const ran = (await world.db.query('select end_reason from public.hunt_sessions where user_id = $1 order by entered_at', [uid])).rows;
    step('CONTROL AR-11 the Cellar ended outgrown', ran.length === 4 && ran.every((r) => r.end_reason === 'outgrown'), JSON.stringify(ran));
    const q = await enter('outgrow');
    const line = await cardOf(q, 30000);
    const gold = await q.page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="away"] button.is-primary')).filter((b) => b.offsetParent !== null).map((b) => b.textContent));
    await q.shot('ar11-outgrown');
    /* audit 2026-11-19 L2: the press is the next ground itself, the Hunt summary one press beside it */
    step('AR-11 the card says the ground was outgrown, and its press is Go to the next ground',
      !!line && seenLv < 5 && /Sprout In town\. Reached Level 5\b/.test(line) && /Sprout outgrew Mill Cellar\./.test(line) && JSON.stringify(gold) === '["Go to The Sewer"]',
      JSON.stringify({ line, gold }));
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-summary"]');
    const summary = await q.page.waitForFunction(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'); return w && w.querySelector('.hsum-card.is-on') ? w.innerText.replace(/\s+/g, ' ') : null; }, null, { timeout: 30000 })
      .then((h) => h.jsonValue(), () => null);
    /* the four hunted together, so nobody is left to recruit: the next ground is its own row, "Next Hunting Ground", with its own press */
    step('AR-11 the summary names the Level and the next ground, asks nobody to recruit, and offers no Hunt Again',
      !!summary && /Cleared/.test(summary) && /Next Hunting Ground The Sewer/.test(summary) && !/Recruit Party/.test(summary)
      && await q.page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'), b = w.querySelector('[data-hs-act="again"]');
        return (!b || b.hidden || b.disabled) && !!w.querySelector('.hsum-step[data-step="ground"] [data-hs-act="town"]'); }),
      summary);
    await q.close();
  }
  if (want('AR-12')) { // AR-12 the Cellar outgrown with the hunt viewed, then the game closed for the night
    const p = await open('nightafter');
    await p.createHero('Nightjar');
    await p.enterHunt('mill_cellar');
    const uid = (await world.db.query('select id from auth.users where email = $1', [p.email])).rows[0].id;
    const ended = async () => (await world.db.query('select end_reason from public.hunt_sessions where user_id = $1 and ended_at is not null', [uid])).rows;
    for (let i = 0; i < 24 && !(await ended()).length; i++) await world.skip(5);
    const ran = await ended();
    step('CONTROL AR-12 the Cellar ended outgrown, in view', ran.length === 4 && ran.every((r) => r.end_reason === 'outgrown'), JSON.stringify(ran));
    /* the player sees it end (its card opens by itself), reads it, and closes the game */
    const seen = await p.page.waitForSelector('[data-hs-win="hunt-summary"]', { timeout: 120000 }).then(() => true, () => false);
    step('CONTROL AR-12 the end card opened in view', seen, 'no summary');
    await p.page.keyboard.press('Escape');
    await leave(p, '%-%-%-%-%');
    await world.wait(600, { away: true });
    const q = await enter('nightafter');
    const line = await cardOf(q, 30000);
    const gold = await q.page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="away"] button.is-primary')).filter((b) => b.offsetParent !== null).map((b) => b.textContent));
    await q.shot('ar12-night-after');
    step('AR-12 the night after is told: away 10h, in town, why the hunt ended, no figure, and the next ground is its press',
      !!line && /Away 10h\b/.test(line) && /Nightjar In town/.test(line) && /Nightjar outgrew Mill Cellar\./.test(line) && !/Level \d+ → |Level XP|Kills/.test(line)
      && JSON.stringify(gold) === '["Go to The Sewer"]', JSON.stringify({ line, gold }));
    /* said once: read, the card leaves an idle stamp, and the next night away says nothing of the same hunt. A card is read when it is
       CLOSED (fit bar C2, src/shell/away-recap.js THE CARD STAYS: a page left with it up keeps it for the next load), so the player presses OK;
       before that ruling this walk read it by leaving it up 9 s, and the kept card came back (lane/qa13-orphans) */
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-ok"]');
    await q.page.waitForFunction(() => !document.querySelector('[data-hs-win="away"]'), null, { timeout: 15000 });
    await leave(q, 'idle');
    await world.wait(480, { away: true });
    const r = await enter('nightafter');
    step('AR-12 a second night after the same hunt says nothing', (await noCard(r)) === null, 'a card came back');
    await r.close();
  }
  step('AR-8 no page error', errors.length === 0, errors.join(' | '));
} catch (e) {
  console.error(e);
  /* last, so a log that keeps only the end says where: the step before it, this file's own line, and what each open page shows */
  const line = /away-recap-world\.mjs:\d+/.exec(String(e && e.stack)), shown = [];
  for (const p of played) if (!p.page.isClosed()) shown.push(p.email + ': ' + (await p.page.evaluate(() => document.visibilityState + ', ' + document.body.innerText.replace(/\s+/g, ' ').slice(0, 160)).catch((x) => String(x).slice(0, 80))));
  console.error('STOPPED at ' + (line ? line[0] : 'an unknown line') + ', after "' + last + '". Open pages: ' + (shown.join(' | ') || 'none'));
  await world.close().catch(() => {});
  process.exit(2);
}
await world.close();
console.log(fails.length ? 'away-recap-world: ' + fails.length + ' RED' : 'away-recap-world: the return tells what the absence did, gathering, bench or hunt, and nothing else');
process.exit(fails.length ? 1 : 0);
