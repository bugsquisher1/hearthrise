#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/away-recap-world.mjs — "WHILE YOU WERE AWAY", PLAYED: REAL ABSENCES, THE REAL GAME, NO PRODUCTION.
//
//   node tests/away-recap-world.mjs [--shots DIR] [--only AR-6,AR-9]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a real closed tab (with its goodbye), and
// world.wait(n, { away: true }) for the absence. Needs Node 23.6+ and, on a machine's first run, about 6 min to replay the chain;
// so it is a manual tool (tests/guards-unregistered.json). The rules are mutation-proven in CI by tests/shell-core.mjs R3 and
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
//   AR-10 THE YARD TOOK OVER (full-game audit 2026-11-18 A2): a hunt that died with the page closed and went on to the yard ("When the hunt
//         ends: Train Melee") comes back as its card: the Levels, the death and what the Blessings saved, then the yard, still training.
//         It dies on Bold (Coppercap Warrens): on the Danger scale Careful and Steady fall back before a death (RD-Q3 a)
//   AR-11 THE CELLAR OUTGROWN (the board's 2026-11-19 complete balance look, change 1; hunt-grounds.js endsAtLevel): a fresh hero's Cellar ends
//         at Level 5 with the page closed; the card says why ("Ground outgrown"), its press is Go to the next ground (audit 2026-11-19 L2), never
//         Hunt again, and the summary leads with Recruit your party (recruits at Level 5) with "Hunt on at" the next ground beside it
//   AR-12 THE NIGHT AFTER (audit 2026-11-29 R-01, lane L2): the same Cellar ends itself at Level 5 WITH THE HUNT VIEWED, the player closes the
//         game for ten hours: one card says the hero waited in town and why the hunt ended, with no figure, and its press is the next ground
//         (AR-11 is the other path, the browser closed). Before R-01 this return said nothing at all (the casual's day 3, the phone's night).
// AR-6 and AR-9 hunt the Thicket at Level 6 (the Cellar's hunt ends at 5, so a fresh hero's Cellar can no longer run for hours).
// The return is its own card (src/shell/windows/away.js): every check reads the card, never the alert lines.
// mutant-anchors: none — a manual walk of the real game; the rules are mutation-proven in shell-core.mjs and hud-reachable.mjs
// ════════════════════════════════════════════════════════════════════════
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2);
/* --only AR-6[,AR-9]: run those sections alone (AR-8 always), e.g. to repeat one */
const only = args.includes('--only') ? String(args[args.indexOf('--only') + 1] || '').split(',') : null;
const want = (id) => !only || only.includes(id);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const fails = [];
const t0 = Date.now();
const step = (name, ok, got) => {
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 500)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  if (!ok) fails.push(name);
};
const VIEW = { width: 1440, height: 900 };

const world = await openWorld({ tickMs: false });
const errors = [];
const offsite = [];
const open = async (account) => {
  const p = await world.play({ account, viewport: VIEW, shots });
  p.page.on('pageerror', (e) => errors.push(account + ': ' + e.message));
  return p;
};
const enter = async (account) => {
  const p = await open(account);
  await p.page.click('[data-app="play"][data-slot="0"]');
  await p.page.waitForSelector('.hs-launchers');
  return p;
};
/* The player's press: the Work window's Jobs list, this job's Start (09-crafting 4.17). */
const startWork = async (p, row) => {
  if (!(await p.page.$('[data-hs-win="skills-trade"]'))) await p.page.click('[data-hs-open="skills-trade"]');
  /* the Jobs board (work-jobs.js): the job's category, its line, then its card's Start */
  await p.page.click('[data-hs-win="skills-trade"] .hw-jobs-cat[data-jobs~="' + row + '"]');
  await p.page.click('[data-hs-win="skills-trade"] .hw-jobs-line[data-id="' + row + '"] .hw-jpick');
  await p.page.waitForSelector('[data-hs-win="skills-trade"] .hw-job[data-id="' + row + '"] [data-hs-act="work-go"]:not([disabled])');
  await p.page.click('.hw-job[data-id="' + row + '"] [data-hs-act="work-go"]');
  await p.page.waitForSelector('.hw-jobs-now.is-on');
  await p.page.click('[data-hs-open="skills-trade"]');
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
    const at = r.rows.length ? Number(r.rows[0].at) : NaN;
    step('CONTROL the ' + (goodbye ? 'goodbye ' : '') + 'stamp ' + stampKey + ' landed on the server', r.rows.length === 1 && (!goodbye || at >= closedAt - 5000),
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
const noCard = async (p) => { await p.page.waitForTimeout(6000); return cardOf(p, 500); };
/* A HUNT LEFT BY HAND (AR-2, AR-4): a short watched stretch, then the player's Leave. The Cellar ends itself at Level 5 (hunt-grounds.js
   endsAtLevel) and twelve skipped minutes now carry a fresh hero past it, so the hunt ended "outgrown" before the press, and the return
   rightly told the night after an outgrown end (AR-12's rule): the subject was gone (lane/qa13-orphans). Two minutes stay under it, and
   the control says so the day they no longer do. */
const leaveByHand = async (p) => {
  await world.skip(2);
  for (let ask = 0; ask < 2; ask++) await p.page.click('[data-hs-act="leave"]');
  await p.page.waitForSelector('[data-hs-win="hunt-summary"]', { timeout: 120000 });
  const ran = (await world.db.query('select h.end_reason from public.hunt_sessions h join auth.users u on u.id = h.user_id where u.email = $1', [p.email])).rows;
  step('CONTROL the hunt was left by hand, not outgrown', ran.length === 1 && ran[0].end_reason === 'left', JSON.stringify(ran));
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

try {
  if (want('AR-1')) { // AR-1 a hero who has only ever worked, away eight of its ten hours: still at it
    const p = await open('gatherer');
    await p.createHero('Tessel');
    await startWork(p, 'fish_b0');
    await leave(p, 'town:job:%');
    await world.wait(480, { away: true });
    const q = await enter('gatherer');
    const line = await cardOf(q, 30000);
    await q.shot('ar1-working');
    step('AR-1 eight hours into a job are told', !!line && /Away 8 h \d+ min/.test(line) && /Tessel Catch Shrimp\. Done in 1 h \d+ min\./.test(line) && /Everyone is busy\. Nothing needs you right now\./.test(line) && !/hunt/i.test(line), line);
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
    step('AR-3 the job is told with what it made and the XP, the server\'s own', !!line && /Benchy Catch Shrimp [\d,]+ Raw Shrimp \+[\d,]+/.test(told), told);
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
    await p.page.click('[data-hs-open="skills-trade"]');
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
    const xpOf = (page) => page.evaluate(() => { const t = document.querySelector('.ha-analyzer'); return t ? Number(((t.innerText.match(/Level XP\s+([\d,]+)/) || [])[1] || '').replace(/,/g, '')) : null; });
    const p = await open('hunter');
    await p.createHero('Hunter');
    await levelTo(p, 6, 20000);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]');
    await world.skip(30);
    await p.page.waitForTimeout(3000);
    /* the goodbye writes at most one stamp a minute: leave after that minute, as any real hunt is left */
    await p.page.waitForTimeout(62000);
    const before = await xpOf(p.page);
    await leave(p, '%-%-%-%-%', { goodbye: true });
    await world.wait(62, { away: true });
    const q = await enter('hunter');
    const line = await cardOf(q, 30000);
    /* the card docks where the analyzer stands: read it, then OK, then the analyzer's total */
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-ok"]').catch(() => {});
    await q.page.waitForTimeout(1000);
    const gained = Number(((line || '').match(/Level XP \+([\d,]+)/) || [])[1]?.replace(/,/g, ''));
    const after = await xpOf(q.page);
    step('AR-6 the line reports the absence, not the whole hunt', !!line && before > 0 && gained > 0 && gained <= after - before + 200 && gained < after, JSON.stringify({ line, before, after, gained }));
    await q.close();
  }

  if (want('AR-6c')) { // AR-6c (audit 2026-11-29b B-09) eight hours away, the hunt still running on the server: the card is up
    const p = await open('nightowl');
    await p.createHero('Nightowl');
    await levelTo(p, 6, 200000);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]');
    await world.skip(10);
    await p.page.waitForTimeout(62000);
    await leave(p, '%-%-%-%-%', { goodbye: true });
    await world.wait(480, { away: true });
    const running = (await world.db.query(`select count(*)::int n from public.hunt_sessions h join auth.users u on u.id = h.user_id where u.email = $1 and h.ended_at is null`, [p.email])).rows[0].n;
    const q = await enter('nightowl');
    const line = await cardOf(q, 30000);
    await q.shot('ar6c-eight-hours');
    step('AR-6c eight hours away with the hunt running: one card, the hunt still at it', running === 1 && !!line && /Away 8 h/.test(line), JSON.stringify({ running, line }));
    await q.close();
  }

  if (want('AR-6d')) { // AR-6d B-09 as the audit played it: the page closes as soon as the hunt is up (no skip, no watched minute), eight hours away
    const p = await open('wren');
    await p.createHero('Wren');
    await levelTo(p, 6, 200000);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]');
    await leave(p, null);
    await world.wait(480, { away: true });
    const running = (await world.db.query(`select count(*)::int n from public.hunt_sessions h join auth.users u on u.id = h.user_id where u.email = $1 and h.ended_at is null`, [p.email])).rows[0].n;
    const stamp = (await world.db.query(`select s.client_state->'awaySeen' a from public.player_state s join auth.users u on u.id = s.user_id where u.email = $1`, [p.email])).rows;
    const q = await enter('wren');
    const line = await cardOf(q, 30000);
    await q.shot('ar6d-level-one');
    step('AR-6d closed at once, eight hours away, the hunt running: one card', running === 1 && !!line && /Away 8 h/.test(line), JSON.stringify({ running, line, stamp }));
    await q.close();
  }

  if (want('AR-6b')) { // AR-6b the goodbye lost (a crash, an OS kill): the card still reports only the absence
    const xpOf = (page) => page.evaluate(() => { const t = document.querySelector('.ha-analyzer'); return t ? Number(((t.innerText.match(/Level XP\s+([\d,]+)/) || [])[1] || '').replace(/,/g, '')) : null; });
    const p = await open('crasher');
    await p.createHero('Crasher');
    await levelTo(p, 6, 20000);
    await p.enterHunt('meadowbrook_thicket');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]');
    await world.skip(30);
    await p.page.waitForTimeout(3000);
    await p.page.waitForTimeout(62000);
    const before = await xpOf(p.page);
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
    const gained = Number(((line || '').match(/Level XP \+([\d,]+)/) || [])[1]?.replace(/,/g, ''));
    const after = await xpOf(q.page);
    step('AR-6b a lost goodbye: the line reports the absence, not the watched skip', !!line && before > 0 && gained > 0 && gained <= after - before + 200 && gained < after, JSON.stringify({ line, before, after, gained }));
    await q.close();
  }

  if (want('AR-7')) { // AR-7 a page left open is not an absence
    const p = await open('watcher');
    await p.createHero('Watcher');
    await p.enterHunt('mill_cellar');
    await p.page.waitForSelector('.ha-stats dd[data-stat="kills"]');
    await p.page.waitForTimeout(1500);
    await world.wait(30, { away: true });
    const line = await noCard(p);
    step('AR-7 a page left open raises no line', line === null, line);
    await p.close();
  }
  if (want('AR-9')) { // AR-9 the card, played: a hunt that ran out of stamina with the page closed
    const p = await open('cardplay');
    await p.createHero('Cardy');
    await levelTo(p, 6, 20000);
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
    step('AR-9 one card: what ended first, the hero\'s row, can it hunt now, Carry on its one press, Hunt again the hero\'s own under Details, nothing beside it',
      /* the row's gold is what the purse kept (audit 2026-11-18 A6) */
      !!line && /^Away 14 h \d+ min Cardy ran out of stamina\. /.test(line) && /Cardy In town\. Reached Level \d+.*[\d,]+ gp/.test(line) && /stamina to hunt for |Out of stamina\. Full again/.test(line)
      && !!beside.hero && /^Cardy Meadowbrook Thicket/.test(beside.hero) && /Out of stamina/.test(beside.hero)
      && !beside.summary && !beside.lines && JSON.stringify(beside.gold) === '["Carry on"]' && beside.own === 'Hunt again', JSON.stringify({ line, beside }));
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-go"]');
    const went = await q.page.waitForFunction(() => !document.querySelector('[data-hs-win="away"]') && !!document.querySelector('[data-hs-act="leave"]'), null, { timeout: 30000 }).then(() => true, () => false);
    const open1 = (await world.db.query("select count(*)::int as n from public.hunt_sessions where ended_at is null and hunt_id = 'meadowbrook_thicket'")).rows[0].n;
    step('AR-9 Hunt again: the server starts the hunt, the card goes', went && open1 >= 1, JSON.stringify({ went, open1 }));
    await q.close();
  }
  if (want('AR-10')) { // AR-10 THE YARD TOOK OVER (full-game audit 2026-11-18 A2): a hunt that dies with the page closed and goes on to the yard keeps its card
    const p = await open('yardroll');
    await p.createHero('Yardley');
    /* the setup a player reaches in hours, as this world's own rows: Level 12 (the yard opens at 10), gold for its fee, the one Blessing (1063-level-costs.sql), and
       "When the hunt ends: Train Melee at the yard" (frozen on the hunt at Enter) */
    const uid = (await world.db.query('select id from auth.users where email = $1', [p.email])).rows[0].id;
    await world.db.query(`update public.player_state set level_xp = public.hr_char_xp_for_level(12), after_choice = 'train', after_skill = 'melee' where user_id = $1`, [uid]);
    await world.db.query('update public.account_wallet set gold = 50000 where user_id = $1', [uid]);
    await world.db.query(`insert into public.player_blessings (user_id, slot, tier, paid, bought_at) values ($1, 0, 1, 0, now() - interval '2 hours') on conflict do nothing`, [uid]);
    await p.reload();
    if (!(await p.page.$('.hs-launchers'))) await p.page.click('[data-app="play"][data-slot="0"]');
    await p.page.waitForSelector('.hs-launchers');
    /* Coppercap Warrens (entry Level 32), over Level 12, on Bold. Every ground is on the Danger scale now (The Slake too, lane/qa13-orphans: the
       card read "Depth 1 of 20 (Steady)" and "Fell back 12+ times", no death), and on it Careful and Steady fall back before a death; only Bold
       can die (RD-Q3 a). Not The Slake (entry 50): Bold died there in the seconds before the close, so the death was watched, not away. The
       player's own press picks Bold, then Enter and each confirm it asks. */
    await p.page.click('[data-hs-open="hunts"]');
    await p.page.click('[data-hs-act="far"]');   // over 10 Levels above him, so behind the list's one line
    await p.page.click('.hw-hunt[data-hunt="coppercap_warrens"]');
    await p.page.waitForSelector('.hw-stance:not([hidden]) [data-hs-act="stance"][data-risk="bold"]:not([disabled])', { timeout: 30000 });
    await p.page.click('.hw-stance [data-hs-act="stance"][data-risk="bold"]');
    await p.page.waitForSelector('.hw-stance [data-risk="bold"][aria-pressed="true"]:not([disabled])', { timeout: 30000 });
    for (let i = 0; i < 4 && !(await p.page.$('[data-hs-act="leave"]')); i++) {
      await p.page.click('.hw-hunt-enter').catch(() => {});
      await p.page.waitForTimeout(700);
    }
    await p.page.waitForSelector('[data-hs-act="leave"]');
    await leave(p, '%-%-%-%-%');
    const atClose = (await world.db.query('select count(*)::int n from public.hunt_sessions where user_id = $1 and ended_at is null', [uid])).rows[0].n;
    step('CONTROL AR-10 the hunt was still running when the page closed (the death is the absence\'s)', atClose === 1, String(atClose));
    await world.wait(40, { away: true });
    /* the plan's deferred start (pg_cron's hr-hunt-after: a wait runs no job) */
    await world.cron('hr-hunt-after');
    await world.wait(60, { away: true });
    const ran = (await world.db.query('select hunt_id, end_reason from public.hunt_sessions where user_id = $1 order by entered_at', [uid])).rows;
    step('CONTROL AR-10 the hunt died and the yard took over', ran.length === 2 && ran[0].end_reason === 'died' && ran[1].hunt_id === 'training_yard_melee', JSON.stringify(ran));
    const q = await enter('yardroll');
    const line = await cardOf(q, 30000);
    await q.shot('ar10-yard-took-over');
    step('AR-10 the card tells the hunt the yard took over: its Levels, the death and its Blessings, then the yard',
      !!line && /Yardley .*Still going\./.test(line) && /Yardley died in Coppercap Warrens · Killed by .+ · Death cost: [\d,]+ Level XP/.test(line)
      && /\bBlessing saved [\d,]+ Level XP[^·]*, used up/.test(line) && /Yardley: training Melee at the yard · Still training/.test(line) && /Open Training/.test(line), line);
    await q.close();
  }
  if (want('AR-11')) { // AR-11 the Cellar outgrown with the page closed
    const p = await open('outgrow');
    await p.createHero('Sprout');
    await p.enterHunt('mill_cellar');
    const skipAt = Date.now();
    await world.skip(3);
    /* THE LEVEL THE PLAYER LAST SAW (1060-watched-stamp.sql): the viewed asks after the skip mark the hero as the page showed it, so
       the card counts from the last of them (the page's own stamp is the entry's, under a minute old at the close, and no goodbye is
       written over it: before the server's mark the card called the three watched minutes away, "Level 1 → 5") */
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
    step('CONTROL AR-11 the Cellar ended outgrown', ran.length === 1 && ran[0].end_reason === 'outgrown', JSON.stringify(ran));
    const q = await enter('outgrow');
    const line = await cardOf(q, 30000);
    const gold = await q.page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="away"] button.is-primary')).filter((b) => b.offsetParent !== null).map((b) => b.textContent));
    await q.shot('ar11-outgrown');
    /* audit 2026-11-19 L2: the press is the next ground itself, the Hunt summary one press beside it */
    step('AR-11 the card says the ground was outgrown, and its press is Go to the next ground',
      !!line && new RegExp('Sprout ' + seenLv + ' → 5\\b').test(line) && /Ground outgrown/.test(line) && JSON.stringify(gold) === '["Go to Meadowbrook Thicket"]',
      JSON.stringify({ line, gold }));
    await q.page.click('[data-hs-win="away"] [data-hs-act="away-summary"]');
    const summary = await q.page.waitForFunction(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'); return w ? w.innerText.replace(/\s+/g, ' ') : null; }, null, { timeout: 30000 })
      .then((h) => h.jsonValue(), () => null);
    /* a fresh account's lone hero at Level 5 has recruits waiting (Tyler RD-Q6 a, 1052/1053; back-in-town.js `party`): the summary's foot
       leads with Recruit your party, and the next ground stays as its own row, "Hunt on at Meadowbrook Thicket" */
    step('AR-11 the summary names the Level and the next ground, leads with Recruit your party, and offers no Hunt again',
      !!summary && /outgrew this ground at Level 5/.test(summary) && /Hunt on at Meadowbrook Thicket/.test(summary)
      && await q.page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'), b = w.querySelector('[data-hs-act="again"]'), go = w.querySelector('[data-hs-act="next-ground"]');
        return (!b || b.hidden || b.disabled) && !!go && !go.hidden && go.classList.contains('is-primary') && go.textContent === 'Recruit your party'
          && !!w.querySelector('.hsum-step[data-step="ground"] [data-hs-act="town"]'); }),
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
    step('CONTROL AR-12 the Cellar ended outgrown, in view', ran.length === 1 && ran[0].end_reason === 'outgrown', JSON.stringify(ran));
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
    step('AR-12 the night after is told: away 10 h, in town, why the hunt ended, no figure, and the next ground is its press',
      !!line && /Away 10 h \d+ min/.test(line) && /Nightjar In town/.test(line) && /Ground outgrown/.test(line) && !/Level \d+ → |Level XP|Kills/.test(line)
      && JSON.stringify(gold) === '["Go to Meadowbrook Thicket"]', JSON.stringify({ line, gold }));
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
  await world.close().catch(() => {});
  process.exit(2);
}
await world.close();
console.log(fails.length ? 'away-recap-world: ' + fails.length + ' RED' : 'away-recap-world: the return tells what the absence did, gathering, bench or hunt, and nothing else');
process.exit(fails.length ? 1 : 0);
