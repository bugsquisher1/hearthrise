#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/quests.mjs — A NEW ACCOUNT IS LED BY QUESTS THAT PAY, AND AN OLDER ONE LOSES NOTHING.
//
//   node tests/quests.mjs             the guard
//   node tests/quests.mjs --selftest  each planted fault must go red
//
//   Q-1  the server's two tables hold src/data/quests.js row for row (3642-work-quests.sql)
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
//   Q-14 gear for the heroes is claimed in town, where it is put on; a reward is named, pieces that differ by hero as one kind
//   Q-15 an invite stands inside the window that hides it; the return card never sends a new party past its step; a place opened without View counts; a late recruit is paid
//   Q-31 on a computer the Mill Cellar is picked on the Hunts map: Hunts, its place, Start Hunt; the window picks nothing for a new party, and Hunts is on the first screen
//   Q-32 the tutorial's meal is 20 of the shrimp a new hero's Action Bar holds
//   Q-33 the Work quests: their own job and amount before Start, what it is for beside the press, nobody else sent while it runs, the Work Queue for the second job
//   Q-40 a finished step says what it changed, never its own name again; the Rat King is spoken of as beaten only once he is; and a later quest says why inside the window its View opens
//   Q-35 a name in gold is a name the game shows, in each language, and the marks round it are never drawn
//   Q-36 an ability with one better moment offers it beside Whenever Ready (an interrupt its wind-up, a heal its Health); one with none, or a slot with rules of the player's own, offers nothing
//   Q-37 First Steps Complete says only what the server's sections hold: a hunt it can't read has no line, a boss is beaten only once it is, no Rare is promised to a party that has one
//   Q-38 Your First Rare opens for a new account's first open Rare that nobody wears, never for an older account, one worn or on its way, or once the quest is done; it recommends the hero whose role the Trait helps
//   Q-39 A Hot Meal shows the food made beside the Shop's, on its own step and job alone; Something Better shows what a kill pays at Depth 10 and 25, more XP and gold for stronger enemies
//   Q-41 inside a window on an older phone the card names that phone's own press: Start Hunt, Start, Buy
//   Q-42 beside a panel as wide as its window the card has no room: it keeps its band under the title, never half off the screen
//   Q-51 what a hunting hero is paid says it is in Storage, and rises clear of the next card
//   Q-52 First Steps says what stamina and Work Time are, by the names on the screen, in every language (Tyler, 2026-12-25: "you didn't explain stamina, or work time")
//   Q-48 the way home names Talent Points only while a hero has one to spend
//   Q-53 no window of the tutorial's own, open at another step, leaves it with no card; and nothing rings the X of a window the Claim is about to shut
//   Q-47 the first boss says that a heavy attack can be interrupted, by which ability, and which one the player's own hero can add; the next step rings that one
//   Q-46 a job whose materials another hero carries asks for Move to Storage by name
//   Q-45 the First Talents are paid only once Talents was opened, however the points were spent
//   Q-43 Skip Tutorial never stands where a Claim just stood: a second click ended the tutorial (played 2026-12-31)
//   Q-44 A Hot Meal is cooked by the hero who holds the shrimp: Work opens on them, and with another shown the step names them first
//   Q-62 the report offers no second hunt until the Talent Tree is chosen
//   Q-63 another ground hunted before the Mill Cellar: Hunts says to save it, the hunt leads home, and home leads to the cellar whatever lesson the hunt raised
//   Q-61 with that meal still cooking, the last step says it may finish or be stopped
//   Q-16 the first ground can be started until its quest is done; the tutorial's meal is one small batch; the Hearth's View leads during a hunt too
//   Q-34 AN ACCOUNT OLDER THAN THE QUESTS (Tyler 2026-12-30: "yeah they can have the optional ones if it doesn't break anything"): no First Step listed or paid, every window and part of
//        the screen as before, no card, ring or lesson put away unless it presses View; what it did long ago is claimed at once, all together
//   Q-11 no card over a window it is not about; a followed quest shows with tips off; after the first reward a hunt has its warnings and no lessons
// ci-step: client-guards | Quests - a new account is led by a short tutorial that pays, then by goals it picks, an older account loses nothing
// ci-run: node tests/quests.mjs
// ci-run: node tools/mutant-gate.mjs node tests/quests.mjs --selftest
// mutant-anchors: none — every plant is a changed row or function in memory
// ════════════════════════════════════════════════════════════════════════
import { fileURLToPath } from 'node:url';
import { START_BODY, STARTER_SETS } from '../src/data/start-kit.js';
import { readFileSync } from 'node:fs';
import { KITS, SERVER_ORDER } from './_quest-kits.mjs';
import { QUESTS, FIRST_STEPS, SKIP_STEPS, OPEN_ANYWAY, HUD_FROM } from '../src/data/quests.js';
import { ITEMS } from '../src/data/items.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { HUNT_TUTORIAL } from '../src/data/hunt-tutorial.js';
import { RESIDUE_FIELDS } from '../src/session/residue.js';
import { SHOW_EVERY_WINDOW } from '../src/data/the-path.js';
import { QUESTS_TEXT } from '../src/data/text/quests.js';
import { pickOf } from '../src/shell/windows/work-iron/body.js';
import { treesWait, firstPickWaits, owedOf, questsOf, currentQuest, listedQuests, paysOf, choicesOf, takenAs, stepShuts, laterParts, rewardsReady, keepsLimit } from '../src/session/quest-sections.js';
import { noteBossCard } from '../src/session/boss-hold.js';
import { pathShows } from '../src/session/path-sections.js';
import { atOnce, claimHere, inTownOnly, keepSeen, lessonsPut, questCoach } from '../src/shell/quest-door.js';
import { canReplay } from '../src/shell/coach-replay.js';
import { restsNow } from '../src/shell/coach-rest.js';
import { cookOf, firstPick, mealNow } from '../src/shell/windows/first-batch.js';
import { besideSpot, fitsAcross } from '../src/shell/iron-tip.js';
import { actQuest, olderText, questCard, questFootHtml, shutsAfter } from '../src/shell/quest-card.js';
import { ABILITIES } from '../src/data/abilities.js';
import { WEAPON_LESSONS } from '../src/data/cellar-lessons.js';
import { t } from '../src/render/player-text.js';
import { freeInSteps } from '../src/shell/windows/away.js';
import { inviteHtml, patchInvite } from '../src/shell/windows/invite-row.js';
import { marked, plain } from '../src/render/coach-marks.js';
import { momentOf } from '../src/shell/windows/action-iron/when.js';
import { firstFind } from '../src/shell/first-rare-door.js';
import { wearersOf } from '../src/shell/windows/your-first-rare.js';
import { depthFactsOf, depthsHtml, mealFacts } from '../src/shell/step-panels.js';
import { finaleOf } from '../src/shell/windows/first-steps-done.js';
import { playerWords } from './_player-words.mjs';
import { renderQuests } from '../src/shell/windows/quests.js';
import { renderRecruit } from '../src/shell/windows/recruit.js';
import { recruitsHtml } from '../src/shell/windows/recruits-pane.js';
import { rowNeed } from '../src/shell/gear-gate.js';
import { ringedOnHud } from '../src/shell/iron-tip.js';

/* hr_quests and hr_quest_pays, as src/data/quests.js has them: [quest_id, ord, level, fact, arg, n] and [quest_id, who, set_id ('' for every set), item_id, qty] */
const questRows = () => SERVER_ORDER.map((id) => QUESTS.find((q) => q.id === id)).map((q, i) => [q.id, i + 1, q.level, q.done.fact, q.done.arg || null, q.done.n]);
const payRows = () => QUESTS.flatMap((q) => q.pays.flatMap(([who, what, qty]) => (Object.hasOwn(KITS, what)
  ? Object.keys(KITS[what]).sort().map((set) => [q.id, who, set, KITS[what][set], qty]) : [[q.id, who, '', what, qty]])));

/* what stands on the server: 3642 wrote the catalogue and hr_quest_fact again whole, 3692 the view again, and it edits the claim; the rest is 3592's */
const file = (n) => readFileSync(new URL('../supabase/migrations/' + n, import.meta.url), 'utf8');
const without = (sql, fn) => { const at = sql.indexOf('create or replace function public.' + fn + '('); return sql.slice(0, at) + sql.slice(sql.indexOf('end $fn$;', at)); };
const SQL = file('3642-work-quests.sql') + file('3692-quests-for-all.sql') + ['hr_quest_fact', 'hr_quests_view'].reduce(without, file('3592-account-quests.sql'));

/* the rows an `insert into public.<table>` holds, each as its values */
function sqlRows(sql, table) {
  const at = sql.indexOf('insert into public.' + table + ' ('), from = sql.indexOf('values', at), end = sql.indexOf(';', from);
  return at < 0 ? [] : [...sql.slice(from, end).matchAll(/\(([^()]*)\)/g)].map((m) => m[1].split(',').map((v) => { const s = v.trim(); return s === 'null' ? null : s.startsWith("'") ? s.slice(1, -1) : Number(s); }));
}

const DOC = { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: () => null };
const hero = ({ level, quests, hunt = null, party = null, residue = {}, invite = false, gear = null, been = null, seal = false, work = null, queue = null, gates = null, talents = null, fight = null }) => {
  const sec = { quests: quests === undefined ? null : quests, hunt, party, party_people: party && party.members.map((m) => ({ seat: m.seat, user: m.user, name: m.name })), level: { xp: level * 100, level, into: 0, need: 100 } };
  if (been) sec.hunt_bests = { min_ms: 600000, grounds: { [been]: { solo: { xp_h: 1, balance_h: 1 } } } };
  if (seal) sec.pieces = { pieces: [typeof seal === 'object' ? seal : { id: '00000000-0000-4000-8000-0000000000cc', rarity: 'rare', unopened: true, found_by: 0, session: null, at_ms: 1 }] };
  if (gear) Object.assign(sec, { equipment: gear.on, inventory: gear.bag });
  if (talents) sec.talents = talents;
  if (work) sec.trade_jobs = work;
  if (queue) sec.job_queue = queue;
  if (gates) sec.entry_gates = gates;
  if (invite) sec.party_invites = [{ id: '00000000-0000-4000-8000-0000000000aa', hunt: null, from: 'Wrenna' }];
  return { slot: 0, status: 'open', record: { residue }, read: (k) => sec[k], setResidue: () => true, ...(fight ? { now: () => 0, timeline: fight } : {}) };
};
const LAUNCH = SHELL_WINDOWS.map((w) => w.id);
const STEP_WINDOWS = QUESTS.flatMap((q) => q.opens);
const open = (id, done = false) => ({ id, done, gives: [{ slot: 0, item: 'turnip_juice', qty: 3 }, { slot: 1, item: 'turnip_juice', qty: 2 }] });
const Q = (claimed, ...rows) => ({ claimed, open: rows });

function patchedInvite(x, invite) {
  const p = { textContent: '' }, el = { hidden: true, querySelector: () => p, querySelectorAll: () => [], getAttribute: () => null, setAttribute: () => {} };
  x.invite({ querySelector: () => el }, { character: hero({ level: 1, quests: Q([]), invite }) });
  return { shown: !el.hidden, words: p.textContent };
}

function run(x) {
  const bad = [], ok = (id, yes, words) => { if (!yes) bad.push(id + ' ' + words); };
  const odd = strangers(x.words);
  ok('Q-35', !odd.length && x.words.some((r) => r.text.includes('**')), 'gold on a name the game never shows: ' + odd.join(', '));
  ok('Q-35', x.marked('Press **Start & Go**. __+15%__') === 'Press <em class="hs-mark">Start &amp; Go</em>. <em class="hs-gain">+15%</em>' && plain('Press **Start**. __+15%__') === 'Press Start. +15%', 'a mark is drawn, or a name is not gold');
  /* Q-36: the first ability's rule is a choice of two, seen before the list of tests (Tyler 2026-12-30: "the depth of ability configuration and conditional rules") */
  const when = (id, conds) => x.moment({ type: 'ability', id }, conds), windup = [{ metric: 'target_winding_up', op: 'eq', value: true }];
  ok('Q-36', when('power_strike')?.way === 'windup' && when('power_strike', windup)?.way === 'windup' && JSON.stringify(when('power_strike').conds) === JSON.stringify(windup), 'an interrupt is not offered the attack it ends');
  ok('Q-36', !when('power_strike', [...windup, ...windup]) && !when('power_strike', [{ metric: 'self_mp_pct', op: 'gt', value: 50 }]) && !x.moment({ type: 'item', id: 'cooked_shrimp' }), 'the choice of two stands over rules of the player\'s own');
  /* Q-37: the end of First Steps (Tyler 2026-12-30: what was done, what the party does now, how long it hunts, what it works toward), each from the server or not there */
  { const IN = { session_id: 'a', hunt_id: 'millrace_sewer', ended: false }, STEPS = FIRST_STEPS.slice(0, 7).map((q) => q.id), WON = { calls: { rat_king: { boss: 'rat_king', need: 1, have: 1, ok: true, short: [] } } };
    const say = (o) => { const cs = hero({ level: 5, quests: Q(STEPS, open('again', true)), residue: { bossesTold: ['gnawler'] }, ...o }); return x.finale({ character: cs, peers: () => [cs] }); };
    const ids = (l) => l.map((r) => r.id).join(), hunting = say({ hunt: IN }), town = say({}), rich = say({ hunt: IN, seal: true }), won = say({ hunt: IN, gates: WON });
    ok('Q-37', won.line[1].on && !ids(won.ahead).includes('rare') && won.done.some(([, v]) => v.includes('Rat King')), 'the Rat King is not beaten once he is');
    ok('Q-37', ids(hunting.line).startsWith('hunt,boss,level') && hunting.boss === 'rat_king' && !hunting.line[1].on && ids(hunting.ahead) === 'rare,seal', 'the hunt ahead reads ' + ids(hunting.line) + ' / ' + ids(hunting.ahead));
    ok('Q-37', !town.line.some((r) => ['hunt', 'boss', 'until'].includes(r.id)) && !town.orders.some(([k]) => k === 'Depth Limit'), 'a party in town is said to hunt: ' + ids(town.line));
    ok('Q-37', !ids(rich.ahead).includes('rare,'), 'a first Rare is promised to a party that has one');
    ok('Q-37', hunting.done.some(([k, v]) => k === 'First Meal' && v === 'Completed') && !hunting.done.some(([, v]) => /Shrimp/.test(v)), 'the end names a meal the player may not have cooked: ' + JSON.stringify(hunting.done));
    ok('Q-37', hunting.done.some(([, v]) => v === 'The Gnawler') && hunting.done.some(([, v]) => v === '0 / 1') && say({ level: 12, hunt: IN }).line.every((r) => r.id !== 'level'), 'what was done is not the server\'s: ' + JSON.stringify(hunting.done)); }
  /* Q-38: the first Rare has a window of its own (Tyler 2026-12-30: "Make the first Rare feel like a genuinely exciting discovery") */
  { const LEGS = { id: '00000000-0000-4000-8000-0000000000cd', base: 'bronze_platelegs', slot: 'pants', rarity: 'rare', traits: [{ id: 'sluice_rush', rank: 1 }], found_by: 0, at_ms: 1 };
    const four = (piece, quests = Q([])) => { const all = [['tank', 'bronze_sword'], ['melee_dps', 'bronze_battleaxe']].map(([role, weapon], slot) => { const h = hero({ level: 7, quests, seal: piece, gear: { on: { weapon }, bag: {} } }), read = h.read;
      return { ...h, slot, read: (k) => (k === 'role' ? { id: role, weapon } : k === 'name' ? ['Aldric', 'Corra'][slot] : read(k)) }; }); return { character: all[0], peers: () => all }; };
    const find = (piece, quests) => (x.find(four(piece, quests)) || {}).id || null;
    ok('Q-38', find(LEGS) === LEGS.id, 'a new account\'s first Rare has no window');
    ok('Q-38', !find(true) && !find({ ...LEGS, escrow: 'hunt_equip' }) && !find({ ...LEGS, worn: { slot: 0, equip_slot: 'pants' } }) && !find({ ...LEGS, stored: true }), 'it stands over a Rare still sealed, in Storage, on its way or worn');
    ok('Q-38', ![null, Q(['rare']), Q(FIRST_STEPS.map((s) => s.id), open('rare', true))].some((q) => find(LEGS, q)), 'it stands for an older account, or once a Rare was worn');
    const who = x.wearers(four(LEGS), firstFind(four(LEGS)));
    ok('Q-38', who.length === 2 && who[0].slot === 1 && who[0].why !== who[1].why && who[0].gains.some(([w, tone]) => /Defense/.test(w) && tone === 'gain'), 'a damage Trait is not recommended to the damage dealer: ' + JSON.stringify(who.map((w) => [w.slot, w.why, w.gains])));
    /* a Rare better for its Trait alone leads with the Trait (played 2026-12-31: a Rare shield stood Recommended over "Defense −2" and nothing else) */
    const OLD = { ...LEGS, base: 'ironbound_shield', slot: 'shield', traits: [{ id: 'last_file', rank: 1 }] }, tank = hero({ level: 34, quests: Q([]), seal: OLD, gear: { on: { weapon: 'bronze_sword', shield: 'coppercap_shield' }, bag: {} } }), readTank = tank.read;
    const held = { ...tank, slot: 0, read: (k) => (k === 'role' ? { id: 'tank', weapon: 'bronze_sword' } : k === 'name' ? 'Aldric' : readTank(k)) }, [on] = x.wearers({ character: held, peers: () => [held] }, OLD);
    ok('Q-38', on && on.gains[0][0] === 'Last File I' && on.gains[0][1] === 'gain' && on.gains[1][1] === 'loss', 'a Rare better for its Trait shows only what it costs: ' + JSON.stringify(on && on.gains)); }
  /* Q-39: the two steps that show their numbers (Tyler 2026-12-30: "Explain the economic and combat benefits of crafted supplies", "Connect equipment upgrades to hunting depth, danger and rewards") */
  { const SET = { preset: 0, slots: [{ slot: 1, enabled: true, action: { type: 'consume', id: 'cooked_shrimp', store: 'salted_shrimp' } }], store: [{ id: 'salted_shrimp', kind: 'heal', price: 3 }] }, R = { id: 'meal_b0', face: 'cooked_shrimp', inputs: { shrimp: 146 } };
    const at = (n, more) => { const h = hero({ level: 6, quests: Q(ids6.slice(0, n), open(ids6[n])) }), read = h.read; return { ...h, read: (k) => (k === 'hunt_settings' ? SET : read(k)), ...more }; }, ids6 = FIRST_STEPS.map((q) => q.id);
    const f = x.food(at(ids6.indexOf('meal')), R);
    ok('Q-39', !!f && f.rows[0][1] === '72' && f.rows[0][2] === '96' && f.rows.some(([, a, b]) => a === '–' && b === '+15%') && /3/.test(f.rows.at(-1)[1]) && f.rows.at(-1)[2] === '1 Raw Shrimp', 'the meal beside the Shop\'s reads ' + JSON.stringify(f && f.rows));
    ok('Q-39', !x.food(at(ids6.indexOf('gear')), R) && !x.food(at(ids6.indexOf('meal')), { face: 'roast_rat', inputs: {} }), 'the comparison stands on another step or another job');
    const d = x.deep([at(6)]), on = (n) => { const cs = at(n); return depthsHtml([cs], questsOf(cs)); };
    ok('Q-39', d.length === 3 && d[0].xp === 1 && d[1].xp > 1 && d[2].xp > d[1].xp && d[2].gold > d[1].gold && d[2].health > d[1].health && d[2].damage > d[1].damage, 'deeper does not pay more: ' + JSON.stringify(d));
    ok('Q-39', !!on(ids6.indexOf('gear')) && !on(ids6.indexOf('meal')), 'what a kill pays stands on another step');
    /* three cards wrapped every number under its name and lost the Gold row (new player review 2026-12-30): one row a fact, a column a Depth, and no cell breaks */
    const rows6 = (on(ids6.indexOf('gear')).match(/<tr>.*?<\/tr>/g) || []).map((r) => (r.match(/<t[dh]/g) || []).length), css6 = readFileSync(new URL('../src/styles/iron-shop.css', import.meta.url), 'utf8');
    ok('Q-39', rows6.join() === '4,4,4,4,4' && /\.st-deep :is\(th, td\) \{[^}]*white-space: nowrap/.test(css6), 'what a kill pays is no table of 4 facts by 3 Depths: ' + rows6.join()); }
  /* Q-42: Choose a Talent Tree fills Talents at 1366x768, and the card stood half off the screen (played in Polish, 2026-12-30); a narrow panel keeps it at its side */
  { const at = (panel) => x.beside({ left: 60, top: 120, width: 980, height: 200 }, panel, 240, 1084, 640, 8); ok('Q-42', !x.fits(at({ left: 30, top: 80, width: 1020, height: 320 }).x, 250, 1084, 8) && x.fits(at({ left: 30, top: 80, width: 640, height: 320 }).x, 250, 1084, 8), 'a card beside a full panel counts as whole'); }
  /* Q-41: played on a phone 2026-12-30: the cards named Start Hunt, Start Cooking and Buy and Equip All, and none of the three is on its screen */
  for (const id of ['sewer', 'again', 'meal', 'gear']) { const s = x.older({ id }, say_(id)); ok('Q-41', !/Start Cooking|Buy and Equip All/.test(s) && /\*\*(Start Hunt|Start|Buy)\*\*/.test(s), 'an older phone reads: ' + s); }
  { const s = x.older({ id: 'talents' }, ''); ok('Q-41', s.includes('**Character**') && s.includes('**Talents**'), 'an older phone\'s Talents step names no button on its screen: ' + s); }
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
  for (const k of Object.keys(KITS)) ok('Q-2', Object.keys(KITS[k]).length === Object.keys(START_BODY).length, k + ' misses a starting set');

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
  ok('Q-12', lateAt(8, []).join() === 'havora' && lateAt(8, ['rare']).join() === 'havora,hearth' && lateAt(12, []).length <= 3 && lateAt(17, []).length <= 4, 'the tutorial or a night away ends with ' + lateAt(17, []));
  const paid = []; let had = lateAt(17, []);
  for (const q of side0.filter((x2) => x2.level <= 17)) { paid.push(q.id); const now = lateAt(17, paid); ok('Q-12', had.every((w) => now.includes(w)), q.id + ' paid shuts ' + had.filter((w) => !now.includes(w))); had = now; }
  ok('Q-12', late.every((w) => had.includes(w)), 'every quest paid leaves shut ' + late.filter((w) => !had.includes(w)));
  ok('Q-12', late.every((w) => lateAt(side0.find((q) => q.opens.includes(w)).level + OPEN_ANYWAY, []).includes(w)), 'a player who leaves the quests alone never gets a window');

  const parts = (...a) => x.parts([hero(...a)]); let more = Infinity;
  FIRST_STEPS.forEach((q, i) => { const p = parts({ level: 5, quests: Q(ids.slice(0, i)) }); ok('Q-13', p.length <= more && p.includes('tools') && p.includes('home'), 'step ' + (i + 1) + ' holds ' + p); more = p.length; });
  ok('Q-13', parts({ level: 8, quests: Q(ids, open('hearth')) }).join() === 'more,home' && parts({ level: 10, quests: Q(ids, open('hearth')) }).join() === 'home' && ids.every((_, i) => parts({ level: 5, quests: Q(ids.slice(0, i)) }).includes('more')) && !parts({ level: 5, quests: Q([]), ...skip }).length && !parts({ level: 1 }).length, 'the screen stays small after the tutorial, or for an older account');
  for (const k of [...Object.keys(HUD_FROM).filter((n) => n !== 'chat'), 'more', 'home']) for (const [f, css] of x.css.slice(0, 2)) ok('Q-13', css.includes('[data-later~="' + k + '"]'), f + ' hides nothing for ' + k);

  for (const w of ['havora', 'hearth', 'training', 'tower', 'shop']) ok('Q-4', seen(1).has(w), 'an account older than the quests lost ' + w);
  ok('Q-4', seen(5).has('market') && seen(5).has('skills-trade'), 'an account older than the quests lost a window at Level 5');
  ok('Q-4', seen(1, Q([]), { residue: { [SHOW_EVERY_WINDOW.field]: { on: true, at: 5 } } }).size === LAUNCH.length, 'Show every window hides one');
  ok('Q-4', !seen(1, Q([])).has('hunt-party') && seen(1, Q([]), { invite: true }).has('hunt-party'), 'a party invite waits behind a hidden window');

  const shut = stepShuts([hero({ level: 5, quests: Q(ids.slice(0, 3)) })]);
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
  ok('Q-6', cur(ids.slice(0, 3), {}, open('talents'), open('task', true), open('fish')) === 'talents' && questsOf(hero({ level: 12, quests: Q(ids.slice(0, 3), open('talents'), open('fish', true)) })).open.length === 1, 'First Steps does not lead one step at a time');
  ok('Q-6', cur(ids, {}, open('fish')) === undefined && cur(['mill_cellar'], skip, open('talents'), open('fish')) === undefined, 'a quest leads unasked after the tutorial');
  ok('Q-6', questsOf(hero({ level: 5, quests: Q([], open('nonsense')) })).open.length === 0, 'a quest this build does not know is shown');
  ok('Q-6', JSON.stringify(paysOf(questsOf(hero({ level: 5, quests: Q(ids.slice(0, 2), open('sewer')) })).open[0])) === '[{"item":"turnip_juice","qty":5}]', 'two heroes\' pay is not one line');

  ok('Q-10', cur(ids, {}, open('fish', true)) === undefined, 'a finished quest takes the card');
  const side = questsOf(hero({ level: 16, quests: Q(ids, open('fish'), open('friend', true), open('loadout'), open('thicket'), open('craft'), open('mine')) }));
  ok('Q-10', x.cur(side, 'loadout').id === 'loadout', 'a followed quest is not led to');
  ok('Q-10', listedQuests(side).map((q) => q.id).join() === 'friend,fish,thicket,loadout' && listedQuests(side, 'loadout')[1].id === 'loadout', 'the list holds ' + listedQuests(side).map((q) => q.id));
  /* a reward that waits stands over a place to see (played 2026-12-30: the iron weapon stood third) */
  const duties = questsOf(hero({ level: 16, quests: Q(ids, open('bestiary', true), open('havora', true), open('iron', true)) }));
  ok('Q-10', listedQuests(duties).map((q) => q.id).join() === 'iron,bestiary,havora', 'a reward to claim stands under places to see: ' + listedQuests(duties).map((q) => q.id));
  ok('Q-10', !side.open.some((q) => q.id === 'craft') && questsOf(hero({ level: 16, quests: Q([...ids, 'mine'], open('craft')) })).open.length === 1, 'a quest stands before the reward it needs');
  ok('Q-10', !QUESTS.some((q) => ['friend', 'clan'].includes(q.after)) && QUESTS.slice(-2).map((q) => q.id).join() === 'friend,clan', 'a quest waits behind another player');
  const about = new Set(QUESTS.flatMap((q) => [q.win, ...q.opens]));
  for (const w of ['hunts', 'talents', 'tally', 'skills-trade', 'farm', 'tower', 'hearth', 'havora', 'training', 'house', 'storage', 'wiki', 'hunt-prep', 'shop', 'market', 'friends', 'clan', 'hunt-party', 'characters'])
    ok('Q-10', about.has(w), 'no quest is about ' + w);

  const at = (quests, { hunt = null, party = null, top = [], tips = true, followed = null, seen: sees, many = false, gear = null, been = null, seal = false, drawn = null, work = null, queue = null, gates = null, talents = null, paying = null, fight = null, usual = { u: true }, crew = null, doc = null } = {}) => {
    const cs = crew ? crew[0] : hero({ level: 6, quests, hunt, party, gear, been, seal, work, queue, gates, talents, fight }), ctx = { character: cs, peers: () => crew || (many ? [cs, cs] : [cs]), doc: doc || { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: (s) => (s.includes('[data-tab="bestiary"][aria-selected="true"]') ? {} : s.includes('.wk-job-name') ? { textContent: 'Cooked Shrimp' } : null), querySelectorAll: (s) => ((drawn || []).some((d) => s.includes(d)) ? [{ getClientRects: () => [1] }] : []) }, wm: { rows: () => SHELL_WINDOWS, openIds: () => top, isOpen: (w) => top.includes(w) } };
    if (paying) x.pay(ctx, paying);
    return x.card(ctx, questsOf(cs), { tips, followed, seen: sees, stand: (_, c) => c }, () => usual);
  };
  ok('Q-7', at(Q([], open('mill_cellar'))).u === true && !!at(Q([], open('mill_cellar'))).skips, 'the first hunt\'s own cards are gone');
  const E8full = ids.slice(0, 8), S = ids.slice(0, 2), lesson = (min) => ({ hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false, session: { hunt_from: new Date(Date.now() - min * 60000).toISOString() } } });
  ok('Q-7', at(Q(S, open('sewer')), lesson(9)).id === 'quest_home' && at(Q(S, open('sewer')), lesson(1)).id === 'quest_out' && at(Q(S, open('sewer')), lesson(2)).id === 'quest_home', 'the lesson hunt never ends, or ends at once');
  ok('Q-7', (at(Q(ids.slice(0, 7), open('again', true)), lesson(0)) || {}).claim === true, 'the last step is not paid where it is done, in the hunt');
  ok('Q-7', at(Q(ids.slice(0, 3), open('talents')), { hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } }).u === true, 'a quest stands over a hunt');
  /* Q-45: a first hunt left on for an hour spends the points by itself, and the step was paid before a new player had met Talents (played 2026-12-31) */
  { const T = Q(ids.slice(0, 3), open('talents', true)), saw = new Set(), way = at(T, { seen: saw }), there = at(T, { seen: saw, top: ['talents'] }), after = at(T, { seen: saw });
    ok('Q-45', !way.claim && way.text.includes(QUESTS_TEXT.one_talents_placed) && way.rings.length > 0, 'Talents is over before it was opened: ' + JSON.stringify([way.claim, way.text]));
    ok('Q-45', there.claim === true && after.claim === true, 'Talents seen, its Claim does not come'); }
  /* Q-46: the shrimp in another hero's bag: the ring on Move to Storage first, and the card names that press (played 2026-12-31) */
  { const M = Q(ids.slice(0, 5), open('meal')), held = at(M, { top: ['skills-trade'], drawn: ['tjob-fetch', '"wamt"'] }), free = at(M, { top: ['skills-trade'], drawn: ['wk-start'] });
    ok('Q-46', held.text === QUESTS_TEXT.one_work_held && free.text === QUESTS_TEXT.one_meal_in, 'the materials stand in another hero\'s bag, and the card says: ' + JSON.stringify([held.text, free.text]));
    /* another job's order on the board: the card names the job to pick, never Start Cooking (a fresh player, 2026-12-31), and the board opens on the meal while a mate holds its shrimp */
    const other = at(M, { top: ['skills-trade'], drawn: ['.wk-job[data-id="meal_b0"]', 'wk-start'] });
    ok('Q-46', other.text === QUESTS_TEXT.one_work_pick.replace('{job}', 'Cooked Shrimp'), 'another job is on the board, and the card says: ' + other.text);
    const st = { cs: hero({ level: 6, quests: M }) }, jobs = [{ id: 'roast', kind: 'x', quote: { ok: true } }, { id: 'meal_b0', kind: 'x', quote: { ok: false, error: 'short_inputs' } }];
    ok('Q-46', pickOf(st, {}, jobs, () => true) === 'meal_b0' && pickOf(st, {}, jobs) === 'roast', 'A Hot Meal opens on another job: ' + pickOf(st, {}, jobs, () => true)); }
  /* Q-40: a Claim said "Quest Complete" and the quest's name, and nothing of what the step was for (Tyler 2026-12-30) */
  const paidOf = (id, o) => at(Q(ids.slice(0, ids.indexOf(id)), open(id, true)), o) || {}, kingDown = { gates: { calls: { rat_king: { boss: 'rat_king', need: 5, have: 1, ok: false, short: null } } } };
  for (const id of ['mill_cellar', 'bar', 'task', 'meal', 'gear']) ok('Q-40', paidOf(id).claim === true && paidOf(id).text === QUESTS_TEXT['one_' + id + '_done'], id + ' is claimed with no word of what it changed: ' + JSON.stringify(paidOf(id).text));
  ok('Q-40', paidOf('sewer').text === QUESTS_TEXT.one_sewer_done && paidOf('sewer', kingDown).text === QUESTS_TEXT.one_sewer_king, 'the Rat King waits deeper down once he is beaten, or is beaten before he is: ' + paidOf('sewer', kingDown).text);
  for (const id of ['farm', 'blessing', 'temper', 'loadout']) { const q = QUESTS.find((r) => r.id === id), c = at(Q(E8full, open(id)), { followed: id, top: [q.win] }); ok('Q-40', (!!c && c.text.startsWith(QUESTS_TEXT['one_' + id])), id + ' never says in its window what it is for: ' + JSON.stringify(c && c.text)); }
  /* Q-21: back from the first long hunt something leads (round 11: a phone player stood in the fight with no lead): the first Rare, once there is one; and nothing else does */
  const E8 = ids.slice(0, 8), back = at(Q(E8, open('rare', true)), lesson(600)), claimable = at(Q(E8, open('rare', true)));
  ok('Q-21', back.id === 'quest_home' && back.rings.length > 0 && at(Q(E8, open('rare', true)), lesson(10)).u === true && !!claimable && claimable.claim === true, 'the first return has no lead, or a short hunt is called home: ' + JSON.stringify([back, claimable]));
  /* the report has no icon: the ring is on the Tasks list's icon only while that is shut, then on the quest's own View in it (played 2026-12-30: its card lay over the open list) */
  const listed = at(Q(E8, open('rare')), { seal: true }), row = listed && (listed.rings || []).indexOf('.hk-tasks [data-step="quest-rare"]');
  ok('Q-27', !!listed && row >= 0 && listed.rings.indexOf('.hk-tasks-go[aria-expanded="false"]') > row && !listed.rings.includes('.hk-tasks-go'), 'The First Rare rings the icon of a list that is open: ' + JSON.stringify(listed));
  ok('Q-21', at(Q(E8, open('rare')), lesson(600)).u === true && !at(Q(E8, open('rare'))) && at(Q(E8, open('hearth', true)), lesson(600)).u === true && !at(Q(E8, open('rare', true)), { tips: false }), 'a card leads with no Rare found, for another quest, or with the tips put away');
  /* Q-33: the Rare is open in the Inventory while the hunt runs (the first Rat King's, 3641): it leads at once, in the hunt, to the Inventory, its closed Rares tab, the piece and its Equip; on its way,
     worn or from a hunt whose Seal is still shut it does not, and a card never stands over another window */
  const RID = '00000000-0000-4000-8000-0000000000dd', opened = (more = {}) => ({ id: RID, base: 'copper_plate', slot: 'body', rarity: 'rare', found_by: 0, session: 'a', at_ms: 1, ground: 'millrace_sewer', depth: 5, traits: [{ id: 'sluice_rush', rank: 1 }], ...more });
  const inHunt = (seal, o = {}) => at(Q(E8, open('rare', o.done === true)), { ...lesson(4), seal, ...o }), away = inHunt(opened()), near = inHunt(opened(), { top: ['inventory'] });
  ok('Q-33', away.id === 'quest_in_hand' && away.text === QUESTS_TEXT.rare_hand && away.rings.some((r) => r.includes('[data-hs-open="inventory"]')) && near.text === QUESTS_TEXT.rare_hand_in && near.rings.length === 3 && near.rings.slice(0, 2).every((r) => r.includes(RID)) && near.rings[2].includes('[data-cat="rares"][aria-selected="false"]'), 'an open Rare in hand leads nobody to it: ' + JSON.stringify([away, near]));
  ok('Q-33', [inHunt(true), inHunt(opened({ escrow: 'hunt_equip' })), inHunt(opened({ worn: { slot: 0, equip_slot: 'body' } })), inHunt(opened(), { done: true }), inHunt(opened(), { top: ['shop'] }), at(Q(S, open('sewer')), { ...lesson(1), seal: opened() })].every((c) => c.id !== 'quest_in_hand'), 'a Rare still shut, on its way or worn, another window or a tutorial step is talked over');
  /* Q-23: no Rare, but a hero carries armor for an empty slot: the same way home, with its own words and no reward; never for a slot already filled, a short hunt, or once the Rare quest is paid */
  const bareHead = { gear: { on: { helmet: null }, bag: { bronze_helm: 9 } } }, worn = { gear: { on: { helmet: 'bronze_helm' }, bag: { bronze_helm: 9 } } };
  const armor = at(Q(E8, open('rare')), { ...lesson(600), ...bareHead });
  ok('Q-23', armor.id === 'quest_home' && armor.title === QUESTS_TEXT.armor_t && armor.text === QUESTS_TEXT.armor_back && armor.rings.length > 0 && !armor.quest.gives, 'found armor for a bare slot leads nobody home: ' + JSON.stringify(armor));
  ok('Q-23', at(Q(E8, open('rare')), { ...lesson(600), ...worn }).u === true && at(Q(E8, open('rare')), { ...lesson(10), ...bareHead }).u === true && at(Q([...E8, 'rare']), { ...lesson(600), ...bareHead }).u === true && at(Q(E8, open('rare', true)), { ...lesson(600), ...bareHead }).text === QUESTS_TEXT.rare_back, 'a filled slot, a short hunt or a paid quest calls the party home, or armor hides the Rare');
  /* Q-25: back from The Sewer the report names the reward that waits and rings the way home, and a Claim shuts the window it was made in (played 2026-12-30: the gold press
     was Hunt Again, and four windows had to be closed by hand) */
  const wentHome = at(Q(S, open('sewer', true)), { top: ['hunt-summary'], been: 'millrace_sewer' });
  ok('Q-25', !!wentHome && !wentHome.claim && wentHome.part === 'shut' && wentHome.text === QUESTS_TEXT.report_claim && wentHome.rings[0].includes('.rp-close') && at(Q(S, open('sewer')), { top: ['hunt-summary'], been: 'millrace_sewer' }) === null && at(Q(S, open('sewer', true)), { top: ['hunt-summary'], been: 'millrace_sewer', tips: false }) === null, 'the report of a finished step names no reward: ' + JSON.stringify(wentHome));
  ok('Q-25', x.shuts('talents') === 'talents' && x.shuts('task') === 'tally' && x.shuts('meal') === 'skills-trade' && x.shuts('gear') === 'shop' && x.shuts('again') === null && x.shuts('mine') === null, 'a Claim leaves its window open: ' + ids.map(x.shuts));
  ok('Q-25', at(Q(S, open('sewer', true)), { top: ['hunt-summary'], been: 'millrace_sewer', seal: true }) === null, 'the way home is ringed past a Seal still shut');
  /* ...and beside a beaten boss's card, however long it stands, no Claim: its own View Report leads (Tyler 2026-12-30: "doesn't tell me what to do from here"). The Claim
     then waits for the report the hunt's end opens, a few seconds and no longer: it flashed up first, and pressed, it left the report with nothing lit */
  const beaten = (ago, id = 'beaten') => hero({ level: 5, quests: Q([], open('mill_cellar', true)), hunt: { session_id: id, hunt_id: 'mill_cellar', ended: true, session: { ended_at: new Date(Date.now() - ago).toISOString() } } });
  const beside = (cs) => x.card({ character: cs, peers: () => [cs], doc: DOC, wm: { rows: () => SHELL_WINDOWS, openIds: () => [], isOpen: () => false } }, questsOf(cs), { tips: true, followed: null, stand: (_, q) => q }, () => null);
  const old = beaten(60000);
  noteBossCard(old, true); ok('Q-25', beside(old) === null, 'the Claim stands beside the card of a beaten boss: ' + JSON.stringify(beside(old))); noteBossCard(old, false);
  ok('Q-25', beside(beaten(1500)) === null && (beside(old) || {}).claim === true, 'the Claim comes before the report, or never: ' + JSON.stringify([beside(beaten(1500)), beside(old)]));
  /* ...and a page that watched the hunt counts from when it saw the end: a slow answer brought the Claim in first, and the next step had no card (tests/first-steps-world.mjs, 2026-12-31) */
  const live = hero({ level: 4, quests: Q([], open('mill_cellar')), hunt: { session_id: 'slow', hunt_id: 'mill_cellar', ended: false, session: {} } });
  beside(live); ok('Q-44', beside(beaten(60000, 'slow')) === null, 'a report that is late lets the Claim in before it');
  /* Q-26: the Shop holds back what a Claim gives this hero, never a weapon the player still picks one hero for; and its question keeps the ring */
  const owes = (pick) => owedOf(hero({ level: 16, quests: { claimed: [], open: [{ id: 'iron', done: true, gives: [{ slot: 0, item: 'iron_sword', qty: 1, ...pick }] }] } })).length;
  ok('Q-26', owes({}) === 1 && owes({ pick: true }) === 0, 'the Shop holds back four weapons for a quest that gives one');
  ok('Q-26', /confirm-yes/.test(at(Q(ids.slice(0, 6), open('gear')), { top: ['shop'] }).rings[0]), 'the question before a purchase has no ring');
  ok('Q-26', /confirm-yes/.test((at(Q(E8, open('temper')), { top: ['shop'], followed: 'temper' }) || { rings: [''] }).rings[0]), 'the question before a Temper has no ring');
  /* Q-22: a phone's report covers the Claim, so its Town Tasks name what waits (round 12: four rewards unclaimed through two returns); never during First Steps, never a place not yet opened */
  const waitsFor = (quests) => rewardsReady(hero({ level: 9, quests }));
  ok('Q-22', waitsFor(Q(E8, open('iron', true))).join() === 'iron' && !waitsFor(Q(E8, open('iron'))).length && !waitsFor(Q(E8, open('havora', true))).length && !waitsFor(Q(ids.slice(0, 3), open('talents', true))).length, 'the report\'s Town Tasks miss a reward, or name one that is not ready');
  /* two friends (reviewed 2026-12-29): who doesn't lead is never sent to a Start Hunt; an ask stands beside the first hunt's card; a hero left at Level 1 holds nobody's Talents step */
  const U = (n) => '00000000-0000-4000-8000-00000000000' + n, seat = (n) => ({ seat: n, unit: 'p' + n, name: n ? 'Me' : 'Wrenna', user: U(n), user_id: U(n), level: 6 });
  const led = at(Q(S, open('sewer')), { party: { id: U(9), hunt: null, max: 4, leader_seat: 0, self_seat: 1, members: [seat(0), seat(1)] } });
  ok('Q-7', !!led && led.part === 'led' && led.text.includes('Wrenna') && !led.rings.length, 'a friend\'s party member is sent to start the hunt: ' + JSON.stringify(led));
  ok('Q-7', x.css[2][1].includes('.app:has(.hs-pointer.is-middle) .hs-widget.is-alerts:not(:has(.hw-alert:is([data-kind="invite"]'), 'a party invite waits behind the first hunt\'s card');
  ok('Q-7', x.sql.includes("hr_level_of(ps.user_id, ps.slot) >= 5 and coalesce(t.weapons"), 'a hero with no Talent Point holds up the Talents step');
  const ready = { party: { id: U(9), hunt: null, max: 4, leader_seat: 0, self_seat: 1, members: [seat(0), seat(1)] } }, first = Q([], open('mill_cellar'));
  ok('Q-7', at(first, { ...ready, many: true }).part === 'led' && at(first, ready).u === true, 'a friend\'s party member with four heroes is told to start the first hunt');
  const pair = { party: { id: U(9), hunt: 'millrace_sewer', max: 4, leader_seat: 1, self_seat: 1, members: [seat(0), seat(1)] } }, both = at(Q(S, open('sewer')), { ...lesson(9), ...pair });
  ok('Q-7', both.id === 'quest_home' && !both.rings.length && both.text === QUESTS_TEXT.home_friend, 'two friends are never told the lesson hunt is over, or are called apart');
  /* Q-48: called home for Talent Points that had all been placed (played 2026-12-31) */
  const called = (road, auto = false) => (at(Q(S, open('sewer')), { ...lesson(9), talents: { live: true, level: 6, auto, hand: 'shield', points: { road, hearth: 0, both: 0 }, weapons: {} } }) || {}).text;
  ok('Q-48', called(0) === QUESTS_TEXT.home_placed && called(2, true) === QUESTS_TEXT.home_placed && called(2) === QUESTS_TEXT.home, 'the way home names Talent Points nobody has: ' + JSON.stringify([called(0), called(2)]));
  const king = at(Q(S, open('sewer')), { hunt: { ...lesson(9).hunt, pose: { units: [{ u: 9, side: 'monster', kind: 'rat_king', hp: 5, hp_max: 90, boss: true, alive: true }] } } });
  ok('Q-7', king.id === 'quest_home' && !king.rings.length && king.text === QUESTS_TEXT.home_boss, 'the way home goes back to "about 2 minutes" at the boss: ' + king.text);
  /* the fight on the screen and not in the last save: the card was folded to its title with Leave Hunt ringed (First Steps with a Tank, 2026-12-31) */
  const shown = at(Q(S, open('sewer')), { ...lesson(9), fight: { units: () => [9], kindOf: () => 'rat_king', hpAt: () => ({ hp: 40, maxHp: 90 }) } });
  ok('Q-7', shown.id === 'quest_home' && !shown.rings.length && shown.text === QUESTS_TEXT.home_boss, 'the way home is rung while the boss is still fought on the screen: ' + JSON.stringify([shown.text, shown.rings]));
  /* Q-17: the lesson hunt entered a step early, and a first hunt that says nothing (reviewed 2026-12-29) */
  const B = ids.slice(0, 1), early = (done, min) => at(Q(B, open('bar', done)), lesson(min));
  ok('Q-17', early(false, 1).quest.id === 'bar' && early(false, 1).id !== 'quest_home' && early(true, 1).id === 'quest_out' && early(false, 3).id === 'quest_home' && early(true, 3).id === 'quest_home' && early(true, 3).rings.length > 0, 'The Sewer entered with the second ability still open has no goal or no end');
  const cellar = { hunt: { ...lesson(0).hunt, hunt_id: 'mill_cellar' } };
  /* Q-47: the first boss teaches the interrupt (Tyler 2026-12-25; the quests had dropped it, played 2026-12-31) */
  const gnawer = at(Q([], open('mill_cellar')), { hunt: { ...cellar.hunt, pose: { units: [{ u: 9, side: 'monster', kind: 'gnawler', hp: 5, hp_max: 90, boss: true, alive: true }] } }, usual: null });
  const fight = hero({ level: 4, quests: Q([], open('mill_cellar')), hunt: { ...cellar.hunt, pose: { units: [{ u: 9, side: 'monster', kind: 'gnawler', hp: 5, hp_max: 90, boss: true, alive: true }] } } });
  const stands = (c) => !restsNow({ character: fight, now: () => 0, doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' } } }, c);
  ok('Q-47', stands(gnawer) && !stands({ ...gnawer, ofBoss: false }), 'the lesson folds to its title as its boss comes');
  /* ...by name, with every starting weapon: an ability on a bar in the party that does interrupt, whose hero it is, and the one this weapon can add (an outside checker, 2026-12-31:
     "it never says which ability interrupts or what the player can do about it"). The next step rings that one first */
  { const POSE = { hunt: { ...cellar.hunt, pose: { units: [{ u: 9, side: 'monster', kind: 'gnawler', hp: 5, hp_max: 90, boss: true, alive: true }] } } };
    const armed = (slot, name, discipline, ids, more) => { const h = hero({ level: 1, quests: Q([], open('mill_cellar')), ...POSE, ...more }), read = h.read, set = { preset: 0, discipline, slots: ids.map((id, i) => ({ slot: i + 1, enabled: true, action: { type: 'ability', id }, conditions: [] })) }; return { ...h, slot, read: (k) => (k === 'hunt_settings' ? set : k === 'name' ? name : k === 'identity' ? { name } : read(k)) }; };
    const cardOf = (all, top = []) => x.card({ character: all[0], peers: () => all, doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: () => null, querySelectorAll: () => [] }, wm: { rows: () => SHELL_WINDOWS, openIds: () => top, isOpen: (w) => top.includes(w) } }, questsOf(all[0]), { tips: true, followed: null, seen: new Set(), stand: (_, c) => c }, () => null) || {};
    for (const [arm, { start, stop }] of Object.entries(WEAPON_LESSONS)) {
      const mate = armed(1, 'Odo', 'ranged', ['hunters_mark', 'precision_shot']), c = cardOf([armed(0, 'Wren', arm, [start]), mate]), text = c.text || '', own = ABILITIES[stop].n;
      ok('Q-47', c.id === 'quest_watch_boss' && text.includes(own) && text.includes('Wren') && (ABILITIES[start].interrupts || (text.includes('Precision Shot') && text.includes('Odo'))) && !/[{}]/.test(text), 'with ' + arm + ' the first boss never says which ability interrupts him: ' + text);
      ok('Q-47', ABILITIES[stop].interrupts === true && (ABILITIES[stop].unlock || 0) <= 5, own + ' interrupts nothing, or is no ability of the first hour');
      const next = cardOf([armed(0, 'Wren', arm, [start], { quests: Q(['mill_cellar'], open('bar')), hunt: null })], ['configure-action']).rings || [], at0 = next.findIndex((q) => q.includes('[data-x="pick"]') && q.includes('[aria-selected="false"]'));
      ok('Q-47', start === stop || (at0 >= 0 && next[at0].includes('[data-id="' + stop + '"]')), 'with ' + arm + ' the next step rings another ability than the boss taught: ' + JSON.stringify(next.slice(at0, at0 + 1))); }
    const none = cardOf([armed(0, 'Wren', 'club', ['crack_plate'])]).text || ''; ok('Q-47', none.includes(ABILITIES.stagger.n) && !none.includes("Wren's"), 'a lone hero is told of an interrupt nobody has: ' + none); }
  ok('Q-47', gnawer.id === 'quest_watch_boss' && !!gnawer.text, 'the boss before the bars are read has no card: ' + JSON.stringify([gnawer.id, gnawer.text]));
  /* Q-53: Hunts open at Tamsin's step had no card and no ring (an outside checker, 2026-12-31: a press on the X as Talents shut went through to the town's gate) */
  for (const win of ['hunts', 'talents', 'shop', 'skills-trade']) { const c = at(Q(ids.slice(0, 4), open('task')), { top: [win] }); ok('Q-53', !!c && c.part === 'shut' && c.win === win && (c.rings || []).some((q) => q.includes('data-hs-close')), win + ' open at Work for Tamsin leads nowhere: ' + JSON.stringify(c && [c.id, c.part, c.win, c.rings])); }
  /* ...and while a Claim is about to shut its own window, nothing rings the X */
  { const paying = at(Q(ids.slice(0, 4), open('task')), { top: ['talents'], paying: 'talents' }); ok('Q-53', paying === null, 'the X is rung while the Claim shuts the window by itself: ' + JSON.stringify(paying && paying.rings)); }
  ok('Q-17', at(Q([], open('mill_cellar')), { ...cellar, usual: null }).id === 'quest_watch', 'the first hunt never says that heroes fight on their own');
  /* Q-19: quest 2 adds a second ability, so every starting weapon's first hero begins with one stored (played 2026-12-29: Spirit Blades showed all three) */
  const bar = SQL.slice(SQL.indexOf('function public.hr_first_hero_bar()'), SQL.indexOf('§5 SELF-CHECK')), bare = Object.values(STARTER_SETS).map((x) => x[0]).filter((id) => !bar.includes("when '" + id + "' then"));
  ok('Q-19', bar.length > 500 && !bare.length, 'a first hero whose Action Bar starts full: ' + bare);
  /* Q-18: the Talents ring stands on a hero who has points (reviewed 2026-12-29: a notice had switched the hero, and Auto-Allocate did nothing) */
  const tl = (road, slot, auto = false) => ({ slot, status: 'open', record: { residue: {} }, read: (k) => ({ talents: { live: true, level: 6, auto, hand: 'shield', points: { road, hearth: 0, both: 0 }, weapons: {} }, identity: { name: 'Wren' + slot }, quests: Q(ids.slice(0, 3), open('talents')), level: { xp: 600, level: 6, into: 0, need: 100 } })[k] || null, setResidue: () => true });
  const pick = (me, other, top = ['talents']) => x.card({ character: me, peers: () => [me, other], doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: () => null }, wm: { rows: () => SHELL_WINDOWS, openIds: () => top, isOpen: (w) => top.includes(w) } }, questsOf(me), { tips: true, followed: null, seen: new Set(), stand: (_, c) => c }, () => null);
  const dry = pick(tl(0, 0), tl(2, 1)), full = pick(tl(2, 0), tl(2, 1)), alone = pick(tl(0, 0), tl(0, 1));
  ok('Q-18', dry && dry.part === 'hero' && dry.rings.some((r) => r.includes('data-slot="1"')) && full && full.part !== 'hero' && alone && alone.part !== 'hero', 'the Talents ring stands on a hero with no Talent Point: ' + JSON.stringify(dry));
  /* Q-15: what reviewers met on 2026-12-29 */
  const waiting = patchedInvite(x, true), none = patchedInvite(x, false);
  ok('Q-15', x.recruit().includes('data-hs-act="invite-join"') && recruitsHtml().includes('data-hs-act="invite-join"') && waiting.shown && waiting.words.includes('Wrenna') && !none.shown, 'a party invite waits behind Recruit Heroes');
  ok('Q-15', x.free({ step: 2 }, 'a', 'ground') === null && x.free({ step: 2 }, 'a', 'bag') === 'a' && x.free({ step: 0 }, 'a', 'ground') === 'a' && x.free(null, 'a', 'ground') === 'a', 'the return card sends a new party past its step');
  const saw = new Set(); at(Q(ids, open('bestiary', true), open('hearth', true)), { top: ['wiki'], seen: saw });
  ok('Q-15', [...saw].join() === 'bestiary', 'a place opened without its View does not count: ' + [...saw]);
  ok('Q-15', x.sql.includes("<> 'hunt_start'") && x.sql.includes('not ps.slot = any (a.paid)') && x.sql.includes("a.quest_id <> p_quest"), 'a fire fed by a hunt finishes the Hearth quest, or a late recruit is never paid');
  /* Q-16: the first ground can be started until its quest is done; the tutorial's meal is one small batch; the Hearth's View leads out of a hunt before anything was burned */
  const lone = (q) => x.replay({ character: hero({ level: 4, quests: q, hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: true } }) }, { tutorial: true }, []);
  ok('Q-16', lone(Q([], open('mill_cellar'))) === false && lone(Q(['mill_cellar'], open('bar'))) === true && x.replay({ character: hero({ level: 6 }) }, { tutorial: true }, [1]) === true, 'the Mill Cellar only replays its pages while its quest is open');
  const cook = (q) => x.meal(hero({ level: 6, quests: q })), five = ids.slice(0, 5);
  ok('Q-16', ids[5] === 'meal' && cook(Q(five, open('meal'))) && !cook(Q(five, open('meal', true))) && !cook(Q(ids, open('fish'))) && !cook(null), 'the tutorial\'s meal cooks everything in the bag, or every later meal is small');
  ok('Q-16', !!at(Q(ids, open('hearth')), { followed: 'hearth', hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } }).quest, 'the Hearth\'s View does nothing during a hunt');
  const at1 = (hunt) => hero({ level: 2, quests: Q([], open('mill_cellar')), hunt: { session_id: 'a', hunt_id: hunt, ended: false } });
  const lost = x.parts([at1('millrace_sewer')]), kept = x.parts([at1('mill_cellar')]);
  ok('Q-16', !lost.includes('dock') && !lost.includes('slots') && stepShuts([at1('millrace_sewer')])('talents') === null && kept.includes('dock') && !!stepShuts([at1('mill_cellar')])('talents'), 'a hero past the first ground is told to open Talents with no button for it: ' + lost);
  { /* Q-49: a place seen is kept with the hero: after a reload its Claim stands in the lists, for every hero of the account, and what is no quest is dropped */
    const q = { id: 'hearth', done: true }, fresh = !claimHere(q), wrote = [], me = { record: { residue: {} }, setResidue: (k, v) => wrote.push([k, v]) }, other = { record: { residue: { placesSeen: ['hearth', 'nonsense'] } } };
    keepSeen({ character: me, peers: () => [me, other] });
    ok('Q-49', fresh && claimHere(q) && JSON.stringify(wrote) === '[["placesSeen",["hearth"]]]', 'a place seen before a reload is asked for again: ' + JSON.stringify([fresh, claimHere(q), wrote]));
    ok('Q-49', RESIDUE_FIELDS.includes('placesSeen'), 'the list is not kept in the residue');
    /* the report counts it with the rest ("1 Reward Ready" over two Claims: a fresh player, 2026-12-31) */
    const back = hero({ level: 9, quests: Q(ids, open('hearth', true)) }), n = () => rewardsReady(back).length, cold = n();
    back.record = { residue: { placesSeen: ['hearth'] } };
    ok('Q-49', cold === 0 && n() === 1, 'a place seen has a Claim, and the report counts ' + JSON.stringify([cold, n()])); }
  { /* Q-50: a place followed, seen and shut again keeps its Claim over the next hunt, never its instructions again */
    const out = at(Q(ids, open('training', true)), { hunt: { session_id: 'a', hunt_id: 'meadowbrook_thicket', ended: false }, followed: 'training', seen: new Set(['training']) });
    ok('Q-50', out && out.claim === true, 'a place seen is explained again in a hunt: ' + JSON.stringify(out));
    /* an ability the hero has not learned is never told as in use, nor its Save rung */
    ok('Q-50', [].concat(at(Q(ids.slice(0, 1), open('bar')), { top: ['configure-action'], drawn: ['nothing'] }).rings).every((r) => !r.includes('data-type="ability"') || r.includes(':not(.is-locked)')), 'the ring stands on a locked ability'); }
  const read = at(Q(ids, open('hearth', true)), { followed: 'hearth', seen: new Set(['hearth']) });
  ok('Q-16', read.claim === true, 'a place seen loses its Claim when its window is shut');
  const slow = hero({ level: 6, quests: Q(five, open('meal')) }), cook1 = hero({ level: 6, quests: Q(five, open('meal', true)) }), ahead = hero({ level: 6, quests: Q(ids.slice(0, 6), open('gear')) });
  /* Q-20: Work opens on the tutorial's meal, on a phone too, and on its first job otherwise */
  const jobs = [{ id: 'rat_roast_b0', quote: { ok: true } }, { id: 'meal_b0', quote: { ok: true } }], noFish = [jobs[0], { id: 'meal_b0', quote: { ok: false } }];
  ok('Q-20', firstPick(slow, jobs).id === 'meal_b0' && firstPick(slow, noFish).id === 'rat_roast_b0' && firstPick(cook1, jobs).id === jobs[0].id && firstPick(slow, []) === null, 'Cooking opens on something else than the tutorial\'s meal during A Hot Meal');
  ok('Q-16', x.of(slow, [slow, cook1]).open[0].done === true && x.of(slow, [slow, cook1, ahead]).step === 7 && x.of(hero({ level: 6 }), [ahead]) === null, 'what another hero just finished is not seen on this one, or an older hero is given quests');
  ok('Q-16', at(Q(S, open('sewer', true)), lesson(40)).id === 'quest_home' && x.sql.includes("h.entered_at < now() - interval '30 minutes'"), 'a long hunt in The Sewer counts for nothing, or nobody is called home from it');
  const go = at(Q(S, open('sewer')));
  ok('Q-7', !!go && !go.start && !go.claim && go.win === 'hunts' && JSON.stringify(go.rings || []).includes('hunts'), 'the first hunting ground does not lead through Hunts');
  const inside = at(Q(S, open('sewer')), { top: ['hunts'] });
  ok('Q-7', !!inside && inside.ring && inside.ring.hunt === 'millrace_sewer' && !inside.rings, 'inside Hunts nothing leads to The Sewer');
  const pay = at(Q(S, open('sewer', true)));
  ok('Q-7', !!pay && pay.claim === true && JSON.stringify(pay.rings).includes('coach-claim'), 'a finished quest has no Claim');
  const far = at(Q(ids, open('hearth', true)), { followed: 'hearth' }), there = at(Q(ids, open('hearth', true)), { top: ['hearth'], followed: 'hearth' });
  ok('Q-7', !far.claim && there.claim === true, 'a place to see is paid before it is seen');
  /* Q-14: gear for the heroes waits for the way home; what a Claim or a step pays is named, and pieces that differ by hero are one line of their kind */
  const gone = { session_id: 'a', hunt_id: 'millrace_sewer', ended: false }, wait = (id, hunt) => x.town({ id }, [hero({ level: 6, quests: Q(ids) }), hero({ level: 6, hunt })]);
  ok('Q-14', wait('iron', gone) && !wait('iron', { ...gone, ended: true }) && !wait('hearth', gone) && !(at(Q(ids.slice(0, 1), open('bar', true)), { hunt: gone }) || {}).claim, 'gear is claimed into Storage during a hunt, or food waits');
  const foot = (...items) => x.foot({ claim: true, quest: { id: 'sewer', gives: items.map((item, slot) => ({ slot, item, qty: 1 })) } });
  ok('Q-14', foot('bronze_gauntlets', 'leather_gloves', 'bronze_gauntlets', 'apprentice_gloves', 'leather_belt', 'bronze_belt').replace(/<[^>]*>/g, '|').replace(/\|+/g, '|').includes('|Gloves|×4|Belt|×2|') && foot('copper_ring', 'copper_ring').replace(/<[^>]*>/g, '|').replace(/\|+/g, '|').includes('|Copper Ring|×2|') && !foot('copper_ring').includes('×'), 'a reward is a picture with no name');
  /* Q-43: the next card stands where the claimed one stood: what takes the place of Claim, at the foot's right end, is the step's number and never Skip Tutorial */
  const after = x.foot({ quest: { id: 'task', gives: [] } }), claimed = x.foot({ claim: true, quest: { id: 'talents', gives: [] } });
  ok('Q-43', after.includes('quest-skip') && after.lastIndexOf('hs-quest-step') > after.lastIndexOf('</button>') && claimed.lastIndexOf('quest-claim') > claimed.lastIndexOf('quest-skip'), 'a second click on Claim ends the tutorial');
  /* Q-29: the hero in Work is busy with the last quest's job: a free one is rung, before a Stop is */
  const upTo = (id) => [...E8, ...['fish', 'cook', 'eat', 'mine', 'craft', 'skill'].slice(0, ['fish', 'cook', 'eat', 'mine', 'craft', 'skill'].indexOf(id))];
  for (const id of ['mine', 'craft']) {
    const r = (at(Q(upTo(id), open(id)), { top: ['skills-trade'], followed: id }) || { rings: [] }).rings, free = r.findIndex((q) => q.includes('.wk-cw[aria-pressed="false"]:has(.wk-cw-job.is-free)')), stop = r.findIndex((q) => q.includes('tjob-stop'));
    ok('Q-29', free > 0 && stop > free, id + ' has no way on past a busy hero: ' + JSON.stringify(r));
  }
  const last = (id, win) => ((at(Q(E8, open(id)), { top: [win], followed: id }) || { rings: [] }).rings.at(-1) || '');
  ok('Q-29', last('ratking', 'hunts').includes('stop-jobs') && last('tower', 'tower').includes('stop-jobs'), 'a hero at work shuts the Rat King or the Tower, and no ring says so');
  ok('Q-29', (at(Q(upTo('craft'), open('craft')), { top: ['skills-trade'], followed: 'craft' }) || { rings: [] }).rings.some((q) => q.includes('tjob-fetch')), 'the Rune Essence in another hero\'s Inventory have no way to Storage');
  /* ...but once its Imbuement is being made, no second hero is sent for one */
  { const job = { id: '5d1c0f2e-0000-4000-8000-000000000002', recipe: 'imbuement_life_leech_1', count: 1, started_at: new Date().toISOString(), ends_at: new Date(Date.now() + 9e5).toISOString(), attempt_ms: 9e5 };
    const E16 = [...E8, 'mosslight'], ringsAt = (work) => (at(Q(E16, open('imbue')), { top: ['skills-trade'], followed: 'imbue', work }) || { rings: null }).rings;
    ok('Q-29', (ringsAt(null) || []).length > 0 && ringsAt({ job }).length === 0, 'while Life Leech is being made the ring reads ' + JSON.stringify(ringsAt({ job })));
    /* ...and once it is made, the way is to the helmet, never to Work for another (played 2026-12-30) */
    const wear = (top) => at(Q(E16, open('imbue')), { top, followed: 'imbue', gear: { on: {}, bag: { imbue_life_leech_1: 1 } } }), inv = wear(['inventory']), rings = (c) => ((c && c.rings) || []).join(' ');
    ok('Q-29', rings(inv).includes('data-imbue="life_leech_1"') && rings(inv).includes('.hw-slot[data-hs-act="slot"][data-slot="helmet"]') && rings(wear([])).includes('data-hs-open="inventory"') && rings(wear(['skills-trade'])).includes('data-hs-close') && !rings(wear(['skills-trade'])).includes('wk-'), 'a made Life Leech has no way onto a helmet: ' + JSON.stringify([inv, wear([]), wear(['skills-trade'])])); }
  /* Q-33: the Work quests (Tyler 2026-12-30): each asks for its own job and amount before Start, says what it is for beside the press, and once the job runs sends nobody else */
  { const W = { fish: ['fishing', 'fish_b0'], cook: ['cooking', 'meal_b0'], mine: ['mining', 'rune_stone_b0'], craft: ['runecutting', 'cut_stone_b0'] };
    const jobOf = (trade, recipe) => ({ job: { id: '5d1c0f2e-0000-4000-8000-000000000003', trade, recipe, count: 1, started_at: new Date().toISOString(), ends_at: new Date(Date.now() + 9e5).toISOString(), attempt_ms: 9e5 } });
    const inWork = (id, more = {}) => at(Q(upTo(id), open(id)), { top: ['skills-trade'], followed: id, ...more }) || { rings: [], text: '' }, spot = (c, w) => c.rings.findIndex((q) => q.includes(w));
    for (const [id, [trade, recipe]] of Object.entries(W)) {
      const c = inWork(id), busy = inWork(id, { work: jobOf(trade, recipe) });
      ok('Q-33', spot(c, '.wk-job[data-id="' + recipe + '"]') === 0 && spot(c, 'tjob-fetch') === 1 && spot(c, 'data-n="100"') === 2 && spot(c, '.wk-start') === 3, id + ' starts another job, or hours of it: ' + JSON.stringify(c.rings));
      ok('Q-33', c.text === QUESTS_TEXT['one_' + id] + ' ' + QUESTS_TEXT['one_' + id + '_in'], id + ' never says what it is for: ' + c.text);
      ok('Q-33', !busy.rings.length && busy.text === QUESTS_TEXT.one_work_on, id + ' sends a second hero while its job runs: ' + JSON.stringify(busy));
      ok('Q-33', QUESTS.find((q) => q.id === id).done.fact === 'worked', id + ' is done when a job starts');
    }
    const lined = (jobs) => inWork('craft', { work: jobOf('runecutting', 'cut_stone_b0'), queue: { max: 3, jobs, last: null } }), next = lined([]), queued = lined([{ id: 'a', recipe: 'rune_fire_b0', amount: 1500 }]);
    ok('Q-33', next.text === QUESTS_TEXT.one_craft_next && spot(next, 'wqueue') > spot(next, 'wk-cw') && spot(next, '.wk-job[data-id="rune_fire_b0"][aria-selected="false"]') > spot(next, 'wqueue') && !queued.rings.length, 'the second job is not lined up behind the first, or twice: ' + JSON.stringify([next, queued]));
    const made = inWork('craft', { gear: { on: {}, bag: { rune_blank: 100 } } });
    ok('Q-33', made.text === QUESTS_TEXT.one_craft_make && spot(made, 'rune_fire_b0') === 0, 'with the Blank Runes made the quest asks for them again: ' + JSON.stringify(made));
    const lunch = at(Q(upTo('eat'), open('eat')), { top: ['hunts'], followed: 'eat' }) || { rings: [] };
    ok('Q-33', lunch.rings.some((q) => q.includes('.hw-primary')) && lunch.text.startsWith(QUESTS_TEXT.one_eat), 'Packed Lunch has no way to a hunt: ' + JSON.stringify(lunch));
    const level10 = questsOf({ slot: 0, record: true, read: () => ({ claimed: FIRST_STEPS.map((q) => q.id).concat('rare', 'bestiary', 'havora', 'hearth'), open: SERVER_ORDER.filter((id) => ['thicket', 'farm', 'iron', 'fish', 'friend'].includes(id)).map((id) => ({ id, done: false, gives: [] })) }) });
    ok('Q-33', SERVER_ORDER.length === QUESTS.length && SERVER_ORDER.indexOf('fish') > SERVER_ORDER.indexOf('maze') && listedQuests(level10)[0].id === 'fish', 'a Work quest holds back a late recruit\'s gear, or the list follows the server\'s order');
    ok('Q-33', x.sql.includes("when 'worked' then exists (select 1 from public.company_trade_xp x where x.user_id = p_user and (p_arg is null or x.trade_id = p_arg) and x.xp >= p_n)"), 'the server judges a Work quest by something else than goods made'); }
  /* Q-30: a friend made or a clan joined comes with no hero's answer: the hero is read again, once, and never before there is one (played with two accounts 2026-12-30) */
  {
    const read = (id, friends, clan) => { let n = 0; const cs = { ...hero({ level: 16, quests: Q(ids.slice(0, 8), open(id)) }), load: async () => { n += 1; } };
      const ctx = { character: cs, peers: () => [cs], account: { social: { friends: { friends: () => friends }, chat: { shows: (k) => k === 'clan' && clan } } }, doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: () => null, querySelectorAll: () => [] }, wm: { rows: () => SHELL_WINDOWS, openIds: () => [], isOpen: () => false } };
      for (let i = 0; i < 3; i += 1) x.card(ctx, questsOf(cs), { tips: true, followed: null, stand: (_, c) => c }, () => null);
      return n; };
    ok('Q-30', read('friend', [{ id: 'a' }], false) === 1 && read('friend', [], true) === 0, 'a new friend is read ' + read('friend', [{ id: 'a' }], false) + ' times, none ' + read('friend', [], true));
    ok('Q-30', read('clan', [], true) === 1 && read('clan', [{ id: 'a' }], false) === 0 && read('fish', [{ id: 'a' }], true) === 0, 'a clan joined is never read, or anything else is');
    const way = (at(Q(E8, open('friend')), { top: ['friends'], followed: 'friend' }).rings || []).join(' > ');
    ok('Q-30', way.indexOf('fr-yes') >= 0 && way.indexOf(':placeholder-shown') > way.indexOf('fr-yes') && way.indexOf('fr-add') > way.indexOf(':placeholder-shown'), 'Add Friend is rung before a name is typed: ' + way);
  }
  /* Q-31: the first hunt is picked on the map (Tyler 2026-12-30: "why don't we choose the mill cellar from the map so they get a feel for that portion of the game"); one who skips still finds it picked */
  { const first = (o) => at(Q([], open('mill_cellar')), { usual: { id: 'to_the_cellar', start: 'mill_cellar' }, ...o }) || { rings: [] }, town = first(), win = first({ top: ['hunts'] }), way = (s) => (win.rings || []).findIndex((q) => q.includes(s));
    ok('Q-31', !town.start && (town.rings || []).some((q) => q.includes('data-hs-open="hunts"')) && town.text === QUESTS_TEXT.one_mill_cellar && win.text === QUESTS_TEXT.one_mill_cellar_in, 'the first hunt does not lead to Hunts: ' + JSON.stringify(town));
    ok('Q-31', way('.hw-primary') >= 0 && way('.hmap-pin[data-hunt="mill_cellar"]') > way('.hw-primary') && way('.hw-hunt[data-hunt="mill_cellar"][aria-selected="false"]') > way('.hmap-pin'), 'its place on the map is not what Hunts rings: ' + JSON.stringify(win.rings));
    const waits = (quests, more) => { const h = hero({ level: 1, quests, ...more }); return x.first(h, [h]); };
    ok('Q-31', waits(Q([], open('mill_cellar'))) && !waits(Q([], open('mill_cellar', true))) && !waits(Q([], open('mill_cellar')), skip) && !waits(Q(['mill_cellar'], open('bar'))) && !waits(null), 'Hunts picks a ground for a new party, or none for anyone else');
    ok('Q-31', /\[data-later~="dock"\] :is\(\.hi-dock-s > :not\(:has\(\[data-hs-open="hunts"\]\)\)/.test(x.css[0][1]), 'the first screen hides Hunts');
    const meal = (at(Q(ids.slice(0, 5), open('meal')), { top: ['skills-trade'] }) || { rings: [] }).rings, m = (s) => meal.findIndex((q) => q.includes(s));
    ok('Q-32', m('.wk-job[data-id="meal_b0"]') === 0 && m('tjob-fetch') === 1 && m('data-n="20"') === 2 && m('.wk-start') === 3, 'the meal is not 20 Cooked Shrimp: ' + JSON.stringify(meal)); }
  /* Q-44: A Hot Meal with another hero on screen (reviewed 2026-12-31: Work opened on them with "Not enough Raw Shrimp to start" under a step that said Start Cooking) */
  { const q = Q(ids.slice(0, 5), open('meal')), of = (slot, bag, quests = q) => { const h = { ...hero({ level: 6, quests, gear: { on: {}, bag } }), slot }; const read = h.read; h.read = (k) => (k === 'name' ? 'Hero ' + slot : read(k)); return h; };
    const on = of(0, {}), cook = of(2, { shrimp: 20 }), few = of(1, { shrimp: 3 }), c = at(q, { crew: [on, few, cook], top: ['skills-trade'] });
    ok('Q-44', x.cook(on, [on, few, cook]) === cook && x.cook(cook, [on, cook]) === null && x.cook(on, [on, few]) === null && x.cook(of(0, {}, Q(ids.slice(0, 6), open('gear'))), [cook]) === null, 'Work opens on a hero with no shrimp');
    ok('Q-44', !!c && c.part === 'hero' && (c.rings || [])[0].includes('.wk-cw[data-slot="2"]') && /Raw Shrimp/.test(c.text) && (c.rings || []).some((r) => r.includes('.char-tab[data-slot="2"]')), 'the step says Start Cooking on a hero with none: ' + JSON.stringify(c)); }
  /* Q-63: Meadowbrook Thicket was started on the first step; the cards ran there as if it were the cellar, then fell silent (reviewed 2026-12-31) */
  { const first = Q([], open('mill_cellar')), on = (ended) => ({ hunt: { ...lesson(1).hunt, hunt_id: 'meadowbrook_thicket', ended } }), IRON = { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' } };
    const out = at(first, on(false)), home = at(first, { ...on(true), usual: { id: 'styles' } }), heroes = at(first, { ...on(true), usual: { id: 'recruit_town' } });
    ok('Q-63', out && out.id === 'quest_home' && out.text === QUESTS_TEXT.astray && out.rings.length > 0, 'the wrong first hunt leads nowhere: ' + JSON.stringify(out));
    ok('Q-63', home && home.id === 'quest_mill_cellar' && home.text === QUESTS_TEXT.one_mill_cellar && home.rings.some((r) => r.includes('data-hs-open="hunts"')) && heroes.id === 'recruit_town', 'home again, nothing leads to the cellar: ' + JSON.stringify(home));
    const picked = at(first, { top: ['hunts'], usual: { id: 'to_the_cellar' }, doc: { ...IRON, querySelector: (s) => (s.includes('.hw-hunt[data-hunt][aria-selected="true"]') ? { getAttribute: () => 'meadowbrook_thicket' } : null) } });
    ok('Q-63', /Save Meadowbrook Thicket for later/.test(picked.text), 'another ground picked on the map reads: ' + picked.text); }
  /* Q-62: back from The Sewer and until the tree is chosen, the report has no Hunt Again: a second hunt had the server choose (played 2026-12-31) */
  { const on = (id, done, n) => x.trees(hero({ level: 6, quests: Q(ids.slice(0, n), open(id, done)) }));
    ok('Q-62', on('sewer', true, 2) && on('talents', false, 3) && !on('sewer', false, 2) && !on('talents', true, 3) && !on('task', false, 4) && !x.trees(hero({ level: 6 })), 'a second hunt is offered before the Talent Tree is chosen, or none after it'); }
  /* Q-61: the hunt waits on the meal the tutorial itself asked for (reviewed 2026-12-31: "cook", then "Press Stop Job. Anything already finished is kept." about the same meal) */
  { const stop = { textContent: ' Stop Job ', getClientRects: () => [1] }, doc = { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: (s) => (s.includes('stop-jobs') ? stop : null), querySelectorAll: (s) => (s.includes('stop-jobs') ? [stop] : []) };
    const says = (recipe, left = 9e5) => (at(Q(ids.slice(0, 7), open('again')), { doc, top: ['hunts'], work: { job: { id: '5d1c0f2e-0000-4000-8000-000000000004', trade: 'cooking', recipe, count: 20, started_at: new Date(Date.now() - 9e5).toISOString(), ends_at: new Date(Date.now() + left).toISOString(), attempt_ms: 3000 } } }) || {}).text || '';
    ok('Q-61', /meal is still cooking/.test(says('meal_b0')) && says('meal_b0').includes('**Stop Job**') && /is at work/.test(says('fish_b0')) && /is at work/.test(says('meal_b0', -1000)), 'the last step stops the meal without a word that it may finish: ' + JSON.stringify([says('meal_b0'), says('fish_b0')])); }
  /* Q-28: Measured Depth rings Depth 25, which a new hero has already: its press is sent while the quest is open, and only then */
  ok('Q-28', x.keeps(hero({ level: 12, quests: Q(ids.slice(0, 8), open('risk')) })) === true && ![Q(ids.slice(0, 8), open('risk', true)), Q(ids.slice(0, 8), open('rare')), Q([...ids.slice(0, 8), 'risk'])].some((quests) => x.keeps(hero({ level: 12, quests }))), 'the ringed Depth Limit takes no press, or one is sent for nothing');
  ok('Q-28', (readFileSync(new URL('../src/shell/windows/company-pane.js', import.meta.url), 'utf8').match(/\|\| \(!sc\.saving && keepsLimit\(cs\)\)/g) || []).length === 2, 'a press on the chosen limit is dropped');
  /* Q-24: one iron weapon, the player's pick (Tyler 2026-12-29): each hero's own to choose from, Claim off until one is picked, and only that hero's comes */
  {
    const gives = [{ slot: 0, item: 'iron_sword', qty: 1, pick: true }, { slot: 1, item: 'longbow', qty: 1, pick: true }], iron = { claimed: ids.slice(0, 8), open: [{ id: 'iron', done: true, gives }] };
    const crew = [0, 1].map((slot) => ({ ...hero({ level: 10, quests: iron }), slot })), q = questsOf(crew[0], crew).open[0];
    ok('Q-24', JSON.stringify(x.pays().filter((r) => r[0] === 'iron').map((r) => r[1])) === JSON.stringify(Object.keys(KITS.weapon).map(() => 'pick')), 'Iron in Hand pays more than one weapon');
    ok('Q-24', x.choices(q, crew).length === 2 && choicesOf(q, crew.slice(0, 1)).length === 1 && !choicesOf({ ...q, gives: q.gives.slice(0, 1) }, crew).length && !x.once({ ...q, done: true }, crew.slice(0, 1)) && takenAs(q, 1).gives.map((g) => g.item).join() === 'longbow' && paysOf(q).length === 2, 'the choices are not one a hero');
    const list = { innerHTML: '' }, body = { querySelector: (s) => (s === '.hq-list' ? list : null) }, ctx = { character: crew[0], peers: () => crew, glyphs: null, doc: null };
    const claims = () => { renderQuests.patch(body, ctx); return (list.innerHTML.match(/data-hs-act="claim"[^>]*>/) || [''])[0]; }, before = claims();
    renderQuests.act(ctx, body, 'pick', { type: 'click', target: { closest: () => ({ getAttribute: () => '1' }) } });
    ok('Q-24', before.includes('disabled') && !!claims() && !claims().includes('disabled') && list.innerHTML.includes('data-slot="1" aria-pressed="true"') && list.innerHTML.includes('data-slot="0" aria-pressed="false"'), 'the Claim before and after a pick: ' + before + ' / ' + claims());
    const word = () => (list.innerHTML.match(/data-hs-act="claim"[^>]*>([^<]*)/) || [])[1], after = word();
    renderQuests.act(ctx, body, 'pick', { type: 'click', target: { closest: () => ({ getAttribute: () => '7' }) } }); renderQuests.patch(body, ctx);
    ok('Q-24', word() === QUESTS_TEXT.choose_one && after === QUESTS_TEXT.claim && /^<section><ul><li class="hq-row is-done"><(?!span)/.test(list.innerHTML), 'the gray press says ' + word() + ', then ' + after + ', or its row has no picture, or the list has a heading twice: ' + list.innerHTML.slice(0, 160));
  }
  /* Q-11: a card never stands over a window it is not about, a followed quest shows with the tips put away, and a hunt after the first reward plays without lessons */
  ok('Q-11', at(Q(S, open('sewer')), { top: ['inventory'] }) === null && at(Q(S, open('sewer', true)), { top: ['inventory'] }) === null, 'a quest stands over another window');
  ok('Q-11', at(Q(S, open('sewer')), { tips: false }) === null && !!at(Q(ids, open('fish')), { tips: false, followed: 'fish' }), 'with the tips away the followed quest is silent, or another speaks');
  const out = (claimed) => x.put(hero({ level: 6, quests: Q(claimed, open('sewer')), hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } }));
  const put = out(['mill_cellar']);
  ok('Q-11', !!put && put.has('king_ahead') && put.has('sewer_target') && put.has('goal') && !put.has('stamina_low') && !put.has('load_shot_hunt') && out([]) === null, 'a hunt is broken into by lessons, or its warnings are gone');
  /* Q-34: an account older than the quests */
  { const older = (...rows) => ({ claimed: [], open: rows, led: false }), side1 = QUESTS.filter((q) => !q.first), did = side1.map((q) => open(q.id, true)), of1 = (level, ...rows) => questsOf(hero({ level, quests: older(...rows) }));
    ok('Q-34', x.sql.includes('then 1 else 9 end') && SERVER_ORDER.slice(0, 8).join() === ids.join() && x.sql.includes('v_q.ord < v_from') && x.sql.includes("'led', v_from = 1"), 'the server gives an older account a First Step');
    for (const lv of [1, 5, 8, 15, 40]) ok('Q-34', eq(seen(lv, older(...did)), seen(lv)) && !x.parts([hero({ level: lv, quests: older(...did) })]).length, 'a Level ' + lv + ' account older than the quests lost a window or a part of its screen');
    ok('Q-34', of1(40, ...did).step === 0 && !currentQuest(of1(40, ...did)) && x.put(hero({ level: 40, quests: { ...older(open('eat')), claimed: ['cook'] }, hunt: { session_id: 'a', hunt_id: 'millrace_sewer', ended: false } })) === null, 'an older account is led, or its hunt loses its lessons');
    const veteran = (level, more = {}) => { const cs = hero({ level, quests: older(open('rare', true), open('bestiary', true), open('friend')), ...more }); return x.coach({ character: cs, peers: () => [cs], doc: DOC, wm: { rows: () => SHELL_WINDOWS, openIds: () => [], isOpen: () => false } }, { tips: true, stand: (_, c) => c, usual: () => ({ own: true }) }); };
    ok('Q-34', [veteran(5), veteran(40), veteran(12, lesson(600)), veteran(12, { seal: true })].every((c) => c && c.own === true), 'a quest speaks to an older account that pressed no View');
    const far = of1(40, ...did), near = of1(7, open('bestiary', true));
    ok('Q-34', far.open.length === side1.length && far.open.every(claimHere) && !claimHere(near.open[0]) && x.once(far.open.find((q) => q.id === 'havora'), []) && rewardsReady(hero({ level: 40, quests: older(...did) })).length === side1.length, 'what an older account did long ago has to be done again: ' + far.open.filter((q) => !claimHere(q)).map((q) => q.id));
    ok('Q-34', of1(12, open('mine', true), open('craft')).open.map((q) => q.id).join() === 'mine', 'a quest long done waits behind another, or one to do stands before the reward it needs');
    const box = {}, cs = hero({ level: 40, quests: older(...did) }); renderQuests.patch({ querySelector: (q) => (q === '.hq-list' ? box : { textContent: '' }) }, { character: cs, peers: () => [cs], glyphs: null });
    ok('Q-34', !box.innerHTML.includes(QUESTS_TEXT.one_mill_cellar_t) && box.innerHTML.includes('data-hs-act="claim-all"'), 'an older account\'s Quests window lists First Steps, or claims 29 rewards one by one'); }
  return bad;
}

const CSS = (n) => readFileSync(new URL('../src/styles/' + n + '.css', import.meta.url), 'utf8');
/* the names a player sees on a button, a tab or a window: the short texts. A {part} of one stands for any words; Polish bends a name to its sentence, so its words are held to their first letters */
const WORDS = await playerWords(fileURLToPath(new URL('..', import.meta.url))), GOLD = /\*\*(.+?)\*\*/g;
const stem = (s) => s.toLowerCase().split(/\s+/).map((w) => w.slice(0, 3)).join(' ');
const NAMES = Object.fromEntries(['en', 'pt-BR', 'pl-PL'].map((lang) => {
  const short = WORDS.filter((r) => r.lang === lang && !r.text.includes('**') && r.text.split(/\s+/).length <= 7).map((r) => r.text.replace(/\[[^\]]*\|[^\]]*\]/g, '{form}').replace(/ — .*$/, ''));
  return [lang, { said: new Set(short.map((s) => s.toLowerCase())), ends: short.map((s) => s.toLowerCase()), stems: new Set(short.map(stem)), like: short.filter((s) => /\{/.test(s) && /\p{L}{4}/u.test(s.replace(/\{[^}]*\}/g, ''))).map((s) => new RegExp('^' + s.split(/\{[^}]*\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+') + '$', 'iu')) }];
}));
const isName = (lang, name) => { const n = NAMES[lang], s = name.toLowerCase(); return /^(?:\d+|\{\w+\})$/.test(name) || n.said.has(s) || n.like.some((re) => re.test(name)) || n.ends.some((e) => e.endsWith(' ' + s)) || (lang === 'pl-PL' && n.stems.has(stem(name))); };
const strangers = (rows) => rows.flatMap((r) => [...r.text.matchAll(GOLD)].filter((m) => !isName(r.lang, m[1])).map((m) => r.lang + ' ' + r.id + ' "' + m[1] + '"'));
const say_ = (id) => t('quests.one_' + id + '_in');
const press = (ctx, id) => actQuest(ctx, 'quest-claim', { type: 'click', target: { closest: () => ({ getAttribute: () => id, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }), closest: () => null }) } });
const real = { trees: treesWait, pay: press, coach: questCoach, once: atOnce, words: WORDS, marked, moment: momentOf, finale: finaleOf, find: firstFind, wearers: wearersOf, food: mealFacts, cook: cookOf, beside: besideSpot, fits: fitsAcross, older: olderText, deep: depthFactsOf, sql: SQL, first: firstPickWaits, keeps: keepsLimit, shuts: shutsAfter, choices: choicesOf, shows: pathShows, card: questCard, pays: payRows, ringed: ringedOnHud, cur: currentQuest, put: lessonsPut, parts: laterParts, town: inTownOnly, foot: questFootHtml, free: freeInSteps, invite: patchInvite, recruit: () => renderRecruit(), replay: canReplay, meal: mealNow, of: questsOf, css: [['iron', CSS('iron-hud')], ['phone', CSS('shell')], ['notices', CSS('windows')]] };
if (process.argv.includes('--selftest')) {
  const plants = [
    ['a reward raised on the server alone', { ...real, sql: SQL.replace("'turnip_juice', 40)", "'turnip_juice', 400)") }, 'Q-1'],
    ['armor for a bare slot leads nobody', { ...real, card: (ctx, ...r) => real.card({ ...ctx, peers: () => ctx.peers().map((p) => ({ ...p, read: (k) => (k === 'inventory' ? {} : p.read(k)) })) }, ...r) }, 'Q-23'],
    ['the way home ends the armor of a filled slot too', { ...real, card: (ctx, ...r) => real.card({ ...ctx, peers: () => ctx.peers().map((p) => ({ ...p, read: (k) => (k === 'equipment' && p.read(k) ? {} : p.read(k)) })) }, ...r) }, 'Q-23'],
    ['every window at Level 1', { ...real, shows: () => () => true }, 'Q-3'],
    ['every account led by quests', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => h.read(k) || (k === 'quests' ? Q([]) : null) })), a) }, 'Q-4'],
    ['the one-press Start Hunt back on the first ground', { ...real, card: (...a) => { const c = questCard(...a); return c && c.id === 'go_below' ? { ...c, start: 'millrace_sewer' } : c; } }, 'Q-7'],
    ['a claim that is no claim', { ...real, card: (...a) => { const c = questCard(...a); return c && c.claim ? { ...c, claim: false } : c; } }, 'Q-7'],
  ];
  plants.push(['a Level 10 weapon paid at Level 1', { ...real, pays: () => [...payRows(), ['mill_cellar', 'each', 'tank', 'iron_sword', 1]] }, 'Q-8'],
    ['the card rings itself', { ...real, ringed: (d) => { const e = d.querySelectorAll()[0]; return { ring: e }; } }, 'Q-9']);
  plants.push(['every window from the start of First Steps', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => (k === 'quests' ? null : h.read(k)) })), a) }, 'Q-3']);
  plants.push(['every finished quest pops up', { ...real, cur: (q) => q.open.find((r) => r.done) || currentQuest(q) }, 'Q-10']);
  plants.push(['gear claimed during a hunt', { ...real, town: () => false }, 'Q-14'], ['rewards as pictures alone', { ...real, foot: (c) => questFootHtml(c).replace(/<span>[^<]*<\/span>/g, '') }, 'Q-14']);
  plants.push(['Skip Tutorial at the right end of the card', { ...real, foot: (c) => questFootHtml(c).replace(/(<button[^>]*quest-skip[^]*?<\/button>)(<small[^]*?<\/small>)/, '$2$1') }, 'Q-43']);
  plants.push(['the lessons back in the second hunt', { ...real, put: () => null }, 'Q-11']);
  plants.push(['every window at once after the tutorial', { ...real, shows: (hs, a) => pathShows(hs.map((h) => ({ ...h, read: (k) => { const v = h.read(k); return k === 'quests' && v && v.claimed.length >= 8 ? null : v; } })), a) }, 'Q-12']);
  plants.push(['the whole screen from the first step', { ...real, parts: () => [] }, 'Q-13'], ['a stylesheet that hides nothing', { ...real, css: [['iron', ''], ['phone', ''], ['notices', '']] }, 'Q-13']);
  plants.push(['an invite behind the first window', { ...real, recruit: () => renderRecruit().replace(inviteHtml(), '') }, 'Q-15'], ['the return card past the step', { ...real, free: (q, f) => f }, 'Q-15'],
    ['the first ground as pages alone', { ...real, replay: (c, r) => r.tutorial }, 'Q-16'], ['a stray hero with no buttons', { ...real, parts: (hs) => laterParts(hs).concat('dock') }, 'Q-16'], ['each hero its own quests', { ...real, of: (cs) => questsOf(cs) }, 'Q-16'], ['every meal small', { ...real, meal: () => true }, 'Q-16'],
    ['a late recruit unpaid', { ...real, sql: SQL.replace('not ps.slot = any (a.paid)', 'false') }, 'Q-15']);
  plants.push(['a weapon for every hero', { ...real, pays: () => payRows().map((r) => (r[0] === 'iron' ? [r[0], 'each', ...r.slice(2)] : r)) }, 'Q-24'], ['no choice offered', { ...real, choices: () => [] }, 'Q-24']);
  plants.push(['the ring stays on the icon of the open Tasks list', { ...real, card: (ctx, ...r) => { const c = questCard(ctx, ...r); return c && c.rings ? { ...c, rings: c.rings.filter((x) => !x.includes('data-step')).map((x) => x.replace('[aria-expanded="false"]', '')) } : c; } }, 'Q-27']);
  plants.push(['a busy hero in Work leads nowhere', { ...real, card: (ctx, ...r) => { const c = questCard(ctx, ...r); return c && c.rings ? { ...c, rings: c.rings.filter((q) => !q.includes('wk-cw')) } : c; } }, 'Q-29']);
  plants.push(['the ringed Depth Limit takes no press', { ...real, keeps: () => false }, 'Q-28']);
  plants.push(['the Claim flashes up before the report', { ...real, card: (ctx, q, ...r) => questCard(ctx, q, ...r) || (q.open[0] && q.open[0].done && !ctx.wm.openIds().length ? { claim: true } : null) }, 'Q-25']);
  plants.push(['a Claim leaves its window open', { ...real, shuts: () => null }, 'Q-25'], ['the report of a finished step says nothing', { ...real, card: (ctx, ...r) => (ctx.wm.isOpen('hunt-summary') ? null : questCard(ctx, ...r)) }, 'Q-25']);
  plants.push(['the first hunt starts from its card', { ...real, card: (ctx, q, o, usual) => { const c = q.step === 1 ? usual() : null; return c && c.id === 'to_the_cellar' ? c : questCard(ctx, q, o, usual); } }, 'Q-31'], ['Hunts picks the first ground itself', { ...real, first: () => false }, 'Q-31'], ['nobody skips the map', { ...real, first: () => true }, 'Q-31']);
  const redone = (f) => ({ ...real, card: (...a) => { const c = questCard(...a); return c && c.quest && c.rings ? f(c, ...a) : c; } });
  plants.push(['a Work quest starts ten hours', redone((c) => (c.quest.id === 'fish' ? { ...c, rings: c.rings.filter((q) => !q.includes('data-n=')) } : c)), 'Q-33'],
    ['a Work quest only names the press', redone((c) => (c.quest.id === 'cook' ? { ...c, text: QUESTS_TEXT.one_cook_in } : c)), 'Q-33'],
    ['a second hero is sent to the job that runs', redone((c) => (c.quest.id === 'mine' ? { ...c, rings: c.rings.length ? c.rings : ['x'] } : c)), 'Q-33'],
    ['no Add to Queue', redone((c) => ({ ...c, rings: c.rings.filter((q) => !q.includes('wqueue')) })), 'Q-33'],
    ['a job started finishes a Work quest', { ...real, sql: SQL.replace('and x.xp >= p_n', '') }, 'Q-33']);
  plants.push(['the meal is whatever Work opens on', { ...real, card: (...a) => { const c = questCard(...a); return c && c.quest && c.quest.id === 'meal' && c.rings ? { ...c, rings: c.rings.filter((q) => !q.includes('data-n=')) } : c; } }, 'Q-32']);
  plants.push(['an open Rare waits for the walk home', { ...real, card: (...r) => { const c = questCard(...r); return c && c.id === 'quest_in_hand' ? r[3]() : c; } }, 'Q-33'],
    ['the Rare card names no piece', { ...real, card: (...r) => { const c = questCard(...r); return c && c.id === 'quest_in_hand' ? { ...c, rings: [] } : c; } }, 'Q-33']);
  plants.push(['an older account led by First Steps', { ...real, parts: (hs) => laterParts(hs.map((h) => ({ ...h, read: (k) => { const v = h.read(k); return k === 'quests' && v ? { ...v, led: true } : v; } }))) }, 'Q-34'],
    ['a quest speaks to an older account unasked', { ...real, coach: (ctx) => questCard(ctx, questsOf(ctx.character), { tips: true, followed: 'rare', stand: (_, c) => c }, () => ({ own: true })) }, 'Q-34'],
    ['First Steps paid to an older account', { ...real, sql: SQL.replace('v_q.ord < v_from', 'false') }, 'Q-34'], ['Claim All picks the weapon where one hero is open', { ...real, once: () => true }, 'Q-24'], ['a place seen long ago is walked to again', { ...real, once: (q, hs) => atOnce({ ...q, past: false }, hs) }, 'Q-34']);
  plants.push(['the boss card names no ability', { ...real, card: (...a) => { const c = questCard(...a); return c && c.id === 'quest_watch_boss' ? { ...c, text: 'Your heroes\' abilities can interrupt it before it lands.' } : c; } }, 'Q-47'],
    ['Hunts at Tamsin\'s step has no card', { ...real, card: (...a) => { const c = questCard(...a); return c && c.part === 'shut' && c.win === 'hunts' ? null : c; } }, 'Q-53'], ['the X is rung as the Claim shuts the window', { ...real, pay: () => {} }, 'Q-53']);
  plants.push(['a finished step says its own name', { ...real, card: (...a) => { const c = questCard(...a); return c && c.claim ? { ...c, text: c.quest && QUESTS_TEXT['one_' + c.quest.id + '_t'] } : c; } }, 'Q-40'],
    ['a button renamed under its gold name', { ...real, words: WORDS.concat({ lang: 'en', id: 'x', text: 'Press **Begin Hunt**.' }) }, 'Q-35'], ['the marks drawn as they are written', { ...real, marked: (s) => s }, 'Q-35'],
    ['the choice of two stays over the player\'s own rules', { ...real, moment: (a) => momentOf(a, []) }, 'Q-36'], ['no better moment is offered', { ...real, moment: () => null }, 'Q-36'],
    ['a Rare promised to a party that has one', { ...real, finale: (c) => { const f = finaleOf(c); return { ...f, ahead: [{ id: 'rare' }, ...f.ahead] }; } }, 'Q-37'], ['Your First Rare opens for every account', { ...real, find: (c) => ({ id: c.character.read('pieces').pieces[0].id }) }, 'Q-38'], ['the Shop\'s food reads as the hero\'s own', { ...real, food: (...a) => { const f = mealFacts(...a); return f && { ...f, rows: f.rows.map(([k, , b]) => [k, b, b]) }; } }, 'Q-39'], ['a deeper kill pays the same', { ...real, deep: (h) => depthFactsOf(h).map((r) => ({ ...r, xp: 1 })) }, 'Q-39'],
    ['Work opens on whoever is on screen, shrimp or none', { ...real, cook: () => null }, 'Q-44'],
    ['the wrong first hunt is hunted on in silence', { ...real, card: (...a) => { const c = questCard(...a); return c && c.text === QUESTS_TEXT.astray ? null : c; } }, 'Q-63'],
    ['the end names Cooked Shrimp whatever was cooked', { ...real, finale: (c) => { const f = finaleOf(c); return { ...f, done: f.done.map(([k, v, z]) => [k, k === 'First Meal' ? 'Cooked Shrimp' : v, z]) }; } }, 'Q-37'],
    ['a second hunt before the tree is chosen', { ...real, trees: () => false }, 'Q-62'],
    ['the last step stops the meal it asked for', { ...real, card: (...a) => { const c = questCard(...a); return c && /still cooking/.test(c.text || '') ? { ...c, text: QUESTS_TEXT.one_again_work } : c; } }, 'Q-61'],
    ['a card off the screen counts as whole', { ...real, fits: () => true }, 'Q-42'],
    ['an older phone reads the computer\'s words', { ...real, older: (q, text) => text }, 'Q-41'],
    ['it recommends whoever leads', { ...real, wearers: (...a) => wearersOf(...a).reverse() }, 'Q-38'],
    ['the hunt line stands in town', { ...real, finale: (c) => { const f = finaleOf(c); return { ...f, line: [{ id: 'hunt' }, { id: 'boss' }, { id: 'level' }] }; } }, 'Q-37']);
  let missed = 0;
  for (const [name, x, id] of plants) { const hit = run(x).some((b) => b.startsWith(id)); if (!hit) missed++; console.log((hit ? '✓ ' : '✗ ') + name + ' → ' + id); }
  process.exit(missed ? 1 : 0);
}
const bad = run(real);
{ /* Q-51: what a hunting hero is paid is said to be in Storage, where it waits; a hero in town has it in the bag */
  const { paidHtml, paidTop } = await import('../src/shell/quest-card.js'), q = { id: 'again', gives: [{ slot: 0, item: 'cooked_shrimp', qty: 100 }] };
  const said = (hunt) => paidHtml(q, [{ ...hero({ level: 6, hunt }), slot: 0 }]).includes('<small>In Storage</small>');
  if (!said({ session_id: 'a', hunt_id: 'millrace_sewer', ended: false }) || said({ session_id: 'a', hunt_id: 'millrace_sewer', ended: true })) bad.push('Q-51 food paid during a hunt does not say it is in Storage, or food paid in town does');
  /* ...and it rises clear of the card along a window's top, where the next card's words stand at once */
  if (paidTop({ top: 100 }, { top: 80, bottom: 140 }) - 37 < 140 || paidTop({ top: 600 }, null) !== 600 || paidTop({ top: 600 }, null, { top: 520 }) + 40 > 520) bad.push('Q-51 the reward rises over the next card');
}
for (const lang of ['', 'pt-BR/', 'pl-PL/']) { /* Q-52: the two clocks a new player spends, each said on the card where it is first spent */
  const [words, hud] = await Promise.all(['quests', 'ironhud'].map(async (f) => Object.values(await import(`../src/data/text/${lang}${f}.js`)).find((m) => m && (m.one_again || m.work_time))));
  const says = (line, name) => line.toLowerCase().includes(name.toLowerCase());
  if (!says(words.one_again, hud.stamina) || !says(words.one_meal_done, hud.work_time)) bad.push('Q-52 First Steps does not say what stamina or Work Time is' + (lang && ' in ' + lang));
}
{ /* Q-50: First Steps done, no quest leads: Training opened by the player, not through its quest's View, counts all the same (a fresh player, 2026-12-31, with the Bestiary) */
  const cs = hero({ level: 12, quests: Q(FIRST_STEPS.map((q) => q.id), open('training', true)) }), at50 = { character: cs, peers: () => [cs], wm: { openIds: () => ['training'], isOpen: (w) => w === 'training', rows: () => SHELL_WINDOWS },
    doc: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' }, querySelector: () => null, querySelectorAll: () => [] } }, q50 = questsOf(cs).open.find((q) => q.id === 'training');
  const before = claimHere(q50), go = () => questCoach(at50, { tips: true, stand: (_c, card) => card, usual: () => null });
  for (let i = 0; i < 40 && !claimHere(q50); i++) { go(); await new Promise((r) => setTimeout(r, 25)); }
  if (before || !claimHere(q50)) bad.push('Q-50 a place the player opened by itself is asked for again: ' + JSON.stringify([before, claimHere(q50)]));
}
for (const b of bad) console.error('✗ ' + b);
if (!bad.length) console.log('✓ quests: ' + QUESTS.length + ' quests, the server\'s rows, First Steps, older accounts untouched, the card');
process.exit(bad.length ? 1 : 0);
