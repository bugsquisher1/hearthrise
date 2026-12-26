#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/party-one-unit-pure.mjs — A PARTY READS AS ONE UNIT (Tyler's playtest 2026-12-07: "it's not obvious to me here that i'm in a party").
//
//   node tests/party-one-unit-pure.mjs            the rules
//   node tests/party-one-unit-pure.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | A party reads as one unit (the top bar's frame, the town formation, one end line, the party's summary rows)
// ci-run: node tests/party-one-unit-pure.mjs
// ci-run: node tools/mutant-gate.mjs node tests/party-one-unit-pure.mjs --mutate
//
// mutant-anchors: src/app/party-unit.js src/world/party-follow.js src/shell/party-end-lines.js src/shell/widgets/alerts.js src/shell/party-result.js src/shell/windows/report-cards.js src/data/text/away.js src/shell/last-stand.js src/shell/widgets/iron-top.js src/shell/windows/tower.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   PU-1  THE TOP BAR'S UNITS: a party's own heroes stand in ONE unit, headed by its size, the leader marked; a hero in no party stands alone;
//         another player's seat stands in the party's unit as an ally (not a hero of this account); an own hero this tab has not open
//         stands in its party's unit, not on its own
//   PU-2  THE FORMATION: the followers stand behind the lead (the side it faces away from), shoulders first; only this account's other
//         heroes of the party follow, never another player's, and never one at its job in town (lane/job-walk)
//   PU-3  ONE PARTY, ONE END LINE: four own heroes' ended lines of one party stand as ONE line in the party's words ("Party ended: out of
//         stamina"), its close closes all four, its press opens the summary of the hero on screen; a solo hero's line stands alone;
//         under ?ui=iron the party's own Leave has no line at all, its open report says it
//   PU-4  THE PARTY'S SUMMARY ROWS: one row a seat, an own hero's figures its own card's, another player's a dash; none for a hero alone;
//         a climb (qa-mid-1211 e) lists every hero of the party, each with the floor its own run ended on, "Climbing" while it still climbs
//   PU-7  THE SAME PARTY HUNT: a hero who fell early or joined late has its card in it, the hunt before or after on the same ground has not.
//   PU-8  A HERO WHO FELL AND WENT BACK IN is one hero on the report: both its cards summed, its Level from the first to the last, its death and what it
//         found there kept, whoever is on screen and whether the hunt is over or still on; a mate who fell before it came back is in it too
//         Hunt History has one row for it, with the kills its report counts
//   PU-9  THE PARTY OF THAT HUNT, not today's: a hero in no party now is on the older hunt's report; one sent to the same ground alone is not.
//   PU-6  THE LAST STAND: a hero down in the Tower hands the screen to an own hero still climbing, and the last one down hands it back, the first
//         hero's summary open; never with a window open, for an old end, or after a press on another hero's tab
//   PU-5  THE YARD IN A PARTY says what to do ("Leave the party to train"), never "Training is solo"
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const ME = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222', PARTY = '33333333-3333-4333-8333-333333333333';
const NOW = '2026-12-07T12:00:00.000Z';
const NAMES = ['Brenna', 'Ferrin', 'Alma', 'Rhea'];

/* seat i is hero slot i of ME, but for `ally` seats (another player's); seat 0 leads */
function partySection(me, seats, ally = []) {
  return {
    id: PARTY, max: 4, hunt: 'millrace_sewer', self_seat: me, leader_seat: 0,
    members: seats.map((s) => ({ seat: s, name: ally.includes(s) ? 'Wen' : NAMES[s], level: 6, weapon: 'bronze_sword', hunting: false })),
  };
}
const people = (seats, ally = []) => seats.map((s) => ({ seat: s, user: ally.includes(s) ? OTHER : ME, slot: ally.includes(s) ? 0 : s, name: ally.includes(s) ? 'Wen' : NAMES[s] }));
function hero(slot, sections) { return { slot, status: 'open', read: (k) => sections[k] }; }
function partyHero(slot, seats, ally = [], more = {}) {
  return hero(slot, { now: NOW, name: NAMES[slot], party: partySection(slot, seats, ally), party_people: people(seats, ally), ...more });
}
const ended = (slot, why) => ({ session_id: '4444444' + slot + '-0000-4000-8000-000000000000', hunt_id: 'millrace_sewer', ended: true,
  session: { end_reason: why, ended_at: NOW } });

async function pure(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  const M = {
    PU: await import(u('src/app/party-unit.js')),
    PF: await import(u('src/world/party-follow.js')),
    PEL: await import(u('src/shell/party-end-lines.js')),
    AL: await import(u('src/shell/alerts.js')),
    WA: await import(u('src/shell/widgets/alerts.js')),
    PR: await import(u('src/shell/party-result.js')),
    PT: await import(u('src/render/player-text.js')),
    LS: await import(u('src/shell/last-stand.js')),
    RC: await import(u('src/shell/windows/report-cards.js')),
    IT: await import(u('src/shell/widgets/iron-top.js')),
  };
  const fails = [];

  { // PU-1 the new top bar: a doing line's first word stands without its colon ("Trening:", town review 2026-12-23)
    const words = [['hunting', 'Trening: Obrona'], ['hunting', 'Hunting in The Mill Cellar'], ['work', 'Working: Smithing']].map(([kind, text]) => M.IT.shortDoing({ kind, text })).join();
    if (words !== 'Trening,Hunting,Working') fails.push('PU-1 the short words read ' + words);
  }

  { // PU-1 the top bar's units
    const heroes = [0, 1, 2].map((s) => ({ cs: partyHero(s, [0, 1, 2, 3], [2 + 1]), x: { slot: s, name: NAMES[s] } }));
    heroes.push({ cs: hero(5, { now: NOW, name: 'Solo' }), x: { slot: 5, name: 'Solo' } });
    const units = M.PU.stripUnits(heroes, [], ME);
    const party = units.find((x) => x.party);
    const shape = units.map((x) => (x.party ? 'P' + x.party.size + ':' + x.members.map((m) => m.kind[0] + (m.leader ? '*' : '')).join('') : 'S' + x.members.length)).join(' ');
    if (shape !== 'P4:o*ooa S1') fails.push('PU-1 the units read ' + shape + ', want P4:o*ooa S1 (one party of four, leader first and crowned, the ally in it; the solo hero alone)');
    if (party && M.PT.t('heroes.strip_party', { count: party.party.size }) !== 'Party of 4') fails.push('PU-1 the head reads ' + M.PT.t('heroes.strip_party', { count: 4 }));
    /* an own hero this tab has not open stands in its party's unit */
    const two = [0, 1].map((s) => ({ cs: partyHero(s, [0, 1, 2]), x: { slot: s, name: NAMES[s] } }));
    const withShut = M.PU.stripUnits(two, [{ slot: 2, name: 'Alma' }], ME).map((x) => x.members.map((m) => m.kind[0]).join('')).join(' ');
    if (withShut !== 'oou') fails.push('PU-1 an unopened party hero stands apart: ' + withShut);
  }

  { // PU-2 the formation
    const south = M.PF.formationOf({ x: 10, y: 10, dir: 's' }, 3).map((p) => p.join(',')).join(' ');
    const east = M.PF.formationOf({ x: 10, y: 10, dir: 'e' }, 3).map((p) => p.join(',')).join(' ');
    if (south !== '9,9 11,9 10,8' || east !== '9,11 9,9 8,10') fails.push('PU-2 the formation stands at ' + south + ' / ' + east + ', want behind the lead (9,9 11,9 10,8 / 9,11 9,9 8,10)');
    /* town review: right before the Great Hearth, its stone behind the hero, the nearest open tile to a follower's place was the hero's own. Each has its own now */
    const wall = { w: 20, h: 20, start: [10, 10], mask: Uint8Array.from({ length: 400 }, (_, i) => (i < 200 ? 1 : 0)) };   // rows 0-9 are stone
    for (const [lead, open] of [[{ x: 10, y: 10, dir: 's' }, false], [{ x: 10, y: 10, dir: 'n' }, true], [{ x: 0, y: 10, dir: 'e' }, false], [{ x: 10, y: 14, dir: 's' }, true]]) {
      const at = M.PF.placesOf(wall, lead, 3), own = new Set(at.map((p) => p.join()));
      const bad = own.size !== 3 || own.has(lead.x + ',' + lead.y) || at.some(([x, y]) => x < 0 || y < 10 || (x === lead.x && Math.abs(y - lead.y) < 2));
      if (bad) fails.push('PU-2 with stone behind, a party led from ' + JSON.stringify(lead) + ' stands at ' + at.join(' '));
      if (open && at.join(' ') !== M.PF.formationOf(lead, 3).join(' ')) fails.push('PU-2 in the open the formation moved: ' + at.join(' '));
    }
    const stand = (o) => new Set(M.PF.createPartyFollow(o).frame(wall, { x: 10, y: 10, dir: 's' }, ['a', 'b', 'c'].map((key) => ({ key, id: 'x' })), {}, 0).map((u) => u.x + ',' + u.y).concat('10,10')).size;
    if (stand({ apart: () => true }) !== 4 || stand() === 4) fails.push('PU-2 the new interface stands a party of four on ' + stand({ apart: () => true }) + ' tiles, today\'s on ' + stand());
    const keys = M.PF.partyFollowKeys(partyHero(0, [0, 1, 2, 3], [3])).join(' ');
    if (keys !== ME + ':1 ' + ME + ':2') fails.push('PU-2 the followers are ' + keys + ', want this account\'s heroes 1 and 2 only');
    /* a hero of the party at its job in town stays at its station; the idle one walks with the party */
    const unit = (slot, work) => ({ id: 'hero', x: 30, y: 30 + slot, ref: { player: { id: ME, name: NAMES[slot], slot }, work } });
    const f = { hero: { x: 10, y: 10, dir: 's' }, units: [unit(1, true), unit(2, false)] }, led = [];
    M.PF.followInto({ frame: (map, lead, bodies) => { led.push(...bodies.map((b) => b.ref.player.slot)); return []; } },
      { map: { kind: 'town' }, f, character: partyHero(0, [0, 1, 2, 3], [3]), sprites: {}, now: 0, look: () => ({}), hunting: () => false, nameOf: () => '' });
    if (led.join() !== '2' || f.units.length !== 1 || f.units[0].ref.player.slot !== 1) fails.push('PU-2 heroes ' + led + ' walk with the party, want 2 alone: hero 1 is at its job');
  }

  { // PU-2 a party stands together from the first frame: the town names a hero up to 20 s after sign-in (the new interface's `early`)
    const own = (slot, x = {}) => ({ slot, status: 'live', ...x });
    const drawn = (early, units, peers) => {
      const led = [], f = { hero: { x: 10, y: 10, dir: 's' }, units };
      M.PF.followInto({ frame: (map, lead, bodies) => { led.push(...bodies.map((b) => b.key.split(':')[1] + ' ' + b.plate.text)); return []; } },
        { map: { kind: 'town' }, f, character: partyHero(0, [0, 1, 2, 3], []), sprites: {}, now: 0, peers: () => peers, early, look: () => ({ id: 'x' }), hunting: (o) => !!o.hunts, busy: (o) => !!o.works,
          nameOf: (o) => NAMES[o.slot], levelOf: () => 7 });
      return led.join(', ');
    };
    const walker = (slot, work) => ({ id: 'hero', x: 30, y: 30, plate: { text: 'named' }, ref: { player: { id: ME, name: NAMES[slot], slot }, work } });
    const got = [drawn(true, [], [own(1), own(2), own(3)]), drawn(true, [walker(1)], [own(1), own(2, { works: true }), own(3, { hunts: true })]), drawn(true, [walker(1, true)], [own(1)]), drawn(false, [], [own(1), own(2)])];
    const want = [[1, 2, 3].map((s) => s + ' ' + NAMES[s] + ' (7)').join(', '), '1 named', '', ''];
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('PU-2 before the town names them the party is ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
  }

  { // PU-7 every own hero's unused food before the Tower (playtest loop 15: a healer knocked out with 439 Cooked Shrimp off the bar)
    const { partyIdleFood } = await import(u('src/shell/windows/tower.js'));
    const lead = partyHero(0, [0, 1, 2]), una = partyHero(1, [0, 1, 2], [], { inventory: { cooked_shrimp: 439, bones: 4 } }), fed = partyHero(2, [0, 1, 2], [], { inventory: { bones: 2 } });
    const got = partyIdleFood(lead, [lead, una, fed]).map((l) => l.text);
    if (JSON.stringify(got) !== JSON.stringify(['Ferrin: 439 Cooked Shrimp, not in use'])) fails.push('PU-7 the Tower\'s Before entering reads ' + JSON.stringify(got));
  }

  { // PU-8 a second climb starts from a floor the party can beat (playtest loop 16: Floor 41 by default, knocked out in 11 seconds at Level 16)
    const { landingPicked } = await import(u('src/shell/windows/tower.js'));
    const tw = { checkpoints: [10, 20, 30, 40] };
    const got = [landingPicked({ landing: null }, tw, 16), landingPicked({ landing: null }, tw, 5), landingPicked({ landing: 40 }, tw, 16), landingPicked({ landing: null }, tw, null)];
    if (got.join() !== '20,10,40,40') fails.push('PU-8 the climb starts after ' + JSON.stringify(got) + ', want 20 at Level 16, 10 at Level 5, a pick kept, the best with no Level');
  }

  { // PU-3 one party, one end line
    const four = [0, 1, 2, 3].map((s) => partyHero(s, [0, 1, 2, 3], [], { hunt: ended(s, 'stamina') }));
    const solo = hero(5, { now: NOW, name: 'Solo', hunt: ended(5, 'stamina') });
    const lines = four.map((cs) => ({ key: 'k' + cs.slot, kind: 'ended', action: 'restart', button: 'Start again', slot: cs.slot, session: 's' + cs.slot, glyph: 'uiHourglass',
      text: NAMES[cs.slot] + '’s hunt has ended', ...M.PEL.partyEndFold(cs, cs.read('hunt') && { ended: true, endReason: 'stamina', huntId: 'millrace_sewer' }) }));
    const soloLine = { key: 'k5', kind: 'ended', action: 'restart', button: 'Start again', slot: 5, session: 's5', glyph: 'uiHourglass', text: 'Solo’s hunt has ended',
      ...M.PEL.partyEndFold(solo, { ended: true, endReason: 'stamina', huntId: 'millrace_sewer' }) };
    const all = lines.concat(soloLine), peers = four.concat(solo);
    const press = async (act, viewed) => {
      const gone = [], went = [];
      const ctx = { character: peers.find((p) => p.slot === viewed), account: { characters: () => peers }, peers: () => peers, goTo: (slot, win) => went.push(slot + ':' + win),
        alerts: { list: () => all, dismiss: (k) => gone.push(k), mark: () => {} } };
      const keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};
      try { await M.WA.renderAlerts.act(ctx, {}, act, { type: 'click' }, { getAttribute: () => 'k0' }); } finally { M.WA.renderAlerts.patch = keep; }
      return gone.length + ' | ' + went.join();
    };
    const shown = M.WA.shownAlerts({ alerts: { list: () => all } }).map((a) => a.text);
    if (JSON.stringify(shown) !== JSON.stringify(['Party ended: out of stamina', 'Solo’s hunt has ended'])) fails.push('PU-3 the lines read ' + JSON.stringify(shown));
    /* another player's invite leads the lines, whatever came after it: a hunt shows one and "2 more" (Fable review 2026-12-23) */
    const line = (key, kind) => ({ key, slot: 0, kind, text: key }), order = M.WA.shownAlerts({ alerts: { list: () => [line('newest', 'talents'), line('trait', 'rare'), line('later', 'cache'), line('gold', 'pay'), line('invite', 'invite')] } }).map((a) => a.key);
    if (order.length !== 4 || order[0] !== 'invite' || order[1] !== 'newest') fails.push('PU-3 a party invite stands at ' + JSON.stringify(order));
    const got = [await press('alert-x', 2), await press('alert-do', 2)];
    if (JSON.stringify(got) !== JSON.stringify(['4 | ', '4 | 2:hunt-summary'])) fails.push('PU-3 the party line did ' + JSON.stringify(got) + ', want its close and press to take all four, the press onto the hero on screen');
    /* a climb goes on without the heroes knocked out (the old look says who fell, playtest loop 14): no line says the party ended while one fights, and the last one's does (?ui=iron, T121) */
    const climb = (iron, on, viewed = 5) => {
      const spat = { ...ended(0, 'died'), hunt_id: 'the_burning_tower' }, seats = partySection(0, [0, 1, 2, 3]), kept = new Map();
      seats.members[1].hunting = on;
      const cs = { ...partyHero(0, [0, 1, 2, 3], [], { hunt: spat, party: seats }), record: { residue: {} }, subscribe: () => () => {}, setResidue: (k, v) => { kept.set(k, v); return true; } };
      const had = globalThis.document, away = { ...hero(5, { now: NOW, name: 'Solo' }), record: { residue: {} }, subscribe: () => () => {}, setResidue: () => true };
      globalThis.document = /** @type {any} */ ({ documentElement: { getAttribute: () => (iron ? 'iron' : null) } });
      try {
        const list = M.AL.createAlertCenter({ viewed, character: (slot) => (slot === 5 ? away : cs), characters: () => [cs, away], subscribe: () => () => {} }).list();
        return list.length + ':' + M.WA.shownAlerts({ alerts: { list: () => list } }).map((a) => a.text).join();
      } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
    };
    const climbs = [climb(true, true), climb(true, false), climb(false, true)].join(' | ');
    if (climbs !== '1: | 1:Party ended: knocked out | 1:Brenna was knocked out in the Burning Tower and lost no XP.') fails.push('PU-3 a hero knocked out of a climb that goes on: ' + climbs);
    /* the party's own Leave under ?ui=iron: each hero leaves at its own swing, and the open report says them all (hunting review 2026-12-23) */
    const leave = (slot, why, s, on = {}) => partyHero(slot, [0, 1, 2, 3], [], { hunt: { ...ended(slot, why), ...on, session: { end_reason: why, ended_at: new Date(Date.parse(NOW) + s * 1000).toISOString() } } });
    const told = (iron, rest, why = 'left', at = {}) => { const on = leave(0, why, 0, at); return rest.map((cs) => M.PEL.onCard(cs, { viewed: 0, character: () => on }, iron)).join(); };
    const left = [leave(1, 'left', 4), leave(2, 'left', -9), leave(3, 'left', 300)], out = [leave(1, 'stamina', 4)];
    const says = [told(true, left), told(false, left), told(true, out), told(true, out, 'stamina')];
    if (JSON.stringify(says) !== JSON.stringify(['same,same,', ',,', '', ''])) fails.push('PU-3 a Leave of the whole party is told by its report ' + JSON.stringify(says) + ', want the two that left with it alone');
    /* a climb's knock-outs come a hero at a time and its report counts them all: no line beside it, however far apart (played 2026-12-23). A ground's own deaths keep theirs */
    const run = { hunt_id: 'the_burning_tower' }, falls = [[true, run], [false, run], [true, {}]].map(([iron, at]) => told(iron, [leave(1, 'died', 300, at), leave(2, 'left', 300, at)], 'died', at));
    if (JSON.stringify(falls) !== JSON.stringify(['same,', ',', ','])) fails.push('PU-3 a climb\'s knock-outs beside its own report ' + JSON.stringify(falls) + ', want the one that fell told by it');
  }

  { // PU-4 the party's summary rows
    const cards = { 1: [{ id: 's1', hunt: 'millrace_sewer', at: Date.parse(NOW), lvFrom: 5, lvTo: 6, xp: 900, gold: 100, loot: [], supplies: [], deaths: [] }] };
    const cs = partyHero(0, [0, 1, 3], [3]), peer = partyHero(1, [0, 1, 3], [3]);
    const cur = { id: 's0', hunt: 'millrace_sewer', at: Date.parse(NOW), lvFrom: 5, lvTo: 6, xp: 1000, gold: 120 };
    const rows = M.PR.partyResultRows(cs, cur, [cs, peer], (o) => cards[o.slot] || []);
    const said = rows.map((r) => [r.name, r.self ? 'me' : r.own ? 'own' : 'ally', r.xp, r.gold].join(':')).join(' ');
    if (said !== 'Brenna:me:1000:120 Ferrin:own:900:100 Wen:ally::') fails.push('PU-4 the rows read ' + said);
    /* playtest 2026-12-20: Top loot told the viewed hero's finds alone; the party's other OWN heroes' cards of the hunt are read for it, never an ally's */
    const mates = JSON.stringify(M.PR.mateCardsOf(cs, cur, [cs, peer], (o) => cards[o.slot] || []).map((m) => [m.hero.slot, m.name]));
    if (mates !== '[[1,"Ferrin"]]') fails.push('PU-4 the party\'s finds are read from ' + mates + ', want Ferrin\'s card alone');
    if (M.PR.partyResultRows(hero(5, { now: NOW, name: 'Solo' }), cur, [], () => []).length) fails.push('PU-4 a hero alone has party rows');
    if (M.PR.partySpotHead('millrace_sewer') !== '' || rows.some((r) => r.spot !== null)) fails.push('PU-4 a hunting ground has a floor column');
    /* critic 1 F23 (2026-12-13): a card with no start stamp (a hero not on screen as the hunt began) reads its Level now, never a dash */
    const lv = [{ lvFrom: null, lvTo: 7 }, { lvFrom: 5, lvTo: 6 }, { lvFrom: 6, lvTo: 6 }, { lvFrom: null, lvTo: null }].map((r) => M.PR.levelWords(r)).join('|');
    if (lv !== '7|5 → 6|6|–') fails.push('PU-4 the Level cells read ' + lv);
  }

  { // PU-7 the same party hunt (review 2026-12-23 H56: the finished report left out the hero who died, and its lost XP)
    const M1 = 60000, T0 = Date.parse(NOW), c = (from, to, more) => Object.assign({ hunt: 'coppercap_warrens', at: T0 + to * M1, ms: (to - from) * M1 }, more), cur = c(0, 60);
    const live = { hunt: 'coppercap_warrens', at: null, ms: 60 * M1, live: true, since: T0 };
    const said = [c(0, 1), c(20, 45), c(0, 60.4), c(-40, 0.5), c(60.2, 90), c(0, 60, { hunt: 'mosslight_glade' }), c(0, 60.5, { ms: null }), c(0, 70, { ms: null })].map((x) => +M.PR.sameHunt(x, cur)).join('')
      + ' ' + [c(0, 1), c(30, 45), c(-40, -1)].map((x) => +M.PR.sameHunt(x, live)).join('');
    if (said !== '11100010 110') fails.push('PU-7 the heroes of one party hunt read ' + said + ', want the one who fell first, the one who joined late, the one who left with them and a card with no length; never the hunt before, after or elsewhere');
  }

  { // PU-8 a hero who fell and went back in (review 2026-12-23 H56: Rook died, rejoined, and the report read "XP Gained 0" with no Deaths)
    const M1 = 60000, T0 = Date.parse(NOW), all = [0, 1, 2, 3], sid = (slot, n) => '6666666' + slot + '-000' + n + '-4000-8000-000000000000';
    const c = (slot, n, from, to, more = {}) => Object.assign({ id: sid(slot, n), hunt: 'coppercap_warrens', at: T0 + to * M1, ms: (to - from) * M1, kills: (to - from) * 2, xp: (to - from) * 10, gold: 5, lootValue: 10, balance: 12, lvFrom: 5, lvTo: 5,
      loot: [['bones', 2]], supplies: [], deaths: [] }, more);
    const fell = { report: { word: 'near', deaths: [[178, 0, 0]] }, lvTo: 4, loot: [['bones', 1], ['copper_ore', 3]] };
    const cards = { 0: [c(0, 2, 0, 20), c(0, 1, -30, -10)], 1: [c(1, 3, 6, 20, { lvFrom: 4, lvTo: 4, xp: 0 }), c(1, 2, 0, 5, fell), c(1, 1, -30, -10)], 2: [c(2, 2, 0, 4, fell)], 3: [] };
    const row = (slot, over) => ({ id: 1, at: NOW, hunt: 'coppercap_warrens', session: sid(slot, 2), monster: 'giant_rat', xp: 178, ...over });
    const heroes = all.map((s) => Object.assign(partyHero(s, all, [], { death_log: s === 1 || s === 2 ? [row(s)] : [] }), { record: { residue: { huntSummaries: cards[s] } } }));
    const read = (slot, cur) => {
      const got = M.RC.cardsOf({ character: heroes[slot], peers: () => heroes }, cur, []);
      return [...got].sort((a, b) => a[0] - b[0]).map(([k, x]) => [NAMES[k], x.xp, x.ms / M1, x.lvFrom + '>' + x.lvTo, x.xpH, x.loot.map((l) => l.join('')).join('+'), M.RC.deathsOf(heroes[k], x).map((d) => d.xp + d.monster).join()].join(':')).join(' ');
    };
    const want = 'Brenna:200:20:5>5::bones2: Ferrin:50:19:5>4:158:bones3+copper_ore3:178giant_rat Alma:40:4:5>4::bones1+copper_ore3:178giant_rat';
    for (const [slot, n] of [[1, 0], [0, 0], [1, 1]]) if (read(slot, cards[slot][n]) !== want) fails.push('PU-8 the report of ' + NAMES[slot] + '\'s card ' + n + ' reads ' + read(slot, cards[slot][n]) + ', want ' + want);
    /* still on: Ferrin back in since minute 6, no end yet */
    const live = c(1, 3, 6, 20, { at: null, live: true, since: T0 + 6 * M1, xp: 0, lvFrom: 4, lvTo: 4 }), on = M.RC.joinCards(live, [live, cards[1][1]]);
    if (!on.live || on.since !== live.since || on.id !== live.id || on.xp !== 50 || M.RC.idsOf(on).join() !== [sid(1, 2), sid(1, 3)].join()) fails.push('PU-8 a hunt still on joins to ' + JSON.stringify([on.live, on.since, on.id, on.xp, M.RC.idsOf(on)]));
    /* Hunt History (H162): one row a hunt, with the kills its report opens on, whichever hunt is on show. Ferrin's own last part is 28 kills, the hunt's 40 */
    const past = (cur) => M.RC.historyOf({ character: heroes[1], peers: () => heroes }, cards[1], cur).map((x) => x.id.slice(12, 13) + ':' + x.kills).join(), was = [past(cards[1][0]), past(cards[1][2]), past(null)].join(' | ');
    if (was !== '1:40 | 3:40 | 3:40,1:40' || cards[1][0].kills !== 28) fails.push('PU-8 Hunt History lists ' + was + ' (hunt:kills), want one row a hunt, 1:40 | 3:40 | 3:40,1:40');
  }

  { // PU-9 the party of THAT hunt (town review 2026-12-23: with Jory out for training, an older hunt's report lost that hero and a third of its damage)
    const M1 = 60000, T0 = Date.parse(NOW), c = (id, from, to, more) => Object.assign({ id, hunt: 'meadowbrook_thicket', at: T0 + to * M1, ms: (to - from) * M1, kills: 7, xp: 90, loot: [['bones', 1]], supplies: [], deaths: [] }, more);
    /* today: 0 and 1 in one party, 2 out for training, 3 alone. Then: 2 hunted beside them, fell and went back in; 3 was sent there alone half a minute after */
    const cards = { 0: [c('a', 0, 20)], 1: [c('b', 0, 20)], 2: [c('t', 40, 50, { hunt: 'training_yard', train: true }), c('d', 8, 20), c('e', 0, 5)], 3: [c('f', 0.5, 19)] };
    const heroes = [0, 1, 2, 3].map((s) => Object.assign(s < 2 ? partyHero(s, [0, 1], []) : hero(s, { now: NOW, name: NAMES[s] }), { record: { residue: { huntSummaries: cards[s] } } })), of = (o) => cards[o.slot];
    const told = (cs, cur, then) => M.PR.mateCardsOf(cs, cur, heroes, of, then).map((m) => m.name + ':' + m.card.id).join(' ');
    const said = [told(heroes[0], cards[0][0], false), told(heroes[0], cards[0][0], true), told(heroes[2], cards[2][1], true), told(heroes[2], cards[2][0], true)].join(' | '), names = [NAMES[0] + ':a', NAMES[1] + ':b', NAMES[2] + ':d'];
    if (said !== [names[1], names[1] + ' ' + names[2], names[0] + ' ' + names[1], ''].join(' | ')) fails.push('PU-9 the heroes of an older hunt read ' + said);
    for (const [slot, n] of [[0, 0], [2, 1]]) {
      const cur = cards[slot][n], got = M.RC.cardsOf({ character: heroes[slot], peers: () => heroes }, cur, M.PR.mateCardsOf(heroes[slot], cur, heroes, of, true)), ids = [...got].sort((a, b) => a[0] - b[0]).map(([k, x]) => k + M.RC.idsOf(x).sort().join('')).join(' ');
      if (ids !== '0a 1b 2de') fails.push('PU-9 the report of card ' + cur.id + ' tells ' + ids + ', want 0a 1b 2de (the one who fell and went back in whole, the one alone there not)');
    }
  }

  { // PU-4 a climb (qa-mid-1211 e: Corwen and Brask out at Floor 30, Mirela and Tobin climbed on, and the card listed only the first two)
    const T0 = Date.parse(NOW), MIN = 60000, TOWER = 'the_burning_tower', sid = (n) => '5555555' + n + '-0000-4000-8000-000000000000';
    const rules = { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 };
    const tower = (last, run = null) => ({ hunt: TOWER, rules, best_floor: 34, record: 34, checkpoints: [0], run, last, party: [] });
    const out = (n, top) => ({ session: sid(n), start: 1, top, floors: top });
    const climbing = { session_id: sid(3), hunt_id: TOWER, ended: false, session: { end_reason: null, ended_at: null } };
    const heroes = [partyHero(0, [0, 1, 2, 3], [], { tower: tower(out(0, 29)) }), partyHero(1, [0, 1, 2, 3], [], { tower: tower(out(1, 29)) }),
      partyHero(2, [0, 1, 2, 3], [], { tower: tower(out(2, 33)) }), partyHero(3, [0, 1, 2, 3], [], { tower: tower(out(9, 12), { session: sid(3), start: 1, top: 33, floor: 34 }), hunt: climbing })];
    const card = (n, end) => ({ id: sid(n), hunt: TOWER, at: T0 + end, ms: end, lvFrom: 13, lvTo: 13, xp: 2841, gold: 0, loot: [], supplies: [], deaths: [] });
    /* Brask out with Corwen; Mirela four minutes later on her own floor; an older climb of Mirela's never counts */
    const cards = { 1: [card(1, 10 * MIN + 20000)], 2: [card(2, 14 * MIN), Object.assign(card(8, 5 * MIN), { at: T0 - 30 * MIN })] };
    const rows = M.PR.partyResultRows(heroes[0], card(0, 10 * MIN), heroes, (o) => cards[o.slot] || []);
    /* the gold a climb's first floors paid is in its hero's row (playtest loop 12: 34,000 gp paid and every row read a loss) */
    const paid = partyHero(0, [0, 1, 2, 3], [], { tower: tower(Object.assign(out(0, 29), { first_gold: 3500 })) });
    const first = M.PR.partyResultRows(paid, Object.assign(card(0, 10 * MIN), { gold: -20 }), [paid, ...heroes.slice(1)], (o) => cards[o.slot] || []).map((r) => r.gold).join();
    if (first !== '3480,0,0,') fails.push('PU-4 the first floors\' gold reads ' + first);
    /* PU-LOSS (playtest loop 23): a row below zero says why under the table, on the Tower with its first-climb rule; none at or above zero */
    const loss = [{ gold: -81 }, { gold: 20 }], even = [{ gold: 0 }, { gold: null }];
    const notes = [M.PR.partyGoldNote(loss, 'Floor'), M.PR.partyGoldNote(loss, ''), M.PR.partyGoldNote(even, 'Floor')];
    if (notes[0] !== 'Gold: coins found minus the cost of supplies. Floor gold is paid once per account.' || notes[1] !== 'Gold: coins found minus the cost of supplies.' || notes[2] !== '') fails.push('PU-LOSS the loss lines read ' + JSON.stringify(notes));
    const said = rows.map((r) => [r.name, r.spot, r.xp === null ? '–' : r.xp].join(':')).join(' ');
    if (said !== 'Brenna:30:2841 Ferrin:30:2841 Alma:34:2841 Rhea:on:–') fails.push('PU-4 a climb\'s rows read ' + said + ', want every hero with its own floor (Rhea still climbing)');
    if (M.PR.partySpotHead(TOWER) !== 'Floor' || M.PR.partySpotHead('unmarked_bone_wing') !== 'Room') fails.push('PU-4 the run column heads read ' + M.PR.partySpotHead(TOWER) + ' / ' + M.PR.partySpotHead('unmarked_bone_wing'));
  }

  { // PU-6 the last stand (playtest loop 13: three climbs of five ended in town while two heroes fought on)
    const T0 = Date.parse(NOW), TOWER = 'the_burning_tower', sid = (n) => '5555555' + n + '-0000-4000-8000-000000000000', all = [0, 1, 2, 3];
    const tower = (run) => ({ hunt: TOWER, rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 }, best_floor: 34, record: 34, checkpoints: [0], run, last: null, party: [] });
    const hunt = (n, over) => ({ session_id: sid(n), hunt_id: TOWER, ended: over, session: { end_reason: over ? 'death' : null, ended_at: over ? NOW : null } });
    const make = (n, over, at = T0) => Object.assign(partyHero(n, all, [], { tower: tower(over ? null : { session: sid(n), start: 1, top: 33, floor: 34 }), hunt: hunt(n, over) }),
      { serverNow: () => T0 + 2000, record: { residue: { huntSummaries: over ? [{ id: sid(n), hunt: TOWER, at, ms: 600000, lvFrom: 13, lvTo: 13, xp: 1, gold: 0, loot: [], supplies: [], deaths: [] }] : [] } } });
    const world = (heroes, at, account, open = ['chat'], fought = true) => {
      const did = [], ctx = { character: heroes[at], account, peers: () => heroes, goTo: (s, w) => did.push('to ' + s + ':' + w) };
      if (fought) M.LS.standOver(Object.assign(ctx, { character: make(at, false) }));   // its fight was on screen
      ctx.character = heroes[at];
      return { ctx, did, end: (iron = false) => { M.LS.openEnd(ctx, { isOpen: (id) => open.includes(id), openIds: () => open, open: (id) => did.push('open ' + id) }, iron); return did.join(); } };
    };
    const acct = {}, up = [make(0, true), make(1, true), make(2, true), make(3, false)], down = [...up.slice(0, 3), make(3, true)];
    const fell = world(up, 0, acct).end(), over = world(down, 3, acct), stands = M.LS.standOver(over.ctx), back = over.end(), after = M.LS.standOver(over.ctx);
    if (fell !== 'to 3:null' || !stands || back !== 'to 0:hunt-summary' || after) fails.push('PU-6 the last stand did ' + JSON.stringify([fell, stands, back, after]));
    const own = [world(up, 0, {}, ['chat', 'inventory']).end(), world([make(0, true, T0 - 600000), ...up.slice(1)], 0, {}).end(), world(down, 0, {}).end()].join(' / ');
    if (own !== 'open hunt-summary / open hunt-summary / open hunt-summary') fails.push('PU-6 a window open, an old end, a whole party down did ' + own);
    /* Leave Hunt (All) on a climb: the first hero home stays on screen, though the rest are still on their way (town review 2026-12-23 T110) */
    const gone = up.map((h) => h); gone[0] = Object.assign(partyHero(0, all, [], { tower: tower(null), hunt: Object.assign(hunt(0, true), { session: { end_reason: 'left', ended_at: NOW } }) }), { serverNow: up[0].serverNow, record: up[0].record });
    const leaves = world(gone, 0, {}).end();
    if (leaves !== 'open hunt-summary') fails.push('PU-6 a hero that left a climb hands the screen on: ' + leaves);
    /* The next ground picked while the hero leaves: the report stays out of an open Hunts on the iron page (its gate names the last hunt), and
       comes up for every other end, for every other window and on the page of today (awkward moments 2026-12-23) */
    const picks = [world(gone, 0, {}, ['chat', 'hunts']).end(true), world(gone, 0, {}, ['chat', 'hunts']).end(), world(gone, 0, {}, ['chat', 'shop']).end(true), world(down, 0, {}, ['hunts']).end(true)].join(' / ');
    if (picks !== ' / open hunt-summary / open hunt-summary / open hunt-summary') fails.push('PU-6 a hero that left with Hunts open did ' + picks);
    /* it fell while another hero was on screen, and the player presses it: it stays, with its report (played 2026-12-23: back in the climb after a second) */
    const pressed = world(up, 0, {}, ['chat'], false).end();
    if (pressed !== 'open hunt-summary') fails.push('PU-6 a press on a hero already down did ' + pressed);
    const left = {}; world(up, 0, left).end();
    const other = world(down, 1, left);
    if (M.LS.standOver(other.ctx) || other.end() !== 'open hunt-summary') fails.push('PU-6 a hero the player went to is taken away');
  }

  { // PU-7 the report opens in a turn of its own, once, and never on a shell that is gone (2026-12-26: a 200 ms stop as it came)
    const due = new Map(), did = []; let n = 0;
    const host = { setTimeout: (f) => { due.set(++n, f); return n; }, clearTimeout: (id) => due.delete(id) }, turn = () => { const all = [...due.values()]; due.clear(); for (const f of all) f(); };
    const r = M.LS.endSoon(host, () => did.push('open'));
    r.ask(); r.ask();
    const before = did.length; turn(); const once = did.length;
    r.ask(); turn(); const twice = did.length;
    r.ask(); r.stop(); turn();
    if (before !== 0 || once !== 1 || twice !== 2 || did.length !== 2) fails.push('PU-7 the report opened ' + JSON.stringify([before, once, twice, did.length]) + ' times: in the answer, a turn later, asked again, on a shell gone');
  }

  { // PU-5 the yard in a party: a hunt that ended before the server trained a party's hero (1687-job-then-train.sql)
    const w = M.PT.t('away.done_party', { name: 'Alma' });
    if (/solo/i.test(w) || !/Leave the party to train/.test(w)) fails.push('PU-5 the yard in a party reads ' + w);
  }
  return fails;
}

const MUTANTS = [
  ['the Tower names only the leader\'s food', 'src/shell/windows/tower.js', 'const best = idleSupplies(h, carriedOf(h) || [])', 'const best = idleSupplies(h, [])'],
  ['a second climb starts at the wall', 'src/shell/windows/tower.js', '  if (!Number.isInteger(level)) return', '  if (true) return'],
  ['PU-LOSS: a loss row says nothing under the table', 'src/shell/party-result.js', 'if (!list.some((r) => r.gold !== null && r.gold < 0)) return \'\';', 'return \'\';'],
  ['a party invite waits behind the news', 'src/shell/widgets/alerts.js', "out.filter((a) => a.kind === 'invite').concat(out.filter((a) => a.kind !== 'invite'))", 'out'],
  ['a climb that goes on reads as ended', 'src/shell/alerts.js', 'log: log || runsOn(cs, home)', 'log'],
  ['the report opens inside the answer that ended the hunt', 'src/shell/last-stand.js', 'if (!due) due = host.setTimeout(() => { due = 0; open(); }, 0);', 'open();'],
  ['the report asked for twice opens twice', 'src/shell/last-stand.js', 'if (!due) due = host', 'due = host'],
  ['the report opens on a shell that is gone', 'src/shell/last-stand.js', 'host.clearTimeout(due); due = 0;', 'due = 0;'],
  ['a climb ends in town while a hero fights on', 'src/shell/last-stand.js', 'if (next !== null) {', 'if (false) {'],
  ['a short word keeps its colon', 'src/shell/widgets/iron-top.js', '/^[^\\s:]+/', '/^\\S+/'],
  ['a press on a hero already down jumps back to the climb', 'src/shell/last-stand.js', '(watch || FOUGHT.has(ctx)) && ', ''],
  ['a Leave jumps to another hero', 'src/shell/last-stand.js', 'if (leftOf(cs, cur.id)) return null;', ''],
  ['the report closes the Hunts window the next ground is picked in', 'src/shell/last-stand.js', "if (iron && wm.isOpen('hunts') && leftOf(cs)) return;", ''],
  ['a lost fight says nothing while Hunts is open', 'src/shell/last-stand.js', "wm.isOpen('hunts') && leftOf(cs)", "wm.isOpen('hunts')"],
  ['the last stand never goes back to the first hero', 'src/shell/last-stand.js', 'if (watch && ctx.peers()', 'if (false && ctx.peers()'],
  ['the first floors\' gold is not in the party\'s rows', 'src/shell/party-result.js', ' + firstGoldOf(o, card, cur.hunt)', ''],
  ['the party is no unit in the top bar', 'src/app/party-unit.js', "    if (!p) { solo.push({ kind: 'open', x: h.x, slot: h.x.slot }); continue; }", "    if (true) { solo.push({ kind: 'open', x: h.x, slot: h.x.slot }); continue; }"],
  ['the crown is on every seat', 'src/app/party-unit.js', 'const leader = s.seat === u.p.leader;', 'const leader = true;'],
  ['another player\'s seat is left out of the unit', 'src/app/party-unit.js', "      members.push({ kind: 'ally',", "      if (false) members.push({ kind: 'ally',"],
  ['the followers stand in front', 'src/world/party-follow.js', "const BACK = Object.freeze({ s: [0, -1], n: [0, 1], e: [-1, 0], w: [1, 0] });", "const BACK = Object.freeze({ s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] });"],
  ['a follower stands on the hero', 'src/world/party-follow.js', 'SPARE.map(at).find(free) || ', ''],
  ['a hero at its job stands with the party until the town names it', 'src/world/party-follow.js', '!(o.busy && o.busy(p))', 'true'],
  ['a hero the town has at its station stands twice', 'src/world/party-follow.js', '      if (k) named.add(k);\n', ''],
  ['two followers share a tile', 'src/world/party-follow.js', '    taken.add(to.join());\n', ''],
  ['another player\'s hero follows too', 'src/world/party-follow.js', 'if (s.seat !== p.me && who && who.id === me.id', 'if (s.seat !== p.me && who'],
  ['a hero at its job is pulled into the formation', 'src/world/party-follow.js', 'if (u.ref && u.ref.work) return true;', ''],
  ['a party\'s ends stand one line a hero', 'src/shell/widgets/alerts.js', '    if (a.fold) {\n      const row', '    if (false) {\n      const row'],
  ['the party\'s line says the hero\'s words', 'src/shell/widgets/alerts.js', 'text: a.foldText || a.text, keys', 'text: a.text, keys'],
  ['a whole party\'s Leave stands beside its own report', 'src/shell/party-end-lines.js', '|| left || fell ?', '|| fell ?'],
  ['any two ends a moment apart are one Leave', 'src/shell/party-end-lines.js', "const left = iron && k.endReason === 'left' && (h.endReason === 'left' || h.endBy === nameOf(v)) &&", 'const left = iron &&'],
  ['a Leave from before is told by this report', 'src/shell/party-end-lines.js', 'const LEFT_MS = 60000;', 'const LEFT_MS = 600000;'],
  ['a climb\'s knock-outs stand beside its report', 'src/shell/party-end-lines.js', 'left || fell ?', 'left ?'],
  ['any ground\'s deaths are told by one report', 'src/shell/party-end-lines.js', 'iron && !!runRulesOf(h.huntId) && k.endReason', 'iron && k.endReason'],
  ['the older screens lose the party\'s line', 'src/shell/party-end-lines.js', 'const left = iron && ', 'const left = '],
  ['a solo hero folds as a party', 'src/shell/party-end-lines.js', '  if (!p || !h || !h.ended) return null;\n  const sent', "  if (!h || !h.ended) return null;\n  if (!p) return { fold: 'partyend:solo:' + h.huntId, foldText: t('summary.party_ended', { why: 'out' }), main: true };\n  const sent"],
  ['the party line\'s press opens the first hero, not the one on screen', 'src/shell/widgets/alerts.js', 'const at = a.fold && ctx.character', 'const at = false && ctx.character'],
  ['the summary rows invent another player\'s figures', 'src/shell/party-result.js', 'xp: card ? card.xp : null', 'xp: card ? card.xp : 0'],
  ['the summary rows drop the mates', 'src/shell/party-result.js', '  return out.length > 1 ? out : [];', '  return out.filter((r) => r.self);'],
  ['a climb lists only the heroes out at the same moment (qa-mid-1211 e)', 'src/shell/party-result.js', '  if (!a || !b) return fin(c.at)', '  if (true) return fin(c.at)'],
  ['the hunt before on the same ground is this one (H56)', 'src/shell/party-result.js', 'return both > 0 && both * 2 >= Math.min(a.end - a.start, b.end - b.start);', 'return both > 0;'],
  ['a hero who fell is out of a hunt still on (H56)', 'src/shell/party-result.js', 'const end = c.live ? Infinity : c.at', 'const end = c.at'],
  ['the death is lost once the hero is back (H56)', 'src/shell/windows/report-cards.js', 'Object.assign({}, main, { parts })', 'Object.assign({}, main)'],
  ['Hunt History lists the part a hero fell in again (H162)', 'src/shell/windows/report-cards.js', 'if (s !== cur && !told.has(s.id))', 'if (s !== cur)'],
  ['Hunt History counts a hero\'s last part alone (H162)', 'src/shell/windows/report-cards.js', 'Math.max(...read(s).map((c) => c.kills || 0))', '(read(s), s.kills)'],
  ['only the last card is told (H56)', 'src/shell/windows/report-cards.js', '  if (list.length < 2) return main;', '  if (list.length < 9) return main;'],
  ['a mate who fell before the hero came back is left out (H56)', 'src/shell/windows/report-cards.js', 'grew = next.length > 0;', 'grew = false;'],
  ['a hero who lost a Level reads its Level now (H56)', 'src/shell/windows/report-cards.js', 'lvFrom: began ? began.lvFrom : null', 'lvFrom: main.lvFrom'],
  ['an older hunt reads today\'s party', 'src/shell/party-result.js', 'if (!then || !cs', 'if (true || !cs'],
  ['a hero alone on the same ground is in the hunt', 'src/shell/party-result.js', 'sameHunt(c, cur) && atOnce(c, cur)', 'sameHunt(c, cur)'],
  ['a hero out of the party tells only its last card of the hunt', 'src/shell/windows/report-cards.js', 'new Set([cs, ...own, ...beside])', 'new Set([cs, ...own])'],
  ['a hero still climbing is left out (qa-mid-1211 e)', 'src/shell/party-result.js', '    if (o && !card && !on) continue;', '    if (o && !card) continue;'],
  ['every hero reads the floor of the hero on screen (qa-mid-1211 e)', 'src/shell/party-result.js', "spot: on ? 'on' : o ? spotOf(o, card, cur.hunt) : null });", "spot: on ? 'on' : o ? spotOf(cs, cur, cur.hunt) : null });"],
  ['the yard says Training is solo again', 'src/data/text/away.js', "waited in town. Leave the party to train.',", "waited in town. Training is solo.',"],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/party-one-unit-pure.mjs', pure, mutants: MUTANTS,
  green: 'a party reads as one unit (PU-1 top bar, PU-2 formation, PU-3 one end line, PU-4 summary rows, PU-5 the yard)' })
  .then((code) => process.exit(code));
