// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/browser.mjs — THE CHAOS TEST'S BROWSER COHORT: accounts that play through the real page by pressing at random.
//
// Each page is a fresh account on the world (world.play): it makes its hero through the real Create screen, then each round presses a
// few random things on screen: a visible button, link or tab (sometimes twice fast), Escape, a reload, a resize between desktop and a
// landscape phone. A page error, a console error or a failed request (5xx) is a finding, deduped by its text. A screen with nothing
// to press and no way out is a dead end. The page's own refusals are the game's; only errors count.
// ════════════════════════════════════════════════════════════════════════

const PRESSABLE = 'button:not([disabled]), [role="button"], a[href], [data-hs-open], [data-hs-act], [data-tab], .hw-hunt, .char-row, summary, input[type="checkbox"], select';
const DESKTOP = { width: 1280, height: 720 }, PHONE = { width: 844, height: 390 };

export async function startBrowsers({ world, n, rng, journal, clockLabel, seed, log }) {
  const pages = [];
  const err = (text) => {
    const key = String(text).replace(/\d+/g, 'N').replace(/https?:\/\/[^\s)]+/g, '<url>').slice(0, 220);
    const had = journal.browser.errors.get(key);
    if (had) had.count++; else journal.browser.errors.set(key, { text: String(text).slice(0, 600), count: 1, at: clockLabel() });
  };
  for (let i = 0; i < n; i++) {
    if (process.env.CHAOS_DEBUG) console.log('[browser] opening', i);
    try {
      const p = await world.play({ account: 'cb' + seed + 'x' + i, viewport: i % 3 === 2 ? PHONE : DESKTOP, touch: false });
      p.page.setDefaultTimeout(10000);
      /* a native dialog blocks the page for every later press: note it (a game screen should not need one) and dismiss it */
      p.page.on('dialog', (d) => { err('native ' + d.type() + ' dialog: ' + d.message().slice(0, 120)); d.dismiss().catch(() => {}); });
      p.page.on('crash', () => err('page crashed (renderer gone)'));
      p.page.on('response', (r) => { if (r.status() >= 500) err('HTTP ' + r.status() + ' ' + new URL(r.url()).pathname); });
      const name = 'Brw' + 'abcdefghij'[i % 10] + Math.floor(rng() * 1e6).toString(36).replace(/\d/g, (d) => 'klmnopqrst'[d]);
      try { await p.createHero(name, 0, ['club', 'healer', 'ranger'][i % 3], { hunt: true }); }
      catch (e) { err('create hero failed: ' + String(e.message).split('\n')[0]); }
      pages.push({ p, seen: 0 });
      journal.browser.pages++;
    } catch (e) { err('page open failed: ' + String(e.message).split('\n')[0]); }
  }
  log('browsers open:', pages.length);

  async function press(b) {
    const page = b.p.page;
    const roll = rng();
    journal.browser.actions++;
    if (roll < 0.04) { await b.p.reload(); return; }
    if (roll < 0.08) { await page.keyboard.press('Escape'); return; }
    if (roll < 0.1) { await page.setViewportSize(page.viewportSize().width > 900 ? PHONE : DESKTOP); return; }
    const handles = await page.$$(PRESSABLE);
    const visible = [];
    for (const h of handles) {
      const box = await h.boundingBox().catch(() => null);
      if (box && box.width > 2 && box.height > 2 && box.y >= 0 && box.x >= 0) visible.push(h);
    }
    if (!visible.length) {
      journal.browser.deadEnds++;
      err('dead end: nothing pressable on screen (' + (await page.evaluate(() => document.body.innerText.slice(0, 160)).catch(() => '?')).replace(/\s+/g, ' ') + ')');
      await page.keyboard.press('Escape');
      return;
    }
    /* skip what leaves the game or deletes it (the account's own Delete is a real choice, not chaos) */
    const pickable = [];
    for (const h of visible) {
      const t = (await h.evaluate((el) => (el.innerText || el.getAttribute('aria-label') || el.getAttribute('href') || '').slice(0, 60)).catch(() => '')) || '';
      if (/delete|sign out|log out|discord|steam|privacy|terms|http/i.test(t)) continue;
      pickable.push(h);
    }
    const h = pickable[Math.floor(rng() * pickable.length)];
    if (!h) return;
    const tag = await h.evaluate((el) => el.tagName).catch(() => '');
    if (tag === 'SELECT') { await h.selectOption({ index: 0 }).catch(() => {}); return; }
    if (rng() < 0.15) await h.dblclick({ timeout: 2000 }).catch(() => {});
    else await h.click({ timeout: 2000 }).catch(() => {});
    /* an input that came up: type something odd into it */
    const input = await page.$('input[type="text"]:not([disabled]), input:not([type]):not([disabled]), textarea').catch(() => null);
    if (input && rng() < 0.3) await input.fill(['', 'x'.repeat(80), '<b>hi</b>', '💥', "a'b"][Math.floor(rng() * 5)], { timeout: 1500 }).catch(() => {});
  }

  return {
    async round() {
      for (const b of pages) {
        if (b.p.page.isClosed()) {
          if (!b.reported) { err('page closed under the bot (crash or the game closed its own tab)'); b.reported = true; }
          continue;
        }
        for (let k = 0; k < 6; k++) {
          const tp = performance.now();
          try { await Promise.race([press(b), new Promise((_, no) => setTimeout(() => no(new Error('press took over 20 s')), 20000))]); } catch (e) { err('press failed: ' + String(e.message).split('\n')[0]); }
          if (process.env.CHAOS_DEBUG) console.log('[browser] press', ((performance.now() - tp) / 1000).toFixed(1) + 's', b.p.page.url());
          await b.p.page.waitForTimeout(150).catch(() => {});
        }
        for (; b.seen < b.p.errors.length; b.seen++) err(b.p.errors[b.seen]);
      }
    },
    async close() { for (const b of pages) await Promise.race([b.p.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]); },
  };
}
