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

/* the pre-installed browser, whatever build this Playwright wants (tests/_chrome.mjs does the same for the guards) */
function shell() {
  if (process.env.HR_CHROME) return process.env.HR_CHROME;
  const dirs = existsSync('/opt/pw-browsers') ? readdirSync('/opt/pw-browsers').filter((d) => d.startsWith('chromium_headless_shell')).sort() : [];
  for (const d of dirs.reverse()) { const f = '/opt/pw-browsers/' + d + '/chrome-headless-shell-linux64/chrome-headless-shell'; if (existsSync(f)) return f; }
  return undefined;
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
  const s = {
    page, errors, ctx, base,
    async goto() { await page.goto(base + '/play.html', { waitUntil: 'load' }); await page.waitForSelector('form[data-auth="sign-in"], .char-row, .hs-launchers, [data-app="create"]'); },
    async ensureSignedIn() {
      await s.goto();
      if (!(await page.$('form[data-auth="sign-in"]'))) return 'already';
      await page.fill('input[name=email]', email);
      await page.fill('input[name=password]', PASSWORD);
      await page.click('.auth-submit');
      const r = await Promise.race([
        page.waitForSelector('.char-row, .hs-launchers, [data-app="create"]').then(() => 'in'),
        page.waitForFunction(() => /invalid|not found|wrong|(do not|don.t) match/i.test(document.querySelector('.auth-message')?.textContent || '')).then(() => 'new'),
      ]);
      if (r === 'in') return 'signed-in';
      await page.click('[data-auth-go="create"]');
      await page.fill('input[name=email]', email);
      await page.fill('input[name=password]', PASSWORD);
      await page.fill('input[name=confirm]', PASSWORD);
      await page.click('.auth-submit');
      await page.waitForFunction(() => /Check your email/.test(document.querySelector('.auth-message')?.textContent || ''));
      await page.click('[data-auth-go="sign-in"]');
      await page.fill('input[name=email]', email);
      await page.fill('input[name=password]', PASSWORD);
      await page.click('.auth-submit');
      await page.waitForSelector('.char-row, .hs-launchers, [data-app="create"]');
      return 'signed-up';
    },
    async createHero(name, way = 'club', slot = 0) {
      await page.click('[data-app="create"][data-slot="' + slot + '"]');
      await page.fill('.hero-name', name);
      await page.click('.hero-way[data-hero-set="' + way + '"]');
      await page.click('.hero-confirm');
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
