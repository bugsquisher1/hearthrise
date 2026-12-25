#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/report-world.mjs — REPORT A PROBLEM, PLAYED END TO END: the real window, the real bug-report-bridge, the replayed database (tools/qa/local-world.mjs).
//
//   node tests/report-world.mjs [--shots DIR]     exit 0 green, 1 red. A manual guard, as tests/bug-digest-world.mjs is (needs Node 23.6+).
//
// tests/report-problem.mjs stubs the bridge, so a break between the page, the bridge and the table was never seen by a test (2026-12-25: no report on
// live for five weeks, and nothing could say whether the button worked).
//
//   RW-1  on each interface the Menu opens the window, and Send says it was sent
//   RW-2  the row is in bug_reports with the player's words, build and hero; Discord got one post with the picture
//   RW-3  the seventh report in an hour is refused in words, the text stays and no row is made
//   RW-4  no console error, nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { pressBar } from './_bar.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const WIN = '[data-hs-win="report"]';

/* Write and send; the answer's state and line. */
async function sendReport(page, text) {
  await page.fill(WIN + ' .rp-text', text);
  await page.click(WIN + ' [data-hs-act="send"]');
  await page.waitForFunction((w) => /^(sent|failed)$/.test(document.querySelector(w + ' .rp').getAttribute('data-state')), WIN, { timeout: 20000 });
  return page.evaluate((w) => ({ state: document.querySelector(w + ' .rp').getAttribute('data-state'), said: document.querySelector(w + ' .rp-said').textContent, left: document.querySelector(w + ' .rp-text').value }), WIN);
}

async function main() {
  const world = await openWorld({ tickMs: false }), { db } = world, seen = [];
  const rows = async () => (await db.query('select b.summary, b.description, b.build_version, b.state, u.email from public.bug_reports b join auth.users u on u.id = b.user_id order by b.id')).rows;
  try {
    for (const [ui, account, hero] of [['iron', 'marlow', 'Marlow'], ['today', 'tessa', 'Tessa']]) {
      const p = await world.play({ account, viewport: { width: 1440, height: 900 } });
      seen.push(p);
      await p.page.addInitScript((v) => localStorage.setItem('hr-ui-skin', v), ui);
      await p.createHero(hero);
      await p.reload().catch(() => {});
      await pressBar(p.page, 'report');
      await p.page.waitForSelector(WIN + ' .rp-text');
      const before = world.discord.length, text = 'The Forge stays open (' + ui + ')\nI closed it twice.';
      const a = await sendReport(p.page, text);
      if (shots) { mkdirSync(shots, { recursive: true }); await p.page.screenshot({ path: join(shots, 'report-' + ui + '.png') }); }
      step('RW-1 ' + ui + ': the Menu opens it and Send says it was sent', a.state === 'sent' && a.said && a.left === '', a);
      const mine = (await rows()).filter((r) => r.email.startsWith(account + '@')), r = mine[0] || {}, posts = world.discord.slice(before);
      const card = posts[0] && posts[0].body && posts[0].body.get ? JSON.parse(posts[0].body.get('payload_json')).embeds[0].title : null;
      step('RW-2 ' + ui + ': one row with the words, build and hero, one Discord post with the picture', mine.length === 1 && r.description === text && /^\d+\.\d+\.\d+$/.test(r.build_version)
        && r.state.character.name === hero && r.state.hasScreenshot === true && posts.length === 1 && /The Forge stays open/.test(card) && posts[0].body.get('files[0]').size > 1000, { mine, posts: posts.length, card });
    }
    const { page } = seen[0];
    let last = null;
    for (let i = 2; i <= 7; i++) last = await sendReport(page, 'Report number ' + i);
    const n = (await rows()).filter((r) => r.email.startsWith('marlow@')).length;
    step('RW-3 the seventh in an hour is refused in words, keeps the text and makes no row', last.state === 'failed' && /minute/.test(last.said) && last.left === 'Report number 7' && n === 6, { last, n });
    const errors = seen.flatMap((p) => p.errors).filter((e) => !/429|Failed to load resource/.test(e));
    step('RW-4 no console error, nothing left the machine', !errors.length && seen.every((p) => !p.offsite.length) && !world.offsite.length, { errors: errors.slice(0, 5), off: world.offsite.slice(0, 5) });
  } finally { await world.close(); }
  console.log(reds ? '\nreport-world: RED (' + reds + ')' : '\nreport-world: green');
  process.exitCode = reds ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
