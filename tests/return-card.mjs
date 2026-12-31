#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/return-card.mjs — THE WELCOME BACK CARD IS ONE RESULTS SCREEN WITH ONE PRESS (02-architecture.md 8b.2 item 5, 8b.4; Tyler 2026-12-07:
// "super overwhelming", "so hard to understand and read for a first glance"; lane/ux-first-screen-2).
//
//   RC-1  the store bill row: the store's gold over the absence summed from every hunt line's `paid`, two heroes or more, the hero with the
//         largest bill named once it is a tenth of its coins, as its share of the sum (qa-mid-1211: "· Mirela 32,541 gp" read as a second
//         bill); nothing bought, no row; one hero, no row (its gold is its own row); a town job is no hunt
//   RC-2  ONE Talent line for the party: the heroes whose Spend as suggested placed the Levels they gained, and the points left (the server's
//         points less spent); its press names the hero with points left first; no talents section, no gain, no line
//   RC-3  the talent toasts of several heroes stand as ONE line for the party (src/data/alerts.js `merge`, its words a count of heroes)
//   RC-4  no talent toast for a read the welcome back card tells (its baseline still moves: the next Level is told alone)
//   RC-5  the skeleton: how long (the head), what ended, the best find, a row a hero, what to do next (the Carry on plan, ONE press), then Details,
//         closed (DESIGN_STANDARDS §3), holding what else needs the player, the party's lines and the heroes; no table, no company switch, no analytics line on the card
//   RC-6  what ended, in sentences: one hero by name, the party when they share the reason, still hunting while they hunt; a sentence a hero when
//         they differ; a training session is never called a hunt, and the gold reserve is named where it stopped them; nothing for a day of town work (qa-mid-1211: the viewed hero's job sentence stood as the head)
//   RC-7  the table: a hero a row (name, Level before and after, gold), the gold's total for two or more, no Levels summed; the best find is
//         the dearest
//   RC-8  can they hunt now and for how long: still hunting (the stamina the first runs out of), every hero out (when the last is full: Rest),
//         every hero able (for how long), some of each
//   RC-9  the one press: while every hero is out of stamina a job for an idle one (Rest with none idle), else Carry on while the plan sends a hero, else the first hero's own next move
//   RC-10 TAMSIN PAID WHILE AWAY (Tyler 2026-12-07: four Rat King tallies paid, tally_pay 4,700 gp each, and nothing told him): the pays at or after
//         each hero's stamp are one line for the party, the tasks once and the gold summed; an older pay and a pay told twice are not counted
//   RC-11 her pay to several heroes at once is ONE toast for the party with the gold summed (src/data/alerts.js `merge`)
//   RC-16 TYLER'S CARD (2026-12-20, "this is confusing"): a hero the yard's fee stopped (1,500 gp an hour over 1,038 gp; the yard bills no reserve) and three at jobs. One reason, said once; each hero's now; the press a
//         thing that hero can do (never Train again without the gold, never a busy hero's job)
//   RC-12 A DAY OF TOWN WORK, EVERY HERO AT ONE LEVEL (qa-mid-1211: four heroes at jobs, a day skipped, the card headed with one hero's job in
//         caps and the other three under Details): a hero at a job a row beside the hunters, in slot order, its job, what it made and the trade XP (the
//         server's result) or its time left; the head is one span for the whole party ("Away 24 h 1 min"),
//         the shortest when they differ by a minute or more (the player's own absence)
//   RC-13 RAW FOOD A COOK JOB TAKES, WHILE THE BAR BUYS THE STORE'S (critic audit 2026-12-11 P1-2: the starting Cooked Shrimp ran out, the
//         bar bought Salted Shrimp all night, 292 Raw Shrimp sat in the bag and nothing said so): the card stands a line "Bar buys Salted
//         Shrimp · Cook 292 Raw Shrimp", its press Work on the job the catalogue names (src/shell/cook-next.js); Before you go's food line says
//         the same; own food on the bar, own food idle beside it, raw short of one try or no store food on the bar: no line
//   RC-14 SEVERAL LEVELS ADD UP IN ONE LINE (Steam EA fit bar B6, critic audit 2026-12-11 P2-7: Level 1 to 5 in the Mill Cellar left "1 Talent
//         point spent as suggested" standing, each Level's line replacing the last in the same words): through the real alert centre, three
//         Levels in view stand as ONE talent line saying every point since the first, naming the roads; once it is closed the next Level is
//         told alone
//   RC-15 THE BEST FIND IS ONE A HERO CAN USE OR SELL HIGH (blind playthrough 2026-12-13, C1-F6, C2-F12: "Best find: Bronze Platebody" when
//         every hero wore one): a copy of worn gear is no Best find and the line is left out; a hero's upgrade leads with who it is for, over
//         a dearer valuable; with no use, a valuable that sells high; a Trait piece still leads
//
//   RC-18 a Burning Tower climb says its floors, its first-clear reward and its keys, never a loss
//   RC-19 THE STAMINA ENDED THE HUNT AND THE SERVER SENT THE PARTY TO WORK (1795, played 2026-12-23: "In town." and "3 of 4 heroes have stamina to
//         hunt." over four heroes at work): the row says the job and its time left, everyone is busy, and no press starts a hunt; one who found no job is the press's
//   RC-20 THE HUNT REPORT TELLS THE OTHER HEROES AS THE CARD DOES: a climb with its reward, a job with its time left, never "In town."
//   RC-22 PLAYED THROUGH THE SCREENS 2026-12-24: nobody first when all are even, Hunts when Work Time is gone, a window names its hero
//   RC-21 THE NEW CARD'S TABLE HIDES NO REWARD: a climb, a training session and a job keep their sentence, a plain hunt is the table's alone
//   RC-24 THE HUNT REPORT ON A RETURN names a hero that stood in town with nothing to do (2026-12-29)
//   RC-25 THE WORK QUEUE ON THE RETURN: every job of the absence a row with its goods, and a job the player starts ends the card
//
//   node tests/return-card.mjs
// mutant-anchors: none — plain test, no --mutate
// ci-step: client-guards | Return card - one results screen, one press, the party's lines once
// ci-run: node tests/return-card.mjs
// ════════════════════════════════════════════════════════════════════════
import { storeBillOf, awayTalentOf, resultsOf, heroesOf, freeLineOf, shortOfGold, bestOf, endedLineOf, nextOf, tallyPaidOf, BILL_SHARE } from '../src/shell/away-party.js';
import { lootFor, lootForWords } from '../src/shell/loot-for.js';
import { ALERT_INDEX } from '../src/data/alerts.js';
import { shownAlerts } from '../src/shell/widgets/alerts.js';
import { t } from '../src/render/player-text.js';
import { talentWatch } from '../src/shell/talent-news.js';
import { renderAway, leadOf, oneSpanOf, awayBlockOf } from '../src/shell/windows/away.js';
import { rowsShown } from '../src/shell/windows/away-iron.js';
import { othersOf } from '../src/shell/windows/report-side.js';
import { cookNextOf, cookLink } from '../src/shell/cook-next.js';
import { supplyWords } from '../src/shell/hunt-go.js';
import { settingsOf } from '../src/session/hunt-sections.js';
import { jobRecipes, tradeXpTable } from '../src/core/trades.js';
import { tradeLevelUpOf } from '../src/shell/away-work.js';
import { TOWER_RULES } from '../src/data/tower.js';
import { FIRST_ROAD, roadOf } from '../src/data/roads.js';
import { autoBuild, handBuild, talentsAt } from './_talents.mjs';

let fails = 0;
const check = (id, ok, msg) => { if (!ok) { fails++; console.log('  ✗ ' + id + ' ' + msg); } else console.log('  ✓ ' + id + ' ' + msg); };

const line = (slot, name, f, more) => Object.assign({ slot, key: 'k' + slot, session: 's' + slot, facts: Object.assign({ name, lvFrom: 5, lvTo: 9, kills: 300, gold: 1000 }, f) }, more);
const H = 3600000;
/* a hero as the card reads it: its hunt (the line's session, ended for `reason` or running), its stamina (ms left, cap), its talents */
const hero = (slot, o = {}) => {
  const sec = {
    hunt: { session_id: 's' + slot, hunt_id: o.hunt || 'meadowbrook_thicket', ended: o.reason !== undefined, ...(o.reason !== undefined ? { session: { end_reason: o.reason } } : {}) },
    stamina: { ms: o.ms ?? 0, at: '2026-12-07T10:00:00.000Z', max_ms: 12 * H, hunting: o.reason === undefined },
    talents: o.talents,
  };
  return { slot, read: (k) => sec[k], serverNow: () => Date.parse('2026-12-07T10:00:00.000Z') };
};

/* RC-1 */
{
  const hale = line(0, 'Hale', { looted: 102161, paid: 30069 }), yeva = line(1, 'Yeva', { looted: 101000, paid: 7165 });
  const two = storeBillOf([hale, yeva]);
  check('RC-1', two === 'Supplies bought: 37,234 gp (Hale\'s Share: 30,069 gp)', 'two heroes bought: the sum, and the hero whose bill is a real share, said as part of it (' + two + ')');
  const small = storeBillOf([line(0, 'Hale', { looted: 102161, paid: 2938 }), line(1, 'Yeva', { looted: 101000, paid: 2000 })]);
  check('RC-1', small === 'Supplies bought: 4,938 gp', 'no bill a tenth of its coins: the sum alone (' + small + ')');
  check('RC-1', 2938 < BILL_SHARE * 102161, 'CONTROL: 2,938 of 102,161 is under the share');
  const other = line(1, 'Yeva', { looted: 900, paid: 0 });
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 900, paid: 0 }), other]) === '', 'nothing bought: no row');
  check('RC-1', storeBillOf([{ slot: 0, work: true, facts: { paid: 500 } }, other]) === '', 'a town job\'s line is no hunt');
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 900, paid: 400 })]) === '', 'one hero: no row (its gold is its own row)');
  check('RC-1', storeBillOf([line(0, 'Hale', { looted: 9000, paid: 400 }), other]) === 'Supplies bought: 400 gp', 'two heroes, one bought: the sum, no name under the share');
}

/* a hero whose Auto-Allocate has placed every point of its Level (RC-4, RC-14) */
const ruled = (level) => talentsAt(level, 'destruction', level > 1 ? [autoBuild('destruction', level)] : [], { auto: true });

/* RC-2 */
{
  /* Level 9 holds 4 Road Points and 4 Hearth Points: placed whole by the rule, or 5 of the 8 by hand */
  const placed = () => talentsAt(9, 'destruction', [autoBuild('destruction', 9)], { auto: true });
  const heroes = new Map([[0, placed()], [1, placed()], [2, talentsAt(9, 'destruction', [handBuild('destruction', { [FIRST_ROAD.destruction]: 4 }, { health: 1 })])]]);
  const cs = (slot) => ({ slot, read: (k) => (k === 'talents' ? heroes.get(slot) : null) });
  const list = [line(0, 'Hale', {}), line(1, 'Yeva', {}), line(2, 'Sabe', {})];
  const one = awayTalentOf(list, (a) => cs(a.slot));
  check('RC-2', !!one && one.text === 'Talents: spent for 2 heroes, 3 points to spend' && one.slot === 2,
    'one line: two heroes placed by the rule, three points left on the third, its press on the third (' + JSON.stringify(one) + ')');
  const auto1 = awayTalentOf([line(0, 'Hale', {})], (a) => cs(a.slot));
  check('RC-2', !!auto1 && auto1.text === 'Talents: spent for Hale', 'one hero names it (' + JSON.stringify(auto1) + ')');
  check('RC-2', awayTalentOf([line(0, 'Hale', { lvFrom: 9, lvTo: 9 })], (a) => cs(a.slot)) === null, 'no Level gained and nothing to spend: no line');
  check('RC-2', awayTalentOf(list, () => ({ slot: 0, read: () => null })) === null, 'the Roads switched off (no talents section): no line');
}

/* RC-3 */
{
  const k = ALERT_INDEX.talent;
  check('RC-3', !!k && k.merge === 'talents.auto_spent_heroes', 'the talent alert merges (' + (k && k.merge) + ')');
  check('RC-3', k && t(k.merge, { count: 4 }) === 'Auto-Allocate spent Talent Points for 4 heroes.', 'its words: ' + (k && t(k.merge, { count: 4 })));
}

/* RC-4 */
{
  const watch = talentWatch();
  const at = (s, card) => watch.news({ slot: 0, read: (key) => (key === 'talents' ? s : null) }, () => false, 'Hale', card);
  at(ruled(9));
  const told = at(ruled(12), true);
  check('RC-4', told === null, 'a read the card tells raises no toast (' + JSON.stringify(told) + ')');
  const next = at(ruled(13), false);
  check('RC-4', !!next && /: Auto-Allocate spent 1 Talent Point/.test(next.text), 'the next Level is told alone (' + (next && next.text) + ')');
}

/* RC-5 */
{
  const html = renderAway();
  const at = (q) => html.indexOf(q);
  const order = ['haway-gone"', 'haway-lead"', 'haway-find"', 'haway-rows"', 'haway-total"', 'haway-tally"', 'haway-next-head"', 'haway-next"', 'haway-carry"', 'haway-carry-to', 'haway-lead-go', 'haway-each"', 'haway-needs"', 'haway-cook"', 'haway-bill', 'haway-talent', 'haway-heroes', 'haway-foot'];
  check('RC-5', order.every((q, i) => at(q) > 0 && (i === 0 || at(q) > at(order[i - 1]))), 'how long, what ended, the find, a row a hero, what to do next with where Carry on sends each hero and the one press, then Details, closed, with what else needs the player (' + order.filter((q) => at(q) < 0).join() + ')');
  check('RC-5', !/<table/.test(html), 'no table: a column that stood empty or held another thing was what confused (Tyler 2026-12-20)');
  check('RC-5', at('</details>') > at('haway-heroes') && at('</details>') < at('haway-foot'), 'Details holds the party\'s lines, the plan and the heroes');
  check('RC-5', (html.match(/is-primary/g) || []).length === 1, 'one gold press on the card');
  check('RC-5', !/away-line|haway-cause|haway-ledger|haway-flame|hres-figs/.test(html), 'no company switch and no analytics on the card');
}

/* RC-6 */
{
  const two = [line(0, 'Hale', {}), line(1, 'Yeva', {})];
  const of = (m) => (a) => m[a.slot];
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { reason: 'stamina' }), 1: hero(1, { reason: 'stamina' }) })) === 'Your party ran out of stamina.', 'the party shares the reason: said once');
  check('RC-6', endedLineOf([two[0]], of({ 0: hero(0, { reason: 'died' }) })) === 'Hale died.', 'one hero by its name');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { reason: 'stamina' }), 1: hero(1, { reason: 'stamina' }) })) === 'Your party ran out of stamina.', 'same reason twice: said once');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { reason: 'stamina' }), 1: hero(1, { reason: 'outgrown' }) })) === 'Hale ran out of stamina. Yeva outgrew the hunting ground.', 'different reasons: a sentence a hero');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { reason: 'stamina' }), 1: hero(1, { reason: 'died' }) })) === 'Yeva died. Hale ran out of stamina.', 'a death beside another end is never hidden (critic audit 2026-12-11)');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { ms: H }), 1: hero(1, { reason: 'died' }) })) === 'Yeva died. The party continues hunting.', 'a death while the rest hunt on: named, with the rest');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { ms: H }), 1: hero(1, { ms: H }) })) === 'Your party is still hunting.', 'still hunting');
  /* A RUN KILLS NOBODY (beta audit 2026-12-18: "Your heroes died" over a Burning Tower fall that took no XP) */
  const fell = { reason: 'died', hunt: TOWER_RULES.hunt };
  check('RC-6', endedLineOf(two, of({ 0: hero(0, fell), 1: hero(1, fell) })) === 'Knocked out, no XP lost', 'the whole party down in the Tower: nobody died');
  check('RC-6', endedLineOf([two[0]], of({ 0: hero(0, fell) })) === 'Hale: Knocked out, no XP lost', 'one hero down in the Tower, by its name');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, fell), 1: hero(1, { reason: 'party_member_died', hunt: TOWER_RULES.hunt }) })) === 'Hale: Knocked out, no XP lost', 'one fell, the rest came home with it');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, fell), 1: hero(1, { reason: 'died' }) })) === 'Yeva died.', 'a real death beside a Tower fall names the dead alone');
  check('RC-6', endedLineOf(two, of({ 0: hero(0, { reason: 'died' }), 1: hero(1, { reason: 'died' }) })) === 'Your heroes died.', 'real deaths still say so (CONTROL)');
  check('RC-6', endedLineOf([two[0]], of({ 0: hero(0, { reason: 'left' }) })) === 'Hale\'s hunt ended.', 'a reason with no words of its own: the hunt ended');
  const work = { slot: 0, key: 'w0', work: 'town:job:j0', facts: { name: 'Corwen', gone: 86460000, body: 'Corwen at work: Cook Shrimp · Job done · 292 Cooked Shrimp, +502 Cooking XP', job: 'Cook Shrimp' } };
  check('RC-6', endedLineOf([work], () => null) === '', 'a day of town work: no hero\'s job as the card\'s head (' + JSON.stringify(endedLineOf([work], () => null)) + ')');
  check('RC-6', endedLineOf([work, two[1]], of({ 1: hero(1, { reason: 'died' }) })) === 'Yeva died.', 'a job beside a hunt: what ended is the hunt\'s');
}

/* RC-7 */
{
  const r = resultsOf([line(1, 'Yeva', { lvFrom: 5, lvTo: 8, gold: 3000 }), line(0, 'Hale', { lvFrom: 5, lvTo: 9, gold: -200 }), { slot: 2, work: true, facts: {} }]);
  check('RC-7', r.rows.map((x) => x.name + ':' + x.from + '>' + x.to + ':' + x.gold).join() === 'Hale:5>9:-200,Yeva:5>8:3000', 'a hero a row in slot order (' + JSON.stringify(r.rows) + ')');
  check('RC-7', JSON.stringify(r.total) === '{"gold":2800}', 'the total is the gold alone, no Levels summed (' + JSON.stringify(r.total) + ')');
  check('RC-7', resultsOf([line(0, 'Hale', { idle: true })]).rows.length === 0, 'the night after a hunt that ended itself has no row');
  const plain = bestOf([line(0, 'Hale', { best: 'bronze_helm' }), line(1, 'Yeva', { best: 'iron_platebody' })]);
  check('RC-7', !!plain && plain.id === 'iron_platebody' && plain.piece === null && plain.a.facts.name === 'Yeva', 'the best find is the dearest, with its finder');
  /* blind newcomer audit v0.3.10: a Rare found in the absence never reached Best find, a dearer plain stack did */
  const rare = { id: 'p1', base: 'bronze_helm', rarity: 'rare', traits: [{ id: 'keen', rank: 1 }] };
  const vrare = { id: 'p2', base: 'bronze_helm', rarity: 'very_rare', traits: [{ id: 'keen', rank: 1 }] };
  const pcs = { 0: [rare], 1: [vrare] };
  const withPiece = bestOf([line(0, 'Hale', { best: 'iron_platebody' }), line(1, 'Yeva', { best: 'iron_platebody' })], (a) => pcs[a.slot]);
  check('RC-7', !!withPiece && withPiece.piece === vrare && withPiece.a.facts.name === 'Yeva', 'a Trait piece leads the best find, the rarest first, with its finder (' + JSON.stringify(withPiece && withPiece.piece) + ')');
}

/* RC-8 */
{
  const two = [line(0, 'Hale', {}), line(1, 'Yeva', {})];
  const of = (m) => (a) => m[a.slot];
  const out = nextOf(two, of({ 0: hero(0, { reason: 'stamina', ms: 0 }), 1: hero(1, { reason: 'stamina', ms: 10 * 60000 }) }));
  check('RC-8', !!out && out.rest && out.text === 'Out of stamina. Full again in 12h.', 'every hero out: rest, until the last is full (' + JSON.stringify(out) + ')');
  /* playtest loop 8: "Rest" only closed the card while four heroes stood idle, and "Everyone is busy" was said over them */
  const spent = of({ 0: hero(0, { reason: 'stamina', ms: 0 }), 1: hero(1, { reason: 'stamina', ms: 0 }) }), idle = [{ slot: 1, name: 'Yeva' }];
  const put = nextOf(two, spent, idle), press = leadOf(two[0], true, put);
  check('RC-8', put.rest && put.work === 1 && put.text === 'Out of stamina. Full again in 12h. Jobs use no stamina.', 'every hero out, one idle: a job (' + JSON.stringify(put) + ')');
  check('RC-9', press.act === 'away-work' && press.slot === 1 && press.label === 'Choose New Job', 'the press finds the idle hero a job (' + JSON.stringify(press) + ')');
  const jobs = [{ slot: 0, key: 'w0', still: true, work: 'town:job:j0', facts: { name: 'Hale', job: 'x' } }], stood = nextOf(jobs, () => null, idle);
  check('RC-8', stood.work === 1 && stood.text === 'Yeva is free for a new job.', 'one at work, one idle: never Everyone is busy (' + JSON.stringify(stood) + ')');
  const ready = nextOf(two, of({ 0: hero(0, { reason: 'stamina', ms: 6 * H }), 1: hero(1, { reason: 'stamina', ms: 4 * H }) }));
  check('RC-8', !!ready && !ready.rest && ready.text === 'Stamina Remaining: 4h', 'every hero able: for as long as the first lasts (' + JSON.stringify(ready) + ')');
  const some = nextOf(two, of({ 0: hero(0, { reason: 'stamina', ms: 0 }), 1: hero(1, { reason: 'stamina', ms: 6 * H }) }));
  check('RC-8', !!some && !some.rest && some.text === 'Heroes with Stamina: 1/2', 'some of each (' + JSON.stringify(some) + ')');
  const hunting = nextOf(two, of({ 0: hero(0, { ms: 5 * H }), 1: hero(1, { ms: 3 * H }) }));
  check('RC-8', !!hunting && hunting.text === 'Stamina Remaining: 3h', 'still hunting (' + JSON.stringify(hunting) + ')');
  /* played 2026-12-23: "Nothing needs you yet" over "4 heroes are hunting with better gear in their bags", folded under Details */
  const NEED = 'Two heroes are hunting with better gear in their bags.', withNeed = nextOf(two, of({ 0: hero(0, { ms: 5 * H }), 1: hero(1, { ms: 3 * H }) }), [], NEED);
  check('RC-8', !!withNeed && withNeed.text === NEED + ' There\'s stamina for another 3h of hunting.', 'still hunting, and a row of Needs You stands: it is said first (' + JSON.stringify(withNeed) + ')');
  /* playtest loop 9: the best hour of the game was never pointed at */
  const climb = (best, level, need = '', gear = false) => nextOf(two, (a) => { const h = hero(a.slot, { ms: 5 * H });
    const sec = { tower: { hunt: TOWER_RULES.hunt, rules: { room_size: 5, landing_every: 10, floor_limit_ms: 1, landing_limit_ms: 1, floor_top: 100 }, best_floor: best }, level: { xp: 1, level, into: 1, need: 2 } };
    return Object.assign({}, h, { read: (k) => sec[k] || h.read(k) }); }, [], need, gear);
  const up = climb(0, 10), go = leadOf(null, false, up);
  check('RC-8', up.tower === 0 && /Burning Tower/.test(up.text) && go.act === 'away-tower' && go.slot === 0, 'a Level 10 hero who never climbed is sent to the Tower (' + JSON.stringify([up, go]) + ')');
  check('RC-8', /^Stamina Remaining: /.test(climb(12, 10).text) && /^Stamina Remaining: /.test(climb(0, 9).text), 'never once climbed, nor under its Level');
  /* played 2026-12-29: "See the Tower" over four Rares nobody wore. The same card with another need first keeps the Tower */
  const gear = { kind: 'gear_choice', text: NEED, label: 'Equip Upgrades', go: 'equip_hunt', slot: 1, slots: [1] }, wear = climb(0, 10, NEED, true), lit = leadOf(null, false, wear, gear), tower = leadOf(null, false, climb(0, 10, NEED), gear);
  check('RC-8', wear.text.startsWith(NEED) && lit.act === 'away-need' && lit.need === gear && lit.label === 'Equip Upgrades', 'better gear in the bags goes before the Tower (' + JSON.stringify([wear, lit]) + ')');
  check('RC-8', tower.act === 'away-tower', 'CONTROL: any other need leaves the Tower the press (' + JSON.stringify(tower) + ')');
  /* her pay waits, so something does (playtest loops 4 and 5); not once the day's pays are spent */
  const owed = (paid) => nextOf(two, (a) => { const h = hero(a.slot, { ms: 5 * H }), tally = { held: [{ task: 'sewer_rat_king', hunt: 'millrace_sewer', monster: 'rat_king', place: 1, kills: 5, target: 5, done: true }], recent: [], paid_today: paid, per_day: 3, held_max: 3, weight: null, order: [] };
    return Object.assign({}, h, { read: (k) => (k === 'tally' ? tally : h.read(k)) }); }).text;
  check('RC-8', /Tamsin/.test(owed(0)) && !/Tamsin/.test(owed(3)), 'a finished task of hers is said (' + JSON.stringify([owed(0), owed(3)]) + ')');
  check('RC-8', nextOf(two, () => ({ slot: 0, read: () => null })) === null, 'no stamina said: no line');
}

/* RC-9 */
{
  const list = [line(0, 'Hale', {}), line(1, 'Yeva', {})];
  check('RC-9', leadOf(list[0], true, { rest: false }).act === 'away-carry', 'Carry on while the plan sends a hero who can hunt');
  check('RC-9', leadOf(list[0], true, { rest: true }).act === 'away-ok', 'Rest while every hero is out of stamina, whatever the plan would send for minutes');
  const rest = leadOf(list[0], false, { rest: true });
  check('RC-9', rest.act === 'away-ok' && rest.label === 'Rest', 'Rest while every hero is out of stamina');
  const go = leadOf(list[0], false, { rest: false });
  check('RC-9', go.act === 'away-go' && go.a === list[0], 'else the free hero\'s own next move');
  const busy = leadOf(null, false, { rest: false });
  check('RC-9', busy.act === 'away-ok' && busy.label === 'OK', 'everyone busy: OK');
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
  check('RC-10', said === 'Tasks Completed: the Rat King (+14,100 gp)', 'the three pays after the stamp, once each, summed; the one before it left out (' + said + ')');
  check('RC-10', tallyPaidOf([{ ...line(0, 'H0', {}), at: STAMP }], (a) => cs(a.slot)) === '', 'a pay before the absence is not its news');
  check('RC-10', tallyPaidOf(list, () => ({ slot: 0, read: () => null })) === '', 'no tally section: no line');
}

/* RC-11 */
{
  const k = ALERT_INDEX.tally;
  check('RC-11', !!k && k.merge === 'tally.paid_heroes' && t(k.merge, { count: 4, gold: '18,800 gp' }) === 'Tamsin paid 18,800 gp to 4 heroes.', 'her pays to the party are one toast with the gold summed (' + (k && t(k.merge, { count: 4, gold: '18,800 gp' })) + ')');
  /* her sealed caches are in the party's one line, as each hero's own line names its cache (played 2026-12-23: four heroes got one each and the line said only gold) */
  const paid = (slot, gold, cache) => ({ kind: 'tally', key: 'p' + slot + gold, slot, text: 'x', gold, cache });
  const one = (rows) => shownAlerts({ alerts: { list: () => rows } }).map((r) => r.text).join('|');
  const four = one([0, 1, 2, 3].flatMap((s2) => [paid(s2, 3800, true), paid(s2, 5600, false)]));
  check('RC-11', four === 'Tamsin paid 37,600 gp and 4 Daily Caches to 4 heroes.', 'her caches stand in the party line (' + four + ')');
  const none = one([paid(0, 420, false), paid(1, 420, false)]), solo = one([paid(0, 420, true), paid(1, 420, false)]);
  check('RC-11', none === 'Tamsin paid 840 gp to 2 heroes.' && solo === 'Tamsin paid 840 gp and 1 Daily Cache to 2 heroes.', 'no cache, no word of one; one is one (' + none + ' / ' + solo + ')');
}

/* RC-12 */
{
  const job = (slot, name, f) => ({ slot, key: 'w' + slot, work: 'town:job:j' + slot, facts: Object.assign({ name, gone: 86460000, job: 'Cook Shrimp', left: null, made: null, item: '', xp: null }, f) });
  const day = [job(2, 'Mirela', { job: 'Catch Shrimp', made: 2044, item: 'Raw Shrimp', xp: 35964, trade: 'Fishing' }), job(0, 'Corwen', { made: 292, item: 'Cooked Shrimp', xp: 502, trade: 'Cooking' }),
    job(1, 'Hale', { job: 'Smelt Bronze', left: 7800000 }), job(3, 'Yeva', { job: 'Chop Logs' }), line(4, 'Brask', {})];
  const rows = heroesOf(day.slice(0, 4)).map((r) => [r.name, r.said, r.nums].join(' | '));
  const WANT = ['Corwen | Cook Shrimp. Finished with 292 Cooked Shrimp and 502 Cooking XP. | ', 'Hale | Smelt Bronze. Time Remaining: 2h 10m | ', 'Mirela | Catch Shrimp. Finished with 2,044 Raw Shrimp and 35,964 Fishing XP. | ', 'Yeva | Chop Logs. Finished. | '];
  check('RC-12', JSON.stringify(rows) === JSON.stringify(WANT), 'a hero at a job a row in slot order: made with its trade XP, or its time left (' + JSON.stringify(rows) + ')');
  /* RC-12t THE FAST START (Tyler 2026-12-20): a trade Level the job reached is said on its row */
  const up = heroesOf([job(0, 'Mirela', { job: 'Catch Shrimp', made: 2044, item: 'Raw Shrimp', xp: 35964, trade: 'Fishing', tradeLevel: 12 })])[0].said;
  check('RC-12', up === 'Catch Shrimp. Finished with 2,044 Raw Shrimp and 35,964 Fishing XP. Fishing reached Level 12.', 'a trade Level-up is on the row (' + up + ')');
  const wTbl = tradeXpTable(), lvCs = (lv, xp) => ({ read: (k) => (k === 'trade_jobs' ? { trades: { fishing: { level: lv, xp } }, job: null } : null) });
  check('RC-12', tradeLevelUpOf(lvCs(12, wTbl[11] + 10), 'fishing', 20) === 12 && tradeLevelUpOf(lvCs(12, wTbl[11] + 30), 'fishing', 20) === null && tradeLevelUpOf(lvCs(12, wTbl[11]), 'fishing', 0) === null,
    'a job that crossed into its trade\'s Level says it, one that stayed inside it says nothing');
  check('RC-12', heroesOf(day).length === 5 && heroesOf(day)[4].name === 'Brask' && heroesOf(day)[4].nums === 'Reached Level 9 and earned 1,000 gp.', 'a hunter stands in the same list, with its Levels and gold (' + JSON.stringify(heroesOf(day)[4]) + ')');
  /* RC-12 NOW (playtest loop 21): a card raised before the return's last settle reads the Level the hero holds now, not its own */
  const late = heroesOf([day[4]], () => ({ ended: false, level: 10 }))[0];
  check('RC-12', late.nums === 'Reached Level 10 and earned 1,000 gp.', 'the card reads the Level now (' + JSON.stringify(late) + ')');
  const span = (...g) => oneSpanOf(g.map((gone) => ({ facts: { gone } })));
  check('RC-12', JSON.stringify([span(86460000, 86430000), span(44160000, 43980000), span(37380000, 1800000), span(1800000), span()]) === '[86460000,44160000,1800000,1800000,0]',
    'one head for the party: the span they share (stamps one pace apart are one), else the player\'s own, the shortest');
}

/* RC-13 */
{
  const slot = (id) => ({ action: { type: 'consume', id }, conditions: [], join: 'and', usable: true });
  const bar = (ids) => ({ preset: 0, presets: [], slots: ids.map(slot), store: [{ id: 'salted_shrimp', kind: 'heal', heals: 72, price: 4 }] });
  const heroAt = (inv, ids = ['cooked_shrimp', 'salted_shrimp']) => {
    const sec = { hunt_settings: bar(ids), inventory: inv, bank: {}, now: '2026-12-07T10:00:00.000Z' };
    return { slot: 0, read: (k) => sec[k], record: { residue: {} }, serverNow: () => Date.parse('2026-12-07T10:00:00.000Z') };
  };
  const cook = jobRecipes().find((r) => r.trade === 'cooking' && r.face === 'cooked_shrimp' && r.inputs.shrimp > 0);
  check('RC-13', !!cook, 'CONTROL: the catalogue has a Cook job that turns Raw Shrimp into Cooked Shrimp (' + (cook && cook.id) + ')');
  const out = heroAt({ shrimp: 292 }), next = cookNextOf(out);
  check('RC-13', !!next && next.job === cook.id && next.raw === 'shrimp' && next.n === 292 && next.store === 'salted_shrimp',
    'the bar buys Salted Shrimp, 292 Raw Shrimp in the bag: Cook that job (' + JSON.stringify(next) + ')');
  const link = next ? cookLink(next) : null;
  check('RC-13', !!link && link.words === 'Cook 292 Raw Shrimp' && link.target && link.target.win === 'skills-trade' && link.target.find === cook.id,
    'its press reads Cook 292 Raw Shrimp and opens Work on the job (' + JSON.stringify(link) + ')');
  check('RC-13', t('away.cook_why', { name: 'Pellow', item: 'Salted Shrimp' }) === 'Pellow has no cooked food, so hunts buy Salted Shrimp.', 'the line it stands on says why, then what the hunts buy');
  check('RC-13', cookNextOf(heroAt({ shrimp: 292, cooked_shrimp: 5 })) === null, 'own food left on the bar: no line');
  check('RC-13', cookNextOf(heroAt({ shrimp: 292, cooked_shrimp: 5 }, ['salted_shrimp'])) === null, 'own food idle beside the bar (its own put-on-the-bar line): no line');
  check('RC-13', cookNextOf(heroAt({ shrimp: cook.inputs.shrimp - 1 })) === null || cook.inputs.shrimp === 1, 'raw short of one try: no line');
  check('RC-13', cookNextOf(heroAt({ shrimp: 292 }, ['cooked_shrimp'])) === null, 'no store food on the bar: no line');
  check('RC-13', cookNextOf(heroAt({})) === null, 'no raw food: no line');
  const html = renderAway();
  check('RC-13', /class="haway-cook" hidden><span><\/span><button type="button" class="hh-tool is-link" data-hs-act="away-cook">/.test(html)
    && html.indexOf('haway-cook') > html.indexOf('haway-each'), 'the card holds the Cook line and its press under Details');
  const food = supplyWords(settingsOf(out), out, [{ id: 'shrimp', qty: 292 }]).lines.find((l) => l.id === 'food');
  check('RC-13', !!food && food.cook === cook.id && /Salted Shrimp \(4 gp\)\. Cook 292 Raw Shrimp in Work$/.test(food.text), 'Before you go\'s food line says it too (' + (food && food.text) + ')');
}

/* RC-14 */
{
  const { createAlertCenter } = await import('../src/shell/alerts.js');
  const cs = { slot: 0, status: 'live', clock: 0, subs: new Set(), record: { version: 1, residue: {} }, now() { return this.clock; }, serverNow() { return this.clock; },
    sections: { name: 'Hale', state: { active_kind: 'idle' }, inventory: {}, talents: ruled(1) }, read(k) { return this.sections[k]; },
    setResidue(f, v) { this.record = { version: 1, residue: Object.assign({}, this.record.residue, { [f]: v }) }; return true; },
    subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }, flushResidue: async () => {}, load: async () => {} };
  const centre = createAlertCenter({ viewed: 0, character: () => cs, characters: () => [cs], subscribe: () => () => {}, server: { rpc: async () => ({ ok: false }) } },
    { track: () => {}, clock: () => 0 });
  const say = async () => { for (const fn of cs.subs) fn(cs, 'changed'); for (let k = 0; k < 6; k++) await new Promise((r) => setTimeout(r, 0)); };
  const lines = () => centre.list().filter((a) => a.kind === 'talent').map((a) => a.text);
  const road = roadOf(FIRST_ROAD.destruction).n;
  await say(); await say();
  cs.sections = { ...cs.sections, talents: ruled(2) }; await say();
  check('RC-14', JSON.stringify(lines()) === '["Hale: Auto-Allocate spent 1 Talent Point (' + road + ')."]', 'the first Level in view is told (' + JSON.stringify(lines()) + ')');
  cs.sections = { ...cs.sections, talents: ruled(3) }; await say();
  cs.sections = { ...cs.sections, talents: ruled(4) }; await say();
  check('RC-14', JSON.stringify(lines()) === '["Hale: Auto-Allocate spent 3 Talent Points (The Hearth, ' + road + ')."]', 'three Levels stand as one line counting all three (' + JSON.stringify(lines()) + ')');
  for (const a of centre.list().filter((x) => x.kind === 'talent')) centre.dismiss(a.key);
  cs.sections = { ...cs.sections, talents: ruled(5) }; await say();
  check('RC-14', JSON.stringify(lines()) === '["Hale: Auto-Allocate spent 1 Talent Point (The Hearth)."]', 'after the line is closed the next Level is told alone (' + JSON.stringify(lines()) + ')');
  centre.destroy();
}

/* RC-15 */
{
  /* Orla, Level 20, wears a Bronze Platebody: another one is no find for her, the Iron one is her upgrade (../src/shell/loot-for.js lootFor,
     the Equip upgrades read), the Grate-Iron Sliver a valuable that sells high */
  const sec = { name: 'Orla', equipment: { body: 'bronze_platebody', weapon: 'bronze_sword' }, level: { xp: 1, level: 20, into: 0, need: 100 }, skills: {} };
  const orla = { slot: 0, status: 'ready', read: (k) => sec[k], record: { residue: {} } };
  const useOf = (id) => lootFor([orla], id);
  const of = (finds) => bestOf([line(0, 'Orla', { best: finds[0], finds })], () => [], useOf);
  const copy = of(['bronze_platebody']);
  check('RC-15', copy === null, 'a copy of what the heroes wear is no Best find: the line is left out (' + JSON.stringify(copy && copy.id) + ')');
  const up = of(['crown_shard', 'bronze_platebody', 'iron_platebody']);
  check('RC-15', !!up && up.id === 'iron_platebody' && !!up.use && up.use.verdict === 'upgrade' && lootForWords(up.use) === 'Upgrade for Orla',
    'a hero\'s upgrade leads, over a dearer valuable (' + JSON.stringify(up && [up.id, up.use && lootForWords(up.use)]) + ')');
  const sells = of(['bronze_platebody', 'crown_shard']);
  check('RC-15', !!sells && sells.id === 'crown_shard' && sells.use === null, 'with no use, a valuable that sells high (' + JSON.stringify(sells && sells.id) + ')');
  const rare = { id: 'p9', base: 'bronze_helm', rarity: 'rare', traits: [{ id: 'keen', rank: 1 }] };
  const piece = bestOf([line(0, 'Orla', { best: 'iron_platebody', finds: ['iron_platebody'] })], () => [rare], useOf);
  check('RC-15', !!piece && piece.piece === rare, 'a Trait piece still leads (CONTROL)');
}

/* RC-16 */
{
  /* RC-16b A HUNT, THEN THE YARD THAT TOOK OVER (v0.3.38-to-v0.3.40 player check): the row says the yard, and the purse's loss names the
     fee, never "Supplies cost 129,127 gp more than the loot paid" when nearly all of it was the yard's */
  {
    const took = { slot: 0, key: 'k0', facts: { name: 'Yardley', place: 'Training Melee', lvFrom: 9, lvTo: 9, gold: -129127, yard: 120000, tookOver: true } };
    const [row] = heroesOf([took], () => ({ ended: false, training: true }));
    check('RC-16', row.said === 'Training Melee.' && row.nums === 'Supplies cost 9,127 gp more than the loot paid. Training cost 120,000 gp.',
      'a hunt the yard took over: ' + JSON.stringify(row));
    const [own2] = heroesOf([{ slot: 0, key: 'k0', facts: Object.assign({}, took.facts, { yard: 0, place: 'Mill Cellar', tookOver: false }) }], () => ({ ended: false, training: false }));
    const [all] = heroesOf([{ slot: 0, key: 'k0', facts: Object.assign({}, took.facts, { gold: -1700, yard: 1700 }) }], () => ({ ended: false, training: true }));
    check('RC-16', all.nums === 'Training cost 1,700 gp.', 'the whole loss the yard\'s: the fee alone (' + all.nums + ')');
    check('RC-16', own2.nums === 'Supplies cost 129,127 gp more than the loot paid.', 'CONTROL: no yard, the supplies line (' + own2.nums + ')');
  }
  /* Pellow trained Melee at the yard for three hours; the fourth cost 1,500 gp over a purse of 1,038 (the live rows), and the 300 gp reserve played no part; three heroes are hours into a job */
  const yard = (o = {}) => {
    const sec = { hunt: { session_id: 's0', hunt_id: 'training_yard_melee', ended: o.ended !== false, session: { end_reason: 'gold_out' } }, stamina: { ms: o.ms ?? 12 * H, at: '2026-12-07T10:00:00.000Z', max_ms: 12 * H, hunting: false },
      hunt_settings: { gold_floor: o.floor ?? 300 }, state: { gold: o.gold ?? 1038 }, training: { skills: ['melee'], quotes: [{ skill: 'melee', level: 10, fee_h: 1500, xp_h: 30000 }] } };
    return { slot: 0, read: (k) => sec[k], record: { residue: {} }, serverNow: () => Date.parse('2026-12-07T10:00:00.000Z') };
  };
  const pellow = line(0, 'Pellow', { lvFrom: 10, lvTo: 10, gold: null, place: 'Training Melee', train: { skill: 'melee', from: 8, to: 10, xp: 60000 } }, { ended: true, said: '' });
  const at = (slot, name, job) => ({ slot, key: 'w' + slot, still: true, work: 'town:job:j' + slot, facts: { name, job, left: 23220000 } });
  const list = [pellow, at(1, 'Shoota', 'Mine Copper Ore'), at(2, 'McGavin', 'Chop Normal Logs')];
  const own = (cs) => (a) => (a.slot === 0 ? cs : null);
  const head = endedLineOf(list, own(yard()));
  check('RC-16', head === 'Pellow stopped training. There wasn\'t enough gold for the next hour at the yard.', 'the one reason, never the reserve, which the yard does not read (' + head + ')');
  check('RC-16', endedLineOf(list, own(yard({ floor: 0 }))) === 'Pellow stopped training. There wasn\'t enough gold for the next hour at the yard.', 'no reserve set: the same words');
  check('RC-16', endedLineOf([hero(0) && line(0, 'Hale', {})], () => Object.assign(hero(0, { reason: 'gold_out', ms: 12 * H }), { read: ((r) => (k) => (k === 'hunt_settings' ? { gold_floor: 300 } : r(k)))(hero(0, { reason: 'gold_out', ms: 12 * H }).read) })) === 'Hale stopped hunting. Gold Reserve of 300 gp reached.', 'CONTROL: the store does stop at the reserve: a hunt names it');
  const hunted = hero(0, { reason: 'gold_out', ms: 12 * H });
  check('RC-16', endedLineOf([pellow], own(hunted)) === 'Pellow stopped hunting. There wasn\'t enough gold for more supplies.', 'CONTROL: a hunt that ran dry is still a hunt');
  const rows = heroesOf(list, (a) => (a.slot === 0 ? { training: true, ended: true } : null)).map((r) => r.name + ' | ' + r.said + ' | ' + r.nums);
  check('RC-16', JSON.stringify(rows) === JSON.stringify(['Pellow | In town. | Reached Melee 10.', 'Shoota | Mine Copper Ore. Time Remaining: 6h 27m | ', 'McGavin | Chop Normal Logs. Time Remaining: 6h 27m | ']), 'what each hero is doing now (' + JSON.stringify(rows) + ')');
  const nums = (f) => heroesOf([line(0, 'Hale', f)])[0].nums;
  const says = [nums({ lvTo: 5, gold: 200 }), nums({ lvTo: 4, gold: -300 }), nums({ lvTo: 5, gold: null }), nums({ lvTo: 5, gold: null, train: { skill: 'melee', from: 8, to: 8, xp: 900 } })];
  check('RC-16', JSON.stringify(says) === JSON.stringify(['Earned 200 gp.', 'Dropped to Level 4. Supplies cost 300 gp more than the loot paid.', '', 'Earned 900 Melee XP.']), 'what the absence changed, a sentence of two numbers at most (' + JSON.stringify(says) + ')');
  const next = nextOf(list, own(yard()));
  check('RC-16', next.text === 'The next hour of training costs 1,500 gp and you have 1,038 gp. A hunt earns the rest.', 'the next step, and why (' + next.text + ')');
  const go = (cs) => { const b = awayBlockOf(cs, pellow); return b.go + ':' + b.label; };
  check('RC-16', go(yard()) === 'hunts:Pick a hunt', 'the yard wants 1,500 gp and 1,038 are there: a hunt, never Train again (' + go(yard()) + ')');
  check('RC-16', go(yard({ gold: 1600 })) === 'train:Train Again', '1,600 gp pays the next hour whatever the reserve: Train again');
  check('RC-16', go(yard({ gold: 5000 })) === 'train:Train Again' && !shortOfGold(pellow, yard({ gold: 5000 })), 'CONTROL: the gold is there again: Train again (' + go(yard({ gold: 5000 })) + ')');
  check('RC-16', freeLineOf([at(0, 'Shoota', 'x'), Object.assign({}, pellow, { slot: 1 })], (a) => (a.slot === 1 ? yard() : null)).facts.name === 'Pellow', 'the press is the free hero\'s, never the first slot\'s running job');
  const jobs = [at(1, 'Shoota', 'x'), at(2, 'McGavin', 'y')];
  check('RC-16', freeLineOf(jobs, () => null) === null && nextOf(jobs, () => null).text === 'All heroes are busy.', 'everyone at work: nothing to do, said');
}

/* RC-17 THE RETURN CARD'S NEXT HUNT WHILE THE PARTY STILL HUNTS (critic iron-play P2-16: "Hunting Time  None" in the warning color beside four
   heroes with over 4 h of stamina): the rows are the hunt on now, its time the least stamina among the hunters, the first of them out named */
{
  const { nextHuntOf } = await import('../src/shell/windows/away-iron.js');
  const hunting = [{ name: 'Brannoch', ms: 4.3 * H, busy: 'hunt' }, { name: 'Yeva', ms: 4.2 * H, busy: 'hunt' }, { name: 'Joss', ms: 4.4 * H, busy: 'hunt' }];
  const n = nextHuntOf(hunting);
  check('RC-17', n.now === true && n.timeMs === 4.2 * H && n.first === 'Yeva', 'every hero hunting: the hunt on now, 4.2 h, Yeva first out (' + JSON.stringify([n.now, n.timeMs, n.first]) + ')');
  check('RC-17', n.rows.every((r) => r.st === 'busy'), 'each hunter still reads Hunting');
  const yard = nextHuntOf(hunting.map((h, i) => ({ ...h, training: i === 1 }))).rows.map((r) => r.name + ' ' + r.st).join(', ');
  check('RC-17', yard === 'Yeva train, Brannoch busy, Joss busy', 'a hero at the Training Yard reads Training, never Hunting (' + yard + ')');
  const home = nextHuntOf(hunting.map((h) => ({ ...h, busy: '' })));
  check('RC-17', home.now === false && home.first === 'Yeva' && home.timeMs === 4.2 * H, 'CONTROL: all home, the next hunt as before');
  const spent = nextHuntOf([{ name: 'Brannoch', ms: 0, busy: '' }, { name: 'Yeva', ms: 1000, busy: '' }]);
  check('RC-17', spent.timeMs === null && !spent.now, 'CONTROL: nobody with stamina to go reads None (the warning stays for that)');
  /* played 2026-12-23: the stamina ended the hunt and the server sent the hero to work, and the table said In Town */
  const { stateWordOf } = await import('../src/shell/windows/away-iron.js');
  const back = line(0, 'Hale', { hunt: 'meadowbrook_thicket' }, { ended: true, said: '' }), base = hero(0, { reason: 'stamina', ms: 0 });
  const job = { id: 'j0', recipe: 'ore_b0', name: 'Mine Copper Ore', count: 2, started_at: '2026-12-07T09:09:00.000Z', ends_at: '2026-12-07T13:09:00.000Z', due: false };
  const home2 = (j) => Object.assign({}, base, { read: (k) => (k === 'trade_jobs' ? { trades: {}, job: j } : base.read(k)), record: { residue: {} } });
  check('RC-17', stateWordOf(home2(job), back) === t('away.ir_st_work'), 'a hero sent to work reads Working (' + stateWordOf(home2(job), back) + ')');
  check('RC-17', stateWordOf(home2(null), back) === t('away.ir_st_town'), 'CONTROL: no job, In Town (' + stateWordOf(home2(null), back) + ')');
}

/* RC-18 A BURNING TOWER CLIMB OF THE ABSENCE (play-test 2026-12-23, a first climb to Floor 69): its floors, reward and keys, never a loss */
{
  const sid = (n) => '00000000-0000-4000-8000-00000000000' + n;
  const climber = (n, last) => ({ slot: n, read: (k) => (k === 'tower' ? { hunt: TOWER_RULES.hunt, best_floor: 69,
    rules: { room_size: 1, landing_every: 10, floor_limit_ms: 1000, landing_limit_ms: 1000, floor_top: 200 },
    chest: { keys: [{ key: 'bronze', item: 'bronze_key', name: 'Bronze Key', from: 10, held: { bag: 3, storage: 0, ring: 0 } }] },
    last: Object.assign({ session: sid(n), start: 1, top: 69, floors: 69, end_reason: 'died', ended_at: '2026-12-07T10:00:00.000Z', first_gold: 0,
      keys: [{ landing: 40, key: 'bronze' }, { landing: 50, key: 'bronze' }, { landing: 60, key: 'bronze' }] }, last) } : undefined) });
  const list = [0, 1].map((n) => line(n, ['Hale', 'Yeva'][n], { lvFrom: 28, lvTo: 28 + n, gold: -784 }, { session: sid(n) }));
  const cs = [climber(0, { first_gold: 81400 }), climber(1)], own = (a) => cs[a.slot];
  const nums = heroesOf(list, () => null, own).map((r) => r.nums);
  check('RC-18', nums[0] === 'Floors cleared: 1 to 69. First-clear reward: 81,400 gp. Keys earned: Bronze Key x3.', 'the climb in its own numbers (' + nums[0] + ')');
  check('RC-18', nums[1] === 'Reached Level 29. Floors cleared: 1 to 69. Keys earned: Bronze Key x3.', 'a Level it gained, and no reward it was not paid (' + nums[1] + ')');
  check('RC-18', resultsOf(list, own).total === null, 'no party total, which leaves the reward out');
  const away = list.map((a) => ({ ...a, kind: 'away' })), ctxOf = (peers) => ({ alerts: { list: () => away }, peers: () => peers });
  const others = othersOf(ctxOf(cs), [1]).map((r) => r.said).join();
  check('RC-20', others === nums[0], 'the Hunt Report tells another hero\'s climb in its own numbers (' + others + ')');
  const doc = (ui) => ({ doc: { documentElement: { getAttribute: () => ui } } });
  const mixed = [line(0, 'Hale', {}), line(1, 'Yeva', {}, { session: sid(1) }), line(2, 'Sabe', { train: { skill: 'melee', xp: 900 } }), Object.assign(line(3, 'Orla', { job: 'Mine Copper Ore', left: H }), { work: 'job' })];
  const kept = (ui, l) => rowsShown(doc(ui), l, heroesOf(l, () => null, (a) => (a.slot === 1 ? cs[1] : null))).map((r) => r.slot).join();
  check('RC-21', kept('iron', mixed) === '1,2,3' && kept('iron', mixed.slice(0, 2)) === '1' && kept('iron', mixed.slice(0, 1)) === '', 'the climb, the training session and the job keep their lines beside the table, the hunt none (' + kept('iron', mixed) + ')');
  check('RC-21', kept(null, mixed) === '0,1,2,3' && kept('iron', mixed.slice(3)) === '3', 'CONTROL: the old look, and a card with no table, draw every hero');
  const older = [climber(0, { session: sid(5) }), climber(1, { session: sid(6) })], hunts = (a) => older[a.slot];
  check('RC-18', heroesOf(list, () => null, hunts)[0].nums === 'Supplies cost 784 gp more than the loot paid.' && resultsOf(list, hunts).total.gold === -1568, 'CONTROL: a hunt after an older climb says its gold');
}

/* RC-19 */
{
  const sent = (slot, o = {}) => {
    const h = hero(slot, { reason: slot === 3 ? 'stamina' : 'party_member_left', ms: slot === 3 ? 0 : 6 * H });
    const job = o.job === null ? null : { id: 'j' + slot, recipe: 'ore_b0', name: 'Mine Copper Ore', count: 2, started_at: '2026-12-07T09:09:00.000Z', ends_at: '2026-12-07T13:09:00.000Z', due: o.due === true };
    return Object.assign({}, h, { read: (k) => (k === 'trade_jobs' ? { trades: {}, job } : k === 'state' ? { active_kind: 'idle' } : h.read(k)), record: { residue: {} } });
  };
  const list = ['Hale', 'Yeva', 'Sabe', 'Orla'].map((n, i) => line(i, n, { lvTo: 5, hunt: 'meadowbrook_thicket' }, { ended: true, said: '' }));
  const all = [0, 1, 2, 3].map((n) => sent(n)), own = (a) => all[a.slot], ended = () => ({ ended: true, training: false });
  const rows = heroesOf(list, ended, own).map((r) => r.said + ' | ' + r.nums);
  check('RC-19', rows.every((r) => r === 'Mine Copper Ore. Time Remaining: 3h 9m | Earned 1,000 gp.'), 'each hero\'s row says its job and what the hunt earned (' + rows[0] + ')');
  const worked = othersOf({ alerts: { list: () => list.map((a) => ({ ...a, kind: 'away' })) }, peers: () => all }, [1, 2, 3]).map((r) => r.said).join();
  check('RC-20', worked === 'Mine Copper Ore. Time Remaining: 3h 9m. Earned 1,000 gp.', 'the Hunt Report says another hero\'s job (' + worked + ')');
  const stood = sent(4, { job: null }), named = othersOf({ alerts: { list: () => [] }, peers: () => [all[0], Object.assign({}, stood, { character: { name: 'Wynn' } })] }, [0, 1, 2, 3]);
  check('RC-24', named.length === 1 && named[0].slot === 4 && named[0].said === 'Idle' && !othersOf({ alerts: { list: () => [] }, peers: () => [sent(4)] }, [0]).length, 'a hero left in town with nothing to do is named, one at a job is not (' + JSON.stringify(named) + ')');
  const next = nextOf(list, own);
  check('RC-19', freeLineOf(list, own) === null && !!next && next.text === 'All heroes are busy.', 'nobody is free to hunt (' + JSON.stringify(next) + ')');
  const at = (cs) => { const b = awayBlockOf(cs, list[cs.slot]); return b.go + ':' + b.label + ':' + b.summary + ':' + (b.rest !== null); };
  check('RC-19', [all[0], all[3]].every((x) => at(x) === 'summary:' + t('away.card_summary') + ':true:false'), 'its press is the Hunt Summary, never a hunt the job refuses nor another job (' + at(all[0]) + ', ' + at(all[3]) + ')');
  const due = heroesOf(list, ended, () => sent(0, { due: true }))[0].said;
  check('RC-19', due === 'Mine Copper Ore. Finished.', 'a job past its end (' + due + ')');
  const short = (a) => (a.slot === 1 ? sent(1, { job: null }) : all[a.slot]), one = nextOf(list, short);
  check('RC-19', heroesOf(list, ended, short)[1].said === 'In town.' && freeLineOf(list, short).slot === 1 && one.text === 'Yeva has stamina to hunt for 6h.', 'one found no job: in town, and the next step is that hero\'s alone (' + JSON.stringify(one) + ')');
  const tally = { held: [{ task: 'sewer_rat_king', hunt: 'millrace_sewer', monster: 'rat_king', place: 1, kills: 5, target: 5, done: true }], recent: [], paid_today: 0, per_day: 3, held_max: 3, weight: null, order: [] };
  const owed = nextOf(list, (a) => Object.assign({}, all[a.slot], { read: (k) => (k === 'tally' ? tally : all[a.slot].read(k)) })).text;
  check('RC-19', owed === next.text, 'at work, no hunt to leave for Tamsin\'s pay (' + owed + ')');
  const none = (a) => sent(a.slot, { job: null }), some = nextOf(list, none);
  check('RC-19', some.text === 'Heroes with Stamina: 3/4' && at(none(list[0])) === 'again:' + t('controls.hunt_again') + ':true:false', 'CONTROL: no job, the hunt again (' + JSON.stringify(some) + ', ' + at(none(list[0])) + ')');
}

/* RC-22 PLAYED THROUGH THE SCREENS 2026-12-24: what the card and the windows beside it said to a party of four */
{
  const { nextHuntOf } = await import('../src/shell/windows/away-iron.js');
  const { heroTitle } = await import('../src/shell/hero-title.js');
  const { daySpent } = await import('../src/session/trade-sections.js');
  const { wornFor } = await import('../src/shell/windows/report-stage.js');
  const { targetOf } = await import('../src/shell/goto.js');
  const four = (ms) => ['Aldric', 'Rowan', 'Maela', 'Corin'].map((name, i) => ({ name, ms: ms[i], busy: '' }));
  const even = nextHuntOf(four([12 * H, 12 * H, 12 * H, 12 * H])), one = nextHuntOf(four([12 * H, 5 * H, 12 * H, 12 * H]));
  check('RC-22', !even.first && even.timeMs === 12 * H, 'the same time left on every hero: nobody is First to Return (' + JSON.stringify([even.first, even.timeMs]) + ')');
  check('RC-22', one.first === 'Rowan' && one.timeMs === 5 * H, 'CONTROL: the one with less is');
  /* the day's Work Time gone, stamina full: the main button is Hunts, never a job the server refuses */
  const day = (left) => (a) => { const h = hero(a.slot, { reason: 'stamina', ms: 0 }), own = hero(a.slot, { reason: 'left', ms: a.slot ? 11 * H : 0 }), sec = { work_day: { cap_ms: 10 * H, today_ms: 10 * H - left, left_ms: left, premium: false }, trade_jobs: { active: true, job: null } };
    return Object.assign(h, { read: (k) => sec[k] || own.read(k) }); };
  const list = [line(0, 'Hale', {}), line(1, 'Yeva', {})], all = [day(0)(list[0]), day(0)(list[1])], work = [{ slot: 0, key: 'w0', work: 'town:job:j0', facts: { name: 'Hale', job: 'x' } }, { slot: 1, key: 'w1', work: 'town:job:j1', facts: { name: 'Yeva', job: 'x' } }];
  const at = (heroes) => { const n = nextOf(work, (a) => heroes[a.slot]), l = leadOf(work[0], false, n); return [l.act, l.slot, l.label].join(); };
  check('RC-22', at(all) === 'away-hunts,1,Choose Hunting Ground', 'no Work Time left: Hunts, on the hero who can hunt (' + at(all) + ')');
  check('RC-22', at([day(6 * H)(list[0]), day(6 * H)(list[1])]) === 'away-go,,', 'CONTROL: Work Time left, a job (' + at([day(6 * H)(list[0]), day(6 * H)(list[1])]) + ')');
  check('RC-22', daySpent(all[0], 0) && !daySpent(day(60000)(list[0]), 0) && !daySpent({ read: () => null }, 0), 'Work Time is gone under a minute, and never with no work day');
  /* whose settings */
  const cs = { slot: 0, read: (k) => (k === 'name' ? 'Aldric' : null), sections: { name: 'Aldric' } }, ctx = (n) => ({ character: cs, peers: () => Array(n).fill(cs) });
  check('RC-22', heroTitle(ctx(4), 'Training') === 'Training · Aldric' && heroTitle(ctx(1), 'Training') === 'Training', 'a hero\'s own window names it, unless it is the only one (' + JSON.stringify([heroTitle(ctx(4), 'Training'), heroTitle(ctx(1), 'Training')]) + ')');
  const piece = { id: 'p1', base: 'iron_platelegs', rarity: 'rare', traits: [] }, far = { slot: 1, read: () => null }, row = { slot: 'legs', worn: { id: 'bronze_platelegs', piece: null } };
  check('RC-22', wornFor(far, piece, { row }) === 'bronze_platelegs' && wornFor(far, piece, { row: { slot: 'legs', worn: null } }) === null, 'a hero hunting off screen: the Hunt Report shows the legs its verdict read, and Empty only when bare');
  /* the same ten hours made 20,878 shrimp for one hero and 149 logs for another: the count says its worth at the Shop, nothing where the Shop does not buy */
  const { madeWords } = await import('../src/shell/job-words.js');
  const shop = { read: (k) => (k === 'shop' ? { offers: [], bids: { log: 268, cooked_shrimp: 2 } } : null) }, made = [madeWords(shop, 'log', 149), madeWords(shop, 'cooked_shrimp', 20878), madeWords(shop, 'raw_shrimp', 3), madeWords({ read: () => null }, 'log', 149)];
  check('RC-22', made[0].endsWith(' (39,932 gp)') && made[1] === 'Cooked Shrimp (41,756 gp)' && !/\(/.test(made[2] + made[3]), 'the goods a job made carry their Shop value (' + JSON.stringify(made) + ')');
  /* a climb over and read before the player left leads nothing over the jobs that finished since; alone, its end is still the headline; and it names no hunting ground */
  const night = line(3, 'Brannoc', { idle: true }), fell = () => hero(3, { reason: 'died', hunt: TOWER_RULES.hunt }), jobs = [{ slot: 0, key: 'w0', work: 'town:job:j0', facts: { name: 'Hale', job: 'x' } }, night];
  check('RC-22', endedLineOf(jobs, fell) === '' && /Brannoc|Knocked out/.test(endedLineOf([night], fell)), 'old news over finished jobs (' + JSON.stringify([endedLineOf(jobs, fell), endedLineOf([night], fell)]) + ')');
  const { climbOf } = await import('../src/shell/away-party.js'), { heroesFor } = await import('../src/shell/windows/away-iron.js');
  const climb = '00000000-0000-4000-8000-000000000009', ran = { slot: 3, read: (k) => (k === 'tower' ? { hunt: TOWER_RULES.hunt, best_floor: 44, rules: { room_size: 1, landing_every: 10, floor_limit_ms: 1000, landing_limit_ms: 1000, floor_top: 200 }, chest: { keys: [] },
    last: { session: climb, start: 1, top: 44, floors: 44, end_reason: 'died', ended_at: '2026-12-07T10:00:00.000Z', first_gold: 0, keys: [] } } : undefined) };
  check('RC-22', climbOf({ ...night, session: climb }, ran) === null && climbOf(line(3, 'Brannoc', {}, { session: climb }), ran) !== null, 'the floors of a climb already read are told again');
  const seen = heroesFor({ peers: () => [fell()], character: fell(), account: { characters: () => [fell()] } }, [night]).map((h) => h.hunt), ground = heroesFor({ peers: () => [hero(3, { reason: 'stamina' })], character: hero(3, {}), account: { characters: () => [] } }, [night]).map((h) => h.hunt);
  check('RC-22', seen[0] === null && ground[0] === 'meadowbrook_thicket', 'the next hunt names ' + JSON.stringify([seen, ground]));
  check('RC-22', targetOf({ kind: 'house', tab: 'works' }).tab === 'works' && targetOf({ kind: 'house' }).tab === null, 'the Hall Works offer opens the House on Hall Works');
}

/* RC-25 THE WORK QUEUE ON THE RETURN (review 2026-12-31: three jobs came back as "Cook Shrimp. Finished.", and the next day's return told the day before's, "Away 23h 4m"):
   every job of the absence is a row, the newest with the server's own result, an earlier one with what was ordered; a job the player starts ends the card. */
{
  const { workStampOf, awayWorkLineOf, newWorkSince } = await import('../src/shell/away-work.js');
  const { pinStands, awayLineNow } = await import('../src/shell/away-recap.js');
  const { sanitizeResidueField } = await import('../src/session/residue.js');
  const NOW = Date.parse('2026-12-30T12:00:00.000Z'), iso = (ms) => new Date(ms).toISOString(), uid = (n) => '00000000-0000-4000-8000-00000000000' + n;
  const jobs = jobRecipes(), pick = (face) => jobs.find((j) => j.face === face), shrimp = pick('cooked_shrimp'), raw = pick('shrimp'), log = pick('normal_log');
  const at = (now, o) => { const sec = { name: 'Lena', trade_jobs: { active: true, trades: o.trades || { cooking: { xp: 10, level: 1 }, fishing: { xp: 10, level: 1 }, woodcutting: { xp: 10, level: 1 } },
    job: o.job ? { id: o.job[0], recipe: o.job[1].id, name: o.job[1].name, count: 1, amount: o.job[2], started_at: iso(o.job[3]), ends_at: iso(o.job[3] + 2 * H), face: o.job[1].face, trade: o.job[1].trade } : null },
    job_queue: { max: 3, jobs: (o.queue || []).map(([id, r, n]) => ({ id, recipe: r.id, amount: n })), last: o.last || null } };
    return { slot: 0, sections: sec, read: (k) => sec[k], serverNow: () => now }; };
  const left = at(NOW, { job: [uid(1), shrimp, 100, NOW - 1000], queue: [[uid(2), log, 7], [uid(3), raw, 500]] }), kept = sanitizeResidueField('awaySeen', workStampOf(left));
  const told = (cs, last) => { const a = awayWorkLineOf(cs, kept, () => '10h', last); return { a, rows: heroesOf([Object.assign({ slot: 0, key: 'k0' }, a)]).map((r) => [r.name, r.said].join('|')) }; };
  const back = NOW + 10 * H, newest = { id: uid(9), recipe: raw.id, trade: 'fishing', name: raw.name, face: 'shrimp', settledAt: back - H, plain: 500, fine: 0, master: 0, xp: 900 };
  const all = at(back, { trades: { cooking: { xp: 900, level: 3 }, fishing: { xp: 900, level: 2 }, woodcutting: { xp: 11, level: 1 } } });
  const wait = told(all, null), done = told(all, newest);
  check('RC-25', JSON.stringify(done.rows) === JSON.stringify(['Lena|Cook Shrimp. Finished. Ordered: Cooked Shrimp x100. Cooking reached Level 3.', '|' + log.name + '. Finished. Ordered: Normal Log x7.', '|' + raw.name + '. Finished with 500 Raw Shrimp and 900 Fishing XP. Fishing reached Level 2.']),
    'every job of the queue is a row with its goods (' + JSON.stringify(done.rows) + ')');
  /* H2: the last job had materials for part of its order, and the row says so */
  const part = told(all, { ...newest, plain: 220, xp: 400 }).rows;
  check('RC-25', /Finished with 220 of 500 Raw Shrimp/.test(part[2]), 'a job short of its order says what was asked (' + part[2] + ')');
  check('RC-25', typeof wait.a.askJob === 'function' && wait.a.askJob(newest) && !wait.a.askJob({ ...newest, settledAt: NOW - H }) && done.a.askJob === null, 'the newest job\'s result is asked for, never one from before the player left');
  const mid = told(at(back, { job: [uid(8), log, 7, back - H], queue: [[uid(3), raw, 500]] }), null).rows;
  check('RC-25', mid.length === 2 && /Time Remaining: 1h/.test(mid[1]), 'the queued job running now says its time left, one still waiting says nothing (' + JSON.stringify(mid) + ')');
  const skipped = told(at(back, { last: { state: 'waited', at: iso(back - H), skipped: [{ recipe: log.id, amount: 7, why: 'short_inputs' }, { recipe: raw.id, amount: 500, why: 'short_inputs' }] } }), null).rows;
  check('RC-25', skipped.length === 1, 'a job the server left out was not worked (' + JSON.stringify(skipped) + ')');
  /* the next day: a job the player started reads the card, one the server took off the queue does not */
  const pin = { ...kept, o: 1 }, own = at(back + H, { job: [uid(7), shrimp, 100, back + H - 1000] }), queued = at(back, { job: [uid(8), log, 7, back - H], queue: [], last: { state: 'started', at: iso(back - H - 30000), recipe: log.id, amount: 7 } });
  check('RC-25', newWorkSince(own, pin) && !pinStands(own, pin) && awayLineNow(own, done.a) === null, 'a job the player started after coming back ends the card and its stamp');
  check('RC-25', !newWorkSince(queued, pin) && pinStands(queued, pin) && !newWorkSince(left, pin), 'CONTROL: a job off the queue, and the stamped one, keep it');
}

if (fails) { console.log('return-card: ' + fails + ' red'); process.exit(1); }
console.log('return-card: green');
