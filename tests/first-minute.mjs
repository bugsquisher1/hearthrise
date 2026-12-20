#!/usr/bin/env node
// ci-step: client-guards | First minute - a new hero lands fighting in the Mill Cellar, its task and steps in the hunt bar
// ci-run: node tests/first-minute.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/first-minute.mjs — THE FIRST MINUTE (lane/first-minute, the designer 2026-12-07). Pure node.
//
//   FM-1  Create hero's yes takes Tamsin's rat task (with the armor weight the hero wears) and THEN enters the Mill Cellar:
//         two intents, in that order, nothing else; a refused take still enters; a hunt already open sends nothing
//   FM-2  the hunt bar's task line is the held task on THIS ground, the server's count ("Giant Rats 3 of 15"); none elsewhere
//   FM-3  the ground's steps: the Cellar steps by Levels to its Level 5 end from the server's Level and progress
//   FM-4  a lone first hero's party shows the server's recruit seats on one dim line ("3 recruits join at Level 5"), lit once the server says ready,
//         a lit one a link to All characters (where the recruit press is), none in a party or with no offer
//   FM-5  the Tally widget goes quiet while the bar carries its one task, and speaks again for a second task or a done one
//   node tests/first-minute.mjs
// ════════════════════════════════════════════════════════════════════════
import { startFirstHunt, FIRST_HUNT, FIRST_TASK, firstWeight } from '../src/app/first-hunt.js';
import { taskLine, groundSteps } from '../src/shell/widgets/hunt-topbar.js';
import { recruitRows } from '../src/shell/widgets/party-panel.js';
import { tallyInBar } from '../src/shell/widgets/tally-hud.js';
import { parseTally } from '../src/session/tally-sections.js';
import { tallyTask } from '../src/data/tally-tasks.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { gainsFigures } from '../src/hunt-view/hud-ledger.js';

let fails = 0;
const check = (id, ok, got) => { console.log((ok ? '  ok  ' : '  RED ') + id + (ok ? '' : ' -- ' + JSON.stringify(got))); if (!ok) fails++; };

const tally = (held, weight = null) => ({ per_day: 10, held_max: 3, paid_today: 0, weight, held, order: [], recent: [] });
const rats = (kills, done = false, hunt = FIRST_HUNT) => ({ place: 0, task: FIRST_TASK, hunt, monster: 'rat', kills, target: 15, done });
const parseHeld = (r) => parseTally(tally([r])).held[0];
const csOf = (sec, extra = {}) => Object.assign({ slot: 0, status: 'open', read: (k) => sec[k] }, extra);

// FM-1
{
  check('FM-1 the task and the ground are real rows, on one ground', tallyTask(FIRST_TASK) && tallyTask(FIRST_TASK).hunt === FIRST_HUNT && !!HUNT_GROUNDS[FIRST_HUNT], tallyTask(FIRST_TASK));
  const calls = [];
  const sec = { tally: tally([]), hunt_settings: { preset: 2, role: 'melee_dps' }, equipment: { weapon: 'practice_club' }, inventory: { cooked_shrimp: 150 } };
  const cs = csOf(sec, { enterHunt: async (hunt, bag, preset) => { calls.push(['enter', hunt, bag, preset]); return { ok: true }; }, load: async () => true });
  const account = { server: { rpc: async (fn, args) => { calls.push([fn, args.p_task, args.p_weight]); return { ok: true, body: { ok: true } }; } } };
  const r = await startFirstHunt(account, cs);
  check('FM-1 take, then enter, nothing else', calls.length === 2 && calls[0][0] === 'hr_tally_accept' && calls[0][1] === FIRST_TASK && calls[1][0] === 'enter'
    && calls[1][1] === FIRST_HUNT && calls[1][3] === 2 && r.ok && r.took && r.entered, calls);
  check('FM-1 the weight told is the role\'s when nothing heavy is worn', calls[0][2] === firstWeight(cs) && calls[0][2] === 'heavy', calls[0]);
  check('FM-1 the food goes along', JSON.stringify(calls[1][2]) === JSON.stringify([{ item: 'cooked_shrimp', qty: 150 }]), calls[1][2]);

  const c2 = [];
  const refused = { server: { rpc: async () => { c2.push('take'); return { ok: true, body: { ok: false, error: 'tally_in_town' } }; } } };
  const r2 = await startFirstHunt(refused, csOf(sec, { enterHunt: async () => { c2.push('enter'); return { ok: true }; }, resync: async () => true }));
  check('FM-1 a refused take still enters', JSON.stringify(c2) === '["take","enter"]' && r2.entered && !r2.took, { c2, r2 });

  const c3 = [];
  const open = csOf(Object.assign({}, sec, { hunt: { session_id: 's1', hunt_id: FIRST_HUNT, ended: false } }), { enterHunt: async () => { c3.push('enter'); return { ok: true }; } });
  const r3 = await startFirstHunt({ server: { rpc: async () => { c3.push('take'); return { ok: true, body: { ok: true } }; } } }, open);
  check('FM-1 a hunt already open sends nothing', c3.length === 0 && r3.ok && !r3.entered, { c3, r3 });

  const c4 = [];
  const heldAlready = csOf(Object.assign({}, sec, { tally: tally([rats(0)], 'heavy') }), { enterHunt: async () => { c4.push('enter'); return { ok: true }; } });
  await startFirstHunt({ server: { rpc: async () => { c4.push('take'); return { ok: true, body: { ok: true } }; } } }, heldAlready);
  check('FM-1 a task already held is not taken twice', JSON.stringify(c4) === '["enter"]', c4);
}

// FM-2
{
  const cs = csOf({ tally: tally([rats(3)], 'heavy') });
  check('FM-2 the line on its ground', taskLine(cs, FIRST_HUNT) === 'Giant Rats 3 of 15', taskLine(cs, FIRST_HUNT));
  check('FM-2 none on another ground', taskLine(cs, 'meadowbrook_thicket') === '', taskLine(cs, 'meadowbrook_thicket'));
  check('FM-2 done says done', taskLine(csOf({ tally: tally([rats(15, true)], 'heavy') }), FIRST_HUNT) === 'Giant Rats done', null);
  check('FM-2 no hunt, no line', taskLine(cs, null) === '', null);
  /* BETWEEN SAVES (first session 2026-12-17: 6 of 30 for two minutes while Kills rose): the save plus its own monster's kills on screen since, never done
     before the server says so, and a save that counts fewer replaces it */
  const on = (kills, kinds, done = false) => csOf({ tally: tally([rats(kills, done)], 'heavy'), hunt: { session_id: 's1', hunt_id: FIRST_HUNT, ended: false, entered_at: '2026-12-17T10:00:00Z' } },
    { liveLink: { engine: { gainsSince: () => ({ figures: () => gainsFigures({ kills: kinds }) }) } } });
  const said = [on(3, { rat: 4, wasp: 9 }), on(3, { rat: 40 }), on(2, {}), on(15, { rat: 2 }, true)].map((c) => taskLine(c, FIRST_HUNT));
  check('FM-2 the count rises between saves by its own monster', said.join(' | ') === 'Giant Rats 7 of 15 | Giant Rats 14 of 15 | Giant Rats 2 of 15 | Giant Rats done', said);
}

// FM-3
{
  const at = (level, into, need) => groundSteps(csOf({ level: { xp: 1, level, into, need } }), FIRST_HUNT);
  const a = at(1, 0, 100), b = at(3, 50, 100), c = at(5, 0, 100);
  check('FM-3 four Level steps to the Level 5 end', a && a.pips === 4 && a.on === 0 && a.end === 'Ends at Level 5', a);
  check('FM-3 Level 3 half way fills two and a half', b && Math.abs(b.on - 2.5) < 1e-9, b);
  check('FM-3 at the Level 5 end the strip goes', c === null, c);
  check('FM-3 no Level read, no strip', groundSteps(csOf({}), FIRST_HUNT) === null, null);
  check('FM-3 a scale ground with no danger read, no strip', groundSteps(csOf({}), 'meadowbrook_thicket') === null, null);
}

// FM-4
{
  const rec = (ready) => ({ ready, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'mage', 'healer'] });
  const lone = { inParty: false, members: [{ seat: 0 }] };
  const dim = recruitRows(csOf({ recruits: rec(false) }), lone);
  check('FM-4 one dim line for three seats at Level 5', dim.length === 1 && dim.every((x) => !x.ready && x.words === '3 recruits join at Level 5'), dim);
  const lit = recruitRows(csOf({ recruits: rec(true) }), lone);
  check('FM-4 lit when the server says ready', lit.length === 1 && lit.every((x) => x.ready && x.words === '3 recruits are ready in town'), lit);
  /* the designer's 2026-12-10 re-read: three lit rows a lone hero could not press. A lit row is a link to All characters, where the one recruit
     press is (the end card's own door, goto.js `recruits`); a dim one is words, nothing to press until the server says ready */
  check('FM-4 a lit row presses through to All characters', lit.every((x) => x.target && x.target.win === 'characters'), lit.map((x) => x.target));
  check('FM-4 a dim row presses nothing', dim.every((x) => x.target === null), dim.map((x) => x.target));
  check('FM-4 none in a party', recruitRows(csOf({ recruits: rec(false) }), { inParty: true, members: [{ seat: 0 }, { seat: 1 }] }).length === 0, null);
  check('FM-4 none with no offer', recruitRows(csOf({}), lone).length === 0, null);
}

// FM-5
{
  const h = { huntId: FIRST_HUNT, ended: false };
  check('FM-5 quiet while the bar carries its one task', tallyInBar([parseHeld(rats(3))], h) === true, null);
  check('FM-5 speaks for a done task', tallyInBar([parseHeld(rats(15, true))], h) === false, null);
  check('FM-5 speaks for a task on another ground', tallyInBar([parseHeld(rats(3, false, 'meadowbrook_thicket'))], h) === false, null);
  check('FM-5 speaks for two tasks', tallyInBar([parseHeld(rats(3)), parseHeld(rats(1))], h) === false, null);
  check('FM-5 speaks in town', tallyInBar([parseHeld(rats(3))], { huntId: FIRST_HUNT, ended: true }) === false, null);
}

console.log(fails ? 'first-minute: ' + fails + ' RED' : 'first-minute: all green');
process.exit(fails ? 1 : 0);
