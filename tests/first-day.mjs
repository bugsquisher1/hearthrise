#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/first-day.mjs — WHAT A NEW HERO IS TOLD ON ITS FIRST THREE DAYS, AND WHEN (Tyler 2026-12-25: the first day; blind newcomers played it that day).
//
// The real modules, no browser and no database. Each arm is a place where a newcomer was lost:
//   FD-HOME    the Hunt Report after the Cellar leads home (cooking, Talents and the first task stand there), never straight to The Sewer; not with
//              the tips off, not while it still offers recruits, not once the Sewer was hunted; the report then hides its own way to a ground
//   FD-ROOMS   every weapon a hero can start with has its two lessons (Tyler 2026-12-26: "one per trip to town"): a second ability, asked for in town once
//              the first ground is behind the party, and the interrupt, before the Rat King. Each names an ability that weapon has at Level 1, the
//              interrupt interrupts, the card rings a slot, and it goes once the bar answers
//   FD-STEPS   what a thing is comes before the first press on it (Tyler 2026-12-25: "step. by. step."): every page belongs to a card, has its title and
//              words, and is read once with a Next press; the welcome has no ring and the tutorial its own button; one said over the World waits
//              for the window over it. The Mill Cellar is the tutorial's: Hunts tags it and never recommends it
//   FD-REPLAY  past the Mill Cellar's Levels its row plays the tutorial's pages again, first to last, and ends (Tyler 2026-12-25)
//   FD-FOUR    "The four heroes start together and fight the rats after one screen" (Tyler 2026-12-26): a new party of any make walks the Mill Cellar's five
//              rooms in order and without a wait, nobody dies, and the Gnawler's death ends it with all four at Level 5; a save each 10 s or 30 s ends alike
//   FD-FIRST   the first screen opens for an account whose recruits wait and whose hero has earned nothing, and for no other; the tutorial's own Start
//              opens it again, never a hunt for one hero
//   FD-GM      the Game Master's account (Tyler 2026-12-27: "get rid of this on the GM account") is told none of it: no first screen, no card, no tips, no
//              glow on Hunts; the same hero on any other account is told as before
//   FD-TRIPS   one lesson a trip to town: the first one up is the visit's, a card of another subject waits for the next trip, and switching heroes teaches
//              nothing more
//   FD-BOSS    a boss whose death ends the hunt: the browser looks for that end at once, his loot is seen before the report, and no tip stands over it
//   FD-TASK    Hunts opens on the ground of a task that is held and unfinished, inside its Levels; the player's coach and a death come before it
//   FD-UNLOCK  the next ground or the Tower, and the next ability, are the nearest ones ahead, and what opened is what the hunt's Levels opened
//   FD-AWAY    a party's first real hunt says early that it runs on with the game closed, and the Hunt Analyzer says until when: the first hero out of stamina
//              when all come home together, and nothing in the Mill Cellar, on the way home, in the Tower or in town (2026-12-27)
//   FD-CARDS   Mana, party gear, the Rat King's call, Bold and what a Seal is: each at its own moment and not a moment before
//
//   node tests/first-day.mjs            the guard
//   node tests/first-day.mjs --mutate   each planted defect must turn its own arm red
//
// ci-step: client-guards-4 | First day - what a new hero is told on days one to three, and when
// ci-run: node tests/first-day.mjs
// ci-run: node tools/mutant-gate.mjs node tests/first-day.mjs --mutate
// mutant-anchors: src/shell/iron-steps.js src/shell/windows/report-stage.js src/data/cellar-lessons.js src/data/hunt-tutorial.js src/session/tally-sections.js src/shell/widgets/iron-stamina.js
// mutant-anchors: src/session/tutorial-sections.js src/data/ground-rates.js src/session/recruit-sections.js src/shell/coach-start.js src/shell/coach-trips.js src/shell/coach-pages.js src/shell/coach-replay.js src/shell/hunt-list.js src/shell/next-unlock.js src/shell/windows/report-side.js src/session/boss-hold.js src/session/live-link.js src/hunt-view/hero-roster.js src/shell/launcher-coach.js src/shell/coach-rest.js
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
    if (!/const guide = [^\n]*heldCard\(ctx\)[^\n]*, step = [^\n]*reportStep\(ctx, guide, tipsOn\(ctx\)\)[^\n]*\n\s*if \(step\) \{ way\.lead = false; way\.ground = null; \}/.test(readFileSync(join(base, 'src/shell/windows/report-stage.js'), 'utf8').replace(/\r\n/g, '\n')))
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
    is('FD-ROOMS', 'CONTROL: the ways to start', [starts.size, [...starts.values()].flat()], [10, ['shield', 'dual_axe', 'club', 'destruction', 'ranged', 'crossbow', 'restoration', 'javelin', 'scythe', 'grimoire', 'spirit_blades']]);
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
      const n = (id) => ABILITIES[id].n, base0 = { sessionId: 'fd', inParty: true, name: 'Wren', self: 0, discipline: d, skillXp: {}, upgrades: [], read: new Set(), visited: new Set(['mill_cellar', 'millrace_sewer']) };
      const town = (more) => ({ ...base0, charLevel: 7, levelXp: 9000, huntId: null, slots: [slot(row.start), food, null], ...more });
      const crowd = only('crowd_ability', town());
      if (!crowd || !crowd.text.includes(n(row.crowd)) || crowd.barSlot !== 2) fails.push('FD-ROOMS ' + who + ': the second ability\'s card reads ' + JSON.stringify(crowd && [crowd.text, crowd.barSlot]));
      if (only('crowd_ability', town({ slots: [slot(row.start), food, slot(row.crowd)] }))) fails.push('FD-ROOMS ' + who + ': the second ability\'s card stands over a bar that answers it');
      if (only('crowd_ability', town({ visited: new Set(['mill_cellar']) })) || only('crowd_ability', town({ huntId: 'millrace_sewer' }))) fails.push('FD-ROOMS ' + who + ': a second ability is asked for before The Sewer, or in a hunt');
      const full = [slot(row.start), food, slot(row.crowd), ...(row.stop === row.crowd ? [] : [null])];
      const king = (more) => ({ ...base0, charLevel: 6, levelXp: 6000, huntId: 'millrace_sewer', huntMs: 300000, unitKinds: new Set(['rat_king']), slots: full, tally: { held: 0, paid: 0, weight: true, tasks: {}, paidTasks: [] }, ...more }), stop = only('king_ahead', king());
      if (!stop || !stop.text.includes(n(row.stop)) || !Number.isInteger(stop.barSlot) || stop.needs !== 'target_winding_up')
        fails.push('FD-ROOMS ' + who + ': the Rat King\'s card reads ' + JSON.stringify(stop && [stop.text, stop.textIn, stop.barSlot]));
      if (only('king_ahead', king({ kingCall: { ok: false, need: 10, won: 1 } })) || !only('king_ahead', king({ kingCall: { ok: false, need: 10, won: 0 } }))) fails.push('FD-ROOMS ' + who + ': the Rat King\'s card comes back once he is beaten, or not before');
      const ready = only('king_ahead', king({ slots: [slot(row.start), food, slot(row.crowd), slot(row.stop, [wind])] }));
      if (!ready || ready.needs) fails.push('FD-ROOMS ' + who + ': the Rat King\'s card asks for an interrupt that waits for the wind-up already');
    }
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
    is('FD-STEPS', 'the tutorial\'s card, straight to its button', seen, ['mill_cellar']);
    const task = card('sewer_task'), told = [];
    for (let i = 0; i < 4; i++) { const x = P.pagedCard(c, task); told.push(x.page || x.id); if (!x.page) break; P.turnPage(c, x); }
    is('FD-STEPS', 'a page read once, then its card', told, ['tasks', 'sewer_task']);
    is('FD-STEPS', 'a page about the World with a window over it', P.pagedCard(ctx(['hunt-summary']), card('cook_first')).page || null, null);
    /* a page in the middle of the screen never lies on a fight: it waits for town (third party audit 70) */
    const out = ctx(); out.doc.querySelectorAll = () => [];
    out.character.read = (k) => (k === 'hunt' ? { session_id: 'h1', hunt_id: 'sewer' } : null);
    is('FD-STEPS', 'a page in the middle of a fight', [P.pagedCard(out, card('talent_point')).page || null, P.pagedCard(c, card('talent_point')).page], [null, 'talents']);
    is('FD-STEPS', 'the foot of a page and of the button', [/coach-got/.test(P.stepFoot({ page: 'tasks', got: 'Next' })), /coach-start/.test(P.stepFoot(P.pagedCard(c, first)))], [true, true]);
    const rows = H.huntRows(), cellar = rows.find((r) => r.hunt === 'mill_cellar'), pays = Object.fromEntries(rows.map((r) => [r.hunt, r.hunt === 'mill_cellar' ? 1000 : 1]));
    is('FD-STEPS', 'the Mill Cellar in Hunts: its tag, and whether it is recommended where it pays most', [H.adviceTag(cellar, null, null), H.recommendation([1], rows, pays).row.hunt === 'mill_cellar'], ['Tutorial', false]);
  }

  /* FD-REPLAY */
  {
    const R = await imp('src/shell/coach-replay.js'), { COACH_TEXT } = await imp('src/data/text/coach.js'), said = Object.keys(COACH_TEXT).filter((k) => /^pg_.*_t$/.test(k)).map((k) => k.slice(3, -2));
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

  /* FD-BOSS */
  {
    const H = await imp('src/session/boss-hold.js'), P = await imp('src/shell/coach-pages.js'), { LiveLink } = await imp('src/session/live-link.js'), { SHOW_MS, END_MS, OPENS_MS } = H.BOSS_HOLD;
    const cs = (hunt) => ({ read: (k) => (k === 'hunt' ? hunt : null) }), over = { session_id: 's1', hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown' } }, T0 = 1e12;
    const at = (hunt, ended, seen = ended) => { const c = cs(hunt); H.noteBossFell(c, 's1', T0); H.noteBossFell(c, 's1', T0 + seen); return H.bossHoldLeft(c, T0 + ended); };
    is('FD-BOSS', 'his end a second after his fall, and long after', [at(over, 1000), at(over, 20000)], [SHOW_MS - 1000, END_MS]);
    is('FD-BOSS', 'a hunt still on, one that ended in a death, one last drawn long before', [at({ ...over, ended: false }, 1000), at({ ...over, session: { end_reason: 'died' } }, 1000), at(over, 20000, 1000)], [0, 0, 0]);
    /* reviewed 2026-12-31: Report pressed over his loot put the card of his first fall behind the report */
    const waits = (hunt, ms) => { const c = cs(hunt); H.noteBossFell(c, 's1', T0); if (hunt.ended) H.bossHoldLeft(c, T0); return H.reportWaits(c, T0 + ms); }, on = { ...over, ended: false };
    is('FD-BOSS', 'Report put away from his fall to the end of the hold, then back; and never on a ground that goes on after its boss, nor in another hunt', [waits(on, 100), waits(over, SHOW_MS - 1), waits(over, SHOW_MS), waits(on, SHOW_MS), waits({ ...on, hunt_id: 'millrace_sewer' }, 100), waits({ ...on, session_id: 's2' }, 100), SHOW_MS >= 3600 && SHOW_MS <= 5000], [true, true, false, false, false, false, true]);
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

  /* FD-FOUR */
  {
    const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs'), play = await loadPlay(base), { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
    const { WEAPON_LESSONS } = await imp('src/data/cellar-lessons.js'), { STARTER_SETS, START_BODY } = await imp('src/data/start-kit.js'), { ITEMS } = await imp('src/data/items.js');
    const { suggestedTrigger } = await imp('src/data/abilities.js'), { charLevelFromXp } = await imp('src/core/xp.js');
    const WAY = { tank: ['tank', 'shield'], club: ['melee_dps', 'club'], mage: ['mage', 'destruction'], ranger: ['ranger', 'ranged'], healer: ['healer', 'restoration'] };
    const ab = (id) => ({ id: 's_' + id, action: { type: 'ability', id }, conditions: suggestedTrigger(ABILITIES[id]), join: 'and' });
    const eat = { id: 'food', action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' };
    const worn = (set) => { const eq = { body: START_BODY[set] }; for (const i of STARTER_SETS[set]) { const s = ITEMS[i].slot; if (!eq[s]) eq[s] = i; } if (set === 'ranger') eq.ammo = 'bronze_arrows'; return eq; };
    const rooms = HUNT_GROUNDS.mill_cellar.route.length;
    for (const [sets, windowMs] of [[['club', 'tank', 'healer', 'ranger'], 10000], [['mage', 'mage', 'mage', 'mage'], 30000]]) {
      let still = 0, longest = 0; const seen = [];
      const r = play.run('mill_cellar', 1, sets.map((s) => WAY[s][0]), { spanMs: 420000, windowMs, equipment: (ro, seat) => worn(sets[seat]), bar: (ro, seat) => [ab(WEAPON_LESSONS[WAY[sets[seat]][1]].start), structuredClone(eat)],
        start: () => ({ levelXp: 0, skills: { melee: 0, ranged: 0, magic: 0, defense: 0 } }), dropEnded: true, plan: { risk: 'steady', danger: 0 }, gold: 1000,
        onWindow: (x) => { const w = typeof x.world === 'string' ? JSON.parse(x.world) : x.world; if (!w) return; const at = w.w[8]; if (seen[seen.length - 1] !== at) { seen.push(at); still = 0; } else still += windowMs; longest = Math.max(longest, still); } });
      is('FD-FOUR', sets.join(', ') + ': Gnawlers killed, each hero\'s Level and end, the rooms in order, minutes under 5, no room longer than two', [r.killsBy.gnawler, r.members.map((m) => [charLevelFromXp(m.levelXp), m.ended && m.ended.reason]), seen.every((x, i) => !i || x > seen[i - 1]) && seen[seen.length - 1] === rooms - 1, r.playedMs < 300000, longest < 120000],
        [1, sets.map(() => [5, 'outgrown']), true, true, true]);
    }
  }

  /* FD-FIRST */
  {
    const F = await imp('src/app/first-entry.js'), C = await imp('src/shell/coach-start.js'), offer = { ready: true, at: 1, level: 1, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
    const hero = (xp, recruits = offer) => { const env = { recruits, level: { xp, level: xp ? 2 : 1, into: 0, need: 100 } }; return { slot: 0, read: (k) => env[k], record: { data: env, residue: {} }, enterHunt() { throw new Error('one hero was sent in alone'); } }; };
    const opens = (cs, iron = true) => { const out = []; const did = F.openFirstScreen({ open: (id) => out.push(id) }, { characters: () => [cs] }, iron); return [did, ...out]; };
    is('FD-FIRST', 'a new hero, on a phone\'s look, one with XP, one before its Level, one with no offer', [opens(hero(0)), opens(hero(0), false), opens(hero(40)), opens(hero(0, { ...offer, ready: false })), opens(hero(0, null))],
      [[true, 'recruit'], [true, 'characters'], [false], [false], [false]]);
    const out = [], doc = { documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null) }, querySelector: () => null };
    await C.startTutorial({ character: hero(0), peers: () => [], doc, wm: { open: (id) => out.push(id) } }, { start: 'mill_cellar' }, { querySelector: () => null });
    is('FD-FIRST', 'the tutorial\'s Start while the recruits wait', out, ['recruit']);
    const { renderHunts } = await imp('src/shell/windows/hunts.js'), went = [], one = hero(0);
    renderHunts.act({ character: one, peers: () => [one], doc, wm: { open: (id) => went.push(id) } }, { querySelector: () => null }, 'enter', { type: 'click' }, { getAttribute: () => 'mill_cellar', hasAttribute: () => false, classList: { contains: () => false } }, () => {});
    is('FD-FIRST', 'Hunts\' Start on the Mill Cellar while the recruits wait', went, ['recruit']);
  }

  /* FD-GM */
  {
    const F = await imp('src/app/first-entry.js'), S = await imp('src/session/tutorial-sections.js'), L = await imp('src/shell/launcher-coach.js'), R = await imp('src/shell/coach-rest.js');
    const { visible } = await imp('src/shell/settings-model.js'), { SETTINGS } = await imp('src/data/settings.js'), row = SETTINGS.find((r) => r.id === 'ui.tips');
    const told = (gm) => {
      const env = { gm, state: { level_xp: 0 }, level: { xp: 0, level: 1, into: 0, need: 100 }, hunt_settings: { preset: 1, slots: [] }, recruits: { ready: true, at: 1, level: 1, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] } };
      const cs = { slot: 0, read: (k) => env[k], record: { data: env, residue: {} } }, ctx = { character: cs, account: { characters: () => [cs] } };
      return { screen: F.openFirstScreen({ open: () => {} }, ctx.account, true), card: !!S.pointerCardOf(cs, {}), tips: L.tipsOn(ctx), hour: R.firstHourOf(cs), town: R.firstTownOf(cs), row: visible(ctx, row) };
    };
    const all = (v) => ({ screen: v, card: v, tips: v, hour: v, town: v, row: v });
    is('FD-GM', 'a new hero on a player\'s account', told(undefined), all(true));
    is('FD-GM', 'the same hero on the Game Master\'s', told(true), all(false));
  }

  /* FD-TRIPS */
  {
    const V = await imp('src/shell/coach-trips.js'), { residueOf } = await imp('src/session/residue.js');
    const hero = (slot, session) => { const env = { hunt: { session_id: session, hunt_id: 'millrace_sewer', ended: true, session: {} } }, cs = { slot, read: (k) => env[k], record: { data: env, residue: residueOf({}) } };
      cs.setResidue = (k, v) => { cs.record.residue = residueOf({ ...cs.record.residue, [k]: v }); return true; }; cs.go = (id, ended) => { env.hunt = { ...env.hunt, session_id: id, ended }; }; return cs; };
    const a = hero(0, 's1'), b = hero(1, 's1'), both = [a, b];
    is('FD-TRIPS', 'a visit before any lesson', V.tripLesson(a, both), null);
    is('FD-TRIPS', 'the first lesson up is noted once', [V.noteLesson(a, { lesson: 'food' }, both), V.noteLesson(b, { lesson: 'tasks' }, both)], [true, false]);
    is('FD-TRIPS', 'the visit\'s lesson, on either hero', [V.tripLesson(a, both), V.tripLesson(b, both)], ['food', 'food']);
    for (const h of both) h.go('s2', false);
    is('FD-TRIPS', 'in the next hunt, and home from it', [V.tripLesson(a, both), (both.forEach((h) => h.go('s2', true)), V.tripLesson(a, both))], [null, null]);
    const at = (lesson, more) => { const c = T.currentCard({ charLevel: 6, levelXp: 6000, huntId: null, self: 0, inParty: true, slots: [], skillXp: {}, tradeXp: {}, job: null, visited: new Set(['mill_cellar', 'millrace_sewer']), read: new Set(), hid: new Set(T.HUNT_TUTORIAL.map((x) => x.id).filter((x) => !['cook_first', 'sewer_task'].includes(x))),
      carried: { raw_rat_meat: 8 }, tally: { held: 0, paid: 0, weight: true, tasks: {}, paidTasks: [] }, lesson, ...more }); return c && c.id; };
    /* the shell's own way to the card (played 2026-12-26: the trip's lesson never reached the facts, and four came in one visit) */
    const S = await imp('src/session/tutorial-sections.js'), felix = hero(0, 's3');
    felix.read = (k) => ({ state: { level_xp: 6000 }, level: { xp: 6000, level: 6, into: 0, need: 100 }, hunt_settings: { preset: 1, slots: [] } })[k];
    is('FD-TRIPS', 'the lesson as the card\'s facts read it', [(S.tutorialFactsOf(felix, { lesson: 'food' }) || {}).lesson, (S.tutorialFactsOf(felix, {}) || {}).lesson], ['food', null]);
    is('FD-TRIPS', 'town on a trip with no lesson yet, one that taught food, one that taught Talents', [at(null), at('food', { read: new Set(['cook_first']) }), at('talents')], ['cook_first', null, null]);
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
    /* the ground a hero under its Levels hunts already is not what comes next (UI audit 2026-12-27) */
    const here = Object.values(HUNT_GROUNDS).map((g) => HUNT_INDEX[g.hunt]).filter((h) => h && h.staged !== true).sort((a, b) => a.band[0] - b.band[0]).find((h) => h.band[0] > 1);
    is('FD-UNLOCK', 'the hunted ground as the next one', U.nextPlace(here.band[0] - 1, here.id).name === here.name, false);
    const opened = U.placesOpened(TOWER_RULES.minLevel - 1, TOWER_RULES.minLevel);
    is('FD-UNLOCK', 'a hunt that reached the Tower\'s Level', opened.length > 0 && opened.every((p) => p.level === TOWER_RULES.minLevel), true);
    is('FD-UNLOCK', 'a hunt that gained no Level', U.placesOpened(9, 9), []);
    const many = U.placesOpened(1, 30).map((p) => p.level);
    is('FD-UNLOCK', 'the highest place first', many, [...many].sort((a, b) => b - a));
  }

  /* FD-AWAY */
  {
    const { offlineUntil } = await imp('src/shell/widgets/iron-stamina.js'), T0 = Date.parse('2026-12-27T22:00:00Z'), H = 3600000;
    const cs = (hunt, ms, together, others = []) => { const iso = new Date(T0).toISOString(), env = {
      hunt: { session_id: 's', hunt_id: 'millrace_sewer', ended: false, session: {}, ...hunt }, stamina: { ms, at: iso, max_ms: 12 * H, hunting: hunt.ended !== true },
      party: { id: '00000000-0000-4000-8000-000000000010', self_seat: 0, leader_seat: 0, hunt: 'millrace_sewer', max: 4, leave_together: together,
        members: [{ seat: 0, name: 'Wren', weapon: 'club', stamina_ms: ms }, ...others.map((m, i) => ({ seat: i + 1, name: 'Cade', weapon: 'shield', stamina_ms: m }))] } };
      return { read: (k) => env[k], record: { data: env, residue: {} } }; };
    const until = (...a) => { const at = offlineUntil(cs(...a), T0); return at === null ? null : (at - T0) / H; };
    is('FD-AWAY', 'twelve hours of stamina, each hero on its own', until({}, 12 * H, false, [2 * H]), 12);
    is('FD-AWAY', 'the party comes home together with its first hero out', until({}, 12 * H, true, [2 * H, 9 * H]), 2);
    is('FD-AWAY', 'the Mill Cellar, a hunt over, one on its way home, a Tower wing, no stamina left', [until({ hunt_id: 'mill_cellar' }, 12 * H, false), until({ ended: true }, 12 * H, false),
      until({ session: { leave_at: new Date(T0 + 5000).toISOString() } }, 12 * H, false), until({ hunt_id: 'unmarked_bone_wing' }, 12 * H, false), until({}, 0, false)], [null, null, null, null, null]);
    const at = (s, read) => (T.currentCard({ charLevel: 5, levelXp: 5000, huntId: 'millrace_sewer', sessionId: 'fd', inParty: true, self: 0, slots: [], huntMs: s * 1000, visited: new Set(['mill_cellar']), read: new Set(read) }) || {}).id;
    is('FD-AWAY', 'the second thing the first real hunt says', at(40, ['help_page', 'sewer_party']), 'sewer_away');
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
    row('bold_choice', { charLevel: 24, floored: 'millrace_sewer', danger: { limit: 25 } }, [['before the last safe Depth was held', { floored: '' }], ['with the server silent', { floored: null }],
      ['to a party already past the safe Depths', { danger: { limit: 26 } }], ['at Level 20', { charLevel: 20 }], ['to a lone hero', { inParty: false }]]);
    const { sealsSaid } = await imp('src/shell/windows/report-side.js'), sec = (n) => ({ pieces: Array.from({ length: n }, () => ({})) });
    is('FD-CARDS', 'what a Seal is, said with one waiting, none waiting, three opened, four opened, no section', [sealsSaid(1, sec(0)), sealsSaid(0, sec(0)), sealsSaid(1, sec(3)), sealsSaid(1, sec(4)), sealsSaid(1, null)], [true, false, true, false, false]);
  }
  return fails;
}

const MUTANTS = [
  ['the report leads home over the recruits it offers', 'src/shell/iron-steps.js', ' || !reportWaits(ctx)) return null;', ') return null;', 'FD-HOME'],
  ['a second ability is asked for before The Sewer', 'src/data/hunt-tutorial.js', "lesson: 'abilities', hooks: ABILITY_HOOKS, when: [IN_TOWN, { kind: 'in_party' }, FIRST_WEEK, FIRST_BEHIND]", "lesson: 'abilities', hooks: ABILITY_HOOKS, when: [IN_TOWN, { kind: 'in_party' }, FIRST_WEEK]", 'FD-ROOMS'],
  ['the first hunt pays the four too little for Level 5', 'src/data/ground-rates.js', 'xpPm: 2000', 'xpPm: 700', 'FD-FOUR'],
  ['the first screen opens over a hero who has hunted', 'src/session/recruit-sections.js', 'lv && lv.xp === 0', 'lv', 'FD-FIRST'],
  ['the Game Master gets the first screen', 'src/session/recruit-sections.js', ' && !gmOf(cs) ? o', ' ? o', 'FD-GM'],
  ['the Game Master gets the coach\'s cards', 'src/session/tutorial-sections.js', 'if (gmOf(cs)) return null;', '', 'FD-GM'],
  ['the Game Master gets tips', 'src/shell/launcher-coach.js', '!gmOf(ctx.character) && switchOn', 'switchOn', 'FD-GM'],
  ['the Hunts button glows for the Game Master', 'src/shell/coach-rest.js', '&& !gmOf(cs) && Number.isInteger(lv.level) && lv.level < FIRST_DAY_BELOW', '&& Number.isInteger(lv.level) && lv.level < FIRST_DAY_BELOW', 'FD-GM'],
  ['the tutorial sends one hero in alone', 'src/shell/coach-start.js', 'if (firstPartyFirst(ctx, FIRST_HUNT)) return;', '', 'FD-FIRST'],
  ['Hunts sends one hero into the Mill Cellar alone', 'src/shell/windows/hunts.js', "if (action === 'enter' && firstPartyFirst(ctx, hunt)) return true;", '', 'FD-FIRST'],
  ['a second lesson on the same trip', 'src/data/hunt-tutorial.js', 'if (r.lesson && !facts.huntId && facts.lesson && facts.lesson !== r.lesson) continue;', '', 'FD-TRIPS'],
  ['FD-TRIPS the trip\'s lesson never reaches the card', 'src/session/tutorial-sections.js', "lesson: typeof o.lesson === 'string' && ID.test(o.lesson) ? o.lesson : null,", '', 'FD-TRIPS'],
  ['every hero teaches its own lesson', 'src/shell/coach-trips.js', 'for (const c of [cs, ...open]) {', 'for (const c of [cs]) {', 'FD-TRIPS'],
  ['a tip stands over the boss\'s loot', 'src/shell/coach-pages.js', 'bossEnding(ctx.character, Date.now())', 'false', 'FD-BOSS'],
  ['the hero stands at the entrance again while the loot falls', 'src/hunt-view/hero-roster.js', 'else read.viewed = mine;', '', 'FD-BOSS'],
  ['Report is there over his loot', 'src/session/boss-hold.js', 'return h.ended ? bossHoldLeft(cs, at) > 0 :', 'return h.ended ? false :', 'FD-BOSS'],
  ['the report covers the boss\'s loot', 'src/session/boss-hold.js', 'Math.max(s.first + BOSS_HOLD.SHOW_MS, at + BOSS_HOLD.END_MS)', 'at', 'FD-BOSS'],
  ['the end his death brings waits for the next poll', 'src/session/live-link.js', 'this.engine.endsOnBoss()) {', 'false) {', 'FD-BOSS'],
  ['the end waits for the poll when a rat outlives him', 'src/session/live-link.js', 'this._noteBossEnd(now);\n', '\n', 'FD-BOSS'],
  ['the replay never ends', 'src/shell/coach-replay.js', 'else AT.delete(ctx.character);', '', 'FD-REPLAY'],
  ['a page lies on the fight', 'src/shell/coach-pages.js', '!(out && !p.win && !p.hooks) && ', '', 'FD-STEPS'],
  ['a page stands over a window it is not about', 'src/shell/coach-pages.js', '(!win && top)', 'false', 'FD-STEPS'],
  ['the tutorial is recommended', 'src/shell/hunt-list.js', '!r.tutorial && pays && Object', 'pays && Object', 'FD-STEPS'],
  ['a page is never read', 'src/shell/coach-pages.js', 'TURNED.get(cs).add(card.page);', '', 'FD-STEPS'],
  ['the report sends a new party on to The Sewer', 'src/shell/iron-steps.js', ": { title: t('early.gs_next_home'), text: t('early.gs_report_home') };", ': null;', 'FD-HOME'],
  ['the report that leads home keeps its way to a ground', 'src/shell/windows/report-stage.js', 'if (step) { way.lead = false; way.ground = null; }', '', 'FD-HOME'],
  ['the scythe is asked for the club\'s Sweeping Blow', 'src/data/cellar-lessons.js', "scythe: row('reap', 'full_circle', 'long_cut')", "scythe: row('reap', 'turning_cut', 'long_cut')", 'FD-ROOMS'],
  ['the bow is told a shot interrupts that does not', 'src/data/cellar-lessons.js', "'flame_volley', 'precision_shot')", "'flame_volley', 'hunters_mark')", 'FD-ROOMS'],
  ['Hunts opens on a finished task\'s ground', 'src/session/tally-sections.js', 'heldOn(tally, r.hunt).some((x) => !x.done)', 'heldOn(tally, r.hunt).length > 0', 'FD-TASK'],
  ['a task sends a hero over its Level', 'src/session/tally-sections.js', 'r.band[0] <= level && level <= r.band[1] && heldOn', 'heldOn', 'FD-TASK'],
  ['a task sends the party back where it died', 'src/shell/hunt-list.js', "const paid = tasked && !(last && last.endReason === 'died') ?", 'const paid = tasked ?', 'FD-TASK'],
  ['the next place is one the hero can enter already', 'src/shell/next-unlock.js', 'PLACES.find((x) => x.level > level &&', 'PLACES.find((x) => x.level >= level &&', 'FD-UNLOCK'],
  ['the hunted ground is named as the next', 'src/shell/next-unlock.js', ' && (!here || x.hunt !== here)', '', 'FD-UNLOCK'],
  ['the Tower is no unlock', 'src/shell/next-unlock.js', "  .concat([{ hunt: null, name: () => t('coach.tower_title'), level: TOWER_RULES.minLevel }])", '  ', 'FD-UNLOCK'],
  ['the hour is the hero\'s own, though all come home together', 'src/shell/widgets/iron-stamina.js', 'party.leaveTogether === true', 'party.leaveTogether === null', 'FD-AWAY'],
  ['the Mill Cellar is said to hunt all night', 'src/shell/widgets/iron-stamina.js', ' || Number.isInteger(ground.endsAtLevel)', '', 'FD-AWAY'],
  ['Offline Hunting waits for minute twelve', 'src/data/hunt-tutorial.js', 'when: SEWER_AT(15)', 'when: SEWER_AT(720)', 'FD-AWAY'],
  ['Mana is told before the first drink', 'src/data/hunt-tutorial.js', "when: [HUNTING, { kind: 'drank' }]", 'when: [HUNTING]', 'FD-CARDS'],
  ['the Rat King\'s card comes back with him beaten', 'src/data/hunt-tutorial.js', '!f.kingCall || !(f.kingCall.won > 0)', 'true', 'FD-ROOMS'],
  ['the Rat King is called out before his wins open it', 'src/data/hunt-tutorial.js', '!!f.kingCall && f.kingCall.ok === true', '!!f.kingCall', 'FD-CARDS'],
  ['a higher Depth Limit is offered to a party that has one', 'src/data/hunt-tutorial.js', " && !!f.danger && !(f.danger.limit > SAFE_DEPTH)", '', 'FD-CARDS'],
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
