#!/usr/bin/env node
// ci-step: client-guards | First minute - a new hero's first screen picks the party, its task and steps in the hunt bar
// ci-run: node tests/first-minute.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/first-minute.mjs — THE FIRST MINUTE (lane/first-minute, the designer 2026-12-07). Pure node.
//
//   FM-1  the first screen (Tyler 2026-12-26, "Party of four fights first"): it opens on the recruits window while the server says recruits wait for a
//         hero with no Level XP, on every entry until the press; never for a hero who has fought, a full company or a section that never came
//   FM-2  the hunt bar's task line is the held task on THIS ground, the server's count ("Giant Rats 3 of 15"); none elsewhere
//   FM-3  the ground's steps: the Cellar steps by Levels to its Level 5 end from the server's Level and progress
//   FM-4  a lone first hero's party shows the server's recruit seats on one dim line ("3 recruits join at Level 5"), lit once the server says ready,
//         a lit one a link to All characters (where the recruit press is), none in a party or with no offer
//   FM-5  the Tally widget goes quiet while the bar carries its one task, and speaks again for a second task or a done one
//   node tests/first-minute.mjs
// ════════════════════════════════════════════════════════════════════════
import { openFirstScreen } from '../src/app/first-entry.js';
import { taskLine, groundSteps } from '../src/shell/widgets/hunt-topbar.js';
import { recruitRows } from '../src/shell/widgets/party-panel.js';
import { tallyInBar } from '../src/shell/widgets/tally-hud.js';
import { parseTally } from '../src/session/tally-sections.js';
import { tallyTask } from '../src/data/tally-tasks.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { gainsFigures } from '../src/hunt-view/hud-ledger.js';

const FIRST_HUNT = 'mill_cellar';   // where the coach's first card sends a new hero (src/data/hunt-tutorial.js to_the_cellar)
const FIRST_TASK = 'cellar_giant_rats';   // Tamsin's rat task (src/data/tally-tasks.js), which a player takes at the Task Board
let fails = 0;
const check = (id, ok, got) => { console.log((ok ? '  ok  ' : '  RED ') + id + (ok ? '' : ' -- ' + JSON.stringify(got))); if (!ok) fails++; };

const tally = (held, weight = null) => ({ per_day: 10, held_max: 3, paid_today: 0, weight, held, order: [], recent: [] });
const rats = (kills, done = false, hunt = FIRST_HUNT) => ({ place: 0, task: FIRST_TASK, hunt, monster: 'rat', kills, target: 15, done });
const parseHeld = (r) => parseTally(tally([r])).held[0];
const csOf = (sec, extra = {}) => Object.assign({ slot: 0, status: 'open', read: (k) => sec[k] }, extra);

// FM-1
{
  check('FM-1 the task and the ground are real rows, on one ground', tallyTask(FIRST_TASK) && tallyTask(FIRST_TASK).hunt === FIRST_HUNT && !!HUNT_GROUNDS[FIRST_HUNT], tallyTask(FIRST_TASK));
  const offer = (ready = true) => ({ ready, at: 1, level: 1, first: 0, slots: [1, 2, 3], sets: ['tank', 'mage', 'healer'] });
  const level = (xp) => ({ level: 1, xp, into: xp, next: 100, in_level: xp, need: 100 });
  const opens = (sections, iron = true) => { const opened = []; const said = openFirstScreen({ open: (id) => opened.push(id) }, { characters: () => sections.map((s) => csOf(s)) }, iron); return { said, opened }; };
  const fresh = opens([{ recruits: offer(), level: level(0) }]);
  check('FM-1 a new account opens on the recruits window', fresh.said === true && fresh.opened.join() === 'recruit', fresh);
  const old = opens([{ recruits: offer(), level: level(0) }], false);
  check('FM-1 the old look opens it on All characters', old.said === true && old.opened.join() === 'characters', old);
  for (const [why, sec] of [['a hero who has fought', { recruits: offer(), level: level(40) }], ['recruits not ready', { recruits: offer(false), level: level(0) }],
    ['a full company', { level: level(0) }], ['a Level never sent', { recruits: offer() }]]) {
    const r = opens([sec]);
    check('FM-1 it stays shut for ' + why, r.said === false && r.opened.length === 0, r);
  }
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
