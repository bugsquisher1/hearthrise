// ════════════════════════════════════════════════════════════════════════
// tests/_bar.mjs — A WINDOW'S WAY IN FROM THE TOP BAR, AS A PLAYER PRESSES IT (the bar's groups, 2026-11-16).
//
// A window's icon stands in the row, or sits in its group's menu (src/data/shell-windows.js `group`): a press on the
// group's icon opens the menu, a press on the window's line opens it. pressBar makes those presses for a test, read
// from the catalogue, so no test types which group a window lives in. It answers the presses it made (1 or 2) and
// throws like a Playwright click when a control is missing (a caller that only tries keeps its own `.catch`).
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { SHELL_WINDOWS, LAUNCHER_GROUPS } = await import(pathToFileURL(join(ROOT, 'src/data/shell-windows.js')).href);
const { DOOR } = await import(pathToFileURL(join(ROOT, 'src/shell/inside.js')).href);

/** The group a window's icon lives in, or null (its icon stands in the row). */
export const groupOf = (id) => { const r = SHELL_WINDOWS.find((w) => w.id === id); return r && r.group ? r.group : null; };

/** A window with a way in from the row (its icon or its group's line); a row kept off the bar (launcher: false) has none. */
export const hasIcon = (id) => { const r = SHELL_WINDOWS.find((w) => w.id === id); return !!r && r.launcher !== false; };

/** The selector of the row's icon a player presses first for window `id`: its own, or its group's. */
export const rowIcon = (id) => (groupOf(id) ? '.hs-launchers [data-hs-group="' + groupOf(id) + '"]' : '.hs-launchers > .hs-launch[data-hs-open="' + id + '"]');

/** The selector of a window's control in the bar: its icon, or its line in its group's open menu. */
export const barItem = (id) => (groupOf(id) ? '.hs-launch-menu [data-hs-open="' + id + '"]' : '.hs-launchers > .hs-launch[data-hs-open="' + id + '"]');

/**
 * Press window `id`'s way in from the top bar. `o.tap`: a touch tap (a phone); `o.timeout` per press (default 15 s: a machine beside other jobs took over 2.5 s, 52716164134).
 * A grouped window: its group's icon (unless the menu is open already), then its line.
 */
export async function pressBar(page, id, o = {}) {
  const opts = { timeout: o.timeout || 15000 };
  const press = (q) => (o.tap ? page.tap(q, opts) : page.click(q, opts));
  /* on a computer a window kept inside another (src/shell/inside.js) opens from its door there */
  const host = DOOR[id] ? SHELL_WINDOWS.find((r) => r.id === id).inside : null;
  if (host && await page.evaluate(() => { const e = document.documentElement; return e.getAttribute('data-ui') === 'iron' && !e.hasAttribute('data-phone'); })) {
    if (!(await page.$(DOOR[id]))) await page.keyboard.press(SHELL_WINDOWS.find((r) => r.id === host).key);   // the host by its key: Hunts stands apart from the row
    /* Work left on its Supplies or Workstations opens there again: back to its jobs, where the door stands */
    const back = ['wkit-close', 'wtiers-close'].map((x) => '[data-hs-win="' + host + '"] [data-hs-act="' + x + '"]').join();
    await page.waitForFunction(([d, b]) => [...document.querySelectorAll(d + ',' + b)].some((e) => e.offsetWidth), [DOOR[id], back], opts);
    await page.evaluate((b) => { for (const e of document.querySelectorAll(b)) if (e.offsetWidth) e.click(); }, back);   // one may lie under the other
    await page.waitForSelector(DOOR[id], opts);
    if (await page.$('[data-hs-win="chat"]')) await page.evaluate((q) => { const d = document.querySelector(q), b = d.getBoundingClientRect(), c = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), x = c && c.closest('[data-hs-win="chat"]'); if (x) x.querySelector('.hs-win-close, [data-hs-close], .is-close').click(); }, DOOR[id]);   // a Chat left open over it is closed first, as a player would
    await press(DOOR[id]);
    return 3;
  }
  const g = groupOf(id);
  if (!g) { await press(barItem(id)); return 1; }
  if (!(await page.$(barItem(id)))) await press('.hs-launchers [data-hs-group="' + g + '"]');
  await press(barItem(id));
  return 2;
}

/**
 * Press an account press of the game screen (src/data/shell-windows.js MENU_ACCOUNT: 'characters' Character list, 'sign-out' Sign out), as a
 * player does: the group that holds it opens first unless its menu is open already. `o.tap`, `o.timeout` as pressBar. Answers the presses made.
 */
export async function pressAccount(page, app, o = {}) {
  const opts = { timeout: o.timeout || 15000 };
  const press = (q) => (o.tap ? page.tap(q, opts) : page.click(q, opts));
  const g = (LAUNCHER_GROUPS.find((x) => (x.account || []).some((p) => p.app === app)) || {}).id;
  if (!g) throw new Error('_bar.mjs: no group holds the account press ' + app);
  const item = '.hs-launch-menu [data-app="' + app + '"]';
  if (!(await page.$(item))) await press('.hs-launchers [data-hs-group="' + g + '"]');
  await press(item);
  return 2;
}

/** The row's buttons in the browser's order: a window's id, or 'group:<id>' for a group's icon. */
export const barReach = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.hs-launchers > .hs-launch, .hs-launchers > .hs-launch-group > .hs-launch'))
  .map((b) => b.getAttribute('data-hs-open') || 'group:' + b.getAttribute('data-hs-group')));

/**
 * The windows group `g`'s menu lists, as the page draws them (a Game Master's tools, a section's window: only where the page offers
 * them). A shut menu is opened for the read and shut again by a second press on its icon; [] when the row has no such icon.
 */
export async function menuLines(page, g, o = {}) {
  const icon = '.hs-launchers [data-hs-group="' + g + '"]';
  if (!(await page.$(icon))) return [];
  const read = () => page.evaluate((x) => { const m = document.querySelector('[data-hs-group-box="' + x + '"] .hs-launch-menu');
    return m ? Array.from(m.querySelectorAll('[data-hs-open]')).map((b) => b.getAttribute('data-hs-open')) : null; }, g);
  const was = await read();
  if (was) return was;
  const press = () => (o.tap ? page.tap(icon, { timeout: o.timeout || 15000 }) : page.click(icon, { timeout: o.timeout || 15000 }));
  await press();
  const ids = (await read()) || [];
  await press();
  /* a third press inside the browser's double-click time is a double-click, which the bar ignores (launcher-menu.js actMenu): the next press comes after it */
  await page.waitForTimeout(600);
  return ids;
}

/** Whether those windows hold `id` or a page it is one window with (Havora, while the server sends no Great Hearth). */
export const reaches = (ids, id) => [id, ...(SHELL_WINDOWS.find((w) => w.id === id).pageOf || [])].some((x) => ids.includes(x));

/** Every window the top bar reaches, in the row's order: each icon's window, and each group's lines (menuLines). */
export async function barWindows(page, o = {}) {
  const out = [];
  for (const x of await barReach(page)) out.push(...(x.startsWith('group:') ? await menuLines(page, x.slice(6), o) : [x]));
  return out;
}
