// ════════════════════════════════════════════════════════════════════════
// tests/_gm-window.mjs — A PLAYED PAGE'S GAME MASTER WINDOW, OPENED THROUGH ITS LOCK (tools/qa/local-world.mjs). Not a guard: tests/gm-lock-world.mjs is.
//
//   gmMaster(world, account, name, o)  a Game Master of its own: a page in the new interface, its hero made. Gives { page, id, reload, errors, offsite }
//   openGm(world, m, tab)              the window open, its two-step code set up or typed as its owner would, on that tab
//   throughLock(world, m)              an open window's lock alone
//   newCode(world, m)                  the prompt a risky tool puts up, answered; the half minute a code belongs to is moved, not waited for
// ════════════════════════════════════════════════════════════════════════
import { gmSql } from '../tools/gm-allow.mjs';
import { groupOf, menuLines, pressBar } from './_bar.mjs';

export const WIN = '[data-hs-win="game-master"]';
export const act = (a) => WIN + ' [data-hs-act="' + a + '"]';

export async function gmMaster(world, account, name, o = {}) {
  const m = await world.play({ account, viewport: { width: 1440, height: 900 }, ...o });
  await m.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
  const id = (await world.db.query('select id from auth.users where email like $1', [account + '@%'])).rows[0].id;
  await world.db.exec(gmSql(id, 'Game Master (played)', 'world.sql'));
  await m.createHero(name);
  await m.reload().catch(() => {});
  return Object.assign(m, { id });
}
/* The owner's dashboard: the tools on, with the authenticators set up by now. */
export const toolsOn = (world) => world.db.query("update public.hr_gm_lock set tools_on = true, factors = '{}' where id");
const spentBack = (world, m) => world.db.query('update public.hr_gm_unlocks set spent_at = 0 where user_id = $1', [m.id]);

export async function openGm(world, m, tab, o) {
  const { page } = m;
  for (let i = 0; i < 30 && !(await menuLines(page, groupOf('game-master'), o).catch(() => [])).includes('game-master'); i++) await page.waitForTimeout(700);
  if (!(await page.$(WIN + ':visible'))) await pressBar(page, 'game-master', o);
  await throughLock(world, m);
  if (tab) await page.click(WIN + ' [data-hs-act="tab"][data-tab="' + tab + '"]');
}
/* The open window's door: the code set up the first time, typed after that. */
export async function throughLock(world, m) {
  const { page } = m;
  await page.waitForSelector([' .gl-bar', ' .gl-code-page', ' .gl-first'].map((c) => WIN + c + ':visible').join(', '));
  if (await page.$(WIN + ' .gl-first:visible')) {
    await page.click(WIN + ' .gl-first [data-hs-act="gl-new"]');
    await page.waitForSelector(WIN + ' .gl-first .gl-qr', { state: 'visible' });
    await page.fill(WIN + ' .gl-first .gl-first-code', world.codeOf(m.id));
    await page.waitForSelector([' .gl-off', ' .gl-code-page'].map((c) => WIN + c + ':visible').join(', '));
    await toolsOn(world);
    if (await page.$(WIN + ' .gl-off:visible')) { await page.click(WIN + ' .gl-off [data-hs-act="gl-read"]'); await page.waitForSelector(WIN + ' .gl-code-page', { state: 'visible' }); }
  }
  if (await page.$(WIN + ' .gl-code-page:visible')) { await spentBack(world, m); await page.fill(WIN + ' .gl-open-code', world.codeOf(m.id)); }
  await page.waitForSelector(WIN + ' .gl-bar', { state: 'visible' });
}
export async function newCode(world, m) {
  await m.page.waitForSelector(WIN + ' .gl-fresh', { state: 'visible' });
  await spentBack(world, m);
  await m.page.fill(WIN + ' .gl-fresh-code', world.codeOf(m.id));
}
