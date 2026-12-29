#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/path-reveal.mjs — THE PATH DECIDES WHICH WINDOWS THE TOP BAR SHOWS (lane/ux-reveal; 02-architecture.md 8b.2 item 2, 8b.6 lane 3).
//
//   PR-1  a Level 1 hero who has never hunted sees Hunts, Inventory, Character, Book, Friends and the Places menu's Shop and Tamsin's
//         tally, and not Work, Storage, Market, Farm, House, Party or Clan (Friends from the start: fit bar C7)
//   PR-2  each step opens exactly its windows: the first hunt's end and Level 5 give Storage, Level 5 the Market (the Weighhouse,
//         market release 1: hunt-tutorial.js WEIGHHOUSE_LEVEL), a party gives Party, Clan and Work (the first meal is cooked before The Sewer, 2026-12-25), Level 6 Farm and House.
//         Leaderboards from Level 1
//   PR-3  fail open: a hero whose Level the server has not told hides nothing, and a window no Path row opens is always shown
//   PR-4  every launcher window is either opened by a Path row or deliberately always shown, so a new window can't be left out
//   PR-5  Settings Show every window shows them all, and its residue field is allowlisted
//   PR-6  a hidden window's key does nothing (the window manager's keyable), and is told of with the Level that opens it
//   PR-7  the welcome back totals: the party's row under the table for two or more heroes that hunted, none for one; it sums the gold
//         and never the Levels (qa-mid-1211: "Party +20" stood in the Level column, a figure no hero has)
//
//   PR-8  a party invite waiting at Level 2 shows the Party window, where it is answered, and only while it waits (fit bar C7)
//   PR-9  the Market opens where the server's gate does (hr_market_eligible): a hero under Level 5 whose company holds a MAKING trade at its
//         bench level (30) sees the Weighhouse; one level short, or a gathering trade however high, does not (EA fit pass, lane/market-reach)
//   PR-10 a clan joined or inviting the account (social-session.js clanDoor) shows the Clan at Level 1 and nothing else; without it the
//         Path's own reveal stands (first-hour audit 2026-12-18). Its planted defects are tests/chat-social.mjs CN-4's
//
//   node tests/path-reveal.mjs
// mutant-anchors: none — plain test, no --mutate
// ci-step: client-guards | Path reveal - the top bar by the Path, the welcome back totals
// ci-run: node tests/path-reveal.mjs
// ════════════════════════════════════════════════════════════════════════
import { pathShows, pathFactsOf, windowShownFor, opensAtLevel, OPENED_BY } from '../src/session/path-sections.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { SHOW_EVERY_WINDOW } from '../src/data/the-path.js';
import { RESIDUE_FIELDS } from '../src/session/residue.js';
import { createWindowManager } from '../src/shell/window-manager.js';
import { pathKeys } from '../src/shell/key-locked.js';
import { resultsOf } from '../src/shell/away-party.js';

let fails = 0;
const check = (id, ok, msg) => { if (!ok) { fails++; console.log('  ✗ ' + id + ' ' + msg); } else console.log('  ✓ ' + id + ' ' + msg); };

const LV = (level) => ({ xp: 100, level, into: 1, need: 100 });
function hero({ level = 1, grounds = null, ended = null, party = false, job = false, invite = false, trades = null, residue = {} } = {}) {
  const sec = {
    level: level ? LV(level) : undefined,
    hunt_bests: grounds ? { min_ms: 60000, grounds } : undefined,
    hunt: ended ? { session_id: 's1', hunt_id: 'mill_cellar', ended: true, session: { end_reason: ended } } : undefined,
    trade_jobs: trades ? { trades, job: null } : job ? { trades: {}, job: { id: 'j', recipe: 'cook_shrimp', count: 1, started_at: '2026-12-07T00:00:00Z', ends_at: '2026-12-07T01:00:00Z' } } : undefined,
    party_invites: invite ? [{ id: '00000000-0000-4000-8000-0000000000aa', hunt: null, from: 'Wrenna' }] : undefined,
    party: party ? { id: '00000000-0000-4000-8000-000000000001', self_seat: 0, leader_seat: 0, members: [{ seat: 0, name: 'A', slot: 0 }, { seat: 1, name: 'B', slot: 1 }] } : undefined,
  };
  return { read: (k) => sec[k], record: { residue } };
}
const launchers = SHELL_WINDOWS.filter((r) => r.launcher !== false && r.gm !== true).map((r) => r.id);
const shownSet = (heroes) => { const s = pathShows(heroes); return new Set(launchers.filter(s)); };

/* PR-1 */
{
  const s = shownSet([hero({ level: 1 })]);
  const want = ['hunts', 'inventory', 'character', 'wiki', 'shop', 'tally', 'friends', 'honor'];   // the Leaderboards from Level 1 (Tyler 2026-12-19, the open beta)
  const hidden = ['skills-trade', 'storage', 'market', 'farm', 'house', 'hunt-party', 'clan'];
  check('PR-1', want.every((w) => s.has(w)) && hidden.every((w) => !s.has(w)), 'Level 1 shows ' + want.join(', ') + ' and hides ' + hidden.join(', ') + ' (shown: ' + [...s].join(', ') + ')');
}
/* PR-2 */
{
  const base = shownSet([hero({ level: 1 })]);
  const step = (name, h, adds) => {
    const s = shownSet([h]);
    const gained = [...s].filter((w) => !base.has(w)).sort();
    check('PR-2', JSON.stringify(gained) === JSON.stringify([...adds].sort()), name + ' adds exactly ' + adds.join(', ') + ' (got ' + gained.join(', ') + ')');
  };
  step('Level 5', hero({ level: 5 }), ['storage', 'hunt-party', 'clan', 'skills-trade', 'market']);
  step('a party seat at Level 2', hero({ level: 2, party: true }), ['hunt-party', 'clan', 'skills-trade']);
  step('Level 6', hero({ level: 6 }), ['storage', 'hunt-party', 'clan', 'skills-trade', 'farm', 'house', 'market']);
  step('a trade job at Level 3', hero({ level: 3, job: true }), ['skills-trade', 'farm', 'house', 'market']);
  step('Level 10', hero({ level: 10 }), ['storage', 'hunt-party', 'clan', 'skills-trade', 'farm', 'house', 'market']);
  step('Level 16', hero({ level: 16 }), ['storage', 'hunt-party', 'clan', 'skills-trade', 'farm', 'house', 'market']);
  /* the account's Level is its highest hero's: a Level 1 hero beside a Level 10 one is not hidden from Work */
  check('PR-2', shownSet([hero({ level: 1 }), hero({ level: 10 })]).has('skills-trade'), 'a new hero beside a Level 10 one keeps Work');
}
/* PR-3 */
{
  check('PR-3', pathFactsOf([hero({ level: 0 })]) === null && shownSet([hero({ level: 0 })]).size === launchers.length, 'no Level from the server hides nothing');
  check('PR-3', windowShownFor('settings', { level: 1, events: new Set(['start']) }), 'a window no row opens (Settings) is shown');
}
/* PR-4 */
{
  /* the arena stands there once the server says it is open to the account, whatever the Level: every kit in it is on loan */
  /* ...and the daily reward once the server sends it: an account without Premium has no such row */
  const ALWAYS = new Set(['arena', 'daily', 'settings', 'report', 'patch-notes', 'quests', 'plan-share', 'havora', 'hearth', 'training', 'tower']);
  const loose = launchers.filter((w) => !OPENED_BY.has(w) && !ALWAYS.has(w));
  check('PR-4', loose.length === 0, 'every launcher window is opened by a Path row or listed as always shown' + (loose.length ? ' (loose: ' + loose.join(', ') + ')' : ''));
}
/* PR-5 */
{
  const all = shownSet([hero({ level: 1, residue: { [SHOW_EVERY_WINDOW.field]: { on: true, at: 5 } } })]);
  check('PR-5', all.size === launchers.length, 'Show every window lists all ' + launchers.length + ' launcher windows');
  check('PR-5', RESIDUE_FIELDS.includes(SHOW_EVERY_WINDOW.field), 'its residue field is allowlisted');
}
/* PR-6 */
{
  const told = [];
  const wm = createWindowManager({ windows: SHELL_WINDOWS, isPhone: () => false, world: () => ({ width: 1280, height: 720 }), schedule: () => 0,
    keyable: (id) => id !== 'skills-trade', keyShut: (row) => told.push(row.id) });
  const press = (key) => wm.handleKey({ key, target: null, ctrlKey: false, metaKey: false, altKey: false });
  const work = SHELL_WINDOWS.find((r) => r.id === 'skills-trade').key, bag = SHELL_WINDOWS.find((r) => r.id === 'inventory').key;
  press(work); press(bag);
  check('PR-6', !wm.openIds().includes('skills-trade') && wm.openIds().includes('inventory'), 'a hidden window\'s key does nothing, a shown one opens');
  const one = [hero({ level: 1 })], ctx = { peers: () => one, account: null };
  const keys = (ui) => pathKeys({ documentElement: { getAttribute: () => ui, dataset: { ui } } }, () => ctx);
  check('PR-6', keys('iron').keyable('characters') && !keys('iron').keyable('storage') && !keys('').keyable('characters'), 'the new top bar always has Heroes, so its key works from Level 1; today\'s does as its Path says');
  /* the new interface says when it opens (src/shell/key-locked.js): the Level at which the Path shows it whatever happens first */
  check('PR-6', told.join() === 'skills-trade', 'only the hidden window\'s key is told of (' + told.join() + ')');
  const late = SHELL_WINDOWS.filter((r) => r.key && !windowShownFor(r.id, pathFactsOf([hero({ level: 1 })])));
  const wrong = late.filter((r) => { const at = opensAtLevel(r.id); return !(at > 1) || pathShows([hero({ level: at - 1 })])(r.id) || !pathShows([hero({ level: at })])(r.id); });
  check('PR-6', late.length >= 6 && !wrong.length, 'each key a Level 1 hero has no window for names the Level that opens it (' + late.map((r) => r.id + ' ' + opensAtLevel(r.id)).join(', ') + ')');
}
/* PR-7 */
{
  const line = (slot, name, lvFrom, lvTo, gold, kills) => ({ slot, key: 'k' + slot, facts: { name, lvFrom, lvTo, gold, kills } });
  const two = resultsOf([line(0, 'A', 5, 9, 12000, 400), line(1, 'B', 5, 8, 3000, 350)]);
  check('PR-7', JSON.stringify(two.total) === '{"gold":15000}' && two.rows.length === 2, 'two heroes give the party row, its gold and no Levels (' + JSON.stringify(two.total) + ')');
  check('PR-7', resultsOf([line(0, 'A', 5, 9, 12000, 400)]).total === null, 'one hero gives none (its row is the total)');
  check('PR-7', resultsOf([line(0, 'A', 5, 9, 12000, 400), { slot: 1, work: true, facts: { kills: 9 } }]).total === null, 'a work line is no hunt');
}
/* PR-8 */
{
  const waits = shownSet([hero({ level: 2, invite: true })]), after = shownSet([hero({ level: 2 })]);
  check('PR-8', waits.has('hunt-party') && waits.has('friends') && !waits.has('clan'), 'an invite waiting at Level 2 shows Party (and Friends), not the Clan');
  check('PR-8', !after.has('hunt-party'), 'once answered, Party waits for its row again');
}
/* PR-9 */
{
  const at = (trades) => shownSet([hero({ level: 3, trades })]).has('market');
  check('PR-9', at({ cooking: { xp: 1, level: 30 } }), 'a Level 3 hero with Cooking 30 (a making trade at the bench gate) sees the Market');
  check('PR-9', !at({ cooking: { xp: 1, level: 29 } }) && !at({ mining: { xp: 1, level: 60 } }), 'Cooking 29, or Mining 60 (gathering), opens nothing');
}
/* PR-10 */
{
  const one = [hero({ level: 1 })], s = pathShows(one, { social: { clanDoor: true } }), base = shownSet(one);
  const got = launchers.filter(s).filter((w) => !base.has(w));
  check('PR-10', got.join() === 'clan', 'a Level 1 account in a clan, or invited to one, gets exactly the Clan (got ' + got.join() + ')');
  check('PR-10', !pathShows(one, { social: { clanDoor: false } })('clan') && !pathShows(one)('clan'), 'with neither, the Clan waits for its row');
}

if (fails) { console.log('path-reveal: ' + fails + ' red'); process.exit(1); }
console.log('path-reveal: green');
