#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/return-card.mjs — THE WELCOME BACK CARD IS ONE RESULTS SCREEN WITH ONE PRESS (02-architecture.md 8b.2 item 5, 8b.4; Tyler 2026-12-07:
// "super overwhelming", "so hard to understand and read for a first glance"; lane/ux-first-screen-2).
//
//   RC-1  the store bill row: the store's gold over the absence summed from every hunt line's `paid`, two heroes or more, the hero with the
//         largest bill named once it is a tenth of its coins; nothing bought, no row; one hero, no row (its gold is its own row); a town job is no hunt
//   RC-2  ONE Talent line for the party: the heroes whose Spend as suggested placed the Levels they gained, and the points left (the server's
//         points less spent); its press names the hero with points left first; no talents section, no gain, no line
//   RC-3  the talent toasts of several heroes stand as ONE line for the party (src/data/alerts.js `merge`, its words a count of heroes)
//   RC-4  no talent toast for a read the welcome back card tells (its baseline still moves: the next Level is told alone)
//   RC-5  the skeleton: what ended, how long, the table (Hero, Level, Gold), the best find, can they hunt now, ONE press, then Details holding
//         the party's lines, what needs the player, the Carry on plan and the heroes; no company switch, no analytics line on the card
//   RC-6  what ended, ONCE: one hero by name, the party when they share the reason, back when they differ, still hunting while they hunt
//   RC-7  the table: a hero a row (name, Level before and after, gold), the party's total for two or more; the best find is the dearest
//   RC-8  can they hunt now and for how long: still hunting (the stamina the first runs out of), every hero out (when the last is full: Rest),
//         every hero able (for how long), some of each
//   RC-9  the one press: Rest while every hero is out of stamina, else Carry on while the plan sends a hero, else the first hero's own next move
//   RC-10 TAMSIN PAID WHILE AWAY (Tyler 2026-12-07: four Rat King tallies paid, tally_pay 4,700 gp each, and nothing told him): the pays at or after
//         each hero's stamp are one line for the party, the tasks once and the gold summed; an older pay and a pay told twice are not counted
//   RC-11 her pay to several heroes at once is ONE toast for the party with the gold summed (src/data/alerts.js `merge`)
//
//   node tests/return-card.mjs
// mutant-anchors: none — plain test, no --mutate
// ci-step: client-guards | Return card - one results screen, one press, the party's lines once
// ci-run: node tests/return-card.mjs
// ════════════════════════════════════════════════════════════════════════
import { storeBillOf, awayTalentOf, resultsOf, bestOf, headlineOf, nextOf, tallyPaidOf, BILL_SHARE } from '../src/shell/away-party.js';
import { ALERT_INDEX } from '../src/data/alerts.js';
import { t } from '../src/render/player-text.js';
import { talentWatch } from '../src/shell/talent-news.js';
import { renderAway, leadOf } from '../src/shell/windows/away.js';

let fails = 0;
const check = (id, ok, msg) => { if (!ok) { fails++; console.log('  ✗ ' + id + ' ' + msg); } else console.log('  ✓ ' + id + ' ' + msg); };

const line = (slot, name, f, more) => Object.assign({ slot, key: 'k' + slot, session: 's' + slot, facts: Object.assign({ name, lvFrom: 5, lvTo: 9, kills: 300, gold: 1000 }, f) }, more);
const H = 3600000;
/* a hero as the card reads it: its hunt (the line's session, ended for `reason` or running), its stamina (ms left, cap), its talents */
const hero = (slot, o = {}) => {
  const sec = {
    hunt: { session_id: 's' + slot, hunt_id: 'meadowbrook_thicket', ended: o.reason !== undefined, ...(o.reason !== undefined ? { session: { end_reason: o.reason } } : {}) },
    stamina: { ms: o.ms ?? 0, at: '2026-12-07T10:00:00.000Z', max_ms: 12 * H, hunting: o.reason === undefined },
    talents: o.talents,
  };
  return { slot, read: (k) => sec[k], serverNow: () => Date.parse('2026-12-07T10:00:00.000Z') };
};

/* RC-1 */
{
  const hale = line(0, 'Hale', { looted: 102161, paid: 30069 }), yeva = line(1, 'Yeva', { looted: 101000, paid: 7165 });
  const two = storeBillOf([hale, yeva]);
  check('RC-1', two === 'Store supplies: 37,234 gp · Hale 30,069 gp', 'two heroes bought: the sum, and the hero whose bill is a real share (' + two + ')');
  const small = storeBillOf([line(0, 'Hale', { looted: 102161, paid: 2938 }), line(1, 'Yeva', { looted: 101000, paid: 2000 })]);
  check('RC-1', small === 'Store supplies: 4,938 gp', 'no bill a tenth of its coins: the sum alone (' + small + ')');
  check('RC-1', 2938 < BILL_SHARE * 102161, 'CONTROL: 2,938 of 102,161 is under the share');
  const other = line(1, 'Yeva', { looted: 900, paid: 0 });
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 900, paid: 0 }), other]) === '', 'nothing bought: no row');
  check('RC-1', storeBillOf([{ slot: 0, work: true, facts: { paid: 500 } }, other]) === '', 'a town job\'s line is no hunt');
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 900, paid: 400 })]) === '', 'one hero: no row (its gold is its own row)');
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 9000, paid: 400 }), other]) === 'Store supplies: 400 gp', 'two heroes, one bought: the sum, no name under the share');
}

/* RC-2 */
{
  const sec = (level, points, spent, auto) => ({ live: true, level, points, spent, auto, nodes: {} });
  const heroes = new Map([[0, sec(9, 8, 8, 'party')], [1, sec(9, 8, 8, 'party')], [2, sec(9, 8, 5, null)]]);
  const cs = (slot) => ({ slot, read: (k) => (k === 'talents' ? heroes.get(slot) : null) });
  const list = [line(0, 'Hale', {}), line(1, 'Yeva', {}), line(2, 'Sabe', {})];
  const one = awayTalentOf(list, (a) => cs(a.slot));
  check('RC-2', !!one && one.text === 'Talents: spent as suggested for 2 heroes · 3 points to spend' && one.slot === 2,
    'one line: two heroes placed by the rule, three points left on the third, its press on the third (' + JSON.stringify(one) + ')');
  const auto1 = awayTalentOf([line(0, 'Hale', {})], (a) => cs(a.slot));
  check('RC-2', !!auto1 && auto1.text === 'Talents: spent as suggested for Hale', 'one hero names it (' + JSON.stringify(auto1) + ')');
  check('RC-2', awayTalentOf([line(0, 'Hale', { lvFrom: 9, lvTo: 9 })], (a) => cs(a.slot)) === null, 'no Level gained and nothing to spend: no line');
  check('RC-2', awayTalentOf(list, () => ({ slot: 0, read: () => null })) === null, 'the Roads switched off (no talents section): no line');
}

/* RC-3 */
{
  const k = ALERT_INDEX.talent;
  check('RC-3', !!k && k.merge === 'talents.auto_spent_heroes', 'the talent alert merges (' + (k && k.merge) + ')');
  check('RC-3', k && t(k.merge, { count: 4 }) === 'Talent points spent as suggested for 4 heroes', 'its words: ' + (k && t(k.merge, { count: 4 })));
}

/* RC-4 */
{
  const watch = talentWatch();
  const sec = (level, nodes) => ({ live: true, level, auto: 'party', nodes });
  const at = (s, card) => watch.news({ slot: 0, read: (key) => (key === 'talents' ? s : null) }, () => false, 'Hale', card);
  at(sec(9, { 'fireball.r1': true }));
  const told = at(sec(12, { 'fireball.r1': true, 'fireball.r2': true, 'fireball.r3': true, 'fireball.r4': true }), true);
  check('RC-4', told === null, 'a read the card tells raises no toast (' + JSON.stringify(told) + ')');
  const next = at(sec(13, { 'fireball.r1': true, 'fireball.r2': true, 'fireball.r3': true, 'fireball.r4': true, 'fireball.r5': true }), false);
  check('RC-4', !!next && /: 1 Talent point spent as suggested/.test(next.text), 'the next Level is told alone (' + (next && next.text) + ')');
}

/* RC-5 */
{
  const html = renderAway();
  const at = (q) => html.indexOf(q);
  const order = ['haway-lead"', 'haway-gone"', 'haway-table"', 'haway-tally"', 'haway-find"', 'haway-next"', 'haway-lead-go', 'haway-each"', 'haway-bill', 'haway-talent', 'haway-needs', 'haway-carry', 'haway-heroes', 'haway-foot'];
  check('RC-5', order.every((q, i) => at(q) > 0 && (i === 0 || at(q) > at(order[i - 1]))), 'what ended, how long, the table, the find, can they hunt, the one press, then Details (' + order.filter((q) => at(q) < 0).join() + ')');
  check('RC-5', at('</details>') > at('haway-heroes') && at('</details>') < at('haway-foot'), 'Details holds the party\'s lines, the plan and the heroes');
  check('RC-5', (html.match(/is-primary/g) || []).length === 1, 'one gold press on the card');
  check('RC-5', !/away-line|haway-cause|haway-ledger|haway-flame|hres-figs/.test(html), 'no company switch and no analytics on the card');
}

/* RC-6 */
{
  const two = [line(0, 'Hale', {}), line(1, 'Yeva', {})];
  const of = (m) => (a) => m[a.slot];
  check('RC-6', headlineOf(two, of({ 0: hero(0, { reason: 'stamina' }), 1: hero(1, { reason: 'stamina' }) })) === 'Your party ran out of stamina', 'the party shares the reason: said once');
  check('RC-6', headlineOf([two[0]], of({ 0: hero(0, { reason: 'died' }) })) === 'Hale died', 'one hero by its name');
  check('RC-6', headlineOf(two, of({ 0: hero(0, { reason: 'stamina' }), 1: hero(1, { reason: 'died' }) })) === 'Welcome back', 'different reasons: back');
  check('RC-6', headlineOf(two, of({ 0: hero(0, { ms: H }), 1: hero(1, { ms: H }) })) === 'Your party is still hunting', 'still hunting');
  check('RC-6', headlineOf([two[0]], of({ 0: hero(0, { reason: 'left' }) })) === 'Hale\'s hunt ended', 'a reason with no words of its own: the hunt ended');
}

/* RC-7 */
{
  const r = resultsOf([line(1, 'Yeva', { lvFrom: 5, lvTo: 8, gold: 3000 }), line(0, 'Hale', { lvFrom: 5, lvTo: 9, gold: -200 }), { slot: 2, work: true, facts: {} }]);
  check('RC-7', r.rows.map((x) => x.name + ':' + x.from + '>' + x.to + ':' + x.gold).join() === 'Hale:5>9:-200,Yeva:5>8:3000', 'a hero a row in slot order (' + JSON.stringify(r.rows) + ')');
  check('RC-7', r.total && r.total.levels === 7 && r.total.gold === 2800, 'the party\'s total (' + JSON.stringify(r.total) + ')');
  check('RC-7', resultsOf([line(0, 'Hale', { idle: true })]).rows.length === 0, 'the night after a hunt that ended itself has no row');
  check('RC-7', bestOf([line(0, 'Hale', { best: 'bronze_helm' }), line(1, 'Yeva', { best: 'iron_platebody' })]) === 'iron_platebody', 'the best find is the dearest');
}

/* RC-8 */
{
  const two = [line(0, 'Hale', {}), line(1, 'Yeva', {})];
  const of = (m) => (a) => m[a.slot];
  const out = nextOf(two, of({ 0: hero(0, { reason: 'stamina', ms: 0 }), 1: hero(1, { reason: 'stamina', ms: 10 * 60000 }) }));
  check('RC-8', !!out && out.rest && out.text === 'Out of stamina · Full again in 12 h 0 min', 'every hero out: rest, until the last is full (' + JSON.stringify(out) + ')');
  const ready = nextOf(two, of({ 0: hero(0, { reason: 'stamina', ms: 6 * H }), 1: hero(1, { reason: 'stamina', ms: 4 * H }) }));
  check('RC-8', !!ready && !ready.rest && ready.text === 'Ready to hunt: 4 h 0 min of stamina', 'every hero able: for as long as the first lasts (' + JSON.stringify(ready) + ')');
  const some = nextOf(two, of({ 0: hero(0, { reason: 'stamina', ms: 0 }), 1: hero(1, { reason: 'stamina', ms: 6 * H }) }));
  check('RC-8', !!some && !some.rest && some.text === '1 of 2 heroes ready to hunt', 'some of each (' + JSON.stringify(some) + ')');
  const hunting = nextOf(two, of({ 0: hero(0, { ms: 5 * H }), 1: hero(1, { ms: 3 * H }) }));
  check('RC-8', !!hunting && hunting.text === 'Still hunting: 3 h 0 min of stamina left', 'still hunting (' + JSON.stringify(hunting) + ')');
  check('RC-8', nextOf(two, () => ({ slot: 0, read: () => null })) === null, 'no stamina said: no line');
}

/* RC-9 */
{
  const list = [line(0, 'Hale', {}), line(1, 'Yeva', {})];
  check('RC-9', leadOf(list, true, { rest: false }).act === 'away-carry', 'Carry on while the plan sends a hero who can hunt');
  check('RC-9', leadOf(list, true, { rest: true }).act === 'away-ok', 'Rest while every hero is out of stamina, whatever the plan would send for minutes');
  const rest = leadOf(list, false, { rest: true });
  check('RC-9', rest.act === 'away-ok' && rest.label === 'Rest', 'Rest while every hero is out of stamina');
  const go = leadOf(list, false, { rest: false });
  check('RC-9', go.act === 'away-go' && go.a === list[0], 'else the first hero\'s own next move');
}

/* RC-10 */
{
  const STAMP = Date.parse('2026-12-07T00:00:00.000Z');
  const pay = (claim, at) => ({ claim, at, task: 'sewer_rat_king', gold: 4700, item: 'bones', qty: 2, pick: 'material' });
  const sec = (recent) => ({ held: [], per_day: 3, held_max: 3, paid_today: recent.length, recent });
  const heroes = { 0: sec([pay('c0', '2026-12-06T20:22:00.000Z')]), 1: sec([pay('c1', '2026-12-07T04:33:00.000Z')]), 2: sec([pay('c2', '2026-12-07T04:33:00.000Z')]), 3: sec([pay('c3', '2026-12-07T04:33:00.000Z'), pay('c2', '2026-12-07T04:33:00.000Z')]) };
  const cs = (slot) => ({ slot, read: (k) => (k === 'tally' ? heroes[slot] : null) });
  const list = [0, 1, 2, 3].map((slot) => ({ ...line(slot, 'H' + slot, {}), at: STAMP }));
  const said = tallyPaidOf(list, (a) => cs(a.slot));
  check('RC-10', said === 'Tally done: the Rat King · +14,100 gp', 'the three pays after the stamp, once each, summed; the one before it left out (' + said + ')');
  check('RC-10', tallyPaidOf([{ ...line(0, 'H0', {}), at: STAMP }], (a) => cs(a.slot)) === '', 'a pay before the absence is not its news');
  check('RC-10', tallyPaidOf(list, () => ({ slot: 0, read: () => null })) === '', 'no tally section: no line');
}

/* RC-11 */
{
  const k = ALERT_INDEX.tally;
  check('RC-11', !!k && k.merge === 'tally.paid_heroes' && t(k.merge, { count: 4, gold: '18,800 gp' }) === 'Tamsin paid 4 heroes for their tallies · 18,800 gp', 'her pays to the party are one toast with the gold summed (' + (k && t(k.merge, { count: 4, gold: '18,800 gp' })) + ')');
}

if (fails) { console.log('return-card: ' + fails + ' red'); process.exit(1); }
console.log('return-card: green');
