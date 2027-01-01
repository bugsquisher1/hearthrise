#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boss-card.mjs — THE CARD OF A BOSS'S FIRST FALL (?ui=iron): src/shell/boss-moment.js (the door), src/shell/boss-reports.js,
// src/shell/windows/boss-card.js and its sheet
// (Tyler 2026-12-26: "defeating your first boss deserves a little more ceremony. A distinctive victory sound, banner and equipment reveal").
//
//   node tests/boss-card.mjs [--pure] [--mutate] [--shots DIR]
//
//   BC-1  the rarest drop first, gear apart from the rest; on a ground only what is his: a lesser monster's drop is named without a count, if he always drops it
//   BC-2  a fight's rows are the whole fight's or none: one joined halfway says nothing, and his Health is what the fight showed, not his row's
//   BC-3  a hunt that ends with him (the Mill Cellar's Gnawler, a new player's first boss): the card stands first, his name on the banner and each piece of gear in
//         its frame, whole at 1440x810 and 1366x768; no line says the hunt goes on, no first-steps card stands, no timer runs, and its lit View Report closes it and
//         opens the report, once (Tyler 2026-12-30: "doesn't tell me what to do from here")
//   BC-4  the win sounds once, `victory`, however often the card is drawn again; a boss already told, or the switch off, brings no card, no sound, and the report at once
//   BC-5  on a ground whose hunt goes on, the card says so and the hunt runs behind it, its press to a report is not there, and the whole card stands under the
//         health bar of what is being fought; closed, he is never told again
//   BC-6  over a hunt that goes on it closes by itself after 15 seconds on screen, never under the pointer, and he is told no more (play reviews 2026-12-28);
//         a bar along its foot shows the time left, and stands still under the pointer (Tyler 2026-12-30)
//   BC-8  Lord Krell, who waits in his own hall behind a key: his win has the card, his title is claimed on it for nothing and then worn, and a hall left early has none
//   BC-9  Don't Show Again closes it and turns off Settings' own switch, so no boss's card comes again (Tyler 2026-12-30). Before that, a first Rare on it
//         that is still to equip keeps it up, with no timer
//   BC-10 a screen that goes takes its card's Escape with it: nothing of an old screen is kept
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-45 | A boss's first fall - his banner, the gear he dropped, the victory sound once, then the report
// ci-run: node tests/boss-card.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boss-card.mjs --mutate
// mutant-anchors: src/shell/windows/boss-card.js src/shell/boss-reports.js src/styles/boss-card.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate, pushEnvelope } from './_alpha-windows.mjs';
import { waitWin } from './_client-harness.mjs';
import { MONSTERS } from '../src/data/monsters.js';
import { charXpForLevel } from '../src/core/xp.js';

const CARD = 'src/shell/windows/boss-card.js', REPORTS = 'src/shell/boss-reports.js';

async function pure() {
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
  const { dropsOf, gearFirst, shownRows } = await import('../src/shell/windows/boss-card.js');
  const loot = ['bones', 'bronze_helm', 'leather_helmet', 'apprentice_helmet', 'raw_rat_meat'].map((item) => ({ item, count: 3 }));
  const g = gearFirst(dropsOf({ boss: 'gnawler', called: false }, loot));
  ok(g.gear.map((d) => d[0]).sort().join() === 'apprentice_helmet,bronze_helm,leather_helmet', 'BC-1 the Gnawler\'s gear is ' + JSON.stringify(g.gear));
  ok(g.rest.some((d) => d[0] === 'bones' && d[1] === null), 'BC-1 bones from every rat of the hunt are counted as his: ' + JSON.stringify(g.rest));
  const rat = dropsOf({ boss: 'rat_king_called', called: true }, [{ item: 'bones', count: 1 }, { item: 'rat_tail', count: 0 }]);
  ok(JSON.stringify(rat) === '[["bones",1]]', 'BC-1 a hall\'s loot reads ' + JSON.stringify(rat));
  const f = { from: 0, to: 26000, dealt: new Map([[1, 60], [2, 40]]), taken: new Map([[1, 9]]) }, names = new Map([[1, 'Aldric'], [2, 'Maela']]);
  const rows = shownRows(f, names, 100);
  ok(rows.length === 3 && rows[0][2] === '26s' && rows[1][1] === 'Aldric' && rows[1][2] === '60%', 'BC-2 a whole fight reads ' + JSON.stringify(rows));
  ok(shownRows(f, names, 200).length === 0 && shownRows(f, names, 0).length === 0, 'BC-2 half a fight is told as a whole one');
  return fails;
}

const IRON = async (p) => { await p.addInitScript(() => { localStorage.setItem('hr-ui-skin', 'iron'); window.__cues = []; addEventListener('hr-sfx', (e) => { if (e.detail && e.detail.find) window.__cues.push(e.detail.find); }); }); };
const KRELL = Object.fromEntries((MONSTERS.lord_krell.drops || []).slice(0, 3).map((d) => [d.id, 1]));   // what his own table drops
const TALLY = { kills: 9, gold: 20, xp: 200, loot: { bones: 9, bronze_helm: 1, leather_helmet: 1, apprentice_helmet: 1 }, first_kills: ['mill_rat', 'gnawler'] };
const hunting = (boss, hunt) => (e) => { e.hunt = Object.assign({}, e.hunt, { hunt_id: hunt, ended: false, session: Object.assign({}, e.hunt.session, { hunt, tally: Object.assign({}, TALLY, { first_kills: [boss] }) }) }); };
const cellarDone = (e) => {
  e.hunt = Object.assign({}, e.hunt, { hunt_id: 'mill_cellar', ended: true, session: Object.assign({}, e.hunt.session, { hunt: 'mill_cellar', end_reason: 'outgrown', ended_at: e.now, phase: 'ended', tally: TALLY }) });
  /* Level 8: in town the next step (Meadowbrook Thicket) waits to be told, so the card has one to stand alone over (repair 4 cut the Level 7 one, 2026-12-31) */
  const xp = charXpForLevel(8);
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: xp }); e.level = { xp, level: 8, into: 0, need: charXpForLevel(9) - xp };
};
const LOOK = () => {
  const c = document.querySelector('.bc'), up = !!c && !c.hidden && c.getClientRects().length > 0; if (!up) return { up, cues: window.__cues };
  const shown = (e) => e.getClientRects().length > 0, box = (e) => e.getBoundingClientRect(), head = c.querySelector('h3'), cut = [...c.querySelectorAll('h3, li > span, dt, dd > *, .bc-on')].filter(shown).filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent);
  return { up, cues: window.__cues, name: head.textContent, banner: /banners\.png/.test(getComputedStyle(head).backgroundImage), gear: [...c.querySelectorAll('.bc-gear > li')].map((li) => [li.textContent, Math.round(box(li.querySelector('i')).width)]),
    out: [head, c.querySelector('.bc-body'), c.querySelector('.hs-close'), c.querySelector('.bc-off')].filter((e) => box(e).left < 0 || box(e).right > innerWidth || box(e).top < 0 || box(e).bottom > innerHeight).map((e) => e.className || e.tagName),
    next: shown(c.querySelector('.bc-next')), left: shown(c.querySelector('.bc-time')) ? box(c.querySelector('.bc-time > i')).width / box(c.querySelector('.bc-time')).width : null,
    over: (() => { const at = [...document.querySelectorAll('.hi-target')].filter(shown); return Math.round(Math.max(152, ...at.map((x) => box(x).bottom)) - box(c.querySelector('.bc-face')).top); })(), cut, on: shown(c.querySelector('.bc-on')), title: shown(c.querySelector('.bc-title')), coach: [...document.querySelectorAll('.hs-pointer, .hs-coach')].some(shown), report: !!document.querySelector('[data-hs-win="hunt-summary"]:not([hidden])') };
};
/* the Rare his first fall leaves (3641), still to put on (tests/first-rare-card.mjs holds what the card says of it) */
const FIRST_RARE = (session) => ({ sell_left: 0, pieces: [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', base: 'bronze_platelegs', slot: 'pants', rarity: 'rare', traits: [{ id: 'sluice_rush', rank: 1 }], signature: null, il: 1, ground: 'millrace_sewer', depth: 2, found_by: 0, session, at_ms: 1760702390000, worn: null, escrow: null }] });
const CARD_UP = () => { const c = document.querySelector('.bc'); return !!c && !c.hidden; };
/* up to 20 s: on a busy machine the report came after the 4 s this once gave it */
const reportUp = (page) => waitWin(page, 'hunt-summary', 20000).then((x) => x !== false, () => false);

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, () => pure(), async ({ fails, open, shot, runs }) => {
    const ok = (c, m) => { if (!c) fails.push(m); };
    if (runs('BC-3', 'BC-4')) for (const viewport of [{ width: 1440, height: 900 }, { width: 1440, height: 810 }, { width: 1366, height: 768 }]) {
      const tag = viewport.width + 'x' + viewport.height, at = await open({ viewport, shippedFonts: true, before: IRON, mutateEnv: hunting('mill_rat', 'mill_cellar') });
      cellarDone(at.s.env); await pushEnvelope(at.page, at.s);
      ok(await wait(at.page, CARD_UP), 'BC-3 ' + tag + ' the Gnawler fell and no card stands');
      await at.page.waitForTimeout(2200);
      const l = await at.page.evaluate(LOOK); await shot(at.page, 'boss-card-' + tag);
      ok(l.name === 'The Gnawler' && l.banner, 'BC-3 ' + tag + ' his name is on no banner: ' + JSON.stringify([l.name, l.banner]));
      ok(l.gear && l.gear.length === 3 && l.gear.every((x) => x[1] >= 44), 'BC-3 ' + tag + ' the gear he dropped: ' + JSON.stringify(l.gear));
      ok(l.up && !l.out.length && !l.cut.length, 'BC-3 ' + tag + ' outside the screen ' + JSON.stringify(l.out) + ', cut ' + JSON.stringify(l.cut));
      ok(l.up && !l.on && !l.title && !l.coach && !l.report, 'BC-3 ' + tag + ' beside the card: ' + JSON.stringify({ on: l.on, title: l.title, coach: l.coach, report: l.report }));
      await pushEnvelope(at.page, at.s); await at.page.waitForTimeout(600);
      ok(JSON.stringify((await at.page.evaluate(LOOK)).cues) === '["victory"]', 'BC-4 ' + tag + ' the win sounded ' + JSON.stringify(l.cues));
      /* its one press whole, with nothing drawn on it, and no second way to the report beside it (a fresh player 2026-12-31: the hero's name lay on View Report) */
      const lies = await at.page.evaluate(() => { const b = document.querySelector('.bc .bc-next').getBoundingClientRect(); return [...document.querySelectorAll('.hi-medal > *, .ht-bar button')].filter((e) => { const r = e.getBoundingClientRect(), bar = e.closest('.ht-bar'); return getComputedStyle(e).visibility !== 'hidden' && r.width > 0 && (bar || (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)); }).map((e) => e.className + ' ' + (e.textContent || '').trim()); });
      ok(!lies.length, 'BC-3 ' + tag + ' over View Report, or a second way to the report: ' + lies.join(' | '));
      ok(l.next && l.left === null, 'BC-3 ' + tag + ' View Report ' + l.next + ', time left ' + l.left);
      if (l.next) await at.page.click('.bc .bc-next');
      ok(await reportUp(at.page), 'BC-3 ' + tag + ' the card is closed and no report opens');
      ok(!(await at.page.evaluate(CARD_UP)), 'BC-3 ' + tag + ' the card came back over its report');
      await at.ctx.close();
    }
    if (runs('BC-7')) {
      const at = await open({ before: IRON, mutateEnv: hunting('mill_rat', 'mill_cellar') }), REPORT = '[data-hs-win="hunt-summary"]:not([hidden])';
      cellarDone(at.s.env); await pushEnvelope(at.page, at.s);
      ok(await wait(at.page, CARD_UP), 'BC-7 no card stands');
      await at.page.evaluate(() => /** @type {HTMLElement} */ ([...document.querySelectorAll('.ht-bar button')].find((b) => /Report/.test(b.textContent))).click());
      ok(await reportUp(at.page), 'BC-7 Report opens nothing beside the card');
      await at.page.keyboard.press('Escape');
      await at.page.waitForTimeout(500);
      ok(!(await at.page.$(REPORT)), 'BC-7 Escape closes the card under the report, not the report');
      await at.page.waitForTimeout(1500);
      ok(!(await at.page.evaluate(CARD_UP)), 'BC-7 the card stands on over the next step once its report was read');
      ok(!(await at.page.$(REPORT)), 'BC-7 the report that was read and closed opens again');
      await at.ctx.close();
      const own = await open({ before: IRON, mutateEnv: hunting('mill_rat', 'mill_cellar') });
      cellarDone(own.s.env); await pushEnvelope(own.page, own.s);
      ok(await wait(own.page, CARD_UP), 'BC-7 no card stands, alone');
      await own.page.keyboard.press('Escape');
      await own.page.waitForTimeout(1500);
      ok(!(await own.page.evaluate(CARD_UP)) && !(await own.page.$('[data-hs-win="settings"]')), 'BC-7 Escape leaves the card, or opens Settings behind it');
      ok(await own.page.$(REPORT), 'BC-7 the card closed by itself brings no report');
      await own.ctx.close();
    }
    if (runs('BC-8')) for (const [reason, viewport, lang] of [['boss_felled', { width: 1366, height: 768 }], ['boss_felled', { width: 1920, height: 1080 }, 'pl-PL'], ['boss_felled', { width: 1366, height: 768 }, 'pt-BR'], ['left', { width: 1366, height: 768 }]]) {
      const krell = (over) => ({ worn: null, rows: [Object.assign({ id: 'krellsbane', words: 'the Krellsbane', price: 0, kills: 1, have: 1, held: false, worn: false }, over)] }), tag = viewport.width + ' ' + (lang || 'en') + ' ' + reason;
      const at = await open({ viewport, shippedFonts: true, before: async (p) => { await IRON(p); if (lang) await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: hunting('mill_rat', 'krells_hold_hall') });
      at.s.answer = Object.assign({}, at.s.answer, { hr_title_buy: () => { at.s.env.titles = krell({ held: true }); return { ok: true }; }, hr_title_wear: () => { at.s.env.titles = Object.assign(krell({ held: true, worn: true }), { worn: 'krellsbane' }); return { ok: true }; } });
      at.s.env.titles = krell({ have: reason === 'left' ? 0 : 1 });
      at.s.env.hunt = Object.assign({}, at.s.env.hunt, { hunt_id: 'krells_hold_hall', ended: true, session: Object.assign({}, at.s.env.hunt.session, { hunt: 'krells_hold_hall', end_reason: reason, entered_at: new Date(Date.parse(at.s.env.now) - 372000).toISOString(), ended_at: at.s.env.now, phase: 'ended', tally: { kills: 5, gold: 900, xp: 5000, loot: KRELL, first_kills: [] } }) });
      at.s.env.state = Object.assign({}, at.s.env.state, { active_kind: 'idle', active_id: null });
      await pushEnvelope(at.page, at.s);
      if (reason === 'left') { ok(await reportUp(at.page), 'BC-8 a hall left early opens no report'); ok(!(await at.page.evaluate(LOOK)).up, 'BC-8 a hall left early has his card'); await at.ctx.close(); continue; }
      ok(await wait(at.page, CARD_UP), 'BC-8 ' + tag + ' Lord Krell fell and no card stands');
      await at.page.waitForTimeout(2200);
      const l = await at.page.evaluate(LOOK), title = () => at.page.evaluate(() => { const c = document.querySelector('.bc-title'), b = /** @type {HTMLElement} */ (c.querySelector('button')), w = /** @type {HTMLElement} */ (c.querySelector('em')); return [c.querySelector('b').textContent, b.hidden ? '' : b.textContent, w.hidden ? '' : w.textContent, !!c.querySelector('i img')]; });
      await shot(at.page, 'boss-card-krell-' + viewport.width + '-' + (lang || 'en'));
      ok(l.up && l.title && !l.on && !l.report && !l.out.length && !l.cut.length && l.name === (lang === 'pt-BR' ? 'Lorde Krell' : 'Lord Krell'), 'BC-8 ' + tag + ' his card reads ' + JSON.stringify(l));
      if (!lang) {
        ok(JSON.stringify(await title()) === '["Krellsbane","Claim Title","",true]', 'BC-8 his title reads ' + JSON.stringify(await title()));
        for (const next of ['["Krellsbane","Equip Title","",true]', '["Krellsbane","","Equipped",true]']) { await at.page.click('.bc [data-bc="title"]'); await pushEnvelope(at.page, at.s); await at.page.waitForTimeout(700); const now = JSON.stringify(await title()); ok(now === next, 'BC-8 pressed, his title reads ' + now + ', not ' + next); }
        await at.page.click('.bc [data-bc="close"]');
        ok(await reportUp(at.page), 'BC-8 his card is closed and no report opens');
        await shot(at.page, 'boss-card-krell-report');
      }
      await at.ctx.close();
    }
    if (runs('BC-4')) for (const [why, residue] of [['he was told', { bossesTold: ['gnawler'] }], ['the switch is off', { bossReports: { on: false, at: 5 } }]]) {
      const at = await open({ before: IRON, residue, mutateEnv: hunting('mill_rat', 'mill_cellar') });
      cellarDone(at.s.env); await pushEnvelope(at.page, at.s);
      ok(await reportUp(at.page), 'BC-4 ' + why + ', and the report waits');
      const l = await at.page.evaluate(LOOK);
      ok(!l.up && !l.cues.includes('victory'), 'BC-4 ' + why + ', and he is told again');
      await at.ctx.close();
    }
    if (runs('BC-5')) for (const viewport of [{ width: 1911, height: 936 }, { width: 1440, height: 900 }, { width: 1366, height: 768 }]) {
      const at = await open({ viewport, shippedFonts: true, before: IRON, mutateEnv: hunting('rat_king', 'millrace_sewer') });
      /* a fight's own bar, lower than it ever stands: the card opens under it */
      if (viewport.width > 1400) await at.page.evaluate(() => { const b = document.createElement('div'); b.className = 'hi-target'; b.setAttribute('style', 'position:fixed;left:800px;top:120px;width:260px;height:60px'); document.body.appendChild(b); });
      ok(await wait(at.page, CARD_UP), 'BC-5 the Rat King fell on his ground and no card stands');
      await at.page.waitForTimeout(1500);
      const l = await at.page.evaluate(LOOK); await shot(at.page, 'boss-card-ground-' + viewport.width);
      ok(l.over <= 0 && !l.out.length, 'BC-5 ' + viewport.width + ' his head stands ' + l.over + ' px over the health bar being fought, outside ' + JSON.stringify(l.out));
      if (viewport.height > 800) { const cut = await at.page.evaluate(() => Math.round(document.querySelector('.bc-body').getBoundingClientRect().bottom - document.querySelector('.hi-medal .hi-name, .hi-name').getBoundingClientRect().top)); ok(cut < 0, 'BC-5 ' + viewport.width + ' the card stands ' + cut + ' px over the viewed hero\'s name'); }
      ok(l.on && !l.report && !l.next, 'BC-5 the hunt runs on, and the card says ' + JSON.stringify({ on: l.on, report: l.report }));
      if (l.up) await at.page.click('.bc [data-bc="close"]');
      await pushEnvelope(at.page, at.s); await at.page.waitForTimeout(600);
      ok(!(await at.page.evaluate(CARD_UP)), 'BC-5 closed, he is told again');
      ok(!at.errors.some((e) => /pageerror/.test(e)), 'BC-5 the page threw: ' + at.errors.join(' | ').slice(0, 300));
      await at.ctx.close();
    }
    if (runs('BC-6')) {
      const at = await open({ before: IRON, mutateEnv: hunting('rat_king', 'millrace_sewer') }), gone = () => { const c = document.querySelector('.bc'); return !c || c.hidden; };
      ok(await wait(at.page, CARD_UP), 'BC-6 no card stands');
      await at.page.hover('.bc');
      await at.page.waitForTimeout(18000);
      const held = await at.page.evaluate(LOOK);
      ok(!(await at.page.evaluate(gone)), 'BC-6 it closed under the pointer');
      await at.page.mouse.move(2, 400);
      await at.page.waitForTimeout(6000);
      const ran = await at.page.evaluate(LOOK);
      ok(held.left > 0.8 && ran.left < held.left - 0.2 && ran.left > 0, 'BC-6 the time left reads ' + held.left + ' under the pointer, then ' + ran.left);
      ok(await wait(at.page, gone, null, 40000), 'BC-6 the card stands over the fight until it is closed');
      await pushEnvelope(at.page, at.s); await at.page.waitForTimeout(600);
      ok(await at.page.evaluate(gone), 'BC-6 closed by itself, he is told again');
      await at.ctx.close();
    }
    if (runs('BC-9')) {
      const at = await open({ before: IRON, mutateEnv: (e) => { hunting('rat_king', 'millrace_sewer')(e); e.pieces = FIRST_RARE(e.hunt.session_id); } });
      ok(await wait(at.page, CARD_UP), 'BC-9 no card stands');
      await at.page.mouse.move(2, 400);
      await at.page.waitForTimeout(17000);
      const rare = await at.page.evaluate(LOOK);
      ok(rare.up && rare.left === null, 'BC-9 the card took a Rare still to equip with it: ' + JSON.stringify([rare.up, rare.left]));
      await at.page.click('.bc [data-bc="off"]');
      await at.page.waitForTimeout(600);
      ok(!(await at.page.evaluate(CARD_UP)), 'BC-9 Don\'t Show Again leaves the card');
      hunting('gnawler', 'millrace_sewer')(at.s.env); await pushEnvelope(at.page, at.s); await at.page.waitForTimeout(2500);
      ok(!(await at.page.evaluate(CARD_UP)), 'BC-9 the next boss has a card all the same');
      await at.ctx.close();
    }
    if (runs('BC-10')) {
      /* every screen a card ever stood on was kept: 40 changes of hero with one up held 31 MB more (a long session, 2026-12-31). The page draws its screen again here, as a change of hero does */
      const at = await open({ before: async (p) => { await IRON(p); await p.addInitScript(() => { window.__keys = new Set(); const on = document.addEventListener, off = document.removeEventListener;
        document.addEventListener = function (type, fn, o) { if (type === 'keydown') window.__keys.add(fn); return on.call(this, type, fn, o); };
        document.removeEventListener = function (type, fn, o) { if (type === 'keydown') window.__keys.delete(fn); return off.call(this, type, fn, o); }; }); }, mutateEnv: cellarDone }), keys = [];
      for (let i = 0; i < 4; i++) {
        ok(await wait(at.page, CARD_UP), 'BC-10 no card stands on screen ' + i);
        await at.page.waitForTimeout(400);
        keys.push(await at.page.evaluate(() => { document.querySelector('.bc').setAttribute('data-old', ''); return window.__keys.size; }));
        await at.page.evaluate(() => dispatchEvent(new CustomEvent('hr-ui-skin')));
        await wait(at.page, () => !document.querySelector('.bc[data-old]'));
      }
      ok(new Set(keys.slice(1)).size === 1, 'BC-10 each screen drawn again leaves a key of the last one\'s card on the page: ' + keys.join(', '));
      await at.ctx.close();
    }
  });
}

const MUTANTS = [
  ['BC-10 an old screen is kept by its card', REPORTS, 'destroy() { offKey(); }', 'destroy() {}'],
  ['BC-9 the timer takes a Rare still to equip', REPORTS, '!up.over && !CARD.body.waitsFor(el)', '!up.over'],
  ['BC-9 Don\'t Show Again only closes it', CARD, 'setSwitch(heroesOf(ctx), BOSS_KILL_REPORTS, false, serverNowOf(ctx.character)); return true;', 'return true;'],
  ['BC-3 no press to the report', CARD, "prop($('.bc-next'), 'hidden', !up.over || ", "prop($('.bc-next'), 'hidden', true || "],
  ['BC-5 his head stands on the health bar', CARD, 'if (low > 0)', 'if (false)'],
  ['BC-5 it opens where the next health bar comes', 'src/styles/boss-card.css', '.bc.is-out { top: 160px; }', '.bc.is-out { top: 116px; }'],
  ['BC-6 the time left never runs', REPORTS, 'Math.min(1, shown / STAYS_MS)', '0'],
  ['BC-8 only a called boss has a card', REPORTS, "const call = run.reason === 'boss_felled' ? roomOfHunt(run.hunt) : null", "const call = run.reason === 'boss_felled' && roomOfHunt(run.hunt)?.kind === 'call' ? roomOfHunt(run.hunt) : null"],
  ['BC-8 the card of a hall says no title', CARD, 'const id = call && titleOfCall(call), step', "const id = call && call.kind === 'call' && titleOfCall(call), step"],
  ['BC-3 a hunt that ends with him has no card', REPORTS, "|| (run.reason === 'outgrown' && run.forfeit !== true)", ''],
  ['BC-3 the report opens over the card', REPORTS, 'held = !!now && now.over;', 'held = false;'],
  ['BC-3 the card says an ended hunt goes on', CARD, "prop($('.bc-on'), 'hidden', up.last || rare);", "prop($('.bc-on'), 'hidden', up.called);"],
  ['BC-3 the name hangs on no banner', 'src/styles/boss-card.css', "url('../../assets/ui/iron/social/banners.png') 0 -75px", 'none 0 -75px'],
  ['BC-3 a first-steps card stands beside it', 'src/session/boss-hold.js', ' || (cs && CARDS.has(cs))', ''],
  ['BC-3 a row with no title is drawn', 'src/styles/boss-card.css', '.bc :is(.bc-title, ul,', '.bc :is(ul,'],
  ['BC-4 the win sounds at every tick', REPORTS, 'if (el.hidden || told !== up.boss)', 'if (true)'],
  ['BC-4 the win is silent', REPORTS, "detail: { find: 'victory' }", 'detail: {}'],
  ['BC-7 Escape opens Settings behind the card', REPORTS, 'if (!esc || e.defaultPrevented', 'if (true || e.defaultPrevented'],
  ['BC-7 Escape takes the card from under the report', REPORTS, "|| [...ctx.doc.querySelectorAll('.hs-win:not(.is-home):not(.is-leaving)')].some((w) => w.getClientRects().length)", ''],
  ['BC-6 the card covers the fight until it is closed', REPORTS, 'shown >= STAYS_MS || ', ''],
  ['BC-6 it closes under the pointer', REPORTS, " && !el.matches(':hover')", ''],
  ['BC-7 the card outstays its report', REPORTS, ' || (up.over && !up.called && !CARD.body.waitsFor(el) && summaryDone(cs, up.run.id))', ''],
  ['BC-7 a report read beside the card comes back', REPORTS, 'if (!seen || !summaryDone(ctx.character, seen.run.id)) open();', 'open();'],
  ['BC-5 a closed card comes back', REPORTS, "cs.setResidue('bossesTold'", "void ('bossesTold'"],
];

const g = { guard: 'tests/boss-card.mjs', green: 'a boss\'s first fall: his banner, the gear he dropped, the victory sound once, then the report; the Gnawler\'s too', pure, checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
