#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/quests.mjs — A NEW ACCOUNT IS LED BY QUESTS THAT PAY, AND AN OLDER ONE LOSES NOTHING.
//
//   node tests/quests.mjs             the guard
//   node tests/quests.mjs --selftest  each planted fault must go red
//
//   Q-1  the server's two tables hold src/data/quests.js row for row (3505-account-quests.sql)
//   Q-2  every reward is an item of the game, every window a window, every card a tutorial row, every line in the text table
//   Q-3  the windows open one Level at a time from 5 to 15: never more than one window of a quest's own past Level 5's town basics, and none after 15
//   Q-4  an account with no `quests` section sees exactly the windows it saw before; Show every window still shows all; a party invite still opens Party
//   Q-5  a locked key names the quest's Level
//   Q-6  the quest led to: a finished one first, then the first open one with a press; a Level to reach is never the card
//   Q-8  every piece paid can be put on at the Level it is paid, so the card needs no Required Level (tests/qa13-words.mjs QX-NEED names it)
//   Q-9  the card never stands beside its own Claim: a ring on the card is no control of the screen (played 2026-12-28: it slid under Chat)
//   Q-7  the card: a hunt and the first hunt keep the coach's; the first hunting ground has no Start Hunt of its own and leads through Hunts; finished, it is a Claim
// ci-step: client-guards | Quests - a new account is led by quests that pay, its windows open by Level, an older account loses nothing
// ci-run: node tests/quests.mjs
// ci-run: node tools/mutant-gate.mjs node tests/quests.mjs --selftest
// mutant-anchors: none — every plant is a changed row or function in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { QUESTS, KITS, LATER, questWindowLevel } from '../src/data/quests.js';
import { ITEMS } from '../src/data/items.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { HUNT_TUTORIAL } from '../src/data/hunt-tutorial.js';
import { SHOW_EVERY_WINDOW } from '../src/data/the-path.js';
import { QUESTS_TEXT } from '../src/data/text/quests.js';
import { questsOf, currentQuest, paysOf } from '../src/session/quest-sections.js';
import { pathShows, opensAtLevel } from '../src/session/path-sections.js';
import { questCard } from '../src/shell/quest-card.js';
import { rowNeed } from '../src/shell/gear-gate.js';
import { ringedOnHud } from '../src/shell/iron-tip.js';

/* hr_quests and hr_quest_pays, as src/data/quests.js has them: [quest_id, ord, level, fact, arg, n] and [quest_id, who, set_id ('' for every set), item_id, qty] */
const questRows = () => QUESTS.map((q, i) => [q.id, i + 1, q.level, q.done.fact, q.done.arg || null, q.done.n]);
const payRows = () => QUESTS.flatMap((q) => q.pays.flatMap(([who, what, qty]) => (Object.hasOwn(KITS, what)
  ? Object.keys(KITS[what]).sort().map((set) => [q.id, who, set, KITS[what][set], qty]) : [[q.id, who, '', what, qty]])));

const SQL = readFileSync(new URL('../supabase/migrations/3505-account-quests.sql', import.meta.url), 'utf8');

/* the rows an `insert into public.<table>` holds, each as its values */
function sqlRows(sql, table) {
  const at = sql.indexOf('insert into public.' + table + ' ('), from = sql.indexOf('values', at), end = sql.indexOf(';', from);
  return at < 0 ? [] : [...sql.slice(from, end).matchAll(/\(([^()]*)\)/g)].map((m) => m[1].split(',').map((v) => { const s = v.trim(); return s === 'null' ? null : s.startsWith("'") ? s.slice(1, -1) : Number(s); }));
}

const hero = ({ level, quests, hunt = null, residue = {}, invite = false }) => {
  const sec = { quests: quests === undefined ? null : quests, hunt, level: { xp: level * 100, level, into: 0, need: 100 } };
  if (invite) sec.party_invites = [{ id: '00000000-0000-4000-8000-0000000000aa', hunt: null, from: 'Wrenna' }];
  return { slot: 0, status: 'open', record: { residue }, read: (k) => sec[k], setResidue: () => true };
};
const LAUNCH = SHELL_WINDOWS.map((w) => w.id);
const open = (id, done = false) => ({ id, done, gives: [{ slot: 0, item: 'turnip_juice', qty: 3 }, { slot: 1, item: 'turnip_juice', qty: 2 }] });
const Q = (claimed, ...rows) => ({ claimed, open: rows });

function run(x) {
  const bad = [], ok = (id, yes, words) => { if (!yes) bad.push(id + ' ' + words); };
  const same = (a, b) => JSON.stringify([...a].map((r) => JSON.stringify(r)).sort()) === JSON.stringify([...b].map((r) => JSON.stringify(r)).sort());
  ok('Q-1', same(sqlRows(x.sql, 'hr_quests'), questRows()), 'hr_quests is not src/data/quests.js');
  ok('Q-1', same(sqlRows(x.sql, 'hr_quest_pays'), payRows()), 'hr_quest_pays is not src/data/quests.js');

  const windows = new Set(LAUNCH), cards = new Set(HUNT_TUTORIAL.map((r) => r.id));
  for (const [q, , , item] of payRows()) ok('Q-2', Object.hasOwn(ITEMS, item), q + ' pays ' + item + ', no item of the game');
  for (const q of QUESTS) {
    for (const w of [...q.opens, q.win]) ok('Q-2', windows.has(w), q.id + ' names ' + w + ', no window');
    ok('Q-2', !q.card || cards.has(q.card), q.id + ' is led by ' + q.card + ', no tutorial row');
    ok('Q-2', !!QUESTS_TEXT['one_' + q.id + '_t'] && !!QUESTS_TEXT['one_' + q.id] && (!q.leads || q.id === 'mill_cellar' || !!QUESTS_TEXT['one_' + q.id + '_in']), q.id + ' has no words');
  }
  for (const w of Object.keys(LATER)) ok('Q-2', windows.has(w), 'LATER names ' + w + ', no window');
  for (const k of Object.keys(KITS)) ok('Q-2', Object.keys(KITS[k]).length === 9, k + ' misses a starting set');

  const seen = (lv, quests, more) => new Set(LAUNCH.filter(x.shows([hero({ level: lv, quests, ...more })], null)));
  let was = seen(1, Q([]));
  for (let lv = 2; lv <= 30; lv++) {
    const now = seen(lv, Q([])), fresh = [...now].filter((w) => !was.has(w) && questWindowLevel(w));
    ok('Q-3', lv === 5 || lv === 15 || fresh.length <= 1, 'Level ' + lv + ' opens ' + fresh.join(', '));
    ok('Q-3', lv <= 15 || !fresh.length, 'Level ' + lv + ' still opens ' + fresh.join(', '));
    ok('Q-3', [...was].every((w) => now.has(w)), 'Level ' + lv + ' takes a window away');
    was = now;
  }
  ok('Q-3', LAUNCH.every((w) => !questWindowLevel(w) || was.has(w)), 'a window never opens');
  ok('Q-3', !seen(4, Q([])).has('shop') && !seen(6, Q([])).has('tally') && seen(7, Q([])).has('tally'), 'a window stands open before its quest');

  for (const w of ['havora', 'hearth', 'training', 'tower', 'shop']) ok('Q-4', seen(1).has(w), 'an account older than the quests lost ' + w);
  ok('Q-4', seen(5).has('market') && seen(5).has('skills-trade'), 'an account older than the quests lost a window at Level 5');
  ok('Q-4', seen(1, Q([]), { residue: { [SHOW_EVERY_WINDOW.field]: { on: true, at: 5 } } }).size === LAUNCH.length, 'Show every window hides one');
  ok('Q-4', !seen(1, Q([])).has('hunt-party') && seen(1, Q([]), { invite: true }).has('hunt-party'), 'a party invite waits behind a hidden window');

  ok('Q-5', opensAtLevel('farm', true) === 9 && opensAtLevel('farm') !== 9, 'the Farm\'s key does not say Level 9');

  for (const q of QUESTS) {
    const level = q.done.fact === 'level' ? Math.max(q.level, q.done.n) : q.level;
    const sec = { level: { xp: 100, level, into: 0, need: 100 }, skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, { xp: 1, level: 1 }])) };
    for (const [id, , , item] of x.pays()) if (id === q.id) ok('Q-8', rowNeed({ slot: 0, read: (k) => sec[k], record: { residue: {} }, serverNow: () => 0 }, item) === '', id + ' pays ' + item + ' to a hero too low for it');
  }

  const ring = (inside) => ({ offsetHeight: 30, getClientRects: () => [1], closest: (sel) => (inside && sel.includes(inside) ? {} : null) });
  const doc = (...els) => ({ querySelectorAll: () => els }), dock = ring('');
  ok('Q-9', x.ringed(doc(ring('.hs-pointer'))) === null, 'the card stands beside its own Claim');
  ok('Q-9', (x.ringed(doc(ring('.hs-pointer'), dock)) || {}).ring === dock, 'a control on the screen is no longer found');

  const cur = (...rows) => (currentQuest(questsOf(hero({ level: 12, quests: Q(['mill_cellar'], ...rows) }))) || {}).id;
  ok('Q-6', cur(open('talents'), open('task', true)) === 'task', 'a finished quest does not come first');
  ok('Q-6', cur(open('iron'), open('fish')) === 'fish', 'a Level to reach is led to');
  ok('Q-6', questsOf(hero({ level: 5, quests: Q([], open('nonsense')) })).open.length === 0, 'a quest this build does not know is shown');
  ok('Q-6', JSON.stringify(paysOf(questsOf(hero({ level: 5, quests: Q([], open('sewer')) })).open[0])) === '[{"item":"turnip_juice","qty":5}]', 'two heroes\' pay is not one line');

  const at = (quests, { hunt = null, top = [] } = {}) => {
    const cs = hero({ level: 6, quests, hunt }), ctx = { character: cs, doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' } }, wm: { rows: () => SHELL_WINDOWS, openIds: () => top, isOpen: (w) => top.includes(w) } };
    return x.card(ctx, questsOf(cs), { tips: true, stand: (_, c) => c }, () => 'usual');
  };
  ok('Q-7', at(Q([], open('mill_cellar'))) === 'usual', 'the first hunt\'s own cards are gone');
  ok('Q-7', at(Q(['mill_cellar'], open('sewer')), { hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } }) === 'usual', 'a quest stands over a hunt');
  const go = at(Q(['mill_cellar'], open('sewer')));
  ok('Q-7', !!go && !go.start && !go.claim && go.win === 'hunts' && JSON.stringify(go.rings || []).includes('hunts'), 'the first hunting ground does not lead through Hunts');
  const inside = at(Q(['mill_cellar'], open('sewer')), { top: ['hunts'] });
  ok('Q-7', !!inside && inside.ring && inside.ring.hunt === 'millrace_sewer' && !inside.rings, 'inside Hunts nothing leads to The Sewer');
  const pay = at(Q(['mill_cellar'], open('sewer', true)));
  ok('Q-7', !!pay && pay.claim === true && JSON.stringify(pay.rings).includes('coach-claim'), 'a finished quest has no Claim');
  const far = at(Q(['mill_cellar'], open('hearth', true))), there = at(Q(['mill_cellar'], open('hearth', true)), { top: ['hearth'] });
  ok('Q-7', !far.claim && there.claim === true, 'a place to see is paid before it is seen');
  return bad;
}

const real = { sql: SQL, shows: pathShows, card: questCard, pays: payRows, ringed: ringedOnHud };
if (process.argv.includes('--selftest')) {
  const plants = [
    ['a reward raised on the server alone', { ...real, sql: SQL.replace("'turnip_juice', 40)", "'turnip_juice', 400)") }, 'Q-1'],
    ['every window from Level 1', { ...real, shows: () => () => true }, 'Q-3'],
    ['every account led by quests', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => h.read(k) || (k === 'quests' ? Q([]) : null) })), a) }, 'Q-4'],
    ['the one-press Start Hunt back on the first ground', { ...real, card: (...a) => { const c = questCard(...a); return c && c.id === 'go_below' ? { ...c, start: 'millrace_sewer' } : c; } }, 'Q-7'],
    ['a claim that is no claim', { ...real, card: (...a) => { const c = questCard(...a); return c && c.claim ? { ...c, claim: false } : c; } }, 'Q-7'],
  ];
  plants.push(['a Level 10 weapon paid at Level 1', { ...real, pays: () => [...payRows(), ['mill_cellar', 'each', 'tank', 'iron_sword', 1]] }, 'Q-8'],
    ['the card rings itself', { ...real, ringed: (d) => { const e = d.querySelectorAll()[0]; return { ring: e }; } }, 'Q-9']);
  let missed = 0;
  for (const [name, x, id] of plants) { const hit = run(x).some((b) => b.startsWith(id)); if (!hit) missed++; console.log((hit ? '✓ ' : '✗ ') + name + ' → ' + id); }
  process.exit(missed ? 1 : 0);
}
const bad = run(real);
for (const b of bad) console.error('✗ ' + b);
if (!bad.length) console.log('✓ quests: ' + QUESTS.length + ' quests, the server\'s rows, the windows by Level, older accounts untouched, the card');
process.exit(bad.length ? 1 : 0);
