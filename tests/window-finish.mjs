#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/window-finish.mjs — THE FINISH OF THE COMPUTER'S WINDOWS (?ui=iron): faults of layout found on the screen, each held in the real page on a stub server.
//
//   node tests/window-finish.mjs            every rule
//   node tests/window-finish.mjs --mutate   every planted defect must turn its rule RED
//   ... --shots DIR                         each window, for the visual gate
//
//   WF-1  the Quest Log: the finished quests lead, the page beside them is the one pressed, with its Objective and its Reward in squares; a phone keeps the list
//   WF-2  on a stack of gear the Item Level and the count share no row of the square ("20×4" read as one number), alone the Item Level keeps the bottom left
//   WF-3  All Heroes: the worn sets stand level when one hero has upgrades and the others none, and 14 slots are two full rows at 1920
//   WF-4  the Party window holds no settings, bars or Stamina: the party's panel does; with no guides it is as tall as its plates
//   WF-6  a page with nothing on it says so in the middle, under the ring: Deaths, Invitations, Recent Fights
//   WF-7  a window is set down where it stands and lifts off, a centered one too, and rests exactly where the manager put it; with reduced motion it only appears
//   WF-8  Tamsin stands at her table beside her words on a screen with the height, and never takes it from the tasks on a laptop
//   WF-9  the Heroes page says what the row beside it does not: Item Level and the four combat skills, never the three bars again
//   WF-10 Expand Bag alone in a hunt stands on the line of the slots it adds to, never on a row of its own
//   WF-11 where the server gives no Arena, Fight is not a live press beside its reason
//   WF-12 a Rare being raised shows its two Traits as two plates side by side, each with its own press, inside the window
//   WF-13 with few Traits worn, Character's last column says what the Talents add up to; with many it is theirs alone
//   WF-14 a window's own stylesheet never styles a state class (.is-sub) by itself: the sheet stays once opened, and the Market's red rule stood beside rows of every window after it
//   WF-15 Hunt Preparation's lists end in the game's own point, and the account's one Gold Reserve stands by its label, set nowhere else
//   WF-16 in Work, a hero with no job has no empty bar
//   WF-17 nothing twice (Tyler, 2026-12-31): no window repeats the gold the top bar shows, the Analyzer's rows leave the hour to its headline, the Hunt Report heads
//         no list with a total its top or its rows say, and heroes all out hunting are told once that their items stay
//   WF-5  Patch Notes: a change's bold line is a heading, its details a list, and no bullet is typed
// Exit: 0 green · 1 a rule failed · 2 harness error.
//   WF-18 on a 768 px screen the bag in town has its six rows in every language, with no empty band, and a lock pressed in Item Details is answered there:
//         no row of the bag is covered (studio screens check, 2027-01-01)
// ci-step: in-page-22 | The windows' finish - quest log, stacked gear, level columns, party settings, patch notes
// ci-run: node tests/window-finish.mjs
// ci-run: node tools/mutant-gate.mjs node tests/window-finish.mjs --mutate
// mutant-anchors: src/shell/windows/party-iron.js src/shell/windows/report-foot.js src/shell/windows/all-heroes/heroes.js src/styles/iron-hud.css src/shell/windows/quests-iron.js src/shell/windows/quests.js src/shell/release-notes.js src/styles/iron.css src/styles/all-heroes.css src/styles/iron-social.css src/styles/iron-character.css  src/styles/iron-inventory.css src/shell/windows/characters-iron.js src/shell/windows/arena.js src/styles/iron-market.css src/shell/windows/character/iron-overview.js src/styles/hunt-ready.css src/shell/windows/work-iron/body.js
// ════════════════════════════════════════════════════════════════════════
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { waitWin } from './_client-harness.mjs';
import { party } from './_social-scenes.mjs';
import { autoBuild, talentsAt } from './_talents.mjs';
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';

const VIEW = { width: 1920, height: 1080 };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const QUESTS = { claimed: ['cellar'], led: false, open: [
  { id: 'loadout', done: false, gives: [{ slot: 0, item: 'bronze_belt', qty: 1 }] },
  { id: 'sewer', done: true, gives: [{ slot: 0, item: 'cooked_shrimp', qty: 20 }, { slot: 0, item: 'bronze_gauntlets', qty: 1 }] }] };
const env = (e) => { party()(e); e.quests = QUESTS; e.death_log = []; e.talents = talentsAt(34, 'shield', [autoBuild('shield', 33)]); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); e.inventory = { ...e.inventory, iron_helm: 4, steel_sword: 1 }; };
const openId = async (page, id) => {
  await page.evaluate((i) => { document.activeElement && document.activeElement.blur(); const b = document.createElement('button'); b.setAttribute('data-hs-open', i); document.querySelector('.hs-shell').append(b); b.click(); b.remove(); }, id);
  return waitWin(page, id, 25000);
};

/* the two sheets of the page's own parts may; every other is one window's, and the page keeps it once that window has opened */
const ROOT = join(import.meta.dirname, '..');
const SHARED = ['shell.css', 'windows.css'];
async function pure(over = {}) {
  const dir = join(ROOT, 'src/styles'), out = [];
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.css') && !SHARED.includes(x))) {
    const css = (over['src/styles/' + f] ?? await readFile(join(dir, f), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/(?:^|[{};])\s*([^{};@]+)\{/g)) if (/^(:root\S* )?\.is-[\w-]+(:[\w-]+)*$/.test(m[1].trim())) out.push('WF-14 ' + f + ' styles ' + m[1].trim() + ' in every window');
  }
  return out;
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, pure, async ({ fails, open, shot, runs }) => {
    const { ctx, page, errors, up } = await open({ viewport: VIEW, before: iron, mutateEnv: env });
    if (!up) { fails.push('WF-1 CONTROL: the game did not start'); return; }
    if (runs('WF-1')) {
      if (!(await openId(page, 'quests')) || !(await wait(page, () => { const e = document.querySelector('.ql-sheet h2'); return !!e && document.querySelector('link[href*="quest-log.css"]') && getComputedStyle(document.querySelector('.ql')).display === 'grid'; }))) fails.push('WF-1 no Quest Log opened');
      else {
        const read = () => page.evaluate(() => { const at = (s) => document.querySelector(s), r = [...document.querySelectorAll('.ql-row')]; return { rows: r.map((x) => [x.dataset.quest, x.className.replace(/^ql-row ?/, ''), x.getAttribute('aria-pressed')]), title: at('.ql-sheet h2').textContent,
          squares: document.querySelectorAll('.ql-gives .ik-sock img').length, goal: !!at('.ql-goal'), done: !!at('.ql-goal.is-done'), go: at('.ql-go').hidden ? null : at('.ql-go').getAttribute('data-hs-act'), beside: at('.ql-page').getBoundingClientRect().left >= at('.ql-list').getBoundingClientRect().right }; });
        await shot(page, 'window-finish-quests');
        const a = await read();
        if (a.rows[0][0] !== 'sewer' || a.rows[0][1] !== 'is-ready' || a.rows[0][2] !== 'true' || !a.done || a.go !== 'claim' || a.squares !== 2 || !a.beside) fails.push('WF-1 the log does not open on the finished quest with its reward and Claim: ' + JSON.stringify(a));
        await page.click('.ql-row[data-quest="loadout"]');
        const b = await read(), on = b.rows.filter((x) => x[2] === 'true').map((x) => x[0]);
        if (on.join() !== 'loadout' || b.title === a.title || b.done || b.go === 'claim' || !b.goal) fails.push('WF-1 a quest pressed is not the page shown: ' + JSON.stringify(b));
        if (!b.rows.some((x) => x[1] === 'is-later')) fails.push('WF-1 no quest waits under Later');
      }
    }
    if (runs('WF-2')) {
      if (!(await openId(page, 'inventory')) || !(await wait(page, () => [...document.querySelectorAll('.ik-sock.has-gm')].some((s) => /4/.test((s.querySelector('.ik-q, .hw-count') || {}).textContent || ''))))) fails.push('WF-2 CONTROL: no stack of gear in the bag')
      else {
        await shot(page, 'window-finish-inventory');
        const r = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="inventory"] .ik-sock.has-gm')].filter((s) => s.getClientRects().length).map((s) => { const box = (e) => e && e.textContent && e.getBoundingClientRect(), il = box(s.querySelector('.gm-il')), q = box(s.querySelector('.ik-q, .hw-count')), o = s.getBoundingClientRect(); return { stack: !!q, clash: !!q && il.bottom > q.top + 2 && il.top < q.bottom - 2, low: il.top > o.top + o.height / 2 }; }));
        if (!r.some((x) => x.stack) || r.some((x) => x.clash)) fails.push('WF-2 the Item Level stands in the count\'s row: ' + JSON.stringify(r));
        if (r.some((x) => !x.stack && !x.low)) fails.push('WF-2 a single piece\'s Item Level left the bottom of its square');
      }
    }
    if (runs('WF-4')) {
      if (!(await openId(page, 'hunt-party')) || !(await wait(page, () => document.querySelectorAll('.so-seat:not(.is-empty)').length > 1))) fails.push('WF-4 CONTROL: no party')
      else {
        const r = await page.evaluate(() => { const so = document.querySelector('.so-party'), seats = so.querySelector('.so-seats').getBoundingClientRect(), foot = so.querySelector('.so-foot').getBoundingClientRect(); return { again: so.querySelectorAll('.so-seg, .so-seat .ik-bar, .so-seat-r.is-st').length, guides: !!so.querySelector('.so-guides').textContent, gap: foot.top - seats.bottom }; });
        await shot(page, 'window-finish-party');
        if (r.again) fails.push('WF-4 the Party window says again what the party\'s panel holds: ' + r.again);
        if (!r.guides && r.gap > 40) fails.push('WF-4 the Party window stands half empty: ' + r.gap);
      }
    }
    if (runs('WF-5')) {
      /* notes of its own, with both shapes: the newest release may have no list (v0.3.65 has none) */
      const NOTES = '# Changelog\n\n## v9.9.9 — 2027-01-01 (A Test)\n\n**One change.** What it does.\n\n**Fixes**\n- The first fix.\n- The second fix.\n';
      await page.route(/CHANGELOG\.md/, (r) => r.fulfill({ contentType: 'text/markdown', body: NOTES }));
      if (!(await openId(page, 'patch-notes')) || !(await wait(page, () => !!document.querySelector('.hw-notes h3')))) fails.push('WF-5 a change has no heading');
      else {
        const r = await page.evaluate(() => { const n = document.querySelector('.hw-notes'); return { heads: n.querySelectorAll('h3').length, items: n.querySelectorAll('ul > li').length, typed: /[•·] /.test(n.textContent), loose: [...n.children].some((e) => !/^(P|H3|UL)$/.test(e.tagName)) }; });
        await shot(page, 'window-finish-notes');
        if (!r.items || r.typed || r.loose) fails.push('WF-5 the notes are not headings and lists: ' + JSON.stringify(r));
      }
    }
    if (runs('WF-3')) {
      if (!(await openId(page, 'all-heroes')) || !(await wait(page, () => document.querySelectorAll('.ah-hero .ah-worn > .ik-sock').length >= 28 && !!document.querySelector('link[href*="all-heroes.css"]')))) fails.push('WF-3 CONTROL: All Heroes did not open with four heroes')
      else {
        const r = await page.evaluate(() => { const at = [...document.querySelectorAll('.ah-hero .ah-upw')]; at.forEach((e, i) => { e.hidden = i > 0; if (!i) e.innerHTML = '<button type="button" class="hh-tool ah-up">Equip Upgrades (1)</button>'; });
          const sets = [...document.querySelectorAll('.ah-hero .ah-worn')]; return { tops: sets.map((e) => e.getBoundingClientRect().top), rows: sets.map((e) => new Set([...e.children].map((c) => Math.round(c.getBoundingClientRect().top))).size), wide: sets.map((e) => e.clientWidth) }; });
        await shot(page, 'window-finish-all-heroes');
        if (Math.max(...r.tops) - Math.min(...r.tops) > 1) fails.push('WF-3 the worn sets do not stand level: ' + JSON.stringify(r));
        if (r.rows.some((n) => n > 2)) fails.push('WF-3 14 slots take more than two rows at 1920: ' + JSON.stringify(r));
      }
    }
    if (runs('WF-6')) for (const [id, tab, line] of [['character', 'Deaths', '.ic-deaths > .ic-mut'], ['hunt-party', 'Invitations', '.so-letters > .so-none'], ['clan', 'Invitations', '.so-cl-list > .so-none']]) {
      if (!(await openId(page, id))) { fails.push('WF-6 CONTROL: ' + id + ' did not open'); continue; }
      await page.locator('[data-hs-win="' + id + '"] [role="tab"]', { hasText: tab }).first().click();
      if (!(await wait(page, (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, line, 5000))) { fails.push('WF-6 CONTROL: no empty page of ' + id); continue; }
      const r = await page.evaluate((q) => { const e = document.querySelector(q), box = e.parentElement.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); const w = g.getBoundingClientRect(); return { off: Math.abs((w.left + w.right - box.left - box.right) / 2), down: w.top - box.top, ring: getComputedStyle(e, '::before').backgroundImage.includes('medallion') }; }, line);
      if (r.off > 6 || r.down < 80 || !r.ring) fails.push('WF-6 an empty page is a line in its corner: ' + id + ' ' + JSON.stringify(r));
    }
    if (runs('WF-7')) for (const [id, reduce] of [['inventory', false], ['configure-action', false], ['inventory', true]]) {
      await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
      await openId(page, id);   // its code is here: the next opening is the plain one
      await page.evaluate((i) => document.querySelector('[data-hs-win="' + i + '"] [data-hs-close]').click(), id);
      await wait(page, (i) => !document.querySelector('[data-hs-win="' + i + '"]'), id);
      const names = await page.evaluate((i) => { const b = document.createElement('button'); b.setAttribute('data-hs-open', i); document.querySelector('.hs-shell').append(b); b.click(); b.remove(); const w = document.querySelector('[data-hs-win="' + i + '"]'), c = getComputedStyle(w), out = [c.animationName, c.animationComposition].join(' | '), at = w.style.cssText; w.classList.remove('is-entering'); return { out, at }; }, id);
      if (reduce ? !/^none/.test(names.out) : !/ik-in, ik-down \| replace, add/.test(names.out)) fails.push('WF-7 ' + id + (reduce ? ' moves with reduced motion: ' : ' opens with ') + names.out);
    }
    if (runs('WF-8')) {
      await openId(page, 'tally');
      const read = () => page.evaluate(() => { const say = document.querySelector('.hw-tally .ht-say'), c = getComputedStyle(say, '::before'), v = document.querySelector('.ht-who').getBoundingClientRect(), b = say.getBoundingClientRect(); return { drawn: c.content !== 'none' && c.backgroundImage.includes('tally-table'), beside: v.left - b.left > 300 }; });
      const tall = await read();
      await page.setViewportSize({ width: 1366, height: 768 }); await page.waitForTimeout(400);
      const low = await read();
      if (!tall.drawn || !tall.beside || low.drawn) fails.push('WF-8 Tamsin\'s picture: ' + JSON.stringify({ tall, low }));
      await page.setViewportSize(VIEW);
    }
    if (runs('WF-9')) {
      await openId(page, 'characters');
      const r = await page.evaluate(() => { const p = document.querySelector('.hz-side'), shown = (e) => !!e && e.getClientRects().length > 0; return { skills: [...p.querySelectorAll('.hz-build .ik-row')].filter(shown).length, gear: /\d/.test(p.querySelector('.is-gear').textContent), again: ['hp', 'mana', 'stamina'].some((k) => shown(p.querySelector('[data-row="' + k + '"]'))) }; });
      if (r.skills !== 4 || !r.gear || r.again) fails.push('WF-9 the Heroes page repeats the row: ' + JSON.stringify(r));
    }
    if (runs('WF-13')) {
      await openId(page, 'character');
      await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="character"] [role="tab"]')].find((e) => /Overview/.test(e.textContent)).click());
      await wait(page, () => !!document.querySelector('.ic-over .ic-roomy .ik-row'), null, 5000);
      const r = await page.evaluate(() => { const c = document.querySelector('.ic-over > .ic-c'), b = c.closest('.hs-win-body') || c.parentElement; return { traits: c.querySelectorAll('.ic-trait').length, talents: [...c.querySelectorAll('.ic-roomy .ik-row')].filter((e) => /%/.test(e.textContent) && e.getClientRects().length).length, inside: c.getBoundingClientRect().bottom <= b.getBoundingClientRect().bottom + 1 }; });
      await shot(page, 'window-finish-character');
      if (r.traits > 3 || r.talents < 3 || !r.inside) fails.push('WF-13 the last column stands empty: ' + JSON.stringify(r));
    }
    if (runs('WF-16')) {
      if (!(await openId(page, 'skills-trade')) || !(await wait(page, () => document.querySelectorAll('.wk-cw:not(.is-shut)').length === 4, null, 8000))) fails.push('WF-16 CONTROL: Work did not open');
      else {
        const n = await page.evaluate(() => [...document.querySelectorAll('.wk-cw:not(.is-shut) .ik-bar')].filter((b) => b.getClientRects().length > 0 && parseFloat(b.firstElementChild.style.width) === 0).length);
        if (n) fails.push('WF-16 ' + n + ' heroes with no job have an empty bar');
      }
      await page.keyboard.press('Escape');
    }
    if (runs('WF-15')) {
      if (!(await openId(page, 'hunt-ready')) || !(await wait(page, () => document.querySelectorAll('.rdy-afters select').length > 0, null, 8000))) fails.push('WF-15 CONTROL: Hunt Preparation did not open');
      else {
        const r = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.rdy-afters select')), g = document.querySelector('.rdy-party .hw-after-gold > input');
          return { own: s.appearance === 'none' && (s.backgroundImage.match(/linear-gradient/g) || []).length === 3, boxes: document.querySelectorAll('[data-opt="gold_floor"], [data-hs-act="after-gold"]').length, gold: g && Math.round(g.getBoundingClientRect().width) }; });
        if (!r.own || r.boxes !== 1 || !(r.gold > 60 && r.gold <= 110)) fails.push('WF-15 the lists or the Gold Reserve look otherwise: ' + JSON.stringify(r));
        if (shot) await shot(page, 'hunt-preparation');
      }
      await page.keyboard.press('Escape');
    }
    if (errors.length) fails.push('WF-1 console errors: ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
    if (runs('WF-11')) {
      const shut = await open({ viewport: VIEW, before: iron, mutateEnv: env, answer: { hr_arena: () => ({ ok: false, error: 'not_open' }) } });
      if (!shut.up || !(await openId(shut.page, 'arena')) || !(await wait(shut.page, () => !!document.querySelector('.ar-msg').textContent, null, 6000))) fails.push('WF-11 CONTROL: a shut Arena gives no reason');
      else if (!(await shut.page.evaluate(() => document.querySelector('[data-hs-act="ar-fight"]').disabled))) fails.push('WF-11 Fight is a live press in a shut Arena');
      await shut.ctx.close();
    }
    if (runs('WF-10')) {
      const hunt = await open({ viewport: VIEW, before: iron, mutateEnv: (e) => { e.bag_expand = { cap: 100, rung: 0, max: 30, next: { offer: 'bank.0', gold: 3000, adds: 20 } }; } });
      const r = hunt.up && (await openId(hunt.page, 'inventory')) ? await hunt.page.evaluate(() => { const s = document.querySelector('.iv > .iv-store'), c = document.querySelector('.iv-foot > .hw-captext'), b = s.querySelector('button'); if (!b || s.classList.contains('is-town')) return s.outerHTML.slice(0, 300); const m = (e) => { const q = e.getBoundingClientRect(); return (q.top + q.bottom) / 2; }; return Math.abs(m(b) - m(c)); }) : 'not open';
      await hunt.ctx.close();
      if (typeof r === 'string') fails.push('WF-10 CONTROL: no lone Expand Bag: ' + r); else if (r > 4) fails.push('WF-10 Expand Bag stands ' + Math.round(r) + ' px off the slots it adds to');
    }
    if (runs('WF-12')) {
      const s = await open({ viewport: VIEW, before: iron, mutateEnv: (e) => { env(e); e.hunt = null; e.pieces = { sell_left: 9, give_left: 1, pieces: [{ id: '11111111-1111-4111-8111-111111111111', base: 'steel_helm', slot: 'helmet', rarity: 'rare', il: 45, sell: 900, traits: [{ id: 'goaded', rank: 1 }], signature: null, worn: null, escrow: 'forge', forge: { offer: ['first_rank', 'file_breaker'], rank: 1 } }] }; } });
      const at = '.it-choices > .it-choice', up = s.up && (await openId(s.page, 'inventory')) && (await s.page.click('.iv-tabs [data-cat="rares"]').then(() => true)) && (await wait(s.page, () => !!document.querySelector('.iv [data-piece], .iv [data-x="11111111-1111-4111-8111-111111111111"]')));
      if (up) { await s.page.evaluate(() => document.querySelector('.iv [data-piece], .iv [data-x="11111111-1111-4111-8111-111111111111"]').click()); await wait(s.page, (q) => document.querySelectorAll(q).length === 2, at); }
      const r = await s.page.evaluate((q) => { const w = document.querySelector('.it-body'), c = [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()), o = w && w.getBoundingClientRect(); return { n: c.length, level: c.length > 1 && Math.abs(c[0].top - c[1].top) < 2 && c[1].left >= c[0].right, inside: c.every((x) => x.left >= o.left - 1 && x.right <= o.right + 1), presses: document.querySelectorAll(q + ' [data-hs-act="it-take"]').length }; }, at);
      await shot(s.page, 'window-finish-second-trait');
      if (r.n !== 2 || !r.level || !r.inside || r.presses !== 2) fails.push('WF-12 the two Traits do not stand side by side: ' + JSON.stringify(r));
      await s.ctx.close();
    }
    if (runs('WF-17')) {
      const { ctx: town, page } = await open({ viewport: VIEW, before: iron, mutateEnv: (e) => { env(e); e.hunt = null; } });
      for (const id of ['inventory', 'all-heroes', 'skills-trade', 'farm', 'house', 'havora']) {
        if (!(await openId(page, id))) { fails.push('WF-17 CONTROL: ' + id + ' did not open'); continue; }
        await page.waitForTimeout(600);
        const r = await page.evaluate((i) => ({ bar: /90,000/.test((document.querySelector('.hs-launchers') || {}).textContent || ''), here: (document.querySelector('[data-hs-win="' + i + '"]').innerText.match(/\b90,000\b/g) || []).length }), id);
        if (!r.bar || r.here) fails.push('WF-17 ' + id + ' says the gold of the top bar again: ' + JSON.stringify(r));
      }
      await town.close();
      const h = await open({ viewport: VIEW, before: iron, mutateEnv: (e) => { e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); e.stamina = { ms: 9 * 3600e3, at: e.now, max_ms: 12 * 3600e3, hunting: true }; } });
      if (!h.up || !(await openId(h.page, 'all-heroes'))) fails.push('WF-17 CONTROL: no hunt');
      else {
        const said = await h.page.evaluate(() => (document.querySelector('.ah').innerText.match(/Items can't move until the hunt ends/g) || []).length);
        if (said !== 1) fails.push('WF-17 heroes all out hunting are told ' + said + ' times that their items stay: ' + await h.page.evaluate(() => document.querySelector('.ah').innerText.slice(0, 500)));
        const hour = await h.page.evaluate(() => [...document.querySelectorAll('.hi-analyzer [data-stat]')].filter((e) => ['levelXp', 'balance', 'goldAndLoot', 'waste'].some((k) => e.dataset.stat === 'perHour.' + k) && getComputedStyle(e).display !== 'none').map((e) => e.dataset.stat));
        if (hour.length) fails.push('WF-17 the Analyzer says its headline again: ' + hour.join());
        const rep = await openId(h.page, 'hunt-summary') ? await h.page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'), up = (e) => !!e && e.getClientRects().length > 0; return { figs: /Net Profit/.test(w.innerText), heads: [...w.querySelectorAll('.rp-loot > h4 b, .rp-net > h4 b')].length, since: up(w.querySelector('.hsum-when')) && !!w.querySelector('.hsum-when').textContent, stam: up(w.querySelector('.rp-stam')), left: w.querySelector('.rp-stam b').textContent }; }) : null;
        if (!rep || !rep.figs || !rep.left) fails.push('WF-17 CONTROL: no Hunt Report ' + JSON.stringify(rep) + await h.page.evaluate(() => [...document.querySelectorAll('.hs-win')].map((e) => e.dataset.hsWin + e.innerText.slice(0, 300)).join('|'))); else if (rep.heads || rep.since || rep.stam) fails.push('WF-17 the Hunt Report says a number twice: ' + JSON.stringify(rep));
      }
      await h.ctx.close();
    }
    if (runs('WF-18')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const b = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, before: async (p) => { await iron(p); await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: (e) => { env(e); e.hunt = null; e.state = Object.assign({}, e.state, { bank_cap: 100 }); e.bag_expand = { cap: 100, rung: 2, max: 9, next: { offer: 'bag_3', gold: 3000, adds: 20 } }; e.key_ring = { unlocked: true, offer: null, keys: [] }; } });
      if (!b.up || !(await openId(b.page, 'inventory'))) { fails.push('WF-18 CONTROL: no Inventory in ' + lang); await b.ctx.close(); continue; }
      await b.page.waitForTimeout(700);
      const BAG = () => { const r = document.querySelector('.iv'), view = r.querySelector('.iv-view').getBoundingClientRect(), says = r.querySelector('.iv-says'), h = [...says.children].filter((e) => e.getClientRects().length).length;
        const foot = r.querySelector('.iv-foot').getBoundingClientRect(), heroes = r.querySelector('.iv-heroes');
        return { form: r.getAttribute('data-form'), rows: Math.round(view.height / r.querySelector('.hw-pocket').getBoundingClientRect().height * 10) / 10, band: Math.round(foot.top - view.bottom), foot: Math.round(foot.height), says: h, more: !!heroes.closest('.iv-lows') }; };
      const was = await b.page.evaluate(BAG);
      await shot(b.page, 'window-finish-bag-' + lang);
      if (was.form !== 'full' || was.says) fails.push('WF-18 the bag in ' + lang + ' at 1366x768: ' + JSON.stringify(was));
      await b.page.evaluate(() => document.querySelector('.iv .hw-pocket[data-item]').click());
      await b.page.waitForTimeout(600);
      const lock = await b.page.$('.iv-item .it-tools [data-hs-act="m-lock"]');
      if (!lock) fails.push('WF-18 CONTROL: no lock in Item Details in ' + lang);
      else {
        await lock.click(); await b.page.waitForTimeout(700);
        const now = await b.page.evaluate(BAG), line = await b.page.evaluate(() => { const e = document.querySelector('.iv-item .hw-pick-why'); return { says: e.textContent, tone: getComputedStyle(e).color === getComputedStyle(document.querySelector('.iv-item .it-head h3, .iv-item .it-head')).color, bad: e.classList.contains('is-refused') }; });
        await shot(b.page, 'window-finish-lock-' + lang);
        if (now.says || now.form !== was.form || !line.says || line.bad) fails.push('WF-18 a lock\'s answer in ' + lang + ': ' + JSON.stringify([now, line]));
      }
      await b.ctx.close();
    }
    if (runs('WF-1', 'WF-17')) {
      const small = await open({ viewport: { width: 844, height: 390 }, touch: true, before: iron, mutateEnv: env });
      if (!small.up || !(await openId(small.page, 'quests'))) fails.push('WF-1 CONTROL: Quests did not open on a phone');
      else if (await small.page.evaluate(() => !!document.querySelector('.ql') || !document.querySelector('.hq-row'))) fails.push('WF-1 a phone lost its list of quests');
      else if (await small.page.evaluate(() => [...document.querySelectorAll('.hq-list h3')].some((e) => e.textContent.trim() === 'Quests'))) fails.push('WF-17 the Quests page is headed Quests again under its own title');
      await small.ctx.close();
    }
  });
}

const MUTANTS = [
  ['WF-1 every quest is read as unfinished', 'src/shell/windows/quests-iron.js', "ready.map((q) => rowHtml(q, { kind: 'ready' }))", "ready.map((q) => rowHtml(q, {}))"],
  ['WF-1 a press on a quest leaves the page', 'src/shell/windows/quests-iron.js', "shown = el.getAttribute('data-quest'); repaint();", 'repaint();'],
  ['WF-1 a phone is given the log', 'src/shell/windows/quests.js', 'uiIron(ctx.doc) && !phoneLook(ctx.doc) && asks(ctx.doc.defaultView, COMPUTER_QUERY)', 'true'],
  ['WF-2 the Item Level stays in the count\'s row', 'src/styles/iron.css', '.gm-il { bottom: auto; top: calc(2 * var(--m-ap)); }', '.gm-il { }'],
  ['WF-3 a hero with no upgrades keeps no room', 'src/styles/all-heroes.css', '.ah-upw[hidden] { display: block; }', '.ah-upw[hidden] { }'],
  ['WF-3 the squares stand 4 px apart again', 'src/styles/all-heroes.css', 'justify-content: center; column-gap: var(--m-ap); }', 'justify-content: center; }'],
  ['WF-4 the settings stand in the window too', 'src/shell/windows/party-iron.js', 'sets = many && phoneLook(ctx.doc)', 'sets = many'],
  ['WF-4 the plates keep the panel\'s bars', 'src/shell/windows/party-iron.js', "c.p && !phoneLook(ctx.doc) ? '' : meter", "false ? '' : meter"],
  ['WF-4 the window stands half empty', 'src/styles/iron-social.css', '.so-party[data-bare][data-tab="party"] { height: auto; }', '.so-party[data-bare][data-tab="party"] { }'],
  ['WF-6 Deaths is a line in its corner', 'src/styles/iron-character.css', '.ic-deaths > .ic-mut:only-child { display: grid;', '.ic-deaths > .ic-was-here { display: grid;'],
  ['WF-7 a centered window pops in', 'src/styles/iron.css', '.hs-win.is-entering { animation: ik-in', '.hs-win:not(.is-modal).is-entering { animation: ik-in'],
  ['WF-15 the browser draws the lists', 'src/styles/iron.css', '.hh-select { appearance: none; padding-right: 26px;', '.hh-select { padding-right: 26px;'],
  ['WF-15 Combat Rules sets the Gold Reserve too', 'src/shell/widgets/iron-bar.js', 'firstTargetHtml() + effectsRowHtml()', 'firstTargetHtml() + \'<input data-opt="gold_floor">\' + effectsRowHtml()'],
  ['WF-15 the Gold Reserve runs the column', 'src/styles/hunt-ready.css', '.hw-after-gold > input { width: 96px;', '.hw-after-gold > input { width: 100%;'],
  ['WF-16 a hero with no job keeps the bar', 'src/shell/windows/work-iron/body.js', "prop(b.querySelector('.ik-bar'), 'hidden', !job);", ''],
  ['WF-14 the Market rules a line beside every sub row', 'src/styles/iron-market.css', ':is(.mk-lr, .mk-lh) > .is-sub { border-left', '.is-sub { border-left'],
  ['WF-13 the column has the Traits alone', 'src/shell/windows/character/iron-overview.js', "talents = room ? talentsHtml(cs, book) : ''", "talents = ''"],
  ['WF-12 the two Traits are two rows of text', 'src/styles/iron-inventory.css', '.it-choices { display: grid;', '.it-choices { display: block;'],
  ['WF-11 Fight is live in a shut Arena', 'src/shell/windows/arena.js', "p.pending || p.shut === true ||", "p.pending ||"],
  ['WF-9 the page goes without the skills', 'src/shell/windows/characters-iron.js', "prop(root.querySelector('.hz-build'), 'hidden', !skills);", "prop(root.querySelector('.hz-build'), 'hidden', true);"],
  ['WF-10 Expand Bag drops to its own row', 'src/styles/iron-inventory.css', 'position: absolute; right: 0; bottom: calc(25 * var(--m-ap));', 'right: 0;'],
  ['WF-8 the picture takes a laptop\'s height', 'src/styles/iron.css', '@media (min-width: 1600px) and (min-height: 960px) {\n  @container tally', '@media all {\n  @container tally'],
  ['WF-17 a phone\'s Quests is headed twice', 'src/shell/windows/quests.js', "of: FIRST_STEPS.length }) : '', o.now", "of: FIRST_STEPS.length }) : 'Quests', o.now"],
  ['WF-18 a lock is answered over the bag', 'src/shell/windows/inventory/iron-words.js', "(ironOn() ? 'item' : null)", 'null'],
  ['WF-18 a long language\'s second line costs two rows', 'src/shell/windows/inventory/iron.js', '|| tight || second,', '|| tight,'],
  ['WF-17 every bag says the items stay', 'src/shell/windows/all-heroes/heroes.js', 'out && !said ?', 'out ?'],
  ['WF-17 the Analyzer has the hour in rows too', 'src/styles/iron-hud.css', '[data-stat="perHour.goldAndLoot"], [data-stat="perHour.waste"]) { display: none; }', '[data-stat="perHour.none"]) { display: none; }'],
  ['WF-17 a running hunt\'s report repeats the party\'s Stamina', 'src/shell/windows/report-foot.js', "'hidden', !says || live);", "'hidden', !says);"],
  ['WF-5 the bullets are typed', 'src/shell/release-notes.js', "!b && r.startsWith('• ')", 'false'],
];

const g = { guard: 'tests/window-finish.mjs', green: 'the Quest Log opens on what is finished; a stack\'s Item Level and count stand apart; the party\'s worn sets are level; a party setting is one line; Patch Notes are headings and lists', pure, checks, mutants: MUTANTS, companion: {}, judges: { 'WF-14': (over) => pure(over) } };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
