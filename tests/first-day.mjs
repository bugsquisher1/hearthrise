#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/first-day.mjs — WHAT A NEW HERO IS TOLD ON ITS FIRST THREE DAYS, AND WHEN (Tyler 2026-12-25: the first day; blind newcomers played it that day).
//
// The real modules, no browser and no database. Each arm is a place where a newcomer was lost:
//   FD-HOME    the Hunt Report after the Cellar leads home (cooking, Talents and the first task stand there), never straight to The Sewer; not with
//              the tips off, not while it still offers recruits, not once the Sewer was hunted; the report then hides its own way to a ground
//   FD-ROOMS   every weapon a hero can start with is asked, in the Cellar's fourth and fifth rooms, for an ability that weapon has at Level 1; the
//              interrupt interrupts; the card names it, rings a slot, stands at its own door only, and goes once the bar answers
//   FD-REST    a hero that stands at a lesson's door goes on with a full mana bar, however much it spent on the way (a Staff, on the real engine)
//   FD-STEPS   what a thing is comes before the first press on it (Tyler 2026-12-25: "step. by. step."): every page belongs to a card, has its title and
//              words, and is read once with a Next press; the welcome has no ring and the tutorial its own button; one said over the World waits
//              for the window over it. The Mill Cellar is the tutorial's: Hunts tags it and never recommends it
//   FD-REPLAY  past the Mill Cellar's Levels its row plays the tutorial's pages again, first to last, and ends (Tyler 2026-12-25)
//   FD-TALENT  the hunt waits at the second room's door for as long as the first Talent Point is unspent, and goes on once it is
//   FD-LONE    a lone hero's last room, once cleared, stays empty for ten seconds: the report opens on it, not on spiders coming back (the real engine)
//   FD-BOSS    a boss whose death ends the hunt: the browser looks for that end at once, his loot is seen before the report, and no tip stands over it
//   FD-TASK    Hunts opens on the ground of a task that is held and unfinished, inside its Levels; the player's coach and a death come before it
//   FD-UNLOCK  the next ground or the Tower, and the next ability, are the nearest ones ahead, and what opened is what the hunt's Levels opened
//   FD-CARDS   Mana, party gear, the Rat King's call, Bold and what a Seal is: each at its own moment and not a moment before
//
//   node tests/first-day.mjs            the guard
//   node tests/first-day.mjs --mutate   each planted defect must turn its own arm red
//
// ci-step: client-guards-4 | First day - what a new hero is told on days one to three, and when
// ci-run: node tests/first-day.mjs
// ci-run: node tools/mutant-gate.mjs node tests/first-day.mjs --mutate
// mutant-anchors: src/shell/iron-steps.js src/shell/windows/report-stage.js src/data/cellar-lessons.js src/data/hunt-tutorial.js src/session/tally-sections.js
// mutant-anchors: src/core/hunt/pull-cycle.js src/core/hunt-spawn.js src/shell/coach-pages.js src/shell/coach-replay.js src/shell/hunt-list.js src/shell/next-unlock.js src/shell/windows/report-side.js src/session/boss-hold.js src/session/live-link.js src/hunt-view/hero-roster.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function rules(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const T = await imp('src/data/hunt-tutorial.js'), { ABILITIES } = await imp('src/data/abilities.js'), { HUNT_INDEX } = await imp('src/data/hunts.js');
  const fails = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const is = (arm, what, got, want) => { if (!same(got, want)) fails.push(arm + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const card = (id) => T.HUNT_TUTORIAL.find((c) => c.id === id);
  /* the card these facts raise when every other one was already told, as the player reads it */
  const only = (id, f) => { const facts = { read: new Set(), hid: new Set(T.HUNT_TUTORIAL.map((c) => c.id).filter((x) => x !== id)), ...f }, c = T.currentCard(facts); return c && c.id === id ? T.cardFor(c, facts) : null; };

  /* FD-HOME */
  {
    const I = await imp('src/shell/iron-steps.js');
    const env = { hunt_bests: { min_ms: 600000, grounds: { mill_cellar: { solo: { xp_h: 1, balance_h: 1 } } } } };
    const ctx = { character: { read: (k) => env[k], record: { data: env, residue: {} } } };
    const step = (id, tips = true) => { const s = I.reportStep(ctx, id && card(id), tips); return s && s.title; };
    is('FD-HOME', 'the report after the Cellar, no step held yet,', step(null), 'Next: Havora');
    is('FD-HOME', 'the report over a card that is no step', step('to_the_cellar'), 'Next: Havora');
    is('FD-HOME', 'the report with Talent Points to spend', step('talent_point'), 'Next: Talents');
    is('FD-HOME', 'the report with the tips off', step(null, false), null);
    env.recruits = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
    is('FD-HOME', 'the report that still offers recruits', step(null), null);
    delete env.recruits;
    env.hunt_bests.grounds.millrace_sewer = { solo: { xp_h: 1, balance_h: 1 } };
    is('FD-HOME', 'the report once The Sewer was hunted', step(null), null);
    /* the drawing itself is the browser's; this holds the one line that takes the report's own way to a ground away */
    if (!/const step = [^\n]*reportStep\(ctx, heldCard\(ctx\), tipsOn\(ctx\)\)[^\n]*\n\s*if \(step\) \{ way\.lead = false; way\.ground = null; \}/.test(readFileSync(join(base, 'src/shell/windows/report-stage.js'), 'utf8').replace(/\r\n/g, '\n')))
      fails.push('FD-HOME the report that leads home still leads to a ground (report-stage.js)');
  }

  /* FD-ROOMS */
  {
    const { WEAPON_LESSONS } = await imp('src/data/cellar-lessons.js'), { STARTER_SETS } = await imp('src/data/start-kit.js'), { ITEMS } = await imp('src/data/items.js'), { roleKeyOf, disciplineOf } = await imp('src/data/hunt-roles.js');
    /* each set's weapons, held as a new hero holds them (the shield beside the one-hand ones; the ranger may take up the crossbow) */
    const starts = new Map(Object.entries(STARTER_SETS).map(([set, ids]) => {
      const off = ids.map((id) => ITEMS[id]).find((x) => x.slot !== 'weapon') || null;
      return [set, [...new Set(ids.map((id) => ITEMS[id]).filter((x) => x.slot === 'weapon').map((x) => disciplineOf(roleKeyOf(x, off))))]];
    }));
    is('FD-ROOMS', 'CONTROL: the ways to start', [starts.size, [...starts.values()].flat()], [9, ['shield', 'dual_axe', 'club', 'destruction', 'ranged', 'crossbow', 'restoration', 'javelin', 'scythe', 'grimoire']]);
    const slot = (id, conditions = []) => ({ type: 'ability', id, conditions, enabled: true, usable: true, count: null });
    const food = { type: 'consume', id: 'cooked_shrimp', conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], enabled: true, usable: true, count: 150 };
    const wind = { metric: 'target_winding_up', op: 'eq', value: true };
    for (const [set, ds] of starts) for (const d of ds) {
      const row = WEAPON_LESSONS[d], who = set + ' (' + d + ')';
      if (!row) { fails.push('FD-ROOMS ' + who + ' has no lessons'); continue; }
      for (const [part, id] of Object.entries(row)) {
        const a = ABILITIES[id];
        if (!a || a.active === false || !a.disciplines.includes(d)) fails.push('FD-ROOMS ' + who + ' is asked for ' + id + ' (' + part + '), which that weapon has not');
        else if ((a.unlock || 1) > 1) fails.push('FD-ROOMS ' + who + ' is asked for ' + a.n + ' at Level 1, locked until ' + a.unlock);
      }
      if (ABILITIES[row.stop] && !(ABILITIES[row.stop].interrupts === true)) fails.push('FD-ROOMS ' + who + ' is told ' + ABILITIES[row.stop].n + ' can interrupt the Gnawler, and it cannot');
      const at = (more) => ({ charLevel: 2, levelXp: 50, huntId: 'mill_cellar', sessionId: 'fd', inParty: false, name: 'Wren', self: 0, discipline: d, skillXp: {}, huntMs: 40000, upgrades: [],
        door: 'crowd', read: new Set(), slots: [slot(row.start), food, null], ...more });
      const crowd = only('cellar_crowd', at()), n = (id) => ABILITIES[id].n;
      if (!crowd || !crowd.text.includes(n(row.crowd)) || crowd.barSlot !== 2) fails.push('FD-ROOMS ' + who + ': the crowd room\'s card reads ' + JSON.stringify(crowd && [crowd.text, crowd.barSlot]));
      if (only('cellar_crowd', at({ slots: [slot(row.start), food, slot(row.crowd)] }))) fails.push('FD-ROOMS ' + who + ': the crowd room\'s card stands over a bar that answers it');
      const full = [slot(row.start), food, slot(row.crowd), ...(row.stop === row.crowd ? [] : [null])], boss = (more) => at({ door: 'interrupt', inParty: true, ...more }), stop = only('cellar_interrupt', boss({ slots: full }));
      if (!stop || !stop.text.includes(n(row.stop)) || !Number.isInteger(stop.barSlot) || stop.needs !== 'target_winding_up')
        fails.push('FD-ROOMS ' + who + ': the Gnawler\'s card reads ' + JSON.stringify(stop && [stop.text, stop.textIn, stop.barSlot]));
      if (only('cellar_interrupt', boss({ slots: [slot(row.start), food, slot(row.crowd), slot(row.stop, [wind])] }))) fails.push('FD-ROOMS ' + who + ': the Gnawler\'s card stands over an interrupt that waits for the wind-up');
      /* said at its own door and nowhere else (Tyler 2026-12-25): not in the fight, not at another door */
      if (only('cellar_crowd', at({ door: null })) || only('cellar_crowd', at({ door: 'interrupt' })) || only('cellar_interrupt', boss({ door: null, slots: full }))) fails.push('FD-ROOMS ' + who + ': a room\'s card shows away from its door');
    }
  }

  /* FD-REST */
  {
    const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs'), play = await loadPlay(base);
    const bar = [{ id: 's1', action: { type: 'ability', id: 'greater_mend' }, conditions: [{ metric: 'ally_hp_pct', op: 'lt', value: 95, subject: 'lowest' }], join: 'and' }];
    let least = Infinity, doors = 0, low = false;
    play.run('mill_cellar', 1, ['healer'], { spanMs: 120000, windowMs: 1000, equipment: { weapon: 'practice_staff' }, bar: () => structuredClone(bar), start: () => ({ levelXp: 0, skills: { melee: 0, ranged: 0, magic: 0, defense: 0 } }), dropEnded: true, plan: { risk: 'steady', danger: 0 }, gold: 3200,
      onWindow: (x) => {
        const w = typeof x.world === 'string' ? JSON.parse(x.world) : x.world, h = w && w.u.find((u) => u[1] === 'hero');
        if (!h) return;
        if (h[38] < h[39] / 2) low = true;
        if (w.w[7] === 'regroup' && w.w[9] > 5000 && low) { doors += 1; least = Math.min(least, Math.round((100 * h[38]) / h[39])); }
      } });
    is('FD-REST', 'CONTROL: a healer low on mana stands at a door', low && doors > 0, true);
    is('FD-REST', 'its mana there, percent', least, 100);
  }

  /* FD-STEPS */
  {
    const P = await imp('src/shell/coach-pages.js'), { PAGES } = await imp('src/data/tutorial-pages.js'), { t } = await imp('src/render/player-text.js'), H = await imp('src/shell/hunt-list.js');
    const ctx = (open = []) => ({ character: { read: () => null, record: { data: {}, residue: {} } }, doc: { querySelectorAll: () => [{ getClientRects: () => [1] }], querySelector: () => null }, wm: { rows: () => [], openIds: () => open } });
    for (const [id, pages] of Object.entries(PAGES)) {
      if (!card(id)) { fails.push('FD-STEPS pages for a card that is none: ' + id); continue; }
      for (const p of pages) for (const k of ['pg_' + p.id + '_t', 'pg_' + p.id]) { const s = t('coach.' + k, { skill: 'Stagger' }); if (!s || /coach\.|[{}]/.test(s) || s.length > 110) fails.push('FD-STEPS ' + k + ' reads ' + JSON.stringify(s)); }
    }
    const c = ctx(), first = card('to_the_cellar'), seen = [];
    for (let i = 0; i < 9; i++) { const x = P.pagedCard(c, first); if (!x.page) { seen.push(x.start); break; } seen.push(x.page); P.turnPage(c, x); }
    is('FD-STEPS', 'the first screen, page by page, to the tutorial\'s button', seen, ['welcome', 'your_part', 'mill_cellar']);
    is('FD-STEPS', 'a page about the World with a window over it', P.pagedCard(ctx(['hunt-summary']), card('cook_first')).page || null, null);
    is('FD-STEPS', 'the foot of a page and of the button', [/coach-got/.test(P.stepFoot({ page: 'welcome', got: 'Next' })), /coach-start/.test(P.stepFoot(P.pagedCard(c, first)))], [true, true]);
    const rows = H.huntRows(), cellar = rows.find((r) => r.hunt === 'mill_cellar'), pays = Object.fromEntries(rows.map((r) => [r.hunt, r.hunt === 'mill_cellar' ? 1000 : 1]));
    is('FD-STEPS', 'the Mill Cellar in Hunts: its tag, and whether it is recommended where it pays most', [H.adviceTag(cellar, null, null), H.recommendation([1], rows, pays).row.hunt === 'mill_cellar'], ['Tutorial', false]);
  }

  /* FD-REPLAY */
  {
    const R = await imp('src/shell/coach-replay.js'), { PAGES } = await imp('src/data/tutorial-pages.js'), said = Object.values(PAGES).flat().map((p) => p.id);
    const cs = { read: () => undefined, record: { data: {}, residue: {} } }, open = ['hunts'], ctx = { character: cs, wm: { rows: () => [], openIds: () => open.slice(), close: (id) => open.splice(open.indexOf(id), 1) } };
    is('FD-REPLAY', 'who is offered the tutorial again', [R.canReplay(ctx, { tutorial: true }, [{}]), R.canReplay(ctx, { tutorial: true }, []), R.canReplay(ctx, { tutorial: false }, [{}])], [true, false, false]);
    is('FD-REPLAY', 'a page before the press', R.replayCard(ctx), null);
    R.startReplay(ctx);
    const read = [], ids = new Set();   // each page its own card: under one id the box kept the first page on screen (played 2026-12-25)
    for (let c = R.replayCard(ctx); c && read.length < 40; c = R.replayCard(ctx)) { read.push(c.page); ids.add(c.id); if (!c.text || /\{/.test(c.text)) fails.push('FD-REPLAY the page ' + c.page + ' reads ' + c.text); R.replayPress(ctx, 'coach-got'); }
    is('FD-REPLAY', 'the pages, first to last, then none', [read, read.every((id) => said.includes(id)), open, ids.size], [[...R.REPLAY], true, [], R.REPLAY.length]);
    R.startReplay(ctx); R.replayPress(ctx, 'coach-close');
    is('FD-REPLAY', 'End Tutorial', R.replayCard(ctx), null);
  }

  /* FD-TALENT */
  {
    const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs'), play = await loadPlay(base);
    const act = (id, conditions = [], type = 'ability') => ({ id, action: { type, id }, conditions, join: 'and' });
    const bar = [act('crack_plate'), act('turning_cut'), act('cooked_shrimp', [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], 'consume')];
    const waited = (roads) => { let ms = 0, on = false;
      play.run('mill_cellar', 1, ['melee_dps'], { spanMs: 90000, windowMs: 1000, equipment: { weapon: 'practice_club' }, bar: () => structuredClone(bar), learned: () => roads, start: () => ({ levelXp: 0, skills: { melee: 0, ranged: 0, magic: 0, defense: 0 } }), dropEnded: true, plan: { risk: 'steady', danger: 0 }, gold: 0,
        onWindow: (x) => { const w = typeof x.world === 'string' ? JSON.parse(x.world) : x.world; if (!w) return; if (w.w[7] === 'regroup' && w.w[8] === 0 && w.w[9] > 5000) ms += 1000; if (w.w[8] > 0) on = true; } });
      return [ms >= 30000, on]; };
    is('FD-TALENT', 'a hero with its first point unspent: waits at the door, went on', waited({ auto: false, weapons: {}, hearth: {}, favored: null }), [true, false]);
    is('FD-TALENT', 'a hero that follows a Road: waits at the door, went on', waited({ auto: true, weapons: {}, hearth: {}, favored: null }), [false, true]);
  }

  /* FD-BOSS */
  {
    const H = await imp('src/session/boss-hold.js'), P = await imp('src/shell/coach-pages.js'), { LiveLink } = await imp('src/session/live-link.js'), { SHOW_MS, END_MS, OPENS_MS } = H.BOSS_HOLD;
    const cs = (hunt) => ({ read: (k) => (k === 'hunt' ? hunt : null) }), over = { session_id: 's1', hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown' } }, T0 = 1e12;
    const at = (hunt, ended, seen = ended) => { const c = cs(hunt); H.noteBossFell(c, 's1', T0); H.noteBossFell(c, 's1', T0 + seen); return H.bossHoldLeft(c, T0 + ended); };
    is('FD-BOSS', 'his end a second after his fall, and long after', [at(over, 1000), at(over, 20000)], [SHOW_MS - 1000, END_MS]);
    is('FD-BOSS', 'a hunt still on, one that ended in a death, one last drawn long before', [at({ ...over, ended: false }, 1000), at({ ...over, session: { end_reason: 'died' } }, 1000), at(over, 20000, 1000)], [0, 0, 0]);
    const c = cs(over); H.noteBossFell(c, 's1', T0); H.bossHoldLeft(c, T0);
    is('FD-BOSS', 'the next step while his loot falls, as the report opens, and after', [SHOW_MS - 1, SHOW_MS + OPENS_MS - 1, SHOW_MS + OPENS_MS].map((ms) => H.bossEnding(c, T0 + ms)), [true, true, false]);
    const now = Date.now(), d = cs(over); H.noteBossFell(d, 's1', now); H.bossHoldLeft(d, now);
    is('FD-BOSS', 'a card over his loot', P.pagedCard({ character: d, doc: { querySelector: () => null }, wm: { rows: () => [], openIds: () => [] } }, card('cook_first')), null);
    const roster = (await imp('src/hunt-view/hero-roster.js')).createRoster(), look = (viewed) => roster({ viewed, units: new Map(), heroes: new Map(), people: new Map() }).viewed;
    is('FD-BOSS', 'the hero drawn before the hunt has units, in it, and while it is held over', [look(null), look(3), look(null)], [null, 3, 3]);
    /* the browser looks for the hunt's end as soon as his death is saved, where his death ends it */
    const link = (ends) => { const l = Object.assign(Object.create(LiveLink.prototype), { engine: { endsOnBoss: () => ends }, settledToMs: T0 + 5, _boss: T0, _bossN: 1, _bossLook: true, _end: null, want: false, _tries: 4, _endN: 0, failure: null }); l._settledBoss(true, {}); return [l._boss, l._end, l.want]; };
    is('FD-BOSS', 'his saved death where it ends the hunt, and where it does not', [link(true), link(false)], [[null, T0 + 6, true], [null, null, false]]);
    /* a rat that outlived him: his save came first, and the empty room asks for the end by itself, once */
    const after = (over) => { let clear = false, asks = 0; const l = Object.assign(Object.create(LiveLink.prototype), { engine: { running: () => true, end: () => null, bossFell: () => null, endsOnBoss: () => clear }, _tl: { serverNowAt: (ms) => ms }, _advance: () => 0, _noteDry() {}, settledToMs: T0 + 5, _bossNoted: T0, _bossOver: null, _boss: null, _end: null, want: false, _tries: 4, _endN: 0, failure: null, _asked: () => asks++ }, over);
      l.advance(T0 + 1000); const before = asks; clear = true; l.advance(T0 + 2000); const far = l._end; l._end = null; l.advance(T0 + 3000); return [before, asks, far !== null && far > T0 + 2000, l._tries]; };
    is('FD-BOSS', 'the last rat after his save, his death still unsaved, and no boss', [after({}), after({ _boss: T0 }), after({ _bossNoted: null })], [[0, 1, true, 0], [0, 0, false, 4], [0, 0, false, 4]]);
  }

  /* FD-LONE */
  {
    const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs'), play = await loadPlay(base), { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
    const act = (id, conditions = [], type = 'ability') => ({ id, action: { type, id }, conditions, join: 'and' }), last = HUNT_GROUNDS.mill_cellar.partyRoom - 1;
    const bar = [act('crack_plate'), act('turning_cut'), act('cooked_shrimp', [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], 'consume')];
    let rest = 0;
    play.run('mill_cellar', 1, ['melee_dps'], { spanMs: 90000, windowMs: 1000, equipment: { weapon: 'practice_club' }, bar: () => structuredClone(bar), start: () => ({ levelXp: 0, skills: { melee: 0, ranged: 0, magic: 0, defense: 0 } }), dropEnded: true, plan: { risk: 'steady', danger: 0 }, gold: 0,
      onWindow: (x) => { const w = typeof x.world === 'string' ? JSON.parse(x.world) : x.world; if (w && w.w[7] === 'regroup' && w.w[8] === last) rest = Math.max(rest, w.w[9]); } });
    is('FD-LONE', 'the last room rests half a minute once cleared (' + rest + ' ms)', rest >= 30000, true);
    /* a party's one Gnawler, watched (a save each 10 s) and with the browser closed: the hunt ends on the kill's own save, no second one stands up */
    const stops = [act('crack_plate'), act('stagger', [{ metric: 'target_winding_up', op: 'eq', value: true }]), act('cooked_shrimp', [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], 'consume')];
    for (const windowMs of [10000, 30000]) {
      let fell = 0;
      const r = play.run('mill_cellar', 5, ['tank', 'melee_dps', 'healer', 'ranger'], { spanMs: 300000, windowMs, equipment: { weapon: 'practice_club' }, bar: () => structuredClone(stops), dropEnded: true, plan: { risk: 'steady', danger: 0 }, gold: 1000,
        onWindow: (x) => { const w = typeof x.world === 'string' ? JSON.parse(x.world) : x.world; if (w && w.w[7] === 'regroup' && w.w[8] === last + 1 && w.w[10]) fell++; } });
      is('FD-LONE', 'a party\'s hunt with a save each ' + windowMs / 1000 + ' s: Gnawlers killed, saves with him down before the way home', [r.killsBy.gnawler, fell <= 1, r.totals.ended.length], [1, true, 4]);
    }
    /* two friends who team up before either is done with the Cellar are taught it from the first room; a party at its exit Level goes to the Gnawler */
    const startsAt = (L) => { let at = null; play.run('mill_cellar', L, ['tank', 'ranger'], { spanMs: 1000, windowMs: 1000, plan: { risk: 'steady', danger: 0 }, onWindow: (x) => { if (at === null) at = (typeof x.world === 'string' ? JSON.parse(x.world) : x.world).w[8]; } }); return at; };
    is('FD-LONE', 'the room two heroes start in at Levels 1 and 1, 5 and 4, 5 and 5', [[1, 1], [5, 4], [5, 5]].map(startsAt), [0, 0, last + 1]);
  }

  /* FD-TASK */
  {
    const { taskGround } = await imp('src/session/tally-sections.js'), HL = await imp('src/shell/hunt-list.js');
    const list = ['mill_cellar', 'millrace_sewer', 'wickstead_road'].map((id) => HUNT_INDEX[id]).filter(Boolean).map((h) => ({ hunt: h.id, band: h.band, endsAt: h.id === 'mill_cellar' ? 5 : null }));
    const sewer = list.find((r) => r.hunt === 'millrace_sewer'), lv = sewer.band[0], tally = (done, hunt = 'millrace_sewer') => ({ held: [{ hunt, hunts: [hunt], done }] });
    is('FD-TASK', 'a task held in The Sewer', taskGround(tally(false), list, lv), 'millrace_sewer');
    is('FD-TASK', 'a finished one', taskGround(tally(true), list, lv), null);
    is('FD-TASK', 'one under the ground\'s Levels', taskGround(tally(false), list, lv - 1), null);
    is('FD-TASK', 'one past the ground\'s Levels', taskGround(tally(false), list, sewer.band[1] + 1), null);
    is('FD-TASK', 'no tally yet', taskGround(null, list, lv), null);
    const rec = { row: list[0], levels: [4] }, pick = (last, coach, tasked) => HL.openingPick(rec, list, last, coach, 4, tasked).hunt;
    is('FD-TASK', 'the ground Hunts opens on with a task', pick(null, null, 'millrace_sewer'), 'millrace_sewer');
    is('FD-TASK', 'the same with no task', pick(null, null, null), 'mill_cellar');
    is('FD-TASK', 'the same after a death', pick({ huntId: 'mill_cellar', endReason: 'died' }, null, 'millrace_sewer'), 'mill_cellar');
    is('FD-TASK', 'the same with the coach on the Cellar', pick(null, 'mill_cellar', 'millrace_sewer'), 'mill_cellar');
  }

  /* FD-UNLOCK */
  {
    const U = await imp('src/shell/next-unlock.js'), { TOWER_RULES } = await imp('src/data/tower.js'), { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
    const floors = [...new Set(Object.values(HUNT_GROUNDS).map((g) => g.hunt))].map((id) => HUNT_INDEX[id]).filter((h) => h && h.staged !== true).map((h) => h.band[0]).concat([TOWER_RULES.minLevel]);
    for (let lv = 1; lv <= 60; lv++) {
      const ahead = floors.filter((x) => x > lv), p = U.nextPlace(lv);
      if ((p ? p.level : null) !== (ahead.length ? Math.min(...ahead) : null)) { fails.push('FD-UNLOCK the next place at Level ' + lv + ' reads ' + JSON.stringify(p)); break; }
    }
    is('FD-UNLOCK', 'the next place with no Level read', U.nextPlace(null), null);
    const opened = U.placesOpened(TOWER_RULES.minLevel - 1, TOWER_RULES.minLevel);
    is('FD-UNLOCK', 'a hunt that reached the Tower\'s Level', opened.length > 0 && opened.every((p) => p.level === TOWER_RULES.minLevel), true);
    is('FD-UNLOCK', 'a hunt that gained no Level', U.placesOpened(9, 9), []);
    const many = U.placesOpened(1, 30).map((p) => p.level);
    is('FD-UNLOCK', 'the highest place first', many, [...many].sort((a, b) => b - a));
  }

  /* FD-CARDS */
  {
    const drink = { type: 'consume', id: 'thin_turnip_juice', store: null, conditions: [{ metric: 'self_mana_pct', op: 'lt', value: 30 }], enabled: true, usable: true, count: null };
    const hunt = { charLevel: 5, huntId: 'millrace_sewer', sessionId: 'fd', inParty: false, discipline: 'destruction', slots: [drink, null], store: [{ id: 'thin_turnip_juice', price: 3 }] };
    const drank = (n) => ({ ...hunt, supplies: n ? [{ item: 'thin_turnip_juice', source: 'store', count: n }] : [] });
    const mana = only('first_drink', drank(1));
    if (!mana || !/\bmana\b/i.test(mana.text)) fails.push('FD-CARDS Mana, with a drink just drunk, reads ' + JSON.stringify(mana && mana.text));
    if (only('first_drink', drank(0))) fails.push('FD-CARDS Mana is told before the hero drank');
    const town = { charLevel: 20, huntId: null, inParty: true, self: 0, slots: [], visited: new Set(['mill_cellar', 'millrace_sewer']) };
    const row = (id, on, offs) => {
      const c = only(id, { ...town, ...on });
      if (!c || !c.text || c.text === c.title) fails.push('FD-CARDS ' + id + ' at its moment reads ' + JSON.stringify(c && c.text));
      for (const [why, off] of offs) if (only(id, { ...town, ...on, ...off })) fails.push('FD-CARDS ' + id + ' shows ' + why);
    };
    row('party_outfit', { outfit: { pieces: 3, total: 900 } }, [['for two pieces', { outfit: { pieces: 2, total: 900 } }], ['with nothing priced', { outfit: null }], ['during a hunt', { huntId: 'millrace_sewer' }]]);
    row('king_call', { kingCall: { ok: true, need: 10 } }, [['before his wins open it', { kingCall: { ok: false, need: 10 } }], ['with the server silent', { kingCall: null }], ['at Level 17', { charLevel: 17 }],
      ['to a lone hero', { inParty: false }], ['during a hunt', { huntId: 'millrace_sewer' }]]);
    row('bold_choice', { charLevel: 24, floored: 'millrace_sewer', danger: { risk: 'steady' } }, [['before Depth 20 was held', { floored: '' }], ['with the server silent', { floored: null }],
      ['to a party already on Bold', { danger: { risk: 'bold' } }], ['at Level 20', { charLevel: 20 }], ['to a lone hero', { inParty: false }]]);
    const { sealsSaid } = await imp('src/shell/windows/report-side.js'), sec = (n) => ({ pieces: Array.from({ length: n }, () => ({})) });
    is('FD-CARDS', 'what a Seal is, said with one waiting, none waiting, three opened, four opened, no section', [sealsSaid(1, sec(0)), sealsSaid(0, sec(0)), sealsSaid(1, sec(3)), sealsSaid(1, sec(4)), sealsSaid(1, null)], [true, false, true, false, false]);
  }
  return fails;
}

const MUTANTS = [
  ['a tip stands over the boss\'s loot', 'src/shell/coach-pages.js', 'bossEnding(ctx.character, Date.now())', 'false', 'FD-BOSS'],
  ['the hero stands at the entrance again while the loot falls', 'src/hunt-view/hero-roster.js', 'else read.viewed = mine;', '', 'FD-BOSS'],
  ['the report covers the boss\'s loot', 'src/session/boss-hold.js', 'Math.max(s.first + BOSS_HOLD.SHOW_MS, at + BOSS_HOLD.END_MS)', 'at', 'FD-BOSS'],
  ['the end his death brings waits for the next poll', 'src/session/live-link.js', 'this.engine.endsOnBoss()) {', 'false) {', 'FD-BOSS'],
  ['the end waits for the poll when a rat outlives him', 'src/session/live-link.js', 'this._noteBossEnd(now);\n', '\n', 'FD-BOSS'],
  ['the replay never ends', 'src/shell/coach-replay.js', 'else AT.delete(ctx.character);', '', 'FD-REPLAY'],
  ['the hunt walks past an unspent first point', 'src/core/hunt/pull-cycle.js', 'return !pointWaits(h, k);', 'return true;', 'FD-TALENT'],
  ['a page stands over a window it is not about', 'src/shell/coach-pages.js', '(!win && top)', 'false', 'FD-STEPS'],
  ['the tutorial is recommended', 'src/shell/hunt-list.js', '!r.tutorial && pays && Object', 'pays && Object', 'FD-STEPS'],
  ['a page is never read', 'src/shell/coach-pages.js', 'TURNED.get(cs).add(card.page);', '', 'FD-STEPS'],
  ['the report sends a new party on to The Sewer', 'src/shell/iron-steps.js', ": { title: t('early.gs_next_home'), text: t('early.gs_report_home') };", ': null;', 'FD-HOME'],
  ['the report leads home over the recruits it offers', 'src/shell/iron-steps.js', '|| !reportWaits(ctx) || (card', '|| (card', 'FD-HOME'],
  ['the report that leads home keeps its way to a ground', 'src/shell/windows/report-stage.js', 'if (step) { way.lead = false; way.ground = null; }', '', 'FD-HOME'],
  ['the scythe is asked for the club\'s Sweeping Blow', 'src/data/cellar-lessons.js', "scythe: row('reap', 'full_circle', 'long_cut')", "scythe: row('reap', 'turning_cut', 'long_cut')", 'FD-ROOMS'],
  ['the bow is told a shot interrupts that does not', 'src/data/cellar-lessons.js', "'flame_volley', 'precision_shot')", "'flame_volley', 'hunters_mark')", 'FD-ROOMS'],
  ['a room\'s card shows away from its door', 'src/data/hunt-tutorial.js', 'at_door: (p, f) => f.door === p.lesson,', 'at_door: () => true,', 'FD-ROOMS'],
  ['two new friends are set down on the Gnawler', 'src/core/hunt-spawn.js', ' && !(o && o.lowest < ground.endsAtLevel) ?', ' ?', 'FD-LONE'],
  ['a cleared last room is no finished hunt', 'src/core/hunt/pull-cycle.js', 'if (lastCleared(inst)) w.runs += 1;', '', 'FD-LONE'],
  ['the spiders come back as the hunt ends', 'src/core/hunt/pull-cycle.js', '(lastCleared(inst) ? END_REST_MS : inst', '(false ? END_REST_MS : inst', 'FD-LONE'],
  ['a door leaves the hero its empty mana bar', 'src/core/hunt/pull-cycle.js', 'if (h.alive && h.maxMana > 0) h.mana = h.maxMana;', ';', 'FD-REST'],
  ['Hunts opens on a finished task\'s ground', 'src/session/tally-sections.js', 'heldOn(tally, r.hunt).some((x) => !x.done)', 'heldOn(tally, r.hunt).length > 0', 'FD-TASK'],
  ['a task sends a hero over its Level', 'src/session/tally-sections.js', 'r.band[0] <= level && level <= r.band[1] && heldOn', 'heldOn', 'FD-TASK'],
  ['a task sends the party back where it died', 'src/shell/hunt-list.js', "const paid = tasked && !(last && last.endReason === 'died') ?", 'const paid = tasked ?', 'FD-TASK'],
  ['the next place is one the hero can enter already', 'src/shell/next-unlock.js', 'PLACES.find((x) => x.level > level)', 'PLACES.find((x) => x.level >= level)', 'FD-UNLOCK'],
  ['the Tower is no unlock', 'src/shell/next-unlock.js', "  .concat([{ name: () => t('coach.tower_title'), level: TOWER_RULES.minLevel }])", '  ', 'FD-UNLOCK'],
  ['Mana is told before the first drink', 'src/data/hunt-tutorial.js', "when: [HUNTING, { kind: 'drank' }]", 'when: [HUNTING]', 'FD-CARDS'],
  ['the Rat King is called out before his wins open it', 'src/data/hunt-tutorial.js', '!!f.kingCall && f.kingCall.ok === true', '!!f.kingCall', 'FD-CARDS'],
  ['Bold is offered to a party on Bold', 'src/data/hunt-tutorial.js', " && !!f.danger && f.danger.risk !== 'bold'", '', 'FD-CARDS'],
  ['party gear is offered for one piece', 'src/data/hunt-tutorial.js', "{ kind: 'outfit_ready', n: 3 }", "{ kind: 'outfit_ready', n: 1 }", 'FD-CARDS'],
  ['what a Seal is, said for good', 'src/shell/windows/report-side.js', ' && sec.pieces.length <= FIRST_SEALS;', ';', 'FD-CARDS'],
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, file, find, repl, arm] of MUTANTS) {
      const tmp = mkdtempSync(join(tmpdir(), 'first-day-'));
      try {
        cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
        cpSync(join(ROOT, 'supabase/functions/hr-accrue'), join(tmp, 'supabase/functions/hr-accrue'), { recursive: true });
        const p = join(tmp, file), text = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
        if (text.split(find).length !== 2) throw new Error('anchor for "' + name + '" matches ' + (text.split(find).length - 1) + ' times');
        writeFileSync(p, text.replace(find, () => repl));
        const fails = await rules(tmp), caught = fails.some((f) => f.startsWith(arm));
        console.log((caught ? '  ✓ ' : '  ✗ MISSED ') + name + (caught ? '' : ' (' + fails.join(' | ') + ')'));
        if (!caught) missed++;
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    }
    console.log(missed ? 'first-day --mutate: ' + missed + ' MISSED' : 'first-day --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exit(missed ? 1 : 0);
  }
  const fails = await rules(ROOT);
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'first-day: RED, ' + fails.length + ' finding(s)' : 'first-day: the report leads home, every starting weapon has its lessons, and each card waits for its moment');
  process.exit(fails.length ? 1 : 0);
}
if (isMain(import.meta.url)) await main();
