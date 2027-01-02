#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/simpler-game.mjs — THE SIMPLER GAME ON A COMPUTER (owner 2027-01-01: "anything we can do to simplify things"), in the real page on a stub server.
//
//   node tests/simpler-game.mjs            every rule
//   node tests/simpler-game.mjs --mutate   every planted defect must turn its rule RED
//   ... --shots DIR                        each window, for the visual gate
//
//   SG-1  Heroes, Party and All Heroes are one window: one title, three tabs, one window open at a time, and the X closes it whole. Each key still opens its own side
//   SG-2  a hero in town puts its materials in Storage once: never a locked stack, nor one a loot rule speaks for; never twice for one coming home; not with the switch off
//   SG-3  Settings opens on the common ones, at most sixteen; the other pages wait behind Advanced, and a page the search or a link names opens it
//   SG-4  Places has eight lines at most, and the Great Hearth's pennants change the page without a second window; Escape closes it whole
//   SG-5  the menu icons carry no mark, and the Next card holds three lines at most
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The simpler game - one Heroes window, materials put away, common settings, one Great Hearth
// ci-run: node tests/simpler-game.mjs
// ci-run: node tools/mutant-gate.mjs node tests/simpler-game.mjs --mutate
// mutant-anchors: src/shell/sides.js src/shell/widgets/iron-tidy.js src/shell/windows/settings-iron.js src/shell/inside.js src/shell/widgets/iron-tasks.js src/shell/widgets/iron-top.js
// ════════════════════════════════════════════════════════════════════════
import { waitWin } from './_client-harness.mjs';
import { party } from './_social-scenes.mjs';
import { wait, pageRun, plain, mutate, sent } from './_alpha-windows.mjs';

const VIEW = { width: 1366, height: 768 };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const BAG = { bones: 8, wolf_pelt: 3, slime_gel: 12, sticky_core: 1, cooked_trout: 14 };
const env = (e) => {
  party()(e);
  if (e.hunt) e.hunt = null;
  e.party_notices = [{ id: '22222222-0000-4000-8000-000000000001', kind: 'declined', who: 'Orla' }];   // a line waiting on a hero
  Object.assign(e, { inventory: BAG, bank: { bones: 2 }, bag_rules: { locked: ['sticky_core'], loot: { wolf_pelt: 'sell' } }, hero_slots: [0, 1, 2, 3], account: Object.assign({}, e.account, { max_concurrent: 4 }),
    flame: { level: 12, height: 400, room: 800, luck_pm: 20, burn_ppm: 1000, fuel: { bones: 1 }, hunts: [] },
    tally: { held: [], paid_today: 1, per_day: 3, held_max: 3, order: [], recent: [], day_ends_at: '2026-10-18T00:00:00Z' },
    quests: { claimed: ['cellar'], led: false, open: [{ id: 'sewer', done: true, gives: [{ slot: 0, item: 'cooked_shrimp', qty: 20 }] }, { id: 'loadout', done: true, gives: [{ slot: 0, item: 'bronze_belt', qty: 1 }] }] } });
};
const windows = (page) => page.evaluate(() => [...document.querySelectorAll('.hs-layer .hs-win:not(.is-leaving), .hs-win:not(.is-leaving)')].map((w) => w.getAttribute('data-hs-win')).filter((x, i, a) => x !== 'chat' && a.indexOf(x) === i));
const key = async (page, k) => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press(k); };
const shut = async (page) => { for (let i = 0; i < 4 && (await windows(page)).length; i++) { await key(page, 'Escape'); await page.waitForTimeout(300); } };

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('SG-1', 'SG-3', 'SG-4', 'SG-5')) {
      const { ctx, page, errors, up } = await open({ viewport: VIEW, before: iron, mutateEnv: env, residue: { tips: { on: false, at: 1 } } });
      if (!up) { fails.push('SG-1 CONTROL: the game did not start'); return; }
      if (runs('SG-1')) {
        const look = (id) => page.evaluate((i) => { const w = document.querySelector('.hs-win[data-hs-win="' + i + '"]:not(.is-leaving)'); if (!w) return null; const tabs = [...w.querySelectorAll(':scope > .hs-sides:not([hidden]) > button:not([hidden])')];
          const box = w.getBoundingClientRect(), over = (b) => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b && r.left >= box.left && r.right <= box.right; };
          return { title: w.querySelector('.hs-win-name').textContent, tabs: tabs.map((b) => b.dataset.hsSide), on: tabs.filter((b) => b.getAttribute('aria-selected') === 'true').map((b) => b.dataset.hsSide), free: tabs.every(over) }; }, id);
        await key(page, 'o');
        const ids = ['characters', 'hunt-party', 'all-heroes'], titles = new Set();
        for (const id of ids) {
          if (id !== 'characters') await page.click('.hs-win:not(.is-leaving) > .hs-sides > [data-hs-side="' + id + '"]', { timeout: 4000 }).catch(() => {});
          if (!(await waitWin(page, id, 15000))) { fails.push('SG-1 ' + id + ' did not open from its tab'); break; }
          await page.waitForTimeout(500);
          const a = await look(id), w = await windows(page);
          titles.add(a && a.title);
          if (!a || a.tabs.join() !== ids.join() || a.on.join() !== id || !a.free) fails.push('SG-1 ' + id + ' does not show the three tabs with its own lit and each free to press: ' + JSON.stringify(a));
          if (w.join() !== id) fails.push('SG-1 a second window stands open beside ' + id + ': ' + w.join());
          await shot(page, 'simpler-' + id);
        }
        if (titles.size > 1) fails.push('SG-1 the one window has several names: ' + [...titles].join(', '));
        await key(page, 'Escape'); await page.waitForTimeout(400);
        if ((await windows(page)).length) fails.push('SG-1 Escape left ' + (await windows(page)).join() + ' open');
        await shut(page);
        await key(page, 'y');
        if (!(await waitWin(page, 'hunt-party', 15000))) fails.push('SG-1 the Party key does not open the Party side');
        await shut(page);
      }
      if (runs('SG-3')) {
        await key(page, 'Escape');
        if (!(await wait(page, () => document.querySelector('.si-cats .si-cat'), null, 15000))) fails.push('SG-3 Settings did not open');
        else {
          const read = () => page.evaluate(() => ({ cats: [...document.querySelectorAll('.si-cats > .si-cat')].filter((b) => b.getClientRects().length).map((b) => b.dataset.cat || 'advanced'), at: (document.querySelector('.si-cats > [aria-current]') || { dataset: {} }).dataset.cat }));
          const a = await read();
          if (a.at !== 'common' || a.cats.join() !== 'common,controls,account,help,advanced') fails.push('SG-3 Settings does not open on the common ones alone: ' + JSON.stringify(a));
          await shot(page, 'simpler-settings');
          await page.click('.si-cats > .is-fold');
          await page.waitForTimeout(300);
          const b = await read();
          if (b.cats.length !== 14) fails.push('SG-3 Advanced does not open the other nine pages: ' + b.cats.join());
          await shut(page);
        }
      }
      if (runs('SG-4')) {
        const places = async () => { await page.click('[data-hs-group="town"]', { timeout: 5000 }); await page.waitForTimeout(400); return page.evaluate(() => [...document.querySelectorAll('.hs-launch-menu [data-hs-open]')].filter((b) => b.getClientRects().length).map((b) => b.dataset.hsOpen)); };
        const list = await places().catch((e) => ['no menu: ' + e.message.slice(0, 80)]);
        if (list.length < 5 || list.length > 8 || ['tower', 'training', 'arena', 'havora'].some((x) => list.includes(x))) fails.push('SG-4 Places is not its eight lines: ' + list.join());
        await page.click('.hs-launch-menu [data-hs-open="hearth"]', { timeout: 5000 }).catch(() => {});
        if (!(await wait(page, () => document.querySelectorAll('.hs-win:not(.is-leaving) .ti-flag').length, null, 15000))) fails.push('SG-4 the Great Hearth did not open with its pennants');
        else {
          const name = () => page.evaluate(() => { const w = document.querySelector('.hs-win:not(.is-leaving):not([data-hs-win="chat"])'); return w ? w.querySelector('.hs-win-name').textContent + (w.querySelector('.hs-back:not([hidden])') ? ' with Back' : '') : null; });
          const at = await name();
          await page.click('.ti-flag[data-tab="round"]', { timeout: 5000 }).catch(() => {});
          const turned = await wait(page, () => [...document.querySelectorAll('.ti-flag[data-tab="round"]')].some((b) => b.getClientRects().length && b.getAttribute('aria-selected') === 'true'), null, 8000), w = await windows(page);
          await shot(page, 'simpler-great-hearth');
          if (!turned || (await name()) !== at || w.filter((x) => !['hearth', 'havora'].includes(x)).length) fails.push('SG-4 a pennant does not turn the page under the same name: ' + JSON.stringify([turned, at, await name(), w]));
          await key(page, 'Escape'); await page.waitForTimeout(400);
          if ((await windows(page)).length) fails.push('SG-4 Escape does not close the Great Hearth whole: ' + (await windows(page)).join());
        }
        await shut(page);
      }
      if (runs('SG-5')) {
        await page.click('.hs-pointer button[class*=min], .hs-pointer [data-hs-act*=min]', { timeout: 8000 }).catch(() => {});   // the coach's card first, then the town's own
        await wait(page, () => document.querySelector('.is-next > ul > li'), null, 12000);
        await shot(page, 'simpler-next');
        const a = await page.evaluate(() => ({ marks: [...document.querySelectorAll('.hs-launchers .hs-launch-count')].filter((x) => x.getClientRects().length).map((x) => x.textContent), next: [...document.querySelectorAll('.is-next > ul > li')].filter((x) => x.getClientRects().length).map((x) => x.textContent) }));
        if (a.marks.length || !a.next.length || a.next.length > 3) fails.push('SG-5 the town does not ask for one to three things, on one card alone: ' + JSON.stringify(a));
        /* a hero's own plate has its number in town: Heroes beside it does not add them up again */
        const sum = await page.evaluate(() => [[...document.querySelectorAll('.it-heroes .hk-n')].length, [...document.querySelectorAll('.it-go .hk-n')].map((x) => x.textContent).join()]);
        if (sum[1]) fails.push('SG-5 Heroes counts ' + sum[1] + ' again in town');
      }
      const bad = errors.filter((x) => x.startsWith('pageerror'));
      if (bad.length) fails.push('SG-1 the page threw: ' + bad.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('SG-2')) {
      for (const off of [false, true]) {
        const { ctx, page, s, up } = await open({ viewport: VIEW, before: iron, mutateEnv: env, ...(off ? { residue: { autoStore: { on: false, at: 1 } } } : {}) });
        if (!up) { fails.push('SG-2 CONTROL: the game did not start'); return; }
        const moves = () => sent(s, 'hr_bank_move_many').filter((c) => c.body.p_slot === 0);
        for (let i = 0; i < 40 && !moves().length && !off; i++) await page.waitForTimeout(500);
        await page.waitForTimeout(off ? 14000 : 12000);   // three more looks: the stub's bag still holds them, as a bag does that took them back
        const m = moves(), ids = m.flatMap((c) => c.body.p_items.map((x) => x.item + '>' + x.dir)).sort();
        if (off ? m.length : m.length !== 1) fails.push('SG-2 ' + (off ? 'the switch is off and materials still moved' : 'the materials were put away ' + m.length + ' times for one coming home'));
        else if (!off && ids.join() !== 'bones>deposit') fails.push('SG-2 the wrong stacks moved: ' + ids.join());
        await ctx.close();
      }
    }
  });
}

const MUTANTS = [
  ['SG-1 each side keeps its own name', 'src/shell/window-head.js', "sideOf(ctx.doc, id) && !page ? wm.row('characters').label : page", 'page'],
  ['SG-1 the side before stays open', 'src/shell/sides.js', 'ctx.wm.close(from); ctx.wm.toggle(to);', 'ctx.wm.openTab(to, "x");'],
  ['SG-1 the title band takes the press', 'src/styles/iron.css', 'position: relative; z-index: 4; justify-content: center;', 'position: relative; z-index: 1; justify-content: center;'],
  ['SG-2 a stack is put away again', 'src/shell/widgets/iron-tidy.js', 'if (st.done[id] === home) continue;', ''],
  ['SG-2 a loot rule is not heard', 'src/shell/widgets/iron-tidy.js', '.filter((r) => !rules.loot[r.id])', ''],
  ['SG-2 the switch is not heard', 'src/shell/widgets/iron-tidy.js', '!switchOn(heroes, AUTO_STORE) || ', ''],
  ['SG-3 every page stands in the list', 'src/shell/windows/settings-iron.js', "if (b.classList.contains('is-adv')) prop(b, 'hidden', !v.adv);", ''],
  ['SG-4 Escape only goes back a page', 'src/shell/window-manager.js', 'return pages.has(l[l.length - 1]) && !oneWith(l[l.length - 1]) ?', 'return pages.has(l[l.length - 1]) ?'],
  ['SG-5 Heroes counts every hero again', 'src/shell/widgets/iron-top.js', 'h && !h.ended ? waiting : 0', 'waiting'],
  ['SG-5 the icons are marked too', 'src/shell/next-up.js', "&& m.id !== 'quests'", ''],
  ['SG-4 every place keeps its line', 'src/shell/inside.js', 'return rows.filter((r) => !ids.has(hostIn(doc, r.id)));', 'return rows;'],
];
const g = { guard: 'tests/simpler-game.mjs', green: 'one Heroes window, materials put away once, Settings on the common ones, eight Places', checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
