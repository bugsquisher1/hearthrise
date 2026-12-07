#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/return-card.mjs — THE WELCOME BACK CARD SPEAKS FOR THE PARTY ONCE (02-architecture.md 8b.2 item 5, 8b.4; lane/ux-first-screen-2).
//
//   RC-1  the store bill row: the store's gold over the absence summed from every hunt line's `paid` (two server answers), the hero with the
//         largest bill named once it is a tenth of its coins; nothing bought, no row; a town job's line is no hunt
//   RC-2  ONE Talent line for the party: the heroes whose Spend as suggested placed the Levels they gained, and the points left to spend (the
//         server's points less spent, summed); its press names the hero with points left first; no talents section, no gain, no line
//   RC-3  the talent toasts of several heroes stand as ONE line for the party (src/data/alerts.js `merge`, its words a count of heroes)
//   RC-4  no talent toast for a read the welcome back card tells (its baseline still moves: the next Level is told alone)
//   RC-5  the heroes fold under the totals: the card's skeleton holds them in a Details fold, and the party's lines sit under the totals
//
//   node tests/return-card.mjs
// mutant-anchors: none — plain test, no --mutate
// ci-step: client-guards | Return card - the party's store bill, one Talent line, the heroes folded
// ci-run: node tests/return-card.mjs
// ════════════════════════════════════════════════════════════════════════
import { storeBillOf, awayTalentOf, awayTotalsOf, BILL_SHARE } from '../src/shell/away-party.js';
import { ALERT_INDEX } from '../src/data/alerts.js';
import { t } from '../src/render/player-text.js';
import { talentWatch } from '../src/shell/talent-news.js';
import { renderAway } from '../src/shell/windows/away.js';

let fails = 0;
const check = (id, ok, msg) => { if (!ok) { fails++; console.log('  ✗ ' + id + ' ' + msg); } else console.log('  ✓ ' + id + ' ' + msg); };

const line = (slot, name, f) => ({ slot, facts: Object.assign({ name, lvFrom: 5, lvTo: 9, kills: 300, gold: 1000 }, f) });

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
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 900, paid: null }), line(1, 'Yeva', { looted: 900, paid: null })]) === '', 'stamps that kept no store spend: no row');
  check('RC-1', storeBillOf([{ slot: 0, work: true, facts: { paid: 500 } }, other]) === '', 'a town job\'s line is no hunt');
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 900, paid: 400 })]) === '', 'one hero: no row (its block says its bill under its Gold)');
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
  check('RC-2', awayTalentOf([{ slot: 2, work: true, facts: { lvFrom: 1, lvTo: 2 } }], (a) => cs(a.slot)) === null, 'a town job\'s line says no Talents');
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
  check('RC-5', at('class="haway-each"') > 0 && at('<ol class="haway-heroes">') > at('class="haway-each"') && at('</details>') > at('<ol class="haway-heroes">'),
    'the heroes stand in the Details fold');
  check('RC-5', at('haway-totals') < at('haway-bill') && at('haway-bill') < at('haway-talent') && at('haway-talent') < at('haway-each'),
    'the totals, then the store bill and the Talent line, then the heroes');
  const two = awayTotalsOf([line(0, 'Hale', {}), line(1, 'Yeva', {})]);
  check('RC-5', two !== '', 'CONTROL: two heroes give a totals line, so the card folds (' + two + ')');
}

if (fails) { console.log('return-card: ' + fails + ' red'); process.exit(1); }
console.log('return-card: green');
