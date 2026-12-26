// tests/hunt-core/hunt-data.mjs — src/data/hunt-tuning.js and src/data/hunt-grounds.js validate. Run by run-all.mjs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suite, groundRow, ROOT } from './fixtures/h1.js';
import { loadApplyOrder } from '../../tools/lib/apply-order.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const MS = { ...await import(pathToFileURL(join(ROOT, 'src/data/monster-spells.js')).href + sourceQuery(ROOT)), ...await import(pathToFileURL(join(ROOT, 'src/data/checks/monster-spells.js')).href + sourceQuery(ROOT)) };

/* The last migration in the apply order that writes hr_hunt_stats_of: the server's analyzer body. */
function statsBody() {
  const order = loadApplyOrder(ROOT).order;
  const files = (Array.isArray(order) ? order : []).filter((f) => readFileSync(join(ROOT, 'supabase/migrations', f), 'utf8').includes('create or replace function public.hr_hunt_stats_of('));
  return files.length ? readFileSync(join(ROOT, 'supabase/migrations', files[files.length - 1]), 'utf8') : '';
}

const cases = {
  'tuning-valid': (M) => {
    const bad = M.tuning.validate();
    return bad.length ? bad.join('; ') : null;
  },
  'grounds-valid': (M) => {
    const bad = M.grounds.validate();
    if (bad.length) return bad.join('; ');
    const fixture = M.grounds.validateGround(groundRow());
    return fixture.length ? 'the fixture ground is refused: ' + fixture.join('; ') : null;
  },
  'party-defaults': (M) => {
    const g = M.grounds, all = Object.values(g.HUNT_GROUNDS);
    /* ONE PACK FOR EVERY GROUP (Tyler 2026-11-08): no ground carries the old party scale; ONE KIND OF HUNT (Tyler 2026-12-12): no pocket is kept for a party
       (forParty), and the King's hall is on the Sewer's route like any other */
    if (all.some((r) => 'partyScale' in r)) return 'a shipped ground still carries a party scale';
    const sewer = g.HUNT_GROUNDS.millrace_sewer;
    if (all.some((r) => r.pockets.some((p) => 'forParty' in p))) return 'a shipped pocket is still kept for a party';
    const king = sewer.pockets.findIndex((p) => p.spawns.some((x) => x.monster === 'rat_king'));
    if (!(king >= 0 && sewer.route.includes(king))) return 'the Rat King\'s hall is not on the route';
    if (g.HUNT_GROUNDS.mill_cellar.route.length !== 5) return 'the cellar lost a room';   // five rooms in order (Tyler 2026-12-25)
    return null;
  },
  /* THE BLOW-SHARE RULE (designer ruling 2026-10-21, after Andy died to a 108 Rat King blow): no
     monster, bosses included, can hit for more than 35% of a hero's max HP at the floor of any hunt it
     appears in (combat.js: "bosses <= ~35%"). The blow is pull-cycle.js biggestBlowOn (every pocket, for
     every party size since 2026-11-08), the HP vitals.js maxHpFor at band[0], no armour. Read as
     a WHOLE percent, the precision the ruling was given in (the Warrens' 162 of 460 is its 35%).
     A HAND ROW IS READ ONLY WHERE IT PLAYS (lane/refhero-recut, 2026-11-27): on a ground whose DANGER_GROUNDS row names `monsters:
     'formula'`, every monster with a role swings the row src/core/hunt/monster-formula.js derives for it, whose top blow is held by
     MONSTER_FORMULA.blowCap of the reference hero's health after its armor (tests/hunt-core/monster-formula.mjs `derive`), and its hand
     row's atk is never swung there (the Bone Wall's 594 on the Flooded Wing read 36% of a Level 150 hero and played nowhere on it). So a
     hunt all of whose grounds are on the formula, every monster it meets derived on each, is the formula's to hold; any other hunt (the
     descent, a keyed hall, a ground with its switch off) is read here as before. */
  'blow-share': (M) => {
    /* HALL_MAX_PCT: a hero over 40% HP never falls to one of a hall boss's blows, written cap or not */
    const MAX_PCT = 35, HALL_MAX_PCT = 60;
    const MF = M.hunt['monster-formula'];
    const formulaHunt = (h) => {
      /* (the world boss's room is a ground too, kept off the list a player picks from) */
      const grounds = [...Object.values(M.grounds.HUNT_GROUNDS), ...Object.values(M.grounds.WORLD_BOSS_GROUNDS)].filter((g) => g.hunt === h.id);
      if (!grounds.length) return false;
      const ids = new Set(h.spawns.map((s) => s.monster));
      for (const g of grounds) for (const id of M.grounds.monstersOn(g)) ids.add(id);
      return grounds.every((g) => MF.formulaOn(g.id) && [...ids].every((id) => MF.formulaRow(M.MONSTERS[id], g.id) !== null));
    };
    const out = [];
    let read = 0;
    for (const h of Object.values(M.HUNTS)) {
      /* A called room's blow is the warned exam (src/data/boss-calls.js), not a hunt's floor: its Level-ready bands are tests/boss-call.mjs's table. */
      if (h.called === true) continue;
      if (formulaHunt(h)) continue;
      read += 1;
      /* A KEYED HALL MAY PASS 35% ONLY IN WRITING (designer 2026-11-14, lane/d-hold-pass): its hunt row's `blowCap` { pct, why } names
         the cap and the reason, the hall is held to that cap, and no cap passes HALL_MAX_PCT. A hall with no written cap is held to 35%
         like any ground. The ground the key drops on is read here like any other. */
      let max = MAX_PCT;
      if (h.hall === true && h.blowCap !== undefined) {
        const c = h.blowCap;
        if (!c || !Number.isInteger(c.pct) || c.pct <= MAX_PCT || c.pct > HALL_MAX_PCT || typeof c.why !== 'string' || c.why.length < 40) {
          out.push(h.id + ': its blowCap is not { pct over ' + MAX_PCT + ' and at most ' + HALL_MAX_PCT + ', why in a sentence }'); continue;
        }
        max = c.pct;
      }
      const b = M.hunt['pull-cycle'].biggestBlowOn(h.id);
      const hp = M.vitals.maxHpFor(h.band[0], 0);
      if (!b) { out.push(h.id + ' has no blow to read'); continue; }
      const pct = Math.round((100 * b.hit) / hp);
      if (pct > max) out.push(h.id + ': ' + b.monster + ' hits ' + b.hit + ' = ' + pct + '% of the floor hero\'s ' + hp + ' HP (max ' + max + '%)');
    }
    /* CONTROL: hand rows still play somewhere (the descent, a keyed hall), so the rule above read something */
    if (!read) out.push('no hunt plays a hand row, so the blow-share rule read nothing');
    /* every hero meets the King (Tyler 2026-11-08): the monsters a hunt can meet on the Sewer include its hall's boss */
    const sewerGrounds = Object.values(M.grounds.HUNT_GROUNDS).filter((g) => g.hunt === 'millrace_sewer');
    if (!sewerGrounds.some((g) => M.grounds.monstersOn(g).has('rat_king'))) out.push('the Sewer\'s monsters leave out the Rat King');
    return out.length ? out.join('; ') : null;
  },
  /* THE BLOW COUNTS THE SPELLS (audit 2026-11-13: Wickstead quoted 21 while the Smoke Pot lands up to 52 on every hero, with no
     to-hit roll): with the spells on, a hunt's biggest blow is at least every monster's spell top (monster-spells.js spellHit). */
  'blow-counts-spells': (M) => {
    const C = M.C;
    if (MS.SPELL_SWITCH.live !== true) return null;
    const out = [];
    for (const h of Object.values(M.HUNTS)) {
      if (h.called === true) continue;
      const b = M.hunt['pull-cycle'].biggestBlowOn(h.id);
      const ids = new Set(h.spawns.map((s) => s.monster));
      for (const g of Object.values(M.grounds.HUNT_GROUNDS)) if (g.hunt === h.id) for (const id of M.grounds.monstersOn(g)) ids.add(id);
      for (const id of ids) {
        const row = M.MONSTERS[id];
        for (const sid of (row && row.spells) || []) {
          const top = MS.spellHit(C.monsterMaxHit(row), MS.spellRow(sid))[1];
          if (!b || b.hit < top) out.push(h.id + ': the biggest blow reads ' + (b ? b.hit : 'none') + ' while ' + id + "'s " + sid + ' lands up to ' + top);
        }
      }
    }
    return out.length ? out.join('; ') : null;
  },
  /* THE ANALYZER RATE WINDOW: the client's "per hour after N min" is the server's own window. */
  'analyzer-rate-window': (M) => {
    const { ANALYZER_RATE_AFTER_MS } = M.huntSessions;
    const m = /v_rated boolean := p_wall_h \* 60 >= (\d+);/.exec(statsBody());
    if (!m) return 'the live hr_hunt_stats_of body carries no rate window';
    return Number(m[1]) * 60000 === ANALYZER_RATE_AFTER_MS ? null
      : 'the server rates after ' + m[1] + ' min, the client says ' + ANALYZER_RATE_AFTER_MS / 60000;
  },
  'grounds-refuse-bad-rows': (M) => {
    const refused = (o, why) => (M.grounds.validateGround(groundRow(o)).length ? null : why);
    return refused({ hunt: 'no_such_hunt' }, 'an unknown hunt passed')
      || refused({ pockets: [{ room: [10, 1, 18, 6], spawns: [{ monster: 'rat', x: 2, y: 2 }] }], route: [0] }, 'a spawn outside its room passed')
      || refused({ pockets: [{ room: [10, 1, 18, 6], spawns: [{ monster: 'no_such_monster', x: 12, y: 2 }] }], route: [0] }, 'an unknown monster passed')
      || refused({ route: [0, 0] }, 'a repeated route pocket passed')
      || refused({ respawnMs: 90050 }, 'a respawn off the sub-step grid passed')
      || refused({ pockets: [{ room: [10, 1, 18, 6], spawns: [{ monster: 'rat', x: 12, y: 2 }], forParty: 2 }], route: [0] }, 'a hall kept for a party passed (one kind of hunt)')
      || refused({ start: [] }, 'a ground with no entrance passed');
  },
};

const mutants = [
  { name: 'a clock that is not a whole number of sub-steps', case: 'tuning-valid',
    edits: [['src/data/hunt-tuning.js', '  stepMs: 100,', '  stepMs: 300,']] },
  { name: 'the biggest blow leaves the spells out again (the audit\'s Wickstead 21 against a Smoke Pot of 52)', case: 'blow-counts-spells',
    edits: [['src/core/hunt/pull-cycle.js', '    const hit = Math.max(swing, spell);', '    const hit = swing;']] },
  /* the Sewer and the Warrens play the formula (lane/refhero-recut): each hand-row mutant turns its ground's switch off too, so the row it
     plants is the one that swings, and the formula's own skip is planted away on the Flooded Wing below */
  { name: 'the Rat King hits for 108 again (Andy\'s death), on the Sewer with its formula switch off', case: 'blow-share',
    edits: [['src/data/monsters.js', 'hp: 612, atk: 6, aim:', 'hp: 612, atk: 20, aim:'],
      ['src/data/danger.js', "entryLevel: 5, refLevel: 7, bossXpPm: 7100, restXpPm: 890, monsters: 'formula' })", 'entryLevel: 5, refLevel: 7, bossXpPm: 7100, restXpPm: 890 })']] },
  { name: 'the Flooded Wing leaves the formula: the Bone Wall\'s hand row (594, 36% of a Level 150 hero) swings there and is read', case: 'blow-share',
    edits: [['src/data/danger.js', "entryLevel: 150, refLevel: 160, monsters: 'formula' })", 'entryLevel: 150, refLevel: 160 })']] },
  { name: 'a formula ground with a monster that names no role is read as the formula\'s (the Bone Wall plays its hand row there)', case: 'blow-share',
    edits: [['src/core/hunt/monster-formula.js', "  if (!g || !row || typeof row.role !== 'string' || !own(MONSTER_ROLES, row.role)) return null;",
      "  if (!g || !row || typeof row.role !== 'string' || !own(MONSTER_ROLES, row.role)) return null;\n  if (row.name === 'Bone Wall' && groundId === 'catacomb_flooded_wing') return null;"]] },
  { name: 'the world boss\'s room leaves the formula: his hand row (480, 178% of a Level 13 hero) swings there and is read', case: 'blow-share',
    edits: [['src/data/danger.js', "entryLevel: 13, refLevel: 41, levelSteps: 1, refKillsHead: 9,\n    maxRank: 0, onePull: true, hpPm: 650, bossBlowPm: 3000, monsters: 'formula' })",
      "entryLevel: 13, refLevel: 41, levelSteps: 1, refKillsHead: 9,\n    maxRank: 0, onePull: true, hpPm: 650, bossBlowPm: 3000 })"]] },
  { name: 'a walked ground\'s pockets are not read (the boss who holds a room is missed)', case: 'blow-share',
    edits: [['src/data/hunt-grounds.js', '(pk.pack || pk.spawns).concat(pk.spawns)', '[]']] },
  { name: 'Chief Coppercap swings 54 again (63% of the Warrens floor)', case: 'blow-share',
    edits: [['src/data/monsters.js', 'hp: 1206, atk: 30, aim:', 'hp: 1206, atk: 69, aim:'],
      ['src/data/danger.js', "entryLevel: 32, refLevel: 41, bossXpPm: 8400, restXpPm: 850, monsters: 'formula' })", 'entryLevel: 32, refLevel: 41, bossXpPm: 8400, restXpPm: 850 })']] },
  { name: 'the King\'s hall is left off the monsters a hunt meets', case: 'blow-share',
    edits: [['src/data/hunt-grounds.js', '  for (const i of ground.route) {\n    const pk', '  for (const i of ground.route.filter((j) => !ground.pockets[j].spawns.some((s) => s.monster === \'rat_king\'))) {\n    const pk']] },
  /* the hall's written cap (designer 2026-11-14): held to it, never skipped, never past 60 */
  { name: 'Krell\'s Rake the Coals grows past his hall\'s written 55%', case: 'blow-share',
    edits: [['src/data/grounds/krells_hold/pack.js', "shape: 'cone', len: 4, range: 1, windupMs: 1800, cdMs: 14000, hitPm: 960,", "shape: 'cone', len: 4, range: 1, windupMs: 1800, cdMs: 14000, hitPm: 1100,"]] },
  { name: 'Krell\'s hall drops its written cap (held to 35% again)', case: 'blow-share',
    edits: [['src/data/grounds/krells_hold/pack.js', 'blowCap: { pct: 55,', 'blowCapGone: { pct: 55,']] },
  { name: 'a hall writes itself a 70% cap', case: 'blow-share',
    edits: [['src/data/grounds/krells_hold/pack.js', 'blowCap: { pct: 55,', 'blowCap: { pct: 70,']] },
  { name: 'the client says per hour after 5 min (the server waits 10)', case: 'analyzer-rate-window',
    edits: [['src/data/hunt-sessions.js', 'export const ANALYZER_RATE_AFTER_MS = 10 * 60000;', 'export const ANALYZER_RATE_AFTER_MS = 5 * 60000;']] },
  { name: 'spawns are not checked against their room', case: 'grounds-refuse-bad-rows',
    edits: [['src/data/checks/hunt-grounds.js', ' || !inRect(r, s.x, s.y)) bad(', ') bad(']] },
];

await suite('hunt-core/hunt-data', cases, mutants);
