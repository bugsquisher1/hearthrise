#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tutorial-once.mjs — THE TUTORIAL IS TAUGHT ONCE FOR FOUR HEROES (chapter 08 section 2.6: "An account lesson is taught once. A card
//   seen on one hero is seen for the account. Only a card about a weapon's own first move is per hero"; FB-5, 2026-11-21;
//   review/02-four-hero-hour.md quit point 3: "The same tips restart for each hero").
//
// The coach as the shell runs it (src/shell/launcher-coach.js heldCard over src/session/tutorial-sections.js), on the alpha fixture's
// envelope as two NEW heroes of one account that share the account's coach (src/session/account-coach.js, as AccountSession hands it out):
//   TO-1  the first hero's first card moves on as the hero does; the card it moved past is taught for the ACCOUNT
//   TO-2  a second hero, at the same point, is never shown a card the first was taught: the coach starts it further on
//   TO-3  a card about a weapon's own first move (a bar card) is still shown to the second hero
//   TO-4  a hero with no account coach (no recorder) is shown the whole chain, as before
//   TO-6  a screen with no keys (touch, the phone layout) is told no window key: the coach's "Tamsin's tally (Q)" drops its key there, and only there
//         (QA pass 9 F8)
//   TO-5  the hunt summary's Next press names an action, a verb first, for every card it can name (QA pass 9: "Next: Better gear found")
//   TO-7  the food card comes when the food will run out within the hour at the hunt's rate, never at the first meal (QA pass 14)
//   TO-8  Got it on What next hides the line for this visit, whatever goal it names as the Level moves; the next visit names what is left (QA pass 16 B)
//   TO-9  Hunt together on a recruit's tab names the first hero out hunting too (it joins at the next Start), passes a hero planned in (the
//         `company` section's joins, carried by the shell's roster) and is done once all are gathered (QA pass 16 B)
//   TO-PARTY the Cellar's second trip and the Sewer's party card are passed by while the party cannot or should not go there (friends F6)
//   TO-10 a party's first Sewer hunt teaches its lessons in order on the hunt's own clock, naming the party's real heroes from the server's
//         seats; a lone hero, and a hero on its own Target, are not taught what is untrue for them (Tyler 2026-12-06, lane/teach-first-hunt)
//   TO-11 a lone hero's hunt in the Thicket opens on the recruits card, ahead of Depth; a Got it keeps the card it raises quiet until something
//         changes, and a new Level is a change (Depth shows at the next Level of the same hunt); home from the Cellar's end a town card leads,
//         never the recruits card (the designer's 2026-12-10 re-read)
//   TO-12 the away card's outgrown Go to closes on town while the coach holds a town card, as Go on alone does; tips off, Hunts on the ground
//   TO-13 in town a Got it keeps the next card quiet until the player's next move, a window opened or closed (Chat aside); closing it again
//         never brings the quiet back; in a hunt a window is no change (the designer's 2026-12-10 ruling on lane/solo-town-recruit's call b)
//   TO-14 a Got it on the recruits card is the account's read: no later hunt asks again (the same ruling, call a)
//   (TO-16, the Talents pop-up waiting for town, went with the pop-up: the question of the first point is asked in the Talents window, tests/talents-iron.mjs TI-2)
//   TO-17 while a boss is fought every tip under the hunt bar is its title alone, in the first hour too, unless the player opened it (the same test)
//   TO-19 a paced tip left alone gives way to the next one at its moment, and none opens twice
//   TO-20 ?ui=iron: the first steps after recruiting, each the next press for the window that is open (src/shell/iron-steps.js; owner 2026-12-23)
//   TO-21 a player who presses every tip away still has the first Sewer hunt one press away, and Hunts glows while nobody is out (Tyler 2026-12-26)
//   TO-18 every line of Next Steps is a press the player can make now, with the way to it on the card; nothing to press, no card (owner 2026-12-23)
//   TO-21 Got it on What next is for good and for the account: the goal it named leads on no later visit and no other hero; a hall work (a look)
//         comes after every other goal (two players, 2026-12-23)
//
//   node tests/tutorial-once.mjs            the guard
//   node tests/tutorial-once.mjs --mutate   each planted defect must turn its own line red
//
// mutant-anchors: src/session/tutorial-sections.js src/shell/launcher-coach.js src/shell/key-words.js src/session/account-coach.js src/data/hunt-tutorial.js src/shell/windows/away.js
// mutant-anchors: src/shell/shell.js src/shell/coach-rest.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { getHeapStatistics } from 'node:v8';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { withServerLevel, levelBlock } from './_server-level.mjs';
import { charXpForLevel } from '../src/core/xp.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* The verbs a Next press opens on (TO-5). A new card whose title is not an action gets its words in src/data/hunt-tutorial.js NEXT_ACTION;
   a new verb is added here, never a past tense or a state ("found", "done", "low", "ready") */
const NEXT_VERBS = new Set(['Go', 'Fight', 'Add', 'Burn', 'Try', 'Take', 'Enter', 'Load', 'Collect', 'Spend', 'Buy', 'Get', 'Cook', 'Brew', 'Hunt', 'Equip', 'Deposit', 'Feed', 'Plant',
  'Pick', 'Eat', 'Move', 'Kill', 'Cash', 'Bless', 'Sell', 'Finish', 'Keep', 'Harvest', 'Drink', 'Build', 'Make', 'Continue', 'Choose', 'Set', 'Return', 'Recruit', 'Save', 'Craft', 'Start', 'Open', 'Call']);

export async function rules(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const L = await imp('src/shell/launcher-coach.js');
  const { residueOf } = await imp('src/session/residue.js');
  const { AccountCoach } = await imp('src/session/account-coach.js');
  const T = await imp('src/data/hunt-tutorial.js');
  const fails = [];
  const env0 = withServerLevel(JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8')));
  const fresh = () => {
    const e = JSON.parse(JSON.stringify(env0));
    for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party', 'hunt_bests']) delete e[k];
    e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: 0 });
    e.tally = { held: [], paid_today: 0, per_day: 10, held_max: 3, weight: null, order: [], recent: [], day_ends_at: '2099-01-01T00:00:00Z' };
    return withServerLevel(e);
  };
  const hero = (slot, coach) => {
    const env = fresh();
    const cs = { slot, read: (k) => env[k], record: { data: env, residue: residueOf({}) }, setResidue() { return true; } };
    if (coach) cs.accountCoach = coach;
    return cs;
  };
  const ctx = (cs, t) => ({ character: cs, account: null, now: () => t, wm: { openIds: () => [], rows: () => [], isOpen: () => false } });
  /* TO-5 (QA pass 9: "Next: Better gear found" beside Hunt again): the hunt summary's Next press names an ACTION, a verb first, for every
     card it can name (every step but a knowledge card: launcher-coach.js heldStep); "Equip upgrades" for the card the QA met */
  for (const card of T.HUNT_TUTORIAL.filter((r) => !r.knowledge)) {
    const words = L.nextPressWords(card), action = words.replace(/^Next: /, '');
    if (!words.startsWith('Next: ') || !NEXT_VERBS.has(action.split(' ')[0])) fails.push('TO-5 the summary\'s Next press reads "' + words + '" for ' + card.id + ': it names what happened, not what to do');
  }
  /* TO-6 */
  {
    const K = await imp('src/shell/key-words.js');
    const rats = { id: 'k', title: 'x', text: 'Open Tamsin\'s Tally (Q) and press Take on a task.' };
    const reader = { read: () => null, record: { residue: { coach: { read: [] } } } };
    const said = (keyless) => (/<span class="hs-coach-text">([^<]*)</.exec(L.coachHtml(reader, rats, false, false, keyless)) || [])[1];
    if (!/\(Q\)/.test(said(false) || '')) fails.push('TO-6 CONTROL: a desktop\'s card names no key: ' + said(false));
    if (/\(Q\)/.test(said(true) || '(Q)') || !/Tally and press Take on/.test(said(true))) fails.push('TO-6 a touch screen\'s card reads ' + JSON.stringify(said(true)));
    const goal = L.coachHtml(reader, { id: 'g', title: 'What next', text: 'x', also: ['Plant a seed on the Farm (J)', 'Level 5 (common)'] }, false, false, true);
    if (/\(J\)/.test(goal) || !/Level 5 \(common\)/.test(goal)) fails.push('TO-6 the goals under More keep a key, or lost words that are none: ' + goal.slice(-160));
    /* ...nor a mouse's press (QA pass 10: "Right-click Liss's tab" on a phone, where it is a hold): the card, the goals under More and the chat's refusal */
    const press = L.coachHtml(reader, { id: 'p', title: 'Hunt together', text: 'Right-click a hero\'s tab → Invite to party', also: ['Right-click your other hero\'s tab → Invite to party'] }, false, false, true).replace(/&#39;|&#x27;/g, "'");
    if (/right-click/i.test(press) || !/Hold a hero's tab → Invite to party/.test(press) || !/Hold your other hero's tab/.test(press)) fails.push('TO-6 a touch screen is told ' + JSON.stringify(press.replace(/<[^>]*>/g, ' ').slice(0, 200)));
    if (!/Right-click a hero/.test(L.coachHtml(reader, { id: 'p', title: 'x', text: 'Right-click a hero' }, false, false, false))) fails.push('TO-6 CONTROL: a desktop is not told to right-click');
    if (!/keylessOn\(ctx\) \? withoutKeys\(w\) : w/.test(readFileSync(join(base, 'src/shell/windows/chat.js'), 'utf8'))) fails.push('TO-6 the chat\'s command refusals say a mouse\'s press to a phone');
    const at = (touch, phone) => K.keylessOn({ isPhone: () => phone, doc: { documentElement: { classList: { contains: () => touch } } } });
    if (at(true, false) !== true || at(false, true) !== true || at(false, false) !== false) fails.push('TO-6 a screen with no keys reads ' + [at(true, false), at(false, true), at(false, false)]);
    /* ...and both doors that draw it ask: the card by the icon row, and the one inside its window (the only card drawers shell.js has). The hero has read every
       lesson, so the card is its next goal, which names a key on a desktop */
    const cs6 = hero(0, new AccountCoach(null, { read: T.HUNT_TUTORIAL.map((c) => c.id), hid: ['to_the_cellar'] })), phone = Object.assign(ctx(cs6, 0), { isPhone: () => true, doc: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } } });
    { const d = cs6.record.data; d.state.level_xp = 12000; delete d.level; withServerLevel(d); d.hunt_bests = { grounds: { mill_cellar: { kills: 1 }, millrace_sewer: { kills: 1 } } }; d.inventory = {}; }
    if (/\(Q\)/.test(L.windowCoachHtml(phone, Object.assign({}, rats, { textIn: null })))) fails.push('TO-6 the card inside its window names a key on a phone');
    if (!/ \([A-Z]\)/.test(L.pointerFor(Object.assign({}, phone, { isPhone: () => false }), false).replace(/<[^>]*>/g, ''))) fails.push('TO-6 CONTROL: a desktop\'s card by the icon row names no key: ' + L.pointerFor(Object.assign({}, phone, { isPhone: () => false }), false).replace(/<[^>]*>/g, ''));
    if (/ \([A-Z]\)/.test(L.pointerFor(phone, false).replace(/<[^>]*>/g, ''))) fails.push('TO-6 the card by the icon row names a key on a phone: ' + L.pointerFor(phone, false).replace(/<[^>]*>/g, ''));
    if (/\bcoachHtml\(/.test(readFileSync(join(base, 'src/shell/shell.js'), 'utf8'))) fails.push('TO-6 shell.js draws a card that never asks whether the screen has keys');
  }
  const gear = T.HUNT_TUTORIAL.find((r) => r.id === 'equip_upgrades');
  if (!gear || L.nextPressWords(gear) !== 'Next: Equip Upgrades') fails.push('TO-5 the better-gear card\'s Next press reads ' + JSON.stringify(gear && L.nextPressWords(gear)));
  if (L.nextPressWords(null) !== '') fails.push('TO-5 no step still says ' + JSON.stringify(L.nextPressWords(null)));
  const coach = new AccountCoach(null);
  const a = hero(0, coach), b = hero(1, coach);
  /* TO-1: walk hero A past its first card, as the held card moves: Got it on what can take one, the account records what was taught */
  const first = L.heldCard(ctx(a, 0));
  if (!first) { fails.push('TO-0 CONTROL: a new hero in town is shown no card'); return fails; }
  const seenB0 = L.heldCard(ctx(b, 0));
  if (!seenB0 || seenB0.id !== first.id) fails.push('TO-0 CONTROL: two new heroes do not start on the same card (' + first.id + ', ' + (seenB0 && seenB0.id) + ')');
  /* hero A moves on: its server facts say the first step is done (the card a later one replaced) */
  coach.mark('taught', [first.id]);
  if (!coach.taught.has(first.id)) fails.push('TO-1 the card hero A moved past is not taught for the account');
  /* TO-2 */
  const b1 = L.heldCard(ctx(b, 1000));
  if (b1 && b1.id === first.id) fails.push('TO-2 the second hero is shown "' + first.id + '" again, taught on the first');
  /* TO-3: a bar card taught on one hero stays the other's */
  const bar = T.HUNT_TUTORIAL.find((r) => r.anchor === 'action_bar');
  if (bar) {
    coach.mark('taught', [bar.id]);
    const facts = L.coachFactsOf(b, null);
    if (facts.taught && facts.taught.has(bar.id)) fails.push('TO-3 a bar card ("' + bar.id + '") taught on one hero is passed by on another');
  } else fails.push('TO-3 CONTROL: the tutorial has no bar card');
  /* TO-4 */
  const lone = hero(2, null);
  const l0 = L.heldCard(ctx(lone, 0));
  if (!l0 || l0.id !== first.id) fails.push('TO-4 a hero with no recorder starts on ' + (l0 && l0.id) + ', not the chain\'s first card');
  /* TO-7 (QA pass 14: "Cook more ... before it runs out" at 149 of 150): the food card waits for food that runs out inside the hour at the
     hunt's own rate, read over enough meals to be a rate; then it names the food */
  const eatRow = T.HUNT_TUTORIAL.filter((r) => r.id === 'first_eat');
  const meal = { type: 'consume', id: 'cooked_shrimp', on: true, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }] };
  const ate = (eaten, left, min) => ({ charLevel: 6, huntId: 'millrace_sewer', sessionId: 's1', back: null, huntMs: min * 60000, read: new Set(), slots: [meal],
    supplies: [{ item: 'cooked_shrimp', source: 'own', count: eaten }], carried: { cooked_shrimp: left } });
  for (const [eaten, left, min, shows] of [[1, 149, 2, false], [6, 144, 30, false], [3, 2, 5, false], [30, 20, 60, true], [6, 4, 10, true]]) {
    const card = T.currentCard(ate(eaten, left, min), eatRow), said = card ? T.cardFor(card, ate(eaten, left, min)) : null;
    if (!!card !== shows || (said && !/^Cooked Shrimp runs out within the hour\. .*cook more in \*\*Work\*\*/i.test(said.text))) fails.push('TO-7 ' + eaten + ' eaten in ' + min + ' min, ' + left + ' left: the food card ' + (card ? 'reads ' + JSON.stringify(said && said.text) : 'is not shown') + (shows ? ', want it' : ', want none'));
  }
  /* TO-8 (QA pass 16 B, shot d1-11: Got it on What next pressed three times, the card came back open): the press hides the line for this
     visit, whatever goal it names as the Level moves; the next visit (home from a hunt) shows it again. Through the press itself (actCoach). */
  {
    /* two goals to name, a hunt and a hall work: the one a Got it is pressed on is not named again (TO-21) */
    const atLevel = (env, lv) => Object.assign(env, { level: levelBlock(charXpForLevel(lv)), inventory: { cooked_shrimp: 5 }, state: Object.assign({}, env.state, { gold: 9000000, gold_v: 1 }),
      hall_works: { owned: 0, count: 6, open: true, available: true, next: { work: 0, price: 250000 } } });
    const cs = { slot: 3, record: { data: atLevel(fresh(), 30), residue: residueOf({}) }, read: (k) => cs.record.data[k],
      setResidue(k, v) { cs.record = { data: cs.record.data, residue: Object.assign({}, cs.record.residue, { [k]: v }) }; return true; } };
    cs.accountCoach = new AccountCoach(null);
    const c8 = ctx(cs, 0), goal0 = L.heldCard(c8);
    if (!goal0 || goal0.title !== 'Next Steps') fails.push('TO-8 CONTROL: a Level 30 hero in town is shown ' + JSON.stringify(goal0 && goal0.id) + ', not What next');
    else {
      L.actCoach(c8, {}, 'coach-got', { type: 'click', target: null });
      const hid = L.heldCard(ctx(cs, 1000));
      cs.record = { data: atLevel(cs.record.data, 33), residue: cs.record.residue };
      const moved = L.heldCard(ctx(cs, 2000));
      if (hid || moved) fails.push('TO-8 Got it on What next: the line ' + (hid ? 'stays (' + hid.id + ')' : 'comes back when its goal moves (' + moved.id + ')'));
      cs.record = { data: Object.assign(cs.record.data, { hunt: { session_id: 'to8-visit-2', hunt_id: 'mill_cellar', ended: true } }), residue: cs.record.residue };
      const next = L.heldCard(ctx(cs, 3000));
      if (!next || next.title !== 'Next Steps') fails.push('TO-8 the next visit is shown ' + JSON.stringify(next && next.id) + ', not What next again');
    }
  }
  /* TO-21 (two players, 2026-12-23: "why does the game want me to spend my gold on a house cosmetic so badly?", "I've clicked Got It on there like 12 times
     per character"): through the press itself, on two heroes of one account whose purse covers the next hall work */
  {
    const coach = new AccountCoach(null), says = (c) => (c ? [c.text].concat(c.also) : []), WORK = /^Add a decoration to the House/;
    const rich = (slot) => {
      const data = Object.assign(fresh(), { level: levelBlock(charXpForLevel(30)), inventory: { cooked_shrimp: 5 },
        hall_works: { owned: 0, count: 6, open: true, available: true, next: { work: 0, price: 250000 } } });
      data.state = Object.assign({}, data.state, { gold: 9000000, gold_v: 1 });
      const cs = { slot, accountCoach: coach, record: { data, residue: residueOf({}) }, read: (k) => cs.record.data[k],
        setResidue(k, v) { cs.record = { data: cs.record.data, residue: Object.assign({}, cs.record.residue, { [k]: v }) }; return true; } };
      return cs;
    };
    const visit = (cs, n) => { cs.record = { data: Object.assign({}, cs.record.data, { hunt: { session_id: 'to18-' + n, hunt_id: 'mill_cellar', ended: true } }), residue: cs.record.residue }; };
    const a = rich(3), b = rich(2), first = L.heldCard(ctx(a, 0));
    if (!says(first).some((x) => WORK.test(x))) fails.push('TO-21 CONTROL: a purse that covers a hall work is told ' + JSON.stringify(says(first)));
    else if (WORK.test(first.text) || !WORK.test(first.also[first.also.length - 1])) fails.push('TO-21 a hall work (a look) stands over a goal that moves the account on: ' + JSON.stringify(says(first)));
    /* every goal is said once: a visit a press, no lead comes back, on this hero or the next, and the hall work goes with its own */
    const led = [];
    for (let n = 0; n < 20; n++) {
      const cs = n % 2 ? b : a;
      visit(cs, n);
      const c = L.heldCard(ctx(cs, 10000 * (n + 1)));
      if (!c) continue;
      if (c.title !== 'Next Steps') { fails.push('TO-21 CONTROL: visit ' + n + ' shows ' + c.id + ', not What next'); break; }
      if (led.includes(c.text)) { fails.push('TO-21 Got it was pressed on "' + c.text + '" and it leads again'); break; }
      led.push(c.text);
      L.actCoach(ctx(cs, 10000 * (n + 1)), {}, 'coach-got', { type: 'click', target: null });
    }
    if (!led.some((x) => WORK.test(x))) fails.push('TO-21 CONTROL: the hall work never led in ' + led.length + ' visits: ' + JSON.stringify(led));
  }
  /* TO-17 */
  {
    const R = await imp('src/shell/coach-rest.js'), cs = hero(0, null), env = cs.read;
    const at = (hp, coachRes) => {
      cs.read = (k) => (k === 'hunt' ? { session_id: 's1', hunt_id: 'millrace_sewer', ended: false, session: {}, hero: {}, pose: { units: [{ u: 9, side: 'monster', kind: 'rat_king', hp, hp_max: 900, alive: true }] } } : env(k));
      cs.now = () => 1000;
      cs.record = { data: cs.record.data, residue: { coach: coachRes || {} } };
      return R.restsNow({ character: cs, now: () => 1000 }, { id: 'sewer_bars', title: 'x', text: 'y', holdOpen: true });
    };
    if (at(900)) fails.push('TO-17 CONTROL: with the boss unhurt the card is folded');
    if (!at(500)) fails.push('TO-17 a tip stays open over a boss being fought');
    if (at(500, { seen: 'sewer_bars' })) fails.push('TO-17 the card the player opened folds in the boss fight');
  }
  /* TO-9 (QA pass 16 B: "Hunt together" on a recruit's tab gathered the three recruits and left the first hero, out hunting, alone): the card
     names the hunting first hero too, by the roster the shell builds (its `joins`, the server's planned seat); once he is planned in and the
     recruits are seated, it is done */
  {
    const party = T.HUNT_TUTORIAL.filter((r) => r.id === 'party_own');
    const roster = (joins) => [{ slot: 0, name: 'Brannoc', open: true, hunting: true, joins }, { slot: 1, name: 'Tilda', open: true, hunting: false, joins: null },
      { slot: 2, name: 'Wrenna', open: true, hunting: false, joins: null }, { slot: 3, name: 'Corvin', open: true, hunting: false, joins: null }];
    const at = (joins, names) => ({ charLevel: 7, self: 1, huntId: null, read: new Set(), roster: roster(joins), partyNames: names, inParty: names.length >= 2 });
    const card = T.currentCard(at(null, []), party), said = card ? T.cardFor(card, at(null, [])) : null;
    if (!said || !/Bring All/.test(said.text) || !(said.hooks || []).includes('[data-hs-win="hunts"] [data-hs-act="bring"][data-slot="0"]')) fails.push('TO-9 a recruit\'s Hunt together, the first hero out hunting, reads ' + JSON.stringify(said));
    const later = T.currentCard(at(1, ['Tilda', 'Wrenna']), party), laterSaid = later ? T.cardFor(later, at(1, ['Tilda', 'Wrenna'])) : null;
    if (!laterSaid || !/Corvin/.test(laterSaid.text)) fails.push('TO-9 with the first hero planned in, the card reads ' + JSON.stringify(laterSaid) + ', want Corvin');
    if (T.currentCard(at(1, ['Tilda', 'Wrenna', 'Corvin']), party)) fails.push('TO-9 every hero gathered, the card still asks');
    /* four seats taken, a friend's hero in one: nobody can be brought (blind friends 2026-12-22, "Press Bring all" with no such press) */
    if (T.currentCard(at(1, ['Tilda', 'Wrenna', 'Osric', 'Maud']), party)) fails.push('TO-9 a full party is still asked to bring Corvin');
    /* a hero in a friend's party has no press in Hunts, so no card calls it back (town review 2026-12-23 T148): the shell's roster marks it, the facts keep it */
    const away = { ...at(1, ['Tilda', 'Wrenna']), roster: roster(1).map((h) => (h.slot === 3 ? { ...h, withFriend: true } : h)) };
    if (T.currentCard(away, party)) fails.push('TO-9 Corvin in a friend\'s party is still asked for');
    /* ...nor does one who follows, in a party with an open seat (T160): Bring all is on the leader's page alone; the facts say who leads */
    if (T.currentCard({ ...at(1, ['Tilda', 'Wrenna']), follows: true }, party)) fails.push('TO-9 a hero whose party another leads is asked to bring Corvin');
    const uid = (id) => id.repeat(8) + '-0000-4000-8000-000000000000', PID = 'c'.repeat(8) + '-0000-4000-8000-000000000000';
    const env9 = (ids) => ({ party: { id: PID, self_seat: 0, leader_seat: 0, max: 4, members: ids.map((id, i) => ({ seat: i, name: 'S' + i, role: 'tank', hunting: false })) }, party_people: ids.map((id, i) => ({ seat: i, user: uid(id), slot: i, name: 'S' + i })) });
    const inParty = (ids) => { const e = env9(ids); return { slot: 3, read: (k) => e[k], record: { residue: {} } }; };
    const P9 = await imp('src/session/party-sections.js'), seats = (ids) => P9.partyMembershipOf(inParty(ids));
    if (!seats(['a', 'b'])) fails.push('TO-9 CONTROL: the party of the test is not read');
    if (!P9.seatedWithFriend(inParty(['a', 'b'])) || P9.seatedWithFriend(inParty(['a', 'a'])) || P9.seatedWithFriend({ slot: 3, read: () => null, record: { residue: {} } })) fails.push('TO-9 a friend\'s party, the account\'s own and none read ' + JSON.stringify([P9.seatedWithFriend(inParty(['a', 'b'])), P9.seatedWithFriend(inParty(['a', 'a']))]));
    const withB = [0, 3].map((slot) => (slot === 3 ? inParty(['a', 'b']) : { slot, read: () => null, record: { residue: {} } }));
    const shB = L.coachFactsOf(withB[0], { characters: () => withB, lastRoster: () => null });
    if (!(shB.roster || []).some((h) => h.slot === 3 && h.withFriend === true)) fails.push('TO-9 the shell\'s roster does not mark a hero in a friend\'s party: ' + JSON.stringify(shB.roster));
    /* ...and the shell's roster carries each open hero's planned seat (the `company` section's joins) */
    const company = (joins) => ({ wear_upgrades: true, if_one_falls: 'all_home', joins, heroes: 4 });
    const open = [0, 1].map((slot) => ({ slot, read: (k) => (k === 'company' ? company(slot === 0 ? { slot: 1, name: 'Tilda' } : null) : null), record: { residue: {} } }));
    const sh = L.coachFactsOf(open[1], { characters: () => open, lastRoster: () => null });
    const b = (sh.roster || []).find((h) => h.slot === 0);
    if (!b || b.joins !== 1) fails.push('TO-9 the shell\'s roster drops the planned seat: ' + JSON.stringify(sh.roster));
    /* ...and the coach's facts keep it (tutorial-sections.js reads the shell's facts through its own bounds) */
    const S = await imp('src/session/tutorial-sections.js');
    const f9 = S.tutorialFactsOf(hero(3, null), { roster: roster(1) });
    if (!((S.tutorialFactsOf(hero(3, null), { roster: away.roster }) || {}).roster || []).some((h) => h.slot === 3 && h.withFriend === true)) fails.push('TO-9 the coach\'s facts drop who is in a friend\'s party');
    const seat9 = (self) => { const e = Object.assign({}, env9(['a', 'b'])); e.party = Object.assign({}, e.party, { self_seat: self }); const h = hero(3, null); return S.tutorialFactsOf(Object.assign({}, h, { read: (k) => (k in e ? e[k] : h.read(k)) }), { roster: roster(1) }); };
    if ([seat9(0), seat9(1), f9].map((f) => f && f.follows).join() !== 'false,true,false') fails.push('TO-9 who leads reads ' + JSON.stringify([seat9(0), seat9(1), f9].map((f) => f && f.follows)));
    /* ...and the ground each hero hunts: "Rejoin the Party" waits on it (work-discovery-world WD-7: dropped here, the card never showed) */
    const away9 = { slot: 0, level: 6, name: 'Tilda', open: true, hunting: true, huntId: 'millrace_sewer' };
    if (((S.tutorialFactsOf(hero(3, null), { roster: [away9] }) || {}).roster || [{}])[0].huntId !== 'millrace_sewer') fails.push('TO-9 the coach\'s facts drop the ground a hero hunts');
    if (!f9 || !(f9.roster || []).some((h) => h.slot === 0 && h.joins === 1)) fails.push('TO-9 the coach\'s facts drop the planned seat: ' + JSON.stringify(f9 && f9.roster));
  }
  /* TO-PARTY (friends playthrough 2026-12-13 F6: the first shared hunt gave two friends opposite advice): "Back for Level 5 · Press the Mill Cellar"
     is passed by while a seat of the hero's party has outgrown the Cellar (its Enter is off for them all), and "Into the sewer, together" while
     the Hunts list recommends the party another ground; each still stands where the party can do what it says */
  {
    const row = (id) => T.HUNT_TUTORIAL.find((r) => r.id === id);
    const down = (partyTop) => T.currentCard({ charLevel: 4, levelXp: 50, huntId: null, self: 0, inParty: partyTop !== null, partyTop,
      tally: { held: 0, paid: 1, weight: false, tasks: {}, paidTasks: ['cellar_giant_rats'] } }, [row('back_down'), row('into_the_thicket')]);
    const ids = [down(null), down(4), down(5)].map((c) => (c ? c.id : null));
    if (ids[0] !== 'back_down' || ids[1] !== 'back_down' || ids[2] === 'back_down') fails.push('TO-PARTY Back to the Cellar alone, beside a Level 4, beside a Level 5 reads ' + JSON.stringify(ids));
    const below = (advised) => T.currentCard({ charLevel: 6, levelXp: 50, huntId: null, self: 0, inParty: true, partyTop: 6, advised }, [row('go_below')]);
    const sewer = [below(null), below('millrace_sewer'), below('wickstead')].map((c) => (c ? c.id : null));
    if (JSON.stringify(sewer) !== JSON.stringify(['go_below', 'go_below', null])) fails.push('TO-PARTY Into the sewer with no advice, the Sewer advised, Wickstead advised reads ' + JSON.stringify(sewer));
    /* ...AND HER TASK ON A LATER TRIP (Tyler 2026-12-26: "Talents, food and tasks are taught later, one per trip to town"): a four home from the Sewer is sent to take
       the Rat King; never before it has been there, mid-hunt, with a task held, or on a trip that taught something else */
    const four = (over, tally) => { const f = Object.assign({ charLevel: 6, levelXp: 3000, huntId: null, self: 0, inParty: true, partyTop: 6, advised: 'millrace_sewer', visited: new Set(['mill_cellar', 'millrace_sewer']), read: new Set(),
      roster: [0, 1, 2, 3].map((slot) => ({ slot, level: 6, name: 'H' + slot, open: true, hunting: false })),
      tally: Object.assign({ held: 0, paid: 0, weight: false, tasks: {}, paidTasks: [] }, tally || {}) }, over || {});
      const c = T.currentCard(f, [row('sewer_task'), row('go_below'), row('into_the_thicket')]); return c ? c.id : null; };
    const way = [four(), four({ visited: new Set(['mill_cellar']) }), four({ lesson: 'food' }) === 'sewer_task', four({ read: new Set(['sewer_task']) }) === 'sewer_task', four(null, { held: 1, tasks: { sewer_rat_king: { done: false } } }) === 'sewer_task', four({ huntId: 'meadowbrook_thicket' }) === 'sewer_task', four({ inParty: false }) === 'sewer_task'];
    if (JSON.stringify(way) !== JSON.stringify(['sewer_task', 'go_below', false, false, false, false, false])) fails.push('TO-PARTY her task, home from the Sewer, reads ' + JSON.stringify(way));
    /* ...AND NO GROUND IS NAMED MID-CLIMB (town review 2026-12-23: "Open Hunts, pick Meadowbrook Thicket" stood on screen in the Catacombs) */
    const thicket = (huntId) => (T.currentCard({ charLevel: 10, levelXp: 9000, huntId, self: 0, visited: new Set(['mill_cellar']) }, [row('into_the_thicket')]) || {}).id || null;
    const said = [null, 'mill_cellar', 'the_burning_tower', 'unmarked_flooded_wing'].map(thicket);
    if (JSON.stringify(said) !== JSON.stringify(['into_the_thicket', null, null, null])) fails.push('TO-PARTY the way to the Thicket in town, in the Cellar, in the Tower and in the Catacombs reads ' + JSON.stringify(said));
    /* the trips in their order: food, then her task, then a second ability */
    const order = ['cook_first', 'roast_wait', 'first_roast', 'sewer_task', 'crowd_ability'].map((id) => T.HUNT_TUTORIAL.indexOf(row(id)));
    if (order.some((x, i) => x < 0 || (i && x < order[i - 1]))) fails.push('TO-PARTY the trips to town teach out of order: ' + order.join());
    /* ...the facts carry the party's highest Level, the server's seats (a friend's included), and none out of a party */
    const S = await imp('src/session/tutorial-sections.js');
    const csP = hero(0, null);
    csP.record.data.party = { id: '00000000-0000-4000-8000-000000000011', self_seat: 1, leader_seat: 0, hunt: null, max: 4,
      members: [{ seat: 0, name: 'Bramwell', weapon: 'club', level: 5 }, { seat: 1, name: 'Annika', weapon: 'staff', level: 1 }] };
    const tops = [S.tutorialFactsOf(csP, {}).partyTop, S.tutorialFactsOf(hero(0, null), {}).partyTop];
    if (tops[0] !== 5 || tops[1] !== null) fails.push('TO-PARTY the facts read the party\'s top Level as ' + JSON.stringify(tops));
  }
  /* TO-15 (Tyler 2026-12-26: "The four heroes start together and fight the rats after one screen"): the Mill Cellar is a fight and says nothing, however long it
     runs. A second ability is asked for in town and the interrupt in the Sewer; each names the press on the bar the server shows and asks for one press at a time */
  {
    const food = { type: 'consume', id: 'cooked_shrimp', conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], enabled: true, usable: true, count: 150 };
    const drink = { type: 'consume', id: 'thin_turnip_juice', store: null, conditions: [{ metric: 'self_mana_pct', op: 'lt', value: 30 }], enabled: true, usable: true, count: null };
    const strike = { type: 'ability', id: 'crack_plate', conditions: [], enabled: true, usable: true, count: null };
    const read = new Set();
    const at = (sec, more) => ({ charLevel: 2, levelXp: 50, huntId: 'mill_cellar', sessionId: 's15', inParty: false, name: 'Wren', self: 0, role: 'melee_dps', discipline: 'club',
      skillXp: {}, slots: [strike, null, food, drink], read, huntMs: sec * 1000, tally: { held: 1, paid: 0, weight: true, tasks: { cellar_giant_rats: { kills: 3, target: 18, done: false } }, paidTasks: [] }, ...more });
    const lesson = (sec, more) => { const f = at(sec, more), c = T.currentCard(f); return c ? T.cardFor(c, f) : null; };
    /* silent at every Level and with the task's count full; What next too (tutorial-sections.js) */
    const full = { held: 1, paid: 0, weight: true, tasks: { cellar_giant_rats: { kills: 18, target: 18, done: true } }, paidTasks: [] };
    for (const [what, more] of [['a first minute', {}], ['a finished count', { tally: full }], ['Level 4', { charLevel: 4, levelXp: 2000 }], ['a party', { inParty: true, charLevel: 5 }], ['a found upgrade', { upgrades: [{ id: 'bronze_helm' }] }]])
      for (const sec of [5, 60, 900]) { const c = lesson(sec, { slots: [strike, null], ...more }); if (c) fails.push('TO-15 the Cellar says ' + c.id + ' (' + what + ', ' + sec + ' s)'); }
    if (!/f\.huntId === 'mill_cellar'\) return null;/.test(readFileSync(join(base, 'src/session/tutorial-sections.js'), 'utf8'))) fails.push('TO-15 What next speaks in the Mill Cellar');
    const wind = { metric: 'target_winding_up', op: 'eq', value: true };
    const own = (id, conditions = []) => ({ type: 'ability', id, conditions, enabled: true, usable: true, count: null });
    const { barSays } = await imp('src/shell/widgets/iron-coach.js');
    /* the free slot it rings stands in the group that will hold the ability: a healer's damage ability goes on the right, a fighter's on the left (played with a Staff, 2026-12-25) */
    const { barGroups } = await imp('src/shell/bar-groups.js');
    for (const [role, spell, side] of [['healer', 'green_sickness', 1], ['melee', 'flame_strike', 0]]) {
      const plus = barSays.ring({ id: 'crowd_ability', barSlot: 3, spell }).pop(), at = barGroups([], role).groups.findIndex((g) => g.lanes.some((l) => plus.includes('[data-lanes~="' + l + '"]')));
      if (at !== side) fails.push('TO-15 a ' + role + "'s " + spell + ' rings ' + plus);
    }
    const LATER = { read: new Set(), hid: new Set(T.HUNT_TUTORIAL.map((x) => x.id).filter((x) => !['crowd_ability', 'king_ahead'].includes(x))), charLevel: 7, levelXp: 9000, inParty: true, visited: new Set(['mill_cellar', 'millrace_sewer']), grouped: barSays };
    const LESSONS = [['crowd_ability', { huntId: null }, own('turning_cut'), /^Press the empty slot to add Sweeping Blow\.$/, 'turning_cut'],
      ['king_ahead', { huntId: 'millrace_sewer', unitKinds: new Set(['rat_king']) }, own('stagger', [wind]), /^The Rat King's Squeal .* Put Stagger on the Action Bar/, 'stagger']];
    for (const [id, where, answer, words, spell] of LESSONS) {
      const more = { ...LATER, ...where, tally: { held: 0, paid: 0, weight: true, tasks: {}, paidTasks: [] } }, c = lesson(200, { ...more, slots: [strike, food, null] });
      if (!c || c.id !== id || !words.test(c.text) || !(c.hooks || []).some((q) => q.includes('data-id="' + spell + '"'))) fails.push('TO-15 the lesson ' + id + ' says ' + JSON.stringify(c && [c.id, c.text, c.hooks]));
      else if (/slot \d/.test(c.text + c.textIn)) fails.push('TO-15 the lesson ' + id + ' counts slots: ' + c.text);
      const after = lesson(200, { ...more, slots: [strike, food, answer, null] });
      if (after && after.needs !== undefined || (id === 'crowd_ability' && after)) fails.push('TO-15 the lesson ' + id + ' still asks after its answer');
    }
    /* an interrupt that waits for nothing is no answer; picked while the card is up it takes the wind-up rule by itself, and nowhere else */
    const half = lesson(200, { ...LATER, huntId: 'millrace_sewer', unitKinds: new Set(['rat_king']), tally: { held: 0, paid: 0, weight: true, tasks: {}, paidTasks: [] }, slots: [strike, food, own('turning_cut'), own('stagger')] });
    if (!half || half.id !== 'king_ahead' || !/Target Is Winding Up/.test(half.textIn || '')) fails.push('TO-15 an interrupt that waits for nothing is taken as the answer: ' + JSON.stringify(half && [half.id, half.textIn]));
    /* and the words outside its window name the press for the ability that is there, never adding it again (the third party audit, 2026-12-27) */
    if (half && !/Press Stagger and set Use When to Target Is Winding Up\.$/.test(half.text)) fails.push('TO-15 with Stagger on the bar the lesson says ' + half.text);
    /* opened for its rule, the ring goes to the condition at once, not back to the ability already picked */
    const inEdit = (c, tests, edited = false) => L.ringPlan(c, { open: () => true, configuring: c.barSlot, edited, cond0: null, tests }).join();
    if (half && (!/data-cond="0"/.test(inEdit(half, ['enemies_in_aoe'])) || !/data-x="add"/.test(inEdit(half, [])) || !/save/.test(inEdit(half, ['target_winding_up'], true)))) fails.push('TO-15 an interrupt opened for its rule rings ' + inEdit(half, ['enemies_in_aoe']) + ' | ' + inEdit(half, []));
    const { lessonRule } = await imp('src/shell/bar-draft.js');
    if (JSON.stringify(lessonRule(true, { type: 'ability', id: 'there_and_back' })) !== JSON.stringify([wind]) || lessonRule(false, { type: 'ability', id: 'there_and_back' }) || lessonRule(true, { type: 'ability', id: 'wide_orbit' })) fails.push('TO-15 a pick for the Rat King does not take the wind-up rule, or one elsewhere does');
    /* beside its press: over a bar slot and clear of the loot list, level with a press inside a panel on the nearer side */
    const { besideSpot } = await imp('src/shell/iron-tip.js');
    const over = besideSpot({ left: 250, top: 705, width: 50, height: 50 }, null, 90, 1440, 810, 8, 236), press = besideSpot({ left: 370, top: 450, width: 130, height: 46 }, { left: 332, top: 270, width: 776, height: 256 }, 90, 1440, 810, 8);
    if (over.x !== 236 || over.side !== 'bottom' || over.y + 90 > 705 || over.x + over.tip < 250 || over.x + over.tip > 300) fails.push('TO-15 the food card stands at ' + JSON.stringify(over));
    if (press.side !== 'right' || press.x + 250 > 332 || press.y > 473 || press.y + 90 < 473) fails.push('TO-15 the card beside Add Supply stands at ' + JSON.stringify(press));
    /* the Hunts list is as tall as its window: the card stands at its side with Next on screen (it ran off the foot, played 2026-12-25) */
    const list = besideSpot({ left: 40, top: 20, width: 245, height: 610 }, null, 169, 1390, 720, 8);
    if (list.x < 285 || list.y < 8 || list.y + 169 > 720) fails.push('TO-15 the card beside the whole Hunts list stands at ' + JSON.stringify(list));
    /* A TIP DRAWN UP OVER A WINDOW'S TITLE BAND leaves the close button to the player (play review, 2026-12-28): every window whose sheet pulls it up is in the rule that keeps clear */
    {
      const { readdirSync } = await import('node:fs'), dir = join(ROOT, 'src/styles'), css = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
      const up = [...css.matchAll(/data-hs-win="([a-z-]+)"[^{}]*> \.hs-win-coach[^{}~]*\{[^}]*margin: calc\(-/g)].map((m) => m[1]), clear = (css.match(/:is\(([^)]*)\) > \.hs-win-coach > \.hs-pointer:not\(\.is-min\) \{ margin-inline-end/) || [])[1] || '';
      /* a window that lets presses through its whole tip needs no clear end (Configure Action, held by action-iron AC-15) */
      const through = (id) => new RegExp('data-hs-win="' + id + '"[^{}]*> \\.hs-win-coach[^{}~>]*\\{[^}]*margin: calc\\(-[^}]*pointer-events: none').test(css);
      const over = up.filter((id) => !clear.includes('"' + id + '"') && !through(id));
      if (up.length < 5 || over.length) fails.push('TO-15 a tip lies over the close button of ' + (over.join(', ') || 'no window found: ' + up.length));
    }
    /* ON A PHONE THE BAR HAS NO SUPPLIES (played on one, 2026-12-25): the meal's ring goes slot, Food & Drink tab, meal, Save, and an ability's tab comes first when another is up */
    const doorHooks = (id) => T.HUNT_TUTORIAL.find((x) => x.id === id).hooks.join(' > ');
    if (!/hb-slot\.is-next.*data-tab="food"\]\[aria-selected="false"\].*ca-row\[data-id="roast_rat"\].*data-x="save"/.test(doorHooks('first_roast'))) fails.push('TO-15 on a phone the meal rings ' + doorHooks('first_roast'));
    /* the meal saved in a slot (a phone has no Supplies): on an empty one it goes ahead of the weaker shrimp, on a filled one it stays where it was put */
    const { saveOpen, openSlot, draftOf } = await imp('src/shell/bar-draft.js'), eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 50 }], join: 'and' });
    const eaten = async (slots, open) => {
      let sent = null; const cs = { setHuntOptions: async (_, o) => { sent = o.slots; return { ok: true }; }, read: (k) => (k === 'hunt_settings' ? { preset: 1, slots: slots.map((w, i) => ({ slot: i + 1, ...(w || { empty: true }) })) } : undefined) };
      openSlot(cs, open); draftOf(cs).draft = eat('roast_rat'); saveOpen(cs, () => {}); await new Promise((r) => setTimeout(r, 0));
      return sent && sent.map((w) => (w ? w.action.id : null)).filter(Boolean).join();
    };
    const first = await eaten([eat('cooked_shrimp'), null], 1), put = await eaten([eat('cooked_shrimp'), eat('salted_shrimp')], 1);
    if (first !== 'roast_rat,cooked_shrimp') fails.push('TO-15 the Roast Rat saved in an empty slot is eaten in the order ' + first);
    if (put !== 'cooked_shrimp,roast_rat') fails.push('TO-15 the Roast Rat picked over a filled slot moves: ' + put);
    if (!['crowd_ability', 'king_ahead'].every((id) => /data-tab="spells"\]\[aria-selected="false"/.test(doorHooks(id)))) fails.push('TO-15 an ability door never rings the tab its ability is on');
    /* home at Level 5: the recruits card stands first in town, ahead of the junk and the bar (a hero who hunted alone before parties started as four), and explains itself: the press outside Heroes, the roles once inside it, and no
       standing instruction (iron play-test 2026-12-21: "Party Roles" printed on both lines, with "Choose a weapon for each recruit") */
    const town = { charLevel: 5, levelXp: 3000, discipline: 'club', huntId: null, inParty: false, self: 0, read: new Set(), hid: new Set(), slots: [strike, null, food, drink], visited: new Set(['mill_cellar']), sellable: 0, upgrades: [], kills: 40,
      recruits: { ready: true, count: 3 }, roster: [{ slot: 0, level: 5, name: 'Wren', open: true, hunting: false }], tally: { held: 0, paid: 1, weight: true, tasks: {}, paidTasks: ['cellar_giant_rats'] } };
    const seen = [];
    let said = null;
    for (let i = 0; i < 3; i++) { const c = T.currentCard(town); if (!c) break; seen.push(c.id); if (c.id === 'recruit_town') { const r = T.cardFor(c, town); said = r.text + ' / ' + r.textIn; } town.read.add(c.id); town.hid.add(c.id); }
    if (!/recruit 3 heroes/.test(said || '') || (said.match(/Party Roles/g) || []).length !== 1 || !/^Party Roles: /.test(said.split(' / ')[1] || '') || /Choose a weapon/.test(said)) fails.push('TO-15 the recruits card reads ' + JSON.stringify(said));
    const junk = T.currentCard(Object.assign({}, town, { read: new Set(), hid: new Set(), sellable: 4, kills: 18 }));
    if (!junk || junk.id !== 'recruit_town') fails.push('TO-15 home with a kill, junk and the recruits ready, the coach leads to ' + JSON.stringify(junk && junk.id) + ', want the recruits');
    /* the bar card names the weapon's own recovery and an empty slot, and is done the moment a heal is on the bar (it stood on asking for another slot, played 2026-12-19) */
    const bare5 = Object.assign({}, town, { read: new Set(), hid: new Set(['recruit_town']) }), add = T.cardFor(T.currentCard(bare5), bare5);
    if (!add || add.id !== 'add_skill' || !/Click slot 2 on the Action Bar and add Endure/.test(add.text) || !/HP under 60%/.test(add.textIn || '') || add.barSlot !== 1) fails.push('TO-15 the bar card reads ' + JSON.stringify(add && [add.id, add.text, add.textIn, add.barSlot]));
    const mended = T.currentCard(Object.assign({}, bare5, { hid: new Set(), slots: [strike, { type: 'ability', id: 'dig_in', conditions: [], enabled: true, usable: true, count: null }, food, drink] }));
    if (!mended || mended.id !== 'recruit_town') fails.push('TO-15 with Endure on the bar the card is ' + JSON.stringify(mended && mended.id) + ', want the recruits');
    /* ...AND THE SEWER'S HERO IS TAUGHT TOO (playtest loop 3, 2026-12-20: a four that went straight down never met the Thicket's lessons): its own recovery is offered
       in the hunt, and the order of the food slots once store food is eaten ahead of its own */
    const slot = (id, pct, count) => ({ type: 'consume', id, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: pct }], enabled: true, usable: true, count });
    const only = (id, over) => { const f = Object.assign({}, town, { huntId: 'millrace_sewer', inParty: true, charLevel: 6, recruits: null, huntMs: 600000, discipline: 'club', back: null, carried: { cooked_shrimp: 146 },
      visited: new Set(['mill_cellar', 'millrace_sewer']), slots: [strike, null, slot('cooked_shrimp', 45, 146), slot('salted_shrimp', 60, null)], supplies: [{ item: 'salted_shrimp', source: 'store', count: 9 }],
      roster: [{ slot: 0, level: 6, name: 'Wren', open: true, hunting: true }, { slot: 1, level: 6, name: 'Hale', open: true, hunting: true }],
      store: [{ id: 'salted_shrimp', price: 3 }, { id: 'chalked_earth_rune', partner: 'chalked_earth_rune', price: 1 }], read: new Set(), hid: new Set(T.HUNT_TUTORIAL.map((r) => r.id).filter((x) => x !== id)) }, over || {});
      const c = T.currentCard(f); return c ? T.cardFor(c, f) : null; };
    const trout = [strike, null, slot('cooked_trout', 45, 146), slot('salted_shrimp', 60, null)];
    const mendIn = only('add_skill'), orderIn = only('food_order', { charLevel: 45, slots: trout, carried: { cooked_trout: 146 } }), spellIn = only('first_spell');
    if (!mendIn || !/add Endure/.test(mendIn.text)) fails.push('TO-15 a hammer in the Sewer with no recovery on its bar is never offered Endure');
    /* (the Cellar's own cards number no slot on the new bar since 2026-12-25, so the free slot is asked of this one) */
    const mendNew = only('add_skill', { grouped: (await imp('src/shell/widgets/iron-coach.js')).barSays });
    if (!mendNew || /slot \d/i.test(mendNew.text)) fails.push('TO-15 on the new bar the recovery card counts slots: ' + JSON.stringify(mendNew && mendNew.text));
    if (only('add_skill', { discipline: 'destruction' })) fails.push('TO-15 a wand, which has no recovery, is asked to add one');
    /* every weapon type's card is said or passed by, never thrown (2026-12-29: a Chain Scythe or Spirit Blades froze the page in The Sewer) */
    for (const discipline of (await imp('src/data/abilities.js')).DISCIPLINE_IDS) for (const id of ['add_skill', 'crowd_ability', 'few_abilities', 'king_ahead']) {
      try { const c = only(id, { discipline }); if (c && /undefined|NaN|\{/.test(c.text + (c.textIn || ''))) fails.push('TO-15 ' + discipline + ' ' + id + ' reads "' + c.text + ' / ' + c.textIn + '"'); }
      catch (e) { fails.push('TO-15 the ' + id + ' card throws for ' + discipline + ': ' + e.message); }
    }
    /* one ability on the bar past the first week is said once (week audit 135); two, or a hero still in it, is not */
    const fewAt = (over) => only('few_abilities', Object.assign({ huntId: null, charLevel: 40, slots: [strike, null, trout[2]] }, over)), few = fewAt({});
    if (!few || few.barSlot !== 1 || !few.spell || !/add /.test(few.text)) fails.push('TO-15 a Level 40 hero with one ability is not told of a second: ' + JSON.stringify(few));
    if (fewAt({ charLevel: 20 }) || fewAt({ slots: [strike, { ...strike, id: 'dig_in' }] }) || fewAt({ read: new Set(['few_abilities']) })) fails.push('TO-15 the second ability is asked for in the first week, with two on the bar, or after Got it');
    if (only('add_skill', { charLevel: 12 })) fails.push('TO-15 a Level 12 hero is still asked for a first heal');
    if (!orderIn || orderIn.barSlot !== 3) fails.push('TO-15 store food eaten ahead of free food in the Sewer is never said: ' + JSON.stringify(orderIn));
    if (only('food_order', { supplies: [], slots: trout }) || only('food_order', { slots: [strike, null, slot('cooked_trout', 45, 146), slot('salted_shrimp', 45, null)] })) fails.push('TO-15 the food order card shows with nothing wrong');
    /* the store's version of that very food eats the hero's own first (the owner, 2026-12-23): no order to fix, and its drink's card names the hero's own */
    if (only('food_order', { charLevel: 45 })) fails.push('TO-15 the food order card shows over Salted Shrimp, whose slot eats the Cooked Shrimp first');
    const juice = (over) => only('first_drink', Object.assign({ slots: [strike, { ...slot('thin_turnip_juice', 0, null), conditions: [{ metric: 'self_mana_pct', op: 'lt', value: 30 }] }], store: [{ id: 'thin_turnip_juice', price: 3 }] }, over));
    const brewed = juice({ supplies: [{ item: 'turnip_juice', source: 'own', count: 4 }] }), bought = juice({ supplies: [{ item: 'thin_turnip_juice', source: 'store', count: 4 }] });
    if (!brewed || !/Turnip Juice/.test(brewed.text) || brewed.barSlot !== 1 || !bought || bought.text === brewed.text) fails.push('TO-15 the drink card over a Thin Turnip Juice slot reads ' + JSON.stringify([brewed && brewed.text, bought && bought.text]));
    if (!spellIn || !/Stagger/.test(spellIn.text)) fails.push('TO-15 a club in the Sewer is never offered its rune spell: ' + JSON.stringify(spellIn));
    /* HER BOARD IS NO GOAL ONCE TODAY'S PAYS ARE SPENT */
    const tallyGoal = (capped) => { const g = T.nextGoal(Object.assign({}, town, { charLevel: 10, roster: [], recruits: null, tally: { held: 0, paid: 3, weight: true, capped, tasks: {}, paidTasks: [] } })); return g ? [g.text].concat(g.also || []).join(' / ') : ''; };
    if (!/Tamsin/.test(tallyGoal(false)) || /Tamsin/.test(tallyGoal(true))) fails.push('TO-15 What next with her pays left reads ' + JSON.stringify(tallyGoal(false)) + ', with none left ' + JSON.stringify(tallyGoal(true)));
    /* HER BOARD IS NO GOAL MID-HUNT, WHEN NO TASK CAN BE TAKEN (the reader hands the goal the hunt) */
    if (!/nextGoal\(\{ \.\.\.f, defenseXp/.test(readFileSync(join(base, 'src/session/tutorial-sections.js'), 'utf8'))) fails.push('TO-15 What next is never told the hero is hunting');
    /* THE GREAT HEARTH, ONCE, WITH THE FUEL IN THE BAG AND THE FIRE OUT (playtest loop 5: luck at 0 for 12 hours over 337 Bones) */
    const hearth = (over) => { const c = T.currentCard(Object.assign({}, town, { charLevel: 8, visited: new Set(['mill_cellar', 'millrace_sewer']), hearth: { height: 0, held: 60 } }, over), [T.HUNT_TUTORIAL.find((r) => r.id === 'great_hearth')]); return !!c; };
    const fires = [hearth(), hearth({ hearth: { height: 9000, held: 60 } }), hearth({ hearth: { height: 0, held: 3 } }), hearth({ hearth: null }), hearth({ huntId: 'millrace_sewer' }), hearth({ read: new Set(['great_hearth']) })];
    if (fires.join() !== 'true,false,false,false,false,false') fails.push('TO-15 the Great Hearth\'s card shows as ' + fires.join());
    const later = T.currentCard(Object.assign({}, town, { read: new Set(), hid: new Set(), recruits: null, visited: new Set(['mill_cellar', 'meadowbrook_thicket']) }));
    if (later && later.id === 'add_skill') fails.push('TO-15 home from the Thicket the coach still asks for a first skill on the bar');
    if (seen[0] !== 'recruit_town' || seen[1] !== 'add_skill') fails.push('TO-15 home from the Cellar at Level 5 the coach walks ' + JSON.stringify(seen) + ', want the recruits then the bar');
  }
  /* TO-10 (Tyler 2026-12-06: the first Sewer hunt was stand-and-watch; lane/teach-first-hunt): a party's first Sewer hunt plays its lessons in
     order on the hunt's own clock, each Got it once, naming the party's real heroes, and the one press the next card rings (a healer's tab);
     a lone hero in the Sewer, and a hero who picked its own Target, are not taught what is not true for them */
  {
    const seats = [{ name: 'Wren', role: 'melee_dps' }, { name: 'Cade', role: 'tank' }, { name: 'Tess', role: 'healer' }, { name: 'Wyn', role: 'ranger' }];
    const roster = seats.map((s, slot) => ({ slot, name: s.name, level: 5, open: true, hunting: true }));
    const read = new Set();
    const at = (sec, more) => ({ charLevel: 5, levelXp: 50, huntId: 'millrace_sewer', sessionId: 's10', inParty: true, name: 'Wren', self: 0, role: 'melee_dps',
      targetMode: 'follow', partySeats: seats, roster, read, huntMs: sec * 1000, visited: new Set(['mill_cellar']), ...more });
    const lessonAt = (sec, more) => { const c = T.currentCard(at(sec, more)); return c && c.id.startsWith('sewer_') ? T.cardFor(c, at(sec, more)) : null; };
    const walked = [];
    for (const sec of [0, 10, 16, 31, 61, 121, 181, 241, 300, 601, 721, 900]) {
      /* the moments: the Target pressed at 31 s, the Distance at 61 s, the first fall back at 241 s */
      const c = lessonAt(sec, { ...(sec >= 31 ? { targetMode: 'nearest' } : {}), ...(sec >= 61 ? { distance: 2 } : {}), ...(sec >= 241 ? { falls: 1 } : {}) });
      if (c) { walked.push(sec + ':' + c.id); read.add(c.id); if (c.id === 'sewer_party' && c.text !== 'Melee DPS (Wren), Tank (Cade), Healer (Tess) and Ranged DPS (Wyn).') fails.push('TO-10 Your party reads ' + JSON.stringify(c.text));
        if (c.id === 'sewer_target' && !/^Target sets which monster/.test(c.text)) fails.push('TO-10 Follow the tank reads ' + JSON.stringify(c.text));
        if (c.id === 'sewer_bars' && (!/^Press Tess's tab/.test(c.text) || !c.hooks.includes('.char-tab[data-slot="2"]'))) fails.push('TO-10 Every hero has a bar reads ' + JSON.stringify(c) + ', want the healer\'s tab rung');
        if (c.id === 'sewer_challenge' && (!/^Challenge forces nearby enemies to attack Cade /.test(c.text) || !c.hooks.includes('.char-tab[data-slot="1"]') || c.who !== 'Cade')) fails.push('TO-10 the tank\'s job reads ' + JSON.stringify(c) + ', want its Challenge and its tab rung'); }
    }
    /* one beat a step of the hunt's clock: nothing at 10 s or 5 min, the analyzer once its per-hour rows show (10 min) */
    const want = ['0:sewer_party', '16:sewer_away', '31:sewer_challenge', '61:sewer_target', '121:sewer_distance', '181:sewer_bar', '241:sewer_gear', '300:sewer_bars', '601:sewer_aggro', '721:sewer_analyzer'];
    if (walked.join() !== want.join()) fails.push('TO-10 the first Sewer hunt teaches ' + JSON.stringify(walked) + ', want ' + JSON.stringify(want));
    /* QA mid 12-11: "Kobolds shoot the farthest hero" stood over the party's first fall back in Wickstead, where no kobold lives: the card speaks in the Sewer only */
    read.clear();
    for (const id of ['sewer_party', 'sewer_target', 'sewer_distance', 'sewer_bar', 'sewer_bars']) read.add(id);
    const wick = T.currentCard(at(241, { huntId: 'wickstead', sessionId: 's10w', targetMode: 'nearest', distance: 2, falls: 1 }));
    if (wick && wick.id === 'sewer_aggro') fails.push('TO-10 a party falling back in Wickstead is told about the Sewer\'s kobolds');
    read.clear();
    const solo = lessonAt(900, { inParty: false, partySeats: [] });
    if (solo) fails.push('TO-10 a lone hero in the Sewer is taught ' + solo.id);
    /* nobody pressed Target: no Target card however long the hunt runs; pressed to Nearest, it never says the hero follows the tank */
    read.add('sewer_party'); read.add('sewer_away');
    /* WHAT THE OWNER ASKED FOR ON 2026-12-23: Challenge on the tank's own screen rings its slot, and none is taught with no tank; Distance is taught with no press on it; Equipment as soon as the bag holds a better piece */
    const bar = [{ type: 'ability', id: 'power_strike' }, { type: 'ability', id: 'challenge' }], tank = lessonAt(45, { name: 'Cade', self: 1, role: 'tank', slots: bar });
    if (!tank || tank.id !== 'sewer_challenge' || tank.barSlot !== 1 || tank.anchor !== 'action_bar' || tank.who) fails.push('TO-10 on the tank\'s own screen Challenge reads ' + JSON.stringify(tank));
    const noTank = T.cardFor(T.HUNT_TUTORIAL.find((c) => c.id === 'sewer_challenge'), at(45, { partySeats: seats.filter((s) => s.role !== 'tank') }));
    if (noTank) fails.push('TO-10 a party with no tank is told ' + JSON.stringify(noTank.text));
    read.add('sewer_challenge');
    if ((lessonAt(80, { distance: 1 }) || {}).id !== 'sewer_distance') fails.push('TO-10 a minute in, Distance is not explained unless its setting was changed');
    read.add('sewer_distance');
    const gear = lessonAt(110, { upgrades: ['leather_pants'] });
    if (!gear || gear.id !== 'sewer_gear' || !/Equip Upgrades/.test(gear.textIn) || lessonAt(110, { upgrades: [] })) fails.push('TO-10 the first better piece in the bag teaches ' + JSON.stringify(gear) + ', with none ' + JSON.stringify(lessonAt(110, { upgrades: [] })));
    if (/Equip Upgrades/.test((lessonAt(250, { upgrades: [] }) || {}).textIn || '')) fails.push('TO-10 with no better piece the bag\'s lesson names a press that is off');
    read.add('sewer_gear'); read.add('sewer_bar'); read.add('sewer_bars');
    const idle = T.currentCard(at(500, { distance: 1 }));
    if (idle && idle.id === 'sewer_target') fails.push('TO-10 the Target card shows with no press on Target');
    const own = T.cardFor(T.currentCard(at(45, { targetMode: 'nearest' })), at(45, { targetMode: 'nearest' }));
    if (!own || own.id !== 'sewer_target' || /Cade/.test(own.text)) fails.push('TO-10 a hero on its own Target reads ' + JSON.stringify(own && own.text));
    /* ...and the coach's facts carry the server's seats, each with the role its weapon plays (party-sections.js) */
    const S = await imp('src/session/tutorial-sections.js');
    const cs10 = hero(0, null), env10 = cs10.record.data;
    env10.party = { id: '00000000-0000-4000-8000-000000000010', self_seat: 0, leader_seat: 0, hunt: 'millrace_sewer', max: 4,
      members: [{ seat: 0, name: 'Wren', weapon: 'club' }, { seat: 1, name: 'Cade', weapon: 'shield' }, { seat: 2, name: 'Tess', weapon: 'staff' }] };
    const f10 = S.tutorialFactsOf(cs10, {});
    if (!f10 || JSON.stringify(f10.partySeats) !== JSON.stringify([{ name: 'Wren', role: 'melee_dps' }, { name: 'Cade', role: 'tank' }, { name: 'Tess', role: 'healer' }]))
      fails.push('TO-10 the coach\'s facts carry the party as ' + JSON.stringify(f10 && f10.partySeats));
  }
  /* TO-19 A PACED TIP LEFT ALONE GIVES WAY (played 2026-12-23: "Party Roles" folded unread at 20 s, and Challenge, Distance and Equipment never showed). The
     coach as the shell runs it, under the hunt bar, with nothing pressed: each lesson at its own moment, and once all have had their time the first stays as a tab */
  {
    const cs = hero(0, new AccountCoach(null)), env = cs.record.data, e0 = JSON.parse(JSON.stringify(env0)), lv = levelBlock(charXpForLevel(6));
    Object.assign(env, { level: lv, hunt: Object.assign({}, e0.hunt, { session_id: 'to19', hunt_id: 'millrace_sewer', ended: false }), hunt_analyzer: Object.assign({}, e0.hunt_analyzer, { hunt_ms: 0 }),
      party: { id: '00000000-0000-4000-8000-000000000019', self_seat: 0, leader_seat: 0, hunt: 'millrace_sewer', max: 4,
        members: [{ seat: 0, name: 'Wren', weapon: 'club' }, { seat: 1, name: 'Cade', weapon: 'shield' }, { seat: 2, name: 'Tess', weapon: 'staff' }, { seat: 3, name: 'Wyn', weapon: 'bow' }] } });
    env.state = Object.assign({}, env.state, { active_kind: 'hunt', active_id: 'millrace_sewer', level_xp: charXpForLevel(6) });
    const seen = [];
    for (let sec = 0; sec <= 300; sec += 2) {
      env.hunt_analyzer = Object.assign({}, env.hunt_analyzer, { hunt_ms: sec * 1000 });
      const html = L.pointerFor({ ...ctx(cs, 1000 + sec * 1000), account: { characters: () => [cs], lastRoster: () => null, statedLimit: () => 4 } }, true), id = (/data-tutorial="([a-z0-9_]+)"/.exec(html) || [])[1] + (/is-min/.test(html) ? ':tab' : '');
      if (seen.at(-1) !== id) seen.push(id);
    }
    const open = seen.filter((x) => !x.endsWith(':tab'));
    for (const id of ['sewer_party', 'sewer_challenge', 'sewer_distance', 'sewer_gear']) if (open.filter((x) => x === id).length !== 1) fails.push('TO-19 with nothing pressed the first Sewer hunt shows ' + JSON.stringify(seen) + ', want ' + id + ' open once');
    /* a boss's fight folds the lesson that is up; once he is down it has its open time again */
    const cs2 = hero(0, new AccountCoach(null)), e2 = Object.assign(cs2.record.data, JSON.parse(JSON.stringify(env)));
    e2.hunt_analyzer.hunt_ms = 2000;
    const up = (t, boss) => {
      e2.hunt = Object.assign({}, e2.hunt, { pose: { at_ms: 1, units: boss ? [{ u: 9, side: 'monster', kind: 'rat_king', hp: 300, hp_max: 1228, x: 1, y: 1 }] : [] } });
      const html = L.pointerFor({ ...ctx(cs2, t), account: { characters: () => [cs2], lastRoster: () => null, statedLimit: () => 4 } }, true);
      return /is-min/.test(html) ? false : (/data-tutorial="([a-z0-9_]+)"/.exec(html) || [])[1];
    };
    const fight = [up(1000, false), up(9000, true), up(60000, true), up(62000, false), up(80000, false), up(83000, false)];
    const cut = fight[0];
    if (!cut || fight.slice(0, 5).join() !== [cut, false, false, cut, cut].join() || fight[5] === cut) fails.push('TO-19 a boss met 8 s into a tip leaves it ' + JSON.stringify(fight) + ' (the open card), want the same one open again for its time once he is down');
    if (!seen.at(-1).endsWith(':tab')) fails.push('TO-19 after every lesson the coach still stands open: ' + JSON.stringify(seen));
  }
  /* TO-21 A PLAYER WHO READS NOTHING STILL GETS TO HUNT (a new player's first minutes, 2026-12-26: Got It on Next: The Sewer left the party in town with nothing lit) */
  {
    const is = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('TO-21 ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
    const cs = hero(0, null), go = T.HUNT_TUTORIAL.find((r) => r.id === 'go_below'), seen = (hid) => (T.currentCard({ charLevel: 6, levelXp: 3000, huntId: null, self: 0, inParty: true, partyTop: 6, advised: 'millrace_sewer', visited: new Set(['mill_cellar']), read: new Set(), hid }, [go]) || {}).id || null;
    is('the Sewer tip after a Got It', [seen(new Set()), seen(new Set(['go_below']))], ['go_below', 'go_below']);
    const foot = (inWin) => { const h = L.coachHtml(cs, { ...go }, inWin, false); return [/data-hs-act="coach-start">Start Hunt</.test(h), /data-hs-act="coach-got"/.test(h)]; };
    is('its presses in town (Start Hunt, Got It), then in the Hunts window', [foot(false), foot(true)], [[true, false], [false, false]]);
    /* the glow: `at` seconds of the same scene, asked at each */
    const I = await imp('src/shell/idle-ring.js'), Q = await imp('src/shell/launcher.js'), rows = [{ id: 'hunts', label: 'Hunts', key: 'm' }, { id: 'wiki', label: 'Book', key: 'k' }];
    const lit = (o, ats) => {
      const h = hero(0, null), mate = hero(1, null), d = h.record.data; let now = 0;
      d.stamina = { ms: o.stamina ?? 36e5, at: null, max_ms: 864e5, hunting: false }; delete d.hunt; delete mate.record.data.hunt;
      if (o.level) d.level = { ...d.level, level: o.level };
      if (o.job) d.trade_jobs = o.job;
      if (o.mateHunts) mate.record.data.hunt = o.mateHunts;
      const c = { character: h, account: null, now: () => now, peers: () => [h, mate], glyphs: {}, wm: { openIds: () => o.open || [], rows: () => rows, isOpen: () => false } };
      let drawn = false;   // the icon row is drawn again only when noteIdle says so, so what it holds is what the player sees
      return ats.map((s) => { now = s * 1000; if (I.noteIdle(c, o.card || null, (o.rings ? o.rings.includes(s) : o.ring) || null)) drawn = I.idleLit(h); return drawn; });
    };
    is('Hunts with nothing up', lit({}, [0, 2, 4]), [false, false, true]);
    is('Hunts under a tip that lights nothing', lit({ card: { id: 'goal' } }, [0, 4, 21]), [false, false, true]);
    is('Hunts while a tip rings a control', lit({ card: { id: 'add_skill' }, ring: {} }, [0, 30]), [false, false]);
    is('Hunts as a control is ringed, then none', lit({ rings: [5] }, [0, 4, 5, 6, 10]), [false, true, false, false, true]);
    is('Hunts under an open window', lit({ open: ['wiki'] }, [0, 30]), [false, false]);
    is('Hunts with no stamina left', lit({ stamina: 6e4 }, [0, 30]), [false, false]);
    /* Start Hunt with the meal still cooking (played 2026-12-26: "Skipperk is busy in town.", and no way on): Hunts opens, where Stop Job is; any other refusal is said on the tip */
    const G = await imp('src/shell/coach-start.js'), job = { job: { id: 'j1', trade: 'cooking', recipe: 'roast_rat', count: 1, started_at: '2026-12-26T00:00:00Z', ends_at: '2099-01-01T00:00:00Z' } };
    const press = async (held) => { const h = hero(0, null), opened = [], line = { textContent: '' }; delete h.record.data.hunt; if (held) h.record.data.trade_jobs = job; h.enterHunt = async () => ({ ok: false, error: 'busy' });
      await G.startTutorial({ character: h, account: null, peers: () => [h], wm: { open: (id) => opened.push(id) } }, { start: 'millrace_sewer' }, { querySelector: (q) => (q === '.hs-coach-text' ? line : null) });
      return [opened.join(), line.textContent !== '']; };
    is('Start Hunt refused with a job running, then with none', [await press(true), await press(false)], [['hunts', false], ['', true]]);
    is('Hunts with the hero at a job', lit({ job }, [0, 30]), [false, false]);
    is('Hunts at Level 25', lit({ level: 25 }, [0, 30]), [false, false]);
    is('Hunts with another hero out', lit({ mateHunts: { session_id: 'h1', hunt_id: 'millrace_sewer', ended: false } }, [0, 30]), [false, false]);
  }
  /* TO-20 THE FIRST STEPS IN THE NEW UI (owner 2026-12-23: close the Hunt Report, Talents with Auto-Allocate Points, close, Tasks, the Rat King for the whole party): the
     same tutorial cards, each saying the next press for the window that is open, with a control to ring; a wrong window or an older hero is never told to close anything */
  {
    const I = await imp('src/shell/iron-steps.js'), cs = hero(0, null), env = cs.record.data;
    env.hunt_bests = { min_ms: 600000, grounds: { mill_cellar: { solo: { xp_h: 1, balance_h: 1 } } } };
    const cx = (...open) => ({ character: cs, wm: { openIds: () => [...open, 'chat'], rows: () => [{ id: 'chat', besideCoach: true }, { id: 'talents' }] } });
    const card = (id) => { const c = T.HUNT_TUTORIAL.find((x) => x.id === id); return { id, title: c.title, text: c.text, anchor: c.anchor, done: c.done, start: c.start }; };
    const is = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('TO-20 ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
    const say = (id, ...open) => { const c = I.stepCard(cx(...open), card(id)); return [c.title, c.text, c.shuts || null, (c.rings || []).length > 0]; };
    is('the open Hunt Report', [I.stepCard(cx('hunt-summary'), card('talent_point')).rings, I.reportStep(cx('hunt-summary'), card('talent_point'), true)],
      [['[data-hs-win="hunt-summary"] .rp-home:not([hidden])', '[data-hs-win="hunt-summary"] .rp-close'], { title: 'Next: Talents', text: 'Close this report to spend Talent Points.' }]);
    { const press = (panel) => { const c = I.stepCard({ ...cx('hunt-summary'), doc: { querySelector: (q) => (panel && q.includes('.rn-party:not([hidden])') ? {} : null) } }, card('recruit_town')); return [c.text.split('Press ')[1], c.rings.length, c.rings[0].includes('.rn-party') ? 'panel' : /data-hs-act="next-ground"/.test(c.rings[0]) ? 'foot' : c.rings[0]]; };
      is('the recruits on the report, and with a Rare over their panel', [press(true), press(false)], [['Recruit Heroes.', 1, 'panel'], ['Recruit Party.', 1, 'foot']]); }
    /* the Gnawler's finds: a press is named only while it is there to press (Tyler 2026-12-26: "Press ." after Equip All); one find left with no press of its own is picked on the shelf */
    { const page = (o) => ({ querySelector: (q) => (q.includes('[data-first]') ? o.first && {} : q.includes(':is([data-hs-act="rare-don"]') ? o.busy && {} : q.includes('rare-don-all') ? o.all && {} : q.includes('rare-don') ? typeof o.one === 'string' && { textContent: o.one } : {}) || null });
      const said = (o) => { const c = I.prizeStep(page(o)); return [c.text.split('. ').pop(), c.rings.length]; };
      is('the finds, step by step', [{ first: 1 }, { first: 1, one: 'Equip on Ivo' }, { one: 'Equip', all: 1 }, { busy: 1 }, {}, { one: '' }, { one: 'Equip on Una' }].map(said),
        [['Select a piece to see who it helps and by how much.', 1], ['Press **Equip on Ivo**.', 1], ['Press **Equip All**.', 1], ['Press **Equip All**.', 0], ['Select a piece to see who it helps and by how much.', 1], ['Select a piece to see who it helps and by how much.', 1], ['Press **Equip on Una**.', 1]]); }
    is('the report with no step held yet', I.reportStep(cx('hunt-summary'), null, true), { title: 'Next: Havora', text: 'Cooking, Talents and your first task wait in town. Close this report to begin.' });
    is('the report with the tips off', I.reportStep(cx('hunt-summary'), card('talent_point'), false), null);
    env.recruits = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
    is('a report that still offers recruits', I.reportStep(cx('hunt-summary'), card('talent_point'), true), null);
    delete env.recruits;
    /* ON A PHONE one sheet stands at a time and hides the world's tips: each first step a new party has left stands beside the sheet the last one left open */
    const PL = await imp('src/shell/phone-steps.js'), hadParty = env.party, sheet = (id) => ({ character: cs, wm: { isOpen: (w) => w === id } });
    env.party = { id: '00000000-0000-4000-8000-000000000001', self_seat: 1, members: [1, 2].map((seat) => ({ seat, name: 'Hero' + seat, level: 5, slot: seat - 1 })) };
    is('a phone\'s next step over the sheet left open', [['cook_first', 'talents'], ['sewer_task', 'skills-trade'], ['roast_wait', 'tally'], ['first_roast', 'tally'], ['go_below', 'tally']].map(([id, open]) => PL.phoneCard(sheet(open), card(id)).win),
      ['talents', 'skills-trade', 'tally', 'tally', 'tally']);
    /* a later trip's lesson, The Sewer hunted already (./coach-trips.js) */
    { const bests = env.hunt_bests; env.hunt_bests = { min_ms: 600000, grounds: { millrace_sewer: { solo: { xp_h: 1, balance_h: 1 } } } };
      is('a later trip\'s lesson beside the sheet left open', [['cook_first', 'talents'], ['sewer_task', 'skills-trade'], ['roast_wait', 'tally'], ['first_roast', 'tally'], ['go_below', 'tally']].map(([id, open]) => PL.phoneCard(sheet(open), card(id)).win), ['talents', 'skills-trade', 'tally', 'tally', card('go_below').win]);
      env.hunt_bests = bests; }
    is('a phone\'s bar lessons inside the sheet they are done in', ['crowd_ability', 'king_ahead', 'first_roast'].map((id) => PL.phoneCard(sheet('configure-action'), card(id)).win), ['configure-action', 'configure-action', 'configure-action']);
    /* played on a phone, 2026-12-26: with the food's slot open the spiders' step said "pick Stand Fast, then press Save", which took the food off the bar */
    { const BD = await imp('src/shell/bar-draft.js'), d = BD.draftOf(cs), was = d.open, on = (open, id) => { d.open = open; const c = { ...card(id), barSlot: 2 }, x = sheet('configure-action');
        return [PL.phoneCard(x, c), I.stepCard({ ...cx('configure-action'), ...x, wm: { ...cx('configure-action').wm, ...x.wm } }, c)].map((k) => [k.text === 'Close this window to continue.', /\[data-hs-close\]/.test((k.rings || []).join())].join()).join(); };
      is('an ability\'s step with another slot open, then with its own', [on(1, 'crowd_ability'), on(1, 'king_ahead'), on(2, 'crowd_ability')], ['true,true,true,true', 'true,true,true,true', 'false,false,false,false']); d.open = was; }
    /* played on a phone, 2026-12-25: the report's tip marked a second Recruit Party under the fold */
    {
      const CP = await imp('src/shell/coach-pages.js'), over = { ...sheet('skills-trade'), wm: { isOpen: (w) => w === 'skills-trade', openIds: () => ['skills-trade'], rows: () => [] } };
      const pg = CP.pagedCard(over, PL.phoneCard(over, card('sewer_task'))); is('the Tasks page beside a sheet left open', [pg.page, pg.win], ['tasks', 'skills-trade']);
      is('the report\'s own Recruit Party', /\[data-hs-act="next-ground"\]/.test(PL.phoneCard(sheet('hunt-summary'), card('recruit_town')).rings[0]), true); }
    is('the same with no sheet open', PL.phoneCard(sheet(''), card('first_roast')).win || null, null);
    /* played on a phone, 2026-12-26: its press reads Start, and it has no Work Time bar to point at */
    is('a phone\'s own words for the meal', [PL.phoneCard(sheet('skills-trade'), card('cook_first')).textIn, PL.phoneCard(sheet('tally'), card('roast_wait')).text], ['Pick Cook Rat Meat, then press Start.', 'The meal is ready in under a minute.']);
    env.party = hadParty;
    if (!/if \(!firstHourOf\(cs\) && !firstTownOf\(cs\) && [^\n]*\) markCoachQuiet\(cs, ctx\.account\);/.test(readFileSync(join(base, 'src/shell/launcher-coach.js'), 'utf8'))) fails.push('TO-13 past the first days a Got it no longer keeps the next card quiet');
    is('Talents', say('talent_point').slice(0, 2), ['Talents', 'Open Talents to spend the first points.']);
    /* ONE TIP, BESIDE FOLLOW ROAD (Tyler 2026-12-25: "the placement of the explanations suck"): how points are earned is no card of its own any more */
    const auto = I.stepCard(cx('talents'), card('talent_point'));
    is('the Talents window', [auto.text, auto.near, auto.got || null, (auto.rings || []).some((q) => /\[data-hs-act="tl-auto-on"\]/.test(q)), (auto.rings || []).some((q) => /\.itl-auto\[data-on="false"\]/.test(q))],
      ['Under Auto-Allocate Points, pick a Talent Tree and press Follow Talent Tree. New points are then spent automatically.', true, null, true, true]);
    is('a tip that closes a window stands beside its close button', [I.stepCard(cx('talents'), card('sewer_task')), I.stepCard(cx('skills-trade'), card('sewer_task'))].map((c) => [c.near, /\[data-hs-close\]/.test((c.rings || []).join())]), [[true, true], [true, true]]);
    is('Talents left open', say('sewer_task', 'talents'), ['Next: Tasks', 'Close Talents to continue.', 'talents', true]);
    is('Tasks', say('sewer_task'), ['Task: The Rat King', 'Open Tasks, then press Task Board.', null, true]);
    is('the board', I.stepCard(cx('tally'), card('sewer_task')), { ...card('sewer_task'), near: true, whole: true });
    is('the board left open', say('go_below', 'tally'), ['Next: The Sewer', 'Close Tamsin\'s Tally to continue.', 'tally', true]);
    is('a wrong window', [say('sewer_task', 'inventory')[2], say('go_below', 'inventory')[2]], [null, null]);
    const dist = I.stepCard(cx(), card('sewer_distance')), tank = I.stepCard(cx(), { ...card('sewer_challenge'), who: 'Cade' });
    is('Distance', [/Press Combat Rules to change Distance\.$/.test(dist.text), dist.rings.at(-1)], [true, '.hi-key[data-x="hb.controls"]']);
    if (I.stepCard(cx('configure-action'), { ...card('sewer_challenge'), who: 'Cade' })) fails.push('a Sewer tip about another ability stands over the action being set');
    is('the other fight settings', ['sewer_target', 'sewer_aggro', 'fight_settings'].map((x) => I.stepCard(cx(), card(x)).text.split(' Press Combat Rules to change ')[1]), ['Target.', 'Distance.', 'Fighting Style.']);
    is('Challenge', [/^Challenge forces nearby enemies to attack Cade .* Press Cade in the Party list/.test(tank.text), /title="Cade"/.test(tank.rings[0])], [true, true]);
    env.hunt_bests.grounds.millrace_sewer = { solo: { xp_h: 1, balance_h: 1 } };
    is('a party that has hunted the Sewer', [say('sewer_task', 'talents')[2], say('go_below', 'tally')[2], I.reportStep(cx('hunt-summary'), card('talent_point'), true)], ['talents', 'tally', null]);
  }
  /* TO-18 (owner 2026-12-23, on "Next gear at Level 8: Graypelt Cloak (Meadowbrook Thicket)": "this is a bad next step"): every line of Next Steps is a press the player can
     make now, with the way to it on the card, over every Level, in town and in a hunt; nothing to press, no card */
  {
    const WAIT = /\bNext\b|Better [Gg]ear|Find a party|goal:|at Level \d|Level \d+\+?$|within/;
    const HI = await imp('src/data/hunts.js'), seen = new Set();
    const base18 = { defenseXp: 90, land: { planted: 0, ready: { turnip: 3 } }, gold: 0, home: { next: { name: 'House', gold: 5000, items: [] } }, bag: {}, visited: new Set(), staminaMs: 9e6, refill: null, tally: { held: 0 }, recruits: null, huntId: null, busy: false };
    for (let L = 1; L <= 100; L++) for (const advised of [null, 'mill_cellar', 'millrace_sewer', 'wickstead', 'mosslight_glade']) for (const over of [{}, { huntId: 'millrace_sewer' }, { busy: true }, { defenseXp: 0 }, { gold: 9000000 }, { tally: { held: 1 } }, { recruits: { ready: true, count: 3 } }]) {
      const g = T.nextGoal({ ...base18, charLevel: L, advised, ...over });
      if (!g) continue;
      const lines = [g.text, ...g.also], bad = lines.find((x) => WAIT.test(x));
      if (bad) { fails.push('TO-18 at Level ' + L + ' Next Steps says ' + JSON.stringify(bad) + ', nothing to press now'); break; }
      if (!Object.hasOwn(T.TUTORIAL_ANCHORS, g.anchor) || (!T.coachIcon(g, () => false) && !(g.hooks || []).length && g.anchor !== 'characters')) { fails.push('TO-18 ' + JSON.stringify(g.text) + ' has no way to its press: ' + JSON.stringify(g)); break; }
      if (g.anchor === 'hunt_picker' && !(g.ring && HI.HUNT_INDEX[g.ring.hunt].band[0] <= L) && g.ring.hunt !== advised) fails.push('TO-18 a Level ' + L + ' is sent to ' + JSON.stringify(g.ring));
      if ((over.huntId || over.busy) && lines.some((x) => /^Open Hunts|Tamsin/.test(x))) fails.push('TO-18 a hero ' + (over.huntId ? 'in a hunt' : 'at work') + ' is told ' + JSON.stringify(lines));
      lines.forEach((x) => seen.add(x.replace(/\d.*/, '')));
    }
    if (seen.size < 6) fails.push('TO-18 CONTROL: only ' + JSON.stringify([...seen]));
    const none = T.nextGoal({ ...base18, charLevel: 7, advised: 'millrace_sewer', huntId: 'millrace_sewer', land: null, tally: { held: 1 } });
    if (none) fails.push('TO-18 with nothing to do a card stands: ' + JSON.stringify(none));
    const cottage = (bag) => { const g = T.nextGoal({ ...base18, charLevel: 7, gold: 9000, bag, huntId: 'x', land: null, home: { next: { name: 'Cottage', gold: 8000, items: [{ id: 'normal_log', qty: 40 }] } } }); return g && g.text; };
    if (cottage({ normal_log: 39 }) !== null || cottage({ normal_log: 40 }) !== 'Buy the Cottage in the House') fails.push('TO-18 a deed short of its logs reads ' + JSON.stringify([cottage({ normal_log: 39 }), cottage({ normal_log: 40 })]));
  }
  /* TO-11 (the designer's 2026-12-10 re-read: a lone hero pressed Got it on Depth and never met "Your recruits are ready" in 2 h 45 min of the
     Thicket, Level 5 to 10 in one visit; home from the Cellar's Level 5 end, Go on alone skipped every town card): one hero, the recruit press
     ready, through the press itself (actCoach). In the hunt the recruits card leads the hunt's tips (Depth was ahead of it, then food, drink and
     the stance). A Got it keeps the card it would raise quiet (12-targets 24.7) until something changes, and a new Level is a change: Depth shows at
     Level 6 of the same hunt. In town the recruits card never stands over the town cards (the end card offered it) */
  {
    const recruitsReady = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
    const solo = (hunting) => {
      const e = fresh();
      Object.assign(e, { level: levelBlock(charXpForLevel(5)), recruits: recruitsReady });
      e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(5) });
      if (hunting) Object.assign(e, { hunt: { session_id: 'to11-thicket', hunt_id: 'meadowbrook_thicket', ended: false, session: {}, hero: {}, pose: { units: [] } },
        danger: { risk: null, held: {}, playing: { hunt: 'meadowbrook_thicket', from: 'steady', risk: 'steady', start: 1, step: 1, cool: 0 } } });
      else e.hunt = { session_id: 'to11-cellar', hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown', phase: 'ended' } };
      const cs = { slot: 0, record: { data: e, residue: residueOf({}) }, read: (k) => cs.record.data[k],
        setResidue(k, v) { cs.record = { data: cs.record.data, residue: residueOf(Object.assign({}, cs.record.residue, { [k]: v })) }; return true; } };
      cs.accountCoach = new AccountCoach(null);
      return cs;
    };
    /* the shell's account: one hero on the roster, so "a second hero" is a fact the coach can read */
    const ctxAt = (cs, t) => ({ character: cs, account: { characters: () => [cs], lastRoster: () => [{ slot: 0, exists: true, level: 5, name: 'Solo' }], statedLimit: () => 4 },
      now: () => t, wm: { openIds: () => [], rows: () => [], isOpen: () => false } });
    const cs = solo(true);
    const first = L.heldCard(ctxAt(cs, 1000));
    if (!first || first.id !== 'more_heroes') fails.push('TO-11 the Thicket at Level 5 opens on ' + JSON.stringify(first && first.id) + ', want Your recruits are ready ahead of Depth');
    else {
      L.actCoach(ctxAt(cs, 2000), {}, 'coach-got', { type: 'click', target: null });
      const raised = L.heldCard(ctxAt(cs, 3000));
      if (raised) fails.push('TO-11 Got it on the recruits card raised ' + raised.id + ' at once (24.7: the card it raises waits for a change)');
      /* the server's Level moves inside the same hunt */
      cs.record = { data: Object.assign({}, cs.record.data, { level: levelBlock(charXpForLevel(6)), state: Object.assign({}, cs.record.data.state, { level_xp: charXpForLevel(6) }) }),
        residue: cs.record.residue };
      const at6 = L.heldCard(ctxAt(cs, 4000));
      if (!at6 || at6.id !== 'depth') fails.push('TO-11 at Level 6 of the same Thicket hunt the coach shows ' + JSON.stringify(at6 && at6.id) + ', want Depth, kept quiet at Level 5');
      /* TO-14 THE RECRUITS CARD ASKS ONCE FOR THE ACCOUNT (the designer's 2026-12-10 ruling on lane/solo-town-recruit's call a): its Got it is the
         account's read, so a later hunt of the same hero, at a later Level, never asks again (the lane's note said once a hunt) */
      cs.record = { data: Object.assign({}, cs.record.data, { hunt: Object.assign({}, cs.record.data.hunt, { session_id: 'to14-thicket-2' }),
        level: levelBlock(charXpForLevel(7)), state: Object.assign({}, cs.record.data.state, { level_xp: charXpForLevel(7) }) }), residue: cs.record.residue };
      const again = L.heldCard(ctxAt(cs, 5000));
      if (!again) fails.push('TO-14 CONTROL: the next Thicket hunt at Level 7 shows no card');
      else if (again.id === 'more_heroes') fails.push('TO-14 a Got it on the recruits card asks again on the next hunt (want once for the account)');
    }
    /* TO-13 IN TOWN A WINDOW OPENED OR CLOSED IS A CHANGE (the designer's 2026-12-10 ruling on lane/solo-town-recruit's call b): home from the
       Cellar's end, a Got it keeps the next town card quiet, then the player's next move (a window opened; Chat stands beside the card, so not
       it) lets it show, and closing the window again never brings the quiet back. In a hunt a window is no change (the Level is: TO-11). One
       window manager for the whole walk, as the shell has */
    {
      let open = [];
      const wm = { openIds: () => open.slice(), isOpen: (id) => open.includes(id), rows: () => [{ id: 'chat', besideCoach: true }, { id: 'inventory' }] };
      const ctxW = (c, t) => Object.assign(ctxAt(c, t), { wm });
      const move = (c, ids) => { open = ids; return L.noteCoachWindows(ctxW(c, 0)); };
      /* ...FROM LEVEL 25. The first three days' town always says what is next (coach-rest.js firstTownOf; round 0, 2026-12-25): under it a Got it raises the next card at once */
      const young = solo(false);
      move(young, []);
      const one = L.heldCard(ctxW(young, 1000));
      L.actCoach(ctxW(young, 2000), {}, 'coach-got', { type: 'click', target: null });
      const two = L.heldCard(ctxW(young, 3000));
      if (!one || !two || two.id === one.id || ((young.record.residue && young.record.residue.coach) || {}).quiet) fails.push('TO-13 a new hero in town presses Got it on ' + JSON.stringify(one && one.id) + ' and is shown ' + JSON.stringify(two && two.id) + ', want the next step');
      const home = solo(false);
      home.record.data.level = levelBlock(charXpForLevel(26));
      move(home, []);
      const firstTown = L.heldCard(ctxW(home, 1000));
      if (!firstTown) fails.push('TO-13 CONTROL: home from the Cellar\'s end the coach shows no card');
      else {
        L.actCoach(ctxW(home, 2000), {}, 'coach-got', { type: 'click', target: null });
        const kept = ((home.record.residue && home.record.residue.coach) || {}).quiet;
        if (typeof kept !== 'string') fails.push('TO-13 CONTROL: Got it on ' + firstTown.id + ' kept no card quiet');
        const still = L.heldCard(ctxW(home, 3000));
        move(home, []);
        const same = L.heldCard(ctxW(home, 3500));
        move(home, ['chat']);
        const chat = L.heldCard(ctxW(home, 4000));
        if (still || same || chat) fails.push('TO-13 Got it on ' + firstTown.id + ' raised ' + (still || same || chat).id + (chat && !same ? ' when Chat opened' : ' with no window moved') + ' (24.7: it waits for a change)');
        move(home, ['chat', 'inventory']);
        const shown = L.heldCard(ctxW(home, 5000));
        if (!shown || shown.id !== kept) fails.push('TO-13 in town the Bag opened and the coach shows ' + JSON.stringify(shown && shown.id) + ', want the card Got it kept quiet (' + kept + ')');
        move(home, ['chat']);
        const closed = L.heldCard(ctxW(home, 6000));
        if (!closed || closed.id !== kept) fails.push('TO-13 the Bag closed again and the coach shows ' + JSON.stringify(closed && closed.id) + ': the quiet came back');
      }
      const hunting = solo(true);
      move(hunting, []);
      L.actCoach(ctxW(hunting, 1000), {}, 'coach-got', { type: 'click', target: null });
      move(hunting, ['inventory']);
      const inHunt = L.heldCard(ctxW(hunting, 2000));
      if (inHunt) fails.push('TO-13 in a hunt a window opened raised ' + inHunt.id + ' (a hunt\'s change is the Level)');
      /* ...and the shell tells the coach every window change, first thing, and once as the screen comes up */
      const shellText = readFileSync(join(base, 'src/shell/shell.js'), 'utf8');
      if (!/function onWm\(\) \{\s*noteCoachWindows\(ctx\);/.test(shellText) || (shellText.match(/noteCoachWindows\(ctx\);/g) || []).length < 2) fails.push('TO-13 the shell never tells the coach a window opened or closed');
    }
    /* home from the outgrown Cellar at Level 5: a town card leads (Go on alone closes into town for it), never the recruits card */
    const town = L.heldCard(ctxAt(solo(false), 1000));
    if (!town || town.id === 'more_heroes' || T.coachWindow(town) === 'hunts') fails.push('TO-11 home from the Cellar\'s end the coach shows ' + JSON.stringify(town && town.id) + ', want a town card');
    /* TO-12 THE AWAY CARD'S GO TO PASSES THROUGH TOWN TOO (the re-read's follow-up): the outgrown Cellar told on the away card, its "Go to Meadowbrook
       Thicket" closes the card on town while the coach holds a town card, as the end card's Go on alone does; with tips off it opens Hunts on the ground */
    const A = await imp('src/shell/windows/away.js');
    const press = (cs) => {
      const calls = [], line = { kind: 'away', key: 'to12', slot: 0, facts: {} };
      const ctx = Object.assign(ctxAt(cs, 5000), { peers: () => [cs], alerts: { list: () => [line], dismiss() {}, mark() {} }, goTo: (slot, win) => calls.push('hero:' + slot + ':' + win),
        wm: { close: (id) => calls.push('close:' + id), goTo: (id, o) => { calls.push('goTo:' + id + ':' + (o && o.tab)); return true; }, openTab() {}, isOpen: () => false, rows: () => [], openIds: () => [] } });
      const attrs = { 'data-alert': 'to12', 'data-go': 'ground', 'data-hunt': 'meadowbrook_thicket' };
      A.renderAway.act(ctx, null, 'away-go', { type: 'click' }, { getAttribute: (k) => (k in attrs ? attrs[k] : null) });
      return calls.join();
    };
    const viaTown = press(solo(false));
    if (viaTown !== 'close:away') fails.push('TO-12 the away card\'s Go to, a town card up, does ' + JSON.stringify(viaTown) + ', want the card closed on town');
    const off = solo(false);
    L.actCoach(ctxAt(off, 6000), {}, 'coach-off', { type: 'click', target: null });
    const viaHunts = press(off);
    if (viaHunts !== 'close:away,goTo:hunts:meadowbrook_thicket') fails.push('TO-12 CONTROL: with tips off the away card\'s Go to does ' + JSON.stringify(viaHunts) + ', want Hunts on the Thicket');
  }
  return fails;
}

const MUTANTS = [
  ['the coach\'s facts drop the ground a hero hunts', 'src/session/tutorial-sections.js', "huntId: typeof h.huntId === 'string' && ID.test(h.huntId) ? h.huntId : null, joins", 'joins', 'TO-9'],
  ['one ability at Level 40 is never said (TO-15)', 'src/data/hunt-tutorial.js', "s.type === 'ability').length < 2 : null", "s.type === 'ability').length < 1 : null", 'TO-15'],
  ['the Mill Cellar speaks (TO-15)', 'src/data/hunt-tutorial.js', 'if (facts.huntId === CELLAR) return null;', '', 'TO-15'],
  ['a second ability is never asked for (TO-15)', 'src/data/hunt-tutorial.js', "crowd_ability: (f) => roomWords(f, 'crowd'),", 'crowd_ability: () => null,', 'TO-15'],
  ['an ability on the bar is asked for again (TO-15)', 'src/data/hunt-tutorial.js', "t(held < 0 ? 'coach.king_ahead_add' : 'coach.king_ahead_held', v)", "t('coach.king_ahead_add', v)", 'TO-15'],
  ['the pick for the Rat King waits for nothing (TO-15)', 'src/shell/bar-draft.js', 'return taught && !!a', 'return false && !!a', 'TO-15'],
  ['on a phone the ability lessons ring the bar under the sheet (TO-20)', 'src/shell/phone-steps.js', "c.id === 'crowd_ability' || c.id === 'king_ahead'", 'false', 'TO-20'],
  ['on a phone the meal is never asked for beside an open sheet (TO-20)', 'src/shell/phone-steps.js', "new Set(['cook_first', 'sewer_task', 'roast_wait', 'first_roast'])", "new Set(['cook_first', 'sewer_task'])", 'TO-20'],
  ['a Got It takes the first real hunt away (TO-21)', 'src/data/hunt-tutorial.js', 'facts.hid.has(r.id) && !r.stays', 'facts.hid.has(r.id)', 'TO-21'],
  ['the Sewer tip has a Got It again (TO-21)', 'src/data/hunt-tutorial.js', 'stays: true, start: SEWER', 'stays: true', 'TO-21'],
  ['Start Hunt with a meal cooking leaves no way on (TO-21)', 'src/shell/coach-start.js', "{ ctx.wm.open('hunts'); return; }", '{}', 'TO-21'],
  ['Hunts never glows (TO-21)', 'src/shell/idle-ring.js', 's.lit = now - s.since', 's.lit = 0 * now', 'TO-21'],
  ['the icon row is never drawn again for the glow (TO-21)', 'src/shell/idle-ring.js', 'return s.lit !== wasLit;', 'return false;', 'TO-21'],
  ['Hunts glows beside a ringed control (TO-21)', 'src/shell/idle-ring.js', 'if (ring || !idleNow', 'if (!idleNow', 'TO-21'],
  ['Hunts glows while another hero hunts (TO-21)', 'src/shell/idle-ring.js', ' && !ctx.peers().some(hunts)', '', 'TO-21'],
  ['Hunts glows with nothing left to hunt on (TO-21)', 'src/shell/idle-ring.js', 'st.shownMs >= STAMINA_MS && ', '', 'TO-21'],
  ['a hero in a friend\'s party is called back (TO-9)', 'src/data/hunt-tutorial.js', ' && h.withFriend !== true', '', 'TO-9'],
  ['an own party reads as a friend\'s (TO-9)', 'src/session/party-sections.js', '.map((x) => x.id)).size > 1;', '.map((x) => x.id)).size > 0;', 'TO-9'],
  ['the new bar\'s lessons count its slots (TO-15)', 'src/data/hunt-tutorial.js', '(f.grouped ? f.grouped.spot(f.slots[i]) : slotWords([i]))', 'slotWords([i])', 'TO-15'],
  ['a cold Hearth over a bag of Bones is never said (TO-15)', 'src/data/hunt-tutorial.js', '(h) => h.height === 0 && h.held >= p.held', '() => false', 'TO-15'],
  ['What next asks for a task mid-hunt (TO-15)', 'src/session/tutorial-sections.js', 'nextGoal({ ...f, defenseXp', 'nextGoal({ ...f, huntId: null, defenseXp', 'TO-15'],
  ['Mend is offered in town alone (TO-15)', 'src/data/hunt-tutorial.js', "lesson: 'abilities', when: [{ kind: 'been', hunt: CELLAR }", "lesson: 'abilities', when: [IN_TOWN, { kind: 'been', hunt: CELLAR }", 'TO-15'],
  ['own food first stops at the guide\'s Level (TO-15)', 'src/data/hunt-tutorial.js', "{ gotIt: true, reactive: true, when: [HUNTING, SPENDING_FOOD,", "{ gotIt: true, when: [HUNTING, SPENDING_FOOD,", 'TO-15'],
  ['a company of recruits is never offered a rune spell (TO-15)', 'src/data/hunt-tutorial.js', "{ gotIt: true, when: [HUNTING, FIRST_BEHIND, { kind: 'rune_spell_none' }]", "{ knowledge: true, gotIt: true, when: [HUNTING, FIRST_BEHIND, { kind: 'rune_spell_none' }]", 'TO-15'],
  ['a new four is never sent to her board first (TO-PARTY)', 'src/data/hunt-tutorial.js', "    'tally', orGotIt({ kind: 'tally_taken', task: KING.id }), { gotIt: true,", "    'tally', orGotIt({ kind: 'tally_taken', task: KING.id }), { knowledge: true, gotIt: true,", 'TO-PARTY'],
  ['a ground is named mid-climb (TO-PARTY)', 'src/data/hunt-tutorial.js', "when: [THICKET_OPEN, { kind: 'not_climbing' }, ", 'when: [THICKET_OPEN, ', 'TO-PARTY'],
  ['the food order card shows over a food\'s own store version (TO-15)', 'src/data/hunt-tutorial.js', ' || ownVersionOf(S.id) === O.id) continue;', ') continue;', 'TO-15'],
  ['the recovery card asks for a Health rule its ability has not (TO-15)', 'src/data/hunt-tutorial.js', 'free < 0 || !pct ? null', 'free < 0 ? null', 'TO-15'],
  ['a hero that drank its own through the store\'s slot is told to plant turnips (TO-15)', 'src/data/hunt-tutorial.js', ': ownVersionOf(s.id) === had ? had : null;', ': null;', 'TO-15'],
  ['Next Steps sends a hero to a ground above its Level (TO-18)', 'src/data/hunt-tutorial.js', 'step && step.band[0] <= facts.charLevel &&', 'step &&', 'TO-18'],
  ['a hero at work is told to start a hunt (TO-18)', 'src/data/hunt-tutorial.js', ' && facts.busy !== true;', ';', 'TO-18'],
  ['a deed short of its materials is a step (TO-18)', 'src/data/hunt-tutorial.js', ' || deed.items.some((x) => !(f.bag && f.bag[x.id] >= x.qty))', '', 'TO-18'],
  ['Next Steps rings nothing (TO-18)', 'src/data/hunt-tutorial.js', '...goals[0].way, ', '', 'TO-18'],
  ['Challenge is taught with no tank (TO-10)', 'src/data/hunt-tutorial.js', '    if (!tank) return null;\n', "    if (!tank) return { text: t('coach.sewer_challenge_any') };\n", 'TO-10'],
  ['a Rare on the report hides the recruit press (TO-20)', 'src/shell/iron-steps.js', 'return doc.querySelector(panel) ?', 'return true ?', 'TO-20'],
  ['the first steps wait behind an open window (TO-20)', 'src/shell/iron-steps.js', 'if (step.after.includes(top) && (top !== REPORT || isFirst(ctx.character))) {', 'if (false) {', 'TO-20'],
  ['a wrong window is told to close (TO-20)', 'src/shell/iron-steps.js', 'const top = topOf(ctx.wm);\n  if (step.after.includes(top)', 'const top = topOf(ctx.wm) && step.after.at(-1);\n  if (step.after.includes(top)', 'TO-20'],
  ['past the first days a Got it raises the next card at once (TO-13)', 'src/shell/launcher-coach.js', '(!live || live.id === card.id)) markCoachQuiet(cs, ctx.account);', '(!live || live.id === card.id)) void 0;', 'TO-13'],
  ['the talents are never explained (TO-20)', 'src/shell/iron-steps.js', "return top === 'talents' ? talentsCard(card) :", "return top === 'talents' ? card :", 'TO-20'],
  ['a find\'s press is named with no name (TO-20)', 'src/shell/iron-steps.js', "  if (press) return", '  if (go || !first) return', 'TO-20'],
  ['the report leads away from its recruits (TO-20)', 'src/shell/iron-steps.js', 'return !(offer && offer.ready); };', 'return true; };', 'TO-20'],
  ['Distance never names Combat Rules (TO-20)', 'src/shell/iron-steps.js', "text: card.text + ' ' + t('early.gs_rules', { setting: t(SETTING[id]) })", 'text: card.text', 'TO-20'],
  ['an older party is led by the first steps (TO-20)', 'src/shell/iron-steps.js', 'return seen instanceof Set && !seen.has(SEWER); };', 'return true; };', 'TO-20'],
  ['an unread tip holds back the rest of the first Sewer hunt (TO-19)', 'src/shell/coach-rest.js', 'if (mine.ids.has(card.id)) {', 'if (false) {', 'TO-19'],
  ['a tip a boss cut short never gets its time (TO-19)', 'src/shell/coach-rest.js', 'if (up && up.id === card.id && at !== null && !hadTime(up, card, at)) OPEN_SINCE.delete(cs);', '', 'TO-19'],
  ['Distance waits for a press on it (TO-10)', 'src/data/hunt-tutorial.js', "{ kind: 'any', of: [{ kind: 'distance_changed' }, { kind: 'hunt_for', hunt: SEWER, min: 75000 }] }", "{ kind: 'distance_changed' }", 'TO-10'],
  ['Equipment waits four minutes with a better piece in the bag (TO-10)', 'src/data/hunt-tutorial.js', "of: [{ kind: 'upgrades' }, { kind: 'hunt_for', hunt: SEWER, min: 240000 }]", "of: [{ kind: 'hunt_for', hunt: SEWER, min: 240000 }]", 'TO-10'],
  ['a spent board is still the next thing (TO-15)', 'src/data/hunt-tutorial.js', ' && facts.tally.capped !== true', '', 'TO-15'],
  ['the shell passes no taught cards (TO-2)', 'src/shell/launcher-coach.js', '    taught: taughtElsewhere(cs, HUNT_TUTORIAL),\n', '', 'TO-2'],
  ['the facts drop the taught cards (TO-2)', 'src/session/tutorial-sections.js', "  const hid = hid0 || taught ? new Set([...(hid0 || []), ...(taught || [])]) : null;", '  const hid = hid0;', 'TO-2'],
  ['a bar card is taught for every hero (TO-3)', 'src/session/account-coach.js', "  return !!card && card.anchor === 'action_bar';", '  return false;', 'TO-3'],
  /* QA pass 9: the press says the card's title again, or the better-gear card loses its action words */
  ['the Next press says what happened (TO-5)', 'src/shell/launcher-coach.js', "t('summary.coach_next', { action: nextActionOf(card) })", "t('summary.coach_next', { action: card.title })", 'TO-5'],
  ['a touch screen is told the key (TO-6)', 'src/shell/key-words.js', "String(text).replace(KEY, '')", 'String(text)', 'TO-6'],
  ['a touch screen is told to right-click (TO-6)', 'src/shell/key-words.js', ".replace(t('coach.press_mouse'), t('coach.press_touch'))", '', 'TO-6'],
  ['the phone layout counts as a screen with keys (TO-6)', 'src/shell/key-words.js', ' || !!(ctx && typeof ctx.isPhone === \'function\' && ctx.isPhone())', '', 'TO-6'],
  ['the card inside its window never asks (TO-6)', 'src/shell/launcher-coach.js', 'coachHtml(ctx.character, card, true, false, keylessOn(ctx))', 'coachHtml(ctx.character, card, true, false)', 'TO-6'],
  ['the card by the icon row never asks (TO-6)', 'src/shell/launcher-coach.js', 'restsNow(ctx, card), keylessOn(ctx))', 'restsNow(ctx, card))', 'TO-6'],
  ['the food card comes at the first meal (TO-7)', 'src/data/hunt-tutorial.js', "{ kind: 'food_low', min: FOOD_LOW_MIN, n: FOOD_LESSON_EATS }", "{ kind: 'eaten_at_least', n: 1 }", 'TO-7'],
  ['the food card reads no rate, only what is left (TO-7)', 'src/data/hunt-tutorial.js', 'r.some((x) => x.count >= p.n && ', 'r.some((x) => ', 'TO-7'],
  /* QA pass 16 B: Got it on What next never held, or held only until its goal moved */
  ['Got it on What next is never read (TO-8)', 'src/session/tutorial-sections.js', '(f.hid && f.hid.has(GOAL_HIDE)) || ', '', 'TO-8'],
  ['Got it on What next is forgotten at the next visit (TO-21)', 'src/shell/launcher-coach.js', 'if (card.readKey) markCoachRead(cs, { id: card.readKey });', '', 'TO-21'],
  ['a read goal is named again (TO-21)', 'src/data/hunt-tutorial.js', 'if (OWN_GOAL.has(id) || !facts.read?.has(key)) goals.push(', 'goals.push(', 'TO-21'],
  ['the hall work leads (TO-21)', 'src/data/hunt-tutorial.js', '  const topUp = topUpLine(facts);\n', "  if (work) add('work', 'house', work);\n  const topUp = topUpLine(facts);\n", 'TO-21'],
  ['Got it on What next hides only the goal it named (TO-8)', 'src/session/tutorial-sections.js', "/^goal(_|$)/.test(String(card.id)) ? GOAL_HIDE : card.id", 'false ? GOAL_HIDE : card.id', 'TO-8'],
  /* QA pass 16 B: Hunt together left the first hero, out hunting, outside the recruits' party */
  ['a tip stays open over a boss fight (TO-17)', 'src/shell/coach-rest.js', '  if (!pressed && bossFought(cs)) {', '  if (false) {', 'TO-17'],
  ['a boss fight folds the card the player opened (TO-17)', 'src/shell/coach-rest.js', 'if (!pressed && bossFought', 'if (bossFought', 'TO-17'],
  ['a follower is told to press what only the leader has (TO-9)', 'src/data/hunt-tutorial.js', '  if (f.follows) return [];\n', '', 'TO-9'],
  ['the coach never says who leads (TO-9)', 'src/session/tutorial-sections.js', 'follows: !!party && !party.isLeader', 'follows: false', 'TO-9'],
  ['a full party is asked to bring more (TO-9)', 'src/data/hunt-tutorial.js', '  if (seated.length >= PARTY.maxSize) return [];\n', '', 'TO-9'],
  ['a hero out hunting is never asked into the party (TO-9)', 'src/data/hunt-tutorial.js', "h.open === true && typeof h.hunting === 'boolean' && ", 'h.open === true && h.hunting === false && ', 'TO-9'],
  ['a hero planned into the party is still asked (TO-9)', 'src/data/hunt-tutorial.js', ' && !promised(h));', ');', 'TO-9'],
  ['the coach reads no planned seat (TO-9)', 'src/session/tutorial-sections.js', 'joins: Number.isInteger(h.joins) ? h.joins : null, withFriend', 'joins: null, withFriend', 'TO-9'],
  ['the better-gear card has no action words (TO-5)', 'src/data/hunt-tutorial.js', "  equip_upgrades: t('coach.next_equip_upgrades'),\n", '', 'TO-5'],
  /* lane/teach-first-hunt: the first Sewer hunt's lessons, for a party only, on the hunt's own clock, naming the real heroes */
  ['the Sewer lessons teach a lone hero (TO-10)', 'src/data/hunt-tutorial.js', "const SEWER_AT = (s) => [{ kind: 'in_party' }, ", 'const SEWER_AT = (s) => [', 'TO-10'],
  ['the kobolds card speaks off the Sewer (TO-10, QA mid 12-11)', 'src/data/hunt-tutorial.js', "when: [...AT_MOMENT({ kind: 'fell_back' }), { kind: 'in_hunt', hunt: SEWER }]", "when: AT_MOMENT({ kind: 'fell_back' })", 'TO-10'],
  ['the Sewer lessons ignore the hunt clock (TO-10)', 'src/data/hunt-tutorial.js', "hunt_for: (p, f) => f.huntId === p.hunt && known(f.huntMs, (ms) => ms >= p.min),", 'hunt_for: (p, f) => f.huntId === p.hunt,', 'TO-10'],
  ['the coach reads no party seats (TO-10)', 'src/session/tutorial-sections.js', "partySeats: party ? party.seats.filter((s) => !!s.name).map((s) => ({ name: s.name, role: s.role })) : [],", 'partySeats: [],', 'TO-10'],
  ['Follow the tank ignores the Target picked (TO-10)', 'src/data/hunt-tutorial.js', " && f.targetMode === 'follow' && f.role !== 'tank'", '', 'TO-10'],
  /* the designer's 2026-12-10 re-read: a Got it held the recruits card (and every town step) for the visit; the recruits card stood over the town walk */
  ['a Got it keeps its card quiet the whole visit, whatever the Level (TO-11)', 'src/shell/coach-rest.js', "return (visitOf(cs) + '.' + (lv ? lv.level : 0)).slice(-64);", 'return visitOf(cs);', 'TO-11'],
  ['a Got it raises the next card at once (TO-11)', 'src/shell/launcher-coach.js', 'next ? Object.assign(r, { quiet: next.id, quietIn: quietKey(cs) }) : r', 'r', 'TO-11'],
  ['a meal saved in an empty slot waits behind the shrimp (TO-15)', 'src/shell/bar-draft.js', '? strongFirst(next, a.id) : next', '? next : next', 'TO-15'],
  ['the recruits card stands over the town walk (TO-15)', 'src/data/hunt-tutorial.js', "when: [HUNTING, { kind: 'recruits_ready' }]", "when: [{ kind: 'recruits_ready' }]", 'TO-15'],
  /* the away card's outgrown Go to straight to Hunts over a town card, or never to Hunts */
  ['the away card\'s Go to skips town (TO-12)', 'src/shell/windows/away.js', "if (go === 'ground' && groundWay(ctx, slot, own) === 'town')", 'if (false)', 'TO-12'],
  ['the away card\'s Go to never opens Hunts (TO-12)', 'src/shell/windows/away.js', "return cs ? aloneWay(heldCard(own ? ctx : Object.assign({}, ctx, { character: cs }))) : 'hunts';", "return 'town';", 'TO-12'],
  /* the designer's 2026-12-10 rulings on lane/solo-town-recruit's calls: the recruits card asks once for the account (a), the town quiet lasts to the next move (b) */
  ['the recruits card asks again every hunt (TO-14)', 'src/data/hunt-tutorial.js', "'characters', orGotIt({ kind: 'heroes', atLeast: 2 }),", "'characters', { kind: 'heroes', atLeast: 2 },", 'TO-14'],
  ['in town a window never lets the quiet card show (TO-13)', 'src/shell/coach-rest.js', 'if (was === undefined || was === now || !r', 'if (true || !r', 'TO-13'],
  ['a window lets the quiet card show in a hunt too (TO-13)', 'src/shell/coach-rest.js', " || (h && h.huntId && !h.ended)) return false;", ') return false;', 'TO-13'],
  ['Chat opened lets the quiet card show (TO-13)', 'src/shell/coach-rest.js', "const now = wm.openIds().filter((id) => !beside.has(id)).sort().join(',')", "const now = wm.openIds().sort().join(',')", 'TO-13'],
  ['the shell never tells the coach a window moved (TO-13)', 'src/shell/shell.js', 'function onWm() { noteCoachWindows(ctx);', 'function onWm() {', 'TO-13'],
];

async function main() {
  if (process.argv.includes('--mutate')) {
    /* every planted fault loads the game's files again and a process never lets a module go: past Node 20's 2 GB on GitHub (52673167539; audit-fixes.mjs, the same) */
    if (getHeapStatistics().heap_size_limit < 3e9) process.exit(spawnSync(process.execPath, ['--max-old-space-size=6144', ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 2);
    let missed = 0;
    for (const [name, file, find, repl, expect] of MUTANTS) {
      const tmp = mkdtempSync(join(tmpdir(), 'tutorial-once-'));
      try {
        cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
        const p = join(tmp, file), text = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
        if (text.split(find).length !== 2) throw new Error('anchor for "' + name + '" matches ' + (text.split(find).length - 1) + ' times');
        writeFileSync(p, text.replace(find, () => repl));
        const fails = await rules(tmp);
        const caught = fails.some((f) => f.startsWith(expect));
        console.log((caught ? '  ✓ ' : '  ✗ MISSED ') + name + (caught ? '' : ' (' + fails.join(' | ') + ')'));
        if (!caught) missed++;
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    }
    console.log(missed ? 'tutorial-once --mutate: ' + missed + ' MISSED' : 'tutorial-once --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exit(missed ? 1 : 0);
  }
  const fails = await rules(ROOT);
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'tutorial-once: RED, ' + fails.length + ' finding(s)' : 'tutorial-once: a card taught on one hero is taught for the account, but a bar card stays each hero\'s');
  process.exit(fails.length ? 1 : 0);
}
if (isMain(import.meta.url)) await main();
