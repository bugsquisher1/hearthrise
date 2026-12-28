#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/quests.mjs — A NEW ACCOUNT IS LED BY QUESTS THAT PAY, AND AN OLDER ONE LOSES NOTHING.
//
//   node tests/quests.mjs             the guard
//   node tests/quests.mjs --selftest  each planted fault must go red
//
//   Q-1  the server's two tables hold src/data/quests.js row for row (3505-account-quests.sql)
//   Q-2  every reward is an item of the game, every window a window, every card a tutorial row, every line in the text table
//   Q-3  FIRST STEPS IS ONE SITTING: eight steps, all of them on offer from Level 5; a window it holds opens with its own step and never shuts again, and
//        Skip Tutorial leaves exactly the windows an older account of that Level has
//   Q-12 AFTER IT A WINDOW OPENS WITH ITS OWN QUEST (47 buttons, then eight windows at once, reviewed 2026-12-28): a night away opens three at most, a window once
//        open never shuts while quests come and go, and each is open OPEN_ANYWAY Levels past its quest for a player who leaves the quests alone
//   Q-13 the screen grows with the steps: fewer parts each step, none held after the last or once skipped, nothing for an older account; the stylesheets hide what the
//        list names, and never a control that is ringed
//   Q-4  an account with no `quests` section sees exactly the windows it saw before; Show every window still shows all; a party invite still opens Party
//   Q-5  a key First Steps holds shut says so
//   Q-6  the quest led to: the step it is on, alone; after the last step, or skipped, none leads unasked
//   Q-8  every piece paid can be put on at the Level it is paid, so the card needs no Required Level (tests/qa13-words.mjs QX-NEED names it)
//   Q-9  the card never stands beside its own Claim: a ring on the card is no control of the screen (played 2026-12-28: it slid under Chat)
//   Q-7  the card: a hunt and the first hunt keep the coach's; the first hunting ground has no Start Hunt of its own and leads through Hunts; finished, it is a Claim
//   Q-10 the rest of the game waits in the Tasks list: on the card only once followed, never for being finished, and the list holds the finished ones and three to
//        do. Together the quests are about every system of the live game, and one that needs another player stands behind nothing
//   Q-11 no card over a window it is not about; a followed quest shows with tips off; after the first reward a hunt has its warnings and no lessons
// ci-step: client-guards | Quests - a new account is led by a short tutorial that pays, then by goals it picks, an older account loses nothing
// ci-run: node tests/quests.mjs
// ci-run: node tools/mutant-gate.mjs node tests/quests.mjs --selftest
// mutant-anchors: none — every plant is a changed row or function in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { QUESTS, KITS, FIRST_STEPS, SKIP_STEPS, OPEN_ANYWAY, HUD_FROM } from '../src/data/quests.js';
import { ITEMS } from '../src/data/items.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { HUNT_TUTORIAL } from '../src/data/hunt-tutorial.js';
import { RESIDUE_FIELDS } from '../src/session/residue.js';
import { SHOW_EVERY_WINDOW } from '../src/data/the-path.js';
import { QUESTS_TEXT } from '../src/data/text/quests.js';
import { questsOf, currentQuest, listedQuests, paysOf, stepShuts, laterParts } from '../src/session/quest-sections.js';
import { pathShows } from '../src/session/path-sections.js';
import { lessonsPut } from '../src/shell/quest-door.js';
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
const STEP_WINDOWS = QUESTS.flatMap((q) => q.opens);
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
    ok('Q-2', !!QUESTS_TEXT['one_' + q.id + '_t'] && !!QUESTS_TEXT['one_' + q.id + '_g'] && !!QUESTS_TEXT['one_' + q.id] && (!q.leads || q.id === 'mill_cellar' || !!QUESTS_TEXT['one_' + q.id + '_in']), q.id + ' has no words');
  }
  for (const w of STEP_WINDOWS) ok('Q-2', windows.has(w), 'First Steps names ' + w + ', no window');
  for (const k of Object.keys(KITS)) ok('Q-2', Object.keys(KITS[k]).length === 9, k + ' misses a starting set');

  const seen = (lv, quests, more) => new Set(LAUNCH.filter(x.shows([hero({ level: lv, quests, ...more })], null)));
  const ids = FIRST_STEPS.map((q) => q.id), skip = { residue: { [SKIP_STEPS.field]: { on: true, at: 5 } } }, eq = (m, n) => [...m].sort().join() === [...n].sort().join();
  ok('Q-3', ids.length === 8 && FIRST_STEPS.every((q) => q.level <= 5) && QUESTS.slice(0, 8).every((q) => q.first), 'First Steps is ' + ids.length + ' steps, up to Level ' + Math.max(...FIRST_STEPS.map((q) => q.level)));
  let was = seen(5, Q([]));
  FIRST_STEPS.forEach((q, i) => {
    const now = seen(5, Q(ids.slice(0, i))), held = STEP_WINDOWS.filter((w) => now.has(w));
    ok('Q-3', q.opens.every((w) => now.has(w)) && [...was].every((w) => now.has(w)) && held.length === FIRST_STEPS.slice(0, i + 1).flatMap((r) => r.opens).length, 'step ' + (i + 1) + ' shows ' + held);
    was = now;
  });
  for (const lv of [5, 8, 15]) ok('Q-3', eq(seen(lv, Q(['mill_cellar']), skip), seen(lv)), 'skipped, a Level ' + lv + ' account has other windows than an older one');
  ok('Q-3', RESIDUE_FIELDS.includes(SKIP_STEPS.field), 'Skip Tutorial is forgotten on a reload');

  const side0 = QUESTS.slice(8), offered = (lv, paid) => side0.filter((q) => q.level <= lv && !paid.includes(q.id)).map((q) => open(q.id)), late = STEP_WINDOWS.filter((w) => !FIRST_STEPS.some((q) => q.opens.includes(w)));
  const lateAt = (lv, paid) => late.filter((w) => seen(lv, Q([...ids, ...paid], ...offered(lv, paid))).has(w));
  ok('Q-12', lateAt(8, []).join() === 'havora,hearth' && lateAt(12, []).length <= 3 && lateAt(17, []).length <= 4, 'the tutorial or a night away ends with ' + lateAt(17, []));
  const paid = []; let had = lateAt(17, []);
  for (const q of side0.filter((x2) => x2.level <= 17)) { paid.push(q.id); const now = lateAt(17, paid); ok('Q-12', had.every((w) => now.includes(w)), q.id + ' paid shuts ' + had.filter((w) => !now.includes(w))); had = now; }
  ok('Q-12', late.every((w) => had.includes(w)), 'every quest paid leaves shut ' + late.filter((w) => !had.includes(w)));
  ok('Q-12', late.every((w) => lateAt(side0.find((q) => q.opens.includes(w)).level + OPEN_ANYWAY, []).includes(w)), 'a player who leaves the quests alone never gets a window');

  const parts = (...a) => x.parts([hero(...a)]); let more = Infinity;
  FIRST_STEPS.forEach((q, i) => { const p = parts({ level: 5, quests: Q(ids.slice(0, i)) }); ok('Q-13', p.length <= more && p.includes('tools') && p.includes('home'), 'step ' + (i + 1) + ' holds ' + p); more = p.length; });
  ok('Q-13', parts({ level: 8, quests: Q(ids, open('hearth')) }).join() === 'home' && !parts({ level: 5, quests: Q([]), ...skip }).length && !parts({ level: 1 }).length, 'the screen stays small after the tutorial, or for an older account');
  for (const k of [...Object.keys(HUD_FROM).filter((n) => n !== 'chat'), 'home']) for (const [f, css] of x.css) if (k !== 'work' || f === 'iron') ok('Q-13', css.includes('[data-later~="' + k + '"]'), f + ' hides nothing for ' + k);

  for (const w of ['havora', 'hearth', 'training', 'tower', 'shop']) ok('Q-4', seen(1).has(w), 'an account older than the quests lost ' + w);
  ok('Q-4', seen(5).has('market') && seen(5).has('skills-trade'), 'an account older than the quests lost a window at Level 5');
  ok('Q-4', seen(1, Q([]), { residue: { [SHOW_EVERY_WINDOW.field]: { on: true, at: 5 } } }).size === LAUNCH.length, 'Show every window hides one');
  ok('Q-4', !seen(1, Q([])).has('hunt-party') && seen(1, Q([]), { invite: true }).has('hunt-party'), 'a party invite waits behind a hidden window');

  const shut = stepShuts([hero({ level: 5, quests: Q(['mill_cellar', 'sewer']) })]);
  ok('Q-5', !!shut && shut('farm') && !shut('talents') && !shut('inventory') && stepShuts([hero({ level: 5 })]) === null, 'a key First Steps holds shut does not say so');

  for (const q of QUESTS) {
    const level = q.done.fact === 'level' ? Math.max(q.level, q.done.n) : q.level;
    const sec = { level: { xp: 100, level, into: 0, need: 100 }, skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, { xp: 1, level: 1 }])) };
    for (const [id, , , item] of x.pays()) if (id === q.id) ok('Q-8', rowNeed({ slot: 0, read: (k) => sec[k], record: { residue: {} }, serverNow: () => 0 }, item) === '', id + ' pays ' + item + ' to a hero too low for it');
  }

  const ring = (inside) => ({ offsetHeight: 30, getClientRects: () => [1], closest: (sel) => (inside && sel.includes(inside) ? {} : null) });
  const doc = (...els) => ({ querySelectorAll: () => els }), dock = ring('');
  ok('Q-9', x.ringed(doc(ring('.hs-pointer'))) === null, 'the card stands beside its own Claim');
  ok('Q-9', (x.ringed(doc(ring('.hs-pointer'), dock)) || {}).ring === dock, 'a control on the screen is no longer found');

  const cur = (claimed, more, ...rows) => (x.cur(questsOf(hero({ level: 12, quests: Q(claimed, ...rows), ...more }))) || {}).id;
  ok('Q-6', cur(['mill_cellar', 'sewer'], {}, open('talents'), open('task', true), open('fish')) === 'talents' && questsOf(hero({ level: 12, quests: Q(['mill_cellar', 'sewer'], open('talents'), open('fish', true)) })).open.length === 1, 'First Steps does not lead one step at a time');
  ok('Q-6', cur(ids, {}, open('fish')) === undefined && cur(['mill_cellar'], skip, open('talents'), open('fish')) === undefined, 'a quest leads unasked after the tutorial');
  ok('Q-6', questsOf(hero({ level: 5, quests: Q([], open('nonsense')) })).open.length === 0, 'a quest this build does not know is shown');
  ok('Q-6', JSON.stringify(paysOf(questsOf(hero({ level: 5, quests: Q(ids.slice(0, 1), open('sewer')) })).open[0])) === '[{"item":"turnip_juice","qty":5}]', 'two heroes\' pay is not one line');

  ok('Q-10', cur(ids, {}, open('mine', true)) === undefined, 'a finished quest takes the card');
  const side = questsOf(hero({ level: 16, quests: Q(ids, open('fish'), open('friend', true), open('loadout'), open('thicket'), open('craft'), open('mine')) }));
  ok('Q-10', x.cur(side, 'mine').id === 'mine', 'a followed quest is not led to');
  ok('Q-10', listedQuests(side).map((q) => q.id).join() === 'friend,fish,loadout,thicket' && listedQuests(side, 'mine')[1].id === 'mine', 'the list holds ' + listedQuests(side).map((q) => q.id));
  ok('Q-10', !side.open.some((q) => q.id === 'craft') && questsOf(hero({ level: 16, quests: Q([...ids, 'mine'], open('craft')) })).open.length === 1, 'a quest stands before the reward it needs');
  ok('Q-10', !QUESTS.some((q) => ['friend', 'clan'].includes(q.after)) && QUESTS.slice(-2).map((q) => q.id).join() === 'friend,clan', 'a quest waits behind another player');
  const about = new Set(QUESTS.flatMap((q) => [q.win, ...q.opens]));
  for (const w of ['hunts', 'talents', 'tally', 'skills-trade', 'farm', 'tower', 'hearth', 'havora', 'training', 'house', 'storage', 'wiki', 'hunt-prep', 'shop', 'market', 'friends', 'clan', 'hunt-party', 'characters'])
    ok('Q-10', about.has(w), 'no quest is about ' + w);

  const at = (quests, { hunt = null, top = [], tips = true, followed = null } = {}) => {
    const cs = hero({ level: 6, quests, hunt }), ctx = { character: cs, doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' } }, wm: { rows: () => SHELL_WINDOWS, openIds: () => top, isOpen: (w) => top.includes(w) } };
    return x.card(ctx, questsOf(cs), { tips, followed, stand: (_, c) => c }, () => ({ u: true }));
  };
  ok('Q-7', at(Q([], open('mill_cellar'))).u === true && !!at(Q([], open('mill_cellar'))).skips, 'the first hunt\'s own cards are gone');
  const S = ids.slice(0, 1), lesson = (min) => ({ hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false, session: { hunt_from: new Date(Date.now() - min * 60000).toISOString() } } });
  ok('Q-7', at(Q(S, open('sewer')), lesson(9)).id === 'quest_home' && at(Q(S, open('sewer')), lesson(1)).id === 'quest_out', 'the lesson hunt never ends, or ends at once');
  ok('Q-7', (at(Q(ids.slice(0, 7), open('again', true)), lesson(0)) || {}).claim === true, 'the last step is not paid where it is done, in the hunt');
  ok('Q-7', at(Q(['mill_cellar'], open('talents')), { hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } }).u === true, 'a quest stands over a hunt');
  const go = at(Q(S, open('sewer')));
  ok('Q-7', !!go && !go.start && !go.claim && go.win === 'hunts' && JSON.stringify(go.rings || []).includes('hunts'), 'the first hunting ground does not lead through Hunts');
  const inside = at(Q(S, open('sewer')), { top: ['hunts'] });
  ok('Q-7', !!inside && inside.ring && inside.ring.hunt === 'millrace_sewer' && !inside.rings, 'inside Hunts nothing leads to The Sewer');
  const pay = at(Q(S, open('sewer', true)));
  ok('Q-7', !!pay && pay.claim === true && JSON.stringify(pay.rings).includes('coach-claim'), 'a finished quest has no Claim');
  const far = at(Q(ids, open('hearth', true)), { followed: 'hearth' }), there = at(Q(ids, open('hearth', true)), { top: ['hearth'], followed: 'hearth' });
  ok('Q-7', !far.claim && there.claim === true, 'a place to see is paid before it is seen');
  /* Q-11: a card never stands over a window it is not about, a followed quest shows with the tips put away, and a hunt after the first reward plays without lessons */
  ok('Q-11', at(Q(S, open('sewer')), { top: ['inventory'] }) === null && at(Q(S, open('sewer', true)), { top: ['inventory'] }) === null, 'a quest stands over another window');
  ok('Q-11', at(Q(S, open('sewer')), { tips: false }) === null && !!at(Q(ids, open('mine')), { tips: false, followed: 'mine' }), 'with the tips away the followed quest is silent, or another speaks');
  const out = (claimed) => x.put(hero({ level: 6, quests: Q(claimed, open('sewer')), hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } }));
  const put = out(['mill_cellar']);
  ok('Q-11', !!put && put.has('king_ahead') && put.has('sewer_target') && put.has('goal') && !put.has('stamina_low') && !put.has('load_shot_hunt') && out([]) === null, 'a hunt is broken into by lessons, or its warnings are gone');
  return bad;
}

const CSS = (n) => readFileSync(new URL('../src/styles/' + n + '.css', import.meta.url), 'utf8');
const real = { sql: SQL, shows: pathShows, card: questCard, pays: payRows, ringed: ringedOnHud, cur: currentQuest, put: lessonsPut, parts: laterParts, css: [['iron', CSS('iron-hud')], ['phone', CSS('shell')]] };
if (process.argv.includes('--selftest')) {
  const plants = [
    ['a reward raised on the server alone', { ...real, sql: SQL.replace("'turnip_juice', 40)", "'turnip_juice', 400)") }, 'Q-1'],
    ['every window at Level 1', { ...real, shows: () => () => true }, 'Q-3'],
    ['every account led by quests', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => h.read(k) || (k === 'quests' ? Q([]) : null) })), a) }, 'Q-4'],
    ['the one-press Start Hunt back on the first ground', { ...real, card: (...a) => { const c = questCard(...a); return c && c.id === 'go_below' ? { ...c, start: 'millrace_sewer' } : c; } }, 'Q-7'],
    ['a claim that is no claim', { ...real, card: (...a) => { const c = questCard(...a); return c && c.claim ? { ...c, claim: false } : c; } }, 'Q-7'],
  ];
  plants.push(['a Level 10 weapon paid at Level 1', { ...real, pays: () => [...payRows(), ['mill_cellar', 'each', 'tank', 'iron_sword', 1]] }, 'Q-8'],
    ['the card rings itself', { ...real, ringed: (d) => { const e = d.querySelectorAll()[0]; return { ring: e }; } }, 'Q-9']);
  plants.push(['every window from the start of First Steps', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => (k === 'quests' ? null : h.read(k)) })), a) }, 'Q-3']);
  plants.push(['every finished quest pops up', { ...real, cur: (q) => q.open.find((r) => r.done) || currentQuest(q) }, 'Q-10']);
  plants.push(['the lessons back in the second hunt', { ...real, put: () => null }, 'Q-11']);
  plants.push(['every window at once after the tutorial', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => { const v = h.read(k); return k === 'quests' && v && v.claimed.length >= 8 ? null : v; } })), a) }, 'Q-12']);
  plants.push(['the whole screen from the first step', { ...real, parts: () => [] }, 'Q-13'], ['a stylesheet that hides nothing', { ...real, css: [['iron', '']] }, 'Q-13']);
  let missed = 0;
  for (const [name, x, id] of plants) { const hit = run(x).some((b) => b.startsWith(id)); if (!hit) missed++; console.log((hit ? '✓ ' : '✗ ') + name + ' → ' + id); }
  process.exit(missed ? 1 : 0);
}
const bad = run(real);
for (const b of bad) console.error('✗ ' + b);
if (!bad.length) console.log('✓ quests: ' + QUESTS.length + ' quests, the server\'s rows, First Steps, older accounts untouched, the card');
process.exit(bad.length ? 1 : 0);
