// tests/hunt-core/tally.mjs — src/core/hunt/tally.js, the analyzer's pure accumulator (spec §3.6; parity AN-01..05).
// Run by run-all.mjs.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suite35, unit as unitAt, worldOf as worldAt, ctx35 as ctxAt } from './fixtures/h35.js';
import { ROOT, plant } from './fixtures/h1.js';

/* Heroes 1 and 2; monsters 8 (rat) and 9 (slime). */
const ROSTER = { heroes: [1, 2], kinds: { 1: 'hero', 2: 'hero', 8: 'rat', 9: 'slime' } };
const ev = (type, atMs, f) => Object.assign({ type, atMs }, f);
const WINDOW = [
  ev('dmg', 100, { u: 1, t: 8, amount: 5 }),
  ev('dmg', 200, { u: 1, t: 8, amount: 3, ability: 'rend', element: 'physical' }),
  ev('status_tick', 300, { t: 8, status: 'bleed', amount: 2, element: 'physical' }),
  ev('dmg', 300, { u: 1, t: 8, amount: 2, ability: 'bleed', element: 'physical' }),
  ev('dmg', 400, { u: 2, t: 9, amount: 4, ability: 'firebolt', element: 'ember' }),
  ev('dmg', 500, { u: 8, t: 1, amount: 2 }),
  ev('dmg', 600, { u: 9, t: 2, amount: 6, element: 'poison' }),
  ev('kill', 700, { u: 1, t: 8, gold: 7, loot: { rat_tail: 1, bones: 2 } }),
  ev('xp', 700, { u: 1, amount: 10, raw: 5 }),
  ev('xp', 700, { u: 2, amount: 5 }),
  ev('xp', 800, { u: 2, amount: 15, skill: 'magic' }),
  ev('eat', 900, { u: 1, item: 'wheat_bread', source: 'own', gold: 3 }),
  ev('drink', 900, { u: 2, item: 'tea', source: 'store', gold: 5 }),
  ev('cast', 950, { u: 1, ability: 'rend', supply: 'life_rune', source: 'store', gold: 12 }),
  ev('cast', 960, { u: 2, ability: 'firebolt' }),
  ev('heal', 990, { u: 2, t: 1, amount: 9, ability: 'mend' }),
  ev('kill', 999, { u: 9, t: 2 }),
];

const cases = {
  /* AN-01: every field the analyzer reads exists, at zero. */
  fields: (M) => {
    const t = M.tally.emptyTally();
    const want = ['kills', 'deaths', 'xp', 'rawXp', 'magicXp', 'gold', 'loot', 'supplies', 'dealt', 'taken', 'healed'];
    const miss = want.filter((k) => !(k in t));
    if (miss.length) return 'missing ' + miss;
    return JSON.stringify(M.tally.tallyEvents([])) === '{"heroes":{},"party":' + JSON.stringify(t) + '}' ? null : 'an empty window is not empty';
  },
  /* AN-01/04/05: each event credits exactly what it says, to whom it says. */
  'tally-sums-match-events': (M) => {
    const { heroes } = M.tally.tallyEvents(WINDOW, ROSTER);
    const a = heroes[1]; const b = heroes[2];
    const checks = [
      [a.dealt.total, 10], [a.dealt.byAbility.basic, 5], [a.dealt.byAbility.rend, 3], [a.dealt.byAbility.bleed, 2],
      [a.dealt.byElement.physical, 10], [b.dealt.byElement.ember, 4], [a.taken.byMonster.rat, 2], [a.taken.byElement.physical, 2],
      [b.taken.byMonster.slime, 6], [b.taken.byElement.poison, 6], [a.kills, 1], [a.gold, 7], [a.loot.bones, 2], [a.loot.rat_tail, 1],
      [a.xp, 10], [a.rawXp, 5], [b.xp, 5], [b.rawXp, 5], [b.magicXp, 15], [b.healed.total, 9], [b.healed.bySource.mend, 9],
      [b.deaths, 1], [b.kills, 0],
    ];
    const bad = checks.map(([got, want], i) => (got === want ? null : '#' + i + ' ' + got + ' != ' + want)).filter(Boolean);
    return bad.length ? bad.join('; ') : null;
  },
  /* AN-02: the party is the sum of its heroes, every field. */
  'party-equals-sum-of-heroes': (M) => {
    const { heroes, party } = M.tally.tallyEvents(WINDOW, ROSTER);
    const sum = M.tally.addTally(M.tally.addTally(M.tally.emptyTally(), heroes[2]), heroes[1]);
    if (JSON.stringify(sortDeep(sum)) !== JSON.stringify(sortDeep(party))) return 'party ' + JSON.stringify(party) + ' is not the heroes summed';
    return party.dealt.total === 14 && party.kills === 1 && party.deaths === 1 && party.xp === 15 ? null : 'party totals ' + JSON.stringify(party.dealt);
  },
  /* AN-03: own stock costs nothing; store lines carry the store gold; a line of unknown origin is refused. */
  'own-supply-costs-zero': (M) => {
    const { heroes, party } = M.tally.tallyEvents(WINDOW, ROSTER);
    const a = heroes[1].supplies; const b = heroes[2].supplies;
    if (a.own.wheat_bread !== 1 || a.storeGold !== 12 || a.store.life_rune !== 1) return 'hero 1 supplies ' + JSON.stringify(a);
    if (b.store.tea !== 1 || b.storeGold !== 5 || Object.keys(b.own).length) return 'hero 2 supplies ' + JSON.stringify(b);
    if (party.supplies.storeGold !== 17) return 'party store gold ' + party.supplies.storeGold;
    try { M.tally.tallyEvents([ev('eat', 1, { u: 1, item: 'wheat_bread' })], ROSTER); return 'a supply line with no source was counted'; } catch { return null; }
  },
  /* A window is never guessed: no roster, or a credit to a unit that is not a hero, is refused. */
  'refuses-what-it-cannot-place': (M) => {
    const tries = [[WINDOW, null], [[ev('kill', 1, { u: 9, t: 8 })], ROSTER], [[ev('xp', 1, { u: 8, amount: 1 })], ROSTER],
      [[ev('dmg', 1, { u: 1, t: 8, amount: 1.5 })], ROSTER]];
    for (const [evs, r] of tries) {
      try { M.tally.tallyEvents(evs, r); return 'accepted ' + JSON.stringify(evs[0]) + ' with roster ' + JSON.stringify(r); } catch { /* refused */ }
    }
    return null;
  },
  /* A KILL WITH NO DEALER (lane/a-kill-credit-null; balance matrix run 44957840040, cell 1|bis|1:axes|normal). Hero 1's bleed is on a rat
     when its hunt ends and its unit leaves the world (a lone hero's end at a window's first boundary still steps the world once; a party
     member who died or left while the rest hunt on). The bleed ticks the rat dead and damage.js lands it with no dealer (u null). The
     settle tallies every window's events against its members' units (hr-accrue accrue-hunt.js analyzerOf, the one settle every hunt
     runs, viewed or not), and it threw, so that window could never settle. Played on the engine's own status tick, tallied as the settle
     does: nothing throws, no hero is credited the kill, and a kill credited to a unit that is not a hero is still refused. */
  'a-kill-with-no-dealer': async (M) => {
    const { unit, worldOf, ctx35, steps } = await import('./fixtures/h35.js');
    const rat = unit(M, 8, 'mon', { hp: 1, maxHp: 10 });
    rat.statuses = [{ s: 'bleed', src: 1, left: 6000, next: 100, scale: 1000 }];
    const w = worldOf(M, [unit(M, 2, 'hero'), rat]);
    const sc = ctx35(M, 1);
    steps({ world: w, ground: null, grid: null, occ: null }, sc, 0, 3, M.status.tickStatuses);
    const kill = sc.events.find((e) => e.type === 'kill');
    if (!kill || kill.u !== null || kill.t !== 8) return 'CONTROL: the departed hero\'s bleed did not land a kill with no dealer: ' + JSON.stringify(kill);
    let t;
    try { t = M.tally.tallyEvents(sc.events, { heroes: [2], kinds: M.tally.rosterOf(w).kinds }); } catch (e) { return 'the settle\'s tally refused the window: ' + e.message; }
    if (t.party.kills !== 0 || (t.heroes[2] && t.heroes[2].kills !== 0)) return 'a kill with no dealer was credited: ' + JSON.stringify(t.party);
    try { M.tally.tallyEvents([ev('kill', 1, { u: 7, t: 8 })], ROSTER); return 'a kill credited to unit 7, no hero, was accepted'; } catch { return null; }
  },
  /* A HEAL WITH NO HEALER (live P1 2026-12-08, instance 73c5ca6e on the_burning_tower: stalled 7 h, every tick refused "tally: heal ...
     credits unit 8, who is not a hero of this hunt"). The party's healer (unit 8) laid Lingering Mending on heroes 1 and 9, then died; its
     session ended and its unit left the world, the Mending stacks stayed on, src 8, exactly as the stored world held them. The next window's
     first Mending tick credited unit 8, the settle's tally (the heroes still in the instance) refused it, and the same window was refused
     every tick after. Played on the engine's own status tick, tallied as the settle does: the departed healer's tick names no healer, a
     present healer's still names it, nothing throws, only the present healer is credited, and a heal from a stranger is still refused. */
  'a-heal-with-no-healer': async (M) => {
    const { unit, worldOf, ctx35, steps } = await import('./fixtures/h35.js');
    const mend = (src) => ({ s: 'mending', src, left: 4900, next: 900, scale: 1000, amt: 3 });
    const a = unit(M, 1, 'hero', { hp: 500, maxHp: 1000 });
    const b = unit(M, 9, 'hero', { hp: 500, maxHp: 1000 });
    a.statuses = [mend(8)];
    b.statuses = [mend(8), mend(1)];
    const w = worldOf(M, [a, b]);
    const sc = ctx35(M, 1);
    steps({ world: w, ground: null, grid: null, occ: null }, sc, 0, 10, M.status.tickStatuses);
    const heals = sc.events.filter((e) => e.type === 'heal');
    const by = heals.map((e) => e.u + '>' + e.t).join(' ');
    if (by !== 'null>1 null>9 1>9') return 'the Mending ticks named ' + by + ', not null>1 null>9 1>9 (the departed healer none, the present one itself)';
    let t;
    try { t = M.tally.tallyEvents(sc.events, { heroes: [1, 9], kinds: M.tally.rosterOf(w).kinds }); } catch (e) { return 'the settle\'s tally refused the window: ' + e.message; }
    if (t.party.healed.total !== 3 || !t.heroes[1] || t.heroes[1].healed.total !== 3) return 'healing credited ' + JSON.stringify(t.party.healed) + ', not hero 1\'s 3 alone';
    try { M.tally.tallyEvents([ev('heal', 1, { u: 7, t: 1, amount: 3, ability: 'mending' })], ROSTER); return 'a heal credited to unit 7, no hero, was accepted'; } catch { return null; }
  },
  /* A TALLY FAULT NEVER STOPS THE SETTLE (live 2026-12-08: a party hunt stood still 8 h, nobody able to leave, because this tally threw on
     every tick; a-heal-with-no-healer is that cause, this is the class). The tally is display only (the analyzer and the hunt report). On a
     copy whose tallyEvents always throws, the real settle (hr-accrue accrue-hunt.js, the one every hunt runs, viewed or not) lands every
     window, and every value it proposes (XP, drops, gold, stamina, supplies, the death row and its price, the world) is the tree's to the
     byte. Each member's analyzer is left out and counted on `faults`, logged as one line a window with no player in it (hunt-settle.js
     noteFaults). A party that kills and a lone hero who dies, both. With displayOnly's catch taken out the same copy throws (the guard is
     what holds), and a throw in a value the settle proposes still refuses the window (the guard is display only). */
  'a-tally-fault-never-stops-the-settle': async () => {
    const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const { noteFaults, SETTLE_FAULT_TAG } = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/hunt-settle.js')).href);
    const HUNTS = [['mosslight_glade', [20, 20], ['tank', 'healer']], ['krells_hold', [1], ['tank']]];
    const playOn = async (root) => {
      const P = await loadPlay(root);
      return HUNTS.map(([hunt, L, roles]) => {
        const wins = [];
        /* (Balanced: a tank's default is Defensive since 2026-12-22, and the lone one must die here. Muster Barrows, not the Warrens: with Stand Fast
           on its bar a lone Level 1 tank lives through six minutes there since 2026-12-23. Krell's Hold since a pack rests round its room, 2026-12-27: he lives through six at the Barrows too) */
        P.run(hunt, L, roles, { spanMs: 6 * 60000, windowMs: 120000, dropEnded: true, options: () => ({ stance: 'balanced' }), onWindow: (out) => {
          const { faults, members, ...rest } = out;
          wins.push({ out, faults: faults || [], value: JSON.stringify({ ...rest, members: members.map(({ analyzer, ...m }) => m) }) });
        } });
        return wins;
      });
    };
    const on = async (edits) => { const p = plant(edits, PLAY_TREES); try { return await playOn(p.root); } finally { p.done(); } };
    const real = await playOn(ROOT);
    const seen = real.flat().flatMap((w) => w.out.members);
    const sum = (f) => seen.reduce((a, m) => a + f(m), 0);
    if (real.flat().some((w) => w.faults.length) || seen.some((m) => !m.analyzer)) return 'CONTROL: the tree\'s settle faulted or proposed no analyzer';
    if (!(sum((m) => m.delta.journal.meta.kills) > 0 && sum((m) => Object.keys(m.delta.items || {}).length) > 0 && sum((m) => m.delta.level_xp || 0) > 0)) return 'CONTROL: no kills, drops or Level XP';
    if (!seen.some((m) => m.delta.deaths && Object.keys(m.hunt.death_xp[0] || {}).length && m.hunt.ended && m.hunt.ended.reason === 'died')) return 'CONTROL: nobody died with a price';
    if (!seen.some((m) => m.hunt.stamina < 12 * 3600000)) return 'CONTROL: no stamina was spent';
    const THROWS = ['src/core/hunt/tally.js', 'export function tallyEvents(events, roster = null) {\n', "export function tallyEvents(events, roster = null) {\n  throw new Error('tally: a forced fault');\n"];
    const hurt = await on([THROWS]);
    for (const [i, runs] of hurt.entries()) {
      if (runs.length !== real[i].length) return HUNTS[i][0] + ': ' + runs.length + ' windows landed, the tree\'s ' + real[i].length;
      for (const [j, w] of runs.entries()) {
        const at = HUNTS[i][0] + ' window ' + j + ': ';
        if (w.value !== real[i][j].value) return at + 'a value the settle proposes moved when the tally threw';
        if (w.out.members.some((m) => m.analyzer !== null)) return at + 'an analyzer was proposed off a tally that threw';
        const heroes = w.out.members.filter((m) => Number.isInteger(m.summary.unitIdEver)).length;
        if (w.faults.length !== heroes || w.faults.some((f) => f.part !== 'analyzer' || !/forced fault/.test(f.why))) return at + 'the faults read ' + JSON.stringify(w.faults);
      }
    }
    const lines = [], w0 = hurt[0][0];
    noteFaults({ id: 'i-0', hunt: HUNTS[0][0] }, w0.faults, (l) => lines.push(l));
    const said = lines.length === 1 && lines[0].startsWith(SETTLE_FAULT_TAG + ' ') ? JSON.parse(lines[0].slice(SETTLE_FAULT_TAG.length + 1)) : null;
    if (!said || said.instance !== 'i-0' || said.parts.analyzer !== 2 || !/forced fault/.test(said.why)) return 'the window\'s faults were logged as ' + JSON.stringify(lines);
    if (w0.out.members.some((m) => lines[0].includes(m.key) || lines[0].includes(String(m.user)))) return 'the fault line names a player: ' + lines[0];
    const BARE = ['supabase/functions/hr-accrue/accrue-hunt.js', '  try { return build(); } catch (e) { faults.push({ key, part, why: String((e && e.message) || e).slice(0, 160) }); return null; }', '  return build();'];
    try { await on([THROWS, BARE]); return 'with displayOnly\'s catch taken out the settle still landed: the case proves nothing'; } catch (e) { if (!/forced fault/.test(e.message)) return 'the bare settle threw for another reason: ' + e.message; }
    const VALUE = ['supabase/functions/hr-accrue/accrue-hunt.js', '  const goldDelta = Math.floor(state.gold || 0);\n', "  const goldDelta = Math.floor(state.gold || 0);\n  throw new Error('settle: a forced value fault');\n"];
    try { await on([VALUE]); return 'a throw in a value the settle proposes was swallowed'; } catch (e) { return /forced value fault/.test(e.message) ? null : 'the value fault threw for another reason: ' + e.message; }
  },
  /* The accumulator: windows folded one by one equal the whole session at once. */
  'windows-fold-to-the-session': (M) => {
    const whole = M.tally.tallyEvents(WINDOW, ROSTER).party;
    const acc = M.tally.emptyTally();
    for (const [i, j] of [[0, 3], [3, 8], [8, 9], [9, WINDOW.length]]) M.tally.addTally(acc, M.tally.tallyEvents(WINDOW.slice(i, j), ROSTER).party);
    return JSON.stringify(sortDeep(acc)) === JSON.stringify(sortDeep(whole)) ? null : 'folded windows ' + JSON.stringify(acc) + ' != ' + JSON.stringify(whole);
  },
  /* AN-06 THE HUNT REPORT'S RISK (GR-66, FB-7): the lowest health each hero reached with the monster and blow (a tie keeps the earlier
     blow), and its close calls: each blow that takes it from at least a quarter of its health to under it, a second fall after a heal
     counted again, a blow already under it never. A hero's own spell and a blow at a monster count nothing. */
  'report-risk': (M) => {
    const w = [
      ev('dmg', 100, { u: 8, t: 1, amount: 50, hp: 350, max: 400 }),
      ev('dmg', 200, { u: 8, t: 1, amount: 260, hp: 90, max: 400, ability: 'gnaw' }),      // 340 -> 90: under a quarter (100), a close call
      ev('dmg', 300, { u: 9, t: 1, amount: 10, hp: 80, max: 400 }),                       // already under: no second call; the lowest, 200 pm
      ev('heal', 350, { u: 2, t: 1, amount: 300, ability: 'mend' }),
      ev('dmg', 400, { u: 9, t: 1, amount: 300, hp: 80, max: 400, ability: 'spit' }),     // 380 -> 80: a second close call, the same low, later
      ev('dmg', 500, { u: 1, t: 8, amount: 7 }),
      ev('dmg', 600, { u: 9, t: 2, amount: 100, hp: 900, max: 1000 }),
      ev('dmg', 650, { u: 8, t: 2, amount: 500, hp: 400, max: 1000, ability: 'gnaw' }),   // 900 -> 400: under half, not under a quarter
      ev('dmg', 700, { u: 9, t: 2, amount: 0, hp: 400, max: 1000 }),                     // a glance: the same low, later
    ];
    const { heroes, party } = M.tally.tallyEvents(w, ROSTER);
    const a = heroes[1].report, b = heroes[2].report;
    const bad = [];
    if (JSON.stringify(a.low) !== JSON.stringify({ pm: 200, by: 'slime', blow: 'basic', at: 300 })) bad.push('hero 1 low ' + JSON.stringify(a.low));
    if (a.close !== 2) bad.push('hero 1 close calls ' + a.close + ' != 2');
    if (JSON.stringify(b.low) !== JSON.stringify({ pm: 400, by: 'rat', blow: 'gnaw', at: 650 }) || b.close !== 0) bad.push('hero 2 ' + JSON.stringify(b));
    if (party.report.low.pm !== 200 || party.report.close !== 2) bad.push('the party ' + JSON.stringify(party.report));
    const bare = M.tally.tallyEvents([ev('dmg', 1, { u: 8, t: 1, amount: 5 })], ROSTER).heroes[1];
    if (bare.report.low !== null) bad.push('a blow with no HP reading made a low: ' + JSON.stringify(bare.report.low));
    return bad.length ? bad.join('; ') : null;
  },
  /* AN-07 THE RULES BLOCK: each bar rule's uses (a cast, a shot, a meal, a drink the bar picked: they name their rule) and why a rule whose
     conditions held could not act; a cast no rule picked counts nothing, and a monster's wait is no hero's. */
  'report-rules': (M) => {
    const w = [
      ev('cast', 1, { u: 1, ability: 'rend', rule: 'e0000aa01' }), ev('cast', 2, { u: 1, ability: 'rend', rule: 'e0000aa01' }),
      ev('shot', 3, { u: 1, t: 8, item: 'bronze_arrow', rule: 'd_attack' }), ev('eat', 4, { u: 1, item: 'wheat_bread', source: 'own', rule: 'e0000bb02' }),
      ev('drink', 5, { u: 2, item: 'tea', source: 'store', gold: 1, rule: 'e0000cc03' }), ev('cast', 6, { u: 2, ability: 'mend' }),
      ev('rule_wait', 7, { u: 2, t: 2, rule: 'e0000dd04', rule_label: 'mend', why: 'mana' }),
      ev('rule_wait', 8, { u: 2, t: 2, rule: 'e0000dd04', rule_label: 'mend', why: 'cooldown' }),
      ev('rule_wait', 9, { u: 2, t: 2, rule: 'e0000dd04', rule_label: 'mend', why: 'mana' }),
      ev('rule_wait', 10, { u: 8, t: 8, rule: 'x', why: 'mana' }),
    ];
    const { heroes } = M.tally.tallyEvents(w, ROSTER);
    const a = heroes[1].report, b = heroes[2].report;
    const want = [[a.fired, { e0000aa01: 2, d_attack: 1, e0000bb02: 1 }], [b.fired, { e0000cc03: 1 }], [b.waits, { e0000dd04: { mana: 2, cooldown: 1 } }], [a.waits, {}]];
    const bad = want.filter(([got, x]) => JSON.stringify(sortDeep(got)) !== JSON.stringify(sortDeep(x))).map(([got, x]) => JSON.stringify(got) + ' != ' + JSON.stringify(x));
    return bad.length ? bad.join('; ') : null;
  },
  /* AN-08 THE REPORT FOLDS THE SAME HOWEVER THE WINDOWS ARE CUT (a hunt viewed and closed): every cut of a window, folded window by
     window, is the whole window's report, hero by hero; and the fold never changes the reports it reads. */
  'report-windows-fold': (M) => {
    const w = [
      ev('dmg', 100, { u: 8, t: 1, amount: 260, hp: 90, max: 400 }), ev('cast', 150, { u: 1, ability: 'rend', rule: 'r1' }),
      ev('heal', 180, { u: 2, t: 1, amount: 300, ability: 'mend' }), ev('dmg', 200, { u: 9, t: 1, amount: 300, hp: 90, max: 400, ability: 'spit' }),
      ev('rule_wait', 250, { u: 2, t: 2, rule: 'r2', why: 'mana' }), ev('dmg', 300, { u: 9, t: 2, amount: 600, hp: 300, max: 1000 }),
      ev('cast', 400, { u: 1, ability: 'rend', rule: 'r1' }),
    ];
    const whole = M.tally.tallyEvents(w, ROSTER);
    for (let i = 1; i < w.length; i++) {
      const acc = { 1: M.tally.emptyTally(), 2: M.tally.emptyTally() };
      for (const part of [w.slice(0, i), w.slice(i)]) {
        const t = M.tally.tallyEvents(part, ROSTER);
        for (const id of [1, 2]) if (t.heroes[id]) { const before = JSON.stringify(t.heroes[id].report); M.tally.addTally(acc[id], t.heroes[id]); if (JSON.stringify(t.heroes[id].report) !== before) return 'the fold changed the report it read'; }
      }
      for (const id of [1, 2]) {
        if (JSON.stringify(sortDeep(acc[id].report)) !== JSON.stringify(sortDeep(whole.heroes[id].report))) {
          return 'cut at ' + i + ', hero ' + id + ': ' + JSON.stringify(acc[id].report) + ' != ' + JSON.stringify(whole.heroes[id].report);
        }
      }
    }
    return whole.heroes[1].report.low.at === 100 && whole.heroes[1].report.close === 2 ? null : 'CONTROL: the window ' + JSON.stringify(whole.heroes[1].report);
  },
  /* AN-09 THE ONE WORD (data/hunt-report.js): Safe with no hero under half its health, Close under half, Near death under a tenth or at
     three close calls; never struck reads Safe. The party reads its lowest hero and every hero's close calls. */
  'report-word': async (M) => {
    const R = await import(pathToFileURL(join(M.root, 'src/core/hunt/report.js')).href + M.V);
    const cases = [[null, 0, 'safe'], [500, 0, 'safe'], [499, 0, 'close'], [100, 2, 'close'], [99, 0, 'near'], [700, 3, 'near'], [0, 0, 'near']];
    for (const [pm, close, want] of cases) if (R.riskWord(pm, close) !== want) return 'riskWord(' + pm + ', ' + close + ') = ' + R.riskWord(pm, close) + ', not ' + want;
    /* the party: its heroes' reports folded as the tally folds them (tally.js addTally) */
    const hero = (pm, at, close) => ({ report: { low: { pm, by: 'rat', blow: 'basic', at }, close, fired: {}, waits: {} } });
    const p = M.tally.addTally(M.tally.addTally(M.tally.emptyTally(), hero(600, 1, 1)), hero(450, 2, 2)).report;
    return p.low.pm === 450 && p.close === 3 && R.riskWord(p.low.pm, p.close) === 'near' ? null : 'the party ' + JSON.stringify(p);
  },
  /* AN-10 THE ENGINE SAYS IT: a blow at a hero carries the HP it left and the hero's max (damage.js landHit), the reading the report folds;
     a blow at a monster carries neither. */
  'report-blow-reading': (M) => {
    const hero = unitAt(M, 1, 'hero', { hp: 400, maxHp: 400 }), rat = unitAt(M, 8, 'mon', { hp: 50, maxHp: 50 });
    const w = worldAt(M, [hero, rat]);
    const sc = ctxAt(M, 2);
    M.damage.landHit({ world: w, ground: null, grid: null, occ: null }, sc, rat, hero, 30, null, null, false);
    M.damage.landHit({ world: w, ground: null, grid: null, occ: null }, sc, hero, rat, 7, null, null, false);
    const atHero = sc.events.find((e) => e.type === 'dmg' && e.t === 1), atRat = sc.events.find((e) => e.type === 'dmg' && e.t === 8);
    if (!atHero || atHero.hp !== hero.hp || atHero.max !== 400 || atHero.hp + atHero.amount !== 400) return 'the blow at the hero reads ' + JSON.stringify(atHero) + ' beside HP ' + hero.hp;
    if (!atRat || 'hp' in atRat || 'max' in atRat) return 'the blow at the monster carries a reading: ' + JSON.stringify(atRat);
    const t = M.tally.tallyEvents(sc.events, M.tally.rosterOf(w));
    return t.heroes[1] && t.heroes[1].report.low && t.heroes[1].report.low.pm === Math.floor((hero.hp * 1000) / 400) ? null : 'the tally read ' + JSON.stringify(t.heroes[1] && t.heroes[1].report);
  },
  /* AN-12 THE DANGER SCALE'S DEPTH AND FALLS (R2, lane/r2-danger-falls; danger.js pullEnds' `danger` events): every hero of the hunt is
     credited the company's deepest step and each fall back or death with its cause ({ at, from, to, hero (a seat), pm, monster }); the
     party's fold of its heroes keeps each fall once; every cut of the window folds to the whole; the list keeps the last fallsMax; and the
     proposal is the database's shape (1057-danger-falls.sql hr_hunt_report_ok: a fall never climbs, reads under a stance's trigger, names a
     one-digit seat and an id). */
  'report-danger': async (M) => {
    const R = await import(pathToFileURL(join(M.root, 'src/core/hunt/report.js')).href + M.V);
    const { HUNT_REPORT } = await import(pathToFileURL(join(M.root, 'src/data/hunt-report.js')).href + M.V);
    const w = [
      ev('danger', 1000, { step: 10, to: 11, low: 600, why: 'climb', risk: 'steady' }),
      ev('dmg', 1500, { u: 8, t: 1, amount: 50, hp: 80, max: 400 }),
      ev('danger', 2000, { step: 11, to: 0, low: 200, why: 'fall', risk: 'steady', hero: 1, monster: 'rat' }),
      ev('danger', 3000, { step: 0, to: 0, low: 0, why: 'death', risk: 'careful', hero: 0, monster: 'slime' }),
      ev('danger', 4000, { step: 0, to: 1, low: 900, why: 'climb', risk: 'careful' }),
      ev('danger', 5000, { step: 1, to: 1, low: 300, why: 'fall', risk: 'careful' }),
    ];
    const want = [{ at: 2000, from: 11, to: 0, hero: 1, pm: 200, monster: 'rat' }, { at: 3000, from: 0, to: 0, hero: 0, pm: 0, monster: 'slime' },
      { at: 5000, from: 1, to: 1, pm: 300, monster: 'unknown' }];
    const whole = M.tally.tallyEvents(w, ROSTER);
    for (const id of [1, 2]) {
      const r = whole.heroes[id] && whole.heroes[id].report;
      if (!r || r.deep !== 11 || JSON.stringify(r.falls) !== JSON.stringify(want)) return 'hero ' + id + ' reads ' + JSON.stringify(r && { deep: r.deep, falls: r.falls });
    }
    if (JSON.stringify(whole.party.report.falls) !== JSON.stringify(want) || whole.party.report.deep !== 11) return 'the party reads ' + JSON.stringify(whole.party.report.falls);
    for (let i = 1; i < w.length; i++) {
      const acc = { 1: M.tally.emptyTally(), 2: M.tally.emptyTally() };
      for (const part of [w.slice(0, i), w.slice(i)]) {
        const t = M.tally.tallyEvents(part, ROSTER);
        for (const id of [1, 2]) if (t.heroes[id]) M.tally.addTally(acc[id], t.heroes[id]);
      }
      for (const id of [1, 2]) {
        const a = acc[id].report;
        if (a.deep !== 11 || JSON.stringify(a.falls) !== JSON.stringify(want)) return 'cut at ' + i + ', hero ' + id + ' folds to ' + JSON.stringify({ deep: a.deep, falls: a.falls });
      }
    }
    /* the last fallsMax, oldest dropped */
    const many = Array.from({ length: HUNT_REPORT.fallsMax + 3 }, (_, i) => ev('danger', 100 * (i + 1), { step: 50, to: 32, low: 100, why: 'fall', risk: 'steady', hero: 0, monster: 'rat' }));
    const kept = M.tally.tallyEvents(many, ROSTER).heroes[1].report.falls;
    if (kept.length !== HUNT_REPORT.fallsMax || kept[0].at !== 400) return 'the falls kept ' + kept.length + ' from ' + (kept[0] && kept[0].at) + ', not the last ' + HUNT_REPORT.fallsMax;
    /* the proposal: the deep step and the falls the database accepts; a fall that climbs, reads over every trigger, names a seat of two digits
       or a monster that is no id is dropped; no deep step past the scale (and so no falls) */
    const good = whole.heroes[1].report;
    const p = R.reportProposal(Object.assign({}, good, { falls: [...good.falls, { at: 6000, from: 1, to: 9, pm: 10, monster: 'rat' },
      { at: 6100, from: 1, to: 0, pm: 999, monster: 'rat' }, { at: 6200, from: 1, to: 0, hero: 12, pm: 10, monster: 'rat' }, { at: 6300, from: 1, to: 0, pm: 10, monster: 'Rat' }] }), null, null);
    if (p.deep !== 11 || JSON.stringify(p.falls) !== JSON.stringify(want)) return 'the proposal reads ' + JSON.stringify({ deep: p.deep, falls: p.falls });
    const past = R.reportProposal(Object.assign({}, good, { deep: 1e6 }), null, null);
    if ('deep' in past || 'falls' in past) return 'a step past the scale was proposed: ' + JSON.stringify(past).slice(0, 200);
    if ('falls' in R.reportProposal(R.emptyReport(), null, null) || 'deep' in M.tally.tallyEvents(WINDOW, ROSTER).heroes[1].report) return 'a hunt off the scale reads a depth';
    return null;
  },
  /* THE LEDGER (19-power-ledger L7), on the Danger scale only (the roster's `scale`): the company's healing by source and damage taken by
     seat, every hero alike; each hero's own store bill and time by the step bucket it stood at, the step walked off the window's pull ends.
     Any cut of the windows folds to the same; off the scale none of it is counted; the proposal keeps the database's shape. */
  'report-ledger': async (M) => {
    const R = await import(pathToFileURL(join(M.root, 'src/core/hunt/report.js')).href + M.V);
    const { HUNT_REPORT } = await import(pathToFileURL(join(M.root, 'src/data/hunt-report.js')).href + M.V);
    const W = HUNT_REPORT.supStep;
    const w = [
      ev('heal', 1000, { u: 2, t: 1, amount: 40, ability: 'mend' }),
      ev('dmg', 1200, { u: 8, t: 1, amount: 64 }),
      ev('eat', 1300, { u: 1, item: 'salted_fish', source: 'store', gold: 7 }),
      ev('danger', 2000, { step: 6 * W + 3, to: 7 * W, low: 600, why: 'climb', risk: 'steady' }),
      ev('heal', 2500, { u: 1, t: 1, amount: 10, item: 'salted_fish' }),
      ev('heal', 2600, { u: 9, t: 8, amount: 99, spell: 'ooze' }),
      ev('dmg', 2700, { u: 9, t: 2, amount: 20 }),
      ev('dmg', 2800, { u: 1, t: 8, amount: 300 }),
      ev('drink', 2900, { u: 2, item: 'tea', source: 'store', gold: 3 }),
      ev('eat', 2950, { u: 2, item: 'tea', source: 'own' }),
    ];
    const scale = (from, to) => ({ step: 7 * W, fromMs: from, toMs: to, seats: { 1: 0, 2: 3 } });
    const roster = (from, to) => Object.assign({}, ROSTER, { scale: scale(from, to) });
    const want = {
      1: { heal: { mend: 40, salted_fish: 10 }, took: { 0: 64, 3: 20 }, sup: { [6 * W]: [7, 1000], [7 * W]: [0, 2000] } },
      2: { heal: { mend: 40, salted_fish: 10 }, took: { 0: 64, 3: 20 }, sup: { [6 * W]: [0, 1000], [7 * W]: [3, 2000] } },
    };
    const pick = (r) => JSON.stringify({ heal: r.heal, took: r.took, sup: r.sup });
    const whole = M.tally.tallyEvents(w, roster(1000, 4000));
    for (const id of [1, 2]) if (pick(whole.heroes[id].report) !== JSON.stringify(want[id])) return 'hero ' + id + ' reads ' + pick(whole.heroes[id].report) + ', not ' + JSON.stringify(want[id]);
    /* any cut: each window its own span and end step (the world's after it) */
    for (let i = 1; i < w.length; i++) {
      const cut = w[i].atMs, acc = { 1: M.tally.emptyTally(), 2: M.tally.emptyTally() };
      const parts = [[w.slice(0, i), 1000, cut, w.slice(0, i).some((e) => e.type === 'danger') ? 7 * W : 6 * W + 3], [w.slice(i), cut, 4000, 7 * W]];
      for (const [part, from, to, end] of parts) {
        const t = M.tally.tallyEvents(part, Object.assign({}, ROSTER, { scale: { step: end, fromMs: from, toMs: to, seats: { 1: 0, 2: 3 } } }));
        for (const id of [1, 2]) if (t.heroes[id]) M.tally.addTally(acc[id], t.heroes[id]);
      }
      for (const id of [1, 2]) if (pick(acc[id].report) !== JSON.stringify(want[id])) return 'cut at ' + cut + ', hero ' + id + ' folds to ' + pick(acc[id].report);
    }
    /* off the scale: nothing */
    const off = M.tally.tallyEvents(w, ROSTER).heroes[1].report;
    if ('heal' in off || 'took' in off || 'sup' in off) return 'a hunt off the scale counts a ledger: ' + pick(off);
    /* the proposal: the database's shape (ids, seats of one digit, [gold, ms] pairs, buckets on the scale) */
    const p = R.reportProposal(Object.assign({}, whole.heroes[1].report, { heal: { mend: 40, Bad: 3 }, took: { 0: 64, 12: 5 }, sup: { [6 * W]: [7, 1000], 99999: [1, 1], x: [1, 1] } }), null, null);
    if (JSON.stringify({ heal: p.heal, took: p.took, sup: p.sup }) !== JSON.stringify({ heal: { mend: 40 }, took: { 0: 64 }, sup: { [6 * W]: [7, 1000] } })) return 'the proposal reads ' + JSON.stringify({ heal: p.heal, took: p.took, sup: p.sup });
    return null;
  },
  /* AN-11 THE PROPOSAL IS IN THE DATABASE'S SHAPE (1053-hunt-report.sql hr_hunt_report_ok refuses any other, and a refused window counts
     toward a forfeit): ids [a-z0-9_] (a rule's 24 long), reasons [a-z_], at most 32 rules and 8 reasons a rule; a good report goes through
     whole, empty parts left out. */
  /* THE AVERAGE FIGHT (Tyler 2026-12-31): the packs the party cleared and the time it spent fighting, every hero alike. A retreat clears nothing
     and its time counts toward the pack; the walk and the rest count for nothing; any cut of the windows, mid-fight too, adds to the same two
     sums; a real hunt's fights are timed off the engine's own pulls. */
  'report-fights': async (M) => {
    const R = await import(pathToFileURL(join(M.root, 'src/core/hunt/report.js')).href + M.V);
    const end = (at, why, cleared) => ev('danger', at, { step: 5, to: 5, low: 600, why, risk: 'bold', ...(cleared ? { cleared: true } : {}) });
    const w = [ev('pull', 2000, { pocket: 0 }), end(12000, 'hold', true), ev('pull', 15000, { pocket: 1 }), end(20000, 'fall', false),
      ev('pull', 30000, { pocket: 1 }), end(37000, 'climb', true), ev('pull', 40000, { pocket: 2 })];
    const on = (at) => (at >= 2000 && at < 12000) || (at >= 15000 && at < 20000) || (at >= 30000 && at < 37000) || at >= 40000;
    const read = (from, to) => M.tally.tallyEvents(w.filter((e) => e.atMs >= from && e.atMs < to), Object.assign({}, ROSTER, { scale: { step: 5, fromMs: from, toMs: to, seats: { 1: 0, 2: 1 }, fighting: on(to - 1) } })).heroes;
    const want = '[2,25000]', whole = read(1000, 43000);
    for (const id of [1, 2]) if (JSON.stringify(whole[id].report.fights) !== want) return 'hero ' + id + ' reads ' + JSON.stringify(whole[id].report.fights) + ', not ' + want;
    for (let a = 1500; a < 43000; a += 1500) {
      for (let b = a + 1000; b < 43000; b += 7000) {
        const sum = [read(1000, a), read(a, b), read(b, 43000)].reduce((acc, t) => R.addReport(acc, t[1] && t[1].report), null);
        if (JSON.stringify(sum.fights) !== want) return 'cut at ' + a + ' and ' + b + ' it folds to ' + JSON.stringify(sum.fights);
      }
    }
    if (JSON.stringify(R.reportProposal(whole[1].report, null, null).fights) !== want) return 'the proposal reads ' + JSON.stringify(R.reportProposal(whole[1].report, null, null).fights);
    if ('fights' in R.reportProposal(Object.assign({}, whole[1].report, { fights: [1, 1e13] }), null, null)) return 'the proposal keeps a pair the database refuses';
    if ('fights' in M.tally.tallyEvents(w, ROSTER).heroes || M.tally.tallyEvents(w.concat(ev('dmg', 41000, { u: 1, t: 8, amount: 1 })), ROSTER).heroes[1].report.fights) return 'a hunt off the scale times its fights';
    /* what the player reads: no figure under the first packs, then the time over them */
    const S = await import(pathToFileURL(join(M.root, 'src/session/report-sections.js')).href + M.V), { HUNT_REPORT: H } = await import(pathToFileURL(join(M.root, 'src/data/hunt-report.js')).href + M.V);
    const avg = (f) => S.fightMsOf(S.reportFrom({ close: 1, fights: f }));
    if (avg([H.fightsMin - 1, 90000]) !== null || avg([H.fightsMin, H.fightsMin * 24000]) !== 24000 || avg([20, 'x']) !== null || S.fightMsOf(S.reportFrom({ close: 1 })) !== null) return 'the average reads ' + [avg([H.fightsMin - 1, 90000]), avg([H.fightsMin, H.fightsMin * 24000]), avg([20, 'x'])];
    return null;
  },
  /* HOW OFTEN EACH WORN TRAIT HELPED (Tyler 2026-12-28): a hero's own hits, hits taken and heals, and how many its Trait held on; no tick, no
     food, no monster's own, each hero its own; said for the Traits worn alone, a Trait that never held at 0, and two windows add up. */
  'report-traits': async (M) => {
    const R = await import(pathToFileURL(join(M.root, 'src/core/hunt/report.js')).href + M.V), { TRAITS } = await import(pathToFileURL(join(M.root, 'src/data/traits.js')).href + M.V);
    const w = [
      ev('dmg', 1000, { u: 1, t: 8, amount: 5, tr: 'rams_head,snuffed' }), ev('dmg', 1100, { u: 1, t: 8, amount: 5 }), ev('dmg', 1150, { u: 1, t: 8, amount: 1, dot: true, tr: 'rams_head' }),
      ev('dmg', 1200, { u: 8, t: 1, amount: 5, tr: 'numbed,hasks_bargain' }), ev('dmg', 1300, { u: 8, t: 1, amount: 5 }), ev('dmg', 1350, { u: 9, t: 2, amount: 5 }), ev('dmg', 1360, { u: null, t: 1, amount: 5 }),
      ev('heal', 1400, { u: 2, t: 1, amount: 9, ability: 'greater_mend', tr: 'keepers_carry' }), ev('heal', 1450, { u: 2, t: 1, amount: 2, ability: 'no_ability', tr: 'keepers_carry' }), ev('heal', 1500, { u: 1, t: 1, amount: 4, item: 'wheat_bread' }), ev('heal', 1600, { u: 9, t: 8, amount: 4, spell: 'ooze' }),
    ];
    const t = M.tally.tallyEvents(w, Object.assign({}, ROSTER, { scale: { step: 600, fromMs: 1000, toMs: 2000, seats: { 1: 0, 2: 1 } } })).heroes;
    const say = (r, ids) => JSON.stringify(R.reportProposal(r, null, null, null, ids && ids.map((id) => ({ id, rank: 1 }))).tr), one = say(t[1].report, ['rams_head', 'full_wick', 'numbed', 'keepers_carry', 'brimful', 'no_such', 'hasks_bargain']);
    if (one !== '{"rams_head":1,"rams_head_of":2,"full_wick":0,"full_wick_of":2,"numbed":1,"numbed_of":2,"hasks_bargain":0,"hasks_bargain_of":2}') return 'hero 1 reads ' + one;
    if (say(t[2].report, ['keepers_carry', 'numbed']) !== '{"keepers_carry":1,"keepers_carry_of":1,"numbed":0,"numbed_of":1}') return 'hero 2 reads ' + say(t[2].report, ['keepers_carry', 'numbed']);
    if (say(t[1].report, null) !== undefined) return 'with nothing worn it reads ' + say(t[1].report, null);
    const both = say(R.addReport(t[1].report, t[1].report), ['rams_head']);
    if (both !== '{"rams_head":2,"rams_head_of":4}') return 'two windows read ' + both;
    /* the database's cap (3591-trait-report.sql: 80 keys of 32 letters) holds the most a hero can wear: past it every settle of that hero is refused */
    const { GEAR_STEPS: G } = await import(pathToFileURL(join(M.root, 'src/data/gear-steps.js')).href + M.V), most = 2 * Object.values(G.traitSlots).flat().length * Math.max(...Object.values(G.traitsByRarity));
    if (most > 80) return 'a hero can wear Traits of ' + most + ' keys, past the database\'s 80';
    const odd = Object.keys(TRAITS).filter((id) => !/^[a-z0-9_]{1,29}$/.test(id) || Object.hasOwn(TRAITS, id + '_of'));
    return odd.length ? 'a Trait id the report cannot carry: ' + odd.join() : null;
  },
  'report-proposal-shape': async (M) => {
    const R = await import(pathToFileURL(join(M.root, 'src/core/hunt/report.js')).href + M.V);
    const good = { low: { pm: 40, by: 'rat', blow: 'basic', at: 5 }, close: 1, fired: { e1: 2 }, waits: { e2: { mana: 1 } } };
    const p = R.reportProposal(good, [['e1', 'rend', 0]], { w: 2, a: 6, n: 3 });
    if (JSON.stringify(p) !== JSON.stringify(Object.assign({}, good, { bar: [['e1', 'rend', 0]], gear: { w: 2, a: 6, n: 3 } }))) return 'a good report moved: ' + JSON.stringify(p);
    if (JSON.stringify(R.reportProposal(R.emptyReport(), null, null)) !== '{}') return 'an empty report proposed ' + JSON.stringify(R.reportProposal(R.emptyReport(), null, null));
    const fired = Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['r' + String(i).padStart(2, '0'), 1]).concat([['Bad Rule', 1], ['x'.repeat(25), 1]]));
    const waits = { e3: Object.fromEntries(['mana', 'cooldown', 'no_stock', 'no_target', 'out_of_range', 'gold_short', 'level', 'aa', 'bb', 'Odd1'].map((w) => [w, 1])) };
    const bad = R.reportProposal({ low: { pm: 10, by: 'Rat King', blow: 'basic', at: 1 }, close: 0, fired, waits }, null, null);
    const ok = (o, re, max) => Object.keys(o).length <= max && Object.keys(o).every((k) => re.test(k));
    if ('low' in bad || !ok(bad.fired, /^[a-z0-9_]{1,24}$/, 32) || Object.keys(bad.fired).length !== 32 || !ok(bad.waits.e3, /^[a-z_]{1,16}$/, 8)) return 'a report past the shape was proposed: ' + JSON.stringify(bad).slice(0, 300);
    return null;
  },
  /* rosterOf reads heroes and monster kinds off the world. */
  'roster-from-world': (M) => {
    const w = M.worldstate.makeWorld({ units: [{ id: 1, side: 'hero', kind: 'hero' }, { id: 8, side: 'mon', kind: 'rat' }] });
    const r = M.tally.rosterOf(w);
    return JSON.stringify(r) === '{"heroes":[1],"kinds":{"1":"hero","8":"rat"}}' ? null : 'roster ' + JSON.stringify(r);
  },
  /* SUSTAIN IS ASKED FOR (Balance Lab phase 2): the settle asks for none, so its tally is the old one to the byte: the block at zero, and a
     window whose only news is a rule waiting for mana makes no hero (the analyzer would read zeros where it read null). Asked, it counts. */
  'sustain-asked-for-only': (M) => {
    const plain = M.tally.tallyEvents(SUSTAIN_WINDOW, ROSTER);
    const zero = JSON.stringify(M.tally.emptyTally().sustain);
    for (const [id, h] of Object.entries(plain.heroes)) if (JSON.stringify(h.sustain) !== zero) return 'hero ' + id + ' counted sustain unasked: ' + JSON.stringify(h.sustain);
    const wait = [ev('rule_wait', 1, { u: 2, t: 2, rule: 'r1', rule_label: 'mend', why: 'mana' })];
    /* (FB-7: a wait is the hunt report's, counted always, so the hero is made for its `report`; its sustain stays zero unasked) */
    const unasked = M.tally.tallyEvents(wait, ROSTER).heroes[2];
    if (unasked && JSON.stringify(unasked.sustain) !== zero) return 'a mana wait counted sustain unasked: ' + JSON.stringify(unasked.sustain);
    if (!unasked || !unasked.report.waits.r1 || unasked.report.waits.r1.mana !== 1) return 'the report did not count the wait: ' + JSON.stringify(unasked && unasked.report);
    const asked = M.tally.tallyEvents(wait, { ...ROSTER, sustain: true }).heroes[2];
    return asked && asked.sustain.mana.waits === 1 && asked.sustain.waitsBy.mend === 1 ? null : 'asked, a mana wait was not counted: ' + JSON.stringify(asked && asked.sustain);
  },
  /* Every source lands in its own line, on the hero it happened to. */
  'sustain-by-source': (M) => {
    const { heroes, party } = M.tally.tallyEvents(SUSTAIN_WINDOW, { ...ROSTER, sustain: true });
    const a = heroes[1].sustain, b = heroes[2].sustain;
    const checks = [
      ['hero 1 swing', a.takenBy.swing, 2], ['hero 1 spell', a.takenBy.spell, 7], ['hero 1 status', a.takenBy.status, 3],
      ['hero 2 swing', b.takenBy.swing, 6], ['hero 1 ally heal', a.healIn.ally, 9], ['hero 1 food', a.healIn.food, 4], ['hero 2 self heal', b.healIn.self, 5],
      ['hero 2 mana spent', b.mana.spent, 11 + 3], ['hero 2 mana back', b.mana.back, 2], ['hero 1 mana spent', a.mana.spent, 0], ['hero 2 waits', b.mana.waits, 1],
      ['hero 2 waits by', b.waitsBy.mend, 1], ['hero 1 waits (a cooldown is not mana)', a.mana.waits, 0], ['no regen without anchors', a.healIn.regen + b.healIn.regen, 0],
      ['the party', party.sustain.takenBy.swing, 8],
    ];
    const bad = checks.filter(([, got, want]) => got !== want).map(([w, got, want]) => w + ' ' + got + ' != ' + want);
    return bad.length ? bad.join('; ') : null;
  },
  /* REGENERATION closes the window: start 50, lost 2 + 7 + 3, healed 9 + 4, end 60, so 9 came back with no event. A window that does
     not close (end 40: 3 HP vanished) is refused, and a hero with no anchor counts none. */
  'regen-closes-the-window': (M) => {
    const R = { ...ROSTER, sustain: true };
    const one = M.tally.tallyEvents(SUSTAIN_WINDOW, { ...R, hp: { 1: [50, 60] } }).heroes[1].sustain.healIn.regen;
    if (one !== 9) return 'regen ' + one + ', not 9';
    const still = M.tally.tallyEvents([], { ...R, hp: { 2: [70, 75] } }).heroes[2];
    if (!still || still.sustain.healIn.regen !== 5) return 'a quiet window\'s regen ' + JSON.stringify(still && still.sustain.healIn);
    try { M.tally.tallyEvents(SUSTAIN_WINDOW, { ...R, hp: { 1: [50, 40] } }); return 'a window that does not close was counted'; } catch (e) { if (!/moved with no event/.test(e.message)) return 'refused for the wrong reason: ' + e.message; }
    return null;
  },
  /* REGENERATION IS THE ENGINE'S, TO THE HP: a short real hunt (a lone tank at Level 20 who eats from its bar) on the settle the world
     tick runs, each window tallied with its anchors (the unit book's HP at the window's start, the settle's HP at its end, 0 at a death).
     On the tree: no window is refused, and HP came back by food and by regeneration. On a copy whose regeneration also counts what it
     gave (pull-cycle.js tickHeroes, the only place it is given, test-only), every anchored window's regen equals that count exactly. On
     that copy with food that heals silently the count and the tally part, and on a copy whose blows land silently the tally refuses
     the window: the anchors are a check on the engine, never a guess. */
  'regen-is-the-engines': async (M) => {
    const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const playOn = async (root) => {
      const P = await loadPlay(root);
      const sum = M.tally.emptyTally();
      let windows = 0, apart = 0, anchored = 0;
      globalThis.__hrRegen = {};
      P.run('mosslight_glade', 20, ['tank'], { spanMs: 20 * 60000, windowMs: 30000, dropEnded: true, onWindow: (out) => {
        const roster = { heroes: [], kinds: {}, sustain: true, hp: {} };
        for (const [id, u] of Object.entries(out.units || {})) roster.kinds[id] = u[0];
        for (const p of out.members) {
          const id = p.summary && p.summary.unitIdEver;
          if (!Number.isInteger(id)) continue;
          roster.heroes.push(id);
          const from = out.units[id] ? out.units[id][2] : null, died = (p.summary.deathLog || []).length > 0;
          const to = died ? 0 : p.hunt && p.hunt.ended ? null : p.delta.hp;
          if (Number.isInteger(from) && Number.isInteger(to)) roster.hp[id] = [from, to];
        }
        const t = M.tally.tallyEvents(out.events, roster);
        for (const id of Object.keys(roster.hp)) { anchored++; if (t.heroes[id].sustain.healIn.regen !== (globalThis.__hrRegen[id] || 0)) apart++; }
        globalThis.__hrRegen = {};
        M.tally.addTally(sum, t.party);
        windows++;
      } });
      return { sum, windows, apart, anchored };
    };
    const real = await playOn(M.root);
    const s = real.sum.sustain;
    if (real.windows < 10) return 'CONTROL: the hunt played ' + real.windows + ' windows';
    if (!(s.takenBy.swing > 0 && s.healIn.regen > 0 && s.healIn.food > 0)) return 'CONTROL: the hunt did not lose HP, eat and regenerate: ' + JSON.stringify(s);
    if (M.root !== ROOT) return null;
    const COUNT = ['src/core/hunt/pull-cycle.js', '    h.hp = Math.min(h.maxHp, h.hp + whole);',
      '    { const was = h.hp; h.hp = Math.min(h.maxHp, h.hp + whole); const g = globalThis.__hrRegen || (globalThis.__hrRegen = {}); g[h.id] = (g[h.id] || 0) + h.hp - was; }'];
    const SILENT_FOOD = ['src/core/hunt/consumables.js', "  if (landed > 0) sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: u.id, amount: landed, item: String(item || 'food') }));", '  void landed; void item; void sc;'];
    const SILENT_BLOW = ['src/core/hunt/damage.js', "  sc.emit(makeEvent('dmg', sc.atMs, { u, t: target.id, amount: r.dmg,", "  (target.side === 'hero' ? () => {} : sc.emit)(makeEvent('dmg', sc.atMs, { u, t: target.id, amount: r.dmg,"];
    const on = async (edits) => { const p = plant(edits, PLAY_TREES); try { return await playOn(p.root); } finally { p.done(); } };
    const counted = await on([COUNT]);
    if (!(counted.anchored > 10) || counted.apart) return 'regen read off the anchors parts from the regen the engine gave in ' + counted.apart + ' of ' + counted.anchored + ' windows';
    const food = await on([COUNT, SILENT_FOOD]);
    if (!food.apart) return 'a food heal with no event read as regeneration and nothing parted';
    try { await on([SILENT_BLOW]); return 'a blow with no event was let through'; } catch (e) { return /moved with no event/.test(e.message) ? null : 'the silent blow was refused for the wrong reason: ' + e.message; }
  },
};
/* THE SUSTAIN WINDOW: hero 1 (a knight) takes a rat's swing, a slime's spell and a bleed tick, is healed by hero 2 and eats; hero 2 heals itself,
   casts for 11 net with 2 back, shoots a mana shot of 3, waits once for mana and once for a cooldown (no mana wait) */
const SUSTAIN_WINDOW = [
  ev('dmg', 100, { u: 8, t: 1, amount: 2, ability: 'basic' }),
  ev('dmg', 110, { u: 9, t: 1, amount: 7, ability: 'slime_spit', element: 'poison' }),
  ev('dmg', 120, { u: 8, t: 1, amount: 3, ability: 'bleed', dot: true }),
  ev('dmg', 130, { u: 9, t: 2, amount: 6 }),
  ev('dmg', 140, { u: 1, t: 8, amount: 5 }),
  ev('heal', 200, { u: 2, t: 1, amount: 9, ability: 'mend' }),
  ev('heal', 210, { u: 1, t: 1, amount: 4, item: 'wheat_bread' }),
  ev('heal', 220, { u: 2, t: 2, amount: 5, ability: 'mend' }),
  ev('cast', 300, { u: 2, ability: 'storm', mana: 11, back: 2 }),
  ev('shot', 310, { u: 2, t: 8, item: '', rule: 'r2', mana: 3 }),
  ev('rule_wait', 320, { u: 2, t: 2, rule: 'r1', rule_label: 'mend', why: 'mana' }),
  ev('rule_wait', 330, { u: 1, t: 1, rule: 'r3', rule_label: 'bash', why: 'cooldown' }),
];

function sortDeep(v) {
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])]));
}

const mutants = [
  { name: 'the party is the first hero only', case: 'party-equals-sum-of-heroes',
    edits: [['src/core/hunt/tally.js', 'for (const id of Object.keys(heroes).sort((a, b) => a - b)) addTally(party, heroes[id]);',
      'for (const id of Object.keys(heroes).sort((a, b) => a - b).slice(0, 1)) addTally(party, heroes[id]);']] },
  { name: 'own stock is charged', case: 'own-supply-costs-zero',
    edits: [['src/core/hunt/tally.js', "} else if (ev.source === 'own') {\n          bump(h.supplies.own, item, n);",
      "} else if (ev.source === 'own') {\n          bump(h.supplies.own, item, n); h.supplies.storeGold += ev.gold || 0;"]] },
  { name: 'an unmarked hit is not physical', case: 'tally-sums-match-events',
    edits: [['src/core/hunt/tally.js', "const el = ev.element || 'physical';", "const el = ev.element || 'none';"]] },
  { name: 'a bleed tick is counted twice', case: 'tally-sums-match-events',
    edits: [['src/core/hunt/tally.js', "      case 'heal': {", "      case 'status_tick': { const h = heroOf(1, ev); h.dealt.total += ev.amount; break; }\n      case 'heal': {"]] },
  { name: 'folding overwrites instead of adding', case: 'windows-fold-to-the-session',
    edits: [['src/core/hunt/tally.js', 'else a[k] = (a[k] || 0) + v;', 'else a[k] = v;']] },
  { name: 'a kill with no dealer is refused (the settle throws)', case: 'a-kill-with-no-dealer',
    edits: [['src/core/hunt/tally.js', 'the party standing is paid it. */\n        if (ev.u === null) break;\n', 'the party standing is paid it. */\n']] },
  { name: 'a kill with no dealer and a stranger\'s pass alike', case: 'a-kill-with-no-dealer',
    edits: [['src/core/hunt/tally.js', 'the party standing is paid it. */\n        if (ev.u === null) break;\n', 'the party standing is paid it. */\n        if (!ids.has(ev.u)) break;\n']] },
  { name: 'a departed healer\'s Mending still names it (the settle throws)', case: 'a-heal-with-no-healer',
    edits: [['src/core/hunt/status.js', 'inst.world.units.some((x) => x.id === st.src) ? st.src : null', 'st.src']] },
  { name: 'a present healer\'s Mending names nobody', case: 'a-heal-with-no-healer',
    edits: [['src/core/hunt/status.js', 'inst.world.units.some((x) => x.id === st.src) ? st.src : null', 'null']] },
  { name: 'a heal with no healer is refused (the settle throws)', case: 'a-heal-with-no-healer',
    edits: [['src/core/hunt/tally.js', 'its hero has left the world) */\n        if (ev.u === null) break;\n', 'its hero has left the world) */\n']] },
  { name: 'a heal with no healer and a stranger\'s pass alike', case: 'a-heal-with-no-healer',
    edits: [['src/core/hunt/tally.js', 'its hero has left the world) */\n        if (ev.u === null) break;\n', 'its hero has left the world) */\n        if (!ids.has(ev.u)) break;\n']] },
  { name: 'a stranger is credited', case: 'refuses-what-it-cannot-place',
    edits: [['src/core/hunt/tally.js', "    if (!ids.has(id)) throw new Error(", "    if (false) throw new Error("]] },
  { name: 'sustain is counted unasked (the settle\'s analyzer moves)', case: 'sustain-asked-for-only',
    edits: [['src/core/hunt/tally.js', 'const sus = !!(roster && roster.sustain === true);', 'const sus = !!roster;']] },
  { name: 'a monster\'s spell is booked as a swing', case: 'sustain-by-source',
    edits: [['src/core/hunt/tally.js', "(ev.ability || 'basic') === 'basic' ? 'swing' : 'spell'", "'swing'"]] },
  { name: 'an ally\'s heal is booked as the hero\'s own', case: 'sustain-by-source',
    edits: [['src/core/hunt/tally.js', "ev.u === ev.t ? 'self' : 'ally'", "'self'"]] },
  { name: 'a cooldown wait is a mana wait', case: 'sustain-by-source',
    edits: [['src/core/hunt/tally.js', "if (ev.why === 'mana' && ids.has(ev.u))", 'if (ids.has(ev.u))']] },
  { name: 'regeneration forgets the heals', case: 'regen-closes-the-window',
    edits: [['src/core/hunt/tally.js', 'const regen = pair[1] - pair[0] - healIn + lost;', 'const regen = pair[1] - pair[0] + lost;']] },
  /* THE HUNT REPORT (FB-7) */
  { name: 'the lowest health keeps the later of a tie', case: 'report-risk',
    edits: [['src/core/hunt/report.js', 'if (b.pm < a.pm || (b.pm === a.pm && b.at < a.at)) return', 'if (b.pm <= a.pm) return']] },
  { name: 'every blow under a quarter is a close call', case: 'report-risk',
    edits: [['src/core/hunt/report.js', 'if ((hp + amount) * 1000 >= max * line && hp * 1000 < max * line)', 'if (hp * 1000 < max * line)']] },
  { name: 'a close call is a fall under half', case: 'report-risk',
    edits: [['src/data/hunt-report.js', 'closeCallPm: 250,', 'closeCallPm: 499,']] },
  { name: 'Close starts under a third', case: 'report-word',
    edits: [['src/data/hunt-report.js', 'closePm: 500,', 'closePm: 333,']] },
  { name: 'Near death starts under a twentieth', case: 'report-word',
    edits: [['src/data/hunt-report.js', 'nearPm: 100,', 'nearPm: 50,']] },
  { name: 'a wait is booked as a use', case: 'report-rules',
    edits: [['src/core/hunt/report.js', 'const w = reportOf(ev.u, ev).waits;', 'const w = reportOf(ev.u, ev).fired;']] },
  { name: 'a cast no rule picked is counted', case: 'report-rules',
    edits: [['src/core/hunt/report.js', "if (ids.has(ev.u) && typeof ev.rule === 'string' && ev.rule) bump(", 'if (ids.has(ev.u)) bump(']] },
  { name: 'the report is summed like every other field (the lowest health adds up)', case: 'report-windows-fold',
    edits: [['src/core/hunt/tally.js', '  const { report, ...rest } = delta;\n  fold(acc, rest);', '  const { report, ...rest } = delta;\n  fold(acc, delta);']] },
  { name: 'the fold drops the later window\'s waits', case: 'report-windows-fold',
    edits: [['src/core/hunt/report.js', 'waits: addCounts(x.waits, y.waits, true)', 'waits: addCounts(x.waits, {}, true)']] },
  { name: 'Near death needs four close calls', case: 'report-word',
    edits: [['src/data/hunt-report.js', 'nearCalls: 3,', 'nearCalls: 4,']] },
  { name: 'Close starts at a quarter, not a half', case: 'report-word',
    edits: [['src/core/hunt/report.js', 'if (pm < HUNT_REPORT.closePm) return', 'if (pm < HUNT_REPORT.closeCallPm) return']] },
  { name: 'the proposal keeps every rule', case: 'report-proposal-shape',
    edits: [['src/core/hunt/report.js', "  const fired = capped(r.fired, RULE, 32);", "  const fired = capped(r.fired, /./, 99);"]] },
  { name: 'the proposal keeps a low the database refuses', case: 'report-proposal-shape',
    edits: [['src/core/hunt/report.js', '&& ID64.test(l.by) && ID64.test(l.blow) &&', '&&']] },
  { name: 'a blow at a hero carries no reading', case: 'report-blow-reading',
    edits: [['src/core/hunt/damage.js', "const vit = isHero(target) ? {", "const vit = false ? {"]] },
  { name: 'the reading is the HP before the blow', case: 'report-blow-reading',
    edits: [['src/core/hunt/damage.js', 'hp: Math.max(0, Math.floor(Number(target.hp) || 0))', 'hp: Math.max(0, Math.floor(Number(target.hp + r.dmg) || 0))']] },
  /* THE DANGER SCALE'S DEPTH AND FALLS (R2) */
  { name: 'the deepest step is the last pull\'s', case: 'report-danger',
    edits: [['src/core/hunt/report.js', 'r.deep = Math.max(nat(r.deep) === null ? 0 : r.deep, step, to);', 'r.deep = Math.max(step, to);']] },
  { name: 'the falls keep every one', case: 'report-danger',
    edits: [['src/core/hunt/report.js', 'return [...byAt.values()].sort((x, y) => x.at - y.at).slice(-HUNT_REPORT.fallsMax);', 'return [...byAt.values()].sort((x, y) => x.at - y.at);']] },
  { name: 'the party keeps a fall once a hero', case: 'report-danger',
    edits: [['src/core/hunt/report.js', 'byAt.set(f.at, Object.assign({}, f));', 'byAt.set(f.at + \':\' + byAt.size, Object.assign({}, f));']] },
  { name: 'the fold drops the earlier window\'s falls', case: 'report-danger',
    edits: [['src/core/hunt/report.js', 'out.falls = foldFalls(x.falls, y.falls);', 'out.falls = foldFalls([], y.falls);']] },
  { name: 'a fall back names no cause', case: 'report-danger',
    edits: [['src/core/hunt/report.js', "...(nat(ev.hero) !== null ? { hero: ev.hero } : {}), pm", 'pm']] },
  { name: 'the proposal keeps a fall that climbs', case: 'report-danger',
    edits: [['src/core/hunt/report.js', '&& f.to <= f.from &&', '&&']] },
  /* THE LEDGER (19-power-ledger L7) */
  { name: 'the ledger counts a monster\'s mend', case: 'report-ledger',
    edits: [['src/core/hunt/report.js', "  if (ev.type === 'heal' && ids.has(ev.u)) {", "  if (ev.type === 'heal') {"]] },
  { name: 'the seats are credited to the hero struck only', case: 'report-ledger',
    edits: [['src/core/hunt/report.js', "every(ev, (r) => { r.took = r.took || {}; bump(r.took, String(seat), n); });", "{ const r = reportOf(ev.t, ev); r.took = r.took || {}; bump(r.took, String(seat), n); }"]] },
  { name: 'the supplies are booked at the window\'s end step', case: 'report-ledger',
    edits: [['src/core/hunt/report.js', "  } else if (ev.type === 'danger' && nat(ev.to) !== null) scale.at = ev.to;", '  }']] },
  { name: 'the time ignores the pull ends', case: 'report-ledger',
    edits: [['src/core/hunt/report.js', 'if (t > at) spans.push([step, t - at]); at = t; step = e.to;', 'void t;']] },
  { name: 'the fold drops the earlier window\'s supplies', case: 'report-ledger',
    edits: [['src/core/hunt/report.js', 'for (const src of [x.sup, y.sup]) for', 'for (const src of [y.sup]) for']] },
  { name: 'the ledger is counted off the scale', case: 'report-ledger',
    edits: [['src/core/hunt/tally.js', 'const walk = roster && roster.scale ? ledgerWalk(events, roster.scale) : null;', "const walk = ledgerWalk(events, (roster && roster.scale) || { step: 0 });"]] },
  { name: 'the proposal keeps a source and a seat the database refuses', case: 'report-ledger',
    edits: [['src/core/hunt/report.js', 'const heal = capped12(r.heal, ID64, 16), took = capped12(r.took, SEAT, 10);', 'const heal = capped12(r.heal, /./, 16), took = capped12(r.took, /./, 10);']] },
  { name: 'a retreat counts as a pack cleared', case: 'report-fights', edits: [['src/core/hunt/report.js', 'if (e.cleared === true) packs += 1;', 'packs += 1;']] },
  { name: 'a fight cut by a save loses its first part', case: 'report-fights', edits: [['src/core/hunt/report.js', 'return [packs, since === null ? ms : ms + to - since];', 'return [packs, ms];']] },
  { name: 'a window inside one fight counts nothing', case: 'report-fights', edits: [['src/core/hunt/report.js', "marks[0].type === 'danger' : fighting) ? from", "marks[0].type === 'danger' : false) ? from"]] },
  { name: 'the fold keeps the later fights alone', case: 'report-fights', edits: [['src/core/hunt/report.js', 'out.fights = addPair(x.fights, y.fights);', 'out.fights = y.fights || x.fights;']] },
  { name: 'a tick counts as a hit', case: 'report-traits', edits: [['src/core/hunt/report.js', "ev.type !== 'heal') || ev.dot ||", "ev.type !== 'heal') ||"]] },
  { name: 'a trade\'s cost counts as a hit helped', case: 'report-traits', edits: [['src/core/hunt/report.js', ' && TRAITS[x].raises === kind) bump', ') bump']] },
  { name: 'food counts as a heal', case: 'report-traits', edits: [['src/core/hunt/report.js', '!mine || !heals(ABILITIES[ev.ability])', '!mine']] },
  { name: 'a Trait that never held is left out', case: 'report-traits', edits: [['src/core/hunt/report.js', 'if (of > 0 && of <= MAX12) {', 'if (of > 0 && of <= MAX12 && seen[w.id]) {']] },
  { name: 'the fold drops the Traits', case: 'report-traits', edits: [['src/core/hunt/report.js', "'attacks', 'countered', 'tr']) if", "'attacks', 'countered']) if"]] },
  { name: 'a window that does not close is let through', case: 'regen-closes-the-window',
    edits: [['src/core/hunt/tally.js', "    if (regen < 0) throw new Error(", "    if (false) throw new Error("]] },
];

await suite35('hunt-core/tally', cases, mutants);
