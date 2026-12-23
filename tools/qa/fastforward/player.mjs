// ════════════════════════════════════════════════════════════════════════
// tools/qa/fastforward/player.mjs — ONE PLAYER'S BROWSER ON A FAST-FORWARD WORLD (tools/qa/fastforward/serve.mjs), FOR STEP SCRIPTS.
//
//   import { session } from './tools/qa/fastforward/player.mjs';
//   const s = await session({ port: 8801, account: 'ana', profile: '/tmp/ff/run1/ana-profile', viewport: { width: 1440, height: 900 } });
//   await s.ensureSignedIn();            // signs up on the first call (the real screens), signs in after; the profile keeps the session
//   await s.createHero('Ana', 'tank');   // first hero, from the real Create screen (ways: tank dual_axes club mage ranger healer)
//   await s.door('boost', { name: 'Ana', level: 40, way: 'tank' });   await s.page.reload();
//   await s.shot('/tmp/ff/run1/01-town.png');   console.log(await s.text());   await s.close();
// One Node process per step: the persistent profile carries the sign-in from step to step. s.errors holds console errors.
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { readdirSync, existsSync } from 'node:fs';
import { launchOptions } from '../../../tests/_chrome.mjs';

/* the pre-installed browser, whatever build this Playwright wants (tests/_chrome.mjs does the same for the guards) */
function shell() {
  if (process.env.HR_CHROME) return process.env.HR_CHROME;
  const dirs = existsSync('/opt/pw-browsers') ? readdirSync('/opt/pw-browsers').filter((d) => d.startsWith('chromium_headless_shell')).sort() : [];
  for (const d of dirs.reverse()) { const f = '/opt/pw-browsers/' + d + '/chrome-headless-shell-linux64/chrome-headless-shell'; if (existsSync(f)) return f; }
  return launchOptions({ headless: true }).executablePath;   // any other machine: Playwright's own, or the nearest build it has
}

export const PASSWORD = 'local-world-password';

export async function session({ port = 8801, account, profile, viewport = { width: 1440, height: 900 }, touch = false }) {
  const ctx = await chromium.launchPersistentContext(profile, { headless: true, executablePath: shell(), viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const base = 'http://127.0.0.1:' + port;
  const email = account.toLowerCase() + '@local-world.test';
  /* In the page: has the first screen this skin draws come? The new interface's (?ui=iron: src/app/iron/) takes the place of today's once its code is in, so it is
     waited for. `inside`: a signed-in screen only (the heroes, a hero being made, the game). */
  const ready = (inside) => {
    const q = (sel) => document.querySelector(sel), iron = document.documentElement.getAttribute('data-ui') === 'iron';
    if (q('.hs-launchers') || q(iron ? '.id-heroes [data-app], [data-id-enter]' : '.char-row, [data-app="create"]')) return true;
    return !inside && !!q(iron ? '[data-id-screen="sign-in"] form' : 'form[data-auth="sign-in"]');
  };
  const first = () => page.waitForFunction(ready, false);
  const at = async () => (await page.evaluate(ready, true)) ? 'in' : 'form';
  const fill = async (fields) => {
    const last = Object.keys(fields).pop();
    await page.waitForSelector('input[name=' + last + ']');
    for (const [k, v] of Object.entries(fields)) await page.fill('input[name=' + k + ']', v);
    await page.click('form[data-auth] button[type=submit], [data-id-screen] form button[type=submit]');
  };
  const s = {
    page, errors, ctx, base,
    async goto() { await page.goto(base + '/play.html', { waitUntil: 'load' }); await first(); },
    async ensureSignedIn() {
      if (await (await s.goto(), at()) !== 'form') return 'already';
      await fill({ email, password: PASSWORD });
      const r = await Promise.race([
        page.waitForFunction(ready, true).then(() => 'in'),
        page.waitForFunction(() => /incorrect|invalid|not found|wrong|(do not|don.t) match/i.test(document.querySelector('.auth-message')?.textContent || '')).then(() => 'new'),
      ]);
      if (r === 'in') return 'signed-in';
      await page.click('[data-auth-go="create"], [data-id-go="create"]');
      await fill({ email, password: PASSWORD, confirm: PASSWORD });
      await page.waitForFunction(() => /Check your email/.test(document.querySelector('.auth-message')?.textContent || '') || document.querySelector('[data-id-screen="sent"]'));
      await page.click('[data-auth-go="sign-in"], [data-id-go="sign-in"]');
      await fill({ email, password: PASSWORD });
      await page.waitForFunction(ready, true);
      return 'signed-up';
    },
    /** From the hero list into the game (nothing to do when it is already open). */
    async enter(slot = 0) {
      if (!(await page.$('.hs-launchers'))) {
        const row = await page.$('[data-id-hero="' + slot + '"]');
        if (row) await row.click();
        await page.click('[data-app="play"][data-slot="' + slot + '"]');
      }
      await page.waitForSelector('.hs-launchers');
    },
    async createHero(name, way = 'club', slot = 0) {
      const row = await page.$('[data-id-hero="' + slot + '"]');
      if (row) await row.click();
      const press = await page.$('[data-app="create"][data-slot="' + slot + '"]');
      if (press) await press.click();   // a new account's first hero opens straight on the new interface's creation screen
      await page.waitForSelector('.hero-name, [data-id-enter]');
      const iron = !!(await page.$('[data-id-enter]'));
      await page.fill(iron ? 'input[name=hero]' : '.hero-name', name);
      await page.click(iron ? '[data-id-set="' + way + '"]' : '.hero-way[data-hero-set="' + way + '"]');
      await page.click(iron ? '[data-id-enter]' : '.hero-confirm');
      await page.waitForSelector('.hs-launchers');
    },
    async door(verb, params = {}) {
      const u = 'http://127.0.0.1:' + (port + 1) + '/' + verb + '?' + new URLSearchParams(params);
      return (await fetch(u)).json();
    },
    async sql(qs, p = []) { return (await fetch('http://127.0.0.1:' + (port + 1) + '/sql', { method: 'POST', body: JSON.stringify({ q: qs, p }) })).json(); },
    text: () => page.evaluate(() => document.body.innerText),
    shot: (path) => page.screenshot({ path }),
    close: () => ctx.close(),
  };
  return s;
}
