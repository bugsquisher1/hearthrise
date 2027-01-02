#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/heroes-iron.mjs — THE HEROES WINDOW UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Heroes prototype, 2026-12-22):
// src/shell/windows/characters-iron.js, its presses in characters.js, its sheet src/styles/heroes.css.
//
//   node tests/heroes-iron.mjs                 every rule, in the real page on a stub server
//   node tests/heroes-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                            the window at each size, for the visual gate
//
//   HI-1  one row a hero (name, Level, what it is doing), and every row stands whole in view at 1366×768 and 1920×1080, in town and in a
//         hunt, with nothing to scroll; in a hunt the action bar stays uncovered
//   HI-2  a press on a row opens that hero's page and changes nothing else: no ask is sent and the game keeps the hero on screen; View Hero shows it
//         and keeps its words on every row, lit for the hero on screen
//   HI-3  Rename is the quill in Character: there is no tab for it here, but for a name a Game Master took back, whose tab opens on that hero and asks once
//   HI-4  nothing is said twice (Tyler, 2026-12-31: "remove redundancy"): the page says no fact its row says, no counts stand under the rows, and which alerts
//         show is one setting for the account, in Settings, never a list a hero
//   HI-5  the switch off: the live window as it was, and the new stylesheet never asked for
//   HI-6  a row's bars are as tall as the numbers on them, so no bar strikes through its figures (walkthrough 2026-12-22, 14-heroes-bars)
//   HI-8  a hero with Talent Points to spend says so on its row, no other does, and a press opens that hero's Talents; its four icons open that hero's windows
//   HI-7  on a short screen in a hunt no row is cut short: a hero who is not playing keeps its whole name and Level ("Tyl…", 2026-12-23), and a
//         hunting hero's time is said whole or not at all ("Session 2h …")
//   HI-9  a hero at the Training Yard says Training, never Hunting
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | Heroes under the new interface - rows whole in view, one page a hero, nothing said twice
// ci-run: node tests/heroes-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/heroes-iron.mjs --mutate
// mutant-anchors: src/shell/windows/characters-iron.js src/shell/windows/characters.js src/styles/heroes.css
// ════════════════════════════════════════════════════════════════════════
import { talentsAt } from './_talents.mjs';
import { wait, openWin, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';

const W = '[data-hs-win="characters"] ';
const PRICE = 40;
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const inTown = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); e.gold = 5000; };
const account = (town) => (e) => {
  if (town) inTown(e);
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.rename = { price: PRICE, level: 12, available: town, why: town ? null : 'hunt_open' };
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));

/* the page as a player sees it: the rows, how many stand whole in the list's view, what the page beside them says */
const LOOK = (w) => {
  const root = document.querySelector(w + '.hz'), list = root && root.querySelector('.hz-scroll');
  if (!list) return null;
  if (getComputedStyle(root).visibility !== 'visible' || !document.querySelector('link[href*="heroes.css"]')) return null;
  const v = list.getBoundingClientRect(), bar = document.querySelector('.hb-bar'), win = root.closest('.hs-win').getBoundingClientRect();
  const li = Array.from(root.querySelectorAll('.hz-list > .hz-row'));
  const q = (s) => { const e = root.querySelector(s); return e ? e.textContent.trim() : null; };
  return { rows: li.map((r) => ({ name: r.querySelector('.hz-name').textContent, level: r.querySelector('.hz-lv').textContent, doing: r.querySelector('.hz-doing').textContent, on: r.classList.contains('is-sel'), view: r.querySelector('.hw-char-show').textContent.trim(), lit: r.querySelector('.hw-char-show').getAttribute('aria-pressed') === 'true' })),
    whole: li.filter((r) => { const b = r.getBoundingClientRect(); return b.height > 40 && b.top >= v.top - 1 && b.bottom <= v.bottom + 1; }).length,
    scrolls: list.scrollHeight > list.clientHeight + 1, win: Math.round(win.bottom), bar: bar && Math.round(bar.getBoundingClientRect().top), overBar: !!bar && win.bottom > bar.getBoundingClientRect().top + 1,
    tab: Array.from(root.querySelectorAll('[data-hs-act="hero-tab"]')).filter((b) => b.getAttribute('aria-selected') === 'true').map((b) => b.getAttribute('data-tab')).join(),
    panes: Array.from(root.querySelectorAll('.hz-pane')).filter((p) => p.getClientRects().length).map((p) => p.getAttribute('data-pane')).join(),
    price: q('[data-row="price"] > :last-child') };
};
/* the server lets four play at once, so the page opens the account's four itself */
const openFour = async (page) => await openWin(page, 'o', 'characters') && wait(page, (w) => document.querySelectorAll(w + '.hz-list > .hz-row').length === 4, W, 6000);
const shown = () => { const b = document.querySelector('.char-tab.is-shown'); return b && b.getAttribute('data-slot'); };

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('HI-1', 'HI-6')) {
      for (const viewport of [{ width: 1366, height: 641 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) for (const town of [true, false]) {
        const at = ' at ' + viewport.width + 'x' + viewport.height + (town ? ' in town' : ' in a hunt');
        const { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: account(town) });
        if (!up || !(await openFour(page))) fails.push('HI-1 four heroes did not open' + at);
        else {
          await page.waitForTimeout(500);
          /* read once the window has stopped moving: it takes its place clear of the bar as the bar is laid out, later than 500 ms on a loaded runner */
          let r = await page.evaluate(LOOK, W);
          for (let i = 0; i < 12 && r && r.overBar && !town; i++) { await page.waitForTimeout(250); r = await page.evaluate(LOOK, W); }
          if (process.env.HI_SAY) console.log(at, JSON.stringify(r));
          await shot(page, 'heroes-iron-' + viewport.width + 'x' + viewport.height + (town ? '-town' : '-hunt'));
          /* HI-6: each bar against the line its figures stand on */
          const thin = await page.evaluate((w) => Array.from(document.querySelectorAll(w + '.hz-bars .ik-bar')).map((b) => {
            const t = b.querySelector('span'), g = document.createRange();
            g.selectNodeContents(t);
            const line = g.getBoundingClientRect().height, bar = b.getBoundingClientRect().height;
            return bar + 0.5 < line ? t.textContent + ' ' + bar + '<' + line : null;
          }).filter(Boolean), W);
          if (thin.length) fails.push('HI-6 a bar is thinner than its numbers' + at + ': ' + thin.slice(0, 3).join(', '));
          if (!r || r.rows.length !== 4) fails.push('HI-1 not one row a hero' + at + ' ' + JSON.stringify(r));
          else {
            if (r.rows.some((x) => !x.name || !/^\d+$/.test(x.level) || !x.doing)) fails.push('HI-1 a row does not say its name, Level and activity' + at + ' ' + JSON.stringify(r.rows));
            if (r.whole !== 4 || r.scrolls) fails.push('HI-1 only ' + r.whole + ' of 4 heroes stand whole in view' + at);
            if (r.overBar && !town) fails.push('HI-1 the window lies over the action bar' + at);
            const said = await page.evaluate((w) => ({ tabs: [...document.querySelectorAll(w + '[data-hs-act="hero-tab"]')].filter((b) => b.getClientRects().length).map((b) => b.dataset.tab).join(), sheets: [...document.querySelectorAll(w + '[data-hs-act="hero-sheet"], ' + w + '.hz-row:first-child .hz-doors > [data-win="character"]')].filter((b) => b.getClientRects().length).length }), W);
            if (/rename/.test(said.tabs) || said.sheets !== 1) fails.push('HI-4 the page has a Rename tab or two presses for the Character' + at + ' ' + JSON.stringify(said));
          }
        }
        if (errors.length) fails.push('HI-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
      /* the longest rows: in Polish with Talent Points to spend each row takes a second line, and the fourth hero was out of view with nothing saying so (the outside checker, 2027-01-02) */
      for (const [width, height] of [[1366, 641], [1366, 768], [1600, 899], [1920, 1080]]) {
        const at = ' in Polish at ' + width + 'x' + height, pts = (e) => { e.talents = talentsAt(30, 'sword'); };
        const { ctx, page, up } = await open({ viewport: { width, height }, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript(() => localStorage.setItem('hr.lang', 'pl-PL@1')); }, mutateEnv: (e) => { account(true)(e); pts(e); }, each: pts });
        if (!up || !(await openFour(page))) fails.push('HI-1 four heroes did not open' + at);
        else {
          await page.waitForTimeout(500); await shot(page, 'heroes-pl-' + width + 'x' + height);
          const r = await page.evaluate(LOOK, W), two = await page.$$eval(W + '.hz-list .hz-facts', (l) => l.filter((e) => e.offsetHeight > 30).length);
          const over = await page.$$eval(W + '.hz-list > .hz-row', (l) => l.slice(1).filter((e, i) => e.getBoundingClientRect().top < l[i].getBoundingClientRect().bottom + 2).length);
          if (process.env.HI_SAY) console.log(at, two, over, r.whole, r.scrolls, await page.$$eval(W + '.hz-list > .hz-row', (l) => l.map((e) => e.offsetHeight).join()));
          if (two !== 4) fails.push('HI-1 CONTROL: ' + two + ' rows take a second line' + at);
          if (r.whole !== 4 || r.scrolls || over) fails.push('HI-1 only ' + r.whole + ' of 4 heroes stand whole in view' + at + (over ? ', and rows lie on each other' : ''));
        }
        await ctx.close();
      }
    }
    if (runs('HI-7')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => { e.hunt_analyzer = Object.assign({}, e.hunt_analyzer, { hunt_ms: 38_520_000 }); } });   // 10h 42m, as long as a day's hunt says it
      if (!up || !(await openWin(page, 'o', 'characters')) || !(await wait(page, (w) => { const r = document.querySelector(w + '.hz.is-hunting .hz-row.is-shut'); return !!r && getComputedStyle(r).display === 'grid'; }, W, 6000))) fails.push('HI-7 CONTROL: no hero who is not playing beside a hunt');
      else {
        const cut = await page.$$eval(W + '.hz-row.is-shut :is(.hz-name, .hz-doing)', (l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent + ' in ' + e.clientWidth + ' px'));
        if (cut.length) fails.push('HI-7 a hero not playing is cut short in a hunt: ' + cut.join(', '));
        const half = await page.$$eval(W + '.hz-row:not(.is-shut)', (l) => l.map((r) => {
          const w = r.querySelector('.hz-who').getBoundingClientRect(), c = r.querySelector('.hz-clock'), b = c.getBoundingClientRect(), d = r.querySelector('.hz-doing');
          const seen = b.width > 0 && b.top < w.bottom - 1, whole = b.right <= w.right + 1 && b.bottom <= w.bottom + 1 && c.parentElement.scrollWidth <= c.parentElement.clientWidth + 1;
          return !c.textContent ? 'no time' : seen && !whole || d.scrollWidth > d.clientWidth + 1 ? d.textContent + ' | ' + c.textContent + ' in ' + Math.round(w.width) + ' px' : '';
        }));
        if (!half.length || half.some(Boolean)) fails.push('HI-7 a hunting hero\'s line is cut short: ' + JSON.stringify(half));
      }
      await ctx.close();
    }
    if (runs('HI-3')) {
      /* the second hero's name was taken back: its tab is there and open, the others have none */
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account(true), each: (e, slot) => { if (slot === 1) e.rename = { moderated: true, price: 0, level: 12, per_day: 1, today: 0, available: true, why: null }; } });
      if (!up || !(await openFour(page))) fails.push('HI-3 CONTROL: four heroes did not open');
      else {
        await page.waitForTimeout(400);
        const r = await page.evaluate(LOOK, W);
        if (r.tab !== 'rename' || r.panes !== 'rename' || !r.rows[1].on || r.price !== 'Free') fails.push('HI-3 a name taken back opened ' + JSON.stringify([r.tab, r.panes, r.price, r.rows.map((x) => x.on)]));
        await page.fill(W + '.hw-rename-in', 'Wrenna').catch(() => {});
        await page.click(W + '[data-hs-act="rename-ask"]', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(400);
        const b = s.calls.filter((c) => /name/.test(c.name) && c.body && c.body.p_name === 'Wrenna');
        if (b.length !== 1 || b[0].body.p_slot !== 1) fails.push('HI-3 the new name asked ' + JSON.stringify(b.map((c) => [c.name, c.body])));
        await page.locator(W + '.hz-list > .hz-row').nth(2).click({ position: { x: 160, y: 20 } });
        await page.waitForTimeout(250);
        const o = await page.evaluate(LOOK, W);
        if (o.panes !== 'hero') fails.push('HI-3 a hero with its own name opened ' + JSON.stringify([o.tab, o.panes]));
      }
      if (errors.length) fails.push('HI-3 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('HI-2', 'HI-4')) {
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account(true) });
      if (!up || !(await openFour(page))) fails.push('HI-2 CONTROL: four heroes did not open');
      else {
        const row = (n) => page.locator(W + '.hz-list > .hz-row').nth(n);
        if (runs('HI-2')) {
          const before = await page.evaluate(shown), asks = s.calls.length;
          await row(2).click({ position: { x: 160, y: 20 } });
          await page.waitForTimeout(250);
          const r = await page.evaluate(LOOK, W), now = await page.evaluate(shown), moved = s.calls.slice(asks).filter((c) => !/^hr_(load|boot|account|put_client|town_here|chat_recent$)|_(poll|view|quotes?)$|^hr-accrue$/.test(c.name)).map((c) => c.name);
          if (!r) { fails.push('HI-2 a press on a row closed the window'); await ctx.close(); return; }
          if (r.rows.map((x) => +x.on).join('') !== '0010' || r.tab !== 'hero' || r.panes !== 'hero') fails.push('HI-2 a press on the third row opened ' + JSON.stringify([r.rows.map((x) => x.on), r.tab, r.panes]));
          if (r.rows.some((x) => x.view !== 'View Hero') || r.rows.map((x) => +x.lit).join('') !== '1000') fails.push('HI-2 View Hero is not one button, lit for the hero on screen: ' + JSON.stringify(r.rows.map((x) => [x.view, x.lit])));
          if (now !== before || moved.length) fails.push('HI-2 picking a row changed the game: hero ' + before + ' to ' + now + ', asks ' + JSON.stringify(moved));
          await row(2).locator('.hw-char-show').click();
          if (!(await wait(page, () => { const b = document.querySelector('.char-tab.is-shown'); return !!b && b.getAttribute('data-slot') === '2'; }, null, 4000))) fails.push('HI-2 View does not put the hero on screen');
          await wait(page, () => !!document.querySelector('#panel-world[data-slot="2"] .hs-launchers'), null, 4000);   // the view changed hands: its windows start shut
          await page.waitForTimeout(500);
        }
        if (runs('HI-4')) {
          await openFour(page);
          for (const n of [0, 3]) {
            await row(n).click({ position: { x: 160, y: 20 } });
            await page.waitForTimeout(250);
            const r = await page.evaluate(([w, i]) => {
              const seen = (e) => !!e && e.getClientRects().length > 0, li = document.querySelectorAll(w + '.hz-list > .hz-row')[i], side = document.querySelector(w + '.hz-side');
              const row = [...li.querySelectorAll('.hz-role, .hz-doing, .hz-facts > *, .hz-bars span')].filter(seen).map((e) => e.textContent.trim()).filter(Boolean);
              const page = [...side.querySelectorAll('.ik-row > :last-child, .hz-head-sub')].filter(seen).map((e) => e.textContent.trim());
              return { again: page.filter((x) => row.includes(x)), counts: !!document.querySelector(w + '.hz-foot'), kinds: document.querySelectorAll(w + '[data-hs-act="alert-kind"]').length, rows: page.length };
            }, [W, n]);
            if (r.again.length || r.counts || r.kinds || !r.rows) fails.push('HI-4 the window says a thing twice: ' + JSON.stringify(r));
          }
        }
      }
      if (errors.length) fails.push('HI-2 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('HI-8')) {
      const { ctx, page, errors, up } = await open({ viewport: { width: 1920, height: 1080 }, before: iron, mutateEnv: account(true), each: (e, slot) => { e.talents = talentsAt(slot === 2 ? 30 : 1, 'sword'); } });
      const at = (slot, win) => wait(page, ([n, w]) => { const b = document.querySelector('.char-tab.is-shown'); return !!b && b.getAttribute('data-slot') === n && !!document.querySelector('[data-hs-win="' + w + '"]:not(.is-leaving)'); }, [slot, win], 6000);
      if (!up || !(await openFour(page))) fails.push('HI-8 CONTROL: four heroes did not open');
      else {
        await page.waitForTimeout(400);
        const says = await page.$$eval(W + '.hz-points', (l) => l.map((e) => (e.getClientRects().length ? e.textContent : '')));
        if (says.map((x) => (/^\d+ Talent Points$/.test(x) ? 1 : x)).join() !== ',,1,') fails.push('HI-8 the rows say ' + JSON.stringify(says));
        const off = await page.$$eval(W + '.hz-doors > button', (l) => l.map((b) => { const r = b.getBoundingClientRect(), s = b.querySelector('svg').getBoundingClientRect(); return Math.abs(s.left + s.right - r.left - r.right) > 2 || !b.title ? b.title + ' ' + (s.left - r.left) + ' ' + (r.right - s.right) : ''; }).filter(Boolean));
        if (off.length) fails.push('HI-8 a window\'s icon is off its button, or names no window: ' + off.join(', '));
        await page.click(W + '.hz-list > .hz-row:nth-child(3) .hz-points', { timeout: 3000 }).catch(() => {});
        if (!(await at('2', 'talents'))) fails.push('HI-8 the Talent Points of the third hero do not open its Talents');
        await openFour(page);
        await page.click(W + '.hz-list > .hz-row:nth-child(2) [data-win="inventory"]', { timeout: 3000 }).catch(() => {});
        if (!(await at('1', 'inventory'))) fails.push('HI-8 the second hero\'s Inventory icon does not open its Inventory');
      }
      if (errors.length) fails.push('HI-8 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      /* a hunt on a short screen closes the rows up: the points still stand whole in the row, over nothing else */
      const h = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account(false), each: (e, slot) => { e.talents = talentsAt(slot === 2 ? 30 : 1, 'sword'); } });
      if (!h.up || !(await openFour(h.page)) || !(await h.page.$(W + '.hz.is-hunting'))) fails.push('HI-8 CONTROL: four heroes did not open in a hunt');
      else {
        await h.page.waitForTimeout(400);
        const seen = await h.page.$eval(W + '.hz-list > .hz-row:nth-child(3)', (li) => { const at = (q) => li.querySelector(q).getBoundingClientRect(), p = at('.hz-points'), w = at('.hz-who'), n = at('.hz-name'), d = at('.hz-doing'); return (p.width > 0 && p.bottom <= w.bottom && p.right <= w.right + 1 && p.left >= n.right && p.bottom <= d.top + 3) || [p, w, n, d].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join()).join(' | '); });
        if (seen !== true) fails.push('HI-8 in a hunt at 1366 the Talent Points are cut from the row: ' + seen);
      }
      await h.ctx.close();
    }
    if (runs('HI-9')) {
      /* a hunt, a training session and two heroes at rest: each by its own word (Tyler 2026-12-24) */
      const { ctx, page, errors, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account(false), each: (e, slot) => {
        if (slot > 1) { inTown(e); return; }
        if (slot === 1) e.hunt = Object.assign({}, e.hunt, { hunt_id: 'training_yard_melee' });
      } });
      if (!up || !(await openFour(page))) fails.push('HI-9 CONTROL: four heroes did not open');
      else {
        await page.waitForTimeout(400);
        const r = await page.$$eval(W + '.hz-list .hz-doing', (l) => l.map((e) => e.textContent));
        await shot(page, 'heroes-iron-training');
        if (!/^Hunting /.test(r[0]) || !/^Training Melee/.test(r[1]) || r.slice(2).some((x) => /Hunting|Training/.test(x))) fails.push('HI-9 the rows say ' + JSON.stringify(r));
      }
      if (errors.length) fails.push('HI-9 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('HI-5')) {
      const { ctx, page, up } = await open({ tablet: true, viewport: { width: 1366, height: 768 }, mutateEnv: account(true) });
      if (!up || !(await openWin(page, 'o', 'characters'))) fails.push('HI-5 the live window did not open');
      else {
        await wait(page, (w) => document.querySelectorAll(w + '.hw-char').length === 4, W, 4000);
        const r = await page.evaluate((w) => ({ rows: document.querySelectorAll(w + '.hw-chars > .hw-char').length, hz: document.querySelectorAll('.hz, .hz-row').length, sheet: !!document.querySelector('link[href*="heroes.css"]') }), W);
        if (r.rows !== 4 || r.hz || r.sheet) fails.push('HI-5 with the switch off the window is not the live one: ' + JSON.stringify(r));
      }
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['HI-3 every hero has a Rename tab again', 'src/shell/windows/characters-iron.js', "(k === 'rename' ? !!q && !!q.moderated : alerts > 0)", "(k === 'rename' ? !!q : alerts > 0)"],
  ['HI-4 the page says the activity again', 'src/shell/windows/characters-iron.js', "  setRow(root, 'depth', at.depth);", "  setRow(root, 'depth', doingWords(sum));"],
  ['HI-8 every hero\'s press opens the hero on screen', 'src/shell/windows/characters.js', "const slot = action === 'hero-open' ? Number(el.getAttribute('data-slot')) : sc.pick,", "const slot = action === 'hero-open' ? ctx.character.slot : sc.pick,"],
  ['HI-8 a hunt on a short screen folds the points away', 'src/styles/heroes.css', '{ position: absolute; right: 0; top: calc(2 * var(--m-ap)); }', '{ flex: none; }'],
  ['HI-8 no row says its Talent Points', 'src/shell/windows/characters-iron.js', "  prop(spend, 'hidden', !points);", "  prop(spend, 'hidden', true);"],
  ['HI-8 an icon hangs over its button\'s edge', 'src/styles/heroes.css', 'grid-template-columns: minmax(0, 1fr); place-items: center;', 'place-items: center;'],
  ['HI-1 a small laptop keeps the tall rows', 'src/styles/heroes.css', '.hz:not(.is-hunting) .hz-row { padding-block: 0; }', '.hz:not(.is-hunting) .hz-row { padding-block: calc(4 * var(--m-ap)); }'],
  ['HI-7 the time is squeezed beside the activity', 'src/styles/heroes.css', '.hz.is-hunting .hz-row:not(.is-shut) { grid-template-columns: 48px minmax(0, 1fr) 140px auto; }', '.hz.is-hunting .hz-row:not(.is-shut) { grid-template-columns: 48px minmax(0, 1fr) 320px auto; }'],
  ['HI-7 a hero not playing takes the playing row\'s columns', 'src/styles/heroes.css', '.hz.is-hunting .hz-row:not(.is-shut) { grid-template-columns: 48px minmax(0, 1fr) 140px auto; }', '.hz.is-hunting .hz-row { grid-template-columns: 48px minmax(0, 1fr) 160px auto; }'],
  ['HI-1 the rows keep their full height in a hunt', 'src/shell/windows/characters-iron.js', "cls(root, 'is-hunting', !!hunt && !hunt.ended);", "cls(root, 'is-hunting', false);"],
  ['HI-1 a short screen keeps the tall rows', 'src/styles/heroes.css', 'gap: 0 calc(6 * var(--m-ap)); height: 44px; overflow: hidden; }', 'gap: 0 calc(6 * var(--m-ap)); height: 120px; overflow: hidden; }'],
  ['HI-2 a press on a row shows the hero in the game', 'src/shell/windows/characters.js', "if (action === 'hero-pick') sc.pick = Number(el.getAttribute('data-slot'));", "if (action === 'hero-pick') { sc.pick = Number(el.getAttribute('data-slot')); ctx.goTo(sc.pick, null); }"],
  ['HI-2 the hero on screen is not marked', 'src/shell/windows/characters-iron.js', "attr(show, 'aria-pressed', viewed ? 'true' : 'false');", "attr(show, 'aria-pressed', 'false');"],
  ['HI-5 the new window is drawn for everyone', 'src/shell/windows/characters.js', 'if (uiIron(ctx.doc)) return heroesIronHtml(', 'if (true) return heroesIronHtml('],
  ['HI-6 the row draws the mid bars again', 'src/shell/windows/characters-iron.js', "IK.bar('hp', 0, '-') + IK.bar('mp', 0, '-') + IK.bar('xp', 0, '-')", "IK.bar('hp', 0, '-', 'mid') + IK.bar('mp', 0, '-', 'mid') + IK.bar('xp', 0, '-', 'mid')"],
  ['HI-1 the window never asks for its stylesheet', 'src/shell/windows/characters-iron.js', '  dress(root, ctx);\n', ''],
];

async function main() {
  const g = { guard: 'tests/heroes-iron.mjs', green: 'one row a hero whole in view at both sizes, in town and in a hunt; a row opens its page and moves nothing; nothing is said twice; a name taken back is asked for once; the switch off is the live window',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
